# Atlanta district staging: tree indexes

A district stream must keep the currently installed scene and its physics active while the next scene is prepared. Cooperative view work previously yielded after a nominal 7 ms budget, but that budget was checked only *after* a generator step completed. One synchronous spatial-index build could therefore occupy several display intervals.

The profiler labels work completed before existing yield boundaries, preserving the previous build order and geometry. The tree exclusion and building-clearance index builders now use the same deterministic insertion order in batches of 256 input primitives. The synchronous APIs consume the same generators; streamed builds receive query closures only after each entire index is complete. Road/sidewalk margins, building holes, layer exclusions, nearest-segment tie ordering, fitted crown geometry, actor state, and draw quality are unchanged. A single unusually large primitive can still exceed the batch budget, so the count is not a hard time guarantee.

## Matched actual browser measurement, December 25, 2026

Compared the profiling-only source `d9ceb70` to the tree-index candidate `ac9efb3` on the same MacBook and Chromium build, 1440 × 900, device pixel ratio 1, cold browser contexts, baseline graphics, normal manual Georgia Tech / North Avenue pilot, streaming enabled, ambient traffic disabled. Restored OSM-derived world/scenery tiles and local campus-tree inventory were identical; optional canopy was OFF in both. Ordinary held-in accelerator input triggered one district handoff. This was a staging performance test, not an autonomous highway driving or route-following test.

| Measured quantity | Profiling baseline | Incremental indexes |
| --- | ---: | ---: |
| Longest initial tree-index / site-preparation step | 44.2 ms | 2.8 ms |
| Longest atomic scenery step | 44.2 ms | 21.6 ms |
| Scenery steps > 7 ms | 3 | 1 |
| Scenery CPU step time (excluding waits) | 256.1 ms | 235.5 ms |
| Whole view/collider preparation | 1938.8 ms | 1965.1 ms |
| Staging display interval p99 | 33.3 ms | 16.8 ms |
| Staging longest display interval | 50.1 ms | 66.6 ms |
| Whole-run display interval p95 / p99 | 16.7 / 16.8 ms | 16.7 / 16.8 ms |
| Whole-run display intervals > 50 ms | 2 | 2 |
| Post-handoff p95 | 16.7 ms | 16.8 ms |

The longest index operation is 93.7% shorter; the full scenery pass's longest step is about 51% shorter. The separate candidate index phases measured 0.9 ms site preparation, 1.7 ms road/building exclusion, 2.8 ms pavement exclusion, 0.6 ms parking exclusion, and 0.9 ms building clearance at worst. All had zero > 7 ms steps. The new longest scenery phase is landcover/forest work, 21.6 ms. Road crossing/bridge/frontage (28.2 ms) and building geometry (26.6 ms) remain independent bottlenecks. Whole-load duration and steady-state FPS did not improve in this matched sample; the result is a measured reduction of one atomic CPU stall, not a claim of faster overall rendering.

Both runs recorded one successful static handoff, no handoff failures, four wheel contacts at handoff/final sample, unchanged player physical handle, and no browser exceptions or failed HTTP responses. The final unsteered held-accelerator position was on the same roadside embankment in both tests; this is not a passing road-following or collision-safety test. Final screenshots and per-phase timing traces were retained for inspection.

Building and scenery output reports were identical, including 563 buildings, 51 landmarks, 2,248 trees, 1,927 inventory trees, 364 trimmed crowns and minimum crown clearance 0.45 m. District centers differed about 1 cm between the freshly matched runs; road piece counts may therefore differ at the clipping boundary. The candidate reproduced the exact district center and all reported road/building/scenery output values of the preceding same-data profiling run. Separate focused tests used identical inputs, comparing full scenery geometry/index arrays, instanced transforms and colors, and ordered fitted-tree bounds between synchronous and incremental staging. They also compare nearest segment/crown fit and exclusion queries across holes, parking levels and grade-separated roads.

This measured fix was reconciled onto the later city source without changing its measured PCM fan grade/road-level parking policy or the newer 487/489 Edgewood frontage datums. The timings above refer to the specified measured source pair, not a new benchmark of that integration.

## Mapped-tree travel fitting: current CPU staging audit

A follow-up CPU-only audit on source `4738adb` used the same previously
observed Tech/North Avenue handoff center, a freshly built actual local
physical district, and staged Three.js geometry with ordinary neutral
materials. Optional local canopy and campus inventories were off throughout
this comparison. This measures Node CPU iterator work on the MacBook, not
browser render FPS, GPU work, traffic, or an actual driven handoff.

The current original scenery measured a 32.22ms mapped-tree step and four
steps above 7ms. Additional diagnostic-only label boundaries separated the
new landcover clipping work: current measured site clip max 27.86ms (one
step above 7ms), road clip max 6.98ms (none). The mapped-tree loop still
yielded only every 100 input candidates, despite the newer geometric
travel-clearance work per tree. Its reproducible long batches were the
bounded change selected; the site clip, buildings and road preparation
remain separate bottlenecks.

Twelve counterbalanced scenery builds reused exactly the same prepared
district, with three runs each. The diagnostic-only boundary around mapped
tree preparation and final partial batch was identical across variants.

| Input candidates per batch | Median maximum mapped step | Steps >7ms (each run) | Median mapped CPU | Stage boundaries |
| ---: | ---: | --- | ---: | ---: |
| 100 | 9.80ms | 4 / 4 / 3 | 39.68ms | 5 |
| 32 | 7.40ms | 0 / 1 / 5 | 36.51ms | 14 |
| 16 | 3.57ms | 0 / 0 / 0 | 37.21ms | 28 |
| 8 | 2.92ms | 0 / 0 / 0 | 35.39ms | 55 |

All twelve had the same ordered scenery geometry, instanced data, fitting
statistics and counts (35 scenery meshes, 2,228,526 vertices). A cold
separate-process run with batch eight also reduced the longest mapped step
to 15.04ms, versus 22.65–24.34ms in two batch-16 cold runs and 32.22–33.69ms
in default-100 cold runs. The scheduler uses elapsed time rather than
yield count, so the extra iterator boundaries do not independently force
render-frame pauses.

The committed change is only the mapped-tree batch size, eight instead of
100, with no diagnostic-only label boundaries. A further exact-source CPU
run showed longest mapped step 18.33ms and two >7ms steps versus the
original 32.22ms and four; total cold mapped CPU time varied (91.0ms versus
56.2ms originally). This is not a guaranteed per-step time bound or a
throughput claim; warm repeated measurements support smaller atomic work,
and cold results still retain some long work. The complete staged road,
building and scenery mesh output and shared physical geometry digest
were byte-identical between original and final source (573 meshes,
3,895,877 vertices; SHA-256 view
`2dec960b064a0bec83a2f8ed60da394a9071192026b113483dd89238a2a07374`;
physical sampled mesh digest
`9c52b2073788ecd868eb9a83edafaabb9ec6e4f7072026a848f16a18d08d591c`).
The focused synthetic staging fixture asserts enough mapped-tree boundaries
and retains its exact geometry buffers, transforms, colors and ordered
fitted bounds comparison. Other tree-clearance and view-work tests pass.
No crown or road geometry quality, material, collision, control or model
data changes were made. Browser/whole-scene performance remains unmeasured.
