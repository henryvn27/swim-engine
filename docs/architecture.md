# Engine architecture

[Back to SWIM Engine](../README.md)

SWIM and SWIM FSD are two entry points in one repository. This is intentional: vehicle physics, rendering, world generation, traffic, models and input should have one source of truth while the two experiences keep their own rules and UI.

```text
             SWIM                         SWIM FSD
         game modes & UI              perception & assist UI
              │                              │
          src/main.js                  src/main-fsd.js
              └─────────────┬────────────────┘
                            │
                    Shared driving engine
                 world, traffic, rigid physics
                  rendering, cars, controls
```

## Repository map

| Path | Responsibility |
| --- | --- |
| `index.html`, `src/main.js` | SWIM entry point, gameplay, scoring, modes and presentation. |
| `fsd.html`, `src/main-fsd.js` | FSD entry point, assistance mode, controller integration and presentation. |
| `src/render.js`, `src/rigid-sim.js`, `src/rigid-vehicle.js`, `src/traffic.js` | Shared 3D renderer, physical simulation, vehicle handling and traffic. |
| `src/road-navigation.js`, `src/touch-controls.js`, `src/assets/` | Shared road geometry, controls and game artwork. |
| `src/vision-*`, `src/camera-lane-perception.js`, `src/tesla-camera-lab.js` | FSD-specific sensor data, perception, association, control and HUD. |
| `leaderboard/` | SWIM's independent rank/replay protocol, service tools and tests. |
| `scripts/`, `tests/`, `tools/` | Build, contributor checks, browser flows, fixtures and asset tooling. |
| `docs/` | Product, development and reference documentation. |

The regular game can run without the experimental FSD controllers, and FSD need not use SWIM scoring or progression. The apps produce separate output directories and are deployed independently. In normal SWIM gameplay, product changes should not require a parallel patch in FSD's copy of the engine—there is no second copy.

When changing shared modules, check both application entry points. Keep FSD sensor observations distinct from the world's ground truth, and keep debug/test hooks out of production. Follow the [sensor-only controller contract](sensor-boundary.md) for every version. See the [developer guide](development.md) for actual verification commands.
