# Atlanta street names, regulatory sign art, and signal hardware

The shared Atlanta scene generates readable roadside hardware from the public
OSM road/control data. These are original visual estimates, not the exact
surveyed position or configuration of every real sign. None of this scene
geometry is handed to the driving controller. Existing ambient road/signal
logic remains unchanged.

* A green double-sided name plate uses the actual mapped street name, with
  common US suffix abbreviations. Two plates identify the two streets of a
  shared same-layer named intersection. No placeholder street names; freeway
  ramps, mixed layers and ambiguous junctions are omitted.
* White R2-1-inspired speed-limit plates use explicitly mapped numeric
  `mph` tags, with directional tags taking priority. Unitless/ambiguous or
  conditional values are omitted. The ambient system's estimated fallback
  speeds are **not** shown as real regulatory values. Approximate locations
  are deduplicated along each road rather than claiming a mapped signpost.
* STOP and YIELD signs come from mapped stop/give-way controls, using only
  allowed directions. They do not add new traffic restrictions.
* Signal heads use a modeled US-style mast arm, visible three-color lenses
  and visor hoods. Pole bases clear road triangles, and the visual head is
  above roadway height. Static neighborhood preview has unlit lenses; in
  active ambient driving the existing shared estimated signal clock changes
  the lenses and NPC behavior together, not a fabricated real timing plan.
* Orange/white cones with dark bases are visual approximations on features
  explicitly mapped as inactive construction, not new obstructions on active
  asphalt. They neither change traffic rules nor assert a current closure.
* All placements are constrained to finite terrain sites, outside mapped
  building footprints and active road pavement. Independent sign poles also
  preserve separation from mast poles and other signs. Repeated plaques,
  posts, cones and static signal hardware use instancing to limit draw calls;
  sign textures are disposed with their material.

Design sources: [FHWA MUTCD 11th edition, Chapter 2D](https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/Chapter2d.pdf)
for green street name signs and common overhead/corner mounting practice;
[FHWA MUTCD, Chapter 2B](https://mutcd.fhwa.dot.gov/pdfs/11th_Edition/mutcd11thedition.pdf#page=126)
for the standard white speed limit plate and regulatory faces; [GDOT Traffic
Signal Design Guidelines](https://www.dot.ga.gov/PartnerSmart/DesignManuals/SignalDesignManual/Traffic%20Signal%20Design%20Guidelines.pdf)
for mast arm and signal-related sign precedents. [Atlanta Department of
Transportation](https://atldot.atlantaga.gov/services-2/signs-and-markings/)
describes the actual city's responsibility for sign maintenance. These are
visual references, not copied design files or real-world installation advice.

QA: actual North Avenue/Spring Street source node 69259129 produces "North Ave
NW" and "Spring St NW," while Ponce de Leon's explicit 25 mph source value
produces a readable 25 MPH sign. An actual downtown atlas region around
Alabama Street also yields 24 modeled cones from mapped construction
features. Tests verify source semantics, physical road clearance, separation
from signal bases, original hardware, batched draws and the existing ambient
signal / STOP route outcomes.

## Speed-limit source review (December 2026)

Do not fill missing OSM tags from the Atlanta StreetCenterline GIS
`SPEEDLIMIT` field. The [public layer](https://gis.atlantaga.gov/dpcd/rest/services/OpenDataService1/FeatureServer/33)
and [service metadata](https://gis.atlantaga.gov/dpcd/rest/services/OpenDataService1/FeatureServer/info/iteminfo?f=pjson)
are useful for research, but the metadata acknowledges known errors and
provides a warranty disclaimer rather than an explicit redistribution
license. A blank copyright field is not a license. GDOT's
[route-details service](https://rnhp.dot.ga.gov/hosting/rest/services/RNH_ROUTE_DETAILS/MapServer)
also explicitly restricts transforming its data without written consent.
Do not import either into the redistributable atlas.

A bounded, spatially matched read-only comparison with the existing atlas
(2026-12-23 OSM snapshot) confirms the City layer cannot be assumed to
represent posted values. Query the City's layer in EPSG:26916 within the
three local rectangles below (metres relative to the atlas projected
origin, x east/z south); filter by the street's name, then sample each OSM
primary/secondary/tertiary/trunk segment at no more than 25 m spacing.
Accept the nearest named city centerline within 20 m; discard samples with
a competing different city value within 3 m of the nearest distance.
Counts are diagnostic sample counts, not unique signs or miles.

| Public arterial crop | x/z bounding rectangle (m) | City features | Missing edit date | Agree | Conflict | OSM unknown | Ambiguous / unmatched |
|---|---|---:|---:|---:|---:|---:|---:|
| MLK Drive Westside | -4400,-700,-1200,-250 | 25 | 25 | 0 | 0 | 217 | 2 / 31 |
| Piedmont Avenue Midtown/Ansley | 350,-4200,950,-1100 | 30 | 30 | 0 | 102 | 118 | 1 / 0 |
| Ponce de Leon Avenue Midtown | -400,-2750,1400,-2450 | 13 | 13 | 64 | 41 | 9 | 0 / 0 |

The MLK sample contains GIS values of 35/45, even though the
[ATLDOT project evaluation](https://atldot.atlantaga.gov/newsroom/martin-luther-king-jr-drive-improvements-deliver-safer-streets-and-better-travel-for-atlanta/)
identifies a posted 30 mph limit for its reviewed corridor. The Piedmont
sample includes 102 points where OSM says 35 mph and GIS says 45; the
[2025 Ansley Park conservation study](https://www.atlantaga.gov/home/showpublisheddocument/66722/638954254611070000#page=29)
independently describes 35 mph on Piedmont adjacent to the study area,
and notes that even neighborhood signs are not consistently present.
Ponce has both 25 and 35 mph OSM values in this crop; a single GIS value
cannot resolve the transition. These documents are corroboration of
limited corridors, not proof of exact individual sign placement.

ATLDOT's [Vision Zero action plan](https://atldot.atlantaga.gov/wp-content/uploads/2025/09/ATLVisionZeroActionPlan.pdf#page=75)
shows an actual 25 mph sign in a residential example, but not a
geolocated witness for these missing signs. Its accompanying public
consultation explains that more than 100 traffic studies were submitted
to GDOT for speed changes on major streets. The [city Vision Zero
announcement](https://www.atlantaga.gov/Home/Components/News/News/13673/672?backlist=%2F)
documents installation of many 25 mph signs, not a citywide inventory of
every sign. No current image locating a posted sign at an exact missing
site on the sampled arterial corridors was established in this review.

Result: no supplemental visual plates or controller speed input were
added. Retain the explicitly mapped OSM values as modeled references,
not guaranteed current regulatory truth. To extend this safely, obtain
a current dated, transferable city/state inventory of actual posted
speed zones (including direction and limits of each zone), or
independently verify individual public signs in located, dated,
reuse-compatible imagery. Do not substitute citywide default values,
old GIS numbers, design speeds, or advisory/electronic sign states for
posted regulatory signs. No source GIS rows or photographs were stored
in the repository.
