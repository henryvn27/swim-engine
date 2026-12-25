# SWIM Engine

SWIM is a browser-based highway driving game. SWIM FSD is an interactive experiment in how driver-assistance systems perceive and control a car. Both run in the same 3D world with the same vehicles, traffic, and physics engine.

[Play SWIM](https://henryvanness.com/games/swim) · [Try SWIM FSD](https://henryvanness.com/swim-fsd/simulator)

## SWIM

![SWIM: a red sports car driving through highway traffic at night](src/assets/swim-load.webp)

SWIM is about finding your way through traffic. The challenge is to build speed, read the gaps between cars, and keep a clean driving streak. Switch between the Atlanta-inspired Connector and the quieter Pine County highway, change the weather and time of day, and improve your car in the garage.

| Mode | What you do |
| --- | --- |
| Endless | Keep driving and build your best score through traffic. |
| Daily Swim | Take on the day's 90-second challenge, race your ghost, and compare scores. |
| Group Swim | Keep up with a simulated crew of other drivers. |
| Pursuit | Evade the police. |
| Police Patrol | Take the other side of the chase. |

[Play SWIM →](https://henryvanness.com/games/swim) · [Explore how the game works](docs/swim.md)

## SWIM FSD

![SWIM FSD showing the Autopilot controls, forward camera, radar and ultrasonic sensor views](public/swim-vision-og.jpg)

SWIM FSD lets you experiment with the technology behind historical driver assistance in a simulated environment. Instead of giving the controller the simulation’s exact lane and vehicle positions, it uses simulated sensor observations to decide how to steer, accelerate and brake.

The first playable prototype recreates concepts from the 2015 Autopilot 7.0 era: lane assistance from one forward camera, radar-based adaptive cruise, nearby-object sensing, and experimental driver-requested lane changes. You can change the set speed and following distance, take control yourself, and trigger different traffic situations during a drive. The sensor views show what the simulated system is reading as it runs.

The 2017 Enhanced Autopilot version adds eight visible camera feeds, expanded perception, and experimental parking and summon exercises. The driving policy uses classical image processing, geometric sensor models and feedback control. AP2 also uses a small neural classifier trained on synthetic camera pixels to supplement side-occupancy checks; it is not an end-to-end driving network. Later navigation and full self-driving versions are not publicly released. Either playable version can lose tracking or disengage.

[Try SWIM FSD →](https://henryvanness.com/swim-fsd/simulator) · [Project write-up](https://henryvanness.com/swim-fsd) · [Sensors, controls and versions](docs/fsd.md)

*SWIM FSD is an independent educational simulator, not Tesla software or a production vehicle controller. It is not affiliated with Tesla and must not be used to control a real vehicle.*

## One engine

The shared engine powers both applications, so improvements to vehicles, road geometry, lighting, traffic and physical simulation can reach both without maintaining two copies. SWIM owns its game modes and progression; FSD owns its perception, assistance and sensor displays. They build and deploy independently.

Built with [Three.js](https://threejs.org/) for 3D rendering and [Rapier](https://rapier.rs/) for rigid-body physics, with keyboard and touch input in the browser.

[Read the engine architecture](docs/architecture.md) · [Developer guide](docs/development.md) · [Documentation index](docs/README.md)

## Open source

Original SWIM code is available under the [MIT License](LICENSE). Third-party models, recordings, fonts and dependencies keep their original licenses; see [Third-party notices](THIRD_PARTY_NOTICES.md) and the [asset manifest](PUBLIC_ASSET_MANIFEST.json). Contributions that improve the game or simulator are welcome. Start with the developer guide for tests and build instructions.
