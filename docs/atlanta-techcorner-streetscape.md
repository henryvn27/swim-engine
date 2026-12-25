# 754 Peachtree / Fourth public streetscape audit

Reference: Fulton County 2024 orthophoto
([Pictometry2024_NAIP MapServer](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer)),
local review only. Its east frontage depicts continuous hardscape with
individual tree openings, not a wide turf strip. OSM Georgia snapshot
2026-12-23 (ODbL): Peachtree Street 959690884, public concrete footways
1049120439 and 1345268672, tree nodes 12445683919, 12445683920, 12445683921.
The individual tree openings are approximate 1.38 m squares with a 3.5 cm
soil recess and tapered edges, not surveyed diameters or exact pit designs.
No aerial/reference imagery is bundled. Do not infer private interiors.

The former generated frontage stopped 3–4 m west of the road, leaving
unmapped turf and a 0.7 m deep artificial verge; it prevented the three exact
tree nodes from being rendered. The authored extension joins the actual
mapped road mesh's west edge along the short public frontage only. It preserves
the existing 2 travel lanes (6.3 m total assumed road width) and all route
graph nodes. The shared pavement mesh is also the physical mesh.

At local z=-2916, previously concrete ended around x=233, then turf and
a thin graded verge sloped from y=6.02 m toward the y=6.68 m road. In
the revised real terrain sample, concrete spans x=233–235.5 at y=6.75–6.76,
the curb at x=236 is y=6.69, and existing road at x=236.5 remains y=6.68.
The three mapped tree roots use the actual new soil floor, not the lower
terrain surface; pavement clipping keeps real soil openings. Other source
paving, road grades, route geometry and nearby streets are unchanged.

Regression: `node --test tests/atlanta-pavement.test.js tests/atlanta-tree-placement.test.js`.
