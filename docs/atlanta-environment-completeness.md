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
