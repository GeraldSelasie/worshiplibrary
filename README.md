# WorshipLibrary

A standalone worship songbook. Upload index.html and .nojekyll to the root of this repository.

## Publish once

1. In GitHub, create a repository named worshiplibrary.
2. Upload index.html and .nojekyll, then commit the files.
3. Open Settings > Pages.
4. Select Deploy from a branch, main, / (root), and Save.
5. Open the website address shown by GitHub Pages.

GitHub Free requires a public repository for Pages. This index.html includes the 59 songs and 6 playlists from your latest supplied export. Uploading it to a public repository makes that embedded content public. Decide whether to include the songbook or publish an empty app before uploading.

## Future updates

Export your current HTML and JSON backup from the running app and supply the HTML for the next code update. Keep the hosted storage key logic intact. Replace index.html in this same repository and commit the update. Keep the same website address. Existing saved library data in that browser takes priority over embedded starter data. App updates do not sync libraries between devices.

If using a new domain, device, browser, or cleared browser storage, import your JSON backup. Do not upload private backup files to this repository.

A downloaded HTML copy remains usable offline. Future code updates should be made to the GitHub Pages source, or adapted to preserve its stable hosted storage key.
