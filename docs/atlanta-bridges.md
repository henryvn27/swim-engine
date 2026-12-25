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

### Standalone Tech campus pedestrian bridge over North Avenue

A real driving screenshot exposed a pale strip across four driving
lanes near x−610.5. This is not a crossing marking. OSM way 30455708
(highway=footway, bridge=yes, layer=1, surface=concrete) and connected
elevated ways 241039476 / 241193241 describe an overhead pedestrian route.
The [official 2024 Fulton County aerial](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741085,3739795,741450,3740160&bboxSR=26916&imageSR=26916&size=1460,1460&layers=show:3&format=jpg&f=image)
visibly shows the narrow bridge and its shadow across the highway. The
ordinary path builder erroneously used the bare-earth fallback because the
pedestrian-only span has no adjacent upper motor-road deck. The three
exact source ways now use a shared independent physical/render deck.

The approximately 2.2m deck width is an aerial estimate, slab depth 0.34m
and open 0.96m railing heights modeled estimates; overhead clearance
5.18m is the existing conservative roadway design target, not a surveyed
bridge height. Current actual road profile produces deck y≈−2.74m
(relative 300m origin). The northern elevated approach tapers along the
mapped chain to the 2018 USGS ground return median ≈−5.68m at the north
terminus; south building entrance and precise bridge structural detailing
remain unsurveyed. Supports are placed only outside the actual road
envelope. No imagery or unlicensed source geometry is redistributed.

Compact actual OSM fixture verifies both road and upper physical deck
heights, absence of ground-level path ribbon, and actual Rapier drives
under the span: eastbound 47.1m (355/355 steps all four wheel contacts),
westbound 40.0m (309/309), zero impacts. Browser visual verification
still needed to assess the deck endpoints and rail presentation.

### Joined public elevated streets near Centennial Olympic Park Drive

A real simulator screenshot showed concrete rail edges across the driving
surface at the three-arm connection of Centennial Olympic Park Drive and
Andrew Young International Boulevard. The source-mapped roads share one actual
OSM node and the same bridge layer, so they must form a connected paved surface,
not three isolated ribbons. The previous 3.15/6.3 m default pavement widths
were also inappropriate: the
[2024 Fulton County public orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer)
shows broad multi-lane roads, approximately 19–20m paved width. The reference
widths, 24–25m overall deck envelopes and four-lane markings are approximate,
not surveyed. Current OSM direction and any explicitly mapped lane counts or
widths take precedence; no directional change is inferred from older aerial
imagery. The photo is a public visual reference only and is not shipped.

At this reviewed public street junction (OSM ways 40868318, 1051353373 and
1528183216; node 69349913), geometry now uses the same connected pavement
fan as ordinary intersections and a continuous outer deck/rail perimeter.
There is no concrete rail across an open roadway mouth. The elevated path
surface matches the shared deck at the junction instead of falling to the
terrain under it. Only vetted bridge widths and same-layer connected street
arms qualify for this method; mixed layers, unconnected projection
crossings, and unsurveyed ambiguous deck geometry are not filled.

The new regression uses actual public road data and nearby mapped footways.
The old simulation failed to complete a straight pass in 1,100 physics
steps; the corrected geometry completed it in 906/906 four-wheel-contact
samples; a second route turning onto Andrew Young completed with 794/794
four-wheel-contact samples. Both had zero actual solid contacts or impacts.
Three mapped crossing locations remain on the paved fan. These are simulation
QA tests using prescribed test trajectories, not real driving claims.

#### Elevated sidewalk and crosswalk surface refinement

At the previously reviewed Centennial Olympic Park Drive / Andrew Young
International Boulevard junction, the ordinary elevated-path renderer
produced beige wedges across the asphalt and triangles hanging beyond the
physical deck. The road fan itself was already correct. The public source
ribbons for ten nearby mapped footways and marked crossings are now clipped
to the exact modeled bridge-deck triangles and then clipped out of the
driving pavement, including the shared junction fan. Duplicate visual
fragments at turns are also masked. The markings at the three mapped
crossings remain painted on the road rather than being covered by an
independent concrete strip. The path art is a shallow flush inlay on the
existing physical deck, not a second collider or an invented elevated path
beyond the verified envelope. Other bridges retain their existing
implementation pending their own visual audits.

The matched fixture's previous 1,381 beige-overlapping samples (of 11,411
in-road samples) and 240 unsupported path vertices both drop to zero.
The new geometry also had zero overlapping road samples using the complete
nearby tile data (2,643 source paths). Actual matched browser review exposed
a second issue: 334 points where the wider, independently triangulated deck
fan rose up to 14 cm above the narrow roadway fan. The reviewed deck top is
now clipped out of the exact same-layer road triangles (both render and ground
collider). Asphalt remains the authoritative driving surface, the deck
remains under the adjacent shoulders, and the rail/underside collider
unchanged. All sampled deck intrusions drop to zero. An exact approach
cross-section retains 101/101 support samples with maximum height change
5.5 cm. Both actual full district physics drive tests (including the
road, pavement, terrain, buildings and bridge collider meshes) still complete,
with zero impacts and all 1,700 wheel-contact samples intact.
