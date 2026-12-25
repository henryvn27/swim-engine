# Source-observed 489 Edgewood exterior paving

The existing world showed grass beside the newly modeled 489 Edgewood
commercial building. The 2025 [public broker's exterior photographs p.1–2](https://ackermanco.com/wp-content/uploads/2024/02/489-491EdgewoodAve.pdf)
show a paved adjacent surface (the brokerage description calls the
adjoining parcel paved). The lot is separately visible in the [official
Fulton County 2024 orthophoto](https://gismaps.fultoncountyga.gov/arcgispub2/rest/services/Imagery/Pictometry2024_NAIP/MapServer/export?bbox=743448,3737964,743510,3738020&bboxSR=26916&imageSR=26916&size=496,448&layers=show:3&format=jpg&f=image).
The downloaded reference was 496×448 pixels at 8 px/m (62×56m);
source bounds E743448..743510, N3737964..3738020, EPSG26916, aligned
to game coordinates x=1495.989519+px/8, z=-628.639884+py/8. Actual
mapped building way 665458585 aligns to the roof in that photo.

Independently traced a conservative visible paved polygon of ~465m²
rather than copying a parcel/survey polygon, then trimmed it to ~378m²
to preserve the existing actual emitted public verge and sidewalk
geometry along Daniel Street and Edgewood. This deliberately leaves
some source-visible paving unmodeled near the edges. The supplemental
feature is a paved exterior surface only, not a mapped parking venue
or proposed road. No guessed stall/marking, ingress or legal access,
parking permission or navigation affordance is added. There is no
existing mapped driveway inside this polygon in the world extract.
The copyrighted mural remains omitted.

## Measured grade and physical support

Bounded 2018–19 USGS GA_Statewide_B2_2018 crop: x1513..1539,
z−618..−590, 1,706 total returns, 1,087 class-2 ground returns,
1,361,150 bytes downloaded across three selected EPT nodes. Source:
[USGS public EPT dataset](https://s3-us-west-2.amazonaws.com/usgs-lidar-public/GA_Statewide_B2_2018/ept.json),
NAVD88/GEOID12B, origin subtract 300 m, horizontal EPSG26916 derived
from the documented EPSG3857 EPT source. The 2m aggregate crop has
98.9% valid cells; 135 public ground samples within and near the
conservative lot ring retained, with point counts. Raw returns and
reference photographs are not included in source. The visible
pavement broad grade is circa 313.8–314.4m rather than the old coarse
grass terrain about 0.64–1.11m below it.

The new site grade corrects only the local land support and shares the
same tessellated ground-conforming surface builder in physical game
and standalone inspector. A bounded outward transition (up to 3.2m)
uses nearest valid source support rather than letting an arbitrary
ramp or floating slab form inside the lot. Existing pavement, other
lots and building-wall collision geometry use the original context
ground sampler; no existing road or pedestrian geometry is edited.
Some old **grass verge** is beneath the new measured land (the old
verge remains byte-for-byte identical). This is a potential visible
transition issue to assess in actual browser, not an assertion that
the entire street-edge context is finished. Exterior ground data are
coarse estimates; do not interpret the numerical consistency as a
centimetre-grade survey.

Actual CPU validation in full tile data from the local district:
6,053 samples at 0.25m inside the paved ring yielded 100% continuous
coverage, zero overlap with existing road, curb, sidewalk, walkway,
verge or other lot surfaces, −0.028..+0.047m error relative to the
interpolated source, +0.040..+0.071m clearance above actual emitted
land, and max short-scale grade ~9.2%. The independent 12m visual
lattice yielded identical bounds and coverage. Exact before/after
byte hashes for existing roadGround, frontage, sidewalk, curb,
walkway, concrete/brick walkway, verge, combined physical pavement,
and both existing obstacle meshes/indices passed. A wider sampled
region found zero source terrain above public road, sidewalk, curb,
walkway or concrete; the former low grass verge remains under the
source-supported ground for some points as described above.

Real Rapier simulation tested only already-inside-surface support:
a 15m north-to-south drive maintained four-wheel contact in 342/342
frames; a 14m reverse-direction longitudinal drive maintained
320/320. Both stayed inside the surfaced ring and had zero impacts.
These are surface-support tests, **not evidence that a public road
connects to the lot**. No new access/navigation is advertised.
CPU tests pass; actual matched browser review remains pending.
