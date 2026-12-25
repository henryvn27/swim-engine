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
