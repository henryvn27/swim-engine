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
