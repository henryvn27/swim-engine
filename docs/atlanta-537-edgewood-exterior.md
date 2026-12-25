# 537 Edgewood public commercial exterior

The easternmost attached low industrial commercial shell in the
521–537 Edgewood row is way `881635249`, an actual 21.970 × 24.651m
local footprint aligned to Edgewood Avenue. The [2019 leasing partner's
project announcement](https://srsre.com/newsroom/press-release/biggerstaff-brewing-company-taps-ryan-smith-of-staplehouse-at-521-edgewood-avenue)
identified the planned brewing space using the overall 521 property
address; the [2023 AJC closure article](https://www.ajc.com/things-to-do/atlanta-restaurant-blog/biggerstaff-brewing-company-to-close-this-week-after-two-years-in-old-fourth-ward/33CJRL3DCZAQVJDUR275EWKJUY/)
confirms the completed business was at 537. The shell depiction does not
claim any present tenant or planned new restaurant is operating.

Three public exterior views informed the independent original geometry:

* [Actual July 22, 2021 street-facing photography, Urbanize Atlanta](https://atlanta.urbanize.city/post/images-next-brewery-near-atlanta-beltline-wraps-building-conversion)
  (lead front photograph, actual three broad black industrial glazing bays,
  red brick piers and upper dark steel railing).
* The same report's opposite oblique sidewalk photograph, looking west
  toward downtown, establishes the red brick section is at the east end,
  the three-bay frontage is recessed from the road behind the paved
  raised plaza, and the adjoining shell is white. The 2020 [leasing
  partner's exterior-only marketing photos](https://s3.us-east-2.amazonaws.com/media.myelisting.com/listings/9/253887/edgewoodmarketingpackage-4EQ-EVc.pdf#page=17)
  corroborate the broad fitted industrial glazing and red/white massing;
  the photos are not a current-tenant or interior-layout source.
* [Official Fulton County 2024 orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743540,3737960,743620,3738040&bboxSR=26916&imageSR=26916&size=640,640&layers=show:3&format=jpg&f=image),
  640×640, 8 px/m, verifies the three attached one-storey shells, pale
  rectangular east roof and its north paved setback. No rooftop equipment
  locations, interior plan, copied mural, logo, or tenant sign is modeled.

## Scale and geometry

Measured [USGS GA_Statewide_B2_2018 public EPT](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json)
2018–19 bounded crop x1630..1656,z−620..−581, 1,968 total returns,
1,327 class6 roof and 404 class2 ground, 1,372,221 bytes in three nodes.
The 0.4m-inset roof core contains 1,091 class6 returns, median322.65m,
p99 323.131m and max323.34m NAVD88/GEOID12B. Core at 2m inset is flat
322.65–322.82m (median–max). Ground samples immediately before the north
facade range 317.70–318.0m. Use a representative level public threshold
proxy317.72m (not a surveyed door threshold), roof membrane322.65m
(relative 4.93m), full front parapet323.34m (relative 5.62m), and visible
post-renovation steel railing estimated +0.84m from actual photograph,
not the pre-renovation LiDAR. Broad flat body/roof exact to OSM ring;
front parapet and railing only, lower approximate side/rear coping.

Original geometry in the dedicated module uses three separate broad
charcoal-framed openings, static lower industrial grid, darker upper
transom grid and understated brick relief. The center glazing evokes
the photographed paired frontage without any modeled interior/access.
Far model retains the characteristic three bays and upper rail but
omits masonry joints; 5,556 near and 804 far triangles. Targeted tests
verify world footprint, orientation, glazing/bay grouping, exact roof
and masonry height, documented estimated rail, and LOD budget. All 53
existing landmark tests passed; dedicated test 1/1.

## Ground integration limitation / held visual review

Existing streamed world land directly ahead of the facade is only
316.35–316.98m, ~0.74–1.37m below the measured public threshold. The
source photograph and current overhead show a high, paved public-facing
plaza rather than the current coarse grass. Because the exterior model
must preserve the measured roof and floor elevations, lowering it to
hide the erroneous terrain would mis-scale the building. The exterior
candidate therefore remains isolated until a separately committed,
source-supported paved/grade correction and actual matched angle
verification. The landscape, curb/walk and adjacent roads are not
changed by this model. Do not infer access, parking, legal accessibility,
or indoor routes. No source photos or raw lidar are in the repo.

**Follow-up:** the separate [public exterior forecourt correction](atlanta-537-edgewood-forecourt.md)
uses a refined upper frontage proxy317.84m rather than317.72m, preserving
absolute roof/parapet/rail elevations by subtracting 0.12m from each
relative height. The source-backed physical paving and shared sidewalk
tie pass CPU geometry/contact tests; actual matched visual acceptance
is still pending for both together.
