# Changelog

## 0.3.2
- Decode URL-escaped filenames such as `%20` into their real filenames when exporting and importing assets.
- Keep compatibility with older ZIP bundles that stored percent-encoded names literally.
- Re-link Adventure file references to the decoded destination paths so audio files and other assets load correctly.
- Use Foundry's namespaced FilePicker implementation on newer Foundry versions to avoid the deprecated global API.

## 0.3.1
- Updated the Foundry compatibility declaration to support Foundry V12 and declare verification through Foundry V14 build 14.371.
- Kept the original asset filename and nested-folder preservation behavior from 0.3.0.
- Updated the runtime's displayed bundle version to 0.3.1.


## 0.3.0
- Preserve original asset filenames during export instead of replacing them with `asset_0`, `asset_1`, etc.
- Preserve each asset's relative folder hierarchy inside the ZIP and recreate those subfolders during import.
- Avoid filename collisions by adding a numbered suffix only when two bundled paths would otherwise overwrite each other.
- Continue importing older 0.2.x bundles that use generated `asset_N` filenames.
- Reject unsafe archive paths containing parent-directory traversal segments.

## 0.2.9
- Changed the Foundry package ID to `adventure-packager` and the displayed title to **Adventure Packager**.
- Note: the new package ID creates a separate Foundry settings namespace; old `adventure-bundler` settings are not automatically migrated.

## 0.2.8
- Fixed export-menu click failure (`Cannot access 'n' before initialization`) caused by a minified lexical-name collision.
- Isolated context-menu target normalization from export processing.
- Kept V14+ context-menu fields (`label`, `onClick`) and progress notifications introduced in 0.2.7.

## 0.2.7
- Updated V14+ context-menu entries to `label` and `onClick`.
- Updated V13.332+ export/import progress reporting to Notifications progress updates.
- Kept a legacy compatibility branch for older Foundry versions.
- Renamed the visible module title to Adventure Importer & Exporter.
