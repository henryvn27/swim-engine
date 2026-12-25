# 488 Edgewood commercial exterior

The OSM envelope 108693212 (7.70×18.61m) is the narrow public commercial building immediately east of the one-storey restaurant envelope 108693220. Exact street-front identity is confirmed by the [current Colliers property listing](https://www.colliers.com/en/properties/for-lease-488-edgewood-ave-se/usa-488-edgewood-ave-se-atlanta-ga-30312-usa/usa1169915) and [2025 Ackerman property exterior photograph](https://ackermanco.com/wp-content/uploads/2023/01/488EdgewoodAve_Flyer.pdf#page=1). The [2026 public LoopNet property storefront photograph](https://www.loopnet.com/Listing/488-Edgewood-Ave-Atlanta-GA/41962602/) and [former gallery public exterior view](https://www.bookstoregallery.com/lounge-1) show two distinct oblique views of charcoal-black brick, turquoise framing and shopfront cornice, two paired shallow segment-arched upper sash groups, and storefront transoms with pale lower central panels. Former gallery currently lists a different neighborhood location; no tenant name or affiliation is asserted.

The original model follows public façade massing only. Publicly visible east wall artwork, logo/branding, access/security features and interiors are expressly omitted. No reference imagery or proprietary textures are redistributed. The other neighboring public footprints remain separate and unchanged.

The 2018–19 USGS B2 classified roof crop covers 24×39m, 2,159 classed points in 3 EPT nodes, 1.36 MB downloaded. 271 roof class-6 samples at 0.4m inset have median320.68m and p99 321.547m; the 1m inset samples have median320.675m/p99 321.11m. Sparse peaks to322.29m are not modeled as a false building story. The original DEM south frontage proxy (after shared rendered terrain offset) was312.43m. The corrected source class-2 public frontage terrain produces312.86821m and312.87321m at the 10m and12m game lattices. Height8.68m retains the same robust 321.547m roof p99 (within 0.012m numerical consistency, not a survey accuracy claim). Lower storefront dimensions through3.6m are retained; upper facade adjusts piecewise. Nearby class2 median313.49m suggests grade proxy uncertainty and may leave ordinary sidewalk seams; source datum NAVD88/GEOID12B, EPSG:26916 horizontal coordinates. Derived aggregate metrics only are retained (atlanta-edgewood-east-roof-metrics.json). Absolute façade proportions are approximate, not surveyed CAD.

The model is anchored to the existing rendered public south frontage, not a new pavement or road surface. Far detail retains same roof silhouette. Three actual streamed-city public street views passed near-LOD full framing with zero page errors. Visual inspection confirmed distinct black brick/teal trim, shallow paired window arches, five storefront transoms, continuous grounded silhouette and appropriate height relative to the previous low adjoining storefront. The protected side mural is intentionally not reproduced; the side stays plain charcoal and the shared sidewalk/parking patch remains approximate. This is a source-supported stylized first pass, not a photoreal reconstruction.

## Public Edgewood frontage hardscape

The previous street render had a continuous green strip between the
three reconstructed storefronts and Edgewood Avenue. This was not
supported by real public imagery. The [2024 Fulton County public aerial](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer)
shows a continuous curbside hardscape along these approximately 40 m
of public storefronts; [the artist's public exterior project photos](https://www.gfbthree.com/work/slutty-vegan-atl-storefront-mural)
show the concrete directly against the thresholds and a separate small
planting opening. An older [public property brochure, p.15](https://s3.us-east-2.amazonaws.com/media.myelisting.com/listings/9/253887/edgewoodmarketingpackage-4EQ-EVc.pdf#page=15)
corroborates the public streetscape. Individual planting openings cannot
be located reliably from the current mapping/aerial, so no invented tree
pits or trees were added. No photographs or mural art are embedded.

The georeferenced aerial placed the curb near z=-632.84 to -633.27,
about 3 m from the existing OSM frontage edges of the three buildings.
The actual original travel-road mesh is authoritative: the small
curbside asphalt apron begins on its exact existing border, follows
its elevation, and ends on the observed curb trace. The concrete walk
joins this curb to the unchanged OSM facade perimeter. Both surfaces
share exact row vertices; the modeled curb face joins its actual
adjoining planes. Nothing is added to the road/route graph, street
controls, driving lanes or private access. Only the bounded public
frontage with observable concrete replaces the incorrect grass.

Existing coarse terrain had been depressed approximately 0.6 m below
the actual public sidewalk. A new 62 × 21 m bounded USGS
[GA_Statewide_B2_2018 EPT](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)
crop provided 1,641 filtered class-2 bare-earth returns over three EPT
nodes (1.36 MB). The 2 m median grid had 91.9% coverage at ≥4
observations within 2 m. Only the 211 same-level, low-spread public
street/sidewalk cells are retained by
`scripts/atlanta/export-edgewood-public-ground.py`; no raw points
or building-interior elevations are retained. [NOAA metadata](https://www.fisheries.noaa.gov/inport/item/67264/full-list)
describes the 2018–19 public 3DEP collection. [USGS 3DEP products are
public domain](https://data.usgs.gov/datacatalog/data/USGS%3Ab7e353d2-325f-4fc6-8d95-01254705638a).
The exterior adaptive mesh follows this observed grade, with short
interpolation and a small modeled paving clearance. The original
road profiles are unchanged.

Each of two 10 m/12 m coarse, 2 m refined terrain lattices verifies
2,490 unburied concrete samples, 20,779 original road points,
156 curb interfaces and 156 exact travel-road/apron edge checks.
The maximum road-to-apron step was 0.25 mm, modeled curb step 11.92 cm,
and threshold-to-concrete difference 4.79 cm. 196 curb face triangles
were checked to be outside the original travel road. The full loaded
district 0.125 m grid verified 8,427 road and 9,294 apron sites without
terrain penetration or buried concrete samples. The source-corrected
building bases at 311.996/312.499/312.868 m NAVD88 (drive lattice)
and 312.001/312.505/312.873 m (neighborhood lattice) are public-frontage
proxies, not surveyed thresholds. The combined landmark recalibration retains measured absolute roof heights with these better bases.

Recalibration is CPU-verified at both supplied corrected terrain lattices. Prior screenshots document the preceding model, not the final corrected streetscape; integrated visual verification remains pending the shared ground change.
