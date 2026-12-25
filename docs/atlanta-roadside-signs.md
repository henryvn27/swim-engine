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
