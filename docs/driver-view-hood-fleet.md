# Follow-up: nine independently fitted true hood mounts (candidate only)

This is a source-only extension to the verified 911 regular camera profile. It
does not enable any new cockpit. These absolute mounts follow the actual
rendered player's pose; the existing clean Forward stays unchanged. For each
new vehicle the ordinary mode list is Chase → Forward → Hood → Chase when its
hero has loaded; a previously requested Cockpit resolves silently to Forward.
Unknown/retired vehicles and the truck/HGV cab-over meshes have no new profile.
CR-V and Tesla are **held**: their draft cabin/hood work needs independent
current asset and actual rendered acceptance. Daily/ranked/replay/FSD and legacy
non-rigid mode gates remain exactly the 911 release implementation.

## Existing source evidence

The earlier isolated normalized real hero GLB ray fixture passed 10/10 cases:
9 hood mounts, plus explicit non-hood cab-over proof. All nine exact bytes in
the 911 public native candidate match those old witnesses (SHA256 assertion in
`tests/driver-hood-fleet.test.js`). No source assets were copied or changed.
At fixed vertical FOV 65 and near 0.08m, sampled rays across desktop 16:9,
portrait 390x844 / 320x568 and landscape 844x390 found no glass, cabin or
interior ahead; none of the sampled hero hits intruded above lower quarter of
the screen. Central lower rows were paint, with normal trim in lower body
(Armada, Charger, Ambulance). This is geometry-fit evidence, not an assertion
of rendered visual quality or measured FPS. The meter coordinate frame is
nose -Z, Y up, ground at zero.

| Car ID | Eye Y,Z | Aim Y (Z=-1) | Eye clearance | Prior paint samples / 40 vertical intervals |
|---|---|---|---|---|
| odyssey | 1.35,-1.73 | -.17 | .215m | 7 |
| prius | 1.23,-1.56 | -.21 | .189m | 6 |
| impala | 1.40,-1.40 | -.08 | .417m | 6 |
| armada | 1.60,-1.20 | -.08 | .341m | 6 |
| lincoln | 1.41,-1.45 | -.14 | .327m | 6 |
| police | 1.49,-1.15 | -.06 | .444m | 5 |
| mustang | 1.35,-1.20 | -.05 | .412m | 7 |
| concept | 1.025,-1.48 | -.235 | .206m | 7 |
| ambulance | 1.62,-2.48 | -.18 | .291m | 6 |

The public renderer uses full near hero assets in both desktop/mobile; mobile
traffic variants are not substituted for the selected hero. Fast Mustang and
Kestrel use their authored meters; other fleet heroes are normalized and built
into actual static/rigged parts. Charger receives an existing separate rear
refit prior to normalization: require actual hero geometry/render proof rather
than assume the source-only direct-ray result guarantees the final visual.

## Required actual acceptance before any wider release

Use the exact integrated casual candidate, immutable build, single authorized
browser slot and normal input only. For each of the nine IDs:

1. Select the exact garage car through the normal UI and actually Start; verify
   loaded hero identity, wheels and no load error. While loading, no Hood
   capability. On first stable frame, inspect existing Forward unchanged.
2. Cycle C or the native Camera button through Chase (0), Forward (1), Hood
   (2), Chase. Verify no Cockpit is advertised, no warning for unsupported
   view, and V rear returns to Hood. Verify selecting a new vehicle silently
   resolves an unavailable saved mode and does not create any cockpit.
3. In true Hood, capture day at 1280x720 and touch 390x844, plus inspect
   320x568/844x390. Check actual lower hood paint roughly 12.5–25% frame,
   windshield/cabin absent, no door/headlight/clipping in road/upper view;
   actual hood geometry follows steering/body movement on a short normal
   drive. No fake HUD or perspective.
4. A representative normal evening and wet/rain drive on each profile: no
   stale exterior paint/glass or reflection/frustum glitch, hood optics reset
   on return, no unexpected player visibility, no extra scene render or
   gameplay changes. Test same seed/input baseline vs candidate for FPS/frame
   time and contact/impact behavior; report measured results, no blanket
   performance claim. Individual failures remain excluded, even if others
   pass. Test 911 regression and truck/HGV/retired fallback.
5. Re-run full source suite and production build/browser boundaries using the
   established 911 acceptance harness: Daily/ranked remain exact old 0/1,
   including dynamic ticket entry; replay/menu restore; FSD entry has no rig
   or new camera option. Verify public bundle/artifact scope only ordinary
   regular game; no scoring, replay, provider/analytics, physics or sensor
   behavior changes.

No product publication is authorized by the static tests. If a model's asset
hash changes, repeat normalized shape and runtime all-aspect visual checks.
