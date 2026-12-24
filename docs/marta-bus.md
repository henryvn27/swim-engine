# Connector traffic: MARTA city bus
SWIM's original, hand-modeled 3D transit bus is visually inspired by MARTA's New Flyer fleet, not an official replica or an endorsement. No MARTA photograph, logo artwork, or external 3D model is distributed. The blue, gold, and orange bands are geometry; the markings, illustrative fleet number 1626, and amber "NOT IN SERVICE" readout are drawn on a small runtime texture. A deadheading bus on the highway does not imply a scheduled route.

Reference:
- [MARTA Operations and Safety Committee, August 2025, p. 12](https://itsmarta.com/uploadedFiles/More/Board_of_Directors/Approved%20Minutes%2008282025.pdf#page=12): white New Flyer with tri-color accents, dark glazing, electronic destination display and front rack.
- [MARTA NextGen Bus network factsheet](https://itsmarta.com/uploadedFiles/More/About_MARTA/News_and_Press/MARTA_News/Network%20Redesign%20Factsheet%2006.18.21.pdf#page=1): front/curbside windows, entry doors and axle stance.
- [New Flyer Xcelsior CNG specifications](https://www.newflyer.com/bus/xcelsior-cng/specs/): manufacturer 40-ft model, 12.5 m over bumpers, 2.60 m width, 7.2 m wheelbase. SWIM approximates the roof pod height and empty mass at 3.32 m and 12.9 t.

The bus replaces a sufficiently spaced existing far-right traffic slot and uses its own dimensions and behavior. It never adds a slot, does not consume any random draw from the base grid, and is enabled only on casual Connector in Endless and Group Swim, never Pine County, Daily, or ranked. The two lightweight renderer tiers share four true wheel pivots, turn lamps, headlamps, and brake-light surfaces.
