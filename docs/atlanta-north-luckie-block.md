# North Avenue at Luckie Street / Tech Parkway: public exterior block audit

This incremental pass treats the full immediate public-facing building cluster, not just skyline landmarks. A 130m distance check against public OSM footprint vertices around mapped road node69250373 found the following 15 envelopes. Some extend outside the distance threshold and are still intact whole polygons. All original road/path/terrain records are unchanged. No private or interior details, image textures, photos or operational site plans are built.

| OSM record | Public exterior identity / current status |
|---|---|
| 536717630 | Coca-Cola North Avenue Tower: 1979 FABRAP granite tower. Fully revised initial exterior mesh this pass. See detail below. |
| 42830543 | Savant Building; existing source-backed Historic Hill model/height. |
| 42830610 | Swann Building; existing source-backed Historic Hill model/height. |
| 42831050 | Engineering Science and Mechanics Building; existing source-backed Historic Hill model/height. |
| 42831079 | Montgomery Knight Building; existing source-backed Historic Hill model/height. |
| 42831083 | Guggenheim Building; existing source-backed Historic Hill model/height. |
| 42831047 | John Saylor Coon Building; existing source-backed Historic Hill model/height. |
| 103769592 | Rectangular public commercial exterior southeast of junction; likely the Hampton Inn based on operator's public location and aerial footprint; exact footprint attribution and roof height/facade still pending. Generic. |
| 536718216 | Nine-level mapped adjacent office envelope, publicly visible in architecture skyline view. Exact identity and height unresolved; generic. |
| 536718217 | Mapped adjoining exterior mass; identity and height unresolved; generic. |
| 1450102600 | Mapped extended low adjoining exterior mass; identity and height unresolved; generic. |
| 1450102601 | Mapped adjacent square exterior mass; identity and height unresolved; generic. |
| 40812204 | Ordinary mapped exterior building; identity/height unresolved; generic. |
| 269885912 | Ordinary mapped commercial exterior; identity/height unresolved; generic. |
| r3178625 | Mapped university exterior; exact identity/height unresolved; generic. |

Existing campus identities and source geometry are documented in [Historic Hill scale audit](atlanta-hill-scale.md) and the [official campus map](https://visits.gatech.edu/images/pdf/CampusMapJuly2025.pdf). The [hotel operator location](https://www.hilton.com/en/hotels/atlgthx-hampton-atlanta-georgia-tech-downtown/hotel-location/) establishes the public Hampton Inn near this junction, but does not by itself assign an exact mapped footprint. [Georgia Tech's April 2026 announcement](https://www.gatech.edu/news/2026/04/14/georgia-tech-coca-cola-company-finalizing-agreement-north-avenue-property) describes a future adjacent property agreement; no future redevelopment is fabricated.

## Coca-Cola North Avenue Tower

The actual dominant generic gray slab in the approach render is the 47.75×47.78m OSM envelope w536717630. The [company's public 2011 release](https://investors.coca-colacompany.com/_assets/_2f82c261593c090acbb4202057cb7f65/cocacolacompany/news/2011-05-07_ADDING_MULTIMEDIA_The_Coca_Cola_Company_215.pdf) explicitly reports the architectural height122.8m; the [corporate location page](https://www.coca-colacompany.com/careers/location) identifies the 29-story tower. The report describes 26 stories covered by the anniversary projection; visible façade bands are approximately26, distinct from overall floor count.

Three actual published public exterior references inspected, shown by ArtsATL's architectural review: [upward diagonal-corner view](https://www.artsatl.org/wp-content/uploads/DSC_0081-1024x680.jpg), [original oblique elevation](https://www.artsatl.org/wp-content/uploads/Exterior-1-687x1024.jpg), [skyline comparison](https://www.artsatl.org/wp-content/uploads/DSC_0026-3.jpg). The [article](https://www.artsatl.org/rediscovering-atlantas-architecture-coca-cola-headquarters/) describes the deliberate diagonal spine and punched granite windows. The [public archival exterior photo](https://dlg.usg.edu/record/nge_ngen_m-8739) independently identifies FABRAP and clad granite. Fulton 2024 overhead at this junction confirms clipped corners and the diagonal mass relationship. No detail about interior or roof equipment is reproduced.

The exterior uses the exact OSM notched silhouette, geometric granite horizontal beams and vertical piers with physically recessed dark glazing pockets, repeat approximately3.05m bays and26 visible rows, granite corner spines reaching122.8m and main roof approximately118.13m, a broad top fascia and small muted red plain lettering (not a copy of proprietary script). Main roof/corner height difference is a photo-scaled estimate; total crown height is source-verified. No unmeasured precision claim or wholesale redevelopment. This correction is original approximate mesh, not photorealistic. CPU ray tests confirm both near/far corner crowns and the ~0.9m window recess, mapped footprint and lower detail budget (6,486 near,3,626 far triangles). Integrated actual view still needs review. Suggested views: current public junction approach `swim-atlanta-red-final-junction`, opposite North Avenue street-side corner, and wider public aerial including the existing source-modeled campus. The remaining 8 generic footprints are explicitly not complete.

Integrated review: two exterior obliques, an overhead block view, and an actual North Avenue red/green run were captured in Chromium. The opposite-angle view exposed an unmodeled glazed facade because its mapped straight edge had been split into several collinear OSM segments. The facade-only grouping now merges near-collinear intermediate vertices, while preserving the exact structural footprint and notches. A ray test verifies window relief on all four long faces in near and far detail, and the second actual opposite image confirms the corrected lattice.

The public four crossings at this junction use the original mapped PATH pedestrian centerlines and the 2024 Fulton orthophoto's diagonal ladder marking appearance rather than perpendicular generic stripes. Paint is clipped to the existing physical road triangles, with the duplicate western crossing annotation suppressed. [PATH Foundation's description](https://www.pathfoundation.org/path-parkway) and [original landscape designer's photographs](https://www.kaizencollaborative.com/design/path-parkway) verify that the bikeway and pedestrian path are separate facilities. Their actual curb, planting and path geometry still require the next street-grade pass. The measured signal stop and green continuation remain actual simulated NPC behavior, not surveyed timing.
