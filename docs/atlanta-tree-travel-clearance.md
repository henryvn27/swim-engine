# Travel clearance for modeled tree crowns

## Defect and scope

Existing tree placement excludes trunks from pavement and fits foliage against
building footprints, but does not constrain foliage over actual roads or
pedestrian surfaces. A rendered leaf card can intrude through a street, or hang
at driver or pedestrian height, even where its trunk is outside the pavement.

This is a local visual model improvement, not an arboricultural survey, road
engineering specification, change to Rapier drive surfaces or input to any
Autopilot controller. Historic [City Council right-of-way proposal](https://citycouncil.atlantaga.gov/home/showpublisheddocument/3895/637286384627230000#page=16)
describes clearance targets of 14 ft over paved streets and 8 ft over paths.
These are **modeling targets** (4.2672 m and 2.4384 m), not an assertion of the
current ordinance, the condition of an actual street tree, or legal compliance.

The road and sidewalk triangles already emitted by the shared world builder
supply the horizontal and vertical volume; tunnels are ignored and the road
deck thickness is honored when elevated. A crown fully below a deck, or above
the travel envelope, is unchanged. Hill pedestrian promenade uses the walking
target. A small contact margin covers modeled ground paving. Source-derived
road heights and deck thickness remain approximate unless independently
surveyed in existing site work.

## Visual fitting

The eight bands of each species' normalized original crown contain all card
triangle vertices and edge/height-plane intersections for both LODs; the
original branch geometry is included too. This provides a conservative
whole-mesh envelope, not a centerline or sparse sample. Only an overlapping
3D band limits a crown. The solver searches a bounded crown-base adjustment
and radius; it preserves the original tree top, trunk coordinate, source
species and measured source crown-base/radius. A few tight cases may shift the
crown within the source trunk envelope, with the existing leader connector
and building clearance checked. No tree count/density change.

The original first candidate passed numerical checks but was **rejected** on
actual Juniper and campus-walk browser images because tall bare trunks and
flat umbrella-like foliage did not preserve natural tree morphology. This
revision caps the crown aspect ratio relative to its original model at
0.55–1.30, retains at least 55% of vertical crown depth, and leaves incompatible
source trees unchanged and explicitly flagged. The fitted render base is a
visual inference, never an overwrite of the local inventory measurement.
The local campus reference remains unlicensed for redistribution.

## Actual CPU scene data verification (base 86d38fb)

Independent transformation of actual generated tree crown geometry at both LODs,
testing the four corners of each leaf card against the same projected road and
walking surface triangles; road classes exclude tunnels and classify decks
separately. Exact same archived OSM 2026-12-23 extract, local 2023 canopy and
refetched local inventory used in both versions. Four radius-420m crops:

| District | Trees (mapped) before = after | Original road intrusions | Original path intrusions | Revised road / path | Edited crowns | Estimated retained volume of edited crowns |
|---|---:|---:|---:|---:|---:|---:|
| Tech | 1,354 (1,213) | 60 | 102 | 0 / 1 | 278 | 79.5% |
| Midtown | 466 (284) | 39 | 28 | 0 / 0 | 133 | 82.5% |
| Downtown | 147 (0) | 10 | 4 | 0 / 0 | 20 | 77.9% |
| PCM | 334 (0) | 19 | 4 | 0 / 0 | 49 | 82.8% |
| Total | 2,301 (1,497) | 128 | 138 | 0 / 1 | 480 | — |

The actual per-instance aspect ratio of changed crowns is 0.55003–1.30000014
of source model, minimum retained crown vertical depth 57.16%; every
tree's top changes no more than 0.0000017 m (Float32 rounding). 1,821 trees
remain visually unchanged. No stem is discarded. Of 199 Tech base raises,
100 override a supplied measured crown base **for visualization only**.
These are approximate volume proxies, not a physical measurement of foliage.

The single irreconcilable Tech tree is a recorded 3.96 m Kousa dogwood with a
2.13 m crown radius and measured 1.22 m canopy base, in a small green pocket
between source steps and footways. The nearest generated walking triangle is
0.268 m from its stem. At the maximum allowed natural base 2.453 m, radius
would have to be ≤0.243 m (11.4% of original). A 3.1 m base would leave only
0.86 m of crown (31% of original height). Neither is a defensible modeled
shape. The tree stays in place, unchanged and flagged unresolved, with a
remaining actual visible card approximately 1.12 m above the sampled walk.
This is not proof of an actual clearance violation at the site.

Tests: `node --test tests/atlanta-tree-travel-clearance.test.js tests/atlanta-tree-clearance.test.js tests/atlanta-tree-placement.test.js tests/atlanta-scenery.test.js`
passes all 16 including actual card edge envelopes, preserved shape and source
fields, both high crown and below-deck cases, above-tunnel vegetation, distinct
walking clearance, and flagging an incompatible source tree. The spatial
index yields between 512 emitted triangles for staged construction. Foliage
geometry remains instanced; empirical CPU preparation time is separate from
actual frame rate. No overall FPS or real-world clearance certification.

## Matched actual visual verification

Actual headless Chromium/Metal frames, 1280 × 800, identical camera positions,
same source datasets and same rendered tree counts. Two separate Vite cache
directories kept the before and after builds independent. Five paired frames
(`before-*.png`, `natural-*.png`) were inspected, not mocked.

- Juniper at street eye height: 1,590 trees; the flattened crown of the
  rejected first candidate is gone. Compact conical/rounded foliage retains
  species proportions with visible connected stems.
- Campus walk: 5,634 trees; fuller irregular rounded foliage retained, one
  visibly connected asymmetric leader. An unrelated pre-existing raised
  triangular pavement strip obscures the lower stem in both versions; reported
  separately, not patched/hidden by tree work.
- Tight walk: 2,851 trees; original center tree and surrounding varied forms
  retained; low overhanging foliage no longer fills the path.
- North Avenue pedestrian bridge: 3,702 trees; overhead span and sightline
  remain clear, visibly natural connected crowns along both sides.
- Unresolved dogwood: 2,904 trees in both exact matched regions. The source
  dogwood in the center still has its original compact low broad crown and
  trunk, deliberately preserved. The scene reports one unresolved tree; it
  is not described as fully clear.

No page errors across all captures. In the four original frames, the
proportional candidate reported respectively 299, 718, 519 and 549 fitted
trees, one unresolved source record per overlapping loaded region. This is
bounded visual verification only, not an FPS/photorealism claim. Browser and
both temporary servers closed normally.
