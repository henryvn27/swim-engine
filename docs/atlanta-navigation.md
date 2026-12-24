# Atlanta navigation (local Beta)

SWIM and SWIM FSD use one shared Atlanta map. The city pilot is manual-only; the navigation UI provides human-visible map guidance, not control commands. The product goal is Tesla-inspired searchable destinations, map overview and eventually verified navigation and parking with era-appropriate driving sensors.

## Versioned source
The separate local ODbL directory is generated from the same Georgia OpenStreetMap snapshot as the physical world: `scripts/atlanta/extract-places.py`. Version 2 produced 12,792 named public destinations and 5,868 mapped parking features across the current metro rectangle. Public commercial/civic names and explicitly attached business-address tags are included; residential-only addresses, contributor metadata, contact details and private/no-access features are excluded. Names and availability can be incomplete or outdated. The catalog includes SHA-256 for the gzip artifact and decoded JSON, and its projection/origin/source must match the physical road database.

The search interface distinguishes a place's public label from a parking feature. A nearby parking marker is merely a candidate, not a statement about access, occupancy, assignment to a business or a detected open space. A future FSD parking maneuver must find and verify a space using its own simulated sensors; the public map never feeds a hidden pose, lane or slot into control.

Sources: [Tesla owner manual, Maps and Navigation](https://www.tesla.com/ownersmanual/model3/en_us/GUID-01F1A582-99D1-4933-B5FB-B2F0203FFE6F.html), [OSM amenities](https://wiki.openstreetmap.org/wiki/Key:amenity), [OSM mapped parking associations](https://wiki.openstreetmap.org/wiki/Tag:type%3Dprovides_feature), [OpenStreetMap attribution and license](https://www.openstreetmap.org/copyright). No Apple/Google proprietary map tiles or Tesla artwork copied. UI and routing code MIT, external database ODbL.

## Local status
The actual desktop and 390px touch browser tested public search, multiple nearby Starbucks branches, exact Ponce City Market and Varsity selections, source-backed map labels, modal closure and no motion while the map is open. Route-planning phase in progress; no public deployment.
