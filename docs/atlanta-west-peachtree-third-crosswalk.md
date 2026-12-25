# West Peachtree / Third Street south crossing

Scope: one visible marking on the northbound one-way West Peachtree
approach south of the existing signalized intersection. OSM node
5996555215, source way 311764308, shared junction node 69228746.
The other three crossing arms, the existing stop line omission and the
lane-direction arrow artwork visible in the source are intentionally
unchanged. This is paint only, not a change to road width, topology,
lane count, legal controls, grade, traffic, or controller inputs.

Official Fulton County Pictometry 2023 and 2024 orthophotos both show
an eight-pair ladder with continuous transverse borders. Source exact
60m square EPSG26916 bbox
741914.010480852,3740115.860116292,741974.010480852,3740175.860116292;
600x600 px, Pictometry2023_NAIP MapServer layer 4 and
Pictometry2024_NAIP layer 3. Local-only reference (no image assets in git).
Approximate actual visual paint span x236–365 px, y409–438 px. The
previous generic two-line corridor was shifted around 0.8m north.
The replacement's width is 12m nominal, with the existing band's
inset, 2.268m overall depth, eight approximate paired groups, 1.55m
pitch, and a photo-aligned angle 1.14° from the source road-normal.
The center is shifted 0.8m south along the source approach and 0.15m
east; nominal paint does not claim to match survey endpoints or exact
rung positions. Green projection overlays were checked on both source
years. North crossing is worn/shadowed; east and west crossings have
unresolved model/source width differences and remain unchanged.

Exact archived source road/node/point/tag, no-clipping, signalized
crossing and junction IDs, and fan plan signatures are required.
The replacement is applied only if the existing generic marking is
present, the whole bounded corridor and every paint triangle have
complete same-level fan support, and no other junction paint overlaps.
Otherwise the original existing behavior is preserved.

CPU proof against an unchanged e785a6a baseline, actual local atlas:
- Driving shared district (5m road step) and ordinary preview mesh
  (6m road step) both produce 158 triangles and 10,428 dense test
  probes, 0 unsupported, zero self/unrelated marking overlap,
  maximum 0.000003363m error from the 0.026m paint offset.
- For each mode, source roads, controls, physical road mesh,
  signal exclusions and all unrelated paint hashes are exact.
  The other three arm marking objects independently hash identically.
- 16 focused automated tests pass (4 new guard/geometry cases,
  original crossing style/reach, omission audit).
- Actual browser matched proof is pending separate GPU slot.

## Matched actual browser check

An isolated immutable e785a6a baseline and 3ea7b73 candidate were rendered
with actual Chrome/Metal, 1280×800, identical overhead and northbound
ordinary driver eye-height views. Four screenshots showed the previously
generic south crossing replaced by the source-supported paired ladder.
The other three markings, approaching longitudinal stripes and signal
hardware were unchanged. Pixel differences were confined to the south
crossing (4,778 overhead and 5,366 normal approach pixels); each capture
had 1,959 road ways, 3,128 paths, 2,183 controls, 9,917 road pieces, and no
browser errors. The revised paint sits on the road without visible gaps,
floating or overlap. Existing angular fan/verge/sidewalk shapes, other
crossing inaccuracies and absent south stop bar are visible in both
versions and are expressly outside this correction. No performance or
full curb-to-curb accuracy assertion.
