# Connected district Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development. Track each step before merging.

**Goal:** Connect real highway exits to a drivable local street network and shopping mall parking without resetting the simulator.

**Architecture:** Extend the existing world in a separate development branch. District geometry is a single authoritative world-only layout consumed by physical collider/parked-actor setup and renderer. Navigation consumes only abstract graph plus quantized virtual GNSS; AP3 assist requires a controlled-access segment; the parking controller remains sensor-only.

**Tech Stack:** TypeScript-free JS ES modules, Three.js renderer, Rapier physics, node:test, Playwright.

**Spec:** docs/superpowers/specs/2026-12-24-connected-district-design.md

## Global constraints
No controller ground truth; no fake map/teleport. AP3 highway automation and driver confirmation only. Mall parking uses actual camera/sonar. Existing public AP1/AP2 and SWIM unchanged. Preserve old test course as a separate exercise. Avoid new large dependencies.

## Review focus
- Connections visual and physical, not disconnected overlapping decorations; edge/curb openings are real.
- Map fixes near intersections and ambiguous roads refuse to fabricate lane or location data.
- Local freeway boundary disables autonomous navigation but preserves manual steering/braking.
- Mall parking activation doesn't reset pose, traffic, or simulation time; cancel returns manual drive.
- Existing AP3 routes and AP1/AP2 release modes remain functional.

### Task 1: World geometry & topology
Create src/vision-ap3-district.js and tests/vision-ap3-district.test.js. Define local street rectangles, road islands, street and lot centerline/paint data, mesh-independent geometry helpers, mall lot boundaries, transformed real parked-car fixtures, and abstract graph segment descriptors. Tests assert physical connectivity at both approaches, loop and mall entrance, road widths, 3m and 7m bay dimensions/gaps and no blocking curb at entrance. Write failing tests first. Ensure highway geometry before transition unchanged.
### Task 2: Render and physics
Extend src/vision-ap3-road.js, src/vision-ap3-world-route.js, src/render.js and if necessary src/rigid-sim.js / rigid-car rail synchronization. Physical paved polygons/road paint, scaled retail building/lot lights and parked neighbors, no teleport. Render and collider boundaries share world layout; do not generate traffic through the terminal plaza/lot. Add physical world tests, drive via actual keyboard browser later. Preserve existing road tests.
### Task 3: Navigation model and user-facing map
Extend src/vision-ap3-gnss.js, src/vision-ap3-route.js, src/vision-ap3-map.js, src/main-fsd.js, fsd.html. New destination and route topology with real connections, manual directions on local roads, full/minimap view, location from existing coarse quantized GNSS. Guard highway assists when map indicates local zone. Add reachability and UI tests, no pose-based driving.
### Task 4: In-place mall parking
In src/main-fsd.js select parking mode in mapped mall without calling sim.setRoute/reset; use existing sensor observer and parking authority. Exit parking resumes manual drive at same position. Existing separate test course remains available. QA actual arrival then in-place park and signal lifecycle, clear return to road, no missing handoffs.
### Task 5: Verify and merge
Record continuous real drive through both exit alternatives, local streets/intersections, mall parking, route selector and AP3/manual boundary. Check normal motorway regressions, AP1/AP2 production, mobile layout/perf, unit suite, GitHub CI. Keep rapid iteration local. Do not publish or replace stable user link without verified substantive candidate.
