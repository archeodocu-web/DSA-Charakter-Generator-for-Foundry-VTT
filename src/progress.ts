/**
 * Progress reporting compatible with older Foundry versions while using the
 * supported Notifications progress API on Foundry V13.332 and newer.
 */
export interface BundleProgress {
    label: string;
    pct: number;
}

let activeProgress: any | null = null;

function supportsProgressNotifications(): boolean {
    const [major = 0, minor = 0] = String(game.version).split(".").map(Number);
    return major > 13 || (major === 13 && minor >= 332);
}

export function updateBundleProgress(progress: BundleProgress): void {
    if (!supportsProgressNotifications()) {
        // Legacy fallback for Foundry V12 and early V13, before progress notifications.
        SceneNavigation.displayProgressBar(progress);
        return;
    }

    const pct = Math.max(0, Math.min(1, Number(progress.pct) / 100));
    if (activeProgress == null) {
        activeProgress = ui.notifications.info(progress.label, { progress: true, console: false });
    }
    ui.notifications.update(activeProgress, { message: progress.label, pct });

    // Let a subsequent operation create a fresh notification rather than reusing a completed one.
    if (pct >= 1) activeProgress = null;
}
