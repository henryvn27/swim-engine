# Third Street NE reviewed directional stop bars

Two existing OSM stops on Third Street NE (way 9246349) were missing visible transverse bars in the world. The generic fan stop-line painter implements one-way incoming arms only, so these explicit directional two-way controls are not painted. No general regulatory or traffic-control behavior is changed in this patch.

Two public Fulton County 2023/2024 Pictometry orthophoto exports (EPSG26916, 60m square at 600px) independently show both bars. Sources: [2024](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer) layer 3 and [2023](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2023_NAIP/MapServer) layer 4. Visual facts only; no reference imagery redistributed.

- East approach node 9561221610, direction backward, junction12408544652, approximate repeatedly observed bar x104.93, z -2752.02 to -2748.72 (3.3m). Existing logical center is slightly offset from the observed centerline. Only 2.1m span is represented on the existing inbound lane, not across center.
- West approach node 9561221611, direction forward, junction8082786908, x66.06, observed z -2750.42 to -2747.42 (about3.0m). Existing road edge underestimates actual pavement. Only 1.9m span is represented, before the existing curb and on the correct inbound lane.
- No lane width, legal lanes, stop position, traffic control phase, route, curb, road geometry, terrain, or collision changes. These are partial source-photo matches, not exact surveyed or full-width markings. Other ambiguous or unsupported stop bars remain unchanged.
- Both source directions and positions checked, exact source road and receiving fan IDs, same-level only. Full area coverage against actual strip/fan triangles at grade; reject overlapping road or existing paint and missing support. Rendered paint projects onto triangle planes +0.026m.

CPU gate: 9/9 focused tests, 12 actual triangles, all 792 dense physical triangle probes supported, max bias from +0.026m is 0.000000954m. Same baseline vs candidate shared road mesh SHA256 1a99e473a1caa01602dfe0c4020daa942e63e63ce637a8f6dc8177ec05b8b418; existing mark hash 21161373a5f5d91845ebc6dad3b9402cb96a6c35469b860d2f45096cd841f761 (79 marks); raw controls hash 269fe9b943ec1e9e16260d4e59b4c25c7e713a730e318bd1d64aa839bb34a8b3; roads hash 2ee2cfc38262728dd2c67bd3941ca723de63997ee23119ee3dff054061d0fefd.

Visual release gate pending matched actual street and overhead proof. Reject if disconnected-looking or misleading due residual width deficit.
