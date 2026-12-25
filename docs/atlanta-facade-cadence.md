# Optional desktop generic facade cadence (experimental)

Generic window generation previously restarted at every source footprint edge,
including redundant intermediate nodes on a single nearly straight exterior.
That double setback yields an oversized bay gap even though the underlying
wall has no corner. The original glazing is explicitly illustrative, not an
observed window schedule. A source-node change alone is not visual proof.

The optional rendered/materials desktop view can redistribute existing bays
along a source run only if every intermediate vertex is within 1cm of its
monotone chord, every source edge is at least 2.8m, the original profile/row
is complete, a spacing reset exceeds 1.45× regular spacing, and original
window widths fit without overlap. Maximum longitudinal reposition is the
lesser of 2.5m and 75% of regular spacing. No wrap across source ring origin,
source corner flattening, additional windows, changes in y, width, height,
variant, order, profile, or original procedural illumination lineage. Explicit
generic commercial/retail/office volumes only; observed/custom models,
holes, source parts and possible overlapping/adjacent source part bounding
boxes, unsupported/access-restricted or raised/grade-separated forms excluded.
Exact default and coarse-pointer behavior preserved. The same .045m outward
offset on the ≤.01m chord retains clearance from the original wall. Nothing
changes footprint, wall/roof mesh, collider, sensor or control state.

The actual dated atlas retail footprint 234933266 has two almost straight
long walls interrupted by source nodes; on south facade, 7+6 original bays
are redistributed (same counts, source metadata and shape): largest
center spacing 6.0966m becomes 3.2764m. Full footprint still has 32 bays.
Generic commercial 269998913 and 886044291 are additional CPU-supported
candidate views. The initial Tech route facade defect was occluded by trees;
do not cite that existing screenshot as an unobstructed visual witness.

CPU actual full-renderer comparison with existing dated OSM/scenery, default
vs opt-in, same source geometry and material keys, two districts:
1,095 buildings / 9,453 windows / 56 changed matrices (maximum 2.2415m
horizontal move); 810 buildings / 6,123 windows / 113 changed matrices
(max 2.4499m move). All other mesh bytes/hash, count, window colors, original
illumination codes and y exact; max scale rounding <3e-7. Same 121/341
mesh counts. Four-run ABBA timing cold/noisy, not proof of speed improvement.
18/18 focused tests incl existing style/envelope suite passed. The larger
initial candidate allowing a 6.39m shift was deliberately narrowed by the
bounded movement guard. No visual/performance improvement claim until actual
unobstructed before/after scenes are inspected. Held pending GPU validation.

## Actual unobstructed visual verification

Immutable isolated baseline 4306d26 and candidate fe4b031 served identical
dated source fixtures through the actual neighborhood renderer, desktop
materials day mode, Chromium 1280×800. Third Street NE commercial footprint
269998913 is the accepted unobstructed witness, visible from a normal public
street view and two opposite public-road obliques. The source continuous wall
run is 48.2984m, with intermediate offsets 3.344mm/3.953mm from the chord;
old 7+4+2 bays per row reset twice. Largest old center gap 6.2401m, new
3.4499m. At the actual loaded center the complete building retains 315
original window bays, 65 projected transforms changed (same 13 bays × 5
rows along this straight wall). The three actual views clearly remove
the oversized blank vertical bands without altering the wall silhouette,
actual corner, other surrounding facades, ground or existing roof. Existing
sidewalk grade/terrain defects visible in both remain outside scope.
This corrects the synthetic window placement algorithm, not the real
building's exact observed window arrangement.

All valid views have identical 1,001 buildings/30 landmarks/1,975 roads/
2,546 paths/2,148 controls. Changed screenshot pixels (nonzero RGB delta):
354,870 front, 304,721 east oblique, 205,336 west oblique, expected only
glazing/cadence region. No GPU performance claim. Other preflight views of
retail and commercial source fixtures were blocked by neighboring roofs,
trees, near geometry or camera-inside-building, or showed only partial
windows. They are excluded from visual proof. The retail south actual
geometry remains separately CPU-verified, not an unobstructed view.

Artifacts in persistent local freeway-terrain/facade-cadence-images:
before/after-third-street.png, before/after-third-oblique-east.png,
before/after-third-oblique-west.png; exact camera and source counts in
facade-cadence-visual.log and facade-cadence-oblique.log. All four isolated
Vite/browser runs closed normally, no page errors, no release/deployment.
