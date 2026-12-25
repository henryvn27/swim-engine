# SWIM FSD

[Try the simulator](https://henryvanness.com/swim-fsd/simulator) · [Project write-up](https://henryvanness.com/swim-fsd) · [Back to SWIM Engine](../README.md)

SWIM FSD is an interactive sandbox for exploring driver-assistance systems. It aims to make their perception and control visible, using the same traffic, road, car and physics simulation as SWIM. It is inspired by historical Tesla systems but is an independent implementation, not a copy of Tesla firmware.

## Autopilot 7.0 prototype (October 2015)

| Simulated input | Role |
| --- | --- |
| Forward camera | Renders a camera image and estimates lane boundaries from its pixels. |
| Forward radar | Measures synthetic ranges, bearings and relative speeds from the physics simulation; camera lane geometry is used to associate returns. |
| Ultrasonic sensors | Measure nearby clearances and provide side-occupancy evidence. |
| Ego speed | Supports steering and adaptive cruise calculations. |

The controller uses these observations; it does not receive the simulation's exact lane center or a list of surrounding vehicle positions. The simulated sensors themselves query or render the shared world, as any virtual sensor must. The simulation's other traffic drivers are separate from the FSD controller.

## Enhanced Autopilot (2017)

This version shows eight live virtual camera feeds. Forward camera observations contribute to lane estimation, and selected side and rear observations are used by applicable features. Views that are not consumed by the active perception system are previews. Radar and ultrasonic observations support traffic and close-range clearance checks. The simulated parking exercises estimate painted boundaries and nearby obstacles rather than receiving the location of a parking space.

The driving controller uses classical image processing and geometric methods. AP2 also carries a small neural classifier trained on synthetic side-camera images to supplement nearby-vehicle detection. A negative classification is not proof that a lane is clear. This is not an end-to-end learned driving policy or Tesla firmware. Virtual radar and ultrasound are geometric approximations, not full electromagnetic or acoustic simulations. See the [sensor-only contract](sensor-boundary.md) for the exact boundary between the simulation and the controller.

## Try it

- **Start Autopilot** engages adaptive cruise and Autosteer together when the simulator has enough lane evidence. The controls can also be engaged individually.
- **Autosteer** manages steering from the camera estimate. The driver can control acceleration and braking separately.
- **Adaptive cruise** manages longitudinal speed, with a chosen set speed and following distance. It responds to measured traffic when lane association permits.
- **Lane changes** are driver-requested, indicated by turn signals, and experimental. The system can wait for a gap, proceed through the merge, or cancel if sensor evidence is insufficient.
- **Scenarios** trigger normal traffic, stop-and-go, a cut-in or side traffic during the same drive.
- **Versions** switches between AP1 and Enhanced Autopilot; changing versions restarts the drive. In Enhanced Autopilot, the parking exercise opens from Scenarios.
- **Sensor views** can become the main view. Steering and pedal readouts show what the simulated controller or driver is commanding.

## What comes next

The versions selector is intended to explore successive driver-assistance generations and the sensors and methods used by each era. AP1 and AP2 are currently published. Route-based navigation and later full self-driving experiments are not publicly released. Some behaviours (like independent assistance toggles and sandbox speeds) are deliberate simulator extensions. Historical accuracy is a learning goal, not a claim of identical Tesla software or parameters.

The current implementation may fail to track lanes or disengage when merging. Tests cover simulated scenarios; they do not prove real-world safety. Never connect this software to a real vehicle or use it as a driver-assistance system.

See [architecture](architecture.md) for where the sensor and controller modules live.
