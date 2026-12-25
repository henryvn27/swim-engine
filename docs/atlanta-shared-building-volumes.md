# Shared Atlanta building footprint selection

Local ODbL source world tiles, source geometry unchanged. The previous scene
resolver replaced parent outlines after a sampled 88% coverage estimate,
whereas district physics retained raw parent walls and rejected all parts.
At ordinary Midtown office OSM way 269998830, the one-level part 1340638806
omits protrusions on the parent outline; a parent wall midpoint at
(371.555,-2312.125) was outside nearby visible footprints and 5.30 m from
the nearest rendered wall. A second sample differed 4.27 m. These are
source geometry mismatches, not a real-world surveyed facade claim.

The shared resolver now checks ground-contact part union over scanline
intervals split by polygon vertex and edge-intersection events. It preserves
substantial residuals and courtyard holes rather than relying on a fraction
of coarse points. A bounded complexity guard conservatively retains
unresolved parents. Parts outside a candidate parent or in its courtyard
are not assigned to that parent. When a parent lacks explicit height, a
known lower ground-contact part anchors an explicitly estimated base
height (no synthetic OSM tag); taller explicitly mapped parts retain their
extension. Incomplete parents with explicit height keep source parent base
rather than fabricate a surveyed residual roof. Roof/canopy, explicitly
raised, underground, steps and open features do not establish ground
coverage or solid vehicle walls.

Both manual/streamed driving renderer and physical district use the
same resolved volume object. Neighborhood preview calls the same
resolver. Existing custom landmark component suppression remains shared.
Actual midpoint above is now part of the visible retained parent and
physical wall; original part height metadata yields 3.3m estimated base.
Physics does not independently reintroduce suppressed outlines.
Collision height remains the existing near-ground driving approximation,
not full 3D building collision; separately authored landmark envelopes
and courtyard foundation vertical closure are separate scopes.

Focused CPU tests: 62/62, including actual Tech/Midtown/Downtown districts
with 142/229/106 selected ground-contact wall loops, exact x/z positions
and indices from resolver to emitted district mesh. Synthetic tests cover
narrow residual, concave outline and courtyard, grade-separated raised and
underground parts, covered parent lower parts, source-height preservation,
and no invented height tag. Existing district/runtime and Rapier ambient
regressions: 9/9, actual Tech 60-second fleet route 92.40m manual progress,
minimum four wheel contacts, zero player impacts/support faults, nine
hidden replacements and nineteen junction passes. No browser/GPU run or
deployment yet.

## Matched public-street visual/contact proof

Exact 9b35970 and 4de5c61 Chromium/Metal screenshots from the same
public Linden Avenue camera, 1440×900, identical location and FOV;
street and raised street viewpoints. The former view rendered a
flat continuous facade with the mapped protrusion missing. The corrected
view shows that actual parent footprint protrusion as one continuous
one-level mass, with a joined roof and no duplicate or floating component
on the subject. Street center pixel's first rendered wall changed from
z=-2306.818651 to z=-2312.1250003 at x=371.555. Independent Rapier ray
against the actual emitted district wall, from (371.555,3.254273381,
-2315.125) along +z, hit exactly 3m at
(371.555,3.254273381,-2312.125). Corrected actual camera center hit
(371.555,3.254273357,-2312.125000317) agrees to under 1 mm; before
render/physics differed 5.306m along the z axis. Zero page or console
errors in both captures. Browser teardown hung after successful captures;
only individually verified owned Chrome processes were terminated,
then absence and private dev server shutdown verified. GPU released.

Local proof files: `/tmp/swim-office-volume-{before,after}-{street,elevated}.png`
and matching logs. The wider render still has other unrelated generic
building/ground details to improve. This fixes selected physical/visual
footprint geometry, not a claim of surveyed exterior appearance or
production deployment.
