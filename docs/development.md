# Develop and contribute

[Back to SWIM Engine](../README.md) · [Architecture](architecture.md)

Use Node.js 22.12 or later in the Node 22 series (CI uses 22), or Node.js 24 LTS.

```sh
npm ci
npm run dev
```

Open the printed local URL for SWIM. For FSD development, run the following in a separate terminal or after stopping the first server:

```sh
npm run dev:fsd
```

Open the printed FSD URL. Both apps use the same `src/` engine and independent HTML entry points.

## Checks and builds

```sh
npm test
npm run build:swim
npm run build:fsd
```

The builds use canonical base paths `/games/swim/` and `/games/swim-fsd/` and write to `dist/` and `dist-fsd/` respectively. They do not have to be deployed at the same time.

Run the real browser smoke for both applications after changing shared code:

```sh
npx playwright-core install chromium
npm run test:browser
```

The smoke starts and stops its own local server. It verifies SWIM driving, pausing and returning to the menu, and FSD sensor displays, Autopilot engagement and movement at desktop and phone sizes. It uses actual keyboard and touch input, not production credentials or debug hooks. An existing Chromium executable can be selected with the `SWIM_BROWSER` environment variable. CI runs the unit tests and both production builds; the browser smoke is a separate local check.

The older `tests/browser-smoke.mjs` has a historical Nightline offline leg and is not the first-clone smoke command. More focused tests and fixtures live in `tests/` and `leaderboard/tests/`; follow their stated prerequisites rather than assuming all historical browser scripts are generic.

## Contributions

Keep changes focused and check both apps when touching the shared engine. Preserve the distinction between game/sensor data, original work and third-party assets. Don't commit production records, credentials, private captures, or unverified assets. Read [third-party notices](../THIRD_PARTY_NOTICES.md) and the [asset manifest](../PUBLIC_ASSET_MANIFEST.json) before submitting new art or audio. Original code is [MIT licensed](../LICENSE).
