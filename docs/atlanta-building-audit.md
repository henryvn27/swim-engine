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
| 42830543 | 68 m | Savant Building | 2009 plan p. 185 (southwest photo), 1901 Neoclassical Revival; current exterior angles pending | Queued |
| 42706703 | 70 m | Lyman Hall | 2023 update pp. 179–180, [front and side detail](https://commons.wikimedia.org/wiki/File:Lyman_Hall_Laboratory_of_Chemistry_-_panoramio.jpg), historic oblique with French Building above, 2024 aerial; pediment, paired arched upper windows, pilasters, T-shaped hipped roof | Front, corner and roof rendered/compared: primary features verified; stylized detail and ground-grade approximations remain |
| 269885907 | 74 m | Unnamed footprint | OSM; identity and exterior evidence pending | Queued, not inferred |
| 42706690 | 89 m | Holland Building | 2009 plan p. 179 (northwest photo); current exterior angles pending | Queued |
| 42830610 | 100 m | Swann Building | 2009 plan p. 187 (exterior photo), 1900 Neoclassical Revival; current exterior angles pending | Queued |
| 177021936 | 102 m | Emerson Building | 2009 plan pp. 170–171 describes two separate Emerson buildings; exact public identity needs confirmation | Queued |
| 42830641 | 102 m | Chapin Building | 2009 plan p. 166 (east-looking exterior); current exterior angles pending | Queued |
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

Next audit the adjacent paths and campus block from both street and overhead viewpoints, and complete the queued footprints one at a time. Do not silently skip smaller unnamed or background structures.
