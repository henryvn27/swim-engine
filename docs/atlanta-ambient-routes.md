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

## Visible opt-in casual district preview

Local static-district route: `atlanta-drive.html?place=tech&traffic=1` (or
`place=varsity` / `place=connector`). Streaming and normal driving remain
unchanged; the traffic preview is deliberately disabled in streaming mode.
This is not a ranked/Daily feature and not an FSD controller input.

A bounded route search chooses up to twelve verified paths with at most
44 graph attempts. The real Georgia Tech district accepted nine valid axle
paths (seed 102), and spawned eight visible reviewed Tesla Model 3 meshes
using the existing shared tire rig. Same geometry is reused for all actors;
paint varies, wheels spin from traveled distance, front pivots follow route
curvature, and existing rear lens materials brighten when braking. This is
a limited one-model pilot, not a final varied Atlanta vehicle fleet.

The factory extracts four actual wheel pivots from the checked-in reviewed
low-tier asset. Path prevalidation samples both axle footprints, and during
movement all four tire positions independently sample the physical road
mesh on the expected elevation. Fitted pitch/roll and small individual
vertical residuals match the road. These are verified geometric contact
samples, **not** measured dynamic tire forces or true suspension simulation;
kinematic convex bodies participate in Rapier. Visible mesh and collider
counts must match.

Actual Georgia Tech CPU test: eight actors, all four road support samples
throughout a 3-second 120Hz simulation, up to 8.1m of motion, no hero impact
or overlapping actor envelopes. Two source-lane actors start about 87m
ahead of the hero and ~5m / 13m laterally, instead of every car being hidden
on far streets. No spawn within the reserved player clearance envelope.
Actors reaching the end brake and remain visible at their final supported
position; removal is permitted only >140m away and outside the camera view.
No invisible resets/recycles. A support error freezes the last valid
visible/collider poses rather than sending cars through the ground.

Still required: real browser footage/visual QA, full dynamic tire forces,
varied vehicle fleet, signal/stop-sign timing and intersection priority,
long-duration route turnover and streaming district handoff. No citywide
traffic completion claim.

### Visibility correction after actual browser playtest

Eight matching model/body counters were not enough: the first real Tech
browser test showed no cars, because proximity scoring had chosen Fowler
side-street positions ~87m ahead of the hero, not actors on the visible
North Avenue carriageway. Exact source-way priority now tries both directed
segments of the player's actual start road within bounded route-search
budget, and places an ahead and an opposite-direction ambient vehicle only
at verified, axle-supported physical lane stations on that same way. No
road/path state goes to the player driving controller.

Actual Tech test with source way 303454543: one actor 31m ahead and 1m
laterally (same direction); one 44m ahead and 12m laterally (oncoming).
Both roof targets inside the actual 62° chase-camera projection and
unoccluded by actual shared road/terrain/building collision geometry:
normalized screen coordinates (0.00,0.02) and (−0.22,0.06). Eight models
and bodies, all four wheel supports, 29.1m maximum travel over 3 seconds
with zero player contacts and no actor overlap. Actual browser check still
required; CPU ray evidence does not include tree canopies or rendered
facades outside physical collision geometry.

## Source controls, estimated signal timing and finite lifecycle

The local Tech tile crop includes 175 public motor-connected signal/stop/yield
nodes (126 traffic-signal nodes). The source OSM nodes, direction tags, and
connected directed edges determine applicability. A mapped stop node just
before a junction is associated with the next actual connected junction,
not a nearby projected crossing. Explicit control mapping failure rejects
a candidate route. An approach crossing on the actual node sequence
constrains the front bumper upstream of the crossing and signal. Stop
lines remain estimated setbacks unless surveyed markings exist.

An independent simulated clock uses 24 seconds green / 3 seconds yellow /
2 seconds all-red per axis, with deterministic offsets per local junction
group. Short actual connected-node topology groups signal nodes; never
merge unrelated XY overlaps. No simultaneous green across the two modeled
axes. Actual timings, protected-turn phases, lane assignments and mast arm
layouts are not sourced and are not claimed. Green does not grant an
unconditional turn: the policy reserves one ambient movement per conflict
region, checks actual actor/hero occupancy, and performs a complete
1.1-second stop-sign dwell. Unmarked intersections use conservative
mapped road-class/arrival priority rather than asserting surveyed
right-of-way. Unknown/unsupported explicit controls fail closed.

The opt-in view shows approximate roadside heads facing the incoming
road-edge directions, using the same world clock for red/yellow/green
lens materials. Actual signal programs are not reproduced. No static
black centerline poles are duplicated in traffic preview. The clock,
reservations, road class and route data never enter driving-assist inputs.

Actual CPU proof on the current physical atlas:
- OSM North Avenue signal 13069533994, source route edge
  303454543:69259143:8584487622: actor stopped on red for 27.25s,
  then crossed, continued, 8,380 actual four-wheel support samples.
- Fowler stop sign 8533230582, approach route edge
  242205187:2487190306:8533230582: actor full stop for 1.18s,
  then passed (2,308 support samples). Its actual connected conflict
  junction is OSM node 2487190344.
- Synthetic checks prove conflicting axes never both green, complete
  dwell, non-overlap across crossing movement, bumper upstream of mapped
  crosswalk, and head facing/lens state consistent with the clock.

Finite lifecycle: preserve completed actors while visible or within 140m;
remove only genuinely offscreen, far vehicles. An actor ID is never
teleported or reused. At most one newly verified offscreen actor is
replenished every two seconds from the bounded already-validated route pool,
subject to model/collider/axle support and all existing spawn separation
checks. The preview's visibility guard covers the whole car with a camera
margin, not just its center. If no hidden valid lane candidate exists,
density may temporarily fall rather than spawning in sight or crowding
the hero. This is not yet dynamic route extension or a streamed citywide
traffic system. Visual browser test of the new signal hardware and extended
traffic run are still required.

### Long-run axle-support regression and continuous validation

The first 62-second browser signal test failed after approximately 17s.
Reproduced on the actual Tech atlas at simulated t=17.55s: actor ambient-3
entered station 183.802m on the narrow, kinked OSM service road 975583047.
Its front-left authored tire footprint at x−524.120 / z−2332.741 had
**no paved road triangle at any height**, even though its other three
tires were supported. The original 1.25m discrete preflight missed the
short uncovered interval. This was not a road elevation error, and no
pavement was invented to make it pass.

Preflight now checks the final trimmed path, not its untrimmed
approximation. Every authored wheel has an exact linear footprint sweep
over each actual lane-pose interval: intersect the wheel line with
projected indexed road triangles and clip the supported parameter ranges
to the expected deck-height tolerance. Require full union coverage, and
sample body-fit checks at the triangle/residual selection boundaries.
Check both sides and the small angular substeps of waypoint orientation
changes. Tiny numerical tolerances handle triangle joins, not physical
holes. No upper/lower bridge fallback or ground-center snap is permitted.

Exact previously failed route candidate 242205187:8533230582:2487190306
(seed 102) is now rejected **before spawn**. On its 183.107794–183.838569m
interval the LF tire loses coverage from t=0.935894 to 1. The alternate
candidate starting at 242205187:2487190344:8533230582 is also rejected.
Four route candidates are rejected in the 44-attempt Tech pool; six fully
verified paths remain, including both previously visible North Avenue
actors (31m and 44m ahead).

Unexpected runtime support rejection is isolated BEFORE station/physics
commit. The individual actor retains its previous supported stationary
pose, exposes a labeled support fault and remains an occupancy obstacle.
Other actors continue and moving-body transforms are not snapped back. A
faulted actor may retire only via the existing far/offscreen policy.
Synthetic injected failure test proves one actor stops and the healthy
actor continues while both visible/Rapier geometries stay synchronized.

A 60-second CPU regression using the actual Georgia Tech road/building
mesh, actual reviewed model, same seed and equivalent browser input
sequence now passes. Hero moved 92.405m in the initial 12.3s (browser
91.191m), then naturally coasted downhill. Eight actors/bodies maintained,
17 distinct IDs, ten finishes / nine hidden removals / nine replenishments,
eight actual signal stops, 19 junction passes, up to 235.36m actor travel,
four supported wheels for every actor frame, zero reported hero contacts,
zero actor overlaps, zero support faults and no global fleet error.
No browser/GPU result is implied by this CPU proof. Actual long-duration
assembled browser revalidation still required; the finite opt-in district,
estimated signal timings and kinematic body limitations remain unchanged.

### Visible signal and crossing QA — Dec. 24

Signals in the finite traffic pilot are estimated two-axis cycles attached to real connected OSM controls, not a live GDOT timing plan. A natural NPC on North Avenue (mapped signal node 69250373 and approach crossing 3342859579) stopped on red, with its front bumper 0.65 m before the crossing station, then accelerated on green and passed the full junction release station. Actual browser trace and separate observation-camera images showed the active lamps; no debug input controlled the actor.

The first images exposed roadside signal poles landing inside other approach lanes and unpainted mapped crossings where junction fan construction had abstained. Signal bases now search and verify clearance against the actual physical triangle mesh; the same placement is used for static scenery. Mapped ordinary-strip crosswalks are rendered from actual pavement edges; longitudinal road paint stops before connected at-grade signal intersections, and unrelated grade-separated roads remain untouched. Crosswalk style and pole locations are still illustrative, not surveyed. Existing opposing-axis policy and conflict-reservation tests remain separate from the single witnessed vehicle crossing.
## Explicit streamed ambient preview handoff

The stable streamed manual pilot remains unchanged by default. To test
traffic across static region boundaries use the separate opt-in query
atlanta-drive.html?place=tech&stream=1&traffic=1. No production or FSD
controller integration is implied.

The current static district owns only its ground/obstacle collider handles;
the ambient session owns distinct kinematic actors and actual scene model
instances. A streamed swap must not construct a new fleet. It works as a
bounded transaction:

1. Snapshot each actor's immutable compact route, station and ID, including
   signal/control events. Suspend replenishment only while this worker
   request is pending (normal actor movement and safe hidden retirement
   continue). The worker loads the same ODbL relation records, builds the
   new route pool and certifies each actor's unchanged remaining route on
   the new physical road triangles, including source-way presence and
   compatible signal/junction grouping.
2. Stage new static ground and obstacles while the player/actors still
   use the current scene. Immediately before installation, verify the
   actor still has the same path, has not gone backward, and has all four
   current tire contacts and fitted body orientation on both old and new
   surfaces (≤3.5cm height change / ≤0.025 rad fitted angle change).
   Check the current body hull against new physical obstacle triangles.
3. If an actor cannot be retained, retire only when farther than 140m
   AND wholly outside the current camera visibility envelope. Otherwise
   reject the entire static handoff and retry later. No silent despawn,
   back-snap, replacement route or missing-ground fallback. Stale worker
   certificates never enable a swap. A denied swap can delay progress
   near the finite region limit: this is intentionally conservative.
4. Install verified static colliders in the same synchronous frame, preserve
   all retained actor/body/collider IDs, model objects, route stations,
   traffic clock and junction reservations. Switch only the active road
   support reference and prevalidated offscreen spawn pool. Rebuild the
   ambient signal hardware using the same unreset world clock. No new
   actor appears on screen during the swap.

CPU proof: start at the actual Tech pilot, drive 92m east, then stage the
adjacent physical district centered at (−430,−2460), 250.05m center shift,
radius720. All eight active remaining routes and six new pool paths
verified on actual next mesh (worker-equivalent prep approximately
243–402ms, outside the main-thread staging step in the preview).
Actors continued 0.35–7m forward during static collider staging. At install
all eight route stations, model object references, Rapier body and
collider handles, exact body position/quaternion, and player pose remained
unchanged. Signal clock and reservation object unchanged. Continued
20sec after swap: 8 visible bodies and models, five hidden replacements
total, four signal stops, eleven junction passes, zero axle faults,
overlapping actors or player contacts. Adversarial tests require
visible/near unsupported actors to block handoff, permit far-hidden
retirement, reject stale or replaced paths, reject changed wheel height,
and reject newly overlapping static obstacle triangles.

Actual browser assembled regression, multiple long-distance swaps,
visual signal head handoffs, and larger boundary/turn-around cases are
still required before enabling traffic by default in streamed driving.

Read-only local browser QA uses ambientStats().lastHandoff:
retainedIds / retiredIds and continuity counts for actors, bodies,
colliders and models; maxPoseDelta, maxRotationDelta, maxStationDelta,
maxWheelHeightDelta, maxFitYDelta, maxFitAngleDelta, clockDelta and
reservationsPreserved. Cumulative handoffs, handoffRetirements,
handoffBlocked, replenishedAfterHandoff and supportFaults are separate.
The actual CPU fixture recorded all eight continuity counts, all seven
numeric deltas exactly zero, preserved reservations, and three further
offscreen replacements after the first district swap.
