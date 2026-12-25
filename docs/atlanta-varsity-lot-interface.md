# Varsity public lot / existing service surface interface (candidate)

The existing 2024 Fulton County public aerial and OpenStreetMap public
parking outlines provide the prior Varsity site reference. The previous
modeled grade interpolated the lot from approximate terrain while some
mapped service ribbons followed different modeled grade profiles. This is
not a surveyed grade and no new map, access link, private feature or
imagery is introduced. The new geometry reconciles only the existing
authored public lot and its existing same-level road triangles.

The shared parking triangle builder accepts an optional trim callback;
only the existing Varsity custom grade supplies it. It preserves the
North Avenue frontage and exact road mesh, omits duplicate road interiors
from the lot, joins each exposed cut edge to the actual road triangle
plane, and retains existing collinear road endpoints on the boundary.
Outside the road, the remaining lot returns smoothly to the previously
modeled site grade. Bridge and underground surfaces are excluded. Road
height, routes and generic parking behavior are unchanged.

Actual district CPU audit (same original loaded tiles, 250 m radius):
152 of 3,341 original service/lot overlap samples exceeded 0.15 m
(maximum 0.874 m). After partitioning, 1,908 road/lot overlaps remain
elsewhere in the district; four exceeded 0.15 m, all outside the
authored Varsity lot. No reviewed Varsity overlap exceeds 0.15 m.
4,175 sampled exposed road edges have lot support 0.025 m beyond the
edge, with zero missing sites. 4,171 are within 0.05 m, three are within
0.10 m and one measures 0.143 m. The remaining steep grade occurs in
a very narrow existing road-road interface between two independently
modeled service ribbons with differing elevations; it requires separate
road reconciliation. The district lot triangle count is 89,274 vs.
78,867 baseline (+13.2%). Existing 41 district terrain/parking overlap
samples and unrelated pavement conflicts were unchanged. The road-road
grade conflict and pre-existing terrain overlap are unresolved, so this
candidate is not a complete visual/physics pass or a release.
