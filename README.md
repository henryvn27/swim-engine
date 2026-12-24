# SWIM

A browser driving game and a separate experimental driving-assistance simulator built on the same engine.

- [SWIM](https://henryvanness.com/games/swim): arcade highway driving, Daily Swim, garage, pursuit and group driving.
- [SWIM FSD](https://henryvanness.com/games/swim-fsd): a game-only, camera/radar/ultrasonic simulation inspired by historical driver-assistance systems. It is not Tesla software, is not connected to real vehicles and should never be used to control a real vehicle.

## Develop locally

Use Node.js 22 or later.

```sh
npm ci
npm run dev
# SWIM: http://127.0.0.1:5173/
# FSD development: VITE_SWIM_VISION=true VITE_SWIM_AP1_LAB=true VITE_SWIM_AP1_LANE_CHANGE=true npm run dev -- --open /fsd.html
npm test
npm run build:swim
npm run build:fsd
```

Both apps import the shared engine from `src/`. Their entry points are `src/main.js` and `src/main-fsd.js`. Physics, rendering, traffic, camera-independent road geometry, vehicle assets, and touch handling live in the shared source. Keep the product-specific scoring/game modes and FSD sensor/controller logic separate. Both applications build with their own entry HTML and canonical base URL. The build outputs are `dist/` and `dist-fsd/`; they do not have to be deployed simultaneously.

## Contributions and license

Run the combined automated tests plus both real browser smoke flows when changing shared code. FSD experimental lane changes can disengage if sensor confidence is lost; scenario and sensor work is a simulator feature, not a real-world safety claim.

Original SWIM code is MIT licensed; third-party assets, fonts, recordings, and dependencies retain their own licenses. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Optional recordings without verified public redistribution rights are not included in the open-source snapshot. The application can build without those recordings. No production leaderboard credentials or user data are required for local development.
