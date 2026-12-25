# Wet-night seed67 native inner support asymmetry (offline captured evidence)

Exact baseline AP3 source: `fe4e4bc`. This is a browser driving-simulation sensor regression only, not real-vehicle software or a new actual route success. No new camera/radar samples were obtained. Existing finished AP1/AP2 behavior, physical world, actuation, sensor cadence, admission, timeout, radar clearance, and hazard policies are unchanged.

## Surviving historical failure

The five latest explicit `ap3-wet67-*` captured failure fixtures already recover on baseline. However the older actual seed67 `ap3-wet-night-long-dash-dual.json.gz` packet still reproduces a meaningful failure condition when the current primary detector is run on its original synchronized main RGB frame, using its original captured prior/time. The primary observes only the outside marking and confidence 0.60687 (actual outside confidence 0.97135); the full width is unavailable. Standard target radar is unresolved and the exterior helper is unresolved with the exact recorded width observation. That historical record omits the earlier speed used by the long-gap criterion; its existing caution regression explicitly injects a conditional speed. Do not reconstruct this missing measurement.

Current native RGB evidence is stronger than the partial fit:

| Camera | Actual inner hits | Distinct rows | Metric observed depth | Maximum line residual |
| --- | ---:| ---:| --- | ---:|
| Main | 9 | 8 | 3.94–39.75 m | 0.0462 m |
| Narrow | 20 | 20 | 10.18–37.94 m | 0.0240 m |

The measured main/narrow inner slopes differ by 0.0028. Both see the same farther dashed stripe around 23.7–28.7 m; independent outside samples are also strong (67 and 66 raw hits, residual 0.054 and 0.021 m). The existing native parallel-paint path rejects before checking the metric fits because it hardcodes the strong side as main (12 minimum) and secondary as narrow (7 minimum). In this frame the native narrower view resolves more real samples than the main view.

## Bounded candidate

Only for active-crossing partial inner paint with strong current measured outside support, allow the existing strong/secondary sample budget in the reverse camera role: at least 7 distinct main rows, 12 distinct narrow rows, same total 19 minimum. Require at least four distinct rows in each camera whose calibrated depth has a counterpart within 2 m, and at least 4 m longitudinal span of those actual matched points on each side. Run the existing independently depth-aligned fit with all original line residual, fit agreement, overlap, width, prior-position and freshness gates. No support from the previous inner stripe, no increased residuals or stale time windows. The current native source annotation samples remain original white RGB hits in their own cameras.

Captured actual replay produces a full observed target width 3.76734/3.88012 m, lateral pose 1.49755 m, heading −0.10598 rad. Existing exterior helper returns only its restrained crossing caution with the exact recorded packet, no injected earlier speed. The unchanged standard radar association now reports no supported in-lane target (clear) from the recovered measured corridor; a nearby independent stationary or moving return still yields unresolved/occupied, and the exterior helper rejects it. Neither the radar policy nor its runtime precedence has changed.

Negative controls: actual frame with either camera absent, blank, displaced, or specifically inner-paint band erased while retaining outside image evidence, stale packet/last full time, and injected stationary/moving 12m radar return. All reject the newly recovered status or preserve conflict. New positive fails with baseline as expected; new negatives pass baseline. All 150 focused AP3/AP1 tests passed after candidate, including existing obstacle, stale perception, width, partial-paint and queue/steering regressions. No GPU or deployment. Original post-candidate live wet-night repeatability remains unverified; this is a narrowly proven offline historical regression.

## Matched actual route observation

The immutable baseline `fe4e4bc` and candidate `ffde360` were independently driven through the normal visible AP3 map UI: Connector south → Downtown, seed67, real normal traffic, set 40 mph, night/rain including actual wet physics and renderer, three explicit confirmation clicks. The existing map-drive browser harness was extended only in the external QA script to select the same weather/time query parameters and record read-only perception/failure evidence. No pose injection or scene state supplied to perception/actuation.

| Revision | Origin | Actual outcome |
|---|---|---|
| Baseline | Station 0/x0, 58 traffic actors | Two completed merges of three confirmed; disengaged in the third at station 845.507/x24.716, 64.617 simulated seconds, 27.57 mph; both assists off, zero impacts/page errors. |
| Candidate | Same mapped origin, 58 traffic actors | Three completed merges of three confirmed; Route complete at 1508.186/x41.187, 112.983 simulated seconds, 37.60 mph; both assists active throughout the sampled trace, zero impacts/page errors. |

The roughly 100ms sampled candidate trace did **not** observe any target marked depth-aligned native with main inner hits below 12 and narrow hits at least 12. Thus the actual pass cannot be causally attributed to this patch, even though its historical packet-level positive is verified. One matched run per revision is not evidence of route repeatability.

The fresh actual baseline failure is preserved, not discarded. Its final packet had a partial inner stripe, radar unresolved, actual previous full-width age 0.900s and last measured pose age 0.533s. Replaying the current RGB with the captured tracking prior and the logged last-measured-pose age gives the same unresolved result in both versions: the newer branch sees 11 main and 38 narrow raw inner hits, but the main fit's maximum residual is 0.258m (a near bright response at x132/y167, depth 4.23m) versus narrow 0.067m. This exceeds the unchanged 0.12m independent-fit residual gate, so no full geometry is accepted. That abstention is appropriate; do not lower the fit threshold or remove an unverified bright response. The captured prior is the failure-time available track, not a recorded pre-frame temporal sequence; this is diagnostic offline replay, not a causal earlier-sequence proof.

Actual persistent evidence under `ap3-wet67-native-balance/{baseline-fe4e4bc,candidate-ffde360}/`: `trace.json`, `final.png`, `console.log`, baseline `failure.json.gz`, plan screenshots and external `map-wet-night-browser.mjs`. Both browsers and servers closed. No additional live test or release.
