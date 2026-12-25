# Public-map directed source subdivision snap

DEV manual navigation only. No changes to physical driving, route-following, sensor observation, source access or the shared ambient graph.

## Actual source failure

The existing PCM parking-start spawn quantizes simulated GNSS to (1995, -2520), heading π, with 5m reported accuracy. The loaded OSM way 334574750 is a mapped ordinary one-way service road. Around this particular observation there are three consecutive directed source segments:

- nearest genuine interior segment 6016404304→9749188898: offset 0.364806m, fraction 0.2481224;
- preceding segment endpoint: offset 1.648m;
- following segment endpoint: offset 4.882m.

Both intermediate source nodes have exactly one incoming and one outgoing public directed edge and no restriction relations. The old matcher assumed all projections within its proximity margin were competing roads unless they were an exact shared vertex. It rejected this actual start as position-not-unambiguously-mapped, despite there being just one locally plausible directed road chain.

## Bounded equivalence

Retain the nearest genuine interior projection only when competing projections are endpoints of consecutive same-way directed segments and the complete intervening source chain is ordinary at-grade, directed, permitted, degree-one at every connecting node, and within the original observed accuracy and proximity margin (maximum 5m along the way). Walk at most eight connected edges. Require identical shared endpoint coordinates to normal source tolerance; no join by geometry alone. The closest interior projection itself must be inside observed accuracy and the original margin. Existing exact-vertex incoming-edge rules remain unchanged. This fallback does not collapse competing interior projections, different roads, any additional incoming/outgoing edge, via restrictions, bridge/tunnel/layer geometry, or a farther opposite-direction road. No new snap radius, access widening, inferred driveway, new parking authorization, or vehicle actuation.

When this initially lacked the nearest-projection observation bound, an opposite-heading PCM negative incorrectly chose a parallel road 9.87m away. The final stricter guard rejects that case instead of guessing.

## CPU evidence

26/26 focused public route, route client, place search and manual routing tests passed, including the actual local ODbL atlas (not skipped). Specific actual fixes:

- PCM start→The Varsity: 2529.545m to the existing mapped public road approach.
- PCM start→nearby Chipotle: approximately 715m to an estimated public-street approach, not an entrance or stall.
- Both use exact first source edge 334574750:6016404304:9749188898, fraction 0.2481224, offset 0.364806m. The tests validate every edge and turn against the source graph.
- Both real wrong-way PCM heading and separate wrong-way Varsity spawn remain unavailable; no heading relaxation. The Varsity parking spawn's current authored orientation faces opposite the mapped one-way approach and requires a separate source/physical-spawn review.

An independent 52-request actual tile audit (same worker corridor bounds, four starts, thirteen public destinations each) found 11 successful routes before, 17 after, with all six improvements from PCM. Every existing successful route kept its rounded distance and exact approach; no formerly successful route was lost. Independent directed source node/oneway/access and coordinate continuity checks found no violation among all 17 successful candidates. Other unavailable public approaches mostly reflect large POI centroids 46–89m from mapped streets or competing road projections; they remain unavailable rather than broadening goal snap. Full audit JSON is saved in the local persistent QA evidence archive, manual-parking-reroute/public-route-audit-{baseline,candidate}.json.

This is CPU map-routing evidence, not a completed vehicle drive or confirmed public parking entrance.

## Actual DEV desktop map proof

Matched immutable baseline `5c38a3f` and candidate `667078b` with real Chromium 1400×900, same local atlas, same normal public PCM parking-start URL, ordinary map UI clicks and no driving or pose mutation. Both settled to exactly x=1995.30005, z=-2518.35718, yaw approximately zero. This quantizes to the tested simulated GNSS fix. Baseline both The Varsity and the nearest mapped Chipotle returned “Current position could not be matched to one public road.” Candidate returned “1.6 mi · Mapped public-road approach” with 130 rendered route vertices for The Varsity and “0.4 mi · Estimated public-road approach” with 38 vertices for Chipotle. Both showed Start guidance, and visibly separate POI/road-approach markers. The Chipotle POI/approach **labels** visibly overlap when very close; unrelated existing map-label placement issue, not a route failure. Both screenshots retain the no-confirmed-parking-space disclosure. No guidance started, no actuators used; vehicle stays stopped (~.00135m/s simulation jitter). No page errors. Wrong-way/ambiguous negatives remain CPU tests.

Actual evidence in persistent QA archive `manual-parking-reroute/subdivision/{baseline,candidate}-{varsity,chipotle,start}.jpg`, `{baseline,candidate}.json` and `capture.mjs`. Browsers and both Vite servers closed after capture. No deployment.
