# Atlanta spatial tiles

The map is a georeferenced **game-world database**, not a lane-level HD map. The
MIT-licensed importers produce a separate ODbL database from the Georgia
OpenStreetMap extract (Geofabrik dated snapshot 2026-12-23). Keep attribution
visible in the map/about UI, link to [OpenStreetMap copyright](https://www.openstreetmap.org/copyright),
and make the derivative database downloadable under ODbL. Do not license the
geographic database as MIT or as proprietary data.

## Reproducible region

- Geographic bounds (west,south,east,north): -84.60,33.59,-84.22,33.97.
- Public downtown origin: -84.388,33.749. NAD83 UTM zone 16N (EPSG:26916).
- One simulation unit is one metre; x east, z south, y elevation.
- Default tile size 512 metres; 256 supported. Tile coordinates are floor(x / size)
  and floor(z / size), including negative indices.
- A 0.005-degree node halo preserves boundary-crossing geometry where possible.
  The rectangular import includes neighboring areas beyond the ring.
- Missing source geometry/metadata is not synthesized by the importer.

Run with Python and `osmium`, `pyproj` installed, and a public dated PBF input:

```sh
python scripts/atlanta/extract-world-tiles.py georgia-261223.osm.pbf --out /path/to/data/atlanta-osm-2026-12-23-v2
python scripts/atlanta/verify-world-tiles.py /path/to/data/atlanta-osm-2026-12-23-v2
python scripts/atlanta/extract-scenery-tiles.py georgia-261223.osm.pbf --out /path/to/data/atlanta-scenery-2026-12-23-v1
python scripts/atlanta/verify-world-tiles.py /path/to/data/atlanta-scenery-2026-12-23-v1
python tests/atlanta/test_extract_world_tiles.py
python tests/atlanta/test_extract_scenery_tiles.py
```

Keep these generated data packages outside the MIT code repository; distribute
the ODbL database separately. Extraction refuses to overwrite any existing
output directory. It uses two bounded-area passes and a bounded LRU set of
temporary spool files, with a single libosmium worker per pass.

## Full database format

`manifest.json`: projection/origin, region/version, source SHA-256, attribution,
per-tile relative path, compressed length/hash/feature counts, source limitations,
aggregate counts, and I-285 directed graph connectivity. `LICENSE.txt` explains
which data is ODbL.

Each `tiles/<x>/<z>.json.gz` is compressed JSON; request on demand and decompress
with e.g. `DecompressionStream("gzip")` when hosted as an opaque gzip file
(rather than HTTP Content-Encoding). A tile holds:

- `roads`: motor-road geometry, stable OSM way/run IDs, original ordered node
  IDs, projected points, highway/oneway/lanes/layer/bridge/tunnel/access/turn/destination
  tags. Road category alone is not a grant to drive through a prohibited/private way.
- `paths`: pedestrian/cycle paths, construction/proposed and other highway
  features separately categorized; not treated as active driving roads.
- `buildings`: stable `w<id>` or `r<id>`, shape with one or more
  `{outer,holes}` polygons, source physical and building-use tags. Relations are
  assembled from exact shared OSM endpoints; incomplete or ambiguous areas are
  omitted and counted, without fake geometry.
- `controls`: mapped signal, stop, give-way, crossing, barrier and junction
  points. `connected` marks whether the original node appears in imported roads/paths;
  it does not imply actual signal phases.

The same feature is replicated across intersecting tiles so a nearby scene can
load independently. Deduplicate by type plus ID; road source-node IDs are stable
across tile boundaries. Never create real junctions just because two projected
XY line segments cross; use shared original node IDs and source bridge/layer tags.
`relations.json.gz` contains route and restriction relations, with `complete`
flag. Apply only complete restrictions. This is an extraction, not a lane planner.

## Scenery layer

Separate versioned package with identical tile index/projection. Layers include
mapped landcover, parks, water, woodland/tree points, parking, street furniture,
barriers, named public landmarks, walkways and rail. Public building-style
enrichment is keyed by the same OSM `w/r` ID as the full database: shape remains
in the full database; style includes source physical form, material/colour,
roof, levels, height, historic and architecture tags where available. The
building-style point is an index only. Never mistake a generic procedural facade
or unmapped tree for a verified measured feature. All address and contributor
metadata are excluded. Public names retained only for public landmark classes.

Terrain is a separate USGS 3DEP public-domain layer. Bare-earth elevation is
not a measured bridge deck. Real signal timing and HD lane marking geometry are
not provided by these data.

## Verification

The verifier independently reads every tile, checks the compressed SHA-256 and
tile bounds, confirms repeated IDs have identical geometry/tags, validates closed
polygon rings and shared OSM node coordinates, confirms complete route
restriction members exist, recalculates the I-285 directed strongly connected
components, and reports feature coverage near public Atlanta landmarks. It is
data-level verification, not proof of rendered/driveable road network or real
autonomous driving. Perform separate renderer, traffic and simulated-sensor QA.
