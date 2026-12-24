# Atlanta ambient traffic routes (groundwork only)

This module is for game-world ambient actors. It is not the player's sensor
input, lane perception, route following controller, or a real driving system.
It does not spawn or animate a car. Render and physical placement, signal
compliance, lane-level turn geometry, following behavior and collision checks
are separate gates.

`buildAmbientGraph(roads, relations)` extends the existing `directedGraph`
with geometry and stricter public passenger-car access. Load the current
ODbL atlas's `relations.json.gz` using `decodeGeoTile`; missing restriction
data throws rather than granting clearance. Edges are actual ordered source
node pairs. Crossings with no shared source node cannot connect. Direction
honors explicit forward and reversed OSM one-way tags, motor-vehicle overrides,
and standard motorway/roundabout implications; access uses the most specific
car/vehicle tag, excluding destination-, customer-, permit-, private- and
conditional-only roads. No last-second XY snapping or game-controller access.

Complete simple via-node `no_*` / `only_*` turn relations are evaluated on the
incoming directed edge and proposed outgoing edge. Same-way `no_u_turn`
preserves forward continuations. All immediate reversals are independently
excluded in ambient routing. Unsupported via-way and conditional or malformed
relations are conservatively quarantined at the known entry (or entire linked
way if the necessary data is absent), not silently treated as legal turns.
This is deliberately more restrictive than OSM in ambiguous cases. Time-based
exceptions and full via-way semantics remain unsupported. Do not claim
compliance where tags are absent, stale, omitted by a prior extract, or a
restriction relation is not mapped. The importer retains additional relevant
conditional and motorcar-specific tags on future extractions; the existing
2026-12-23 archive has not been rebuilt.

`ambientPath(world,{seed,start,minDistance,maxDistance,maxEdges,maxAttempts})`
takes an optional exact directed edge ID, uses seeded bounded backtracking, and
returns a simple directed node sequence with per-edge coordinates, length,
speed in m/s, and tag/estimated provenance; null means no bounded legal path.
No unconditional U-turn, repeated node, or partial path is returned as success.
Tagged unitless speed is interpreted in km/h per OSM convention; tagged mph
is converted. Fallback class speeds are labeled estimates, not surveyed signs.

## Actual map verification (CPU-only)

Geofabrik Georgia 2026-12-23 atlas v2 around (-370,-2500), 950m radius
(tile coverage extends beyond nominal circle). 2,359 loaded motor ways,
6,600 directed graph nodes after public-access filtering. Full 2,973
regional turn-restriction records considered: 31 applicable supported
simple rules, nine unsupported quarantined, 2,933 irrelevant to this crop.
Seed 17, minimum 450m, maximum 1,000m; fixed edge IDs:

| Start OSM way/from/to | Actual route | Nodes | Estimated speed edges |
|---|---:|---:|---:|
| 119882106 / 3174840311 / 5850811851 | 453.4m North Ave → West Peachtree → Ponce | 21 | 16 |
| 119882106 / 5850811851 / 3174840311 | 451.2m North Ave → Fowler | 19 | 12 |
| 119686421 / 69117133 / 13305862177 | 464.8m Downtown Connector | 9 | 0 |
| 337901411 / 69118105 / 69432252 | 452.7m Downtown Connector | 14 | 0 |

The small 56-way OSM fixture permits normal offline tests, plus the optional
full local tile test. Both fixture and source database are ODbL 1.0; preserve
[OpenStreetMap contributor attribution](https://www.openstreetmap.org/copyright)
and [ODbL license](https://opendatacommons.org/licenses/odbl/1-0/). The original
software remains MIT; the geographic fixture is explicitly not MIT.

## Lane poses and conservative actor movement

The optional second-stage adapter converts each route to rightmost driving
lane samples along the actual shared roadway piece cross-sections. It joins
actual mesh mouths with bounded cubic curves over connected paved polygons,
and rejects a route if either side of its body corridor lacks pavement near
the expected grade. It does not use a generic flat centerline or sample
whichever deck happens to lie under a projected XY pixel. Yaw/pitch and
speed limit samples follow the actual paved lane, with a simple
curvature-based speed and backward braking envelope. Two of the four
earlier real route attempts were rejected by this stricter check; this
is expected, and means route coverage, rather than a forced maneuver,
is a remaining beta gate.

CPU verification for the accepted routes:

- North Avenue / Fowler: 448.6m, 563 lane poses, maximum grade 9.0%,
  independent road-mesh height error at 2m steps ≤0.019m.
- Downtown Connector: 466.8m, 584 lane poses, maximum grade 2.3%,
  independent road-mesh height error at 2m steps <0.001m.

`AtlantaAmbientTraffic` seeds stable paths/positions, avoids overlapping
spawns, predicts a braking corridor along the curved path and reserves
oriented vehicle envelopes in stable order with short swept steps. Grade
separation matters. A stopped actor is a blocker; no resetting or
teleporting at the end of a route. Stationary obstacle tests prove actual
stop and reacceleration after removal, and crossing actor tests prove
both actors continue without envelope collision. It is intentionally a
conservative low-level traffic policy, not yet traffic-light timing,
four-way priority, multi-lane passing, emergency evasive behavior, or a
citywide route-recycling system.

`AtlantaAmbientPhysics` installs optional kinematic convex colliders in
the actual Rapier scene. `stepAtlantaAmbient` synchronizes one 120Hz
ambient step with one Rapier player step and requires an actual renderer
pose consumer. A stationary player test proves actor braking and zero
player contact before the occupied lane. NPCs are kinematic, not
finite-mass autonomous tire/vehicle simulations; do not claim the latter.
These APIs remain opt-in/unwired to the regular game or FSD. No invisible
NPC colliders are enabled without a renderer consumer. No ranked/Daily
changes, no ground-truth control inputs, no browser verification yet.
