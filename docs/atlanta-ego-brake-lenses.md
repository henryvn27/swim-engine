# Optional desktop ego brake-lens response

The actual Tech urban crossing capture (local 502b1bb gate) ends at 1mph,
with physics telemetry `braking: true`. The tail lenses remain visibly
unlit, like the initial stopped view. The hero renderer previously updated
only the car transform, not its existing lamp material.

The checked-in reviewed packed Model 3 asset already has one separately
authored `TeslaRedLampLens` primitive (589 positions), with its own physically
based red material/emissive factor. A distinct 120-position `TeslaRearReflector`
and a separate headlight primitive are present; they are not modified. The
hero's exact rear lens material now gets an owned clone only in desktop
optional rendered/materials mode. Its idle state remains exact, its braking
color and intensity reuse current ambient-vehicle lamp values (#d0150e, 1.25),
and release restores exact authored emission. Only the existing true
`runtime.pose().braking` boolean drives this visual; no guessed deceleration,
hidden state input to the controller, changes to physics, sensor behavior,
geometry, additional lights, shaders, render passes or shared NPC materials.

CPU tests cover multi-material references and one owned clone per source,
exact idle/release, active emission, untouched reflector/headlight/legacy
lens/other material, unsupported material, unchanged default/mobile, no
shader version increment, and actual GLB primitive metadata. 3/3 passed.
Actual browser throttle/brake/release visual gate is pending. This does not
claim real-world brake-lamp photometry or a complete model of regenerative
braking behavior.

## Actual browser verification

Two immutable isolated worktrees, original f445618 and implementation bf4d01f,
served the same OSM 2026-12-23 v2/scenery v1 fixture. Real Chromium normal
keyboard throttle, brake, and release inputs on the public Tech start,
with a read-only frame capture observer recording the existing pose and actual
lens material. No control, physics or camera override. Seven valid cases
(4 captured state frames each): baseline materials/default/coarse-pointer
materials, candidate materials/rendered/default/coarse-pointer materials.
Desktop 1280×800, mobile 390×844. All actual brake states were true while moving;
all recorded idle/throttle/release states false. Browser errors zero.

The original materials mode remains unlit while braking: in the two outer
quarters of the projected authored 589-position lens bounding rectangle,
no very bright warm-red pixels (R >=245, 60<G<150, B<80), red p95 224.
The candidate has 728 while braking, red p95 255, versus zero before and
after and exact original idle p95 224. Rendered-only variant likewise
has 620 while braking, zero before and after. Full actual frames show both
side lenses light and release, no change in tail silhouette, reflectors or
other lamps. These are illustrative screen color-code metrics, not measured
photometry; slightly different capture poses are registered by their actual
lens bounding rectangle. The remaining material fields and shader versions
are exact across states, including untouched headlight and reflector.
The captured default desktop and coarse-pointer mobile variants retain the
authored emissive vector (.1,.005,.002) and intensity 1 in all four states,
before and after. No bright warm-red pixels. Representative per-mode draw
calls/triangles exact: desktop 229/2,097,194; mobile 171/2,078,619. No
additional pass or scene geometry. No performance improvement claim.

Evidence: persistent local freeway-terrain/ego-brake-lens/ directory;
before-materials and after-materials throttle/brake/release.png, report.json,
rear-lens-actual-contact-sheet.png, and equivalent four-state logs in each
case. Both browsers/servers closed. No deployment.
