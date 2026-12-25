# Generic mapped sidewalk grade interface

Source: the existing 2026-12-23 OpenStreetMap street/path extract
(`552177899`, Angier Avenue NE, and its mapped public footways
`1389258264` / `1389756171`; © OpenStreetMap contributors, ODbL).
A bounded inspection of the [2024 Fulton County public
orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer)
confirms ordinary continuous curbside hardscape at the public street.
No imagery is copied or redistributed, and no private access geometry
or surveyed elevations are inferred.

The original sidewalk outer edge inherited the road elevation even
where the emitted coarse terrain was higher. That rendered portions
of the sidewalk beneath the turf. For ordinary mapped sidewalk edges
only, the outer vertex now follows the actual emitted terrain when
needed, with the existing 4 cm walkway clearance. Extra longitudinal
samples are emitted only where the draped midpoint deviates from
linear interpolation. Original road and curb positions and ramps remain
unchanged; explicitly authored sites and elevated/bridge ribbons are
not changed. This reconciles the existing modeled surfaces, not a
survey or claim of real-world accessible gradients.

Actual 200 m Old Fourth Ward district before/after:
- sidewalk sampled 3,674 before, 13 buried >1 cm, 9 buried >5 cm,
  worst 13.01 cm; 3,698 samples after, zero buried >1 cm.
- existing walkway: 8 samples still 1–2.1 cm below terrain;
  separate generic standalone-path triangulation limitation.
- Downtown, Edgewood and Midtown north matched sample checks
  did not regress. The Edgewood authored concrete stays untouched.
- 121 cross-sections along the Angier witness, at 5 cm intervals:
  no missing supports; same maximum curb transition 11.36 cm
  before/after. Physical road triangles unchanged. Exact cross-slope
  remains estimated, not surveyed; no accessibility assertion.

Regression fixture includes the already modeled road triangles and
bounded public mapped footways; it fails on the original source
(13 of 190 witness points buried, max 13.01 cm) and passes after the
correction. The original offending point still has sidewalk, not a
deleted/masked geometry workaround. Actual browser visual confirmation
is still required before integration.
