# Atlanta street detail: what makes an open-world city feel inhabited

December 24, 2026 · local development audit. The goal is authentic Atlanta, not a copied GTA world, proprietary artwork or a fictional reconstruction of actual utilities.

## What urban game developers emphasize

- Rockstar North art director Aaron Garbut describes starting with a white-box city, repeatedly driving it to check roads, vistas, landmarks and how districts transition, then layering personality and detail. He also describes editing and compressing the real-city reference rather than literally rebuilding it; long-distance shadow and light continuity helped the world feel alive. For SWIM, use those art-direction principles without compressing actual Atlanta geography. [Original EDGE interview republished by GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/the-making-of-gta-5-how-the-gta-6-predecessor-helped-rockstar-pave-the-way-for-its-return-to-vice-city-with-jason-and-lucia/).
- Massive's creative director Julian Gerighty explains how The Division 2 used GIS and LiDAR to ground Washington, DC's street furniture, including benches and light posts, while reserving art time for handcrafted detail and individual street identities. This is particularly relevant to SWIM's existing mapped world and custom landmarks. [Ubisoft interview](https://news.ubisoft.com/en-us/article/2V0Yy0NmJsEnp36V4RiVmd/the-division-2-why-massive-chose-washington-dc).
- Sucker Punch's Nate Fox describes standardized map/building systems as a means to populate a dense city with a relatively small environment team. Insomniac's David Santiago describes automation of the street/ground layout so artists can refine specific buildings. The SWIM equivalent is data-grounded reusable original prop families, limited instancing and reserved art time for distinctive blocks. [GDC: Building an Open-World Game Without Hiring an Army](https://www.gdcvault.com/play/1012233/Building-an-Open-World-Game) · [GDC: Procedural and Automation Techniques for Sunset Overdrive](https://www.gdcvault.com/play/1022216/Procedural-and-Automation-Techniques-for).

No protected artwork, geometry, textures or audio from any of these games has been copied.

## Prioritized review of actual SWIM city captures

The Varsity's recognizable frontage and road layout work well; North Avenue's driving view still has long uninterrupted empty curb/sidewalk intervals. Tech Tower's improved trees and brick facade have a stronger sense of place, but the campus walkways lack small objects and human scale. The Fox's recognizable sign and canopy are valuable anchors; its surrounding block still lacks varied street furniture and illuminating shopfronts. Druid Hills' leafy neighborhood silhouette is already distinctive, but this earlier overhead capture cannot validate curb-level detail. These are gaps observed in captures, not diagnoses of every city block.

| Priority | Gap | Next concrete improvement and acceptance test |
|---|---|---|
| 1 | Street furniture at eye level | Render existing mapped benches and bins where the actual road, building and pavement footprints permit; small original families, exact public point anchors, estimated appearance. Inspect at walking height and from normal road view, not only flyover. |
| 1 | Streetlights and the empty skyline wires create | Mapped lamp positions should look grounded and vary between ordinary mast-arm and pedestrian post-top forms. In dark scenes ensure lens illumination survives LOD and remains spatially tied to actual visible fixtures. Independently compare public photos before introducing estimated decorative overhead lines. |
| 1 | Alley/curb detail and wear | Use real public service alleys and driveway connections. Add understated original curb seams, storm grates, manhole covers, patched asphalt and road paint wear; where no feature was mapped, mark visual appearance as estimated (not surveyed). No new collision surfaces from a material pass. |
| 1 | Wayfinding and longitudinal visual rhythm | Preserve actual street geometry, intersection and mapped regulatory signs. Give each block recognizable anchors: street names, traffic poles, signs, building entrances and canopy; do not use repeating identical sign clusters. Verify camera readability without injecting map truth into perception. |
| 2 | Facade layering | At road level add plausible frames, awnings, recessed doors, sills and material changes, with landmark-specific details when sourced. Check neighboring buildings too; avoid painting an entire block with a single generic repeating facade. |
| 2 | Parked vehicles and everyday activity | Use public mapped parking geometry, choose plausible varied cars and delivery/transit scenes, avoid private plates or exact personal activity. Verify no parked vehicle overlaps active travel lanes, intersections, entrances or each other. |
| 2 | Neighborhood variation | Downtown should have taller, denser shopfronts and varied urban poles; Tech should read as campus via trees, plazas and pedestrian seating; Druid Hills through lower massing, tree canopy, lawns and distinct house forms. Keep geography and source relationships rather than copying the GTA editorial layout. |
| 3 | Lighting/time and weather | Make lamps, storefront windows, headlights and wet road reflections form a continuous night scene. Validate multiple daylight and dark camera angles and measure frame cost; an emissive lamp mesh alone does not illuminate the street. |
| 3 | Small ambient clutter | Use sparse, coherent layers of ordinary furnishings near public uses, rather than randomly scattering trash/props everywhere. Keep original geometry and source-vs-estimate labels and validate mobile object/draw-call budget. |

## Source-backed ordinary furniture pilot

The existing local ODbL scenery atlas (December 23, 2026) has 2,744 point street-furniture records across the imported region. Its previous scenery renderer handled only mapped street lamps (one vertical cylinder and box per fixture); the bench/bin source records already existed but were not drawn.

Within 700 m straight-line distance of four public pilot starts, independent catalog counts are:

| Public district | Benches | Waste baskets | Street lamps |
|---|---:|---:|---:|
| Georgia Tech / North Avenue | 40 | 7 | 5 |
| Varsity | 43 | 13 | 7 |
| Ponce City Market | 23 | 2 | 4 |
| Midtown | 25 | 11 | 3 |

These are source labels, not guaranteed renderable props. The pilot keeps mapped point coordinates, omits private/no-access or conflicting positions, checks building/road/parking/trunk overlap at the footprint corners, and samples actual pavement triangles before the terrain. A too steep support is rejected instead of moving the object. Bench shape, facing, material if unrecorded, and ordinary cylindrical basket are illustrative estimates. Lamp height uses a plausible tagged value when present; otherwise low post-top or taller arm models are estimated; a nearest-road bearing can orient an arm, not certify the original streetlight design. Lamps keep the existing emissive identity for cinematic lighting. Props are visual-only and instanced, not new collision objects or controller inputs.

The source extractor recognizes `highway=street_lamp`, but does **not** classify pole lines or `power=pole`, and the existing atlas contains no overhead utility-network layer. Therefore this pilot does not connect mapped lamps with invented wires, guess real utility routes, or imply exact pole/connection/voltage/ownership knowledge. If later reference photos clearly show ordinary overhead silhouettes on an appropriate public block, treat a sparse original decorative visual layer as estimated scene dressing, never as actual utility topology. Do not source private access/security details or critical network layouts.

An actual local Tech atlas geometry verification at 400 m accepted 29 bench, 4 bin and 1 lamp anchors and omitted 3 that failed geometry checks. This is a local sample, not the rendered district total. Browser evidence must separately demonstrate actual visible in-context furniture, appropriate dark-time lens behavior and no performance regression. The no-oracle rule and all ranked/Daily physics remain unchanged.

Reproduce tests with `node --test tests/atlanta-street-furniture.test.js tests/atlanta-scenery.test.js`. The real atlas test skips explicitly if the optional local data is absent.

### Actual local browser review

The full Tech Tower neighborhood view rendered 47 benches, six bins and five lamps; three mapped candidates were withheld. All furniture was consolidated into 14 shared instanced geometry/material batches. Eye-level views showed two original wooden-slat benches on the campus lawn, a mapped dark ribbed bin and a post-top lamp beside the public path. The lamp lens was visibly emissive in the existing local night cinematic mode; this is not yet an implemented streetlight light pool. A screen-center ray intersected the actual bin and lamp geometry. The bench capture visibly showed both benches, although its center ray passed between the bench geometry and hit a tree behind. No physical gameplay or sensor capability is inferred from the images. Frame-rate benchmarks and citywide night pools remain follow-up work.

## Bounded illustrative overhead-wire pilot

The photograph in the City of Atlanta Department of City Planning's [Auburn Avenue streetscape context, page 30](https://www.atlantaga.gov/home/showpublisheddocument/49465/637460442414070000#page=30) documents the visual presence of ordinary roadside poles and overhead silhouettes. The Atlanta Regional Commission's [AeroATL streetscape report, page 19](https://cdn.atlantaregional.org/wp-content/uploads/aeroatl-greenway-modelmile-crc.pdf#page=19) provides additional general visual context. These are public street-character references only; they are historical images, not inspections of present utility infrastructure. No photograph pixels or third-party geometry were copied.

The pilot uses only one independently selected ordinary public Auburn Avenue road geometry segment. It renders three original simple wooden poles and two short disconnected spans, each with two generic sagging cable silhouettes. Nothing is derived from `power=pole`, utility locations, network connections, ownership, specifications, or operational data; these generated silhouettes do not represent actual infrastructure. The public road name and road geometry establish streetscape context, not actual utility alignments. Clearance against actual road/pavement/building/parking and tree envelopes, plus local ground height, withholds a group entirely rather than forcing it through another object. Cables follow the verge, not across the carriageway or into a building. This is a visual clipping test, not an engineering clearance specification. The original visual models use two shared instanced batches and have no collision bodies, lights, map network or controller input.

The real local atlas geometry test certifies one bounded decorative group from existing public road/terrain/pavement data; synthetic negative tests reject road obstruction, raised terrain and tree crown intersection. Nothing loads utility data. This is a small art-direction illustration, not citywide power-network reconstruction. Future expansion should remain reference-directed and distinguish estimated decoration from mapped ordinary street features.

### Actual browser proof of the illustration

A short local full-world Auburn Avenue render with streamed tree geometry accepted one three-pole/two-span illustrative group after declining 15 other candidate placements. Three eye-level views show the original simple wooden poles and two sagging cable silhouettes appearing along the public street verge, separated visually from the road surface and facades. The free-camera inspector loaded Auburn Avenue while its preexisting neighborhood selector still showed the default Varsity label; this does not make the captured location Varsity. The selected **fictional** road-relative layout is now pinned, not re-chosen as the streaming center changes. The same pinned placement passed the real atlas clearance test and the synthetic test that moves the streaming center without moving the authored composition. It can disappear when a streamed region cannot safely accept it, never move to a different presumed utility location. This is a visual-only local prototype; no citywide utility data or operational claims.
