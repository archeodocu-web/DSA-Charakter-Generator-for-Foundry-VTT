import { AssetReferences } from "../assets";
import { joinPaths, createDirs, checkVersions, getFilePicker } from "../util";
import { confirmOverwrite, downloadBundle } from "./common";
import { IMPORT_ASSET_DIR } from "../settings";
import JSZip from "jszip";
import { set, mapKeys } from "lodash-es";

import fetchWithTimeout = foundry.utils.fetchWithTimeout;
import { updateBundleProgress } from "../progress";


/** Decode URL-escaped characters in one path segment without allowing an encoded slash. */
function decodeAssetPathSegment(segment: string): string {
    let decoded = segment;
    try {
        decoded = decodeURIComponent(segment);
    } catch {
        // Keep malformed or literal percent sequences unchanged.
    }
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
        throw new Error(`Unsafe encoded asset path segment: ${segment}`);
    }
    return decoded;
}

function decodeBundleAssetPath(path: string): string {
    return validateBundleAssetPath(path)
        .split("/")
        .map(decodeAssetPathSegment)
        .join("/");
}

/** Convert a Foundry asset source into a safe, relative ZIP path while retaining
 * its original filename and directory structure. Query strings are not filenames.
 */
function getBundleAssetPath(source: string): string {
    let path = source.split(/[?#]/, 1)[0].replace(/\\/g, "/");

    // External assets are namespaced by host so similarly named URLs cannot collide.
    if (/^https?:\/\//i.test(source)) {
        const url = new URL(source);
        path = `external/${url.host}${url.pathname}`;
    }

    const segments = path.split("/").filter(segment => segment !== "" && segment !== ".");
    const decodedSegments = segments.map(decodeAssetPathSegment);
    if (decodedSegments.length === 0) {
        throw new Error(`Could not determine a filename for asset '${source}'`);
    }
    return decodedSegments.join("/");
}

/** Add a suffix only when two distinct source paths would otherwise collide. */
function makeUniqueAssetPath(path: string, usedPaths: Set<string>): string {
    if (!usedPaths.has(path)) {
        usedPaths.add(path);
        return path;
    }

    const slash = path.lastIndexOf("/");
    const directory = slash >= 0 ? path.slice(0, slash + 1) : "";
    const filename = slash >= 0 ? path.slice(slash + 1) : path;
    const dot = filename.lastIndexOf(".");
    const hasExtension = dot > 0;
    const stem = hasExtension ? filename.slice(0, dot) : filename;
    const extension = hasExtension ? filename.slice(dot) : "";
    let suffix = 2;
    let candidate = `${directory}${stem} (${suffix})${extension}`;
    while (usedPaths.has(candidate)) {
        suffix++;
        candidate = `${directory}${stem} (${suffix})${extension}`;
    }
    usedPaths.add(candidate);
    return candidate;
}

function validateBundleAssetPath(path: string): string {
    const normalized = path.replace(/\\/g, "/");
    const segments = normalized.split("/").filter(segment => segment !== "" && segment !== ".");
    if (segments.length === 0 || segments.some(segment => segment === "..")) {
        throw new Error(`Unsafe asset path in bundle: ${path}`);
    }
    return segments.join("/");
}

export interface BundleV1 {
    bundleVersion: 1;
    adventureData: any;
    bundledAssets: AssetReferences;
}

export function isBundleV1(data: unknown): data is BundleV1 {
    if (typeof data !== "object" || data == null) return false;
    const maybeBundle = data as Partial<BundleV1>;
    return maybeBundle.bundleVersion === 1
        && maybeBundle.adventureData != null
        && maybeBundle.bundledAssets != null;
}

export async function exportBundleV1(
    originalAdventure: foundry.documents.BaseAdventure,
    assetReferences: AssetReferences
) {
    const usedPaths = new Set<string>();
    const remappedAssets = new Map<string, string>(
        Object.keys(assetReferences).map((originalSource): [string, string] => {
            const originalPath = getBundleAssetPath(originalSource);
            return [originalSource, makeUniqueAssetPath(originalPath, usedPaths)];
        })
    );
    console.log("Bundled asset mapping table created", remappedAssets);

    const bundleData = originalAdventure.toObject(true);
    for (const [originalSource, newSource] of remappedAssets.entries()) {
        for (const ref of assetReferences[originalSource]) {
            set(bundleData, ref, newSource);
        }
    }
    console.log("Updated adventure asset references");

    console.log("Bundling adventure into zip...");
    const zip = new JSZip();
    const json: BundleV1 = {
        bundleVersion: 1,
        adventureData: bundleData,
        bundledAssets: mapKeys(
            assetReferences,
            (_, old) => remappedAssets.get(old)
        )
    };
    zip.file("bundle.json", JSON.stringify(json));

    const assetFolder = zip.folder("assets")!;
    const toPack = [...remappedAssets.entries()];
    for (let i = 0; i < toPack.length; i++) {
        const [originalPath, remappedPath] = toPack[i];
        updateBundleProgress({
            label: game.i18n.format("ADVENTUREBUNDLER.ExportProgressMessage", { asset: originalPath }),
            pct: Math.floor((i / toPack.length) * 100)
        });
        const assetResponse = await fetchWithTimeout(originalPath);
        assetFolder.file(remappedPath, await assetResponse.blob());
    }
    updateBundleProgress({
        label: game.i18n.localize("ADVENTUREBUNDLER.ExportDoneProgressMessage"),
        pct: 100
    });

    await downloadBundle(`${originalAdventure.name}.zip`, zip);
}

export async function importBundleV1(
    bundleData: BundleV1,
    bundle: JSZip,
    compendium: CompendiumCollection<foundry.documents.BaseAdventure>
) {
    if (!(await checkVersions(bundleData.adventureData._stats))) {
        ui.notifications.warn("ADVENTUREBUNDLER.AbortedMessage", { localize: true });
        return;
    }

    const zipAssets = bundle.folder("assets");
    if (zipAssets == null) {
        throw new Error("assets folder missing from bundle!");
    }

    const existing = await compendium.getDocument(bundleData.adventureData._id);
    if (existing != null) {
        switch (await confirmOverwrite(existing.name)) {
            case "cancel":
                ui.notifications.warn("ADVENTUREBUNDLER.ImportCancelled", { localize: true });
                return;
            case "overwrite":
                await existing.delete();
                break;
            case "create_new":
                bundleData.adventureData._id = foundry.utils.randomID();
                break;
        }
    }

    const assetDir = joinPaths(IMPORT_ASSET_DIR.getValue(), bundleData.adventureData._id);
    await createDirs("data", assetDir);
    const bundledAssets = Object.entries(bundleData.bundledAssets);
    const usedDestinationPaths = new Set<string>();
    const filePicker = getFilePicker();
    for (let i = 0; i < bundledAssets.length; i++) {
        const [bundleName, references] = bundledAssets[i];
        const zipPath = validateBundleAssetPath(bundleName);
        const decodedPath = decodeBundleAssetPath(zipPath);
        const relativePath = makeUniqueAssetPath(decodedPath, usedDestinationPaths);
        updateBundleProgress({
            label: game.i18n.format("ADVENTUREBUNDLER.ImportProgressMessage", { asset: relativePath }),
            pct: Math.floor((i / bundledAssets.length) * 100)
        });

        // Older bundles may store URL-escaped names (for example %20) as literal ZIP entries.
        // Read the exact archive entry first, then use the decoded path as a fallback.
        const assetFile = zipAssets.file(zipPath) ?? zipAssets.file(decodedPath);
        const assetData = await assetFile?.async("blob");
        if (assetData == null) {
            throw new Error(`asset missing from bundle: ${relativePath}`);
        }

        const pathParts = relativePath.split("/");
        const fileName = pathParts.pop()!;
        const subDirectory = pathParts.join("/");
        const uploadDirectory = subDirectory ? joinPaths(assetDir, subDirectory) : assetDir;
        if (subDirectory) {
            await createDirs("data", uploadDirectory);
        }
        const assetPath = joinPaths(uploadDirectory, fileName);
        console.log(`Uploading asset: '${relativePath}' to '${assetPath}'`);
        const result = await filePicker.upload("data", uploadDirectory, new File([assetData], fileName), undefined, { notify: false });
        console.log(`Upload result for ${relativePath}`, result);
        for (const reference of references) {
            set(bundleData.adventureData, reference, assetPath);
        }
    }

    await Adventure.create(
        bundleData.adventureData,
        {
            pack: compendium.collection,
            keepId: true,
            render: true,
            renderSheet: true
        }
    );

    updateBundleProgress({
        label: game.i18n.localize("ADVENTUREBUNDLER.ImportDoneProgressMessage"),
        pct: 100
    });
}