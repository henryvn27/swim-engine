# Sensor-only controller contract

SWIM FSD is an educational browser simulation. All assistance and automated parking must observe the simulated environment through the sensor interface for the selected historical generation. The steering, speed-control and parking controllers must not receive the simulator's ground-truth location, lane index, exact road geometry, actor array, collision object identities, parking slots, or a preselected maneuver path. This applies to every AP/FSD generation and every scenario. AP3 has a separate route-planning input boundary described below.

## Permitted inputs

- Independent rendered RGB camera frames, virtual camera calibration and timestamp.
- Simulated forward radar returns: quantized bearing, range and radial relative velocity.
- Simulated ultrasonic echoes: sensor mount calibration, measured direction and quantized range; no echo is not proof of clearance.
- Physically measurable ego-motion readings: quantized body-frame longitudinal/lateral velocity, speedometer, gear selection and vertical-axis gyro rate. Relative heading is integrated over time from the gyro. This idealized velocity sensor is an approximation; it is not a physical wheel encoder or a production IMU model.
- Driver input, requested maneuver, selected set speed, following distance and bounded prior perception observations.

Sensor transducers necessarily render or query the physical virtual world. That is not cheating: their **outputs**, not the underlying world objects, are all the controller sees. Controller logic can derive a local map from observations and relative odometry, but cannot retrieve an actual world transform or read absolute road, actor or space coordinates.

## AP3 route-planning boundary (experimental beta)

The route-navigation layer may consume a coarse, quantized simulated GNSS fix, a static graph of road connections and a driver-selected destination. The virtual GNSS sensor samples the physics pose to produce the coarse fix; the navigation layer receives the fix, not the actual pose. The graph supports route selection and route progress, not lane-level steering or parking-space selection.

Navigation can suggest a lane change, but the driver must confirm it. A sensor-confirmed gap and valid lane evidence are still required by the maneuver controller. Navigation must not supply actor positions, live lane indices, exact world transforms, parking-slot coordinates or a precomputed maneuver trajectory to the steering, speed-control or parking controllers. Local streets require manual driving. Stale or insufficient evidence can end assistance; the AP3 wet-night lane-tracking limitation remains.

## Actuation and test separation

The renderer may use the full world snapshot to draw cars and geometry. The shared game engine may use it to simulate traffic, collisions and scenarios. Development-only QA may inspect truth to check measured error, confirm impacts or select a real traffic encounter; those QA records are not controller inputs and are excluded from the production build. The controller only emits steering, throttle, brake and selected maneuver/gear commands.

Parking spaces are determined from side echoes and observed painted boundaries. Geometry and parked actors are part of the environment, not a plan supplied to the controller. In the AP2 parking exercise, camera confirmation is required before a reverse maneuver begins. Manual input always overrides automation.

## Regression gate

Before changing a perception/controller module or implementing another generation:

1. Describe the era's available sensors and explicitly list inputs to the controller.
2. Keep simulated sensor generation separate from perception/control. Return only needed physical measurements.
3. Run `tests/vision-measurement-boundary.test.js` and the ego/parking authority tests. These guard common direct game-state dependencies but are not a substitute for human code review.
4. Test stale/missing evidence and misleading or ambiguous observations. Verify the controller refuses unsupported actions, not merely that success occurs in a favorable case.
5. Verify real recorded gameplay and compare against truth only in QA. Document any approximation or limitation; do not claim a sensor or feature is operational when it is only being displayed.

No part of this simulator should interface with or control a physical vehicle.
