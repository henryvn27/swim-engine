# Shared service junction / parking surface interface (CPU candidate)

The earlier four-node Varsity pilot established the road-rule fix without
introducing a citywide parking regression. Expanding the ordinary shared-node
junction algorithm to other service ways initially exposed a separate common
problem: generic parking used rectangular service-ribbon centerline anchors
and rejected `junction` pieces. Replacing the ribbons with a genuine
junction plate therefore removed the parking grade anchor at exactly that
connection.

The existing exact Varsity triangle partition is now a shared selected-face
interface. At same-level source-connected service fans, the road triangles
are authoritative: the lot excludes their interiors, reuses their exact
exposed edge heights, and blends back to its original grade within 2.1 m.
It does not add accessibility or route connections. Normal road and lot
grade elsewhere, the named PCM measured grade, the authored Varsity
North Avenue frontage, and the generic terrain-contact support remain
independent. The geometry-only preview and physical parking mesh use the
same rule. Explicit elevated, underground, bridged, tunneled, roof or
covered lots do not receive the generic at-grade interface.

The proposed road fan must also pass an exact projected positive-area
intersection check against untrimmed same-level road triangles (including
accepted earlier junctions). Source-connected arms being cut are evaluated
as their actual retained pieces. An unsupported overlapping fan proposal is
rejected, preserving the original strips; no phantom junction is added to
the graph. Ordinary street fans retain existing priority, and bridge/tunnel
geometry is excluded from this new at-grade service rule.

## Actual public atlas CPU audit

Matched 240 m cropped districts, using existing source data and geometry:
Varsity, PCM, Midtown, Edgewood and Downtown. The unguarded broad experiment
produced 161 service fans, 520 fan/lot height differences greater than
0.15 m, 1,261 nearby mapped lot-edge steps greater than 0.15 m, and 443
fan-interior samples overlapping another same-level road by more than
0.05 m. The final guarded candidate retains 150 fans, with 15 initial
proposals rejected and four previously blocked by earlier conflicting cuts
now allowed (net 11 fewer). No road source ID or access tag is changed.

| District | Broad unguarded → guarded fans | Actual fan interior probes | Mapped edge support | Largest exposed edge step |
| --- | ---: | ---: | ---: | ---: |
| Varsity | 53 → 50 | 11,700 | 1,858/1,858 | 0.864 cm |
| PCM | 29 → 24 | 5,940 | 1,349/1,349 | 0.948 cm |
| Midtown | 55 → 52 | 11,610 | 986/986 | 1.555 cm |
| Edgewood | 14 → 14 | 3,150 | 213/213 | 0.149 cm |
| Downtown | 10 → 10 | 1,980 | 292/292 | 0.178 cm |

34,380 sampled fan-interior points have no competing road triangle. Zero
fan/lot overlaps or exposed mapped edge steps over 15 cm; 4,698/4,698 mapped
edge probes retain support. The 95 fewer edge probes than the unguarded
experiment come from retaining the original road strips rather than adding
conflicting fans. All 4,771 retained within-crop fan mouth samples exactly
match their road row (2 mm bound); 195 additional edge-of-district probes
are outside the 240 m crop and have accurate fan boundary height but no
guaranteed adjoining retained row in that finite district. The four
original Varsity corrected source connections remain. All 202 bridge,
tunnel, or structure road pieces in the five districts are byte-identical
to the bounded case.

Rejected prior source-node proposals: Varsity 11282960987, 12413874531,
12439561888, 12439561895, 12439561897, 5412137152; PCM 10009673643,
10009673662, 3416374755, 5416481193, 6945790413, 7693935684; Midtown
12421575675, 12421575680, 6869921092. Releasing their reserved cuts allowed
Varsity 9769109312, 9769109316, 9769123318 and PCM 3416374760. These
are source geometry identifiers, not new public routes.

Bounded exact-coordinate grade and sample caches (8,192 entries each)
preserve byte-identical road/lot vertex and index SHA256 on all five actual
districts. In counterbalanced serial CPU builds on the same loaded data
(two runs per mode, bounded compared to guarded broad), median build times
in milliseconds were Varsity 653/666, PCM 2165/1787, Midtown 1482/1432,
Edgewood 468/404 and Downtown 482/448. These are local construction timings,
not a browser FPS claim; memory and device workload cause variation.
Road/lot triangles remain deterministic, and the cache uses no
approximation or game state.

The preexisting PCM 67 m drive is retained: checked-in exact source fixture
passes all-contact Rapier regression and the formerly recessed measured
upper-lot support test. The latter now checks the authoritative combined
road/lot support rather than requiring duplicated lot geometry under a road.
Synthetic negatives verify restricted layers, ordinary non-service
junctions, a neighboring untrimmed road overlapping the possible fan, and
existing bridge geometry. The shared physical/preview mesh and the measured
terrain support wrapper are checked directly.

Run the CPU actual-data audit with `node scripts/audit-service-fan-interface.mjs`
or add `--bounded` for the previous service-node pilot, with the existing
Atlanta world/scenery data installed. This is a held candidate pending
matched actual browser visual and driving QA; it does not claim all
rejected raw strip interfaces or every city road is repaired.

## Actual browser comparison and wheel-support diagnosis

The matched rendered Edgewood service junction (source node 5411680066)
compared the same guarded road fan with the original strip-only parking
grade versus the exact shared parking partition. The road geometry, camera,
materials and source data were held constant. At low eye height the former
central tan raised slab and dark discontinuity disappear; thin legacy
slivers along the adjacent original strips and terrain remain and are not
claimed repaired by this fan-specific change.

Actual manual keyboard driving across both fan/lot edges at full throttle
showed baseline 12.945 m, 130/159 four-wheel animation samples, and candidate
13.291 m, 147/159 four-wheel samples. Peak speeds were 21.05 and 21.84 mph
respectively. Both had zero impacts and browser errors. The actual ordinary
low-speed candidate crossing is the meaningful parking test: 10.826 m,
maximum 7.275 mph, all 261/261 animation samples and 76/76 polled samples
with four wheel contacts, zero impacts and browser errors. The additional
actual PCM drive traveled 69.958 m, all 34/34 polled samples but 351/352
continuous animation samples, again zero impacts and errors. This is
slightly farther than the earlier 68.288 m four-contact regression.

To distinguish a remaining physical surface gap from suspension unloading,
a 120 Hz Rapier CPU replay used the exact browser starting locations and
final throttle positions, then independently queried a longer ground-only
ray at each actual wheel hardpoint after the physics step. The query is
diagnostic only; it never affects motion. Split collider triangle vertices
are compared to their shared source mesh (the actual drive renderer uses
`runtime.pieces` and `runtime.lots`), including the ordinary physical land
support. The normal simulated wheel ray length is 0.37 m suspension rest
length plus 0.335 m wheel radius, approximately 0.705 m. A contact loss
with a valid deeper ground hit does not demonstrate a missing road.

| CPU replay | Four-wheel steps | Missed wheel rays | Long-ray distance during misses | Missing ground / visual-collider mismatch |
| --- | ---: | ---: | ---: | ---: |
| Edgewood, 13.366 m | 293/317 | 44 | 0.705095–0.738169 m | 0 / 0 |
| PCM, 69.958 m | 698/701 | 3 | 0.705917–0.707022 m | 0 / 0 |

All missed rays find actual continuous road or lot geometry within the
longer diagnostic ray, but beyond the modeled normal ray reach. The
simulation reports full rest length and zero suspension force in those
frames. At Edgewood the missed front/rear axle crossings occur while the
car is moving at roughly 8–9 m/s along the descending lot transition,
whose measured face slopes reach about 0.20 rise/run. Maximum wheel-ray
shortfall was 3.32 cm. The PCM CPU run reproduces the exact browser stop
position and the same right-front miss at z=-2563.609: the three 120 Hz
events progress through z=-2563.421, -2563.609 and -2563.796, speed
22.64–22.46 m/s, shortfall 0.09–0.20 cm. Those are on the continuous
measured lot, not the original driveway boundary. Actual long ray hit
height versus source mesh differs by less than 0.000001 m in both runs.

Dense support sampling between each measured wheel ray intersection at
at most 2.5 cm spacing yielded Edgewood 2,810 and PCM 12,612 samples.
There are zero holes in the combined road/lot surface on either exact
swept path and zero differences between source-ground and split-collider
mesh heights. Maximum adjacent sampled elevation difference is 0.61 cm
and 1.73 cm, respectively. This is evidence against a missing/stacked
pavement explanation for these observed high-speed contact events. It
does not establish that every route in the city is free of geometry
defects, nor does it guarantee four wheel contacts at arbitrary speed.
No suspension parameter, road-height smoothing or terrain flattening
was changed to make a contact metric pass.

Reproduce the CPU diagnostic using
`node scripts/audit-service-fan-wheel-support.mjs` with the existing
public atlas data installed. It records the matched traces and dense
sweep in an OS temporary directory (override with `SWIM_AUDIT_OUT`).
The actual ordinary-speed browser pass, visual before/after and exact
high-speed axle diagnosis support the shared interface; the broader
city release decision still belongs to integrated QA.

## Conforming parking tessellation integration checkpoint (held)

On integration base 34d01ce, the newly authored PCM oval island test found
one eastern-bed maximum raise of 0.17508 m instead of the bounded
0.14865 m. The actual lot itself had a coarse/fine tessellation
T-junction: the same source lot w431542501, a fine edge midpoint at
(2052.050537, -2550.926270) sampled y=-25.561550 while a neighboring
coarse unsplit edge interpolated about 10 cm higher. This was not a
change in the modeled island raise or an actual source land height.

The generic parking tessellator records its existing recursive midpoint
splits and propagates identical sampled edge vertices to the opposite
coarse leaf. Only affected leaves are retriangulated, preserving the
same grade function, footprint, road partition, terrain support and
layer exclusions. The exact witness now has five faces sharing the
same midpoint height without disagreement; samples 2.35 cm apart have
0.094 cm height difference versus the previous 10.07 cm lip. The
existing oval test passes unchanged, eastern maximum raise 0.14213 m.
Synthetic nonlinear grade interior edges are exactly paired and their
source vertices share height; that test fails on the old implementation.

Actual five district collinear edge/vertex discrepancy audit (>2 cm)
before/after: Varsity 102/3, PCM 74/0, Midtown 527/310, Edgewood 26/0,
Downtown 37/0. This broad audit includes independent nearby polygon
edges, so the remaining witnesses require separate source/clip
classification, not a claim that every edge is repaired. Largest
previous/current discrepancies: Varsity 0.718/0.276 m, PCM
0.123/0.00356 m, Midtown 0.0695/0.0549 m, Edgewood
0.0468/0.0153 m, Downtown 0.0585/0.0153 m. Lot triangle growth is
5.7–10.7%. Canonical point IDs, numeric edge maps, and sampled-grade
reuse preserve exact lot vertices, indices and normals hashes compared
to the first conforming implementation (PCM, Midtown, Edgewood) and
reduce its CPU time. Counterbalanced actual district build medians old
nonconforming/optimized conforming were PCM 1570/1558 ms, Midtown
1307/1246 ms and Edgewood 393/416 ms; these are noisy local construction
times, not FPS.

Checkpoint: 64/65 expanded focused tests pass on this isolated
integration (all seven PCM island, source fan, generic sidewalk and
synthetic conforming tests pass). One high-throttle PCM fixture's
original 354/354 wheel-contact assertion now reports 353/354 while
covering 66.697 m without impacts. Exact 120 Hz replay reveals three
right-rear substeps at z=-2566.119/-2566.279/-2566.439, speed
19.32–19.15 m/s, force 0 and rest suspension length .37 m; the
longer diagnostic ray finds continuous ground at
.707300/.709876/.705374 m, beyond normal .705 m ray length. Actual
source height agrees with the collider hit within 0.000001 m. Do not
alter suspension or grade to make the test pass. The permanent fixture regression now validates all 707 real Rapier substeps
and 12,192 dense swept wheel-path probes at no more than 2.5 cm spacing.
It requires actual paved ground, visual/collider equality (<1 mm),
long-ray hit agreement (<2 mm), at least 65 m of positive travel, zero
impact, and no more than three unloaded wheel substeps. Any unloaded
wheel must independently find ground just beyond its normal finite
reach, with extended suspension and zero force. Exact observed result:
66.697121 m, three legitimate unloads (maximum reach .709876 m), zero
impact and zero mesh disagreement. After restart the expanded fixture
suite passes 64/65 with one actual-atlas test skipped because the public
data has not yet been restored. New full-atlas and integrated visual
proof remain pending. Candidate remains held.

## Restored atlas and PCM stage8 integration verification

The candidate source was replayed on stage8 base 5c0a507 as ff2543f,
retaining the expanded terrace hedge and grass transition. The expanded
fixture suite passed 68 tests (one actual-atlas test initially skipped
before data restoration); that actual Midtown parking-land support test
then passed separately using the restored dated public tiles. Five
actual 240 m district crop audits found 150 guarded fans, 34,380 interior
samples, zero overlapping road faces at the new fans, and all 4,698
mapped lot-edge probes supported. Maximum boundary step 0.01556 m;
zero fan/lot conflicts exceeding 0.15 m. Three endpoint samples were
outside the 240 m crop at distances 256.00, 253.77 and 248.83 m
(fans 12160500048, 6945790427, 5411925365). Repeating both PCM and
Midtown at 280 m radius confirms zero unmatched mouth samples; these
were finite-crop boundaries, not interior pavement defects.

Actual Chromium 1440x900 matched baseline/candidate neighborhood
captures use identical camera coordinates and restored source tiles.
The PCM oval's upper-right curb follows the corrected continuous grade
more closely; the lower lot appears uninterrupted and the Edgewood
service fan does not show a raised slab. Existing unrelated curb/grass
edges remain visible; this is not a claim every city surface is complete.
The same candidate actual browser manual parking-entrance run (PCM
normal start) traveled 68.9541 m, peak 22.6228 m/s, all four wheel
contacts in 712/712 RAF samples, zero impacts and page errors. A local
Edgewood fixture start at the audited seam crossed 8.7821 m from
(635.6458,-73.7911) to (644.4221,-74.1105), peak 3.5184 m/s,
404/404 four-contact RAF samples, zero impacts and page errors. The
fixture start was supplied only by an isolated temporary QA server
adapter; steering, throttle, braking and physical motion were actual
browser gameplay. No controller inputs used map-truth pose; diagnostic
pose was observed to release manual throttle and score the crossing.

## Preserve dedicated measured Hill edges

The full gate exposed an actual interaction with the existing measured
Hill promenade grade solver, not an obsolete assertion. Generic service
fans at OSM nodes 1895809729, 5416381276, and 5416381277 trimmed the
four dedicated measured promenade strips before their site-ground pass.
The strip regrade subsequently moved six fan mouths away from their
coarse fan height by 0.289–1.689 m, and the three original exact joins
were lost. The generic builder now accepts a source-way reservation for
an existing specialized grade owner; both district physics and the
neighborhood inspector reserve only the four measured promenade ways
when the Hill grid is available. All 31 original promenade strips,
including their stations, lengths, complete vertex arrays, and three
shared edge sections, are byte-for-byte identical to 5c0a507. There is
no change to the measured grade function or old regression assertion.
An unrelated service junction remains eligible in the synthetic gate.

Focused 11/11 tests passed (Hill, generic service/parking interface,
PCM physical fixture). Repeated actual five-district audit is unchanged:
150 fans, 34,380 fan interior probes, all 4,698 mapped parking-edge
supports, zero significant fan conflicts. Hill is distinct from those
crops. The matched actual source/Rapier diagnostic replays confirm
Edgewood (13.3651m, 2,811 dense probes) and PCM (69.9583m, 12,624 dense
probes) zero impacts, holes, missing pavement, or visual/collider
height disagreements. At the high-throttle speed the 44 and 7 unloaded
wheel rays respectively find actual ground beyond their finite normal
reach (no missed ray within reach). The ordinary-speed browser
crossings remain documented at ff2543f; this follow-up is CPU-only.
