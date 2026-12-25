# Measured public pavement confidence screen

An ordinary road or sidewalk can be geometrically continuous and still sit far above the actual ground. Height queries against the same DEM that created the pavement cannot establish an independent match. This is a read-only CPU QA tool, not a new grade solver or an access/road-design assessment.

Run from the repository with the **existing local public Atlanta world/scenery tile stores** already available:

    node scripts/atlanta/run-public-surface-audit.mjs
    node scripts/atlanta/run-public-surface-audit.mjs north-path
    node --test tests/atlanta-ground-confidence.test.js

Output is one JSON record per named source grid. No network, browser, newly downloaded data, map/game changes, new paths, controller state or grade modifications. The source is the public 2018–19 USGS GA_Statewide_B2_2018 class-2 2m median ground observations (NAVD88 orthometric metres minus the existing 300m vertical origin); [public source metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list). Inputs use identical projected metre coordinates and units. The existing retained Midtown, North PATH and Redeemer public-street data modules record the source and filtered extent. North PATH is a corridor-filtered sample, not a complete 2m rectangle; the count is of available source rows, not the surveyed area.

## Confidence gates

- Use direct finite source observations only. Nodata, conflicting source heights, and samples without enough real same-surface neighbours are unsupported. No nearest-neighbour or DEM fallback may create a valid observation.
- Intersect the actual ordinary road surface triangles and the actual emitted sidewalk/walkway/brick/concrete triangles. The streamed renderer uses these same prepared road and sidewalk arrays. Junctions, structures, tunnels, service/other unreviewed roads, overlapping road/walk categories and distinct stacked levels are masked. Four probes 0.24m from each admitted point must stay in its one pavement category.
- Require directly sampled neighbours 2m apart on both coordinate axes in the same pavement category. Reject any adjacent source slope exceeding 20% for **confidence screening**, not as a road-design threshold. Report signed absolute source height error and local slope-residual separately, so a flat uniformly displaced road cannot pass. For independently identified expected public pavement, the optional caller-supplied expected-surface mask records missing/not-matching pavement. Never infer missing pavement solely from a land point.
- Cluster contiguous same-sign errors above 0.35m (at least six stable samples, at least 75% of supported cells including the immediate stable fringe). Opposite-signed samples remain separate. Require at least six stable cells and at least 50% stable/admitted before issuing even a limited screened-no-coherent-offset result. A conflict finding is reported even if the overall region's support is sparse. Report raw source, admitted, stable, rejected categories and physical witness mismatch.
- For the admitted visible surfaces, separately compare against the actual emitted road/pavement collision triangles within 0.035m. This confirms contact **at those samples**, not full scene ray occlusion or every wheel trajectory. Adjacent road/walk and pavement/land direct-cell pairs compare the modeled versus observed height step without interpolating source or treating land as pavement. Such 2m pairs are not exact curb-height surveys.
- “screened-no-coherent-offset” means that the sampled subset did not meet these diagnostic thresholds, **not** that the whole site is measured, safe, accessible, complete or even globally free of a defect. A sparse or unsupported site marks insufficient support rather than passing. Exterior photo/aerial confirmation, continuous source coverage across all joins, full physical/visual mesh checks and actual render/playtest still precede any geometry edit. This audit neither moves nor widens roads.

## Actual run at base 502b1bb (local public tiles)

| Existing source region | Direct observations | Admitted pavement | Stable | Road abs p90 | Walk abs p90 | Stable/admitted | Boundary pairs (>0.35m residual) | Screen |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Midtown | 8,095 | 1,473 | 979 | 0.673m | 0.302m | 66.5% | 497 (64) | Finding |
| North PATH | 1,961 | 495 | 324 | 0.340m | 0.315m | 65.5% | 196 (20) | Finding |
| Redeemer public street | 838 | 148 | 44 | 0.378m | 0.488m | 29.7% | 8 (1) | Insufficient support |

Zero admitted visible-vs-physical pavement mismatches (2,116 comparisons). Existing Midtown low Third Street cluster: 82 stable connected cells, median signed error −1.266m, p90 absolute 1.512m; not a proposed new patch. Separate Cherry Street NW public approach (ways 9270244 and 1118916319) near North Avenue: 23 stable connected cells, bounds x−762..−758 z−2485..−2471, median +0.500m, p90 0.590m, high confidence coherent offset. Direct nearby west land agrees within about ±0.05m while the existing road is +0.21 to +0.64m high, adjacent actual walk +0.46 to +0.62m high. The independent junction-only exploratory read (not admitted by the ordinary-road gate) shows a broad +0.43 to +0.80m discrepancy across that junction. Hence a small cosmetic curb or stand-alone Cherry approach lowering would be inappropriate; any future correction must reconcile all connecting public road/walk approaches, same-level source support and actual physical/visual continuity. No geometry correction is included.

The tests include uniformly offset but smooth terrain, a correct direct sampled plane, source nodata/missing pavement, conflicting source levels, overlapping road/walk and stacked road decks, unreviewed junctions, one-dimensional/sparse/abrupt source support, oppositely signed components, physical/visible top discrepancy and an observed road/walk boundary mismatch. They are synthetic geometric regression tests plus the actual local data run above, not proof of present-day real-world road engineering.
