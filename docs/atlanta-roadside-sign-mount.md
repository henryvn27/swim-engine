# Ordinary sign mounting height

Visual-only correction: the original sign planner selects sites using
actual road exclusion, source tags, existing building clearance and a
terrain/land estimate. At ordinary sidewalks modeled above that
estimate, sign bases and their fixed-height panels were sometimes buried
by >1m. Signal heads are road-relative and are intentionally unchanged.
Signs are not surveyed exact installation positions; source tags establish
their ordinary meaning and direction only.

The existing planner runs unmodified, including all its location,
spacing, deduplication and reserved-pole decisions. After planning,
adjust only y for an ordinary stop/yield/speed/street sign if a genuine
rendered and physical same-level sidewalk/walkway (ordinary, brick or
concrete) completely supports its .14m guarded base disk. The actual pole
radius is .043m. Require all twelve footprint triangles to be fully
covered without double coverage and their clipped heights to remain near
the local sidewalk plane; check center and twelve ring points against
physical ground, higher land and same-level road. Reject curb-only,
bridge-only, verge/parking, discontinuous, contradictory, steep,
unsupported, or elevated surfaces. Use the lowest supported footprint
height so the pole cannot float on a mild slope. No source control,
world geometry, collider, signal, traffic, text, direction, sign count,
identity or x/z placement changes. No legal mounting-height claim.

The shared driving renderer supplies the exact rendered land mesh;
the neighborhood renderer finishes its existing sign plan after its
actual land mesh is assembled, using the same adaptation. No extra
height geometry is created. Cones remain unchanged.

## Exact local atlas CPU audit

Five representative districts, existing renderer-style sign planning
within 180m: 66 ordinary sign sites and 46 unchanged signal heads.
33 ordinary signs corrected (7 stop, 6 speed, 20 street), 3 ambiguous
physical/grade support candidates held; 30 already close or without
eligible pavement unchanged. 429 point checks plus complete clipped
footprint-area coverage checks on 33 accepted sites, no unsupported
base, physical/visual pavement match. Existing sign source/XY/yaw/all
non-y properties and cone arrays hash identically. Actual road, land and
physical sidewalk buffers hash identically before/after in each district.

- Park Place NE/Houston: archived connected stop node 9579027105,
  direction=forward, way 9277541 one-way tertiary Park Place NE.
  Existing modeled stop face lower edge was ~0.985m above actual
  sidewalk. New base raised 1.031m, only 3.62mm below footprint center.
  Public Fulton County 2023/24 orthophoto reference confirms the approach
  context (not exact pole dimensions or surveyed location).
- 13th Street NW: independently verified connected forward stop node
  13129911625, way 9248097 residential 2 lanes asphalt. Existing lower
  edge ~0.664m above actual sidewalk. New base raised 1.352m, 3.62mm
  below center. This is source-tagged and actual geometry evidence,
  not a photographic sign survey.
- Six new and four existing sign tests passed, including a tiny
  unsupported interior hole between samples, duplicate surface,
  higher land, conflicting physical surface, steep/bridge/curb-only
  cases and identity preservation.
- The bounded CPU helper observations were 3–14.6ms in these five
  diagnostic patches, not full scene performance claims. Actual browser
  visual proof is pending separately.
