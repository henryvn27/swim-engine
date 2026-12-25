# Atlanta world: realism and perception coverage

This checklist is shared by SWIM and SWIM FSD; a scene feature is not automatically a working perception capability. Release status refers to the actual browser game, not a development snapshot. Keep AP-era historical assistance behavior separate from future city-driving experiments.

| Environment gap | World representation | Sensor / simulation verification |
| --- | --- | --- |
| Regulatory speed limits | Display mapped, explicitly tagged road speed limits with readable signs; label unknown values as estimates only in development data. Source-backed standard sign appearance and placement. | Render real signs in camera frames; later test reading a visible sign versus a hidden, occluded, contradictory or temporary sign. No direct map-speed injection into perception. |
| Intersections | Coherent lane connections, poles, signals, crosswalks, turn markings, street-name signs, and reasonable public streetscape. Distinguish mapped control from inferred layout. | Test actual visibility across camera angles, changing signal states, occluded/ambiguous lights, and turning geometry. Control state must be observed from sensors when evaluating autonomous behavior. |
| Temporary work zones | Realistic cones, temporary signs, barricades and lane taper; shared visible and physical obstacle geometry. | Test visible cones/barricades among ordinary traffic, partial occlusion, rain/night, false positives and genuine avoidance or appropriate stop. Scenarios can place objects but cannot give control their positions. |
| Pedestrians and traffic direction | Generic non-identifiable pedestrians, crosswalks and ordinary work-zone traffic-director animations. | Later-version research: visual detection and gesture interpretation with uncertainty, actual closed-world simulated movement, clearly documented false-negative/ambiguity cases. No claim historical AP1/AP2/AP3 city automation. |
| Transit | Source-backed MARTA public rail alignments, stations, bridges, and buses with original recognizable exterior vehicle geometry; actual published schedule data where permitted, dated and attribution-aware. | Validate public route/direction and schedule against source, animate physical transit with visible motion, avoid invented arrivals or private access data. Shared renderer/sensors observe vehicles and structures as scene objects. |
| Streetscape and land use | Mapped parks, water, sidewalk continuity, distinct species and natural crown shapes, varied building materials, street-level facade detail, utility/rail structures and roadside furnishings. | Verify actual drive views, physical surface joins, clearance, night rendering and phone/desktop performance; visual quality is not sensor validation. |

## Verification ladder

1. Source audit: identify public data, tagged values versus estimates, dates and redistribution terms.
2. Shared world geometry and collision behavior: render the feature in the real district from multiple relevant public-road angles; check physical continuity and ordinary operation.
3. Simulated sensors: record actual camera/radar/ultrasonic observations, with positive and negative cases. Test without giving controller actor arrays, exact positions, privileged traffic-light phase, lane geometry or scenario identities.
4. Controller only when appropriate to the selected historical/version scope: use bounded measured evidence; reject contradictions, demonstrate expected maneuvers and safe handoff separately.
5. Regression: normal traffic, occlusion, wet/night conditions, viewport/performance and no unintended changes to ranked/Daily. Retain representative failures rather than treating every abort as a pass.

AP1/AP2 remain historical driver assistance, and AP3 targets 2018 highway navigation. City driving, pedestrian-director interpretation and a full modern FSD capability are future independent simulation milestones, not current production claims. This is an independent educational browser simulator, never a real-vehicle controller.

## Street-level detail audit (added December 24, 2026)

Do not wait for a player to find defects. For each representative street block, review two or three public images from distinct angles, then compare the whole in-game scene at street level. Expand geographically and by scene type. Source-backed location/geometry and estimated styling must remain distinguishable; no private addresses, identifiable people, protected imagery or unauthorized logos.

| Detail class | What to check proactively |
| --- | --- |
| Street wear | Subtle patched asphalt, repaired utility cuts, cracks/pothole-like visual texture, worn but readable lane lines, faded turn arrows and crosswalks, no fabricated surveyed defects. Use deterministic local materials and preserve physical road behavior unless an explicit separate gameplay task changes it. |
| Boundaries and streetscape | Actual mapped fences and walls where present, correct material/height category when recorded, sidewalks and curb ramps, poles, mailboxes, bus stop furniture, litter bins, bollards, curbside plants, storm drains, manholes, parking meters where documented. |
| Activity and vehicles | Plausible variety of vehicle exterior types and colors; vehicles parked in mapped public parking geometry where there is room, loading/delivery activity and ordinary transit. No private license plates or live individual locations. |
| Emergency-service scenery | Publicly mapped fire station exterior massing and recognizable original ambulance/fire-engine vehicle designs, not operational details or invented emergency responses. Distinguish source-backed exterior styling from interactive fictional scenes. |
| Surface detail | Original, generic wall weathering and graffiti-style marks in plausible public contexts; no copying private or copyrighted artwork, no graffiti at unverified exact locations, avoid excessive visual clutter. |
| Road geometry | Traffic signals, street signs, crosswalks, readable regulatory markings, properly connected driveways, physically continuous curbs, accurate broad bridges and rail silhouettes. |
| Trees/green spaces | Distinct species profiles, trunk/canopy proportions, understory and hedges, grounded root zones, grass/soil/green-space boundaries, gaps and overhangs consistent with real photos. |
| Time and weather | Day, sunset and night, streetlight placement and visible illumination, headlight and wet-road appearance; verify visual confidence separately from sensor capability. |

Run this audit as a recurring QA step for every block, record missing classes and test at least one ordinary user drive before reporting the scene polished.

### Reference-driven world dressing: lessons from GTA

Read the direct [EDGE interview with GTA V art director Aaron Garbut](https://www.gamesradar.com/games/grand-theft-auto/the-making-of-gta-5-how-the-gta-6-predecessor-helped-rockstar-pave-the-way-for-its-return-to-vice-city-with-jason-and-lucia/) and [Dan Houser's direct 2013 interview](https://www.theguardian.com/technology/2013/sep/17/grand-theft-auto-5-gta-dan-houser-interview). Their described approach treats the environment itself as a design element, protects neighborhood character, builds visual depth at multiple scales, and makes ordinary city activity visible independently of the player. Night lighting and distant silhouettes matter as much as near-field models. This is an inference for SWIM art direction, not copying Rockstar assets or exact content.

SWIM should *not* compress Atlanta's geography as Los Santos compresses Los Angeles. Keep real public topology and proportions, then layer regional environmental character over that structure. Start by mapping visible streetlight and utility-pole features where public data supports them. Add plausible ordinary overhead wire silhouettes, pole styles, street furniture, retaining/fence details, varied road aging, landscaping and parked vehicle activity only when the block's reference character supports them. Do not present illustrative wiring as an actual utility network, infer private/security details, or draw wires through buildings or across physically implausible clearances. Verify at daytime, twilight, night and ground-level driving viewpoints; reduce detail beyond visible distances and measure GPU/CPU impact.

### Source-coverage gap audit (four representative 400 m public district crops)

December 2026 snapshot, unique source ways/features having at least one point inside each circular crop. Counts include service roads and other mapped features; they are not a percent of legally posted streets or a complete asset inventory.

| Crop | OSM road ways | Explicit maxspeed tag | Mapped signal points | Mapped crossings | Mapped lamp points | Mapped parking features |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Tech Square | 359 | 33 | 15 | 157 | 2 | 124 |
| Midtown Peachtree | 271 | 28 | 16 | 182 | 0 | 124 |
| Ponce City Market | 233 | 29 | 6 | 107 | 4 | 47 |
| Downtown | 251 | 12 | 18 | 191 | 1 | 38 |

OSM is not enough for convincing light density or verified posted speed signs: absence of a tag is not absence of a physical object. The city's [StreetCenterline layer](https://gis.atlantaga.gov/dpcd/rest/services/OpenDataService1/FeatureServer/33) exposes speed, roadway width, lanes and jurisdiction; its public query returned 77,094 records, 74,100 with a non-null speed field (including unknown zero and potentially stale records). The [city-owned streetlight layer](https://services5.arcgis.com/5RxyIIJ9boPdptdo/ArcGIS/rest/services/COA_Street_lights/FeatureServer) is another potential source. Check data age, jurisdiction, actual posted signs, current authoritative information and redistribution permission before incorporating; do not infer current legal speed from old attributes. Do not publish raw unlicensed city data or portray illustrative lamps as surveyed assets. Initial local pilots use the existing authorized OSM source and explicitly estimated visual details. 
