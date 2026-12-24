# Connector fire incident

A rare casual Endless-only fire closes the rightmost travel lane. A stopped fire engine shields the wreck inside the guardrail; the same seeded closure supplies advance signs, a cone taper, and the lane restriction used by traffic. Both vehicles have real fixed Rapier collision bodies aligned with the visible models. Other drivers signal into genuine gaps or brake while waiting. Four travel lanes remain open. The construction and incident schedules are disjoint.

The original truck and wreck meshes remain batched by material; smoke and flashing lamps are decorative. Incident actors cannot become ordinary moving traffic, and no duplicate fleet meshes are drawn. Future right-lane spawns are deferred through the scene, not teleported, while the other four lanes keep their usual spawn policy. Daily, ranked, other modes, Pine County, FSD and menus remain unaffected.

Run `node --test tests/fire-incident.test.js tests/work-zone.test.js` for placement, actual Rapier collision and driver merge coverage. For in-engine visual proof run `SWIM_URL=http://127.0.0.1:5173 SWIM_BROWSER=/path/to/chromium SWIM_FIRE_PROOF_DIR=/tmp node tests/fire-incident-browser.mjs` with Vite running.
