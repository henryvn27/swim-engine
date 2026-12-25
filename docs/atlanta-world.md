# Atlanta beta world

One shared geographic world for regular SWIM and SWIM FSD. Atlanta data is
separate from the MIT game code and the existing Daily/ranked courses. The
map preview is not yet a playable world or an autopilot release.

## Source
- Geofabrik Georgia OSM extract dated 2026-12-23; checksum and projected
  bounds in public/atlanta-data/manifest.json.
- 19,869 road segments, 77,260 road nodes, 9,923 closed building footprints,
  8,844 mapped controls, and 842 road/restriction relations.
- Road graph follows shared OSM nodes and directional tags, not geometric
  crossing. 6,764 road segments have lane counts; only five have width tags.
- 1,154 buildings have height or level information. Other building heights
  and widths, illustrative lane markings, and bridge offsets are estimates.
- Projected NAD83 UTM zone 16N, +X east, +Z south, one metre per unit.
- OpenStreetMap data is ODbL, separate from MIT source. See data license.

## Next gates
1. Verify the real Perimeter ring connectivity, Connector/I-20 interchange,
   and major ramp topology. Check GDOT exit maps and mapped turn restrictions.
2. Integrate USGS 3DEP elevation and explicitly approximate bridge ramps.
3. Shared streamed road and collider meshes, intersections, grade separation,
   traffic and lane-marking rules; prove manual driving before FSD routing.
4. Add Atlanta to both world selectors as a beta (casual only, not Daily or
   ranked). Both forms reference the same versioned data and engine adapter.
5. Verify driving through junctions, city streets, ramps, parking sites and
   sensors at acceptable desktop/mobile performance. Keep AP-era navigation
   restrictions and sensor-only driving intact.

### Verified source integrity
The imported I-285 mainline alone forms two complete, directed carriageway
loops (1,190 and 1,181 graph nodes; 444 ways; 201.93 km combined mapped
centerline length). Each node has one outgoing mainline edge. This verifies
ring topology, not the drivability of yet-unbuilt ramps and junctions.

### Terrain import
USGS 3DEP 1/3 arc-second public-domain GeoTIFF (March 2026), read by HTTP range
requests, not a full 476 MB download. A 100 m metro grid and 20 m downtown
grid retain 280,678 valid samples. Region elevations 147.5–467.0 m; downtown
238.9–330.0 m. The source stores bare-earth elevation, not bridge decks;
road grade offsets are provisional preview only and cannot be used directly
as driveable ramps. See terrain.json source and sample spacing.

### Physical surface pilot
Road surface generation subdivides original geographic ways into metre-scale
triangles, spatially indexed for nearby loading. Grade offsets are inferred
across actual connected node IDs with a bounded 6% approach slope; grade
crossings with no shared node remain separate. This is a provisional
road-deck model, not measured elevation. RigidCar now accepts optional
shared ground trimeshes while the ordinary flat-ground game is unchanged.
An actual I-75/I-85-area motorway OSM way 9108911 test on imported USGS heights
drives 52.44 m (21.78 m/s final) with all four wheels in contact and zero
other contacts. Junction surfaces, building/rail colliders, traffic,
streaming lifecycle, close-up renderer and both product world selectors
remain to be built and verified; this is not a playable beta.

### Local manual-world prototype
The shared Atlanta runtime can now construct a limited map-defined Connector
district, sample the actual terrain, and provide the same road triangle mesh
to the existing vehicle physics. It starts in a real mapped lane instead of
an arbitrary zero-coordinate road. A second actual Rapier test travels 14.58m
with four wheel contacts on way 337901413. It still needs free-roam tile
streaming at world scale, real intersections, obstacles and traffic, and a
rendered chase view. Road marking geometry comes from the same physical
triangles; lane boundaries inferred from source counts are illustrative.
Building type styles and near-facade grids are deterministic and preserve
known material, colour, roof and levels tags; defaults explicitly estimated.

### Local mobile manual-driving pilot

The Atlanta pilot reuses SWIM's existing pointer-based TouchDrive controls, with independent multitouch steering and pedal holds; no motion permission is requested. Keyboard driving remains available. Portrait chase camera framing keeps the car above the pedals; landscape preserves the road view. Both pointer capture cancellation and page blur clear held controls.

Actual Chromium viewport/touch emulation at 390×844: 204.02 m, peak22.72mph, 1,391 measured display frames (median16.7ms/p95 16.8ms/max100.1ms), all four wheels contacting and no impacts/page errors. One real streamed district swap retained all seven current NPCs' poses and IDs (an earlier normal offscreen retirement left seven at handoff), no support faults; all controls released after stopping. Separate 844×390 touch drive in the PCM entrance/parking lot: 43.79 m, simultaneous Gas+left steering produced an18.14° turn, then Brake stopped the car; no impacts/errors or wheel-contact loss. First manual test's off-road steering outcome was not counted as a successful route. These are actual desktop-host mobile-browser emulations, not measurements on a physical phone. The standalone local viewer still has no FSD engagement and is not a published shared beta.

### Ordinary SWIM/FSD production artifact boundary

Both ordinary production builds now disable Vite's recursive `public/`
copy. The build copies exactly the existing approved icon, preview
image, font and associated notices; unknown files and local Atlanta
data mounts are never implicitly bundled. Approved files and their
path components must be regular files/directories, not symlinks, and
missing assets, output collisions or unexpected top-level Atlanta
data fail the build. The local Vite dev server still resolves its
explicit local data mounts normally. The separate local Atlanta
artifact keeps `publicDir:false` and copies only its own icon.

This is a packaging safety boundary, not permission to publish the
Atlanta database. The tracked original ODbL source and local optional
reference layers remain in place. A future public Atlanta data mount
needs separate verified licensing, versioning and attribution.

Run `npm run test:public-build-assets` for the actual normal SWIM and
FSD Vite builds against clean and disposable mounted-reference public
directories; the test verifies all approved bytes, HTML/CSS references,
production bases, and absence of unexpected data. The clean and
mounted fixtures yielded identical HTML, references and asset counts
(84 SWIM / 94 FSD top-level bundle entries). The separate dedicated
preview build produced only its entry, icon and bundles. No deployment.

### Passive local sensor bench (local DEV verification)

An explicit loopback development query `citySensors=1` adds a passive
sensor panel to the existing manual Atlanta pilot. It does not enable
Autopilot, change the manual driver, select an AP version, or deliver
map/actor state to a driving controller. The compiled local-preview
artifact and normal production builds do not include this DEV panel.

The single forward camera uses the existing SWIM FSD estimated optical
rig (320×180, 60° horizontal field of view, −5° pitch), on the actual
Atlanta model-floor-relative anchor. Its image is the actual rendered
scene, not an annotation synthesized from road geometry. The same
post-physics tick also supplies the existing approximate 120m
forward radar rays, 12 geometric ultrasonic stations and body-frame
ego speed/motion/yaw-rate measurements. Only pixel bytes, quantized
echoes, local mounts/bearings, relative simulation time and a local
generation are exposed; no road/collider/actor identities or exact
world position. Echoes are not vehicle classifications and do not
establish a clear lane. The one target is reused and sampled at a
bounded 10Hz simulation cadence, only after a real physics step.

A successful physical and visual district installation invalidates
the old generation before another capture. Disabled staged meshes
remain excluded from Rapier echo sampling. The next packet requires
a fresh physics step; map pause, hidden page, collapsed panel and
sensor failure also clear the previous packet. An inconsistent
ambient scene/echo frame is not displayed. Default manual mode has
no sensor allocation or capture; no driving controls are added.

Focused CPU tests cover the original optics re-export, model-floor
anchor and orientation, raw vertical flip, renderer-state restoration,
actual Rapier echo occlusion and disabled incoming collider, fresh
generation/timestamps, read-only packet schema and unchanged sensor
helpers. The dedicated production preview was built and verified to
exclude the passive module, UI and observer. Actual Chromium tests on the original isolated `0f995e5` bench,
with the same source datasets and ordinary player controls, completed
four cases:

- Default manual (panel absent): 230.40 m, moving region installation
  at 1.29 mph. Sensor panel enabled: 230.17 m, moving installation at
  3.12 mph. Four wheel contacts throughout, zero impacts and no page or
  request errors in both. A first default run immediately after closing
  the map stalled at 3.42 m with no impact; after a one-second settle
  and fresh ordinary accelerator press the repeated route completed.
  This existing map-input edge case is not resolved by the sensor bench.
- Sensor route: 239 observed captures, fresh generation 0 → 2 on map
  pause/resume then 3 at district installation; no stale-generation swap.
  Displayed 320×180 bytes exactly matched actual RGBA readback on each
  sampled packet, all sensor timestamps agreed and the body-frame-only
  packet schema held. Actual camera road view was unobstructed apart from
  a few pixels of the car hood at its bottom edge.
- Ambient pilot, stationary for seven seconds: eight actual NPC bodies,
  zero support faults, 71 observed captures; 27 to 24 radar echoes in
  sampled packets. No claim of vehicle identity or clear lane from raw
  radar echoes. The sampled road/traffic views had no nearby ultrasonic
  returns; actual Rapier unit tests cover occlusion and near hits.
- 390×844 DPR2 mobile-browser emulation: normal touch Gas then Brake,
  8.20 m, stopped with four wheel contacts, zero impacts/errors. Sensor
  canvas matched raw pixels; pedals remained accessible. The expanded
  collapsible panel partly covers the chase car, so this is a basic
  usability gate, not polished mobile UI.

Observed desktop default and sensor p99 frame intervals were both
16.8 ms across these two scoped route runs, with maximum intervals of
83.2 and 100 ms respectively; this is not a general FPS or overhead
claim. Ambient/mobile were separate short tests, not physical-phone
benchmarks. Actual city camera/radar/ultrasonic observations do not
constitute parking, perception, navigation, or autonomous driving.
