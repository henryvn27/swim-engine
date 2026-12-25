# Fictional parked vehicles, PCM public surface lot

Local opt-in only: `/atlanta-drive.html?place=ponceParking&parked=1`.
No live or surveyed individual parked vehicles, private lots, emergency
operations, or autonomous-driving authority are represented.

The actual 117 parking spaces use the same ten original stall-row reconstructions
as `pcmParkingPaint`, from the public Fulton County 2024 orthophoto
([Pictometry2024_NAIP MapServer](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer))
and the existing public OSM surface parking polygon w334574756, Georgia
snapshot 2026-12-23 (ODbL). No external reference imagery is bundled.
Occupancy, vehicle type and paint are seeded fictional choices. The
existing camera/physics manual parking exercise retains its clear approach
and target-space area. No new routes or access permissions are created.

Five existing low-poly, CC-BY-4.0 audited SWIM assets represent a Model 3,
CR-V, Odyssey, Prius and Impala, using existing canonical exterior
dimensions and authored axes. See PUBLIC_ASSET_MANIFEST.json and
THIRD_PARTY_NOTICES.md for source/attribution. No added logo textures.
Actual hull bounds inside the mapped public lot, four wheel positions, road
surface overlap, same-layer physical wall overlap and small terrain
plane residuals determine accepted poses. Static virtual obstacles are
conservative oriented body hulls, not exact crash models, and only actual
rendered meshes share those poses. No controller receives them directly.

The same region generator serves initial physical startup and the district
worker; occupancy is deterministic and whole-lot bounded inside the active
physical district. Actual source-tile CPU audit at 720 m radius found 24
vehicles: 7 Impalas, 7 Priuses, 3 Model 3s, 3 CR-Vs and 4 Odysseys;
moving the district center 250 m east retained the exact same 24 poses and
864 collider indices. No pose changes in the overlap. Renderer source
assets load before any parked colliders are created, with a clear failure
instead of invisible props. Existing ranked/Daily/normal SWIM is unchanged.

Tests: `node --test tests/atlanta-parked-vehicles.test.js tests/atlanta-pcm-site.test.js tests/atlanta-ambient-handoff.test.js`
passed 9/9, including a real Rapier ray into a stationary body and adjacent
empty pavement remaining clear. Actual integrated browser GLTF/rendered
view and driving proof remain a separate gate.

## Actual browser check

Exact candidate `c72b996`, local Chromium/Metal 1440×900, normal manual
PCM entry with `parked=1&graphics=materials`: 24 instanced models and 24
physical pose records, five distinct types, no missing model or browser page
errors. The start/moving/end rendered views visibly include several
different stationary vehicle silhouettes on the left lot row; all 24 are
not simultaneously within that camera frustum. A measured manual drive
traveled 33.70 m, accelerated to 35.93 mph and came to a complete stop,
retaining all four wheel contacts and zero impacts. Scope is the fictional
parked population and manual movement, not every pavement seam or actual
live occupancy. No public deployment.
