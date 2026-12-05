# Routes

Installable web app (PWA) for Artistry Pavers LLC to plan site visits. The app's name on the home screen and in the interface is **Routes**. The GitHub repo and Pages URL stay `artistry-route` / `https://artistry-suite.github.io/artistry-route/` so existing installs and the shared `artistry-suite-connection` key keep working. Sheet writes still use Added By / Last Updated By = `Route`.


Live: https://artistry-suite.github.io/artistry-route/

- **Route Planner**: client fields (Name, Street, City, State, Zip, Phone, Email) plus a short visit note.
  "Pick client from list" reads the Artistry Suite Data sheet (newest first); typing a client by hand always works.
  "Add to Pending Visits" saves on the phone first, then writes the client to the sheet (Added By / Last Updated By = `Route`).
- **Address suggestions (v1.1)**: typing in Street (3+ characters, 300 ms debounce) shows up to 5 suggestions from Photon (photon.komoot.io, free, no key, autocomplete allowed; biased to Palm Beach Gardens, Florida first, US only). Tapping one fills Street, City, State, Zip and saves lat/lon with the visit, so its pin needs no separate geocode. Manual typing always works; if suggestions fail nothing breaks. State is pre-filled with FL (Victor's request; overrides the blank-state rule in CLIENT-SYNC-INSTRUCTIONS).
- **Pending Visits** (up to 15, ~10 visible, then scroll): one line per visit, ⋮ menu (Open / Edit, Move to Active, Delete), ⠿ drag handle on the right edge (right thumb).
- **Active Visits**: drag from Pending (and back). Row order = stop order. Tap-to-call (Phone or Google Voice). Press and hold a row to Archive
  (stamps the visited date). Dragging only starts from the ⠿ handle, so press-and-hold never fights the drag.
- **Map**: Leaflet + OpenStreetMap tiles (free, no key), one numbered pin per Active visit. Addresses without saved coordinates are geocoded with Nominatim
  (max 1 request/second, cached per address in `route-geocode`), tried as: full address, without city (OSM's city often differs from the mailing city), street without number (approximate pin), then Photon. Misses are retried when the app opens and when the phone is back online.
- **Create Route**: Google Maps directions link from the current location through the Active stops in order. Google allows 9 waypoints
  plus the destination per link, so longer days are split into several links.
- **Archive**: archived visits with the visited date, newest first; Restore sends a visit back to Pending.
- **v1.2**: The home-screen and in-app name is Routes (new icon, cream background with a green dotted route to a red pin). Repo and URL are unchanged.
- **Settings**: language (EN/ES), Dark/Light, sound, call button (Ask / Phone / Google Voice), Client list connection, Backup & Restore, version.

## Client list connection
Same protocol as Artistry Estimates v1.4 (`/workspace/artistry-suite-data/CLIENT-SYNC-INSTRUCTIONS.md`).
The Apps Script URL and private key are typed into Settings and stored only in the device's localStorage under the shared key
`artistry-suite-connection` (shared with the other Artistry apps on `artistry-suite.github.io`). An older Estimates setting
(`ae-settings.sheetUrl/sheetKey`) is migrated automatically. The key is never in this repo, in backups, or in exports.
Other localStorage keys: `route-settings`, `route-visits`, `route-clients` (cached client list), `route-sheet-queue` (offline writes), `route-geocode`.

## Tests
`tests/` runs the real shared `Code.gs` inside a Google Apps Script mock and drives the app with Playwright at a phone viewport.
No request ever goes to the real script: the app is pointed at a fake URL that the test intercepts.

## Shipping
Libraries are vendored in `vendor/` (Leaflet 1.9.4, SortableJS 1.15.6). To ship an update: change files, bump `APP_VERSION` in `app.js`
and the `CACHE` name in `sw.js`, then push to `main`.
