# Compact neighborhood preview options

At 390×844 the existing neighborhood overlay occupied up to ~31% of
the viewport and hid street-level landmarks and signs. This change
affects only the neighborhood preview's narrow or coarse-pointer
display, not SWIM driving/FSD, game controls, world data, camera or
renderer behavior.

Default compact 58px header shows Atlanta neighborhoods, the selected
neighborhood (and loading status), and an explicit Options chevron.
Tap/keyboard opens the same original neighborhood and view selectors,
source counts, preview disclaimer and city-overview link. The toggle
has aria-expanded/controls and a visible keyboard focus; selection
and Escape collapse the disclosure and restore focus. Underlying
selector IDs, values and existing async renderer events remain
untouched. The compact title follows programmatic selection/status
changes; collapsed status is announced accessibly. Touch-specific
OrbitControls hints appear on coarse mobile; narrow fine-pointer
windows retain the original mouse instructions. All source attribution
links remain visible at the bottom. The mobile expanded body scrolls
internally when necessary, with no document/canvas scroll. Desktop
retains the original CSS/element flow.

## CPU-only independent proof

Five unit/state/markup tests pass. Chromium layout-only fixture
(no WebGL, no map code, --disable-gpu and --disable-software-rasterizer)
compared original and candidate markup, actual long status text, full
attribution and canvas-size placeholder.

- 1280×800 desktop: original and candidate header **330×312.25**,
  heading, both selects, status, attribution and canvas bounding
  boxes exactly identical.
- 390×844 coarse: 330×312.25 → 330×58, 81.4% less panel area.
- 320×640 coarse: 304×331 → 296×58, 82.9% less area.
- 844×390 landscape coarse: 330×312.25 → 330×58, 81.4% less;
  expanded 290px height, scrollable 232px body and no overlap with
  attribution at y345.2.
- At each mobile size, actual native toggle tap, both 44px selects,
  native place change, restored focus, Enter/Escape and aria-expanded
  checked. Document and canvas stay within viewport. No omitted
  controls or attribution. Unit tests separately cover responsive
  focus transfer and programmatic place changes.
- Actual 3D scene screenshots pending exclusive GPU grant.

## Actual scene verification

Actual Chrome/Metal immutable 0856fbd baseline and final a7250d9
candidate, same public street camera and data. The first actual resize
exposed a prior inline Three.js canvas-width feedback issue: 390→320
mobile expanded inner viewport to 390×780 on both original and initial
candidate. A mobile-only canvas max-width/height constraint resolved this
without renderer/camera code changes. The same state tests still pass.

Final desktop actual 1280×800 image is pixel-for-pixel identical,
with exact layout and scene counts (524 buildings, 3 landmarks,
2,077 roads, 2,799 paths, 2,378 controls, 9,376 pieces).
Actual 390×844, 320×640, 844×390 mobile each has document and canvas
exactly matching the viewport, 58px collapsed header, and 334px,
355px, 290px expanded height respectively. Actual stop sign, previously
hidden by the panel at 390px, is now fully visible. The expanded
landscape body scrolls to the lower navigation link while leaving
the attribution separate; the portrait panel shows the link without
scrolling. All original attribution links remain intact. Actual
native Varsity detail selection and later Georgia Tech neighborhood
selection retained normal behavior (real Tech scene loaded 442
buildings/42 landmarks/8,493 pieces), collapsed and restored focus;
detail selector disabled outside Varsity as before. No page/console
errors or failed HTTP requests. All browser and local server processes
closed. The QA-positioned public street camera intentionally differs
from the native selected neighborhood label in the matched screenshots;
the native-selection proof confirms correct live state. No deployment.
