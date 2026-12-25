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
