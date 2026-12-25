# Exact direct-source junction coverage and unchanged terminal gate

The [public pavement confidence screen](atlanta-public-surface-confidence.md) finds coherent elevation offsets, but a small local correction can simply move the discontinuity to a new edge. This second offline CPU diagnostic is a precondition screen, not a grade repair, road engineering assessment or evidence of actual access.

    node --test tests/atlanta-junction-source-area.test.js
    node scripts/atlanta/run-junction-source-area-audit.mjs

The latter uses the pre-existing local public Atlanta world/scenery tile stores and North PATH retained class-2 2m ground medians (2018–19 USGS GA_Statewide_B2_2018, same local projected coordinates, NAVD88 minus 300m). No new download, browser, network, product geometry, controller, collision or route changes.

## Exact surface support

Build the source's two piecewise-linear triangles per 2m grid cell. Each must have its three direct measured finite vertices, no conflicting heights and plausible local slope (20% default as a conservative confidence filter, **not a design or accessibility limit**). Missing source triangles are left unsupported; never substitute an interpolated coarse DEM or extrapolate.

For every projected emitted road/walk/ground triangle in the explicit component inventory, intersect it analytically with the supported source triangles. Sum intersection polygon areas. Signed height difference is affine over each intersection, so extrema are exactly at clipped polygon vertices; triangulation gives the area-weighted mean. Numerical area tolerance is 1e-6 square metres. This detects unsupported sub-triangle areas even when a coarse sample grid happened to miss them. Supply same-level surface groups separately; do not count stacked geometry as a single support proof. Only replace actual public road, walk and terrain supported by current aerial/photo context as well as independent old measurements.

Also independently clip each *unchanged outer terminal cross-section* against those source triangles. Union covered line intervals, including shared cell/diagonal edges once. A terminal must have full geometric support and old elevation within 0.12m of the independent source plane along its entire length; otherwise expand the source-supported component or hold. This is a conservative screening tolerance, not authorizing an arbitrary transition. A caller supplies the complete expected component/terminal inventory, and missing expected parts explicitly block the result. A positive geometric pre-gate is only eligibility for further QA, not an automatic edit.

Proposed physical/visual correction method when a full public junction passes:
1. Lock an independent source-confirmed same-level junction plus every intersecting approach and linked measured public sidewalk/land region, excluding bridges, tunnels, multilayer crossings and unreconciled adjacent private/service features.
2. Confirm exact supported area of all affected road/walk/land surfaces and compare the unchanged terminal boundaries; if any are unsupported or incompatible, do not change the component.
3. Solve a single compatible observed road elevation field across the junction and shared mouth vertices with constrained common boundary values. Preserve mapped width, lane geometry and road crown wherever source-compatible. Don't flatten a real slope or force a fixed taper into unobserved territory.
4. Regenerate road-adjacent curb, sidewalk, public verge and ground clip from those same revised road vertices and measured support using the existing shared collision/visual pipeline, preserving true curb height where independently known. Never use one artificial decorative surface to conceal a conflicting physical surface.
5. Recheck exact shared edges, independent source error, approach smoothness, physical-vs-render triangles, no new overlaps/holes, unchanged unrelated geometry, and actual drive/visual tests under the existing release gate. A supported field alone does not verify a present-day curb profile, road accessibility or safe driving.

## Actual independent result at base 7b341bd

Cherry Street NW junction 69259150 connects North Avenue in both directions. The diagnostic below uses the actual current emitted road junction plus its three ~25m approach inventories. This is explicitly the road-only pre-gate; it already fails before any adjacent sidewalk/land edit can be considered.

| Part | Horizontal area | Direct source-supported area | Fraction | Mean signed model height error | Maximum error |
|---|---:|---:|---:|---:|---:|
| Junction | 348.652m² | 327.751m² | 94.0% | +0.584m | 0.804m |
| Cherry way1118916319 | 55.455m² | 55.455m² | 100% | +0.554m | 0.708m |
| North Avenue west way72879847 | 347.706m² | 347.706m² | 100% | +0.252m | 0.467m |
| North Avenue east way303454543 | 391.990m² | 0 | 0% | Unknown | Unknown |

The exact west unchanged terminal spans 14.665m and is fully supported, but the old elevation is up to 0.227m incompatible. The south Cherry terminal spans 6.3m, fully supported, but up to 0.523m incompatible. East approach's 14.640m terminal has no coverage. All three fail unchanged terminal admission.

Positive-control source geometry: three contiguous ordinary Cherry way9270244 road pieces have 81.572m² of 100% exact supported area (112 intersection subpolygons), actual source slope up to 9.6%, mean prior road +0.332m, observed height residual +0.235 to +0.480m. Crucially, both unchanged 6.3m terminal sections are fully observed but fail elevation compatibility (max 0.370m and 0.480m). An exploratory exact clip of its bounded 14×13m surrounding actual public context shows only 1.937/41.686m² walk area support and 104/181.716m² land support; this is not a full street repair scope either. The source-aligned land within that support has mean signed error below 1mm and maximum 0.058m. Moving it with the high road would degrade measured ground.

Conclusion: **hold the whole Cherry/North grade correction; never lower only its measured arm or hide the resulting seam.** The bounded existing data don't support a complete continuous replacement. Nine synthetic area/terminal tests cover direct known area, half-cell nodata, unobserved adjacent area, conflicting/steep source, partly supported terminal, fully supported but vertically incompatible terminal, exact shared diagonal union, entire component admission and missing expected inventory. Combined first-stage and second-stage focused suite 20/20 passed. No source or map geometry changes.
