# Public Fourth Street / campus walk grade audit

The public campus-walk render at x=-522, z=-2961 used a raw terrain
camera datum. CPU Three.js raycasts at the exact matched 1280x800
camera found road and foundation planes about 2.09 m above the emitted
land, not a tree mesh defect; the 2 m camera near plane exaggerated the
appearance. Mapped footway 560936944 also had a lifted section about
1.28 m above ground. The approximate 4.5% bridge grade envelope had
propagated along connected local roads from reviewed Fifth Street
bridge way 26800206 (5.18 m clearance and 2.08 m slab over 560940890).
The clearance remains unchanged.

## Source and limits

A 70x70 m public exterior crop of [USGS 3DEP GA_Statewide_B2_2018](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)
(2018–19, EPSG:26916/NAVD88) was reduced using the existing bounded
reader: 7,973 cropped points, 3,137 class-2 ground points, 62.1% valid
2 m cells, 1.486 MB download per query (two queries, 2.972 MB total).
No raw point cloud is retained. The 2024 public Fulton County ortho
shows a concrete parking-area approach, adjacent retaining/landscape
edges and a continuous Fourth Street roadway and sidewalk. It does not
establish the ramp's actual travel slope. Route geometry is estimative.

The old shared junction elevation was -18.877 m vs -21.02 m source
(12 returns, p10–p90 spread .09 m). Old west Fourth Street was about
2.21 m high and east about 1.16 m high. Reduced centreline medians
within .8 m, with at least two returns and spread <=.18 m, establish a
smooth observed Fourth Street grade. Actual service aisle 43393621
shows a sharp level transition between station 70.128 (-18.925 m) and
73.868 (-20.905 m); reliable intervening observations are absent. Its
visible mapped scene remains bounded by those measured endpoints, but
the whole source way is conservatively excluded from public automatic
routing and ambient traffic until the grade transition is verified. A
manual simulated drive through this unresolved slope is not a verified
motor-access route.

Only the two exact source-way geometries (station and centreline
coordinates revalidated) receive the measured correction; changed,
clipped, bridge/tunnel/layer/structural ways are excluded. The measured
core is used directly, then the unobserved outer continuation blends
smoothly to the existing approximation over 24 m. The shared lower
junction has the same exact measured datum on both source ways. The
212 accepted 2 m class-2 lower street/walk exterior cells exclude mapped
building interiors, upper parking terrace, and uncertain high-spread
samples; terrain support fades locally rather than extending a grade
through unknown ground.

The final residual was an independently emitted footway clipped against
an existing sidewalk at (-515.126,-2954.973), giving a 0.147 m step
without a hole. The bounded measured-ground outer sidewalk and path
drape preserve the curb, real source footprints and existing unrelated
sites. At the exact shared clipping boundary a nearby existing
same-level sidewalk plane is authoritative; ambiguous owners, a large
height disagreement (>0.25 m), absent measured support, interior
vertices and other grade-separated surfaces are rejected. The 0.25 m
weld and 0.45 m outer-grade limits are simulator correction tolerances,
not accessibility standards. The known seam now differs by 0.00044 m
across 2.5 cm. The ordinary modeled curb remains; this is not a claim
that every route or urban paving surface is accessibility compliant.

## Actual proof

Restored full dated atlas, identical road input and camera orientation:
474 structural/tunnel/elevated pieces byte-identical; six adjacent mouth
pieces changed only at directly connected source junctions 69230927,
69370140, 546680596 and road 9246477. All 56 observed Fourth Street
centreline samples have physical/render agreement; maximum old height
error 2.240 m, corrected 0.0744 m (includes modeled .06 m surface bias).
514 dense public walk probes, 2.5 cm spacing, zero missing support or
physical/render mismatch; largest adjacent step .01242 m on the modeled
curb, and the former .147 m shared seam drops to .00044 m. Actual Rapier
manual Fourth Street crossing: 18.566 m, 847/847 all four wheels in
contact, zero impacts, peak 3.324 m/s. Not a test of the unresolved
service driveway. Exact old camera rays now reach ground instead of
floating road/foundation.

Actual Chromium 1280x800 neighborhood capture on f481500, the same
original camera, source tiles, 5,634 restored trees, graphics settings
and viewport confirms the large floating gray road/foundation slab is
gone. Separate corrected-eye (actual local surface height), lower walk,
Fourth Street street-eye, junction overview and unchanged bridge control
captures were inspected. The manual browser local fixture crossing of
Fourth Street traveled 18.650 m, 366/366 RAF samples with all four wheel
contacts, zero impacts and page errors, peak 3.787 m/s. The normal
keyboard throttle/brake and physics performed the actual crossing;
local fixture start and diagnostic pose were for QA only. No passage
through the uncertain service driveway was tested or claimed. Small
triangular turf intrusions into the adjacent right sidewalk remain a
separate terrain/pavement visual concern, visible in the overview and
driver frames. The repaired lower seam and cleared foreground are not
a declaration that all sidewalks are visually complete.

Integration on base 74927bb retained the latest landmark/tree work
without conflict: the grade patch has identical stable patch ID
fb6ab2d4233c76f4711fa7eac4d3d72e3e6160ee to f481500. The exact scoped
geometry and routing regression suite passed 40/40 on the integrated
source (including the restored full-atlas fixture).

## Adjacent right sidewalk terrain exposure follow-up

The actual driver view exposed a separate triangular turf problem on
right-hand Fourth Street sidewalk. Reconstructing the exact driver
district (cx=-534, cz=-2956.47, radius 720) found no mapped landcover
polygon in the affected crop. The emitted physical base land was above
the unchanged sidewalk at 685/26,413 10 cm grid points (>1.2 cm), 479
exceeding 2.5 cm; maximum burial was 0.12764 m. Every affected point
has accepted public ground support confidence >=.9. The previous shared
terrain reconciler considered sidewalk candidates only alongside a
buried road; the corrected street itself was clear, leaving the
independent sidewalk conflict outside the old candidate criteria.

The existing exact terrain-plane clipping and closure rule now also
accepts a separately measured public sidewalk face, only when its three
vertices have source support >=.5, centroid >.8, and its projection is
within 5 m of actual ordinary same-level road geometry. The same
structural/grade separation exclusions apply. The 5 mm conflict gate
is a simulator tolerance, not a surveyed curb requirement. No road,
sidewalk or terrain grade value is moved; the pre-existing pavement
plane takes precedence over terrain only in the selected exact face
footprint. No other pavement type or unmeasured district is enabled.

Exact before/after full driver-district CPU audit: selected cut faces
373→406, 33 newly measured sidewalk triangles; 685 buried samples→0,
max burial 0.12764→0 m. All 26,413 sidewalk samples have matching
physical/visual support with no holes; 5,679 inside the selected
footprint have support. Zero >1 mm height changes outside the cut.
Road, lot, physical pavement, bridge, structural-piece and obstacle
geometry hashes are identical. The permanent actual atlas regression
covers 7,478 samples in the affected narrow strip, zero burial or
missing support. Separate synthetic tests cover clear-road/obscured-
walk success and the protected bridge, absent-road, and unsupported
site exclusions. Actual matched Chromium 1280x800 baseline (88098ae)
and candidate (939b743) neighborhood frames at identical street-eye,
corner and close sidewalk cameras show the repeated right-side grass
intrusions removed without a sky gap, changed grade, or floating piece.
Actual manual low-speed browser fixture drives on the same road start
both retain 363/363 all-four-wheel-contact RAF samples and zero impacts
or page errors: baseline traveled 18.707 m, candidate 18.626 m (peak
3.782 m/s). Actual driver start, middle and stop frames confirm the
right sidewalk is exposed; surrounding turf is retained. No uncertain
service driveway passage tested or authorized. The scoped geometry
suite passed 9/9 with actual atlas restored.
