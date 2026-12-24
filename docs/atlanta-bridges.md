# Atlanta grade-separated bridges (local prototype)

Actual OSM topology, relative `bridge`, `tunnel`, `layer`, and shared way-node
IDs determine grade-separated crossings. XY crossings do **not** create graph
junctions. The original bare-earth USGS terrain is the lower-road baseline.
The grade solver inserts only local profile samples at mapped crossings/deck
spans, computes a clearance constraint across the lower roadway width, and
propagates estimated heights into physically connected approaches using a
4.5% maximum upward profile envelope. Monotone interpolation smooths the
approach. This is an **estimated** structural profile, not an HD survey.

The map has an important case: Fifth Street crosses the Connector with the
lower carriageway ways mapped as short tunnels, while the upper way is
ordinary street. Filtering those tunnel ways created holes. They now remain
rendered roads and wheel-contact surfaces. The upper deck is explicitly
modeled from the relative crossing and published plaza design dimensions.

Source references:

- [ASPIRE Winter 2008: Fifth Street Pedestrian Plaza Bridge](https://westendhub.gatech.edu/archives/edev/5th_street_win08.pdf), by the actual ARCADIS/GDOT designers. Published length 256 ft 6 in (78.18m), width 223 ft 3 in (68.05m), roadway width 48 ft, two spans (137 ft and 119 ft 6 in), precast 74-inch-deep beams and concrete deck. The model uses measured plan width/length (clipped at the mapped upper road edge), a 2.08m approximate combined beam/slab thickness and an original two-span plaza with broad sidewalks/landscape strips. Exact planter positions, beam profiles, heights, and surveyed elevations are unavailable.
- [GDOT Bridge and Structures Design Manual, § 2.3.3.1](https://www.dot.ga.gov/PartnerSmart/DesignManuals/BridgeandStructure/GDOT_Bridge_and_Structures_Policy_Manual.pdf): design minimum clearance under freeways 17 ft and local roads 16 ft 9 in, subject to exceptions. The model uses 5.18m and 5.11m estimates, respectively. Mapped service and building-passage roads have lower modeled estimates (4.0m and 3.3m) and must not be treated as verified truck clearances.
- [FHWA Interstate vertical clearance guidance](https://www.fhwa.dot.gov/design/design_standards.cfm): 4.9m on the principal Interstate routing, 4.3m on certain other urban routes. These are design guidance, not proof of any individual existing bridge.
- [GDOT I-285/I-20 East Interchange](https://www.fhwa.dot.gov/ipd/project_profiles/ga_i285_i20_east_interchange_p3.aspx) confirms separate flyover and collector-distributor ramps. The current prototype positions I-20 ramps from actual OSM source geometry, not project plan diagrams.

One pure geometry builder creates the physical deck surfaces, underside and
edge/rail obstacle mesh, visually articulated ribs, clearance-checked piers
and end abutments (where a mapped median/shoulder is available), and approach
retaining walls. A support is deliberately omitted if the lower-lane strip
would be intersected. Renderer and Rapier consume the same road pieces and
bridge geometry; wheel raycasts accept deck ground meshes, while guardrails,
supports and underside are separate solid colliders.

## Validation

`node --test tests/atlanta-bridges.test.js` uses real mapped road points and
USGS terrain, original shared vehicle physics, and deck/rail/support
colliders. It verifies Fifth Street both directions and both Connector
carriageways beneath it, North Avenue both directions and both lower
Connector carriageways, and an actual open I-20 ramp with both freeway
directions below. Each run crosses the bridge using actual Rapier road-wheel
contact and checks zero impacts, meaningful travel, and at least 95% four-wheel
contact. A separate test turns a car into the I-20 guardrail and checks real
obstacle contact without falling. These are controlled simulation tests, not
real-world autonomous driving.

Unsurveyed heights, local walls, railing dimensions, tunnels away from mapped
road crossings, and missing bridge tags remain incomplete. The solver does
not cut/survey every real tunnel portal or reconstruct detailed structural
engineering from lidar; such work needs independent elevation/bridge data.

North Avenue's two separate mapped pedestrian bridge ways (OSM 924968756,
924968760) supply a parallel sidewalk envelope. The physical bridge deck
includes that inferred width and the paths follow the deck elevation, including
the path ends. Without this, unrelated ground-height sidewalk ribbons
incorrectly crossed the interstate beneath the bridge.

The North Avenue approach changes from four tagged lanes to five and six. Connected same-name or same-reference bidirectional source ways now maintain a shared opposing-lane divider and interpolate added width away from the shared node rather than jumping to a new centered rectangle. Both triangles and markings use the same transverse layout. Actual source joins 38976991→311764292→119882106 give zero edge or double-yellow endpoint mismatch in the local full-tile test. This is an estimated lane layout, not surveyed paint.
