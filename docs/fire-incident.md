# Connector roadside incident

A rare casual Endless-only roadside scene places an original modeled fire engine and unoccupied wreck outside the external guardrail. A sign is visible before approaching the incident. It does not close lanes, create invisible colliders, change traffic or score, or appear in Daily Swim, ranked, other modes, Pine County or menus. The placement is deterministic per drive seed. The warning/incident envelope is disjoint from the reserved construction slots.

Truck and wreck geometry are original primitive meshes batched by material. The scene is created lazily; no texture or model downloads. Low-cost smoke and light sprites are decorative, with fixed poses/lamp values under reduced motion. The scene has no real emergency procedure, graphic content or licensed external assets.

Run `node --test tests/fire-incident.test.js` for slot coverage. For in-engine proof run `SWIM_URL=http://127.0.0.1:5173 SWIM_BROWSER=/path/to/chromium SWIM_FIRE_PROOF_DIR=/tmp node tests/fire-incident-browser.mjs` with Vite running.
