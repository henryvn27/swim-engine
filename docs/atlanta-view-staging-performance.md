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

## Site terrain clip application: sliced visual work

A separate CPU-only audit on the actual Tech/North handoff fixture
identified the measured site-clipping bottleneck: 255 eligible draped
landcover polygons, of which 253 returned their identical original input,
and one large park polygon with 4,675 input triangles and 6,897 existing
cuts that took 28.23ms in the original direct measurement. Two polygons
required real clipping. This is not a road/physics geometry defect; the
existing clipping shape and winding are retained.

On base `6c4ef62`, the returned clip callable now drains the exact same
input-triangle generator synchronously for physical and other callers.
Staged landcover uses the generator directly and can yield every 128
input triangles. Candidate ordering, output/index/UV ordering, vertex
deduplication and existing closure triangles stay in their original loop.
No-op meshes still return the original input object unchanged. No
out-of-site shortcut, clipping tolerance, source ground, road mesh or
grading change is included in this patch.

Two independently prepared actual-region CPU benchmarks tested both
orders, baseline first and sliced first, alternating three times each.
The large park input was byte-identical for every baseline and staged
result; its cold and warm sliced measurements all completed in 37 steps.

| Actual park polygon CPU work | Original atomic callable | Sliced iterator |
| --- | ---: | ---: |
| Median longest step, six runs | 36.93ms | 4.45ms |
| Worst measured step, six runs | 54.02ms | 6.24ms |
| Steps above 7ms, six runs | 6 | 0 |
| Median total CPU, six runs | 36.93ms | 30.94ms |

For the full 255-polygon comparison, maximum step was 26.21→4.52ms
and 26.43→4.52ms in the two prepared runs. Total clip CPU was
48.13→49.92ms and 47.81→48.10ms respectively, i.e. small overhead
in the full aggregate rather than a claimed throughput improvement.
Every output SHA, cut statistic and original-object identity judgment
matched (253 no-op inputs). A separately prepared complete staged view
also retained the same full geometry and sampled physical mesh digests
as baseline: 573 meshes and 3,895,877 vertices, the same hashes recorded
above. Its new labelled site-clip phase had 169 steps, 5.52ms worst
and zero >7ms steps; final partial steps occur before the next existing
yield. CPU wall times vary with concurrent machine work, and no browser
or overall FPS improvement is asserted.

The frozen pre-slicing synthetic grid regression checks the exact
vertices/indices/UV SHA including 352 cuts and 80 closure faces,
staged/synchronous equality, no-op input identity, and multiple bounded
yield points. Existing pavement, road-terrain, scenery and view-work
focused tests pass. The remaining road clip, building and forest
staging workloads are independent and unchanged.

## Conservative no-op visual clip rejection

An independent follow-up on `a72cf15` audited all 255 actual draped
landcover meshes in that same prepared district. Exactly 253 lie strictly
outside every active site rectangle and returned the unchanged input
object under the existing sliced clipper. Even though no triangles could
be cut or closed, the old visual iterator still assembled temporary
triangle, vertex and index buffers for these meshes.

The visual iterator now validates complete XYZ triples, finite coordinates,
complete integer/in-range triangle indices and valid active site bounds.
It tests overall mesh XZ bounds for **strict** disjointness from every site,
including optional Circa and café-frontage sites. Only then can it return the
input object unchanged. Touching, overlapping, malformed or nonfinite
input still follows the prior clipping generator, with the same original
face/cache/closure ordering. Very large input scans can yield. The separate
physical synchronous clip callable intentionally bypasses the new scan and
still drains the original sliced clip generator.

A direct repeated staged-iterator comparison on the exact local atlas
fixture (six counterbalanced runs each, baseline and candidate) produced:

| Actual input set | Median original CPU | Median guarded CPU |
| --- | ---: | ---: |
| 253 strictly disjoint polygons | 17.31ms | 0.79ms |
| All 255 candidate polygons | 49.63ms | 33.86ms |

All 255 polygon SHA digests, existing cut/closure statistics and input
identity judgments matched exactly in every pass; active site rectangles
were the same. The measured aggregate no-op work dropped by about 95% and
all-polygon clip work by about 32% on this CPU fixture, without changing
the two polygons that actually require clipping. The complete separate
staged view on the latest source has exactly the same baseline/candidate
583 meshes, 3,916,466 vertices, view SHA
`6a8fba9ffc2d7174f4d225121b5557c62c7a22c89e38bff28700fbf55097345e`
and sampled physical mesh SHA
`72a1ab137449d26b492b53200f067a8963833b9424360e1e7dc884be73176154`.
The labelled site-clip phase sends fewer work boundaries (169→57);
single cold staging measurements are noisy due to concurrent work, and
this is not a whole-scene browser FPS claim.

New guard regression tests prove a valid far mesh returns immediately with
its original identity, whereas touching, intersecting any active site,
nonfinite heights, out-of-range indices and malformed triangle indexing
still enter the original loop. The preceding frozen exact synthetic
clip/closure hash remains unchanged. Existing focused pavement, road
terrain, scenery and view-work tests pass.

## Isolated authored landmark assembly boundaries

A CPU-only audit on current source identified the next repeated main-thread
building-work stall. Ordinary buildings and authored landmarks were grouped
in batches of 14 volumes; the individual diagnostic showed 516 generic
volumes with maximum 1.22ms and zero steps over 7ms, versus 52 authored
registry model assemblies with maximum 16.00ms and 12 over-budget steps in
that diagnostic run. Therefore reducing the generic batch size alone does
not address the expensive model assembly. Indiscriminate tested batch
sizes 14, 7, 4 and 2 had median maximum 37.91, 22.26, 19.29 and 19.68ms
respectively in three runs each.

The targeted change flushes preceding ordinary work before an existing
authored registry model, yields immediately after that model's assembly,
and resumes the same 14-item generic batches. No model, material,
landmark registry, building data, geometry, vertex ordering or physical
collider is changed; synchronous callers drain the same work. A single
authored model can still take longer than the nominal budget.

A counterbalanced direct diagnostic with three runs per variant on the
same actual prepared Tech/North district gave median maximum building
step 31.26→9.43ms, median total building CPU 231.0→232.4ms, identical
building geometry/statistics, and zero over-budget steps in the isolated
ordinary-building phase. A fresh validation of the actual isolated
`a12035a` production candidate with three counterbalanced runs per variant
gave:

| Measured building stage | Original | Isolated authored models |
| --- | ---: | ---: |
| Median longest step | 31.98ms | 10.26ms |
| Longest step range | 29.19–32.66ms | 8.90–14.37ms |
| Over-7ms steps per run | 8 / 8 / 8 | 5 / 6 / 8 |
| Median total CPU | 224.08ms | 243.30ms |

Total CPU variability includes a modest increase in this latter run;
this is a shorter atomic-stall result rather than a throughput claim.
Separate full cold CPU stage runs measured a maximum 37.86→14.06ms
and total building CPU 337.41→337.13ms. All six repeated actual output
digests match: 563 modeled buildings (54 including authored/supplemental
landmarks), 512 building meshes and 796,324 vertices, with identical
ordered geometry, transform buffers and building stats. The complete
current staged scene and sampled physical mesh digest also remain exact
(583 meshes, 3,916,502 vertices), view SHA
`5c5f26ac50bbfdbedb151433d29b7582785201eb5b21f9a136a6490f42b8415b`
and physical SHA
`72a1ab137449d26b492b53200f067a8963833b9424360e1e7dc884be73176154`.
The new focused fixture interleaves real public registry models with
ordinary volumes and compares synchronous/staged creation order and
full rendered buffer signature, while asserting separate authored
boundaries. Focused building, envelope, landmark and staging tests pass.
No browser frame-rate measurement or elimination of every >7ms step is
claimed.

## Reuse already-prepared bridge visual geometry

The current driving-region road-stage CPU diagnostic on `3cb1f3c`
separately labelled the previously grouped crossing/bridge/frontage work.
The actual-Tech/North fixture identified bridge geometry as a repeated
large operation, independently of material conversion and pavement array
batching. Crucially, district preparation already builds the same bridge
visual batches alongside its physical ground/solid geometry, and the
district object already supplies them to the driving runtime (including
the existing structured-clone worker response). The renderer needlessly
reconstructed those same visual and unused physical batches again.

The driving region renderer now passes the *existing* prepared bridge
visual array into both initial and staged surface painting. The renderer
uses it only for a prebuilt driving-region input and when every visual
batch is structurally valid (a color, complete triangle coordinates,
finite values). Missing or invalid arrays fall back to the original
complete bridge builder; the neighborhood/ordinary non-prebuilt renderer
does not consume prepared visuals. Empty well-formed arrays are valid.
No worker serialization, bridge source geometry, collision shapes,
visual ordering, support selection, road material or physical state is
altered. There is no new data transfer.

Actual local public-atlas CPU tests reused the same prepared region in
each pair of three counterbalanced runs. In each district, the worker
bridge visual batches and a fresh renderer-side bridge build were deeply
equal, including a structured-clone copy. The complete road meshes and
ordered output digest remained identical in all repeated runs.

| Actual prepared district | Median road CPU before → after | Median grouped crossing/bridge/frontage step before → after |
| --- | ---: | ---: |
| Prior Tech/North handoff | 140.86→122.11ms | 36.58→13.96ms |
| Downtown district | 143.00→95.23ms | 55.47→11.99ms |

The Tech/North output retains 12 bridge batches/60,852 bridge vertices,
36 total road meshes and 891,748 total road vertices (SHA
`c289c31a99c7863d1c39c4c537127e17e6d92efc049bf2ab5d8643c20ab6fb15`).
The downtown output retains 7 bridge batches/234,018 bridge vertices,
19 total road meshes and 894,122 total road vertices (SHA
`f604014f7b936500051d0a488b0d629be31baf8eeca95e0120346955d9c64e91`).
All input prepared batches also remain unchanged after rendering.

Focused bridge/collider, pedestrian bridge, view-work and prepared-input
fallback tests pass. The remaining longest atomic road stage is material
geometry in this matched CPU test. These are reductions in actual main-side
CPU preparation work, not yet browser frame-interval or whole FPS
measurements. A matched playable district handoff still needs separately
controlled verification using the same datasets, route and graphics
configuration, recording transfer/preparation stages, pending-frame
intervals, swap result, physical contact and absence of errors.

### Matched actual playable handoff browser check

Using exact local sources `3cb1f3c` (baseline) and `35ffea5` (reuse),
fresh Chromium contexts at 1440 × 900, device pixel ratio 1,
same Tech/North starting place, baseline graphics, streaming on, ambient
traffic and optional canopy/campus layers off. Used ordinary keyboard
accelerator input at a moderate 10–12m/s speed, then released throttle
and braked to a stable stop once the actual district handoff became
pending. Measured one actual successful district swap per run. Reversed
order across two matched pairs (candidate/base and base/candidate).

All four accepted runs recorded four wheels in contact throughout and
at swap, zero observed impacts, no failed swaps, browser errors or
failed HTTP responses. The first pair's region centers differed 1cm
with identical road piece count, building and tree output statistics.
The second pair's centers differed 16.6cm; one road piece and tree
statistics differed at the clip boundary, so its workload is comparable,
not byte-matched. The exact CPU geometry comparison above controls
that distinction independently.

| Actual browser measure | Base pair 1 | Reuse pair 1 | Base pair 2 | Reuse pair 2 |
| --- | ---: | ---: | ---: | ---: |
| Crossing/bridge/frontage step | 31.5ms | 12.6ms | 33.3ms | 11.7ms |
| Total road view CPU | 131.8ms | 119.5ms | 141.2ms | 106.8ms |
| Whole preparation (reported) | 2304.4ms | 2295.8ms | 2362.2ms | 2299.1ms |
| Swap install | 3.0ms | 3.3ms | 3.3ms | 3.3ms |
| Pending frame interval p99 | 16.8ms | 16.8ms | 16.8ms | 16.8ms |
| Pending max frame interval | 66.7ms | 66.6ms | 49.9ms | 66.7ms |
| Pending frame intervals >33.4ms / >50ms | 1/1 | 1/1 | 1/0 | 1/1 |
| Pending frame intervals >100ms | 0 | 0 | 0 | 0 |

Pending p95 and post-swap p95/p99 were approximately 16.7–16.8ms
in all four. The handoff-window maximum was about 66.7ms in all four.
An earlier uncontrolled prolonged-accelerator comparison let the
baseline reach a roadside embankment and lose three wheel contacts;
that pair is explicitly excluded from the accepted playable comparison.
The contact loss and impact are real unresolved high-speed route/terrain
or stream-timing behavior, not simply a measurement artifact; the
moderate-speed test does not resolve this separate driving defect.
The measured result supports reduced road preparation work and
successful normal playable handoff with the scoped optimization, not
a demonstrated whole-browser FPS or long-frame improvement.

### District worker: conservative parking grade candidate rejection

A normal keyboard-driven urban browser trial reached the district boundary
while moving at about 22 mph, drove 205.39 m, then stopped at the planned
finish. Its one successful region installation occurred after stopping.
The pending interval was 9.68s; view/collider staging reported 2.587s.
The visible car kept four wheel contacts and had no observed impacts.
This locates a remaining load latency, not an FPS failure or proof of
moving-install reliability.

An isolated CPU reconstruction of the exact incoming district at source
`502b1bb` used the same local world/scenery/canopy/inventory inputs.
Cold/warm source loading took 94/4ms, geometry 9665/8911ms, transfer-buffer
enumeration 30/43ms, and local structured clone with transfer 152/162ms.
The local clone is not an actual browser worker IPC benchmark. The
largest geometry phases were parking and pavement. A granular CPU
profile separated parking lot construction (3710ms) from adaptive land
(146ms); repeated nearest service-ribbon sampling was a hot call.

A non-changing diagnostic counted 932,274 nearest queries and 10,893,688
ribbon samples in this actual district. Of these, 9,747,337 (89.5%) were
strictly outside a conservative expanded centreline envelope; all
still ran in the diagnostic and none had distance inside the 2.1m ramp.
The optimization adds this bounded metadata to the existing service
ribbon entry, without changing its coarse grid insertion, candidate
order, tie rules, sampling, fallback or detail/refinement semantics.
The bound uses the maximum endpoint half-width + ramp + a small
floating-point guard, rather than the original corner box; an angled
or skewed end can influence a point beyond that raw box. Invalid
bounds fall back to the previous calculation.

| Matched actual CPU parking generation | Before | After |
| --- | ---: | ---: |
| Urban AB cold | 4157ms | 2775ms |
| Urban AB warm | 4445ms | 2717ms |
| Urban BA cold | 3500ms | 3110ms |
| Urban BA warm | 3575ms | 2769ms |
| Ponce independent cold | 5206ms | 4173ms |

All five pairs retained exact complete worker-serial content digests
(including all physical/visual typed arrays, source-order objects and
shared references), exact ground/obstacle buffer digests, and equal
transferable bytes. The urban median parking phase fell from 3866ms to
2772ms (~28%); the separate Ponce sample fell ~20%. Independent
adverse skew, short-segment, overlapping/equal-height candidate and
boundary checks preserved grade and on-road decisions exactly. Focused
tests additionally cover real Midtown lot surface support and shared
render/physics surface construction.

Other stages also vary with CPU contention and runtime warmup; these
measurements support only the scoped parking-stage CPU reduction, not
an aggregate load-time or citywide FPS guarantee. The candidate retains
all geometry, support, handoff checks and tile/cache sizes. A future
browser gate should measure full worker load and actual moving install
under comparable conditions separately.

The actual scoped source patch, reconciled on `7b341bd`, was rechecked
against the unmodified parking function on that same source. Exact
complete/physical digests and transferable bytes remained identical on
both actual regions. Additional cold pairs were 5025→3452ms (urban)
and 8070→5688ms (Ponce) for lot generation; concurrent machine load
was different from the first runs. All 15 focused source tests passed,
including the newly added independent unfiltered-reference comparison.
