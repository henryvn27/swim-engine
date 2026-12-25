# Third-party assets and dependencies

The repository MIT license applies to original SWIM software authored by the copyright holder. It does not relicense third-party material, trademarks, model names, or dependencies.

This public distribution includes only assets with documented provenance. The per-file licenses and hashes are listed in [PUBLIC_ASSET_MANIFEST.json](PUBLIC_ASSET_MANIFEST.json). Unverified or unused candidates and private deployment scaffolding are excluded.

## Existing documented provenance
- Traffic model sources and individual creators: [docs/traffic-source-license.txt](docs/traffic-source-license.txt), generally CC BY 4.0; adapted and simplified meshes must retain creator, source, license, and description of changes.
- Concept model: [docs/CarConcept-LICENSE.md](docs/CarConcept-LICENSE.md), CC BY 4.0, excluding third-party marks.
- CARLA-derived patrol assets: [docs/patrol-fleet.md](docs/patrol-fleet.md), CC BY 4.0 with attribution.
- Independently modeled assets: [BMW i3](docs/BMW-I3-2021-ASSET.md), [Defender](docs/defender-110.md), [MARTA bus](docs/marta-bus.md). Verify the actual files and distinguish original artwork from third-party model references.
- Dependencies retain their own upstream licenses. Use the lockfile and the installed packages' license files to produce exact notices for the public snapshot.

## Public release gate
- Audit every tracked binary asset, including engine/horn/collision/rain/siren WAVs, old or unused vehicle variants, texture and cover art, screenshots, and fonts. The existing audio trial results record hashes but are not a license grant. Assets without verified redistribution rights must be excluded or replaced with cleared alternatives before public release.
- Review tracked source, fixtures, docs, configuration, lockfile and public metadata for private data and credentials; do not include production leaderboard state or secrets.
- Verify build and runtime from the exact public snapshot. Keep an explicit manifest of included and excluded assets and replacement requirements.

## Recording sources verified during the source release audit

The current SWIM Credits panel already identifies the Turbo pack and five nonmusical sound effects. We additionally checked the actual upstream pack Git blob identifiers (all four unchanged Turbo loops matched; all four archived originals of revised loops matched, with before/after hashes in `docs/audio-candidates/turbo-loop-revision/results.json`). No recording was downloaded for this audit.

- Turbo engine loops: [supercar-engine-sound pack credits](https://github.com/justinagaudelli-eng/supercar-engine-sound/blob/main/public/samples/CREDITS.md), CC BY 3.0. Authors: FiExhaust ([991 source](https://commons.wikimedia.org/wiki/File:Porsche_911_Turbo_(991)_-_engine_and_exhaust_sound_(YouTube_4lUxNn0D9Nw).opus)), Kline Innovation ([992 source](https://commons.wikimedia.org/wiki/File:Porsche_911_Turbo_(992)_with_Kline_exhaust_-_engine_and_exhaust_sound_(YouTube_8tknvHMRiLQ).opus)), ARMYTRIX OFFICIAL SECOND CHANNEL ([991 Turbo S source](https://commons.wikimedia.org/wiki/File:Porsche_911_Turbo_S_(991)_with_Armytrix_exhaust_-_engine_and_exhaust_sound_(YouTube_dSxwdW02c2M).opus)). Upstream pitch-flattened, looped and level-matched excerpts. SWIM further shortened and smoothed four loops. Wikimedia's underlying media pages were not retrievable in the audit; upstream pack metadata and the local source-credit chain match the archived input bytes.
- Horn recordings: [2013 Dodge Charger Car Horn, jmpeeples](https://freesound.org/s/331542/) and [63HornNTG2, Chippy569](https://freesound.org/people/Chippy569/sounds/162540/), CC0.
- Rain recordings: [inside-car window, Nox_Sound](https://freesound.org/people/Nox_Sound/sounds/535868/) and [inside-car roof, Nox_Sound](https://freesound.org/people/Nox_Sound/sounds/535869/), CC0. Trimmed/looped in SWIM.
- Siren: [Short Siren, snapssound](https://freesound.org/people/snapssound/sounds/536383/), CC0, adapted for in-game pass-by.
- Collision and scrape recording candidates do not have a confirmed source license in the project. Exclude these from the public snapshot along with unused, unverified recordings; the shared optional audio asset importer supports absence without requiring changes to either app.
- Teko typeface: [Teko OFL 1.1](docs/licenses/Teko-OFL-1.1.txt), The Teko Project Authors; the existing font subset is not relicensed under MIT.

- Atlanta ambient route validation fixture `tests/fixtures/atlanta-ambient-public-crop.json`: derived public OpenStreetMap data © OpenStreetMap contributors, Geofabrik Georgia snapshot 2026-12-23, under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); see [attribution](https://www.openstreetmap.org/copyright) and [data provenance](docs/atlanta-ambient-routes.md). This geographic data is not relicensed under MIT.
- Peachtree Hotel Midtown regression fixture `tests/fixtures/atlanta-peachtree-hotel-footprints.json`: small extract of mapped building geometry and tags from OpenStreetMap, © OpenStreetMap contributors, Georgia snapshot 2026-12-23, under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [attribution](https://www.openstreetmap.org/copyright) and [fixture provenance](docs/atlanta-peachtree-hotel.md). This geographic data is not relicensed under MIT.
- SWIM Exterior Sans: renamed 9-glyph subset of Three.js 0.180.0's bundled Helvetiker Bold typeface outlines used for the 715 Peachtree public exterior lettering; copyright 2004 MAGENTA Ltd., under the [bundled MgOpen license](docs/licenses/atlanta-exterior-font-license.txt). A verbatim notice is also included in the web distribution at `public/assets/licenses/atlanta-exterior-font-license.txt`. No logo image or company endorsement is implied.

- Atlanta transit pilot source generator: designed to transform public passenger timetable and route-shape records from the [MARTA public developer GTFS](https://itsmarta.com/app-developer-resources.aspx). The agency describes it as open schedule data for app development and forbids use of proprietary marks without written permission. No third-party timetable snapshot, raw feed, operator mark, reference image or live vehicle data is distributed with this code. A separate local test snapshot may be generated from a user-provided official ZIP; public redistribution requires separate rights review. See [pilot provenance](docs/atlanta-transit-pilot.md).
