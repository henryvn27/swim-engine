# SWIM

[Play the game](https://henryvanness.com/games/swim) · [Back to SWIM Engine](../README.md)

SWIM is a highway driving game built for the browser. Its scoring rewards clean driving through traffic rather than reaching a single finish line. The road is continuously populated with civilian traffic, so driving quickly means choosing gaps as well as controlling the car.

## Places and conditions

- **Connector:** an Atlanta-inspired urban highway with multilane traffic, walls, overpasses and nearby buildings.
- **Pine County:** a rural highway with trees and open scenery.
- **Conditions:** day, sunset or night; dry, rain or snow. Conditions affect the atmosphere and driving experience.

## Modes

**Endless** is the standard score-based drive. **Daily Swim** presents a fixed daily setup, a 90-second time limit or first crash, personal ghost replay and an online leaderboard in the hosted game. **Group Swim** is a solo convoy with computer-controlled crew members; it is not network multiplayer. **Pursuit** and **Police Patrol** offer opposite sides of a chase. The experimental modes can change as development continues.

## Cars and progression

Choose a vehicle in the garage, customize its paint and improve its tuning with in-game progression. Different vehicle models have distinct driving characteristics. Both keyboard and touch driving controls are supported. Local profiles and personal records work without a production account; public leaderboard posting requires the hosted service.

## Design

SWIM and SWIM FSD render the same underlying world. SWIM adds mode rules, scoring, progression, UI, and crew or police behavior rather than implementing a second vehicle physics engine. See [architecture](architecture.md) for the source layout.
