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
