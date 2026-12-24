# Atlanta building-by-building reference audit

## Georgia Tech Historic Hill — first block

Scope: all 21 public building footprints within a 170 m centroid radius of Tech Tower. This is a small, reproducible first block, not a completeness claim for campus or Atlanta. Public footprint identifiers refer to the original OSM-derived dataset. A building is only photo-verified after a render is compared against multiple viewpoints; CPU-tested means geometry exists and its bounds and budgets pass, not that it matches the reference photographs.

General reference: [Georgia Tech Campus Historic Preservation Plan (2009)](https://facilities.gatech.edu/sites/default/files/2023-05/histpresplan.pdf), [2023 Campus Historic Preservation Update](https://facilities.gatech.edu/sites/default/files/2024-07/2023%20GT%20Campus%20Historic%20Preservation%20Update_Final%20Report%20with%20Appendices.pdf), [Fulton County public 2024 orthophoto of the Hill](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741210,3739940,741355,3740115&bboxSR=26916&imageSR=26916&size=870,1050&layers=show:3&format=jpg&f=image). Historic photographs establish architectural character; recent aerials establish present-day roof and site arrangement. Only original geometry is shipped. Heights without verified dimensions remain estimates.

| OSM way | Distance | Identity | Public references and modeled features | Status |
|---|---:|---|---|---|
| 42706709 | 4 m | Tech Tower | 2023 preservation update, official GT/installer photos; four outward-facing serif TECH signs, brick tower, pyramidal roof | Rendered all four signs and compared |
| 42706705 | 20 m | W.C. & Sarah Bradley Building | 2009 plan pp. 49, 163 (historic and southwest), 2024 aerial; flat red-brick addition, glazed entry, low white metal canopy, approach railing | Front, corner and roof rendered/compared: primary features verified; stylized detail and ground-grade approximations remain |
| 42706710 | 36 m | Carnegie Building | 2009 plan p. 166, 2023 update p. 247, [front exterior](https://commons.wikimedia.org/wiki/Category:Carnegie_Building_(Georgia_Institute_of_Technology)), 2024 aerial; paired limestone portico columns, arched entrance, white-framed tall windows, central parapet and narrow rear wing | Front, corner and roof rendered/compared: primary features verified; stylized detail and ground-grade approximations remain |
| 42706702 | 55 m | Aaron S. French Building | 2009 plan p. 173, 2023 update pp. 249–250, [current entrance](https://commons.wikimedia.org/wiki/File:AFrenchBuilding.jpg), [alternate entrance](https://commons.wikimedia.org/wiki/File:The_A._French_Textile_School.jpg), [historic oblique](https://commons.wikimedia.org/wiki/File:Lyman_Hall_and_A._French_Building,_Georgia_Tech.jpg), 2024 aerial; long red-brick textile mill, three rows of windows, fanlight, pale flat roof | Front, corner and roof rendered/compared: primary features verified; stylized detail and ground-grade approximations remain |
| 42706711 | 68 m | Bill Moore Student Success Center | [Official public exterior](https://parents.gatech.edu/sites/default/files/workshops_2025-04/WB%203%2025%2025%20coops%20and%20internships%20presentation.pdf#page=3), 2024 aerial; more exterior angle evidence required | Queued |
| 42830543 | 68 m | Savant Building | 2009 plan p. 185, 2023 update p. 177 (courtyard and Cherry Street elevations), [GT renovation](https://facilities.gatech.edu/node/8865), 2024 aerial; 3-story brick street facade, pale trim, hipped roof and white center | Geometry CPU-tested; rendered comparison pending |
| 42706703 | 70 m | Lyman Hall | 2023 update pp. 179–180, [front and side detail](https://commons.wikimedia.org/wiki/File:Lyman_Hall_Laboratory_of_Chemistry_-_panoramio.jpg), historic oblique with French Building above, 2024 aerial; pediment, paired arched upper windows, pilasters, T-shaped hipped roof | Front, corner and roof rendered/compared: primary features verified; stylized detail and ground-grade approximations remain |
| 269885907 | 74 m | Unnamed footprint | OSM; identity and exterior evidence pending | Queued, not inferred |
| 42706690 | 89 m | Holland Building | 2009 plan p. 179, 2023 update p. 188 (historic front and side with stack), [GT public plant history](https://facilities.gatech.edu/2016-04/hidden-georgia-tech-holland-plant), 2024 aerial; separate hipped historic roof and flat extension, brick/gable, glass-block opening, ventilation louvers. Chimney height and base estimated; not yet visually verified | Geometry CPU-tested; rendered comparison pending |
| 42830610 | 100 m | Swann Building | 2009 plan p. 187, 2023 update p. 176 (east portico and interior-facing connector), [public architect reference](https://sbcharch.com/project/swann-building/), 2024 aerial; four-column portico oriented east, narrow hipped roof, white center roof strip and glazing | Geometry CPU-tested; rendered comparison pending |
| 177021936 | 102 m | Emerson Building | 2009 plan pp. 170–171 describes two separate Emerson buildings; exact public identity needs confirmation | Queued |
| 42830641 | 102 m | Chapin Building | 2009 plan p. 166 (east-looking exterior), 2023 update p. 181 (front and rear), [restoration architect](https://www.lordaecksargent.com/portfolio/historic-buildings-sites/georgia-tech-chapin), 2024 aerial; modest west entry, arched door surround, two-storey windows, T-shaped wing/roof | Geometry CPU-tested; rendered comparison pending |
| 42706712 | 104 m | Public stadium grandstand | OSM; stadium-specific evidence pending | Queued |
| 269885911 | 110 m | Unnamed footprint | OSM; identity and exterior evidence pending | Queued, not inferred |
| 42831050 | 115 m | Engineering Science and Mechanics | Building-specific evidence pending | Queued |
| 42831047 | 116 m | Coon Building | Building-specific evidence pending | Queued |
| 42830677 | 135 m | D.M. Smith Building | Building-specific evidence pending | Queued |
| 42831079 | 140 m | Montgomery Knight Building | Building-specific evidence pending | Queued |
| 42706681 | 143 m | OIT Engineering | Building-specific evidence pending | Queued |
| 179212361 | 144 m | Daniel Environmental Engineering Laboratory & addition | Building-specific evidence pending | Queued |
| 42831083 | 144 m | Guggenheim Aerospace Building | Building-specific evidence pending | Queued |

First-cohort visual QA (revision 97b05a0): actual browser front, corner and roof renders plus coherent five-building block. Initial hidden entrance/columns and missing roof equipment were caught and corrected. Four authored near groups ranged from 894 to 6,124 triangles, with 8–11 draw calls. The combined five-building block rendered 25,523 triangles in 42 calls. Browser proof is a reference comparison, not photoreal reconstruction.

First-cohort detail follow-up (CPU tested, render pending): original masonry relief strips, source-matched Carnegie carved-window framing/portico capitals and eight-rise staircase, Lyman dentil cornice and louver/plaque, French radial fanlight and broad railed stair, Bradley deeper cantilever canopy/raised landing and closely spaced white railing. Stair/porch extensions have explicit estimated site envelopes based on public photos and remain approximate until actual integrated grade review. Near groups 2,702–9,570 triangles.

Second-cohort roof/placement audit: [Fulton 2024 aerial covering Savant, Swann, Chapin and Holland](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741182,3739841,741332,3740111&bboxSR=26916&imageSR=26916&size=600,1080&layers=show:3&format=jpg&f=image). Public OSM polygons were projected over this aerial to establish the individual masses and roof orientation; current actual browser comparisons are pending.

Next audit the adjacent paths and campus block from both street and overhead viewpoints, and complete the queued footprints one at a time. Do not silently skip smaller unnamed or background structures.

## Supplemental public utility roofs, not inferred OSM identities

Independent current [Fulton 2024 orthophoto crop](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=741237,3740071,741272,3740136&bboxSR=26916&imageSR=26916&size=350,650&layers=show:3&format=jpg&f=image) confirms two separate exterior roof shapes missing in the current OSM building snapshot. The envelopes below are independently picked from its visible roof pixels, converted to the game's local UTM coordinates. They are not copied from historical municipal GIS footprints.

| Source-picked identity | Local center x,z | Roof size | Public lidar evidence | Geometry/status |
|---|---|---|---|---|
| public-hill-utility-north (identity uncertain) | −697.15, −2722.71 | 16.65 × 28.15m | 1,058 classified roof points, flat plane ~294.7–294.8m, upper visible raised forms to 299.37m NAVD88; ground variable ~289.9–296.1m | Original gray flat roof with six visible transverse raised forms and two larger eastern roof envelopes. Base 289.7m to allow terrain slope/retaining wall, roof absolute294.8m. CPU-tested, visual integration pending. |
| public-hill-utility-middle (identity uncertain) | −698.95, −2696.35 | 8.2 × 6.2m | 371 class6 points, median roof291.35, max291.72m; nearby class2 ground median287.25m | Original low dark ribbed roof with neutral walls. CPU-tested, visual integration pending. |

These are supplemental **public exterior** meshes with no unsupported building name, ownership, infrastructure operations or interior details. The nearby independently measured Holland brick stack is a different structure. A dedicated distance-filtered renderer prevents duplicate generic OSM structures; terrain fitting and multi-angle street QA remain necessary before claiming fidelity.
