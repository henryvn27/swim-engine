# Optional desktop procedural flat roof finish pilot

Public [Fulton County 2024 orthophoto service](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer) reference imagery retained for Technology Square (including the original business-school and bookstore) shows broad flat membrane surfaces, large sheet seams and restrained varied weathering. Generic flat building roofs previously inherited the same 12 narrow stripes per 2m repeat as other roof forms. This pilot supplies a **generic visual estimate**, not a specific surveyed roof membrane type, exact seam layout, access/equipment detail or distributed imagery. No photo pixels are used.

Only optional desktop materials mode with the explicit parameter `?graphics=materials&flatRoofs=1` selects the new finish. The ordinary default, regular materials mode without the flag, coarse-pointer/mobile, custom landmark materials, shaped or unsupported non-flat roof forms, open/roof-only volumes, parking/industrial/residential types, and explicitly incompatible roof material tags keep their previous finish. For existing generic office/retail/hospitality/institutional bodies with a **resolved flat roof and existing extrusion cap**, one additional shared 128² color/bump texture pair makes an original 8m pattern of 2m membrane strips, long staggered laps and mild tonal/grain variation. Existing roof color stays identical, prior broad albedo preserved, relief reduced to shallow seams. No new geometry, source roof elevations, collision, windows, accessibility, geographic claims, or roof objects.

## Actual CPU comparison on base 4ec1df7

Matched existing Tech Square public tile sample. Both builder runs use the exact same district, selected existing building volumes and actual physical region. Generic triangles sorted by world-local position, normal and color hash; nonroof finish/UV and other landmark/window mesh attributes compared separately. All collider typed buffers retained. Independent focused fixture checks pitched/fallback/elevated/parking/incompatible materials retain old finish/UV and only eligible cap uses the new meter-based texture.

| Measure | Baseline | Explicit desktop pilot |
|---|---:|---:|
| Buildings / landmarks | 353 / 29 | 353 / 29 |
| Generic triangles | 19,766 | 19,766 |
| Generic material/draw batches | 41 | 45 |
| Shared generic color texture finishes | 7 | 8 |
| Additional geometry | 0 | 0 |
| Selected flat cap triangles | 0 | 937 |
| Instance count | 8,722 | 8,722 |

Identical sorted generic triangle position/normal/color SHA-256 `db5a4f45cb6eb49e68af0a1e7a36fcb150d7a69693a5a3484b5cb72b2880131b`, identical nonroof UV/finish SHA, identical unrelated landmark/window attribute SHA, and identical actual collider buffer SHA `04f8f907a9f0be99c0dc22a7cd1c66b64468c69499076cbd07e2047c697ad259`. The additional four batches are distinct existing roof colors that now split from the previous finish; there is one shared 128² RGBA color and one shared bump map (~128KiB raw total; ~171KiB including mip levels before driver overhead). Generic old roofs and selected membrane roofs both retain the existing mesh topology.

20 focused tests pass (new selection/material/geometry invariance, existing material, roof and staged building tests). Actual matched desktop render remains pending: this source/CPU checkpoint does not claim a visual win, does not modify the default or mobile renderer, and is not a release.
