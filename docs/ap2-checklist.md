# Enhanced Autopilot (HW2, 2017) — implementation checklist

Target the 2017 Enhanced Autopilot feature set rather than later Navigate on Autopilot or FSD. This is an independent browser simulator, not Tesla's proprietary software or hardware calibration. All motion and sensor observations remain inside SWIM.

## 1. Hardware and rendering
- [x] Shared engine; retain the verified AP1 release and separate version selector.
- [x] Independent main and wide windshield RGB cameras contribute to lane perception through calibrated simulated projection and fusion.
- [x] Show all eight virtual cameras: main, wide, narrow, two pillars, two rearward fender repeaters, and rear. Retain the GPU atlas, stagger preview updates, and click-to-switch chase view. Explicitly mark unused feeds as previews.
- [ ] Verify all eight return different live image data and the lane fusion bundle contains only consumed feeds. Record desktop and mobile rendering frame time, update intervals and dropped frames; compare against the earlier two-camera baseline. Current eight-camera result: 49.8 RAF/s, 16.7 ms median, 33.4 ms p95, 21.3 Hz main/wide and 25.0 Hz six previews at 45 mph, 159 m with zero impacts and steering active. Chromium + WebKit selector suites passed desktop/phone/landscape. Exact moving 720p/25 fps video has 250 distinct frames. A matched two-camera baseline still needs measurement.
- [ ] Model period-appropriate forward radar and 12 enhanced ultrasonic sensors; verify their actual simulated measurement inputs, detection coverage, and displayed echoes. Avoid claiming exact Tesla specifications for estimated optics or sensor noise.

## 2. Highway Autosteer
- [ ] Improve lane perception and tracking with the available sensor measurements: dashed/solid/mixed markings, bends, shadow, moderate occlusion, lane widening and narrowing. Add narrow front observation only with measured benefit. Three-camera regression: normal traffic seed43 455.5m with 79 contributing narrow-camera samples; clear-road 80mph seed43 890.3m with 106 narrow samples, both with zero impacts and no disengagement. All eight distinct rendered feeds remain; three perception inputs now default locally.
- [ ] Retain confirmed lane track through short, fresh-evidence gaps; refuse stale or conflicting evidence. On a genuinely ending or untrackable lane, warn and hand back steering. Reacquire reliably once markings return; distinguish available from actively engaged. Paired controlled video fixture: one missing stripe recovered from two fresh same-boundary observations plus bounded recent complete lane geometry (226m, max 12.4cm offset); sustained loss disengaged at z165.6m before interior paint end at 168m. Partial evidence cannot newly engage or initiate a lane change. Do not silently resume after a real cancellation in the historical mode.
- [ ] Validate controlled-access highway driving up to the 80 mph Autosteer limit reported in May 2017. Baseline clear road seed 43: 798 m, 80.25 mph max, max 0.239 m center offset, zero impacts and no disengagements; verified video; repeat seeded/traffic coverage remains. Keep above-limit driving as a separately identified simulator extension, not historical AP2 behavior.
- [ ] Smooth actual steering, braking and acceleration; measure cross-track error, time engaged, disengagements per simulated mile, and recovery time at 35, 45, 65 and 80 mph on repeatable seeded drives.

## 3. Traffic-aware cruise and safety features
- [ ] Improve radar-camera lead association so only relevant in-path traffic constrains cruise; handle cut-ins, departures and slower lead vehicles without oracle positions.
- [ ] Respect set speed, following distance, smooth stop-and-go and resume. Test normal traffic, braking lead, stopped lead, adjacent-lane car, cut-in and exiting lead; log speed/headway and actual contact count. Normal traffic seed 43 stop-and-go: actual lead and ego both stopped, resumed to 6.18 mph, gap 16.29 m, both assists on and zero impacts. Verified smooth 389-frame video; broader seeds and traffic cases remain.
- [ ] Model automatic emergency braking and lane-departure warning as independent simulator features; test controlled closed-course scenarios and false positives. First controlled actual-game tests passed: emergency braking overrode held accelerator against a closing lead (33.1mph, 18.25m range, zero contacts); lane-departure warning triggered with assists off before crossing. Broader false-positive tests remain. No real-world vehicle control.
- [ ] Verify user-triggered scenarios produce the actual physical event, not an optimistic UI status; prefer an existing vehicle, and use a checked fallback actor when necessary. Cut-in and stop-and-go verified physically; side proximity seed43 normal traffic: actor alongside at 45mph, right ultrasonic echo 1.7m, no contact/disengagement; verified video.

## 4. Driver-requested automatic lane changes
- [x] Use signals, explicit waiting/merging/completed state, and camera/radar/ultrasonic measurement gates; actual clear-road left and right completed with supplemental camera observation enabled, zero contacts.
- [ ] Use side/rear camera observations to improve adjacent-lane vehicle assessment. Qualified supplemental side camera observer: frozen model evaluated on 480 unseen generated RGB examples, runtime JS measured 84.6% recall, 94.9% precision, 4.6% false-positive rate. Actual right pillar detected SUV at 8.13m forward with ultrasound no-return, signal remained queued. Negative never certifies clearance. Rear bumper long-range detector is experimental and not integrated; initial model failed holdout. Test occupied lanes, vehicles approaching from behind, clear gaps, dashed markings, unavailable target lane, and safe abort.
- [ ] Verify left/right merges across multiple normal traffic seeds with actual body pose, zero collision in eligible cases, truthful completion status, and lane tracking maintained through allowed crossings.
- [ ] Do not add automatic highway routing or exits in 2017 AP2; those belong to Navigate on Autopilot (2018).

## 5. Parking and low-speed features
- [x] Add a separate low-speed parking course with perpendicular/parallel spaces and sensor-based obstacle detection.
- [x] Implement basic Summon-style forward/reverse hold motion and ultrasonic obstacle stopping on the separate parking course. Actual Chromium driving verified both directions and release/obstacle stopping with zero contacts; 462 distinct video frames.
- [x] Initial parallel and perpendicular Autopark: actual ultrasonic echo scans plus integrated ego motion find a gap, then actual Rapier bodies reverse into it. Browser videos verified both centered with zero contacts; 500/525 distinct frames for the respective maneuver clips. Physical unit tests cover full rows, blocked aisle, cancellation and both successful maneuvers. Desktop/phone/landscape no-debug local UI tests verified parking tabs, cancel, return, preview labels; elevated chase and bottom sensor placement verified visually. Public release gates remain.
- [ ] These are required before calling the full 2017 feature set replicated; no Enhanced Summon or later smart routing in this version.

## 6. Version and release gates
- [ ] Consistent version menu: AP1 Available, AP2 In development, later versions Not built. Historical dates and hardware details; keep independent simulator disclaimer.
- [ ] Run automated tests plus actual Chromium and Safari-engine desktop/mobile playtests. Test all sensor views, manual override, start/stop and scenarios with no oracle/debug features in the production build.
- [ ] Record real smooth gameplay of sustained highway driving, an actual cut-in/stop-and-go and left/right lane changes; show tracking failures honestly.
- [ ] Document measured outcomes and known limitations. Publish AP2 only once the selected historical feature scope has substantial evidence and Henry approves moving it live.

## Historical basis
- [Tesla Q3 2016 update](https://ir.tesla.com/_flysystem/s3/sec/000119312516747978/d273228d425-gen_0.pdf): next-generation hardware; eight surround cameras, enhanced ultrasonics and about 40× computing power.
- [Tesla Q1 2017 update](https://ir.tesla.com/_flysystem/s3/sec/000156459017008395/tsla-8k_20170503-gen_0.pdf#page=4): internally developed software, 80 mph highway Autosteer, automatic lane changes, braking, departure warning, Summon.
- [Tesla Q2 2017 update](https://ir.tesla.com/_flysystem/s3/sec/000156459017014920/tsla-8k_20170802-gen_0.pdf#page=4): perpendicular parking and improved Autosteer/AEB.
- [Tesla Q3 2018 update](https://ir.tesla.com/_flysystem/s3/sec/000156459018024902/tsla-8k_20181024-gen_0.pdf#page=5): Navigate on Autopilot and highway navigation arrive later.
- Tesla's public reports establish features and limits, not a comparable 2017 lane-tracking accuracy or disengagement benchmark. The quantitative metrics above are SWIM tests, not invented Tesla claims.
