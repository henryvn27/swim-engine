# Generic flat roof cap reuse

The generic flat-body renderer previously extruded a closed wall-colored top, then triangulated an identical footprint again and raised the roof-colored plane 0.075m above the shell. This redundant overlay extended the existing height envelope and left an unsupported roof edge. Reuse the existing upward extrusion cap triangles instead, assign them the existing roof finish, retain all wall/underside vertices and attributes, and eliminate the duplicate overlay. The source footprint/courtyards, wall plane, windows, estimated or mapped overall height, and existing material batches remain unchanged. Pitched and custom landmark paths are unchanged.

Matched CPU audit on actual source-resolved explicit public nonresidential generic footprints in four 1.3km-square commercial samples: 137/140 flat, all137 original duplicate caps were 0.074997–0.075001m above shell top; candidate 137/137 exact wall/underside attributes after renderer meter-UV transform and 137/137 exact original roof XZ vertex sets and roof UVs. Candidate top cap upward normals and exact existing height verified. The original roof and shell material batch-key counts are unchanged. No source imagery, private data or new facade claims.

| Region | Flat shells | Original triangles | Candidate triangles | Material batches |
| --- | ---: | ---: | ---: | ---: |
| Midtown | 48 | 2612 | 2128 | 18 → 18 |
| Downtown | 15 | 1045 | 848 | 9 → 9 |
| Decatur commercial | 25 | 775 | 640 | 12 → 12 |
| East Atlanta commercial | 49 | 1401 | 1160 | 10 → 10 |
| Total | 137 | 5833 | 4776 | unchanged |

1,057 hidden duplicate triangles removed (18.1% of these flat shells; not total scene geometry). Ten alternating-order warmed CPU shell/roof/UV generation passes on the exact four source samples gave per-region median before/after 1.716/1.405ms, .534/.449ms, .384/.383ms, .798/.541ms. This bounded isolated construction benchmark is not an end-to-end FPS claim. The helper copies contiguous original attribute runs into the two existing material surfaces.

35/35 focused roof, style, facade material, vertical-envelope, foundation and volume tests pass. A courtyard fixture verifies exact original perimeter/holes, upward normals, exact wall/underside position/normal/UV values, true top height, unchanged world UV mapping, and abstention for unsupported indexed geometry. Actual browser visual acceptance is pending.

## Actual matched exterior review

Exact candidate 9d2a643 versus original renderer module, sequential Chromium neighborhood scenes at 1280×800, same source district and 1,212 buildings, same material/day and matched camera positions; zero page errors. Four valid contexts (two ordinary generic brick/white retail facades, close street and elevated roof view each) show the former thin dark/bright edge strip gone, roof finish meeting the facade without detached trim or roof gap. Window positions, visible material pattern and surrounding ground are unchanged. A matched eave crop retains the actual before/after edge; full images remain local private QA evidence. Pixels changed by >10 channel levels in only 0.47–1.31% of each matched frame, consistent with the narrowly visible roof-edge change (not a perceptual quality metric). No new visible roof/facade artifact identified, no custom architectural claim.

## Integrated actual district mesh comparison

On isolated integration 6692f18 from current 3cb1f3c, actual source neighborhood building renderer produced the same 1,212-building count. Exact merged nonroof wall triangle comparison removed 5,253 original upward top triangles (105,387→100,134), zero non-top triangles or modified retained attributes. Roof triangles remained 39,792: 34,539 exact unchanged, 3,887 same triangles lowered .075m (max Float32 residual .0000123m, identical normals/UV), and 1,366 flat triangles with a different internal diagonal from ShapeGeometry versus the original extrusion cap. The latter match material/height group, XZ+UV vertex sets and projected boundary edge multisets across 377 groups, with zero total projected area difference per group. All 8,562 window instance matrices/colors and 17 unrelated/landmark meshes/transforms/attributes hash-identical. Thus only redundant flat caps and their roof surface elevation/partition changed; no retained wall, window, custom or pitched geometry changed. Actual matched visual proof remains the earlier verified specific revision; source patch unchanged.
