# AP2 closed-track verification (SWIM simulator only)

The real procedures below are published independent evaluations of contemporary driver assistance; they are not Tesla's private validation matrix and these simulator results do not establish performance in a real car.

## References and scope

- [IIHS, August 2018: road and track tests](https://www.iihs.org/news/detail/iihs-examines-driver-assistance-features-in-road-track-tests): stationary target, approach to a moving and braking target, cut-out revealing a stopped target; also lane tracking on curves and hills.
- [Euro NCAP, 2018 Tesla Model S highway-assist assessment](https://cdn.euroncap.com/media/41590/euro-ncap-automated-driving-2018-tesla-model-s-datasheet.201810171432105270.pdf): stationary, moving, braking, cut-in and cut-out vehicles, plus steering support in an S-bend.
- [Tesla's simulation and AI overview](https://www.tesla.com/SI): later public description of scenario-based fleet replay and sensor simulation, not a documented AP2-era internal test plan.

## SWIM test design

Start on the actual simulated Connector with the ordinary controls. Bring the car to its chosen speed, then place physical target bodies on the simulated track. NPCs have finite mass and normal collision physics. The test harness controls only target setup; the controller receives camera, simulated radar/ultrasonic and onboard-motion evidence, not target coordinates, semantic labels or oracle metrics.

| Case | Expected outcome |
| --- | --- |
| Approach stationary target | Detect real stopped target, decelerate and stop without contact |
| Approach slower moving target | Match lead pace and maintain positive gap |
| Lead brakes | Decelerate and stop behind it without contact |
| Adjacent vehicle cuts in | Verify it actually enters ego lane; match speed without contact |
| Lead cuts out, stationary target revealed | Verify departing vehicle really exits; detect and stop behind revealed target |
| Lane changes and lost paint | Safe transition while reliable; controlled disengagement or warning on genuinely missing evidence |

Baseline 31 mph (IIHS approach speed); extend to 45, 65 and 80 mph where initial conditions allow meaningful simulation tests. Vary following distance, day/night/rain, marked curves, and CPU load. Use repeated seeds and documented actual trigger speed, distances, scenario completion, impacts, minimum gap, minimum time to contact, AEB, sensor tracking and assistance state. Distinguish a failed fixture (target did not actually maneuver) from a failed controller. Retain failed traces; don't claim avoidance where the physical initial conditions made it impossible.

Development-only entry: `tests/vision-ap2-track-browser.mjs`. Set `SWIM_BROWSER` and run the Vite development server. Configure `TRACK_CASE`, `TRACK_MPH`, `TRACK_GAP`, `TRACK_TIME`, `TRACK_WEATHER`, `TRACK_SEED`, `TRACK_OUT`, and optional `TRACK_VIDEO`. The app's QA hooks are stripped from release builds. 

## Capability scoring

Do not treat a safe disengagement as functional success. Score separately:
- continued Autosteer and cruise authority, actual lane-center accuracy and distance covered;
- five-second final speed error versus the intended set speed or measured slower target;
- a physically completed merge, followed by continued stable driving;
- recovery to the selected speed after a real lead exits, without false emergency braking;
- correct final position and completion time for varied parking approaches.

Treat a real collision as a safety failure and a legitimate intervention as separate from a capability pass. A failed setup (the test car never reached speed, or the target never actually moved) is not scored as a passing test.
