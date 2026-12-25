# Varied casual Atlanta ambient fleet (local opt-in)

Run the existing shared Atlanta manual driving pilot with
`?place=tech&traffic=1&fleet=varied` (optionally with existing streaming mode).
Gate defaults off and is restricted to local development. The default
Model 3 fleet, ranked/Daily, existing SWIM and FSD controller are unchanged.

[2024 FHWA MV-1 statewide registrations](https://highways.fhwa.dot.gov/sites/fhwa.dot.gov/files/highway_statistics_2024_mv1.pdf#page=1)
reports 3,206,610 Georgia automobiles, 5,842,123 trucks (a broad registration class
which includes pickups and SUVs), 39,381 buses and 221,294 motorcycles.
[GDOT 2025 Traffic Monitoring Guide](https://www.dot.ga.gov/DriveSmart/Data/Documents/Guides/2025_Georgia_Traffic_Monitoring_Program.pdf#page=8)
provides public road counts and classification where available. Neither is
a precise Atlanta vehicle-type share or current traffic report. The bounded
fictional category mix is therefore qualitative, not a measured distribution.

Six existing, hash-verified CC-BY-4.0 low exterior assets: Model 3 sedan,
Prius hatchback, CR-V SUV, Odyssey minivan, Impala sedan and CARLA small
commercial box truck. See PUBLIC_ASSET_MANIFEST.json and
THIRD_PARTY_NOTICES.md for authors/credits. No new assets, real-world
vehicle locations, external integrations, or emergency operation data.
The larger ten-wheel HGV is intentionally excluded from the four-wheel
validated Atlanta route adapter. Choose each model only when its own
canonical dimensions and *four authored wheel positions* pass the
existing full swept-lane / continuous axle support checks. The same
type-specific route and width/height/length are used by the physical
collider, rendered model, spacing, lifecycle and handoff worker certificate.
A type is not admitted merely to satisfy variety; unavailable types do not
spawn or borrow another vehicle's fit. Existing dynamics remain the same.
Model-specific wheelbase is used only for the wheel animation, not new
vehicle handling physics. Preserve genuine original body/lamp surfaces.

Actual model QA decoded all six original low GLBs and measured their
four pivots, ground bounds and source geometry. Per vehicle triangle count:
Model 3 38,344; CR-V 21,001; Odyssey 17,292; Prius 19,819; Impala 11,002;
box truck 5,584. All are no heavier than the original ambient Tesla.
Asset hashes match existing license manifest. No duplicate full LOD assets
or artificial wheel geometry.

Actual public North Avenue source roads/terrain CPU world test: eight
initial physical actor/model/body records included two CR-Vs, two Priuses,
two Impalas, one Odyssey, one box truck. Seven typed routes passed sweep
validation; three invalid axle paths were rejected. Both directions of the
same nearby source road have distinct models. After 738 steps, the staged
district centered 250m farther east retained all eight same actor, Rapier
body, collider and model identities, with exact zero transform/rotation/
station/wheel-fit/clock deltas. Another 20 simulated seconds yielded eight
actors across all six types, 3 hidden replacements, 9 junction passes,
zero support faults, impacts or overlaps. No controller game-world truth.

Focused test suite includes default fleet/handoff regression and actual
source model/typed fleet tests: 8/8 passed.
Actual local Chromium/Metal 1280×720 proof on 564004c, using
\`?place=tech&traffic=1&fleet=varied&graphics=materials\`: 61.76m manual
drive, peak 20.74mph, minimum four wheel contacts, zero impacts or support
faults, eight models/bodies throughout, one hidden replacement. All 528
measured frames had median and p95 16.7ms, max 16.8ms. Start screenshot
shows same-road lead SUV and differently shaped oncoming cars; motion
screenshot shows SUV visibly turning right at the public junction.
No JavaScript errors; existing Rapier initialization deprecation warning
only. No claim that all six silhouettes are simultaneously visible.
No deployment.
