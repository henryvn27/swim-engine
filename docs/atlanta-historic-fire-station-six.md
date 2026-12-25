# Historic Fire Station No. 6

Historic Fire Station No. 6 is a preserved public museum/visitor landmark in Sweet Auburn, not an operating fire station. National Park Service records date construction to 1894 and retirement from firefighting to 1991. The model replaces the generic OSM museum envelope (173532783) with an original, opaque architectural exterior and introduces no active-site facilities, interior, access simulation, security equipment, affiliations or operational behavior.

Public reference evidence:
- [National Park Service public landmark entry](https://www.nps.gov/places/fire-station-no-6.htm) and [public historic summary](https://www.nps.gov/malu/learn/historyculture/fsn6-brief-history.htm) confirm identity and historical context.
- [Society of Architectural Historians, Sweet Auburn Historic District exterior photograph](https://sah-archipedia.org/buildings/GA-01-121-0038): almost straight-on west façade, five upper arched windows, asymmetric narrow south bay, deep painted arch and pale masonry sill/plaques. See exterior photograph GA-01-121-0038_004.
- [NPS 2019 Historic Structure Report](https://www.npshistory.com/publications/malu/hsr-39-boulevard.pdf#page=37), public exterior cover and Figures 20, 21, 23: street corner primary and secondary elevations; externally measured overall mass about 41×71 ft and roof about 37 ft 6 in above first floor. Source-backed heights are 11.43 m, with actual OSM footprint 22.35×13.31 m preserved and façade relief slightly outside the footprint (<0.4 m). The first-floor height is represented by the public west frontage ground proxy sampled from the existing rendered ground, rather than the higher raw DEM center. Actual road and terrain geometry are unchanged.
- [NPS public exterior image](https://www.nps.gov/common/uploads/structured_data/06909748-1DD8-B71B-0B311F3700205932.jpg): oblique west/north exterior angle and brick details.

Photographs served as visual references only. No photos, logos or proprietary texture imagery are bundled. Brick relief, arch proportions, opaque doors/windows and small historic date/number plaques are original geometry. The main street facade ornament matches overall photographs; fine historic terracotta motifs and less-visible sides are simplified. This is not a surveyed CAD reconstruction.

Focused CPU tests verify public OSM museum identity, exact reported height, geographic bounds, and lower detail budget. Actual streamed-city Chromium render proof from three public street angles passed all framing checks and captured no page errors. Visual inspection rejected an initial draft with unsupported glyphs and raised gray podium; the corrected second pass shows legible historic plaques, source-inspired arcade/diamond relief and grounded stone base. Surrounding generic sidewalk/terrain seams and simplified east-side massing remain visible limitations; this is not a photoreal or surveyed model.

## Public pavement/ground correction

The preserved museum corner had an artificial foundation-height discontinuity:
the generic sidewalk could be about 0.9–1.06 m above the deliberately
depressed coarse terrain. The [2024 Fulton County public orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer)
and the NPS public exterior photograph show a continuous hardscape between
the public curb and the north/west facade, with no broad grass strip. The
orthophoto's curb line was georeferenced and sampled as an approximate
exterior boundary; the existing two street travel meshes were narrower
than that curb boundary. Only the small observable curbside asphalt
apron and the concrete sidewalk to the original exterior perimeter were
added. The road graph, mapped street widths, directions, car routes,
controls, building footprint and original travel-road triangles are
unchanged. This does not introduce new access or operational details.

The public [USGS GA_Statewide_B2_2018 EPT](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)
[NOAA/USGS metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list)
supports local exterior class-2 bare-earth observations in the
2018–19 acquisition. [USGS 3DEP products are public domain](https://data.usgs.gov/datacatalog/data/USGS%3Ab7e353d2-325f-4fc6-8d95-01254705638a).
A bounded 80 × 55 m crop around the public corner produced 5,146 classified
ground returns across three EPT nodes (1.43 MB transferred); 84.2% of
the 2 m median grid had four or more points within 2 m. The checked-in
data are 547 reduced exterior cells only, selected using
`scripts/atlanta/export-museum-ground.py`: public north/west street
region, valid class-2 observations, 10th–90th percentile vertical spread
≤0.5 m, and same-level heights. No raw returns, imagery, interior geometry
or roof data are retained. Remaining gaps interpolate only within 3 m
of accepted cells, with an exterior blend to existing ground. A small
4.5 cm clearance below the measured surface and 12–20 cm road-node
clearance accommodate the existing physical road planes. They are
modeling offsets, not measured curb heights.

Two 10 m / 12 m coarse, 2 m refined terrain lattices each sampled
6,966 supported public surface sites, 3,410 road/terrain checks with
no overlap and 2,157 concrete frontage locations with no ground
occlusion. 137 curb samples per lattice had a maximum modeled step
of 11.8 cm. The actual full district 0.125 m sample grid checked
34,888 road sites without terrain penetration or buried mapped path
samples. The steepest modeled sidewalk-to-soil separation remains
about 0.46 m in places because the existing road planes must remain
continuous; the sidewalk links these differences as a graded apron.
These measurements are not a guarantee of exact surveyed elevations.

The first matched corner render removed the broad grass strip but
identified a narrow diagonal seam where two apron parameterizations
met, and an exposed green strip beneath separated asphalt/sidewalk
planes. The corrected corner shares the exact edge subdivision and
height parameters of both adjoining strips. A modeled curb riser now
connects the two planes, with its line clipped against the original
junction/road triangles before any vertical face is emitted. Both
terrain fixtures verify 68 shared edge comparisons with maximum 1.56
mm discrepancy, 143 actual curb face triangles outside the road, and
the same original road mesh. This addresses the scoped frontage tie,
not every surrounding intersection's sidewalk geometry.
