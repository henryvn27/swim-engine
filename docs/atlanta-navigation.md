# Atlanta navigation (local Beta)

SWIM and SWIM FSD use one shared Atlanta map. The city pilot is manual-only; the navigation UI provides human-visible map guidance, not control commands. The product goal is Tesla-inspired searchable destinations, map overview and eventually verified navigation and parking with era-appropriate driving sensors.

## Versioned source
The separate local ODbL directory is generated from the same Georgia OpenStreetMap snapshot as the physical world: `scripts/atlanta/extract-places.py`. Version 2 produced 12,792 named public destinations and 5,868 mapped parking features across the current metro rectangle. Public commercial/civic names and explicitly attached business-address tags are included; residential-only addresses, contributor metadata, contact details and private/no-access features are excluded. Names and availability can be incomplete or outdated. The catalog includes SHA-256 for the gzip artifact and decoded JSON, and its projection/origin/source must match the physical road database.

The search interface distinguishes a place's public label from a parking feature. A nearby parking marker is merely a candidate, not a statement about access, occupancy, assignment to a business or a detected open space. A future FSD parking maneuver must find and verify a space using its own simulated sensors; the public map never feeds a hidden pose, lane or slot into control.

Sources: [Tesla owner manual, Maps and Navigation](https://www.tesla.com/ownersmanual/model3/en_us/GUID-01F1A582-99D1-4933-B5FB-B2F0203FFE6F.html), [OSM amenities](https://wiki.openstreetmap.org/wiki/Key:amenity), [OSM mapped parking associations](https://wiki.openstreetmap.org/wiki/Tag:type%3Dprovides_feature), [OpenStreetMap attribution and license](https://www.openstreetmap.org/copyright). No Apple/Google proprietary map tiles or Tesla artwork copied. UI and routing code MIT, external database ODbL.

## Local status
The actual desktop and 390px touch browser tested public search, multiple nearby Starbucks branches, exact Ponce City Market and Varsity selections, source-backed map labels, modal closure and no motion while the map is open. The worker routes over directed OSM edges, respecting supported turn restrictions and refusing ambiguous start or arrival snaps. A real 3,021 m route from the Tech pilot start to the mapped Ponce City Market approach used 155 directed edges. Desktop and 390px touch both rendered the route, began guidance, preserved the paused position, reopened the map and cancelled guidance. Pancake Social shares the independently identified public-road approach at Ponce City Market. The bounded initial implementation supports routes up to 6 km; no automatic reroute, exact turn-by-turn, city autonomous driving or parking yet. No public deployment.

### Destination discovery and coverage audit

The map opens with nearby Coffee, Food, Gas, Charging, Groceries and Pharmacy shortcuts. Exact generic phrases match named OSM categories, then sort by distance from the simulated GPS fix. The same search supports “coffee near me”, “gas station”, “grocery store”, “EV charging” and names with or without apostrophes. These are straight-line distances, not calculated routes. The catalog does not establish opening hours, charger availability, parking assignment, or business completeness. Road labels are deduplicated and placed with space for each other, the UI panels and the map's destination markers.

The local version-2 directory audit at the public Georgia Tech/North Avenue pilot start used the existing route bounds and directed public-edge graph. Counts below are named map features in the catalog and within 6 km as the crow flies, not routes guaranteed to be reachable.

| Category | Named in catalog | Within 6 km |
|---|---:|---:|
| Coffee | 284 | 116 |
| Food | 2,677 | 820 |
| Gas | 466 | 73 |
| Charging | 63 | 13 |
| Groceries | 205 | 29 |
| Pharmacy | 89 | 18 |

Of twelve representative lookups (eleven distinct destinations), eight produced valid public-road routes: the Varsity (twice), Tesla charging (2,933 m), Publix (1,798 m), Walgreens Specialty Pharmacy (1,088 m), Ponce City Market and Pancake Social (3,021 m each), and Starbucks (1,252 m). Whistle Bistro, the nearest BP, the first McDonald's and Piedmont Park had no uniquely valid public-road approach from their existing POI annotations; these correctly remain unavailable rather than invent an entrance. The result is a coverage sample from one simulated start, not a metro-wide routing success rate.

Reproduce with the existing local atlas mounts: `node scripts/atlanta/audit-navigation-coverage.mjs`. Desktop and 390px touch browser flow: `ATLANTA_NAV_BASE=http://127.0.0.1:4477 node tests/atlanta-destination-browser.mjs`. The browser test verifies actual public-map category and name selection, route rendering, stationary car while mapping, guidance activation and cancellation. No autonomous city control changes are part of this work.
