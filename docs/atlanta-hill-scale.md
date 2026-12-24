# Historic Hill — dimensional and relative-scale audit

This is a reproducible geometric audit, not a survey. The source OSM polygons are projected into local UTM-based metre coordinates and the models use their original positions, orientation and unit scale. The game terrain uses the public USGS bare-earth data resampled at 20 m in this area; it cannot resolve individual steps, ramps, or retaining walls. All heights below without a measured architectural source are provisional visual/floor-count estimates with deliberately broad plausibility ranges, not statistical confidence intervals.

## Source dimensions and comparative masses

Public authoritative sources: [GT Academic Building archival 130 × 120 ft, four stories above basement](https://exhibit-archive.library.gatech.edu/gtbuildings/gtanno189899-139.htm); [GT archive French building 150 × 70 ft and three stories](https://exhibit-archive.library.gatech.edu/gtbuildings/french/growth.htm); [GT archive Lyman Hall T-shaped, two stories above full basement, ~5,600 ft² each floor](https://exhibit-archive.library.gatech.edu/gtbuildings/gtanno190506-94a.htm); [2023 GT Campus Historic Preservation Update, current exterior photographs and NPS architectural record](https://facilities.gatech.edu/sites/default/files/2024-07/2023%20GT%20Campus%20Historic%20Preservation%20Update_Final%20Report%20with%20Appendices.pdf), especially pp. 176–188 and 246–250. The modern polygons include projections/extensions and are retained rather than shrinking them to historic plans.

| Building, OSM way | Mapped OSM frame width × depth (m) | Footprint area (m²) | Modeled max height (m) | Provisional plausible height (m) | Height basis |
|---|---:|---:|---:|---:|---|
| Tech Tower, 42706709 | 40.62 × 40.64 | 1087 | 32.20 | 29–36 | Historic 39.62 × 36.58 m body, four above basement, seven-story tower and sloped roof; vendor's present-day letter height 1.219 m is measured |
| Bradley, 42706705 | 30.27 × 16.63 | 424 | 4.95 | 4–6 | Low modernist flat-roof addition, preservation exterior and present-day county aerial |
| Carnegie, 42706710 | 22.28 × 26.25 | 465 | 11.10 | 9.5–12.5 | Two-story monumental portico above raised basement, stair and parapet; frontal image proportions and exterior |
| French, 42706702 | 47.92 × 25.61 | 1114 | 11.96 | 11–15 | Historic 45.72 × 21.34 m mill, three stories; actual rear extensions seen in aerial |
| Lyman, 42706703 | 22.10 × 34.84 | 586 | 12.64 | 11.5–14 | T-shaped two-story laboratory above full basement; 520 m² historic floor plan vs 586 m² modern footprint; frontal pediment proportions |
| Savant, 42830543 | 25.51 × 28.54 | 728 | 14.39 | 13–17 | Three stories, broad low hipped roof and light center; two present-day preservation elevations |
| Swann, 42830610 | 18.64 × 47.85 | 750 | 13.77 | 12–16 | Three-story long volume, two-story east portico and shallow hipped roof |
| Chapin, 42830641 | 29.54 × 16.01 | 305 | 10.63 | 9–12 | Two stories, hipped west main roof and narrower low east wing |
| Holland, 42706690 | 56.89 × 31.84 | 1270 | 20.00 (stack); 9.00 (gable) | Stack 16–30; plant 7–11 | Two preservation exterior views and current aerial; precise stack height/base not verified |

The original Tech Tower base width differs +2.5% from its historic plan, depth +11.1%; French width +4.8%, depth +20.0%. Widths are close; later rear projections are visible in the mapped roofs. Lyman modern polygon area differs +12.6% from its historic floor area. The near meshes have physical unit scale (1 metre per world unit) and retain true center locations and footprint bounds. Height ranges are not independently measured. More exact roof heights need public lidar/photogrammetry or surveyed plans. Ground contours and trees are not independent roof measurements.

## Entrance grade audit and local anchoring proposal

The previous center-of-footprint anchor for every building can bury doors on a hill even when model proportions are correct. Samples from the actual game terrain before the exceptional Varsity-only grade correction:

| Building | Center DEM (m above datum) | Photographed entrance/stair-toe DEM (m) | Difference |
|---|---:|---:|---:|
| Tech Tower | 300.29 | 300.91 | +0.62 |
| Bradley | 298.95 | 298.23 | −0.72 |
| Carnegie | 298.28 | 298.42 | +0.15 |
| French | 297.01 | 298.16 | +1.15 |
| Lyman Hall | 294.49 | 296.20 | +1.71 |
| Savant | 299.69 | 299.59 | −0.11 |
| Swann | 298.95 | 298.73 | −0.22 |
| Chapin | 298.47 | 298.61 | +0.14 |
| Holland | 293.05 | 294.27 | +1.23 (south machinery opening, not verified pedestrian access) |

Four source-backed photographed steps have explicit local approach anchors in `atlanta-hill-scale.js`. Shared site-grade code should take `hillApproachBase(id,frame,elev) ?? existingBase` for those four only; no other building or terrain is modified. This shifts French/Lyman *up* by their actual interpolated stair-toe grade, Bradley *down* and Carnegie slightly up, keeping the modeled stair bottom near local ground. The existing perimeter foundation fills from that base down to terrain. Exact approach grading and ramps still require integrated human-scale viewing. Tech Tower/Holland are not automatically shifted because their entrance geometry/approaches have not yet been matched. Three other surveyed points have differences smaller than 0.25 m on this coarse interpolated terrain and do not warrant changing their anchors yet.

Scale QA uses actual OSM footprints, current model bounds, shared terrain interpolation and archival dimensions, not screenshot-normalized views. A single shared-scale browser street-level comparison and overhead block review remain necessary before claiming visual proportions match the source.

## Measured lidar follow-up — revised models

The original table above records **before** measurements for comparison; the following measured targets supersede its provisional height estimates. [NOAA/USGS statewide lidar acquisition and class metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list) documents winter 2018/spring 2019 acquisition, building class 6 and bare earth class 2, and NAVD88 orthometric metres (GEOID12B/EPSG:5703). EPT horizontal CRS EPSG:3857 is explicitly reprojected to EPSG:26916, then localized with the same public game origin (741952.0104808517, 3737391.3601162923); x=east, z=south. EPT metadata does not explicitly carry vertical CRS; source project metadata and agreement with the existing USGS ground data support use of NAVD88 m. Acquisition is not a current survey; source classification can mix trees/edge leakage, and changes since 2019 remain possible.

Run once, with isolated dependencies:

```sh
python scripts/atlanta/audit-lidar-heights.py --output /tmp/hill-metrics.json --ground-output /tmp/hill-ground.json
```

The reusable procedure selects only intersecting EPT hierarchy nodes, at depths 8–12, standard LAZ compression, with a hard network-read cap of 20MB and maximum 500×500m crop. The actual Hill crop x≈−777..−602 and z≈−2749..−2439 fetched 27 nodes / 6,254,307 bytes including hierarchy and metadata; 242,591 local class 1/2/6 points, 124,748 building and 59,029 ground points. Raw lidar points are not committed. Reproducible aggregate measurements are in `atlanta-hill-lidar-metrics.json`. Roof summaries use footprint containment and 0.4–4m inward edge exclusion plus class 6 and robust percentile/sub-mass checks, not a blind maximum. Cross-check current orthophotos and facade photos before interpreting any exceptional returns.

| Building | Measured public roof/ground basis (absolute m NAVD88) | Previous height (m) | Revised height (m) |
|---|---|---:|---:|
| Tech Tower | peak 334.27, base game DEM 300.29; separate west/east/north wings measured ~321.6/322.9/314.8 | 32.20 | 34.00 |
| Bradley | flat roof median 303.89, equipment 305.22, sparse entrance ground fallback 298.23 | 4.95 | 6.98 |
| Carnegie | core roof ~307.95, front parapet 308.62, ground 298.78; higher edge returns excluded as adjacent contamination | 11.10 | 9.84 |
| French | main roof 310.3; rear equipment 311.49, 5m radius ground 298.69 (37 points, p10–p90 298.54–299.17) | 11.96 | 12.80 |
| Lyman | roof ridge 309.29, stair toe ground 296.88 (10 returns within 1.8m) | 12.64 | 12.41 |
| Savant | broad roof center ~315.40, equipment up to 316.31; 299.53 approach ground; sparse exceptional 319.87 returns not accepted as roof | 14.39 | 16.78 |
| Swann | stable roof ridge 315.49, 299.47 courtyard ground | 13.77 | 16.02 |
| Chapin | west roof 311.3, top roof/equipment 312.36, 3m approach median 299.15 | 10.63 | 13.21 |
| Holland | west plant roof plateau 303.3, east ridge ~307.1, center DEM 293.05 | plant 9.0 | plant 14.05 |
| Holland public stack | separate stable high class-6 cluster top ~347.8, nearby class-2 ground median 297.74, world x≈−690.35,z≈−2667.2 | guessed 20m | stack 50.05 (group max 54.74 above plant center base) |

Height adjustments change upper facade and roof proportions while preserving ground-level stair/door dimensions; Tech Tower retains the vendor-documented 1.2192m TECH signs and independent wing masses. Holland's tall brick smokestack is a separately named original cylinder group at its measured location, outside the L-shaped main footprint, no duplicate OSM building found. Shape/radius and architectural detail are still approximate; the upper point cluster and base location are measured, rather than guessing stack height from a photo. The class-6 field has some misclassification near canopy edges; the roof targets should be considered approximate to ~0.3–1m, depending on density and the selected cluster, not millimetre-level survey accuracy.

### Derived terrain grid

`public/atlanta-data/hill-lidar-ground-v1.json` is a 195KB, public-derived 2m grid with class-2-only median height, support radius 2m, minimum four measurements, per-cell sample counts and p10–p90 spread. It stores **absolute** NAVD88 metres; the shared game origin subtracts 300. Grid samples: x0=−776, z0=−2747, 87×155, 8,481 valid / 13,485 = 62.9% coverage; remaining nodata cells must retain coarse ground fallback or appropriate verified interpolation, not zero elevation. No ground is invented under roof footprints. Comparing valid samples against the current 20m USGS grid: lidar minus coarse DEM median +0.052m, p5/p95 −1.137/+1.285m. Local differences reach −6.4/+3.75m at slopes/cuts; these are not a datum offset. Taper at tile boundaries and preserve independently modeled road/bridge grades. Verify actual joins and collisions at driving/walking scale.
