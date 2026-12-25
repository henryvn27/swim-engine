# Fox Theatre Historic District — public exterior candidate

## Source and current scope

The [National Register district nomination](https://npgallery.nps.gov/GetAsset/NRHP/78003178_text#page=2) identifies the Fox Theatre (northwest corner), Georgian Terrace (northeast corner), and Ponce de Leon Apartments (southeast corner) at Peachtree and Ponce. The [City of Atlanta's Fox Theatre description](https://www.atlantaga.gov/government/departments/city-planning/historic-preservation/property-district-information/fox-theatre) establishes the Peachtree entrance and its two minarets, contrasting cream/buff brick bands and the south facade. The [SAH street photograph](https://archipedia-images.s3.amazonaws.com/full/GA-01-121-0057_001.jpg), [Fox's 2022 exterior photo on its brochure cover](https://www.foxtheatre.org/assets/doc/2022_FoxTheatre_PrivateEvents_DigitalBrochure-1f0a399ee4.pdf#page=1) and [Atlanta History Center's south-facing street photo](https://www.atlantahistorycenter.com/app/uploads/2026/06/Fox-760x608.jpg) were independently inspected. They show the distinct perpendicular double-sided red marquee, pale lettering and narrow decorative gold/green surround, striped walls, the south onion dome and tall minaret. The older south photograph establishes architectural form, not current shops or streetscape. No source imagery was integrated.

The [2024 Fulton County orthoimage](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=742035,3739965,742286,3740113&bboxSR=26916&imageSR=26916&size=1004,592&layers=show:3&format=jpg&f=image) anchors the broad roof shape, separate road frontages and distinct hotel tower. Public [USGS 3DEP 2018–19 classified point dataset](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json) bounded 247 × 145 m crop, 194,843 classified points, 18 nodes, 3.81 MB transfer, no raw source cloud retained. Survey date precedes present renovations; no current occupancy or operational details inferred.

| Mapped exterior | Prior state | Measured roof evidence | Status |
|---|---|---|---|
| Fox Theatre 208355446 | Incorrect west-facing marquee and undifferentiated mass | Class 6 core p50 333.88 m, p95 337.79 m, isolated tall exterior maximum 347.25 m, coarse DEM base 311.45 m | Candidate: east Peachtree marquee, separate auditorium and lower frontage, layered masonry and Ponce dome, physically grounded high minaret |
| Georgian Terrace 886041064 | Generic combined extrusion | p50 352.23 m, p95 381.74 m, p99 385.757 m, coarse DEM base 310.41 m | Candidate: distinct historical 1911 section and modern addition; see detailed visual review below |
| Hotel Indigo 208355682 | Generic extrusion | p50 351.69 m, p99 356.81 m, coarse DEM base 311.38 m | Candidate: 12-story brick and limestone facade; public street and roof inspection below |
| Remaining neighboring footprints | Generic | Not audited | Pending |

The Fox candidate preserves the geographic ring and shared ground-based render placement. Aerial and point data establish major west/mid/east height steps; detailed dome, towers, window spacing and marquee dimensions remain estimates. The high exterior sample guides the tallest minaret, not a surveyed point-to-point reconstruction. Original shape, two-sided signage, decorative elements and roof lines are approximated, with no copied facade texture. Flat narrow ribbons avoid thousands of redundant box faces. CPU assertions verify exact footprint/height, bounded near/far geometry and both outward sign faces on the Peachtree side. Initial integrated street-level and overhead capture was blocked by storage headroom; subsequent visual correction below supersedes that initial state. The entire block is not considered verified.

## Integrated visual correction

Actual Chromium neighborhood views from north, south and overhead caught a second issue: the original corrected sign orientation was right, but the entrance canopy was embedded inside the rectangular base and the blade looked like a plain rectangle. The eastern base now excludes the mapped canopy projection, exposing a supported canopy over the street frontage. The public sign has a shaped red outer silhouette, inset trim, two visible letter faces and supports to the adjacent tower. Actual rerenders show the entrance from both Peachtree directions. The brick/stone ornament remains simplified, the surrounding sidewalk and grass edge needs separate pavement review, and the neighboring hotel remains an inaccurate generic extrusion. No claim that the block is finished. Twenty-six focused landmark tests pass.

The next close-render audit found letter-to-upper-trim overlap and the lower sign edge intersecting the facade cornice. Rebuilt the three letters as discrete channel-shaped geometry, placed the two faces clear of the decorative surround, moved the entire projecting blade out from the cornice, and added a pair of supports and more reference-like faceted minaret caps. Authored Fox and North Avenue brick and roof meshes now receive explicitly selected meter-scale material textures in the optional materials quality mode; sign letters retain clean untextured material. The local camera reference hook now sets the exact eye-level look direction without the orbit polar-angle clamp. Actual seven-view rerender, including opposite close views, shows complete unclipped FOX lettering, trim and supports; no page errors. Ponce facade ornament, nearby buildings and sidewalks are not yet accepted under the new visual gate.

## Georgian Terrace candidate

The adjacent hotel is a single OSM envelope with mixed-height roof returns. The [restoration architect's project](https://smallwood-us.com/projects/georgian-terrace/) documents a distinct original 1911 hotel and setback nineteen-story L-shaped 1991 extension, with a cylindrical glazed connector. Compare the [architect's corner photo](https://smallwood-us.com/wp-content/uploads/2026/01/georgian_terrace_2.jpg) and [SAH opposite exterior](https://archipedia-images.s3.amazonaws.com/full/GA-01-121-0048_001.jpg) to the 2024 aerial above. The original rounded corner, cream limestone courses, pale window frames, tall arched street openings, higher L-shaped volume and blue-glazed cylindrical crown have been represented by original meshes within the mapped envelope. 78.9 m cap from measured roof maximum, lower original roof estimated from classified returns; decorative height and window subdivisions remain estimates.

Integrated views initially exposed a renderer-wide defect: a landmark's detail level was determined by distance to the loaded district center, even when the camera inspected it closely. The neighborhood now selects LOD from actual camera distance and recenters its tile fetch for distant inspection targets. Street-eye capture after this correction exposed missing rounded-corner windows and a horizontal band crossing windows. Both were corrected through the actual mapped curved edge and floor-relative band placement; subsequent actual corner and Ponce renders show the repeated corner glazing and distinct roof submasses. The model remains a candidate: historical entry ornament, terrace, roof profile, adjoining buildings and green/paved edges need more source-matched detail. Driving keeps distance-based bounded staging, and no public release is claimed.

The next lower-frontage pass adds the taller arched openings, shallow pilaster relief, curved-corner medallions and basement openings with reference-informed proportions. Four actual browser views (corner, Peachtree, Ponce, roof) captured with zero page errors; 31 focused tests passed. Historic upper cornice ornament, entry canopy, masonry color and adjoining street edges remain open visual comparisons.


## Hotel Indigo (former Cox-Carlton) candidate

The [National Register nomination](https://npgallery.nps.gov/GetAsset/6c369a38-0bdc-4ee4-8fd3-99d160ec963f#page=4) establishes its 1925 twelve-story exterior, limestone-rich lower two floors and top two floors, window rhythm and brick veneer. A [2008 street exterior](https://commons.wikimedia.org/wiki/File:Cox_Carlton_Hotel.jpg) and opposing [1998 historical exterior slide](https://dlg.usg.edu/record/gthp_gthp-slides_416) were visually inspected, along with the previously cited county orthophoto and roof points. The photos establish the public architecture, not present signage or street operations. Original model retains the mapped envelope and splits the ~40.3 m main roof from a ~45.67 m higher volume (USGS maximum 357.05 m minus local DEM 311.38 m). Roof subvolume boundaries remain estimated.

First actual street capture showed the entry canopy was wrongly filled by opaque masonry. Corrected with a curved blue canopy, open underside, distinct supports, stone base and bounded separate facade windows. Applied original meter-scale brick and stone materials, corrected side arches to three and inspected five additional browser views with zero page errors. Open issues: upper ornament and central entry still simplified; the platform foundation looks too tall relative to the walkway, sidewalk/grass transition needs source-matched paving, and north neighbor remains generic. No complete acceptance. 32 targeted landmark/material tests passed, including a canopy-clearance regression check. No source photographs embedded.

## Additional Fox reference pass

The [Library of Congress Highsmith exterior detail](https://loc.gov/pictures/resource/highsm.47135/) and [Fox/Southface exterior night photo, p. 3](https://www.foxtheatre.org/assets/doc/FTI-and-Southface-Grants-d688d1c2e5.pdf#page=3) were viewed directly. The reference shows shaped red finials, lit gold surround, dotted illuminated letters and two minarets behind a low frontage. The night document describes 5,000 real marquee lamps: the game represents a subset with low-cost original geometry, not an exact count. The modeled light intensity varies in local cinematic lighting; added two bounded practical lights at the canopy for nighttime review. The public source is not embedded. Corrected the east roof's overly tall mass using 10 m classified roof bins (~318.3 m south/east, 322–323 m north edge); retained the higher setback volume separately. The east minaret bases extend down to the corrected storefront volume, rather than floating. Still need source-guided minaret carvings, storefront/entry detail, a full building view and adjacent pavement cleanup. No night-driving capability claimed.

## Midtown apron surface correction

Actual Hotel Indigo street-eye screenshot exposed a raised vertical wall where
the public mapped service roads meet adjacent terrain. Pixel-ray comparison
identified the wall as generated road foundation skirts, not building meshes.
Four exact mapped ground-level apron ways (1218234743, 1341948166, 1342535128,
1341948168) now use the ordinary shared clipped verge/sidewalk transition
instead of a vertical visual-only skirt. Matched actual screenshot removes
the long dark ridge; the remaining foreground angular path/green-space seams
still need cleanup. The physical cross-edge sampled maximum height step over
5 cm decreases from 0.889 m to 0.113 m; the old source fails the regression.
A low-speed simulated drive along the mapped apron covered about 9.8 m,
264/264 frames with all wheels in contact and zero impacts. An attempted
off-apron grassy verge traversal stalled and is not a capability pass.
This does not establish full parking access or city-scale grade verification.

### Measured ground patch and public Midtown driving start

A second bounded USGS EPT crop used 33,163 classified ground returns in
the same 247 × 145 m area, sampled into a 124 × 73 grid at 2 m. 49.5%
of cells have at least four points within 2 m; no-data values are retained,
small gaps interpolated by the existing shared adaptive terrain, and unknown
zones blended to the coarse terrain. At the previously steep foreground edge
the measured ground is 311.56–311.93 m, rather than the coarse artificial
lowered lawn plane. A first measured-grid trial caused visible terrain
penetration at narrow service roads. An exact clipping trial introduced
visible small seams and was rejected. The final candidate caps refined grid
nodes within a 2 m road-edge band against actual road mesh heights.
All 56 sampled service-road triangle interiors remain exposed (maximum
terrain minus road height −0.198 m); actual identical-view screenshot shows
far less abrupt terrain and no visible road penetration. Foreground path
junction and urban green/paved treatment remain visually approximate.
The shared actual drive scene now uses the Midtown ground in scenery and
collision, with a named public Peachtree Street start, not a separate map.
First actual browser northbound drive achieved 88.7 m, 646 sampled frames,
p95/p99/max 16.8 ms, all four wheel contacts throughout, no impacts or page
errors; ambient traffic off and not a city autonomous-driving claim.

The second actual browser run used canvas capture at original time and again
covered 89.7 m, four wheels in contact throughout, no impacts/errors, p95/p99
16.7/16.8 ms and maximum 33.3 ms. The 720p 30 FPS private video was decoded
and verified 325/325 distinct frames. Full shared automated suite: 829/829.

## lilli Midtown (north neighbor) and local public pedestrian frontage

The [CTBUH building record](https://www.skyscrapercenter.com/building/lilli-midtown/30351)
reports an architectural height of 90.5 m, 24 floors. The [structural engineer](https://uzuncase.com/projects/lilli-midtown/)
describes a typical 128 × 68 ft floor plate. The [architect](https://oda-architecture.com/projects/lilli/)
and [developer](https://www.jpxworks.com/lilli-midtown) public exterior photography
were compared from opposing and elevated angles; broad alternating white metal
frames, two-story glazing rhythms, opaque recessed balcony volumes and setback
roof mass are modeled in original near/far meshes. The reference photos are not
embedded. Facade modules are representative, not individual residential-unit
reconstructions. The street base and fine materials still need visual work.

The previous public LiDAR ground patch was extended north to include the
frontage (42,505 classified ground returns, 124 × 105 two-meter grid;
49.67% valid cells). The public west approach anchors the building floor;
the measured median elevation is 310.09 m vs coarse 310.23 m. The
2024 Fulton County public aerial (Pictometry2024_NAIP) and mapped path
geometries establish two concrete frontage strips. The exact clipping pass
keeps the mapped road and other path geometry authoritative. In actual browser
views, the whole tower fits from the elevated review, while intentionally
close street views crop the roof and some opposing views are occluded by
adjacent masses. The overly broad green strip at the public road edge,
corner pavement seams, adjacent generic blocks, and finer storefront
facade remain open; this is not visual acceptance of the block.

Second public-ground pass: the [restaurant's actual opposite-corner photograph](https://images.squarespace-cdn.com/content/v1/5c3ca60d50a54f1affeca0ee/1626886883274-9HM1UG0MISQMKR4RYR4M/Outside%2Bat%2Bnight.jpg)
is a closer match to the game street-eye review than the developer's design
rendering. It shows pale storefront surrounds, a dark transom, and continuous
paving to the curb. Both are now represented by original geometry. The
2024 orthophoto-backed bounded paved apron fills the space beyond the
estimated travel lanes and connects to the mapped concrete paths. It is
rendered and used by the shared physical mesh; no new traffic lane, legal
parking status, or tenant details are inferred. The actual v6 corner view
removes the big continuous grass wedges, although a small edge seam and
adjacent generic frontages remain. The roof cap color was corrected to a
light neutral, with generalized external relief. No individual residential
or roof-access reconstruction. Actual six views completed without browser
errors; 38 focused tests passed, including disjoint aperture/road/pavement
coverage over >1,900 strict interior samples and unchanged two-lane width.
The [Midtown streetscape design matrix](https://ctycms.com/ga-midtown/docs/midtown-streetscape-plan-matrix-20190219.pdf)
is useful for the next street-material pass but is not a measured as-built survey.

The extended actual browser manual-driving check traversed 145.2 m northbound,
past the lilli frontage and Third Street junction. All 1,127 collected
frame samples retained four wheel contacts; zero impacts/browser errors,
p95/p99/max 16.8 ms. No city Autopilot or general parking capability claimed.

## 715 Peachtree (public commercial exterior, north side of Third)

The [developer's public exterior photos](https://www.carterusa.com/office/715peachtree)
show the deep pale concrete grid and dark glazing, timber storefront
surrounds, and an exterior plaza. [Current owner](https://www.northwoodoffice.com/portfolio/atlanta/715-peachtree)
and [Honeywell's current website](https://www.honeywell.com/us/en/careers/locations/us)
confirm the address and occupant. [Georgia Tech's public article](https://www.scheller.gatech.edu/about-scheller/tech-square/scheller-goes-inside-honeywell.html)
confirms the characteristic red sign at the top. The 2024 Fulton County
aerial shows the flat gravel cap and lower central roof volumes. The USGS
bounded crop (33,555 points; 7,647 building points in this footprint)
reports main roof median349.56m, maximum354.62m, and near-ground median
309.74m; coarse base 309.77m. The original near/far models have 39.79m
main roof and 44.85m high roof, physically recessed glazing, pale frames
and basic timber surrounds. No interior geometry, tenant-specific shop
sign guesses or source images are included.

Actual first six-angle review caught a co-planar dark core visible through
the roof, despite generic geometry checks. The core was lowered below the
roof cap, and an exact-material downward ray regression now verifies the
light roof at 39.79m in both LODs. The street-facing white fin and recessed
glass are physically distinguished by a >0.75m ray-depth witness. The
public hard frontage is formed from mapped path and footprint bounds
instead of a generic lawn. Expanded ground grid has 49,320 class-2 samples,
133 × 133 two-meter cells, 45.76% supported. Drape internal strip surfaces
and ordinary mapped paths over the refined ground, not only their edges.
Actual v4 render removes roof z-fighting and most large pavement
penetrations; small seams, narrow outer planting margin, photographed stone
retaining wall, further neighboring buildings and traffic-light/street
furniture details remain visually incomplete. The 145m actual manual
northbound verification retained four wheel contacts over 1,140 frames,
zero impacts/errors and p99/max 16.8ms, without ambient traffic.

The final v6 review additionally confirms the red title-case exterior
lettering is legible and faces west. It uses only a 2.3kB renamed glyph
subset of Three.js's bundled Helvetiker Bold font, with the accompanying
MgOpen license copied in docs/licenses/atlanta-exterior-font-license.txt.
No logo texture/source photo is embedded and no affiliation is claimed.
The close detail view confirms the letters clear the parapet and do not
reverse; the widened corner image has the full projected model margin.

## Crest on Peachtree (opposite side of Third)

The [former owner's exterior photos](https://churchillinvestments.com/property/710-peachtree-st-ne/)
show the tall, cross-shaped light-ended masonry volumes and street podium.
The [current property exterior gallery](https://www.crestonpeachtree.com/gallery)
shows large colorful painted exterior surfaces, and a [September 2026
Midtown DRC update](https://www.midtownatl.com/post/september-2026-drc-recap-ground-level-improvements-pitched-for-crest-on-peachtree)
describes a proposed renovation of the two-story base; it is not evidence
that the proposal has been built. The 2024 Fulton aerial independently
shows the long narrow main slab, cross wings and low east podium.
The public USGS bounded crop (81,341 points, 40,605 classified building)
supports broad roof zones: about318m east podium, 353m cross wings,
358.6m west slab, 362.7m main slab and maximum372.54m. Game base
uses the public east street reference 308.605m. Roof and wall volumes
are separate rather than extruding the whole OSM base at one height.
No individual residences, floor plans, interior or access details modeled.
The coarse 10m public roof-bin audit is a reusable massing tool; it reports
aggregate roof medians, not raw point locations.

The existing artwork's redistribution rights remain unverified. An original
abstract color treatment conveys the broad painted exterior character but
is deliberately not an exact reproduction of the mural. The checkerboard
trial was visually rejected; the final candidate uses distinct large curves
and shapes and a painted-brick surface. Public frontage pavement follows
the known concrete path and 2024 aerial rather than a fabricated lawn,
with a separate asphalt curbside band and no invented traffic lane or
proposed future curb shift. Actual v4 east and aerial frames show removal of
the continuous turf at this corner. Six real browser views had zero page
errors; 47 focused tests passed, including separate roof-height witnesses,
public street base, asphalt and sidewalk sample, and unchanged two-lane
geometry. Storefront, roof relief, adjoining generic parking/office masses
and certain outer street seams require further work.

Actual repeated manual-drive check: the first 145 m sample sequence had one
isolated three-wheel-contact frame near the existing Lilli edge (1,124/1,125
four-contact samples, zero impacts/errors). The filmed repeat had all four
wheel contacts on all 1,122 samples and zero impacts/errors. Its 8.77-second
continuous 720p clip contains 262 distinct decoded frames; early recording
hitches were outside the exported continuous segment. This is a bounded
manual-driving demonstration, not a guarantee for every road edge.

## Circa 730 (public commercial exterior, next block north)

Exterior after the 2019 renovation: [building's public site](https://www.circa730.com/),
[renovation architect](https://hannada.com/circa-730),
[owner](https://crestlightcap.com/circa730) and [tenant's public street
photo](https://rosemann.com/rosemanns-atlanta-office-has-moved-to-midtown/).
Three actual exterior views and Fulton 2024 aerial support the long slab,
alternating copper/silver fins, dark projecting front frame, warm linear
trim, strip glazing, open slatted canopy, hard terrace and wide steps.
No original source photo is included in the game.

OSM 234938413; USGS 2018–19 coarse public roof samples show the main
roof median 349.19 m, maximum 354.96 m, and local public terrace ground
near 308.6 m NAVD88. The original model therefore has a 40.61 m main
roof and 46.38 m maximum. The upper volume and finish map are broadly
photo-matched, not surveyed. Tiered public terrace geometry is shared by
render and physics, follows the two mapped stair endpoints (1343480967,
1343480968) with four photo-supported shallow treads, and clips the local
ground so it cannot show through the steps. Individual rises, roof
equipment, mullion dimensions and local paving boundaries are estimates.
Actual preview v5 exposed terrain through the stairs; v6 corrected that
and retained separate surrounding turf. Six real browser views had no
page errors. Terrace edge furnishings, planter, lighting fixtures,
storefront differentiation, adjacent buildings and exact sidewalk margin
remain pending rather than considered a fully verified block.

The extended manual Peachtree driving sample reached 238.7 m at zero
impacts/errors and typical 16.7 ms frames. A centered-route repeat exposed
14 frames with fewer than four wheel contacts around z=-2817 and -2820,
near overlapping mapped service-road geometry (1038078362) and the
Peachtree junction at z=-2815.03. This remains an open road-support
defect; the Circa forecourt visual correction is not a release pass.

The subsequent street-support correction found that the two mapped
opposing driveway junctions are only 1.6 m apart. The lower-priority
apron's untrimmed mesh had overlapped the public through surface with a
different grade. Its overlapping starting edges are now joined to the
actual existing road/junction surface, and the first outside rows
transition to the prior grade without changing public lane count or
navigation topology. The close-junction regression checks the exact
physical edge and shared next row plus the absence of overlaid triangles.
An actual lane-centered browser manual drive after the correction covered
239.2 m; all 1,935 samples retained four wheel contacts, no impacts or
page errors, p99 16.8 ms. This is a bounded route proof rather than
certification of the whole Midtown road network.

## Rambler Atlanta (Peachtree and Fourth public exterior)

The formerly generic adjacent 19-floor tower is the building completed in
2025, verified by [architect Niles Bolton Associates](https://www.nilesbolton.com/rambler-atlanta)
and [developer LV Collective](https://lvcollective.com/press/lv-collective-delivers-new-luxury-student-housing-development-near-georgia-tech/).
Three published completed-building photos establish tall narrow window
proportions, alternating dark and light upper masses, paired exterior
balcony bands, pale masonry podium, recessed street-level glazing,
wood-coloured soffit, concrete columns, low planted beds and curb-side
brick band. No supplied photographs, individual residence floor plans,
private access details, or personal data are included in the game.
OSM footprint 1300601309 measures ~115.77 by 27.59 m. Architectural
height is not verified; 63.1 m is a transparent estimate from the
confirmed 19 floors and public exterior proportions. Preconstruction
2018–19 lidar cannot measure the completed building height. Coarse
anchor e(234,-2857) matches the current shared modeled public sidewalk
~308.05 m NAVD88; historical public sidewalk returns are ~307.6 m.
The grade correction followed actual v3 street-eye clipping of the lower
storefront and v5 buried planter beds. V7 six real camera views report
zero browser errors; full east view shows the top rail supported and the
glass/base, planting and continuous public walk grounded. The actual
street-level source signage, finer planting/door facade and precise roof
massing are still approximations or pending. Sidewalk triangles share
the physical mesh and do not change Peachtree's two travel lanes.

The V7 centered manual browser drive continued through the Fourth Street
junction for 301.7 m; all 2,479 samples retained four wheel contacts,
zero impacts or errors, 16.8 ms p99 and 33.3 ms maximum frame time.
All 844 tests and the production build passed. This is reuse of the
ordinary visible drive controls, not an Autopilot or all-road pass.

## Tech Corner, 754 Peachtree (public office exterior)

Current [owner/CBRE building features](https://www.techcorneratlanta.com/features/)
confirm 16 floors. Two actual completed exterior photographs from the
[public gallery](https://www.techcorneratlanta.com/gallery/) show the
cream vertical frame, blue-green divided strips of glass, distinct
angular parapet, dark Tech Corner lettering and supported forecourt
canopy. The [2024 Fulton County orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=742057,3740266,742212,3740351&bboxSR=26916&imageSR=26916&size=930,510&layers=show:3&format=jpg&f=image)
and USGS 2018–19 coarse public roof measurements establish the stepped
tower footprint and lower east street podium. The 155×85 m lidar crop
contained 23,483 classified points, 9,687 building-class points,
2.92 MB transfer; no raw source cloud is retained. Main roof median
374.14 m, perimeter upper returns ~377.49 m, max 380.78 m NAVD88,
public east approach ~306.7 m. Model base 306.74 m, heights 67.4 m,
70.75 m and 74.04 m respectively; broad podium ~10.8 m. Original
letter strokes, no photo/logo asset copies; the v3 sign correction moves
the readable strokes in front of protruding crown piers and is tested
with one physical ray per letter. Original canopy approximates the
photographed exterior. Paved forecourt follows source public walkway
and leaves the roadside planting strip, not a new driving lane.

V4 actual seven browser views, zero page errors, including close
unobstructed lettering, public street views and overhead. Extended manual
drive through Midtown covered 351.2 m, all 2,888 samples four-wheel
contact, zero impacts/errors, p99 and maximum 16.8 ms. All 847 tests and
production build passed. Finer city furnishing, facade relief, tree
planting geometry and exact roof details remain open.
