# Atlanta shared curb and pedestrian pavement

The preview previously lowered the terrain grid globally (0.85 m in driving)
while building ordinary roads and OSM footways separately above that surface.
Road foundations concealed the open side with a vertical wall; footways
often failed to meet the wall or overlapped road triangles, making exaggerated
ridges. Junction clipping based only on the triangle centroid could leave
partial gray footway triangles across the asphalt.

The shared district now generates ordinary roadside geometry from the exact
road and at-grade junction boundaries, associating nearby parallel mapped
footways with those edges. A modeled 0.12 m beveled curb, sidewalk surface,
and graded edge apron use shared endpoints; crossings use the mapped crossing
line to taper curb height to zero. The outer apron reaches the actual
triangle-interpolated terrain grid, not an independently sampled DEM height.
Polygon difference clips the pavement precisely against road triangles and
higher-priority reference-modeled frontage (e.g. the Varsity), and clips
remaining footways and aprons against prior surfaces. The same mesh is used
for vehicle wheel contact and display. Bridge/tunnel/freeway surfaces retain
their separately modeled geometry; service-road and elevated embankment
foundations are deliberately left for their own treatment.

Mapped source coordinates are real OSM. Sidewalk widths, curb details,
materials, and ramps are estimates pending survey data. The pavement does
not infer unmapped walkways. The actual North/Spring crossing fixture consists
of relevant public OSM way IDs from the Dec 23, 2026 extract (ODbL 1.0).
The implementation uses no data from these resources in Autopilot inference.

Tests independently sample real North/Spring road/pavement interiors and a
synthetic crossing; verify curb edge, grade, and terrain endpoints; protect
explicit frontage; and exercise an actual Rapier car from the east mapped
crosswalk into the sidewalk with no terrain collider underneath.

### Ponce City Market mapped crossing grade

The North Avenue public crossing (OSM footway 1387080007) crosses two
existing mapped service-road ribbons (334574750 and 334574752). In the
integrated parking approach view, clipping the sidewalk to these actual
road triangles revealed a discontinuity: the pedestrian ribbon could sit
roughly 0.55–0.66 m below the adjoining asphalt, because service roads
were intentionally excluded from ordinary sidewalk edge generation and
the crossing used only that same ordinary edge index for grade.

The original service edges are now eligible solely for this marked
ground-level crossing's grade. The crossing is sampled at 0.5 m intervals
and across its existing width; asphalt remains authoritative. The
adjacent exposed pedestrian surface is joined to ground with clipped
graded turf, excluding the existing reference-traced paved approach
envelopes. No new routes, access, road widths, building sites, or legal
controls are introduced. The crossing is still a modeled approximation
of the current public OSM and 2024 Fulton aerial references.

The real PCM regression fixture gives 20 road/footway edge samples with
a maximum 3.81 mm discontinuity, 43 graded side transitions, unchanged
road vertices, and no extra sidewalk triangles at either road center.
The museum corner separately exhibits a generic sidewalk and depressed
terrain grade mismatch; a reliable source-backed frontage reconstruction
is still required there.

The first browser re-render verified the edge continuity but exposed an
unacceptable grassy ramp mound at each join. Inspection of the existing
`PCM_GRADE_UPPER` USGS GA_Statewide_B2_2018 class-2 2 m crop (reduced by
`scripts/atlanta/export-pcm-grade.py`) explains the defect: two overlapping
coverage rectangles had only a 2 m overlap at the crossing. Their edge
fade forced otherwise contiguous observed grades to fall back toward the
0.85 m-depressed coarse terrain. The public overhead shows the two
existing driveways and intervening planted divider at the same approach
level, not separated raised road platforms.

A 30.6 × 20 m bounded surface correction now uses the already stored
same-level 2018 observations, interpolates only within 3 m of a valid
return and fades at the boundary. Ground is modeled 6 cm below source
returns to leave room for the existing paving, with a 12 cm minimum
node clearance below road triangles within the well-supported core
(fading to the original 20 cm). This changes only the shared rendered and
physical terrain surface, not the road profile or lower service area.
The second browser proof still revealed hairline gaps from subtracting
terrain underneath the paths. Instead, the original mapped footways in
the same bounded approach now receive fine sampling along and across
their existing ribbons, rising only as needed above the actual measured
ground and tapering precisely to the crossing's road plane. This retains
the underlying continuous terrain mesh with no subtracted holes.

Two distinct terrain lattices (10 m and 12 m coarse, 2 m refined) sampled
8,541 points each within the approach; every point had road, pavement, or
terrain support. Each compared 4,264 road/land heights without penetration;
the smallest separations were 31.7 mm and 9.9 mm. Three independent
stored class-2 grade checks stayed within 6.4 cm. The full district at
0.125 m spacing yielded 19,897 road samples with no terrain penetration
and no buried walkway samples. This remains an exterior approximation
from older elevation observations, not a new surveyed curb study.

### Exposed PCM public driveway verge transitions

The existing public driveway ribbons `334574750` and `334574752` are deliberately excluded from automatic sidewalk construction. Their visually exposed foundation skirts at the planted public approach remained even after the crossing grade fix. The original stored USGS GA_Statewide_B2_2018 class-2 crop and [2024 Fulton public overhead](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743775,3739865,744145,3740205&bboxSR=26916&imageSR=26916&size=1110,1020&layers=show:3&format=jpg&f=image) support the same-level planted divider and existing drive approaches, but do not survey their fine curb geometry. A full current physical district audit sampled the actual longitudinal edges at roughly 25 cm intervals and 10 cm outward. Among 102 exposed edge samples, 31 had a vertical step over 25 cm. Ninety-seven had supported source grades, with a maximum modeled road-to-observation difference of 24.0 cm; 26 of those had steps over 25 cm.

The bounded estimated grass transition uses exact existing outer road-edge vertices and the exact sampled ground toe, nominal 0.35–1.05 m width proportional to local rise. It is admitted only within the existing same-level PCM approach observations at a support weight over 0.34, only for a modest difference between road and stored grade, and only when the actual terrain toe supports a gentle continuous slope. Existing road, mapped footway, path seam and lot surfaces clip the resulting triangles, retaining their priority. The transitions join the existing turf-colored physical/render seam batch rather than hiding the vertical wall with a flat visual decal. No road elevations, markings, route graph, access, private service layer, bridge or parking surfaces change.

Actual full-district geometry produced 57 clipped verge segments. All 26 supported formerly high steps are now below 10 cm at 10 cm outward; maximum remaining supported sample is 8.35 cm and zero remain above 25 cm. Five low-confidence edge samples remain above 25 cm and are deliberately not filled: their source blend toward coarse ground is not adequate to assert an exact curb treatment. Tests on both 10 m and 12 m coarse terrain lattices verify the measured support gate, exact toe height, slope bound, untouched road vertices and no protruding seam over the road or existing walkway. Existing mapped crossing contact checks pass. Actual visual review and driving contact re-verification are still required before integration.

The first actual same-angle browser review showed that this bounded crossing-only pilot removed the foreground dark skirt, but left an abrupt long exposed edge farther up the same public drive. The actual source audit separated the narrow crossing correction's *blend* confidence from the underlying observation confidence. The five formerly excluded points and the farther original approach are directly supported by valid upper class-2 observations (no lower service/deck interpolation). Both mapped public driveways end at the existing forecourt road network around z=-2557. The second candidate allows the same grade transition along these original public driveways only, within x=1977.4–2008 and z=-2557.5–-2505.3; road/pedestrian/lot clipping and all grade gates remain. For locally observed rises up to 0.58 m the modeled verge width is still capped at 1.25 m, and the actual toe slope must fit the same 0.62 rise/run bound. No terrain or road height changes.

Full-district repeat over the extended public approach sampled 205 originally exposed edge witnesses, 134 with steps above 25 cm (maximum 52.1 cm). Every witness has adequate existing direct same-level observations using the revised support gate. The extended candidate physically fills 199 of the previously exposed locations and all 134 previously high steps are now below 10 cm at 10 cm outward; maximum is 8.35 cm, six unfilled locations all below that value, zero above 25 cm. 205 clipped verge segments render through the shared physical turf seam. Both terrain lattices and the original crossing tests pass. The exact prior visual angle and low-angle/overview must be repeated before this second candidate is approved.

Final matched browser review of the extended candidate: the foreground raised-edge skirt and the farther long black slab edge in the same PCM crossing view are now replaced by gently graded green approach verges. The low eye-height and overhead views retain the planted divider and original crossing geometry/paint without a new mound or grass covering the drive surfaces. Small dark triangles around existing adjacent generic junction/path terminations and the larger terrain beyond this bounded approach remain; this is not a citywide curb correction. An actual local driving run traveled 36.13 m on the existing public approach with all 24/24 sampled four-wheel contacts, zero impacts, and no page/console errors. The local proof-only visibility switch was removed; the committed physical/render seam is unchanged from the tested geometry.

### Coherent public entrance and turf reconstruction (follow-up)

The extended verge-only screenshot remained visibly patchwork: the independent turf strips used 6 m texture UVs while the land used 5 m UVs, had separate normals, and terminated against broad artificial grass rectangles at the south entrance. Inspection of the same already aligned 2024 Fulton overhead shows a paved public mouth south of the mapped crossing and narrower planted divider north of it; the large grass rectangles below the crossing are not a defensible representation. This bounded source-traced apron covers only the observed missing hardscape, clipped exactly against the existing road and mapped footway triangles. The existing road mesh remains authoritative and clipped intersection vertices snap to its exact surface, rather than stacking another driving layer over it. The apron has no new road graph links, access or permission changes.

The ground model now extends the already recorded same-level class-2 ground treatment through the supported public grass area, avoiding the generic 32 cm depression; mapped and reference-modeled lot surfaces and the original crossing correction retain priority. The underlying physical turf transitions remain source-constrained. For rendering, their exact mesh is joined to the ground surface after clipping its obscured portion, retaining common indexed vertices, world-aligned 5 m UV, continuous vertex color and smooth normals, not separately shaded overlay strips. Physical top support is unchanged by this render-only join.

Focused actual fixture tests: 1,382 clipped apron triangles, 3,560 sampled apron points, no footway overlap, terrain burial or road penetration (two numerical shared boundary probes within 2 mm). Fifty-one adjacent apron/road samples show a maximum 0.913 mm difference after snapping exact clipped edge vertices. The 89,600 combined physical-ground vs integrated visual-ground sample locations show no missing support and maximum 0.46 mm top-height deviation. Existing crossing support tests pass, and all 25 focused pavement, PCM, clipper and foundation tests pass. This is not a fix to the independently identified existing connected-road junction lip: that remains separate road topology work. Matched visual review and another actual driving-contact run are required before integration.

### Measured PCM upper parking transition

The connected driveway and transverse road already share a consistent grade at OSM node 3416374755. A separate discontinuity immediately beyond the road end came from applying the generic 20 cm parking ground recess to the directly measured upper paved lot (`w334574756`). This created an approximately 10 cm depression before the lot rose again. The named lot now uses the supported upper class-2 observations without that redundant recess, retaining the existing road anchor, transition and all road topology. The correction is weighted by observation support, excluding the lower grade and unrelated lots. The existing parking triangles remain the physical and visual source.

Matched actual-atlas fixed-step driving simulations, using identical controls across 66.7–67.0 m of the existing driveway, changed from 340/354 to 354/354 frames with four wheel contacts and retained zero impacts. The smaller checked-in source fixture reproduces the corrected 66.97 m run and verifies the lot surface lies within 5 cm of the upper observation through the former depression. This is a simulation regression, not a real road safety or speed assessment.
