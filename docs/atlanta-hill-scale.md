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
