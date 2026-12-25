# Source-observed 489 Edgewood exterior paving

The existing world showed grass beside the newly modeled 489 Edgewood
commercial building. The 2025 [public broker's exterior photographs p.1–2](https://ackermanco.com/wp-content/uploads/2024/02/489-491EdgewoodAve.pdf)
show a paved adjacent surface (the brokerage description calls the
adjoining parcel paved). The lot is separately visible in the [official
Fulton County 2024 orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743448,3737964,743510,3738020&bboxSR=26916&imageSR=26916&size=496,448&layers=show:3&format=jpg&f=image).
The downloaded reference was 496×448 pixels at 8 px/m (62×56m);
source bounds E743448..743510, N3737964..3738020, EPSG26916, aligned
to game coordinates x=1495.989519+px/8, z=-628.639884+py/8. Actual
mapped building way 665458585 aligns to the roof in that photo.

Independently traced a conservative visible paved polygon of ~465m²
rather than copying a parcel/survey polygon, then trimmed it to ~378m²
to preserve the existing actual emitted public verge and sidewalk
geometry along Daniel Street and Edgewood. This deliberately leaves
some source-visible paving unmodeled near the edges. The supplemental
feature is a paved exterior surface only, not a mapped parking venue
or proposed road. No guessed stall/marking, ingress or legal access,
parking permission or navigation affordance is added. There is no
existing mapped driveway inside this polygon in the world extract.
The copyrighted mural remains omitted.

## Measured grade and physical support

Bounded 2018–19 USGS GA_Statewide_B2_2018 crop: x1513..1539,
z−618..−590, 1,706 total returns, 1,087 class-2 ground returns,
1,361,150 bytes downloaded across three selected EPT nodes. Source:
[USGS public EPT dataset](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json),
NAVD88/GEOID12B, origin subtract 300 m, horizontal EPSG26916 derived
from the documented EPSG3857 EPT source. The 2m aggregate crop has
98.9% valid cells; 135 public ground samples within and near the
conservative lot ring retained, with point counts. Raw returns and
reference photographs are not included in source. The visible
pavement broad grade is circa 313.8–314.4m rather than the old coarse
grass terrain about 0.64–1.11m below it.

The new site grade corrects only the local land support and shares the
same tessellated ground-conforming surface builder in physical game
and standalone inspector. A bounded outward transition (up to 3.2m)
uses nearest valid source support rather than letting an arbitrary
ramp or floating slab form inside the lot. Existing pavement, other
lots and building-wall collision geometry use the original context
ground sampler; no existing road or pedestrian geometry is edited.
Some old **grass verge** is beneath the new measured land (the old
verge remains byte-for-byte identical). This is a potential visible
transition issue to assess in actual browser, not an assertion that
the entire street-edge context is finished. Exterior ground data are
coarse estimates; do not interpret the numerical consistency as a
centimetre-grade survey.

Actual CPU validation in full tile data from the local district:
6,053 samples at 0.25m inside the paved ring yielded 100% continuous
coverage, zero overlap with existing road, curb, sidewalk, walkway,
verge or other lot surfaces, −0.028..+0.047m error relative to the
interpolated source, +0.040..+0.071m clearance above actual emitted
land, and max short-scale grade ~9.2%. The independent 12m visual
lattice yielded identical bounds and coverage. Exact before/after
byte hashes for existing roadGround, frontage, sidewalk, curb,
walkway, concrete/brick walkway, verge, combined physical pavement,
and both existing obstacle meshes/indices passed. A wider sampled
region found zero source terrain above public road, sidewalk, curb,
walkway or concrete; the former low grass verge remains under the
source-supported ground for some points as described above.

Real Rapier simulation tested only already-inside-surface support:
a 15m north-to-south drive maintained four-wheel contact in 342/342
frames; a 14m reverse-direction longitudinal drive maintained
320/320. Both stayed inside the surfaced ring and had zero impacts.
These are surface-support tests, **not evidence that a public road
connects to the lot**. No new access/navigation is advertised.
The first actual matched browser review **failed**: `after-street.png`
and `after-lotEast.png` showed a jagged green berm and the lower old
verge fragment. A previous matched street-corner frame also shows the
preexisting fragmented generic walkway at the intersection. The first
candidate was therefore held rather than integrated.

## Local street-edge grade correction

Reused all 180 valid aggregate class-2 cells of the original bounded
crop (no additional source download). The observed paving perimeter
remains identical: no inferred access, stall or route changes. Outward
support extends at most 7m from the ring (3m smooth taper) subject to
actual source interpolation support; neighboring road-clearance caps
remain authoritative. The shared pavement builder retains existing
horizontal sidewalk, verge and road-edge positions, adjusts only the
lot-side outer edge and verge toe elevations, then resamples the
locally affected top triangles against the exact emitted terrain. Road
and curb endpoints/triangles are unchanged. Existing road crown is
still approximate; source data do not establish surveyed curb/threshold
heights or a new driveway. The surrounding area outside the corrected
surface remains unfinished (including other-side generic verge and
source-visible pavement omitted beyond the conservative ring).

Measured old vs corrected actual physical district at 0.25m spacing:

| Check | Held first candidate | Corrected candidate |
| --- | ---: | ---: |
| 3,014 local verge/walkway grades, p95 | 44.04% | 6.68% |
| Same grades, maximum | 283.26% | 24.42% |
| 1,624 measured surface height errors, p95 | 0.884 m | 0.062 m |
| Same height errors, max | 0.990 m | 0.144 m |
| Terrain clipping above local road/curb/walkway/verge | present | 0 samples |

The steepest transition is outside the lot's driving surface, and the
small number of >20% adjacent grade probes are not claimed to be an
accessible pedestrian ramp. The 6,053 actual paved samples retain the
same coverage, clearance and source consistency reported above. An
independent standalone visual builder (12m base lattice, 2m refinement)
found zero surface overlaps and zero terrain clipping, 2,728 local
0.25m grade intervals (p95 8.58%, max 30.03%), and 1,482 height errors
(p95 .065m, max .176m). This is a CPU mesh inspection, not a rendered
visual pass. The opposite-side Daniel legacy corner is not inside the
observed lot band and still needs separately supported review.

Exact comparison to the held candidate: roadGround, frontage, curb,
concrete/brick walkway, and both existing obstacle meshes and their
indices are byte-identical. Only 49 of 626 ordinary sidewalk triangles
change in place, 99 of 4,331 walkway triangles are replaced with 1,134
local refined triangles, and 137 of 1,655 verge triangles are replaced
with 1,802. Total additional triangles = 2,700. Union of all altered
triangle bounds x1508.94..1544.18,z−623.32..−585.49; other triangles
match exactly. All modifications are the same shared render/collider
mesh, not a separate visual masking layer.

Actual matched real Rapier tests before/after on **existing roads**:
40m eastbound Edgewood: 690/690 contact frames, zero impacts, exact
end x1548.047241,z−625.854797 in both. 25m southeastbound Daniel:
434/434 contact frames, zero impacts, exact end x1545.358398,z−591.724304
in both. The two original already-inside-lot runs maintain 342/342 and
320/320 contacts, zero impacts. These results establish unchanged
adjacent physical roadway behavior and support inside the proposed
surface, not lot accessibility or authorized parking. Tests: 18/18
including actual tiles, local grade/clipping/footprint, and existing
pavement/curb continuity. A second matching browser visual review is
required before this correction can be accepted.

## Bounded corner seam follow-on (held for separate visual validation)

Second actual browser review (`corrected-street.png`,
`corrected-lotEast.png`, `corrected-overhead.png`) confirms the first
candidate's raised angular berm is gone and the original lot surface is
grounded. However the old independently clipped pedestrian ribbons
still produced a narrow diagonal green gap/step at the public corner.
Projection of the actual overhead screenshot into the world and 5cm
CPU sampling localized the seam near x1524–1529,z−620–−618; previously
adjacent path triangles could differ in height by ~0.42m over a 5cm
probe, despite neither being covered by terrain.

The independent county overhead shows a continuous public sidewalk
turn there (original photo pixels ~224..264, y68..86). The added small
conservative concrete-join envelope is clipped to the existing road,
curb and other walks and emits 27 triangles only in uncovered portions.
It does not reach or enlarge the adjacent paved lot. The existing
right-of-way and all actual road geometry remain unchanged. Added
source measurements are from a second bounded USGS crop
x1521..1532,z−624..−615, 167 returns of which 111 class2, 3 EPT nodes,
1,361,150 downloaded bytes, 90% valid 2m cells. Added only 17 distinct
2m aggregate cells (197 total); where crops overlap the original
broader-sample value remains authoritative. Ground in the new crop is
313.57–314.18m. The modeled road at this corner is higher than the
measured local source; correcting the broader road profile is a
separate task, not something to conceal with fabricated terrain.

Both actual pavement ribbons now share a local bounded grade field
near their common clipping edge. This matches the retained curb-side
height and slopes toward the measured land; resampling and blending
are confined to x1522.3..1530.4,z−621.35..−616.45. Source ground and
road clearance caps remain physical; no terrain mound was inserted to
disguise the existing road discrepancy. At 1,959 strict interior 5cm
corner probes in *both* physical and visual lattices, all are covered by
exactly one road/curb/sidewalk/walkway surface, none overlap the lot or
the verge, and none are terrain-covered. Across 3,769 5cm intervals,
physical p95 grade 14.08%, maximum 27.36% (maximum adjacent increment
1.37cm); visual p95 14.16%, maximum 27.33%. Higher grades reflect
retaining the approximate road height; neither an accessible ramp nor
surveyed engineering accuracy is claimed. Top clearance above actual
land reaches 0.47m near the road. The surrounding visual scene must be
inspected for unsupported or awkward exposed edges before accepting
this corner join; if it still looks wrong the independently verified
lot/berm improvement can be separated, and the road profile revisited
using measured anchors rather than disguising mismatched heights.

The original geometry checks retain identical road, curb, frontage,
concrete/brick walkway, both building-wall/structure colliders. New
physical pavement +1,570 triangles relative to the preceding berm fix;
all changed triangles lie within x1517.64..1532.90,z−623.32..−614.96.
The full adjacent 40m Edgewood and 25m Daniel real Rapier runs reproduce
identical position, contact and no-impact results; both in-lot contact
passes also unchanged. Targeted tests 18/18. The earlier 6,053 lot
coverage checks and zero terrain clipping/road overlap remain valid.
All source imagery and raw point data remain local. No driveway/access
or new traffic path is created. Actual third browser review pending.

Third actual matched browser review: five 1280×800 Chromium frames
(`final-corner-street`, `final-corner-lotEast`, `final-corner-overhead`,
`final-corner-danielEdge`, `final-corner-matchedEast`) completed with zero
page errors. Comparison to the prior `corrected-*` captures at identical
cameras confirms the previously conspicuous narrow green wedge at the
lot-facing sidewalk turn is gone in the overhead, and the Daniel-edge
view has a continuous, smoother curved walk rather than the old jagged
boundary. No visible floating slab or new abrupt steep ramp in those
views. A thin green hairline remains near the outer blend, and the
unrelated opposite-side corner remains generic and fragmented. The
source sidewalk/lot transition also differs in width/material from the
remaining broad generic grass buffer. The observed improvement is
therefore local geometry/continuity, **not** a completed exact streetscape,
accessible-ramp certification, or proof of legal/physical lot access.
The retained high road profile needs a separate source-grade review.
