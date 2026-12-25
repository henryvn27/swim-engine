# Generic building height and roof provenance pilot

## Why the current generic buildings look approximate

The world tiles preserve mapped building footprints, but missing heights and use tags remain unknown. The procedural estimator first uses a numeric mapped height, then estimates 3.3 m per mapped level, otherwise defaults to 6.6/9 m (with additional small-home size assumptions). Missing use, materials, façade openings, colors, and roof forms are estimated, not surveyed. A tagged nonflat roof may still render flat when the supported procedural roof geometry cannot cover its footprint or shape.

A read-only audit (`scripts/atlanta/audit-building-provenance.mjs`) used actual restored world and scenery tiles and the same style/volume/roof functions as the renderer. It emitted aggregate counts only.

| Scope | Footprints / features | Explicit mapped height | Levels-derived estimate | Other height estimate |
| --- | ---: | ---: | ---: | ---: |
| Metro world manifest (including parts) | 460,699 | height or levels combined: 13,536 (2.94%) | included at left | remaining features lack both tags |
| Legacy downtown footprint subset | 9,923 | 163 (1.64%) | 991 (9.99%) | 8,769 (88.37%) |
| Resolved generic Midtown 500 m square | 178 | 3 | 60 | 115 |
| Explicit nonresidential mapped use within that square | 16 | 0 | 9 | 7 |
| Resolved generic North Avenue 500 m square | 31 | 3 | 12 | 16 |

Only 139 of 9,923 legacy footprints carry roof-shape tags; two additional roofs have separately observed public-exterior support. In the Midtown generic sample, nine mapped nonflat roof shapes render as flat bodies (five gabled, two hipped, one pyramidal, one skillion). In the North Avenue sample, 30 of 31 generic buildings receive a residential *style fallback*, not evidence of their real present use. More manual landmarks cannot address these general provenance gaps.

## Bounded modern commercial proof

The five ordinary, explicitly mapped retail footprints lie within one 100 × 100 m Midtown commercial crop. No private/restricted targets, residence measurements, raw point files, access detail, or façade data were retained. Source: [NOAA 2018–2019 Georgia statewide USGS LiDAR metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list), EPT B2, acquisition January 28–April 24, 2019. The data is publicly accessible without access restrictions; NOAA cautions that temporal changes may make the recorded surface different from the present. Horizontal EPT EPSG:3857 reprojected to the existing EPSG:26916 game frame; vertically NAVD88/GEOID12B metres. The successful bounded fetch used 2,779,724 bytes across seven EPT nodes, containing 12,120 class-2/6 returns (all other classifications discarded). Withheld flags were excluded; overlap flags were not present in the EPT LAS encoding. Per-cell medians limit dense-return influence rather than treating returns as independent accuracy checks. No broad fetch or raw points are committed.

The audit fits a robust plane on 2 m roof-core cell medians at least 1 m inside the mapped perimeter, requiring at least three classified class-6 building returns per cell and 60% core spatial coverage. A spatially interleaved one-third of occupied cells is withheld from the fit. A flat classification is allowed only with slope ≤0.06, held-out and training p90 absolute residual ≤0.35 m, and roof p90–p10 spread ≤0.8 m. Other shapes abstain; no guessed gable/ridge geometry. Heights separately require class-2 ground within 0.5–4 m outside the footprint and outside neighboring footprint boundaries, adequate return/cell and directional coverage, slope ≤0.15, p90 held-out/training residual ≤0.4 m, and stable p90–p10 ground spread ≤1.5 m. A fitted roof center minus fitted ground center is a broad *historical roof-plane height proxy*, not parapet maximum or a surveyed threshold. The sum of held-out p90 residuals is a descriptive residual band, not a statistically calibrated confidence interval. Historical roof support is independent of height support.

| Anonymous footprint | Roof-core coverage | Roof held-out p90 residual | Flat roof plane supported | Ground support | Historical relative-height proxy |
| --- | ---: | ---: | --- | --- | --- |
| 1 | 91.2% | 1.063 m | No | No | Abstain |
| 2 | 100.0% | 0.051 m | Yes | Yes (p90 0.235 m) | 4.527 m; descriptive residual band 4.241–4.813 m |
| 3 | 76.9% | 0.032 m | Yes | Insufficient ground cells | Abstain |
| 4 | 100.0% | 0.034 m | Yes | Insufficient ground cells | Abstain |
| 5 | 96.1% | 1.909 m | No | No | Abstain |

Thus 3/5 historical flat roof planes were independently supported, but only 1/5 had enough roof *and* ground evidence for a relative-height proxy. The currently rendered generic estimate for #2 is 9 m (no mapped height/levels). The 2019 fitted roof center is 291.377 m, fitted ground center 286.850 m. Existing 20 m terrain-grid center sample 286.789 m and median renderer footprint-corner base 286.665 m differ from the fitted ground center by 0.061 m and 0.185 m respectively. The generic absolute roof estimate, approximately 295.665 m before small roof-cap bias, is around 4.29 m higher than the historical fitted roof plane. This is evidence of why a source-backed pipeline would help, not verification of a 2026 surveyed building.

A bounded local inspection of the [Fulton County 2024 public orthophoto service](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer) (27.8 × 19.6 m, 445 × 313 px; no image copied into the project) visually confirms #2's broad flat-roof planform aligns with the four mapped perimeter corners. The visible 2024 roof form is consistent with the 2019 plane and 2026 OSM footprint. That is not an independent height measurement, exact threshold proof, or guarantee the exterior has not changed since 2024. No runtime geometry or building record is changed by this audit.

As a sanity check on the already measured public storefront examples, the retained 1 m inset roof p99 minus 3 m exterior class-2 ground median would yield 7.705, 8.150 and 7.624 m, compared with the independently modeled public frontage height estimates 8.61, 8.30 and 8.04 m documented in the 485/487/489 Edgewood audits. That simple aggregate approach differs by 0.150–0.905 m; these same-source comparisons illustrate why a localized, separately validated ground reference is necessary. They do not independently validate the new plane gate or infer current heights.

## Scalable next step

1. Join current, deduplicated OSM footprint/source IDs to openly usable classified airborne LiDAR, in a bounded offline tile build, and verify temporal alignment against a newer public orthophoto. Reject changed footprints, conflicting height/part tags, roof-only unsupported volumes, poor spatial sampling, and evidence tied to ambiguous or nonpublic targets. Keep explicit OSM heights, measured historical geometry, and inferred heights/levels separate.
2. Store only compact versioned massing parameters and support/age/confidence metadata. Fit class-6 surfaces spatially, independently of height: planar broad roof when evidenced, otherwise abstain until multiple independently supported planes or current public exterior references support a more complex roof. Do not infer wall materials, current business use, exact openings, windows, doors or other details from top-down LiDAR.
3. Estimate absolute roof and locally supported class-2 exterior ground on the same vertical datum, with spatial held-out validation and explicit uncertainty. If grade or temporal evidence is inadequate, leave the height estimate marked as such; **do not promote an uncertain model into measured truth**. Compare current rendered terrain/base against the accepted grade before placing measured massing.
4. Integrate accepted compact parameters into the same shared visual/physical building envelope and existing tile cache/LOD path, not per-frame raw point-cloud processing. Measure coverage, residual distributions, current exterior comparisons, triangle counts, loading, and collision consistency on held-out contiguous public blocks. Roof hypotheses must not silently override stronger mapped evidence. Continue original reference modeling for especially recognizable façades.

The bounded pilot scripts and pure local gate tests are reproducible (no network in the tests). Run `python -m unittest test-audit-generic-retail-heights.py` from `scripts/atlanta` in the existing LiDAR Python environment with NumPy, pyproj, and laspy installed; LAZ decoding also requires a compatible backend. The audit JSON and local imagery reference remain private QA evidence; source scripts and this generalized aggregate report do not publish imagery, raw points, detailed per-building data, or any runtime patch.
