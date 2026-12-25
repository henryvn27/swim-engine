# Roof-only source volumes and courtyard foundation continuity

This builds on shared visual/physical footprints, not new terrain or road
generation. Actual source OSM parent 1344630139 is a five-level commercial
outline. Neighboring mapped upper parts 1344630137/38 and 1344870481/82
retain their own explicit levels and raised envelopes. Six roof-only parts
1344630131–36 have mapped levels 12.5–20, no min_height, and no resolved
solid beneath their footprint reaching the indicated roof underside.
Previously these tags generated 41–66m solid columns from ground to cap.
Treat high roof-only geometry as an elevated cap instead, requiring
independently supported actual source footprint coverage and a known
flat supporting top touching the underside. If not supported, omit it
rather than render a floating slab or infer missing towers. The source
records remain intact; unsupported roof count is explicit. This is a
conservative rendering decision, not a claim the real roof is absent.

When a source-supported tall cap can be emitted, no windows, foundation,
ground-to-roof posts or vehicle wall are generated; absent thickness is a
clearly estimated 0.30m band below reported cap level. Explicit shallow
minimum height is used where available; contradictory large flat roof-only
intervals abstain. Ordinary low canopies retain the existing approximate
post-supported open shape. Explicit building:min_level is respected for
raised ordinary parts and never fills the opening with foundation.
Existing vehicle collision exemption for roof/open/raised structure
remains intact; no new driving behavior.

The generic courtyard foundation now closes the true outer and hole wall
loops only, using the emitted physical ground sampler in manual/streamed
driving and the scene's own ground in the neighborhood preview. It samples
each courtyard edge at <=0.9m segments, outer perimeter <=3m, with a
small burial margin; does not fill the courtyard with any horizontal
geometry, or construct supports for absent ground. Existing handcrafted
landmark foundations remain their own scope.

Actual public Georgia Tech university relation r302115:0 had median
building base -5.8448m and actual courtyard ground -10.0217m at an inner
edge: 4.1769m unsupported visual gap before. 170 actual inner closure
segments now cover sampled hole edges with maximum remaining underside
gap 0.0m. CPU actual emitted Three scene ray hits 1.00004075m at a wall
below prior body base; independent actual Rapier district obstacle ray
hits 1.00004947m, difference <0.009mm. Horizontal opening remains unfilled.

87/87 focused, geometry and existing Rapier/runtime tests passed; final
narrower support selection and physical sampler verification 10/10 and
5/5. Actual Tech 60s route unchanged: 92.40m, 4 wheel contacts minimum,
zero impacts/support faults. No GPU or deployment in this commit.
Browser visual verification remains the next gate.

## Matched actual browser visual proof

Exact 5f9b9d5 before / 62bdedc after, identical 1280×800 Chromium/Metal
camera views, courtyard edge, elevated courtyard and Midtown roof
overview. Both browser runs completed normally with zero page/console
errors, and private dev server closed.

At the low courtyard view, the previous facade visibly hung over a gap;
the camera center ray passed through the missing inner wall to the far
outer wall at x=-875.908718. After closure it hits the actual mapped inner
edge at x=-860.566485, y=-8.117579, z=-2719. The elevated center ray hits
exactly the same open grass surface (-839.587313,-8.741805,-2709.724875)
before and after; courtyard trees and mapped openings remain visible,
with no horizontal fill. The earlier independent CPU actual rendered /
Rapier wall ray agreement remains <0.009mm.

The matched roof overview retains the mapped five-level base and actual
upper solid parts, while the unsupported tall blue ground-to-roof masses
are removed. Visible district count 665→658, seven unsupported roof-only
features omitted in this crop. The corrected view shows no isolated
floating cap on the subject; no claim of complete surveyed geometry:
actual missing tower bodies/roof height detail still require independent
source geometry. Generic facades and courtyard grass/vegetation remain
illustrative, not exact site architecture.

Local evidence `/tmp/swim-city-envelope-{before,after}-{courtyard-edge,courtyard-overview,roof-overview}.png`
and matching logs. No deployment.
