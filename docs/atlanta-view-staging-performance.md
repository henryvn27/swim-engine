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
