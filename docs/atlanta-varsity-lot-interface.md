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

## Bounded connected-service reconciliation

Four existing shared-node service-road connections were separately audited.
The three worst conflicts (30.6, 26.2 and 23.4 cm between the two road
ribbons) were caused by the existing modeled site grade being applied to
only five service ways, not their directly connected continuations. The
fourth (10.9 cm) was an ordinary same-level T where raw strips overlapped
despite agreeing at the center node. The missing three continuation strips
now share the existing bounded grade; the eastern continuation blends back
to its original grade over the last 4 m of the modeled site's support.
Connections and access tags are unchanged.

The common intersection builder can join distinct service ways at their
shared source node using exact mouth edges and a bounded grade. It is
enabled only at the four audited source nodes, while ordinary junctions
retain priority and all layer/bridge/tunnel/center-height gates are retained.
The Varsity lot partition also recognizes these actual service fan triangles.
A broader experiment enabling service fans everywhere found 158 new
external fan/lot overlap samples above 15 cm, so that global activation
is not included; broader generic parking/fan partitioning needs its own
proof before expanding the explicit service-junction pilot.

Actual 10 cm local grid audit at the four repaired nodes: 11,802 supported
samples, zero coincident grade discrepancy, exact shared mouth edges.
All four conflicting road pairs disappear in the original full-atlas
overlap audit. Three small original overlaps elsewhere in the local
service grid remain no higher than 2.09 cm. Combined lot-interface audit:
4,275/4,275 exposed-edge probes supported; 4,274 within 5 cm and one
11.48 cm terminal edge residual (different point from the original
road-road conflicts). No authored Varsity lot/road overlap exceeds 15 cm.
The same four pre-existing external generic lot/road conflicts remain,
with zero new junction/lot discrepancies. Final visual QA is held;
this does not claim all city road/lot seams are solved.
