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
