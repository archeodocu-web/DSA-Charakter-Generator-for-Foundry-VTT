import { classifyAsset, getAssetBundlingSettings, findAssetReferences } from "./assets";
import { exportBundleV1 } from "./bundle/v1";
import { importBundle } from "./bundle";
import { registerSettings } from "./settings";
import { pickBy } from "lodash-es"

import BaseAdventure = foundry.documents.BaseAdventure;
import Document = foundry.abstract.Document;
import { identifyPremiumCompendiums } from "./util";
import { updateBundleProgress } from "./progress";

Hooks.once("init", function () {
    registerSettings();
});

function isAdventureCompendium(compendium: Compendium<Document> | null): compendium is Compendium<Adventure> {
    return compendium?.collection?.documentClass === Adventure ||
        compendium?.collection?.documentClass?.prototype instanceof Adventure;
}

// Add export button to adventure context menu.
function foundryMajorVersion(): number {
    return Number.parseInt(String(game.version).split(".")[0] ?? "0", 10) || 0;
}

/**
 * Normalize the context-menu target across Foundry versions:
 * V14+ calls onClick(event, li), while older callbacks may pass the row
 * directly or as a jQuery-like wrapper.
 */
function getContextMenuElement(candidate: unknown): HTMLElement | null {
    var target = candidate as any;
    if (target != null && target.nodeType === 1) {
        return target as HTMLElement;
    }
    if (target != null && target[0] != null && target[0].nodeType === 1) {
        return target[0] as HTMLElement;
    }
    return null;
}

/**
 * Run the export in a separate function and use function-scoped variables.
 * This avoids a minifier-generated lexical-name collision which previously
 * caused "Cannot access 'n' before initialization" when the context item was clicked.
 */
async function runAdventureExport(
    compendium: Compendium<Document>,
    candidate: unknown
): Promise<void> {
    var element = getContextMenuElement(candidate);
    var documentId: string | undefined;
    var adventure: BaseAdventure | null | undefined;
    var assetReferences: ReturnType<typeof findAssetReferences>;
    var bundlingSettings: ReturnType<typeof getAssetBundlingSettings>;
    var assetsToBundle: ReturnType<typeof pickBy>;

    try {
        documentId = element?.dataset?.documentId ?? element?.dataset?.entryId;
        if (!documentId) {
            throw new Error("Could not determine the selected Adventure document ID.");
        }

        adventure = await compendium.collection.getDocument(documentId);
        if (!adventure) {
            throw new Error(`Adventure document '${documentId}' could not be loaded.`);
        }

        assetReferences = findAssetReferences(adventure);
        bundlingSettings = getAssetBundlingSettings();
        assetsToBundle = pickBy(
            assetReferences,
            (_, assetPath) => bundlingSettings[classifyAsset(assetPath)]
        ) as typeof assetReferences;

        await exportBundleV1(adventure, assetsToBundle);
    } catch (error) {
        console.error("Error exporting adventure!", error);
        var message = error instanceof Error ? error.message : String(error);
        var localizedMessage = game.i18n.format("ADVENTUREBUNDLER.BundleExportFailed", { message });
        ui.notifications.error(localizedMessage, { localize: false, console: false, permanent: true });
        updateBundleProgress({
            label: game.i18n.localize("ADVENTUREBUNDLER.ExportErrorProgressMessage"),
            pct: 100
        });
    }
}

function addExportContextMenuEntryHook(compendium: Compendium<Document>, entries: any[]) {
    if (!isAdventureCompendium(compendium) || !game.user.isGM) return;

    if (new Set(identifyPremiumCompendiums()).has(compendium.collection.metadata.path)) {
        console.log("Suppressing export button for premium compendium", compendium);
        return;
    }

    const exportAdventure = async (...args: any[]) => {
        // V14+ calls onClick(event, li); V12/V13 callbacks receive the row directly.
        var candidate = args.length > 1 ? args[1] : args[0];
        await runAdventureExport(compendium, candidate);
    };

    const modernContextMenu = foundryMajorVersion() >= 14;
    const entry: any = {
        icon: modernContextMenu ? "fa-solid fa-download" : "<i class='fas fa-download'></i>"
    };
    if (modernContextMenu) {
        entry.label = "ADVENTUREBUNDLER.BundleAdventureButton";
        entry.onClick = exportAdventure;
    } else {
        entry.name = "ADVENTUREBUNDLER.BundleAdventureButton";
        entry.callback = exportAdventure;
    }
    entries.push(entry);
}

Hooks.on("getCompendiumEntryContext", addExportContextMenuEntryHook); // <= V12
Hooks.on("getAdventureContextOptions", addExportContextMenuEntryHook);// >= V13

// Add import button to adventure compendiums
Hooks.on("renderCompendium", (
    compendium: Compendium<Document>,
    maybeHtml: HTMLElement | [HTMLElement]
) => {
    // Foundry V13 passes an HTMLElement directly, but in older versions it may
    // be wrapped in a jquery wrapper that can be unwrapped as if it were an array
    let html: HTMLElement;
    if (Symbol.iterator in maybeHtml) {
        [html] = maybeHtml;
    } else {
        html = maybeHtml;
    }

    if (isAdventureCompendium(compendium) && game.user.isGM && !compendium.collection.locked) {
        const importIcon = document.createElement("i");
        importIcon.classList.add("fa-solid", "fa-upload");
        const importLabel = game.i18n.localize("ADVENTUREBUNDLER.UnbundleAdventureButton");
        const importButton = document.createElement("button");
        importButton.type = "button";
        importButton.appendChild(importIcon);
        importButton.appendChild(document.createTextNode(importLabel));

        importButton.addEventListener("click", async (event) => {
            event.preventDefault();
            const picker = document.createElement("input");
            picker.type = "file";
            picker.accept = ".zip";

            picker.addEventListener("change", async (event) => {
                const bundleFile = picker.files?.[0];
                if (bundleFile != null) {
                    try {
                        await importBundle(bundleFile, compendium.collection);
                    } catch (err) {
                        const message = err instanceof Error ? err.message : String(err);
                        const localizedMessage = game.i18n.format("ADVENTUREBUNDLER.BundleImportFailed", { message });
                        ui.notifications.error(localizedMessage, { localize: false, console: false, permanent: true });
                        updateBundleProgress({
                            label: game.i18n.localize("ADVENTUREBUNDLER.ImportErrorProgressMessage"),
                            pct: 100
                        });
                    }
                }
            });

            picker.click();
        });

        html.querySelector(".header-actions")!.appendChild(importButton);
    }
});
