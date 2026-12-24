# Druid Hills public-facing architecture: first exterior measurements

The next neighborhood is the existing Druid Hills public-road environment.
The [Paideia school public campus page](https://www.paideiaschool.org/our-school/campus)
identifies the historically significant Tudor building; the
[public exterior photograph](https://commons.wikimedia.org/wiki/File:Image_paideia_1509.png),
[neighborhood architectural exterior photographs](https://atlantahb.wordpress.com/2012/05/25/paideia-schools/),
and 2025 county aerial are visual references. Original buildings are
stylized exterior-only meshes, not a survey, and no school interiors,
private household addresses, security installations, or individual data
are recorded. The public surrounding tree placement is approximate.

The public [2018-19 USGS statewide classified LiDAR](https://www.fisheries.noaa.gov/inport/item/67264/full-list)
B3 data contains 124,309 sampled points in a small bounded crop, including
22,755 bare-earth and 87,779 classified building returns. The B2 data
does not cover this crop; B3 returned 10 intersecting nodes, about 4.7 MB.
Only aggregate summaries for three mapped public building footprints
are kept in the accompanying metric fixture, not raw point data.

The old Tudor roof was modeled too shallow. The coherent main ridge
has height approximately 304.1–304.4 m NAVD88 across its length in
independent 2 m cells, including interior points more than 3 m from the
mapped edge. The model's coarse base is near 291.7 m absolute, and nearby
bare-earth points range 290.97–293.69 m. The main ridge is therefore
modeled 12.68 m above the game base, rather than roughly 10 m. The highest
returns near the northern edge (up to 311.19 m) are not identified as part
of the historic ridge, so are not used to inflate the overall building;
chimney tops remain visually estimated. Entry grade and roof intersection
need integrated photo-angle validation.

Two other mapped public building records were measured without assuming
an identity or interior use: 51305117 has a coherent main roof around
309.3 m and sparse higher returns; r7192095:0 is a composite outline with
a broad roof around 304.75–307.9 m and distinct higher-edge returns.
These are geometry evidence, not completed facade models. Compare
current exterior images before subdividing the composite or attributing
the current building arrangement; the 2018–19 scan predates newer construction.

## Surrounding untagged residential roof form

For the general neighborhood, not any identified private household, the
existing source-footprint roof renderer previously left most irregular
small houses as flat blocks. A bounded estimated hip surface now
triangulates the exact concave outer footprint, uses shared subdivided
edges and inward distance to the source boundary to give a plausible
pitch, preserves the existing overall height estimate and never crosses
a footprint notch. Explicit mapped roof forms, holes, large footprints,
and uncertain outlines are not reinterpreted. Far roofs use a simpler
three-subdivision mesh; near roofs use five. These are architectural
approximations, not measured roof designs. The visual/physical city
ground remains unchanged.

The integrated Druid Hills overhead render revealed pale wedges along some
estimated hip roofs. Those were coplanar top-cap triangles from the extruded
wall volume; a closed pitched roof now supplies the only rendered top,
while retaining the wall and underside geometry. This is a mesh correction,
not a claim of surveyed roof shapes.

## Additional public-facing exterior massing, first contiguous western block

The [2025 DeKalb County orthophoto](https://dcgis.dekalbcountyga.gov/geoanalytics/rest/services/Imagery/Imagery2025/ImageServer) confirms that the old OSM records 51305117 and r7192095:0 represent two quite different extant roof envelopes; the latter is a large connected set of roof ranges, not one rectangular flat school block. The [1987 architecture archive front and corner photographs](https://homepages.bluffton.edu/~sullivanm/atlanta/dowling/paideia.html) show the broader campus architectural character of low pitched roofs, red brick and pale horizontal trim; the [engineer's 2016 published exterior](https://bce-eng.com/portfolio/the-paideia-school/) shows muted green and brick in another older campus building. They are **contextual exterior design references**, not verified current photographs of every modeled facade. The [2024 contractor exterior of the new Junior High](https://www.hodgesandhicks.com/portfolio-items/the-paideia-school-junior-high-school-building/) and [school campus page](https://www.paideiaschool.org/our-school/campus) establish that this newer building is a separate site; its distinctive facade is deliberately not attributed to these old footprints. Current exact ground-level facade identity/door and window arrangement remain unverified, so these models use regular restrained masonry rhythm rather than reconstructing access or internal use. No private/interior/detail-sensitive data or source photographs are shipped.

The same bounded 124,309-point B3 sample (4,728,212 bytes, 10 nodes, no raw retained) was summarized into broad roof zones only. These aggregate heights are 2018–19 and are compared against visible roof forms in 2025 imagery, not treated as a new 2026 measurement.

| Public exterior record | Measured scale and roof massing | Status |
|---|---|---|
| 51305117 | footprint frame18.95 ×14.75m; coarse DEM293.85m absolute, sparse class2 adjacent ground296.87–297.07m. Northern pitched roof class6 p95=309.34m, p99=309.75m; southern annex median308.11m. Original long gable and a stepped flat annex, three restrained pale roof envelopes visible in overhead, with high ambiguous returns excluded. Total modeled apex about309.79m, not a claimed current survey. | CPU roof ray/near/far budget and outline checks pass. Exact current facade and terrain join await integrated comparison. |
| r7192095:0 | true connected outer frame131.30 ×38.52m; coarse DEM293.52m; near ground ranges292.19–297.22m. Four separate roof zones from public aerial: western303.13–306.65m p10–99; middle303.82–306.80m p10–95 and visible raised forms estimated to307.9m; connector299.83–307.58m p10–95; eastern300.93–306.31m p10–99. High isolated returns are unresolved, not used to invent a tower. | Original triangulated roof sections preserve notches, physical height and distinct silhouettes. CPU rays and LOD checks pass; visual current facades remain approximate and no operational identity is asserted. |

Only regular visible exterior architecture is added; existing mapped public roads and ordinary terrain renderer remain the source of grade and driving/physical behavior. The small building's measured neighboring higher site grade is not silently applied to the entire footprint; in-game model absolute roof levels retain the established coarse-base convention and require road-level visual check. The models deliberately omit site-specific entrances, private household details, access features, interiors, students, signs and other sensitive details.

Focused tests confirm the small roof ridge, lower annex, two OSM notches and four distinct height bands in both LODs. Near/far triangles: 668/584 small exterior and 4,624/1,552 linked ranges. This is a **CPU-verified massing iteration**, not a finished visual likeness or all-campus reconstruction. Next actual exterior camera review should compare the broad roof silhouette from existing public road and aerial overview, rather than constructing detailed routes inside the school.

### Corrected planar roof silhouette after actual browser review

The first 1545 integrated overhead/oblique images exposed obvious jagged triangular artifacts in the linked roof ranges. These were not real roof forms: the sampled distance-to-boundary height estimator generated differing slopes from adjacent triangles. Aligning the 2025 aerial to the actual composite footprint frame makes the broad roof orientations clear: western main north–south hip near x≈−52m and its separate east–west south ridge near z≈9.8m, small visibly flatter northeastern roof; middle east–west ridge near z≈6.8m with three shallow transverse gables; short perpendicular intervening hip; eastern long ridge near z≈8.2m, two shallow transverse roof forms and a lower end wing. These are original approximate architectural ridge positions, not a surveyed roof plan or inferred building interiors. The public source image is review-only. The previously measured ridge heights remain unchanged:306.65m west,306.8m middle (307.9m modest visible raised roof forms),307.58m connector and306.31m east.

The revised geometry triangulates the real 2D footprint only for polygon coverage, clips each triangle against the analytic affine roof planes, and uses exact planar intersections where roof masses meet. Both near/far LODs now have **identical** roof vertices. CPU validation sums projected roof triangles to3272.831814m² versus the source footprint3272.831750m² (difference0.000064m²), with no duplicate planar overlap or holes, and just31 distinct measured numeric slope directions from the original roof facets (all aligned to their selected ridge axes). Distinct elevations and mapped notches remain intact. Composite near/far geometry reduced from4624/1552 to3207/2079 triangles, with higher-quality roofs at a distance. The actual integrated roof appearance still requires browser review; current exact facades remain approximate.

### Public street-facing Tudor and signature blue identity sign

The public [Tudor exterior photograph](https://commons.wikimedia.org/wiki/File:Image_paideia_1509.png) and an independent [public exterior image of the historic architecture](https://www.mapquest.com/us/georgia/the-paideia-school-3797127) establish its warm red-brown masonry, cream upper panels, broad dark timber framing and grouped tall divided windows in the main gables. The modeled geometry now adjusts those material tones and facade grouping, preserving the exact mapped footprint and previously measured roof heights. It does not reconstruct specific access, doors, interiors or school activity.

The [public blue sign photograph](https://www.homes.com/school/atlanta-ga/fernbank-elementary-school/xcyeckmfdd5hr/) shows the distinctive twin peaked roofline at the left, low blue horizontal board with cream-white two-line rules and the serif inscription THE PAIDEIA SCHOOL, supported above a low gray stone plinth. The [school contractor's exterior photographic portfolio page50](https://www.jmwilkerson.com/wp-content/uploads/2023/09/JMW-Interior-Const-Book-7-14-25.pdf#page=50) independently shows a dark-blue peaked identification sign on stone, and the [school public article](https://www.paideiaschool.org/our-school/recent-news/the-great-giveback) confirms that a sign is near the public street frontage. No contractor interior content, source imagery or proprietary artwork is used. The sign is original geometric blue board, stone and white serif-style text; estimated width4.9m, upper height1.86m above existing game terrain, not a survey. Its representative scenic placement faces the nearby public roadway, not an exact sign location or access marker. The board remains independent visual-only scenery, not a collider, route, movement target or physical/access modification. Actual existing ground renderer supplies support elevation, and the stone plinth extends slightly below grade to avoid a floating edge. The nine sampled points across its base on the current public street scene do not overlap mapped physical road or walkway meshes (CPU verification). 24/24 landmark tests passed including two gable peaks, flat right edge, bounded location, terrain support and color. Sign geometry 1,740 triangles in five calls; actual public-road visual proof pending.

## Placement correction (December 24, 17:27 ET)
The initial sign scene was rejected because it put the sign beside the historic Tudor 1509 building. That position was an estimate, not a verified photo match. The school’s [public article](https://www.paideiaschool.org/our-school/recent-news/the-great-giveback) identifies the sign with the S. Ponce street corner, while the [public campus overview](https://www.paideiaschool.org/our-school/campus) identifies 1509 separately. The [public exterior sign photo](https://www.homes.com/school/atlanta-ga/fernbank-elementary-school/xcyeckmfdd5hr/) also shows a planted, wooded backdrop and rough stone support rather than the rendered Tudor frontage. Neither photograph provides a sufficiently verified exact pose for placement. The unsupported location is removed from both shared renderers. Preserve the improved standalone cobalt/cream, heavier serif and irregular stone asset for review only; do not render it as a geolocated object until the public streetscape and background match. No invented tree removal or location substituted.
