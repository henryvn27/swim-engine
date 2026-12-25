# Measured ordinary same-level pavement: verified discrepancies, hold

Three bounded source checks establish a repeated simulation-grade limitation, not a visual-only texture fault. The current terrain/roads use a coarse bare-earth DEM. Local mapped road geometry has source topology but estimated elevation. In the existing ordinary parking solver a service-road height anchor blends into the coarse terrain in only 2.1m; this can produce a visually and physically steep artificial ridge when these two approximations disagree.

## Public reference and scope

Independent bounded ordinary public surface checks used [USGS 2018/19 Georgia 3DEP class-2 ground metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list) on documented NAVD88 datum, current public OSM footprints, and [Fulton 2024 public orthophoto service](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer) only to check ordinary open paved footprint continuity. Aerial images and raw source coordinates/points are not bundled. Class-2 historical elevations do not establish surveyed current road or access conditions. Crops did not exceed 100m per side, each was below 20MB. No private/access-controlled or structure-engineering detail is inferred.

| Ordinary simulation surface check | Source support and observed discrepancy |
| --- | --- |
| Lower roadway, separate-level crossing retained | 6,513 ground returns, 76.2% grid coverage; supported exposed simulated grade +2.17–3.42m above historical source, neighboring continuation +2.02–2.08m. Occluded spans and approach joins remain unresolved. The earlier sky artifact was an off-ground QA viewpoint, a separate issue. |
| Larger public surface parking | 4,114 ground returns, 79.4% grid coverage. Actual renderer ray normals and CPU profiles confirm the visible sawtooth is from the paved mesh, not texture/terrain. Simulated cross-slope peaks .716 rise/run vs sampled historical cross-sections .075–.175 over 2m. The two mapped approximate aisle grades are +1.154–1.913m and +.849–1.591m above supported source centers. |
| Independently selected smaller 389m² public lot | 1,107 ground returns; 92.7% of lot interior cells supported and all 7 simulated road centers have independent source support. Road grade initially matched its own coarse DEM within .131m, but actual measured source residuals remain +.212–.655m (median+.558m). The 2024 public aerial confirms ordinary continuous paving, not source height. |

The third check matters: agreement with the same coarse DEM used to generate road geometry is not independent validation. A terrain-only cut, local ramp widening, or fitting the lot to incorrect existing road heights would conceal visible ridges without resolving the source contradiction. Existing ordinary shared roads and physical plateaus remain unchanged pending a separately validated joint correction. The existing measured site-ground integrations and verified distinct-level geometry are not modified.

## General pipeline strategy

1. Ingest bounded authorized public measured grade patches offline, retaining source datum, acquisition date, support count/spread/nodata and coarse-vs-measured provenance. Independently compare ordinary visible footprint persistence with newer public reference imagery; do not imply current surveyed geometry.
2. Group same-level ordinary public road, lot and pedestrian surface constraints only through existing mapped geometry and relative-layer tags. Keep unrelated and grade-separated surfaces distinct. Do not infer access or create route links.
3. Estimate continuous surface grades from spatially distributed supported class-2 observations. Use held-out spatial cells and compare slope and residual distributions. Reject occluded, high-spread, contradictory or temporal mismatch cases; do not replace nodata with guessed flat ground.
4. Compare existing road/lot anchor levels independently, require supported surrounding grade and continuous approach boundary before applying any joint correction. When source and current anchors conflict, withhold the affected connected grade candidate; cosmetic smoothing is not evidence.
5. Build one conforming shared mesh interface for the accepted ordinary surface, preserving exact mapped plan boundaries, compatible road/lot/ground vertex heights, and all different-level surfaces. Tests must cover edge equality, no buried/unsupported faces, ordinary simulated wheel contacts, and matched actual renderer street/elevated frames. Apply narrowly and stage bounded computational work.

This is a simulation data-quality proposal, not a released pavement modification. Both audited parking surfaces and the earlier roadway remain held. Existing source-ground and independent aerial evidence are retained privately as aggregate QA logs, not distributed.
