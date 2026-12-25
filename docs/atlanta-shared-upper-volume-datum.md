# Shared datum for source-synthesized upper building volumes

Baseline c8ef509; isolated correction 35d284d.

When mapped ground-contact building parts do not cover a whole source
outline, the existing resolver retains the original parent and removes
duplicate lower parts. It represents a taller contained child as an upper
slice beginning at the parent's mapped height or level-derived height.
The previous renderer independently sampled median terrain under the two
different footprints. Thus a synthetic child with exactly the parent’s
roof height as its base could float above or bury into that roof.

The narrow correction shares the retained parent footprint only as a datum
sample in the source-synthesized upper slice. It never replaces the child's
footprint, tag, height, geometry count, roof/material profile or volume
selection. Parent must have an explicit public nonresidential use, existing
flat roof, supported source height or level-derived height matching the
resolver's synthetic min. Explicit raised volumes, ambiguous heights,
pitched shapes, source roof-only parts, special authored exteriors and
landmark registry entries remain outside this rule. This corrects an
internal simulation inconsistency, not a surveyed building height.

CPU proof: exact same loaded five districts (Midtown, Downtown, Tech,
Edgewood, Decatur) contained 36 qualifying occurrences, 30 unique upper
parts. Actual extrusion coordinates showed prior upper-base minus
lower-roof plane deltas from −3.13038m to +1.26096m. Corrected maximal
absolute delta 0.000000477m, including all eight original >5cm witnesses.
All XY bounding coordinates identical and extrusion height difference
below 0.00002m float tolerance. Resolved entries are deep-identical after
removing solely the new anchor metadata; all tags, footprint data, selection,
outline/duplicate counts unchanged. The actual ground-contact collision
wall arrays are byte-identical, totaling 156,504 vertices and 234,756
indices across the five loaded regions; the already-synthetic raised
children are excluded from this ground wall mesh. Seven existing volume
tests plus two focused tests pass and cover geometry contact, wall
equivalence and excluded source cases.

Actual Chromium neighborhood renderer: immutable baseline/candidate, same
1280×800 materials appearance and cameras. Four valid exterior pairs show
the specific defect corrected: low commercial upper floor previously
floated entirely above the lower roof (street north), and a visible shadow
gap was closed (elevated oblique); tall commercial facade previously showed
an artificial horizontal gap across the mapped body (street up-angle and
elevated south), now contiguous. Existing window duplication on tall
facades is unrelated and remains outside scope. No new visible seam or
unrelated road/ground changes in valid views. Two obstructed views (low
south and high elevated) excluded. Both browser contexts reported zero JS
page errors. 609 and 501 buildings respectively were rendered identically
in count. No GPU speed claim or broad citywide visual quality claim.

Local private proof: `stack-datum-cpu-all.log`,
`stack-datum-visual.log`, full
`stack-datum-images/{before,after}-materials-{low-retail-north,low-retail-oblique,high-commercial-street,high-commercial-south}.png`.
No source imagery added to product.
