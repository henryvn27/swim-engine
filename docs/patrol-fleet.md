# Patrol fleet

The rendered Pursuit roster uses the modern Charger, an Impala-derived sedan, and a Patrol/Armada-derived SUV. The speed-trap and first support units remain Chargers; later units rotate through the three silhouettes. The playable Patrol car is still the Charger. Physics, AI, per-unit sirens, and chase escalation are unchanged.

Source meshes: CARLA team, Computer Vision Center and contributors, [CARLA 0.9.16](https://github.com/carla-simulator/carla/releases/tag/0.9.16), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), adapted from the existing game's ThreeMojo-converted assets. SWIM sized the two new appearances to the existing collider footprint, retained the wheel sweep and the authored road lamps, and added original markings and fitted roof strobes. There are no new model downloads.

Proof: with Vite running, execute `SWIM_BROWSER=/path/to/chromium SWIM_URL=http://127.0.0.1:5173 SWIM_FLEET_PROOF_DIR=/tmp node tests/patrol-fleet-art-browser.mjs`. The test renders each type from three angles, including steered/rolled wheels, and checks the Charger far mesh separately. The player Charger and actual Evade flow have their own browser tests.

The selected third-party Hellcat is not included. Its listing gives CC BY 4.0, but the official download endpoint requires authentication and the listing does not identify the origin of the geometry. It should not be added from a scraped viewer preview.

## Charger rear finish

The original CARLA rear shell, trunk, bumper, wheels, and license attribution remain in place. The existing lamp shell is a smoked insert instead of one fully emissive surface. A continuous rounded LED guide follows the lens geometry in all three fleet tiers and on the player's Charger; it is off in clear daylight, red with running lights, and brighter under braking. The rear plate remains neutral and unnumbered. This is a rear lighting and finish correction, not a replacement body model or physics change.

Budget: one additional mesh per loaded Charger tier (240 triangles, 7,200 bytes of raw vertex/index buffers per geometry before render batching), and no new asset downloads. The fleet browser fixture saves the matched camera views plus playable three-state rear photos.
