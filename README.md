# GTA:Bucks

A top-down cartoon driving game set in Beaconsfield, for phones and desktops, with online rooms for up to 4 players.

**Status:** stage 1 (driving) built, awaiting playtest. See [PLAN.md](PLAN.md) and [PROGRESS.md](PROGRESS.md). Tests: `node tests/run.js`.

- `map.js`: roads, buildings and land cover, in metres (generated, don't edit)
- `tools/fetch_overture.py`: downloads the source data to `tools/osm/` (not committed)
- `tools/build_map.py`: turns that data into `map.js`

To rebuild the map: `pip install pyarrow s3fs shapely`, then run the two scripts in that order.

The site is plain static files, so GitHub Pages can serve it from the root of `main`.

Cloudflare can serve it too: `wrangler.jsonc` publishes the repo root, and `.assetsignore` lists what to leave out.

Map data © OpenStreetMap contributors, ODbL, via Overture Maps.
