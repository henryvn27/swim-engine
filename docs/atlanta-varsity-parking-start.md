# Varsity parking aisle: explicit local start

The prior `varsityParking` preset was approximately 0.11 m from the
shared North Avenue trunk node, facing against the direction of the
mapped one-way driveway. Simply rotating the car at that node would
leave it centered in the main road. This was a start-pose defect, not
an ambiguous directed-subdivision defect in public navigation.

The new preset uses the directly connected asphalt parking aisle
(OSM way 562662280 in the 2026-12-23 ODbL atlas). It is positioned on
the aisle centerline before the outgoing driveway, using the source
segment direction. The picker calls it **Varsity parking aisle**, not an
entrance. The source has no restrictive motor access tag, but does not
establish any parking permission or guarantee present-day access. The
ordinary Varsity North Avenue preset, existing destination approach,
map routing and driving controller are unchanged.

## Local CPU evidence

- Exact `createAtlantaPilot` with actual local world/parking/terrain
  layers and normal neutral controls: stationary after a one-second
  settle, all four wheels supported by the same modeled road grade.
- Ordinary low-speed accelerator and brake, limited to 2.8 m/s, then
  stop below 0.35 m/s after 5.93 m; four wheel contacts throughout,
  zero impacts, no reversing or changed orientation. The parked-actor
  optional mode and full lot-to-road maneuver were not tested here.
- Normal rounded 5 m GNSS / 5° heading at the new stationary start
  unambiguously snaps to the mapped aisle (2.44 m offset). A scoped
  public-route query to North Avenue returned 542.03 m and followed
  the mapped directed driveway. The old start, reversed heading, and
  a rounded fix near the next junction remain ambiguous and correctly
  abstain. No snap tolerance, route rule, or steering logic was changed.

Run `node --test tests/atlanta-varsity-parking-start.test.js` for the
source/direction and route checks (actual route test skips when the
optional local atlas is absent). Set `ATLANTA_ACTUAL_PARKING_START=1`
with the local world/scenery mounts for the actual physics gate.
## Actual local browser proof (`34da309`)

The explicit parking aisle preset rendered a stationary, correctly
oriented car on the painted aisle. Actual public navigation search
for Ponce City Market produced a 1.6 mi mapped public-road approach
(138 rendered route vertices); Start guidance activated the minimap.
Ordinary keyboard accelerator then brake moved the car 5.95 m, with
four wheel contacts, zero impacts, no reverse or changed heading, and
no page/request errors. The car stopped before the outgoing grade
transition. The independent source route checks still abstain on
ambiguous fresh fixes near the junction; continued display of an
already planned route is not a fresh-snap decision. This is not proof
of a full trip, parking authorization, automatic driving or legal access.
