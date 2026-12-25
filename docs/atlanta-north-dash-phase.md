# Reviewed North Avenue dashed-paint continuity

The renderer's *illustrative* 3m painted / 9m gap cycle restarted at each OSM source way. It is not surveyed real-world paint. This correction addresses one verified ordinary-road split only, independent of driving behavior or map topology.

Actual archived OSM source ways 630048363 (249.4208004128m, source starts at branch / lane-layout change 2517027852) → 431571134 (54.6717762672m, ends at lane-layout change 12060723053), shared endpoint 4307874006 at [1739.15,-2501.85]. Explicit same 5 lanes, 2 forward + 1 shared + 2 backward, same at-grade secondary road name. No control or junction within 12m of split. Exact original road-piece endpoints meet within .005505m, station gap zero. Source geometry, IDs and tags from Georgia 2026-12-23 PBF / atlas atlanta-osm-2026-12-23-v2, ODbL attribution OpenStreetMap contributors. No new public imagery fetched.

Transfer the upstream rhythm into the downstream way only, phase 9.4208004128m. Both complete source signatures (osmWay, nodes, points, tags, clipping/category) must match; a newly branched or controlled node fails closed. Actual downstream modeled piece must remain exact audited lane layout/width and grade0, unchanged branch/structure status and station range. Signal cut intervals, solid markings and all other roads remain untouched. Both full ways coexist in replicated tile (3,-5); the downstream is entirely contained in that tile. Actual tile-store tests at split/end with 1m radius and 350/720m radii return identical phase. Renderer uses complete loaded data roads rather than viewport-filtered visible pieces. No per-frame / viewport-dependent anchor.

Actual CPU evidence on shared physical geometry:
- Original actual near seam white intervals [−9.4225,−6.4196], [0,3.0003], gap6.4196m.
- Product candidate actual white intervals [−9.4225,−6.4196], [2.5789,5.5798], gap8.9985m close to the designed 9m, physical projected tolerance.
- Full downstream 24 actual paint triangles ×66 =1,584 support probes, 0 unsupported, no self/unrelated paint overlap, max height bias from +.025m 0.0000129m. Near seam upstream/downstream 336 support probes, 0 unsupported.
- Original vs candidate 1,338 unrelated marks exact SHA256 5592e077df8d3461b748a405b6fbd247a13d782dbcc556e7f53ffc8a84def0d7. Actual shared road mesh SHA 209fa132711cc522174906fb443649eeab5307933f4a4811beeff0a7ef5f35d9, controls SHA4713917a4c0d8c34f3868f75ac7b29f5368dfdb5e077aa0a312e8b815b3e4189, source roads SHA8ca972f2af649505144ad8591153ded5199bec003831b80e239a0a085610faab unchanged from read-only candidate audit.
- 15/15 focused tests include exact source changes fallback, source chain order, actual designed gap, intact solid marks, signal exclusions, piece guard and visible station subset consistency.

Hold other potential chains: Peachtree Center's second seam near an intersection and .029m mismatch; Ted Turner multiple short segments have .027–.097m seams and controls. No generic phase correction, no changes to those candidates, no lane count/width, legal markings meaning, sensors, controller, physical or intersection gap changes. Actual matched visual proof pending.

Local QA evidence qa-paint-continuity/north-product-proof.log and north-product-seam.log. No deployment.
