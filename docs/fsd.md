# SWIM FSD

[Try the simulator](https://henryvanness.com/games/swim-fsd) · [Back to SWIM Engine](../README.md)

SWIM FSD is an interactive sandbox for exploring driver-assistance systems. It aims to make their perception and control visible, using the same traffic, road, car and physics simulation as SWIM. It is inspired by historical Tesla systems but is an independent implementation, not a copy of Tesla firmware.

## Autopilot 7.0 prototype (October 2015)

| Simulated input | Role |
| --- | --- |
| Forward camera | Renders a camera image and estimates lane boundaries from its pixels. |
| Forward radar | Measures synthetic ranges, bearings and relative speeds from the physics simulation; camera lane geometry is used to associate returns. |
| Ultrasonic sensors | Measure nearby clearances and provide side-occupancy evidence. |
| Ego speed | Supports steering and adaptive cruise calculations. |

The controller uses these observations; it does not receive the game's exact lane center or a list of surrounding vehicle positions. The simulated sensors themselves query or render the shared world, as any virtual sensor must. The normal game traffic's computer-controlled drivers are separate from the FSD controller.

## Try it

- **Autosteer** manages steering from the camera estimate. The driver can control acceleration and braking separately.
- **Adaptive cruise** manages longitudinal speed, with a chosen set speed and following distance. It responds to measured traffic when lane association permits.
- **Lane changes** are driver-requested, indicated by turn signals, and experimental. The system can wait for a gap, proceed through the merge, or cancel if sensor evidence is insufficient.
- **Scenarios** trigger normal traffic, stop-and-go, a cut-in or side traffic during the same drive.
- **Sensor views** can become the main view. Steering and pedal readouts show what the simulated controller or driver is commanding.

## What comes next

The versions selector is intended to explore successive driver-assistance generations and the sensors and methods used by each era. The published source currently contains the AP1-inspired prototype; later entries are placeholders, not implemented versions. Some behaviours (like independent assistance toggles and sandbox speeds) are deliberate simulator extensions. Historical accuracy is a learning goal, not a claim of identical Tesla software or parameters.

The current implementation may fail to track lanes or disengage when merging. Tests cover simulated scenarios; they do not prove real-world safety. Never connect this software to a real vehicle or use it as a driver-assistance system.

See [architecture](architecture.md) for where the sensor and controller modules live.
