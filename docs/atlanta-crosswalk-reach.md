# Reviewed crosswalk corridor reach

## Observed defect and bounds

The earlier style correction preserved the existing road strip width when
painting inside a junction fan. The actual receiving paved fan can be much
wider than that source lane-count strip, so two-line and ladder marks can
stop in the middle of the fan. Extending paint to the entire fan is not a
valid correction: the coarse wedge/fan may itself be too broad or too narrow.

Compared the actual road and walking triangles with the same public county
2024 orthophoto references documented in
[the style audit](atlanta-crosswalk-marking-audit.md). The 80 m × 80 m exports
at 800 pixels were used only to estimate visible corridor endpoints at
0.1 m/pixel. Manual reading and older imagery are not survey measurements.
No copied raster/road/curb geometry or private information included. Existing
OSM direction and source crossing node retained.

A line through each source crossing perpendicular to the local source road
was intersected with the actual same-level fan triangles at the center and
the two outer ladder rows (±1.26 m); the common contiguous supported span
is a conservative modeled fan width, not physical curb-to-curb truth. Adjacent
walking triangles were also sampled. Measured before values:

| Public crossing / OSM node | Existing paint | Common fan | Approx. visible photo width | Before gap to common fan sides | Decision |
|---|---:|---:|---:|---:|---|
| Peachtree SW 3958109775 | 6.18 m | 22.93 m | 12.39 m | 4.50 + 12.25 m | reviewed corridor only |
| Peachtree NE 12881952259 | 6.07 m | 20.92 m | 12.86 m | 10.20 + 4.64 m | reviewed corridor only |
| Boulevard N 7693935590 | 6.08 m | 6.78 m | 10.51 m | 0.34 + 0.36 m | insufficient fan, abstain |
| Boulevard S 7693935593 | 6.07 m | 7.96 m | 9.92 m | 0.95 + 0.93 m | insufficient fan, abstain |
| Boulevard E 7693935595 | 6.07 m | 13.86 m | 10.70 m | 3.77 + 4.02 m | reviewed corridor only |
| Boulevard W 7693935591 | 6.07 m | 10.65 m | ~7.20 m | 2.20 + 2.37 m | partly shadowed; endpoints uncertain, abstain |
| Ponce W 6016270728 | 14.96 m | 19.78 m | ~12.64 m | 2.36 + 2.46 m | road works/shadow; do not shrink from uncertain reference |

The Northwest Peachtree ladder is partly shadowed and adjacent to an
ambiguous diagonal/intersection marking arrangement; its existing style
remains intact but no width override. The generic other approaches are
unchanged. Some generated fans are oversized by many meters; others do not
have room for the source-marked corridor. The road/curb/building models need
their own source-backed corrections; this task does not alter them.

## Bounded reviewed span

Three exact public reference pairs cover visible photo endpoints, recorded in
`atlanta-crosswalk-reach.js` with source crossing ID, way ID and junction ID.
The projected photo direction agrees with the original receiving-road normal
within ~6.6 degrees and midpoint along-road offset within ~0.43 m. The
helper rejects moved nodes, wrong way/junction, elevated/nonzero-layer roads,
orientation mismatch (>8°), midpoint offset (>0.8 m), narrower uncertainties,
large width changes (>16 m or 2.25x), and changes of direction between sampled
rows. For the three accepted cases, inset the manually estimated lateral
endpoints by **0.35 m on both sides** before applying ordinary paint edge
margin; this intentionally underestimates photo span rather than claiming
surveyed curb accuracy. Use the source road normal, not an invented
diagonal. Existing source marking style is preserved exactly.

Before issuing any widened paint, the whole corridor and all emitted paint
triangles must be fully area-supported by the exact original same-level fan
triangles. Intersection of each paint triangle with each fan triangle is
triangulated and placed on its actual plane, preserving grade seams.
An insufficient or missing interior patch rejects the entire expansion and
retains legacy width. No change to source roads, curbs, sidewalks, lane
geometry, junction radius, physical colliders, terrain, or perception inputs.

| Accepted corridor | Approx. photo width | Actual emitted paint span | Remaining gap to coarse common fan |
|---|---:|---:|---:|
| Peachtree SW | 12.39 m | 11.33 m | 3.27 + 8.33 m |
| Peachtree NE | 12.86 m | 11.73 m | 6.66 + 2.53 m |
| Boulevard E | 10.70 m | 9.64 m | 1.52 + 2.70 m |

These gaps are intentional where the oversized fan does not agree with the
visible corridor. They are not claimed cured or curb-to-curb. North/south
Boulevard too-narrow fans remain unchanged, as do all unknown widths.

## Verification

Base `e4e9a20`, same exact archived OSM extract and three districts. All three
actual complete receiving-road vertex/index SHA256 hashes byte-identical
before/after. Exact paint vertex hashes for the nine unrelated nearby
crossing nodes unchanged. Only three intended crossing hashes changed.
Exact projected overlap intersection test finds zero positive-area overlap
between expanded paint and any other nearby crossing/stop-line paint.
All 1,110 paint triangles (including the unchanged reviewed-nearby
crossings) tested at 66 dense barycentric positions each, **73,260 points**,
zero unsupported points, max surface offset 0.0317 m (new clipped pieces
~0.026 m, old unchanged geometry can deviate slightly due to existing
interpolation). Three new focused tests cover oversized fan bounds, rejection
of a hidden interior missing strip despite supported corners, insufficient
support, wrong road, moved source, grade separation and wrong orientation.
16/16 JS focused tests pass including existing actual Rapier road junction
traversals. No generated atlas or field survey changed.

## Matched visual verification

Five actual matched Chromium/Metal pairs, same 1280×800 framing and source
data, exact base `e4e9a20` and candidate `da3a462`:
`reach-{before,after}-peachtree-auburn-overhead.png`,
`reach-{before,after}-peachtree-ne-street.png`,
`reach-{before,after}-peachtree-sw-street.png`,
`reach-{before,after}-boulevard-edgewood-overhead.png`, and
`reach-{before,after}-boulevard-east-street.png`; log `reach-visual.log`.
All loaded source counts and rendered road piece counts identical, no
console/page errors. Browser and both temporary servers exited.

Overhead views show exactly two lengthened paired ladders at Peachtree and
one lengthened single ladder at Boulevard, in original source directions.
Street views confirm continuity of parallel rungs and transverse borders;
no visible overlaps, incorrect angles, clipping or off-road paint. All
other nearby markings visibly unchanged, independently verified exact
vertex hashes. The broad synthetic intersection wedges and irregular
curb/grass seams remain visible on both versions, so the expanded crosses
still stop short of some modeled fan edges; they deliberately match only
the bounded source-photo corridor. This is a verified **partial reach
improvement**, not a cure for the underlying fan or a claim of accurate
curb-to-curb geometry. No deployment.
