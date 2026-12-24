# Navigate on Autopilot (October 2018) — development checklist

This is the next historical SWIM FSD version after Enhanced Autopilot (AP2), not Tesla's 2019 HW3 computer or later urban FSD. In October 2018, Tesla's Version 9 Navigate on Autopilot introduced navigation-aware driver-confirmed lane changes, highway-to-highway transitions and taking exits on controlled-access roads on Enhanced Autopilot cars built from October 2016. The simulator remains independent, educational and entirely browser-only.

**Period sources:** [Tesla October 24, 2018 Q3 update, p.5](https://ir.tesla.com/_flysystem/s3/sec/000156459018024902/tsla-8k_20181024-gen_0.pdf#page=5); [Tesla 2018 annual report](https://ir.tesla.com/_flysystem/s3/sec/000156459019003165/tsla-10k_20181231.html). The [current Model 3 manual](https://www.tesla.com/ownersmanual/2017_2023_model3/en_us/GUID-20F2262F-CDF6-408E-A752-2AD9B0CC2FD6.html) is supplemental context for route- versus speed-based suggestions and rerouting, not proof every modern option existed in October 2018.

## 1. Shared world and navigation
- [ ] Freeze verified AP1/AP2 behavior and public release; create a local-only AP3 selector and same game engine.
- [ ] Add an actual controlled-access route network with a main highway, connected freeway interchange and a real exit ramp, each with visible lane markings, physically drivable geometry, barriers and traffic. Keep regular SWIM courses intact.
- [ ] Separately expose an explicit simulated GNSS/map navigation interface: coarse measured location and heading, mapped road segment identifier/confidence, route and upcoming maneuver distance. The map may contain public road topology and exit information; it must not supply physics actor arrays, true lane number, exact ego pose, target control curves or collision geometry. Vehicle controls still rely on camera/radar/ultrasonic/ego-motion measurements.
- [ ] Route planning: destination selection, deterministic graph routes, remaining distance, upcoming connection/exit, missed-exit rerouting and unavailable-route state. Test disconnected targets, incorrect localization and stale map data.

## 2. Route-aware driver assistance
- [ ] Keep AP2 independent Autosteer and TACC controls; add clearly labeled Navigate activation only for an active supported route.
- [ ] Propose route-based lane changes in advance of exits and speed-based passing when a measured lead constrains progress. Display reason, direction and current state. Require explicit driver confirmation in this 2018 mode; decline or expiry must never cause an unapproved maneuver.
- [ ] Reuse sensor-gated lane-change pilot after confirmation; queue a blocked request until fresh adjacent evidence permits it. A real hazard or loss of perception must prevent a maneuver; no guaranteed clearance from no detection.
- [ ] Observe actual lane branch markings and drivable exit geometry with camera input, use navigation only to choose the intended route, and negotiate interchanges / exit ramps with continuous measured lane tracking and appropriate simulated speed. Missed exit is a reroute, not forced crossing or teleport.
- [ ] Return to Autosteer/manual boundary when leaving controlled-access road. Do not implement no-confirmation 2019 behavior or city lights, intersections, Smart Summon, actual hardware interfaces, or later neural network claims.

## 3. Verification
- [ ] Pure navigation intent tests: route activation, confirmation/decline/timeout, slower lead, wrong-side exit, blocked adjacent lane, missed exit, map/GNSS loss, stale or contradictory camera evidence.
- [ ] Real browser routes: physically complete freeway transfers and exits with measured body pose in the QA trace only; measure successful maneuver completion, traveled distance, actual lane deviation, traffic headway, observed speed, route completion, and safe handoffs as separate outcomes. Multi-seed daylight/rain/night, varied initial lanes, desktop/phone/landscape, camera rendering performance, no game-state controller shortcut.
- [ ] Test prior AP1/AP2 capabilities unchanged. Record useful genuine gameplay at original speed, document explicit limitations and version boundary, use shared local link without publishing interim AP3.

## Initial development evidence (Dec 24)
- Pure route planning, driver-confirmation intent, and virtual GNSS map matching pass focused tests. The intent can issue one explicit request only after matching timely driver confirmation; it grants no steering or clearance.
- The separate local-only navigation test course now has physically rendered main, east connector and downtown exit ribbons, ordinary shared vehicle physics and matching Rapier barriers. No geometry is imported by route intent. The first tested ramp used only AP2 camera steering with manually held speed; the initial widening caused a lane-tracking drop. Moved the lane-add taper after the connector. Repeat reached 740 m from 380 m, x=22.48 m, 32.8 mph, no contacts or disengagement while Autosteer controlled steering. This is a physical ramp/steering proof, not AP3 navigation or cruise completeness.
- Initial cruise diagnostic stopped at station 541 m with a fresh visible curved lane and broad stationary radar returns from the gore barrier; the controller did not crash but failed the requested route traversal. Investigate actual sensor evidence rather than ignoring the radar or using world coordinates.
