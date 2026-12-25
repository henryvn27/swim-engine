# Synthetic native-grade connected junction prototype

**Synthetic fixture only.** This is an offline CPU geometry/QA prototype in scripts, not a game import, a real Atlanta component, a road-source acquisition, or a runtime grade change. The [real junction source-area gate](atlanta-junction-source-area.md) remains mandatory; the actual bounded Edgewood/Boulevard pre-gate failed all arms, terminals and public walk/land support. Nothing here authorizes overriding that failure.

Run:

    node --test tests/atlanta-synthetic-native-junction.test.js tests/atlanta-junction-source-area.test.js

The fixture deliberately constructs a globally anchored 34×34 native 1m grid, fractional local sample-centre origin (−16.5,−16.5), two 578-point native blocks with global row/column identity, synthetic absolute heights H=300+.02x+.012z, and one local subtraction of 300. Walk/land rise +0.12m is **explicit generated fixture truth**, not a curb offset inferred from raster elevation. Native cells are fully supported by construction except the negative tests; no extrapolation from another grid or DEM fallback. A smooth deliberately inaccurate old grade uses an interior error that vanishes at the known terminal boundaries. The transformed source is evaluated independently at each world-space vertex from the same source triangles, not a local region-relative lattice or a new arbitrary taper.

## Shared geometry contract tested

- Four ordinary 6.3m strips, each eight existing 1m station intervals, with original four-corner/two-triangle (18 number) layout, and a common junction fan. Keep the existing plan x/z, station ranges and exact shared mouth/world vertices; no geometry widening, source-dependent path changes or bridge/deck additions.
- Source-gate entire component before transformation: road junction and all arms, actual generated walk/land areas, and all 36 required unchanged outer terminal segments (4 road / 24 walk / 8 land). Terminal compatibility means source area fully supported and old section within 0.12m; admitted terminal vertices retain their **exact old heights**. A known small 0.03m mismatch is retained without eliminating the outer seam. A fully supported nonlinear source ripple that cannot be represented by the existing strip/fan geometry within 0.06m is rejected rather than adding an unsupported cross-section shape.
- A common world-space vertex registry per declared surface level generates shared road/mouth edges and the walk/land upper surfaces. Each of the 72 synthetic curb sides has existing road lower edge and walk upper edge with exact shared vertices. All generated same-level tops partition with zero positive projected overlap, and the walk/land outer vertices are identical. This synthetic flush outer land seam and curb step are known fixture geometry, not evidence of a surveyed real street.
- Independent clipped region windows centered at −8 and +8, radius15m, retain the same global patch hash and compatible world-space planes even though the clipped mesh buffers differ. Geometry planes are clipped in world coordinates, not refitted relative to a streaming center. The visible and collider buffers in each region are exact copies of the same generated topology. Tests instantiate actual Three raycast meshes and independent Rapier trimesh worlds, and exercise the existing PhysicalRegion.verify contact-height handoff gate with a synthetic pose and four wheel locations. No real vehicle control or live patch swap.

## Synthetic results

| Check | Result |
|---|---|
| Exact supported projected road area | 265.600m² / 265.600m² |
| Exact supported projected walk area | 166.400m² / 166.400m² |
| Exact supported projected land area | 44.000m² / 44.000m² |
| Known generated old mean signed road error | +0.264257m |
| Fitted target maximum planar error | 5.6844e−14m (before Float32) |
| Shared mouth edges | 4/4 |
| Unmatched curb edges | 0/72 |
| Same-level positive-area overlap | zero |
| Visible versus actual Rapier top ray comparisons | 672; max distance difference 7.722e−7m |
| Visible versus analytic source top (Float32 mesh) | max 9.807e−9m |
| Actual lateral visible/Rapier curb ray comparisons | 4 |
| Existing PhysicalRegion.verify synthetic four-wheel overlap checks | 5, all passed, maxDelta0 |

17/17 combined focused tests pass: eight new synthetic geometry/source/terminal/physical tests plus nine existing exact area/terminal tests. Negative controls reject a missing native pixel, incompatible unchanged 0.25m terminal, unreviewed other layer/bridge-like member, and an independently supported 0.10m nonrepresentable source ripple. This establishes exact fixture mechanics only; it does **not** demonstrate current public Atlanta source compatibility, actual street engineering, real terrain/curb heights, actual driving over the junction, lane paint regeneration, or runtime integration. A real candidate still requires complete source/public semantic and terminal evidence, unchanged external geometry and layer checks, supported road shape and curb/land junction, actual road/paint/sidewalk reconstruction with the current product contracts, deterministic streaming geometry, real browser/playtest and all release approvals. No production edits or source fetch are included.
