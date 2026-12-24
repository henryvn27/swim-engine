# Atlanta at-grade junction pavement

The city renderer and Rapier wheel-contact mesh consume the same road network.
Ordinary intersections use shared OSM node topology, not overlapping road
centerlines. Each eligible shared node has at least three distinct approach
arms; the actual road-edge sections are cut at the junction mouths and joined
with a triangulated pavement surface. Road center/edge markings stop at the
mouths. Corner slopes share the same DEM-adjusted surface, and the renderer
uses skirts only on exposed boundaries. Explicit crossing controls generate
white crosswalk paint over that same surface. Their mapped locations are real;
paint widths and default dual-line style are estimated (a zebra marking is
used only when tagged). An incoming one-way stop control may supply stop-line
paint; absent or ambiguous controls do not generate invented stop lines.

No shared-node junction is generated around bridge/tunnel approaches,
motorway/link roads, roundabouts, acute channelized splits, or overlapping
closely spaced junctions where the available geometry cannot be joined
unambiguously. Those retain the existing strip geometry for specialized
treatment later. This is pavement and marking geometry, not a complete
junction signal-timing model or an autonomy input.

North Avenue/Spring Street's real node 69259129 joins OSM ways 119882106,
9248452, 630697021, 175629467. Four mapped signalized crossing controls are
8584487673, 11920365788, 5999063436, 11920365783. The unit/integration tests
assert exact shared mouth vertices, distinguish unconnected or different-grade
crossings, and drive a real Rapier vehicle both along North Avenue directions,
south along one-way Spring Street, and around the eastbound-to-southbound
right turn without a terrain collider underneath.
