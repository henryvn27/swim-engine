# Midtown Peachtree corridor audit

Scope: Ponce de Leon Avenue to Fourth Street, mapped Peachtree centerline between approximate world z −2610 and −2888, within 95 metres of centerline. Primary building features counted by footprint bounding-box midpoint; mapped building parts are not independent buildings. This local audit identified 13 primary features and roughly 40 mapped part ways. This is not a city-wide completion metric.

| OSM ID | Public exterior | Status |
| --- | --- | --- |
| 208355446 | Fox Theatre | Custom modeled; visual refinements ongoing |
| 886041064 | Georgian Terrace | Custom modeled; visual refinements ongoing |
| 208355682 | Hotel Indigo | Custom modeled; visual refinements ongoing |
| 886041059 | lilli Midtown | Custom modeled; visual refinements ongoing |
| 234938708 | 715 Peachtree | Custom modeled; visual refinements ongoing |
| 234938416 | Crest on Peachtree | Custom modeled; visual refinements ongoing |
| 234938413 | Circa 730 | Custom modeled; visual refinements ongoing |
| 1300601309 | Rambler | Custom modeled; visual refinements ongoing |
| 208355679 | Attached Fox Marquee Club exterior | Authored and browser-verified |
| 1342535100 | Mapped small canopy | Authored; final broader aerial review pending |
| 234938709 | Parking structure exterior | Authored and browser-verified |
| 234938419 | Parking structure exterior | Authored and browser-verified |
| r18436011:0 | Redeemer Lutheran | Authored first exterior; street terrace and detail refinements ongoing |

Tech Corner (234938418) immediately north of Fourth is modeled separately. Approximate facade details remain estimates unless actual dimensions are documented. Visual QA must include street-level and oblique views, roof silhouette, surrounding road, terrain, and foliage; a passing unit test alone is not a visual signoff.

## Redeemer exterior, first authored pass
- Current public exterior reference: [2024 image](https://commons.wikimedia.org/wiki/File:Evangelical_Lutheran_Church_of_the_Redeemer_%282024%29-104A8437.jpg), [2019 image](https://commons.wikimedia.org/wiki/File:Evangelical_Lutheran_Church_of_the_Redeemer.jpg), and [official architectural history](https://www.redeemer.org/resources/heritage-of-redeemer/). Original geometry only; no photos reused as textures.
- 2024 Fulton County orthophoto shows two north gabled roofs and a lower flat-roof complex; 2018–19 USGS 3DEP roof and ground samples support the broad heights, not fine surveyed exterior details. Measured highest roof return 328.13 m NAVD88, main ridge 326.03 m, second ridge 324.22 m, upper ground near 310.7 m. The local 2 m ground grid uses valid class-2 returns; 50.1% of cells have measured support and the remaining small gaps are interpolated rather than assumed exact.
- First browser views show the tower silhouette and connected exterior in the shared district. Architectural finish, public terrace/landscape, and matching continuous pavement are still refinement work, not an exact scene or final release.
