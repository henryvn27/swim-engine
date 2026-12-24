# Historic Hill site context audit — 2026-12-24

## Sources, coverage and licensing

- [Fulton County public 2024 aerial, complete Hill block](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741085,3739795,741450,3740160&bboxSR=26916&imageSR=26916&size=1460,1460&layers=show:3&format=jpg&f=image). The 365 m square image was reviewed at 4 pixels/m, with public OSM centerlines, footprints and park boundaries overlaid for alignment. Visual dimensions rounded to approximately 0.2–0.5 m. No source imagery is shipped.
- OpenStreetMap contributors, Georgia extract 2026-12-23 / ODbL 1.0. All 140 path ways intersecting the 170 m Tech Tower centroid-radius block; 31 are mapped steps. Public path ID, topology and coordinates are the basis of this audit. Selected 37 path widths/materials and 3 service-road widths are aerial-reference estimates, not OSM width tags.
- [USGS public 2018 Georgia statewide lidar, B2](https://usgs.entwine.io/GA_Statewide_B2_2018/ept.json): class-2 ground crop held by the building/terrain audit (59,029 returns, UTM x741175..741350, northing 3739830..3740140). Absolute ground elevation minus 300 m in SWIM. Endpoint medians are from locally available classified returns within about 1.5–3 m, not measured stair riser counts. Weak coverage and canopy obscuration are disclosed.
- [GT 2009 historic preservation plan](https://facilities.gatech.edu/sites/default/files/2023-05/histpresplan.pdf) describes Tech Tower Lawn as original campus green space and confirms retained parking at west edge. [GT 2024 campus plan](https://facilities.gatech.edu/sites/default/files/2024-07/2024.07.02_GT%20CCP%20Report_All%20Chapters_FINAL_High-Quality_REVISED.pdf) identifies the existing lawn; recommendations for future North Avenue gateway work are not treated as built. [Harrison Square landscape architect](https://perkinswill.com/project/harrison-square/) confirms brick paving and distinct seating/green spaces, completed 2016.
- [Public hosted City Watershed sidewalk reference](https://services2.arcgis.com/I9cUOJUZvdGAJncI/ArcGIS/rest/services/Atlanta_Park_Accessibility_WFL1/FeatureServer/4): geometry-only bounded query returned 23 features / 164 rings for Hill and four features for Varsity. Hosted [ArcGIS item 95867109923b40919b263bf9a6421a7a](https://www.arcgis.com/sharing/rest/content/items/95867109923b40919b263bf9a6421a7a?f=pjson) is a GTMaps republished service; layer copyright is City of Atlanta DWM 2018, not a 2026 survey. License field blank; [DWM data request terms](https://www.atlantawatershed.org/wp-content/uploads/2023/03/GIS_Terms-of-Service-Agreement_032223.pdf) restrict redistribution of requested GIS. Used only as a separate local alignment reference; **no City polygons, derived polygon dataset, or aerial imagery committed or redistributed.** Authored original shapes use OSM paths plus independently observed 2024 aerial dimensions.

## Logical block audit

| Site | Observed actual features | Implementation and evidence status |
|---|---|---|
| Tech Tower Lawn | Four ~3.8–4.1m concrete spokes, periodic brick bands ~0.85m wide with ~5.5m spacing; round central paved hub, center reddish disk and four lens-shaped planting beds; west parking, curved planted perimeter | Source OSM radial paths 240798158, 9263267, 241193244, 552248717, 595330198 and ring 240798169 retained. Original material bands/12 site polygon patches, public aerial widths, disk measured ground median about −4.99m. Physical shared geometry verified. Multi-angle browser comparison pending. |
| Tech Tower south forecourt | Brick terrace broad rectangle with curved southern edge, three building-entry stairs, transverse brick paths and two distinct descending campus stair flights; lower gray promenade | Aerial-reference forecourt and 2 previously untagged stair flights along OSM 44116562 and 552248716 modeled. Upper terrace +1.21m→−0.53m; lower −0.64m→−4.26m. Measured classified-ground endpoint medians; 11 and 23 risers estimated from rise, not survey. Lower stair shortened to real modeled promenade edge so car/road geometry cannot overlap it. Three nearby entrance stairs partly occluded in lidar, provisional rise estimates marked. |
| Carnegie, French, Bradley and Lyman approaches | Public elevation changes, front stairs and connected paving | Lead's classified-ground toe points linked to approach elevations: Carnegie −1.22m, French −1.31m, Lyman −3.12m. Do not duplicate separately modeled Carnegie/French/Bradley door stairs; generic visual path for 43674552, 43674706 and 43674705 suppressed. Mapped Lyman/French side steps separate from Lyman authored front stairs. Final integrated angle QA with building bases pending. |
| Cherry Street/Harrison Square and other Hill paths | Broad brick pedestrian paths and source-mapped green lawns; other mapped paths vary in widths/material and some stairs are obscured by canopy | 37 source-selected path overrides total, other mapped paths retain general ground-clipped geometry rather than invented detail. 13 physically modeled step flights including the 2 untagged aerial flights; 3 estimated upper landings. Of 31 OSM-tagged steps, 11 have modeled runs, 3 belong to building author, remaining 17 need better height/close-angle references. All 140 source paths inventoried, not all visually certified. |
| Lower promenade and western parking | ~5m gray service promenade, west surface lot remains present | Aerial-reference service widths 561765803 and 561765801 5.0m, 561765799 4.6m, tagged width takes priority. Reported as aerial-reference estimates, not falsely labeled OSM width. Existing actual mapped lot geometry retained. |
| Bobby Dodd Stadium edge and North Avenue | Broad pavement adjacent stadium; mapped steps/bridges, green lawn boundary, North Ave sidewalk | Source path 924968738 widened (~4.3m); nearby approach stairs 43674551, 43674718 and 8 other flights use measured ground where available. Stadium grandstand/remaining off-crop stairs are not fully visual-verified. |
| Varsity frontage / Spring Street | [2024 Fulton aerial](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741700,3739850,741830,3740010&bboxSR=26916&imageSR=26916&size=910,1120&layers=show:3&format=jpg&f=image). Continuous front concrete apron with driveway cuts; narrow Spring sidewalk. Direct enlarged mid-block aerial measurements at 14px/m: lane divider separation 39–42px (2.8–3.0m), visible curb-to-curb roughly 164–174px (11.7–12.4m), four visible lane strips; shadows partly obscure eastern curb, no demonstrated extra shoulder or distinct parking lane. A coarse ~17m estimate erroneously included that shadowed sidewalk. Existing 12.6m lane estimate defensible. | No change to independently verified Varsity frontage or Spring roadway. Source/aerial checked, approximate front apron 4m and east sidewalk ~2m. The shared generic pavement still clips against the actual custom frontage mesh. |

## Verification and remaining scope

CPU tests use the actual public 140-path/37-road block fixture. Verified 13 physically represented flights and 132 risers emitted after clipping, all 34 at-grade terrace tread center points at their measured-profile heights; central paving disk and all four mapped radial entrances share the same measured ground. Original shared road/curb/parking/bridge regressions pass. Distributable code includes public OSM fixture, measured class-2 scalar heights and original modeled geometry only.

Before calling the block visually approved, capture an overhead camera showing all four spokes and green beds, a north-facing eye-level view from the lawn up both stair flights into Tech Tower, and a side/approach view across the lower promenade toward Carnegie/Tech Tower. Compare each against the source aerial and the building references, check stair toes meet adjacent ground with no visible ridge, no street/sidewalk overlap, and no grass on pavement. Verify relative scale using shared metre coordinates. Repeat on the linked full Hill block, not just isolated models. Closing those checks and the remaining individual path/stair reference gaps requires the integrated latest terrain and browser renders.

## Lower promenade grade correction (integrated visual review follow-up)

The first integrated lawn street render exposed a dark, elevated wall across the
lower terrace. It was not a real retaining wall: the generic 20m DEM placed
the center of OSM service promenade 561765803 at −2.72m, whereas the public
classified-ground 2m grid at its stair-toe crossing (−686.7,−2538.07) is
−4.31m. The prior service-road-only vertical foundation made the discrepancy
visually worse. The 2024 aerial (upper source link) shows a comparatively flat
gray service/pedestrian surface directly joining the lower stair and lawn paths.

The correction is limited to OSM 561765803, 561765801, 561765799 and adjoining
west lawn parking aisle 562662574. The actual strip centerline follows a
small-radius median of the public lidar ground grid, not an arbitrary flattened
height, with crossfall capped at 2.5% because edge cells can contain adjacent
stairs/planting. At the south aisle terminal the unchanged North Avenue access
node is retained, transitioning into measured grade over the first 10m; this
transition is an estimate until the arterial's own profile is audited. No
North Avenue pavement, Varsity, or other road geometry is moved. The same
regraded strip triangles feed the physics and both scene views, rendered muted
gray rather than the prior generic dark wall. Roadside apron follows the actual
terrain and path joins have no invented raised curb. Exact footprint clipping
excludes only the underlying terrain/landcover which would otherwise intrude
into this studied service pavement.

Verification on the actual public Hill block and lidar grid: 31 strips selected,
other road vertices byte-identical; corrected midpoint −4.306m, mean measured
centerline residual 0.0048m / maximum 0.059m. Across the lower stair toe,
promenade and lawn apron, 117 samples at 5cm intervals yielded a greatest
consecutive elevation change of 0.022m and no overlapping higher terrain.
Rapier traversed 27.1m with 399/399 four-wheel contact, zero impacts, no terrain
collider beneath the road. Visual three-angle comparison of the integrated
revision remains the release gate.

## Integrated site seam review — subsequent three-angle corrections

The next street, opposite-side, tower-front and overhead renders revealed
remaining real geometry issues (not missing decorative textures): independent
service-strip caps at mapped bends; a triangular NW radial spur where a diagonal
connector was misclassified as a parallel roadside sidewalk; exposed ground
cuts alongside stairs, planters and terrace paths; and a warped, disconnected
upper Tech Tower threshold landing.

The three exact connected promenade/parking-aisle way joints now share full 3D
edge cross sections, without changing any other road. Public OSM-connected
radial paths 552248717 and 595330198 share one source-node cross section and a
photo-referenced flared concrete road mouth. The radial/terrace connectors are
not eligible to become generic parallel roadside sidewalks. The latter was
the source of a real 0.161m step at the NW spur; after correction, 196 samples
every 5cm showed a greatest grade difference of 0.009m, no holes and no higher
terrain intrusions. The flare and its width are approximate visible reference
dimensions, not copied municipal polygon geometry.

Actual stair treads are constructed before adjacent paving (the former
priority admitted partial cut-off treads and detached fragments). A common
Tech Tower upper landing at relative elevation 1.95m aligns the three
photographed entry stairs and the separately calibrated building threshold.
Upper landing grade is an estimate from the visible stairs and measured
lower landing; lidar is sparse below the overhang. The forecourt also now
uses the observed transverse grade: western class-2 ground around 1.405m,
eastern 1.11m and center 1.24–1.32m; modeled slope −1.8% in x. Paths taper
to that same plane rather than intersecting it as raised triangles. Carnegie's
modeled stair toe is 6.7m wide, endpoints (−650.922,−2575.639) and
(−644.222,−2575.711); an actual approach apron follows the ground medians
−1.23 to −1.42m over the next 3.8m, with a 6cm overlap under the authored
bottom riser (no independent duplicated stair).

For audited exposed paving edges with a real elevation difference, wheel-
supporting grade transitions extend from the exact pavement edge to the
underlying terrain triangle at the toe. They are bounded, physically modeled
sloping terrain verges and clipped precisely against already occupied
pavement, not flat color applied across a gap. The corresponding terrain/
grass overlap is removed only where the new transition physically exists.
Actual building door/stair toe edges are excluded from these verge additions.
Three edge transects, 51/104/41 samples every 5cm around forecourt, planter and
stair-side terrain, showed no missing surface and maximum grade differences
0.081, 0.113 (low planter edge) and 0.029m respectively. Final integrated
visual inspection remains necessary, including the relationship between
the terrain verges and the low stone borders seen in 2024 aerial/photographs.

## Watertight interface review — actual blue-gap pixel audit

In the subsequent integrated three-angle render ff3cb86, thin sky-blue
holes persisted beneath the upper landing, terrace stair sides, and right-hand
promenade. An exact CPU ray audit used 36 representative pixels from visible
blue components in the 1440×900 street/opposite/tower captures, same camera
poses/FOV/orbit clamp and the same neighborhood scene geometry. Before the
fix only **1/36 rays** intersected local pavement/ground; original uncut terrain
intersected the other rays at the known site coordinates. This demonstrated the
problem was exposed open vertical interfaces between adjacent grade planes, not
an absent entire top footprint.

The terrain clipper now finds the actual surviving ground polygon edge adjacent
to a paved plane, splits it at the existing pavement triangle boundaries, and
connects the exact terrain and pavement plane heights with physical interface
triangles. This is a local geometric retaining interface, not a visual color
overlay or arbitrary blanket slab, and does not change either surface's grade.
Decorative grass overlays explicitly omit duplicate interface faces.

The two photographed formal terrace flights and three entrance stair runs now
include narrow (0.18m terrace, 0.13m entrance, approximate visual estimates)
stone cheek tops continuous along the actual stair pitch. Inner cheek faces
meet each actual level tread, outer faces run down to measured ground. This
eliminates the former grass sawtooth wedges around individual risers. The
middle cross-path landing and the lower stair/road apron use continuous
measured planes; the remaining lower toe paved-to-paved height interface is
closed locally from the actual adjacent triangle planes, without changing
promenade geometry.

Result: **36/36 sampled known bad screenshot rays now intersect a real local
surface** in both exact full-tile CPU recreation and the checked-in public
Hill fixture. The physical terrain-edge unit test also raycasts the new
interface at its exact boundary and confirms the unclosed original surface
misses the same ray. Forecourt and planter edge samples remain below
0.081m/0.113m step; actual stair-side stone cheek has a deliberate 0.187m
maximum edge height (one ordinary step). This is numeric verification of
those known gaps, not a claim every pixel or the entire city is gap-free.
Three-angle integrated browser comparison is still required to confirm the
material appearance and detect any remaining adjacent geometry defect.

### Power Plant Drive NW (north-block follow-up)

The actual 2024 City of Atlanta aerial shows a continuous, narrow surfaced
service drive between the power plant and academic buildings, without the
split grass ridge visible in the 1506-north browser capture. OSM way 70866271
has mapped centerline and one-way service tags. The USGS Georgia Statewide B2
2018 classified-ground returns within 1.8m of its centerline support the
stationed medians in `atlanta-hill-service.js`: at the south bend ~−1.88m,
then at ~123m station −2.55m, ~157m −3.26m, ~181.9m −6.61m, relative to
300m vertical datum. No adequate class-2 returns between ~127m and ~153m;
the service road remains visible in the 2024 aerial, so this span is a
bounded linear interpolation between observed ends (estimated, not a
survey). A coarse-grid interpolation from non-road returns in this gap
had yielded ~−12.6m; that is not supported on the actual route.

Previous road y≈−5.95m at z≈−2718 was buried by measured terrain y≈−3.48m.
The corrected service surface is shared by static physics and rendering,
retains asphalt material, preserves other road meshes byte-identically,
and joins the existing source connected terminal grades via local
12m/14m tapers. Existing exact pavement clipping/graded verge/interface
works only on this mapped service road, not all nearby terrain or roads.
297 actual interior center samples: max profile interpolation error 0.082m,
zero terrain surfaces above the road. Actual screenshot camera CPU rays
also hit asphalt at the previously obscured segment. A browser re-render
and separate visual check of adjoining building foundations remain required.
