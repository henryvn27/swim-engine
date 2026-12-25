# 537 Edgewood public-facing exterior forecourt

This is a separate local grade/paving proposal for the measured
[537 public commercial shell](atlanta-537-edgewood-exterior.md). It is
not a mapped lot, a route, a claim that an entrance is accessible or
permitted, or a model of a tenant's operations. Source photographs
show the street-facing facade adjoining a grey paved plaza, shallow
planting beds, railings and a brick sidewalk (actual [July 2021
Urbanize exterior photos](https://atlanta.urbanize.city/post/images-next-brewery-near-atlanta-beltline-wraps-building-conversion)). Current
[Fulton County 2024 public orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743540,3737960,743620,3738040&bboxSR=26916&imageSR=26916&size=640,640&layers=show:3&format=jpg&f=image)
confirms the broad hard surface, adjoining plant margins and actual
building outline. At 8px/m in EPSG26916 the world alignment is
x=1587.989519+px/8 and z=−648.639884+py/8. The original conservative
polygon follows the paved frontage within the photo, with a short
separate source-visible brick join to the existing sidewalk. Trimmed
the observed west portion at the inter-shell level transition instead
of fabricating a set of steps or retaining wall. This models 160.65m²
of grey frontage and 10.35m² nominal brick-join envelope; clipping to
existing road/walk/curb geometry occurs before emitting the shared
physical/visual triangles. The polygon is deliberately incomplete, not
a property boundary or surveyed dimensions. Some true paved and
landscaped public-facing areas outside the ring remain generic.

## Source-based grade

Original 2018–19 [USGS GA_Statewide_B2_2018 public EPT](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)
crop documented in exterior study. Second bounded public grade crop
x1631..1655,z−627..−617, 404 returns of which 287 class2, 78.33% valid
2m samples, three local nodes, 1,372,221 downloaded bytes. Retain only
116 distinct source-ground aggregate cells in the public frontage
vicinity, no raw point cloud. Absolute NAVD88/GEOID12B minus 300m. The
west/center public frontage is ~317.7m before the building, rising to
~317.9m east; previous coarse emitted grass was 316.35–316.98m. The
model threshold proxy is refined from317.72m to317.84m (upper observed
frontage sample around the bays, not a surveyed sill). Reduce the
relative membrane/parapet/rail heights by the same 0.12m, so the actual
absolute roof membrane322.65m, front masonry323.34m and estimated
visible rail top324.18m stay the same. Adjacent high surface may rise
0.096m into plain east masonry but cannot cover the glazing which starts
0.18m above proxy floor. The street is still too high in the existing
model by roughly0.3–0.4m relative to source; its road and curb are not
modified. The sidewalk's bounded outer edge and existing verge toe
follow measured support while preserving their original XZ outlines.

The source-informed land mask uses only x1628..1658,z−625..−604 with
actual observed-neighbor support; broader transitions fade to the
existing land and cap against the real emitted road surface. A full
site must fit the loaded district before emitting the added surfaces.
The new grey/brick surfaces share the actual emitted terrain sample,
use the existing adaptive surface tessellator, clip any existing
pedestrian geometry, and are emitted into the common render/collider
pavement arrays. The short brick join blends to the exact existing
sidewalk plane near the same-level source-visible cut edge (existing
owner and curb unchanged). No retaining edges, stairs, planter details,
roof access, or fake geometry to disguise an unsupported slab. Source
actual planted/retaining surroundings are future separate landscape
fidelity tasks; do not infer a gate, facility layout, or accessibility.

## CPU geometry/physics verification (actual local tiles)

Both physical10m and standalone visual12m adaptive grains use identical
measured exterior support. 2,705 samples at 0.25m spacing across the
traced paved polygons have 100% coverage; two sample points on the
exact concrete/brick shared boundary register both touching triangles,
not an interior overlap. Offset strict-interior independent test has
exactly one emitted support and zero lot/road/verge intersections.
Wider sampled public frontage has zero terrain-covered surfaces.

| Actual 0.25m sampling | Physical | Visual |
| --- | ---: | ---: |
| Surface minus measured source, range | −0.104..+0.091m | −0.097..+0.086m |
| P95 surface incremental grade | 6.65% | 6.65% |
| P99 surface incremental grade | 11.13% | 11.00% |
| Maximum local grade | 16.81% | 15.87% |
| Local verge p95 grade | 10.67% | 10.47% |
| Maximum adjacent step in 114 brick/concrete cross-seam probes (6cm span) | 5.25mm | 5.25mm |
| Maximum 5cm increment in 3,990 sidewalk/brick-join probes | 8.03mm | 7.65mm |

The first unreconciled north join had a 3.8cm step at a 5cm interval;
welding/gradual blending to the exact existing sidewalk removes the
step. These figures are simulator mesh checks, not surveyed or legally
accessible ramp standards. Actual road/curb, existing frontage/lot
meshes and building obstacle buffer hashes before vs after are exact.
No road widening, travel route or parking availability is introduced.

Real Rapier already-existing eastbound Edgewood 42m drive matches
before/after exactly, 722/722 four-wheel-contact ticks, zero impacts,
end x1662.014404,z−626.805054. Already-inside exterior support-only
passes: 12m transverse paved plaza 332/332 contact frames and no
impacts; 5.5m inside central paved strip 174/174, no impacts. An initial
7.5m overlong inside-strip run contacted the existing building wall,
consistent with the retained solid footprint; it was not a road-to-lot
access test. No actual road-to-site driving is asserted. Geometry cost:
1,200 concrete +471 brick triangles in the physical mesh, plus 306
walkway and 741 verge refinements, 2,718 additional triangles total;
13 sidewalk triangles only regraded in place. Changed triangle bounds
x1623.92..1663.64,z−624.93..−607.05, all remaining triangles unchanged.
The standalone 12m view uses 1,147 concrete and 471 brick triangles.
Targets: 81/81 tests including previous mapped Edgewood, existing
landmark, campus grade, pavement and road-terrain guard suites.

## Pending actual visual acceptance

CPU supports the original exterior and paved public plaza, with explicit
source uncertainty and a preserved high-road caveat. Actual matching
front/oblique/overhead street frames are still required on the exact
candidate; if old road elevation still causes visibly awkward grade or
unsupported edges, hold this site until a broader measured shared road
profile is coherent. No live release, publication, or access claim.

### Actual matched browser review: held

Matched baseline `34ee183` and candidate `e0a2a0e` at identical
1280×800 Chromium street, near-front, east-oblique, west-oblique and
roof cameras, plus a wider candidate roof camera. All five candidate
street/oblique/front/wide-roof views framed the full modeled envelope;
first roof camera was too tight (corrected by the wider roof view).
No page errors. Source-comparable facade clearly displays the three
industrial bays, grounded frontage, red brick, charcoal railing and
pale flat roof. The broad real grey paved apron and short brick join
are continuous and the glazing is not buried. No current-brand claim.
However the rendered east and west margins of the forecourt retain
unsightly angular green depression/transition shapes where corrected
source support fades into older coarse ground. The source exterior
shows rectangular raised planting beds and continuous paved/landscape
edges, not angular green troughs. The adjacent unmodeled buildings
remain generic pitched/multi-storey masses rather than the actual
connected low flat-roof row. The source-backed roof/facade and core
paved support are a substantial improvement over baseline, but this
site is **held** for a bounded margin/neighbor-grade correction and
further visual inspection; no integration, deployment or access claim.

### Bounded source-observed planting-margin follow-on

The enlarged 2024 orthophoto crop (source pixels x345..540, y210..340)
resolves the prior green depression problem: two rectangular planted
strips lie on either side of the central path, west x~1632.0..1641.25,
z−618.9..−616.25, east x~1647.75..1654.0 at the same z range. Grey paved
side pads lie immediately south, and red brick walk runs along their
north edge. The actual 2021 front and street-oblique photographs show
low concrete planter edging and ornamental grass/shrub masses. These
are original, conservative in-footprint reconstructions; the shared
lower 525 terrace at x<1632.2 stays separate. Independent 525 source
measurements from adjacent frontage establish a genuine ~0.81m rise
into 537 near x1632,z−611, not an erroneous whole-site grade to flatten.
The west side pad is conservatively trimmed to x≥1635.7 to avoid
inventing a retaining wall or a high paved extension across that seam.

Plant soil top is a regularized weighted quadratic fit to direct
2018–19 class2 aggregates within 1.5m horizontal/2.2m longitudinal
support of each observed bed (18 west, 8 east), using return-count
weights and unit regularization of the curvature coefficients. Direct
source residuals west −.110..+.059m, east −.008..+.023m. Approximate
post-scan soil lift +.14m and low concrete edging +.20m from the 2021
visible planter border. This is a photo-supported raised planter
estimate, **not** a current measured landscape survey. Correspondence
against sparse older IDW ground is uncertain: some reconstructed top
points differ by −.16..+.48m, reflecting the pre-renovation terrace
edge and occluded planting. Fit keeps every border low (maximum actual
rise physical .211m; visual .208m), not a speculative high retaining
wall. No correction west of 1632.2 or on the central path; actual land
support only within the source planter and narrow 1.2m margin. No
road, curb or unrelated site grade edits. Soil tops, low edge and the
source-visible grey side pads/short brick margins share the common
physical and visual emitted mesh. Original 12 modest grass tufts and
two conical shrub silhouettes are deliberately illustrative foliage
matching the broad source plant types, not an individual inventory
(936 triangles, all strictly inside the beds; no exact tree claims).

Final 83/83 tests, including both previously existing site guards and
new actual source bed probes. 4,116 strict 10cm bed samples all have
one supporting surface, no clipping or overlap, soil max grade9.1%;
1,564 side-pad 13cm samples all supported, max grade~11.2%; 1,547
brick-margin probes all supported, old high road retained, bounded
local brick grade max~22%, no surveyed accessible-route claim. Original
central paving/brick seam support tests still pass after localized
refinement only at the exact shared ring. Real Rapier adjacent road
42m drive has exact previous 722/722 wheel-contact sequence and end
x1662.014404,z−626.805054, zero impacts; right-side and center
already-inside-paving support passes remain 332/332 and174/174, zero
impacts. RoadGround, curb, existing lots/frontage, obstacle hashes
identical. No road-to-forecourt access is asserted. Actual matched
visual review pending; neighboring 525 building remains generic in
this isolated branch until separately assembled.

### Reconciled public exterior review

The standalone six rendered frames of the final planted margin candidate show
the two shallow concrete-edged beds and continuous central plaza. The old
steep angular grass troughs are no longer conspicuous inside those beds.
The broader visual still has small green side tongues, simplified grass,
unresolved paving-block and thin-rail detail, and generic adjoining buildings.
The adjacent 525 model was not present in these comparisons; the combined
curb-side seam remains an explicit inspection gate.

The original stack was replayed onto a12035a with both 501 and 760 ground
and pavement routing preserved. A 102-test targeted run passed. Exact
actual-world district SHA-256 comparisons with that base at centers 489
(radius 80m), 501 (65m), and 760 (100m) matched the fourteen checked
road, land, lot, frontage, curb, walkway, verge, planting, apron,
obstacle and combined physical mesh streams; the 537 district (110m)
changed only the intended land and local paving/planting streams, not
road, lot, frontage, curb or obstacle streams. These are finite district
checks, not a statement of citywide equivalence or accessible routes.

### Combined 525–537 source and visual review

The isolated replay against 3cb1f3c contains both source-backed commercial
exteriors and the lower 525 measured public walk tie. The overlay order
keeps the 525 mask first where it is supported, then the 537 raised terrace
without changing the 489 or 501 site ordering. The 760 site stays in the
existing context list. The current authored-model staging boundary is
preserved. The shared lower sidewalk has 1,600 sample points at 0.10m
spacing; visual and physical meshes each show zero support gaps or
terrain-over-paving clips. Adjacent step P95 is 0.014m, maximum 0.070m.
Residual from the older class-2 point proxy is median 0.132m and P95
0.253m because the modeled public curb remains higher. At z=-611.25,
the 525 and 537 paved levels at x=1631 and x=1634 differ by 0.867m, retaining
the independently supported higher terrace. This is not a surveyed ramp
or a validated pedestrian/vehicle entrance.

Exact combined regression: 106 scoped tests green, followed by the
strengthened actual shared-walk and distinct upper-level regression
passing. A material-edge sample at x=1638.14,z=-620.44 has both ray hits,
but their heights differ by only 0.000034m; +/-2mm queries have single
distinct owners on opposite sides. This is a shared edge, not stacked
mesh area. 42m road test is identical baseline/candidate (722 all-four
contact frames; zero impacts), and the existing-paving transverse and
central-only 537 tests still pass (332 and 174 contact frames). All exact
triangle streams in earlier 489, 501, and 760 local source bounds
match 3cb1f3c. Broader district arrays at 489 and 501 may contain nearby
525 change geometry; whole district equivalence is not claimed.

Five actual neighborhood renders from street, both oblique directions,
close seam and overhead show both correct exterior models, the low and
upper terrace grades, planter support, and continuous roadside walk.
The seam still has a stylized green wedge on the rise between the units;
the aerial precisely there is shadowed, and the available street views
do not establish the dividing ramp/wall/steps cross-section. Do not invent
a particular access structure. Far-west generic context exhibits a
remaining unrelated narrow dark slit at the edge of the 525 paved area.
Tenant signage, outdoor furniture, exact texture and plant inventory
remain intentionally unspecified or simplified. Combined public-facing
initial exterior refinement is verified; the whole block is not complete.
