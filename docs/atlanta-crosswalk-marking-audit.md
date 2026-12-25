# Public crosswalk style audit

## Root defect

The world importer retained `crossing` and `crossing:signals` but discarded
`crossing:markings`. The world renderer nevertheless expected that field.
The paired-ladder and zebra paths both drew only a row of bars, without the
two transverse borders that distinguish a ladder. Existing unspecified
crosswalks use a prior illustrative two-line model; that is not a surveyed
paint claim.

Checked three public commercial intersections against the exact archived
Geofabrik Georgia OSM extract dated 2026-12-23 (source SHA256
`797d62396c6ea6f3122882505f78ba45e081208542aecbd4f995ff2af0628585`), and
visually inspected these [Fulton County GIS 2024 orthophotos](https://www.fultoncountyga.gov/maps)
as bounded reference-only images:

- [Peachtree Street / Auburn Avenue](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741844.07,3738154.08,741924.07,3738234.08&bboxSR=26916&imageSR=26916&size=800,800&layers=show:3&format=jpg&f=image):
  source nodes 3958109775, 3958109779 and 12881952259 explicitly say
  `crossing:markings=ladder:paired` in the original PBF, despite missing from
  the tiled record. Visible transverse and repeated paired bars at the public
  approaches. Auburn node 3958109777 says only `yes`; surrounding diagonal and
  decorative paint is not reproduced or inferred.
- [Boulevard / Edgewood Avenue](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743365.60,3737977.12,743445.60,3738057.12&bboxSR=26916&imageSR=26916&size=800,800&layers=show:3&format=jpg&f=image):
  four public approach crossing nodes 7693935590/91/93/95 are source
  signalized with `crossing:markings=yes` (unspecified). Each shows a ladder
  of borders and rungs in the aerial, including a partly shadowed west arm.
  Do not reproduce the diagonal intersection paint, infer diagonal pedestrian
  routing, or move curbs. The unrelated service crossing remains the original
  illustrative style.
- [Ponce de Leon Avenue / Glen Iris Drive](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743728.49,3740117.08,743808.49,3740197.08&bboxSR=26916&imageSR=26916&size=800,800&layers=show:3&format=jpg&f=image):
  source node 6016270728 (western Ponce crossing) is marked and shows a clear
  ladder. The southern Glen Iris crossing 6014100333 is source marked but
  shadowed/under road work in the 2024 image; leave prior unspecified style.

The [OSM marking-tag documentation](https://wiki.openstreetmap.org/wiki/Key%3Acrossing%3Amarkings)
distinguishes zebra, ladder (transverse borders with parallel rungs), and
ladder:paired (paired rungs). [GDOT pedestrian and streetscape guidance](https://www.dot.ga.gov/DriveSmart/Travel/BikePed/PSG.pdf)
calls for high-visibility crosswalks across the actual roadway; [GDOT historic
safe-routes guide](https://www.dot.ga.gov/InvestSmart/Funding/Documents/training/srts_guidebook_chapter_7.pdf)
describes an eight-foot crossing width and paired ladder markings. These are
design references, not exact measurements or current legal certification.
The modeled ladder depth is 2.52 m; transverse borders and rung widths are
bounded original visual estimates within the current receiving road.

### Limits

The orthophotos are reference-only (county personal-use, approximate accuracy),
not checked into the MIT repo or used as textures. The OSM source attribution
and mapping database license are unchanged. Crosswalk type is supported as
above, not current complete citywide road paint. The 2024 photographs at
Boulevard show curb-to-curb spans around 10–11 m; the existing generated road
strip and paint span only ~6.1 m due to the lane-width model. The Ponce
crossing covers roughly 15 m in both the model and the aerial. Do not stretch
paint beyond the real generated road to mask that underlying width limitation.
The distinct road-width problem needs source-verified road/curb geometry.

## Correction and verification

The shared marking style helper produces original transverse borders with
parallel or paired rungs for explicit tags and the eight exact recovered
public IDs above. Coordinate match within 1 m prevents reuse if a reference
node moves. Explicit current source tags (including `no`) always supersede
the exact reference; generic unknown style remains the existing modeled pair.
The extractor retains `crossing:markings` for future coordinated extraction.
No existing full atlas tile, manifest, source database or terrain is modified.

The receiving road cross-sections and junction triangle heights constrain
every band. Fallback signal paint cuts reserve the larger ladder extent
without changing road physics. Both junction and ordinary strip painters
use one style routine. At each public intersection the complete road vertex
and index buffers independently hash byte-identically before/after (base
`b5c4d5b`).

| Actual sampled site | Original → new paint area (m²) | Corrected / unchanged nodes |
|---|---|---:|
| Peachtree / Auburn | 3.158 → 5.43–5.44 per paired ladder | 3 / 2 |
| Boulevard / Edgewood | 3.158 → 5.36 per ladder | 4 / 1 |
| Ponce / Glen Iris | 7.731 → 13.88 western crossing | 1 / 1 |

Actual generated geometry sampled all 876 paint triangles' vertices,
three edge midpoints and centroid (6,132 samples): zero unsupported road
points; largest observed paint elevation offset 0.0316 m including existing
surface interpolation. All 12 source motor-road crossing nodes remain
represented. Tests: 13 JS focused tests (including actual North Ave/Spring
Rapier traversals and right turn) and four Python exporter fixture tests
passed. Explicit `no`, unknown, exact paired marking, photo ID coordinate
mismatch, rung/border distinction, and original grade support are covered.
No real-world driving controller or privileged sensor information is involved.

## Matched browser proof

Actual Chromium/Metal neighborhood renderer, same 1280×800 camera poses and
identical loaded road/path/control counts and physical piece counts in base
`b5c4d5b` and candidate `a311bb4`. All six matched before/after pairs inspected
(three overhead and three street approaches). Separate local Vite caches;
no console/page errors. Files `before-*` and `after-*` with the site name and
`-overhead.png` or `-street.png`, plus `crosswalk-visual.log`.

Peachtree/Auburn visibly displays three paired ladder crossings plus
unchanged unspecified approach; Boulevard/Edgewood displays four correctly
oriented single ladders; Ponce/Glen Iris displays the one reviewed long
ladder with the shadowed/unspecified side unchanged. The parallel rungs run
with vehicle travel and the transverse borders span the modeled receiving
road. No clipping or off-road paint visible; the CPU support/physical hash
test independently confirms this. Existing modeled road-width mismatch and
unrelated coarse curb/terrain triangles remain visible, including downtown
and Boulevard intersection corners. The new narrower-than-reality paint is
intentionally not stretched across those gaps. No diagonal marking, invented
paint style, building or geometry change included.

Browser and both temporary Vite servers closed normally. This verifies the
bounded style correction, not the completeness or surveyed accuracy of the
three intersections.
