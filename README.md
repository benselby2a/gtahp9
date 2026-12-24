# Grand Theft Beaconsfield

A top-down cartoon driving game set in Beaconsfield, for phones and desktops, with online rooms for up to 4 players.

**Status:** stage 4 (trouble) built, awaiting playtest. See [PLAN.md](PLAN.md) and [PROGRESS.md](PROGRESS.md). Tests: `node tests/run.js`.

- `map.js`: roads, buildings and land cover, in metres (generated, don't edit)
- `tools/fetch_overture.py`: downloads the source data to `tools/osm/` (not committed)
- `tools/build_map.py`: turns that data into `map.js`
- `tools/build_trees.py`: finds the town's trees in a map of tree heights, and which are evergreen from winter and summer satellite photographs, into `js/treedata.js`

To rebuild the map: `pip install pyarrow s3fs shapely`, then run the two scripts in that order.

The site is plain static files, so GitHub Pages can serve it from the root of `main`.

Multiplayer runs on the Cloudflare Worker `gtahp9` (`wrangler.jsonc`).

Map data © OpenStreetMap contributors, ODbL, via Overture Maps.

Heights of the ground: Terrain Tiles on AWS (Mapzen), from Environment Agency laser surveys © Environment Agency, Open Government Licence v3, and EU-DEM, produced using Copernicus data and information funded by the European Union.

Tree heights © Meta and World Resources Institute, Global Canopy Height Maps, CC BY 4.0.
Which trees are evergreen: contains modified Copernicus Sentinel data 2022–2025.

Sounds: real recordings by many people, under CC0, CC BY and CC BY-SA. Each is credited in [sounds/CREDITS.md](sounds/CREDITS.md).

Logo: drawn with Bowlby One by Vernon Adams (SIL Open Font License).

Music: Kevin MacLeod (incompetech.com), CC BY 4.0. See [music/CREDITS.md](music/CREDITS.md).
