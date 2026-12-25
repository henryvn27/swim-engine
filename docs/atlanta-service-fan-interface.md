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
