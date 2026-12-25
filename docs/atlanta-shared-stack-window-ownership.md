# Shared source edge ownership for stacked generic windows

Baseline e043556; candidate 73e0618.

An actual public commercial tower uses one retained 50m/14-level parent
and four mapped upper source outlines with heights 100/150/200/212m and
28/42/56/58 levels. These are source tags, not surveyed dimensions. The
prior volume resolver's synthetic upper slices all begin at the same
parent top; the shared datum fix correctly joins them but overlapping
siblings can still emit multiple window schedules on identical edges.

An exact scanline footprint audit found centimetre-scale source geometry
differences: two candidate nested outlines extend by 0.00605 square metres
outside the lower sibling, despite almost coincident shapes. Whole-tier
clipping is therefore deliberately not inferred. Six actual sibling pairs
have four to seven exact directed shared edges each. Their generated window
rectangles have 480 overlapping coplanar pairs, 446 on an identical
ordered source edge. Pair intersection area is about 1350.74 square metres
(counts duplicate pair intersections, not unique wall surface area).

The narrow visual rule assigns original window schedules on the overlapping
vertical interval to the lowest eligible same-edge sibling with existing
emitted windows. A higher pane can be removed only when its complete
height interval lies inside that established lower interval. Ownership
requires the same resolver-created parent anchor object, datum, positive
synthetic minimum, exact ordered endpoints and winding, identical material,
wall color, building type and window profile. Equal top/preexisting holes,
different edge segments, ambiguous anchors, authored models, roof-only or
shaped-roof volumes, missing owner windows and partially crossing windows
remain unchanged. No whole-tier cuts, moved panes, geometry/roof/wall/level/
physics changes or real glazing claims. Filtering occurs after the
original per-profile cap to prevent unrelated windows entering freed slots.

Actual source probe: 367 of 1,203 emitted upper windows removed, 836
retained, six partially crossing panes retained. Remaining pair overlap
17 / 8.56 square metres. The actual full renderer removes the same 367 rows
from 12,775 tower-region windows, leaving 12,408; each surviving instance
matrix, color, glow code and relative order is byte exact. All 66 other
meshes/84,416 triangles and complete nonwindow geometry hash exact.
Four additional district render samples retained every original window:
Midtown 8,590, Tech 2,459, Downtown 1,072, Decatur 6,008. Exact nonwindow
geometry hashes and render counts unchanged in all five. Existing shared
volume/physical wall tests plus new ownership cases 13/13 pass. Single
CPU timing pair not a performance benchmark.

Actual immutable browser comparison in full neighborhood renderer:
three matched 1280×800 frames, same 501 buildings, zero JS page errors.
Street up-angle and elevated south clearly remove the former multiple
overlaid windows on the exact shared edges while keeping the original
retained schedule, existing wall/roof and closed stack seam. High oblique
still shows some irregular adjacent rows and partial/other-edge planes
outside the strict rule; this is intentionally not a complete new
facade layout. No new wall/roof holes or unrelated scene shifts observed.

Persistent private proof: `tower-window-edge-audit.log`,
`stack-window-cpu.log`, `stack-window-visual.log` and
`stack-window-images/{before,after}-materials-{tower-street,tower-south,tower-upper-oblique}.png`.
