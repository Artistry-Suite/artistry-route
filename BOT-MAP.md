# Routes — BOT-MAP

## Purpose
Routes is an installable PWA (English/Spanish) that Victor Fernandez (co-owner, Artistry Pavers, L.L.C.) uses to plan hardscaping site visits in Palm Beach County, Florida.

## Locations
- Repo: https://github.com/Artistry-Suite/artistry-route (main; published with GitHub Pages)
- Live: https://artistry-suite.github.io/artistry-route/
- Local main checkout: /workspace/repos/artistry-route
- Preview worktrees: /workspace/artistry-route-work/ ; preview screenshots: /workspace/artistry-route-preview/
- Shared Apps Script: /workspace/artistry-suite-data/apps-script/Code.gs

## Files
- index.html — all screens, start screen, call/text choosers, copyright footer and pop-up
- app.js — app logic and EN/ES strings (UI)
- style.css — dark/light styling and the 30px right-thumb scroll strip
- sw.js — service worker and offline cache
- manifest.webmanifest — PWA install settings
- assets/, icons/, favicon.ico — logo and icons
- sounds/ — click and coin sounds
- vendor/ — Leaflet and SortableJS
- tests/e2e.cjs — Playwright tests (mocked endpoint only)
- tests/gas-mock.cjs — runs the shared Code.gs against fake in-memory sheets
- README.md — feature and usage notes
- LICENSE — proprietary copyright notice
- BOT-MAP.md — this file; update it in the same commit as any change

## Features (app.js unless noted)
- Navigation / start screen / Hub link: showView, enterFromStart, goHome
- Add and edit visits, pick clients: formRecord, openVisit, openPicker, renderPickList
- Address autocomplete: onStreetInput, photonSearch, parsePhoton
- Pending / Active lists and dragging: renderLists, rowHtml, syncFromDom, moveVisit, sortOpts
- Expand address and visit notes: toggleRow, setExpanded, xaddrHtml, saveNoteBox, saveAllNoteBoxes
- Delete a visit (device only): deleteVisit
- Archive, Archive All, restore: archiveVisit, archiveAll, renderArchive
- Calls and texts: startCall, startText, voiceIntentUrl, voiceSmsUrl
- Map and geocoding: ensureMap, updateMap, ensureGeocode, geoSteps, coordsFor
- Create Route (Google Maps): routeStops, buildRouteLinks, clearRouteLinks
- Cloud save/load and Sync from Cloud: saveToCloud, loadCloudVisits, applyCloudVisits
- Client sync: sheetCall, fetchClients, syncVisitToSheet, flushSheetQueue
- Settings, language, theme: renderSettings, saveSettings, applyLanguage, applyTheme, t
- Backup and restore file: backupJson, restore handler in app.js
- Offline updates: sw.js; hasUnsavedWork, showUpdateBar
- Copyright footer and pop-up (v1.10): app.js bindCopyright; index.html #copyright and #copyright-overlay; style.css .copyright

## Shared data
Artistry Suite Data Code.gs (ask Victor before changing it; only add, never alter other apps' tabs or actions):
- Clients: GET ping, list and upsert via sheetCall; Code.gs doPost also supports upsert
- Routes Visits: POST saveRouteVisits saves Pending, Active and Archive; GET loadRouteVisits returns the saved snapshot. Loading replaces local Pending and Active only.
- localStorage route-visits: visits, including visit notes (notes stay out of Clients)
- localStorage route-settings: language, theme, sound and call settings
- localStorage artistry-suite-connection: shared {url, key}; never put the key in code, repo, backups, exports or chat
- Other localStorage: route-clients (client cache), route-sheet-queue (offline writes), route-geocode (geocode cache)

## Publishing
- Show Victor a preview first. Publish only after Victor himself approves.
- Version goes up by one per release (v1.x). Bump APP_VERSION in app.js, CACHE in sw.js, and the static labels in index.html.
- Run tests only against the mock: NODE_PATH=/workspace/artistry-route-work/pw/node_modules node tests/e2e.cjs
- Release: fast-forward main, add an annotated tag, push, and verify the live site.

## Quirks
- Google Voice text on Android only opens the Voice app through the /mobileapp/open intent (voiceSmsIntentUrlV18); Chrome cannot open a specific chat. The number is copied to the clipboard.
- State is always filled in as FL.
- Drag handle is on the right; keep the right-thumb scroll strip clear.
- Call and text choosers always ask (Phone/Messages or Google Voice); no remembered default.

## v1.10
Added the copyright notice copied from Launcher v1.16: footer and pop-up on the start screen, LICENSE, and header comments in app.js, sw.js, style.css and index.html.
