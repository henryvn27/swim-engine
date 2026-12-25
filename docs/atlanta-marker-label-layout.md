# Public-map marker label collision

Scope: visual layout and accessible names in the Atlanta manual map only. Marker geographic points, map projection, route line, public route graph, route selection, approach/access semantics, parking authority, and vehicle input are unchanged.

## Actual visual defect

The prior immutable PCM browser proof shows Chipotle destination and "Street estimate" printed over each other when their displayed centers differ by about eight pixels. The Varsity POI and mapped road approach also share a very tight label area. Because labels always centered above their anchors, a valid route could be visually ambiguous.

## Layout

In the actual canvas CSS-pixel coordinate space, the destination, public mapped/estimated approach, current simulated position, and selected parking candidate retain their exact projected points. Marker labels have stable priority, measured text bounds, a bounded set of deterministic local positions, and colored short leaders to their original points. Every label avoids the modal sidebar, controls, attribution, scale bar, all marker dots, and other placed labels. Leaders avoid crossing already placed labels, unrelated marker dots and the overlay controls. Road name placement reserves those actual label/dot boxes. Exact coincident coordinates share a split-color glyph at the unchanged point; close but distinct coordinates never get merged or shifted.

When there is not enough room, a compact map-overlay text marker key appears above the attribution and scale with explicit role/name and color, rather than placing overlapping text or hiding the source distinction. The visible fallback and canvas accessible name share the same role description, including destination, mapped public-road approach versus estimated public-road approach, simulated position, and mapped parking candidate (not an entrance). This is not a parking/arrival claim. Existing route access disclosures stay in place. The key hides when no fallback is needed, never occupies the scrolling sidebar or displaces its primary button, and its actual screen rectangle is reserved by the marker/road label placement. No new driving HUD or general modal redesign.

## CPU gate

31/31 focused local tests pass (existing real public route/parking/selection tests plus five map-label layout/accessibility tests). Representative desktop Chipotle/Varsity point coordinates from prior actual screenshot (1240×820 map canvas), 390×844 and 320×640 portrait and 700×400 small landscape, three scales, offscreen panning, very long label fallback and exact/near coincidence. All placed label boxes avoid one another, marker anchor object references remain identical, leader starts are on the original marker ring and the closest Chipotle approach leader points away from the destination dot. Road labels avoid actual marker boxes; deterministic repaint results are identical. Accessible text carries role/source distinctions independently of color. This checks pure screen geometry and label model, not yet actual DOM/browser layout.

Initial actual matched desktop and mobile Chromium capture on `a9b81f2` separated the close marker labels and retained route counts, but rejected its first fallback-key placement: the in-sidebar key pushed Start guidance below the visible mobile scroll area at 390/320px. The final follow-up moves only this key into a bounded map overlay. No other modal or control changes. Final matched browser capture is pending; no deployment.
