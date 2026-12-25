# Public passenger transit pilot (December 2026)

This independent pilot is not yet installed as ambient traffic or a physically navigable rail system. It adds a dated public timetable, approximate route preview and an original modern metro exterior. No live/real-world train location, operator IDs, security information, interior, technical rail infrastructure or access routing is collected or modeled.

## Schedule source and scope

[MARTA's app developer resources](https://itsmarta.com/app-developer-resources.aspx) identify the open static GTFS snapshot effective December 12, 2026. The source ZIP SHA-256 is `f6a02f3b32a1f9a2d16ed3dc2c7d99f5b0e14401882c36351b9d25059cfa2c58`. The official data contains weekday, special-date, Saturday and Sunday service through April 16, 2027. It is static published passenger scheduling, not actual live vehicles or delays. The developer page separately prohibits using operator marks/logos without written authorization; the pilot does not use them or any copied brand assets.

The small locally generated gzip (not included in source distribution pending redistribution review) contains the four public passenger metro lines (Blue, Gold, Green, Red) and two bus routes (2, Donald Lee Hollowell/Ponce de Leon; 23, Peachtree Road/Buckhead): 8,559 trips, 1,015 timing patterns and 32 route shapes across the feed service calendar. It reduces 294,340 source shape points to 3,410 geographic preview points at 3m simplification tolerance. Public passenger stops are projected onto simplified shapes by globally monotonic matching (handles looping routes); maximum observed offset is 83.6m, so these coordinates are **not** trustworthy lane/track-level paths. No infrastructure alignment from them is asserted. The schedule reader uses explicit simulated Eastern service date and seconds of day, date exceptions, stop dwell, and the previous service day for trips extending past midnight. An expired schedule does not silently invent service. Sample noon on regular Wednesday Dec 23: 37 scheduled vehicles across this scope; Christmas Eve/Day: 32. These counts are not actual fleet assignments or live positions.

Reproduce with a fresh official ZIP, explicit published effective date and Python with `pyproj` available:

```sh
python scripts/atlanta/extract-transit-pilot.py /path/to/google_transit.zip --effective 20261212 --output /tmp/schedule-pilot.json.gz
```

The source ZIP is about 20 MB, its raw stop-time table much larger, and both and the derived snapshot stay out of the repository until redistribution rights are reviewed. The locally generated pilot snapshot is ~224 KiB gzip; it contains route shapes, relative stop offsets and synthetic schedule instances, no real train identifiers, blocks, live service, or trademark art. `loadTransitSchedule` reads a local snapshot only if provided; it is not distributed with the original code. Test the actual generated snapshot with `SWIM_TRANSIT_PILOT_SNAPSHOT=/tmp/schedule-pilot.json.gz node --test tests/atlanta-transit-pilot.test.js`. Other focused regressions run without the official data.

## Modern metro exterior

[MARTA's service-launch announcement](https://itsmarta.com/marta-launches-next-gen-cq400.aspx) and [Stadler's current reference](https://www.stadlerrail.com/en/solutions/references/metro-marta) establish that the CQ400 entered passenger service December 15, 2026, and is a phased fleet replacement: not all trains are CQ400. [Stadler's launch announcement](https://www.stadlerrail.com/api/docs/x/b93d02948e/first-ride-marta-trains-en.pdf) confirms introduction on Gold, Red and Blue. The published broad train length is 94.2m (four cars), width 3.2m. Original geometry uses these exterior dimensions and two public photos ([agency exterior](https://www.itsmarta.com/marta-behind-the-ride-vol2.aspx), [oblique exterior photograph](https://atlanta.urbanize.city/post/marta-2026-forecast-new-trains-looks-rather-promising)) for silver shell, swept dark front, generic route-color accent, black window panels, and visible exterior division between four sections. Each independently transformable section is a material-batched mesh. No text/logo, source image, exact livery stripe, internal systems or route assignment is recreated. Broad height is an exterior visual estimate. Near/far model budget 3,344/2,832 triangles, 28 calls.

## Mapping integration still required

Existing `atlanta-scenery-v1` OSM scenery includes a `rail` layer: 2,193 line and 41 point features, with public railway/tunnel/bridge/layer tags in the same coordinate system as road tiles. In a broad east–west Atlanta/Decatur tile sample, 100 deduplicated subway line features classify as 37 surface/unspecified, 33 tagged elevated and 30 tagged tunnel/negative layer. These are line segments, not independent bridges or stations. The current `addScenery` does not render this layer. Keep any future rail rendering scenic only, distinguish underground and above-ground paths, visually support elevated spans instead of draping tracks through terrain/roads, and validate grade/clearance using public exterior references. The prior static snapshot alone cannot establish physical rails, bridge geometry, collision paths or bus lanes. The appropriate next stage is an exterior-only mapped corridor pilot and a separately tested physical route matcher for scheduled ambient buses, then a staged rail animator with local simulation time and explicit historical fleet mixture. Do not represent every scheduled train as the new CQ400 or infer precise real-world position.

## Mapped public roadside stops (illustrative signs)

As of December 25, 2026, the agency developer page continues to offer its dated
static GTFS archive for application development, but does not clearly grant
redistribution of the archive or derived route/timetable database.
The general [website terms §§2–3](https://itsmarta.com/terms-and-conditions.aspx)
reserve rights in site content; the [developer page](https://itsmarta.com/app-developer-resources.aspx)
also explicitly prohibits use of MARTA marks without written permission.
Keep the previously generated timetable strictly local. A feasible development
workflow is a user-supplied local snapshot from the agency's published static
GTFS download, regenerated per effective date, without bundling or republishing
the data or contacting realtime feeds. Public distribution of schedule-based
scenery remains pending a clear applicable grant and review.

The [regional stop replacement project](https://itsmarta.com/regionalbusstop.aspx)
and [agency service guidelines, p.30](https://itsmarta.com/uploadedfiles/fy2020_servicestandards_approvedu.pdf#page=33)
establish ordinary roadside stop signage as a standard element; shelters and
benches are not universal. The public project photo shows an elevated bus
pictogram and service-information plate. The source is reference only:
the original 2.87m illustrative sign has a neutral rectangular blue/white
panel and generic bus pictogram, without operator branding, actual route
numbers, QR code, stop IDs or copied source artwork. It is not an exact
measured/current station asset.

The existing ODbL scenery extraction has 100 unique explicit
`highway=bus_stop` point features in a central 19×19 tile slice; ambiguous
`public_transport=stop_position`, unclassified platforms and shelter
geometries do not imply sign positions. The scene only adds a sign at an
unchanged explicit public mapped point with nearby ordinary surface road,
level/finite ground support, no travel/building/plant obstruction, and no
actual sidewalk/walkway pavement beneath the conservative footprint.
Existing benches, lamps and bins retain precedence. No sign is relocated to
force a fit, no additional stop or bus route is inferred, and no vehicle
behavior, route planning or simulation physics is changed.

The ordinary North Avenue/Tech 400m CPU fixture accepts one mapped sign
while retaining 29 benches, 4 bins and one lamp. This is a bounded visual
pilot only; where the OSM point is in the sidewalk or actual asset clearance
is unresolved the marker is intentionally omitted. It is not a complete
inventory of signs or stops. Reproduce using
`node --test tests/atlanta-street-furniture.test.js` with the existing local
OSM world/scenery tiles. The synthetic cases reject private, bridge, ambiguous,
distant, obstructed, duplicate and paved anchors and verify the batched
geometry bounding envelope.

A local Chromium neighborhood render viewed that same North Avenue/Tech sign
from both sides at 1.7m eye height and from across the street. In all three
views the marker was grounded in a grass verge between pedestrian surfaces,
outside the roadway; the support pole terminates at the panel underside and
does not obscure either face. The original first capture showed an
intersection, which was corrected and covered by a rendered mesh-bound
regression before recapture. This verifies the one sampled stop's placement
and visual envelope, not all mapped stops.

## Older metro exterior (illustrative variant)

The [December 2026 agency fleet project](https://itsmarta.com/newCQ400railcars.aspx)
describes phased replacement, so depicting only new trains would misrepresent
the broad visual transition. The [Trolley Museum of New York's preserved
CQ310 entry](https://tmny.org/metropolitan-atlanta-rapid-transit-authority-marta-cq310-car-no-510/)
gives the broad legacy car envelope as 75 ft long, 10 ft 6 in wide,
11 ft 10 in high; the [agency museum donation release](https://itsmarta.com/marta-donates-railcar-to-museum.aspx)
independently confirms 75 ft. This is a historical museum model calibration,
not certification of present-day fleet assignments or the exact dimensions
of a different class. Two additional publicly visible exterior references,
[Railfanning's 2023 legacy side photograph](https://railfanning.org/encyclopedia/cq311/)
and [a public platform-side CQ311 photograph](https://commons.wikimedia.org/wiki/File:Rebuilt_Hitachi_CQ311_at_Doraville_MARTA_Station.jpg),
show the broad corrugated silver lower sides, dark upper window surround,
near-vertical dark cab and three passenger-entry door groups characteristic
of the older visual generation. These photos were consulted as visual
references only; no source art, marks, vehicle numbers or livery artwork
are included.

`createLegacyMetroExterior` is an original neutral game-art pair,
intentionally generic (not a replica of a named or numbered car).
Each independent car is modeled to the historical broad envelope,
with an approximated gently curved roof, cab glazing, silver ribbing and
door/window shapes. Per-car positions can be independently rendered;
there is no inferred train assignment, schedule, interior, cab control,
operating detail or connection to actual services. The existing development
rail pilot is unchanged and does not yet choose this model. The pair
uses 4,144 near / 3,120 far triangles across 18 material-batched draw calls.
Its rendered bounding envelope is approximately 45.45m × 3.24m
× 3.55m (near), including raised visual window/door trim and wheel silhouettes.
`node --test tests/atlanta-legacy-metro.test.js` validates the broad museum-era
envelope, independent sections, material budget and absence of photo textures.

The local Chromium model viewer verified front three-quarter, near side and
far side shots. The rounded dark cab mask and glazing contrast read clearly;
the lower ribbing simplifies with distance while the silhouette, doors and
windows are retained. Actual ray tests identify the front/side glazing, cab
mask and rib materials. This is standalone model verification, not a claim
that the legacy model is already running on the mapped district railways.

## Local illustrative metro scene (separate from freight and schedules)

The local-only neighborhood development viewer now offers
`railPilot=metro` for deterministic older/newer exterior variety by scene
cell, plus `railPilot=metroLegacy` and `railPilot=metroModern` for visual
inspection of a particular neutral model. The earlier `railPilot=1` freight
illustration is unchanged. These flags are unavailable in production and are
not driving modes, transit routes or timetables. The modern exterior uses a
neutral accent, not a real service-line assignment. No static GTFS is needed
for this pilot, and no source schedule, operating date, live vehicle data,
operator marks or vehicle identifiers are used.

The separate metro pilot requires an explicit mapped `railway=subway` line
classified as visible surface geometry; private, non-main service, hidden
tunnel, elevated structure and incompatible rail categories are omitted.
It uses the same conservative actual rendered ground/exclusion checks as the
freight preview; never connect distinct lines into an inferred route or
attempt to resolve grade-separated crossing/structure detail. Only one
clear interval is selected. In auto mode, if the preferred exterior is too
long for a clear interval, the other can be tried; explicit variants abstain
instead. Animation is a finite 36m local illustration over six seconds,
stopping at the interval end, not a predicted transit arrival or real-world
pace. This is scenery only; normal driving, vehicle and physics code is
unchanged.

The actual local east-side public atlas CPU fixture builds the same
road, pavement, terrain and tree bounds used by the viewer (optional local
canopy additions off). Both neutral legacy and modern variants pass the
swept scene clearance checks: 3,552 and 7,104 samples respectively, maximum
ground errors 0.0199m and 0.0399m, with 127 scenic rail segments. This is one
bounded illustrative surface scene, not evidence of network coverage.
Reproduce with `node --test tests/atlanta-district-metro-pilot.test.js`
and the existing local ODbL atlas. Without the local atlas, only the
synthetic scene tests run. Existing freight scene tests still pass.

Actual local Chromium inspection at both elapsed endpoints verified complete,
unoccluded legacy and modern train silhouettes on the scenic ground ribbon,
clear of visible adjacent scene geometry. The first framing attempt cropped
the ends; a longer-distance frame then encountered building occlusion.
Only the DEV inspection camera was changed, first requiring the full
projected movement envelope and then choosing a conservative footprint-clear
sightline (or withholding a frame). The scene geometry and measured preview
motion remained identical. Both variants reproduced the CPU sample counts
and ground error above in the actual viewer. This is a local illustration,
not a screenshot of an actual service or public release.
