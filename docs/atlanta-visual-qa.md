# Atlanta block-level visual release gate

A valid footprint, measured height, bounded triangle count and good wheel contact
are necessary but they do not prove that a scene looks correct. No block is
visual-complete until its **actual integrated render** has been inspected and
compared against public visual references. A screenshot of an isolated model,
test count, or attractive distant camera does not pass this gate.

For every block, enumerate buildings, terrain, roads, curbs, sidewalks, parking,
trees, grass, street furniture and signs. Record the source date and measured
versus estimated features. Select two or three useful independent source
angles, preferably a current aerial and opposite street-level photographs.
Photographs are references only; do not bundle them or model nonpublic details.

## Actual image review

- Capture comparable near street-eye, opposite street approach and aerial
  views in the shared renderer. Ensure the requested camera position was
  actually used, not clamped by the orbit control. Inspect full-resolution
  images and close crops of text, edges and surfaces.
- Match distinctive silhouette and roof/submass relative height, street
  orientation, architectural proportions, materials, glazing rhythm and
  visible signage against the references. Sign faces and lettering must read
  in the correct direction, and remain fully visible without trim or geometry
  clipping.
- Reject overlapping/coplanar faces, z-fighting, incorrect normals, floating
  details, clipping, broken shadows, seams, implausible texture scale,
  inconsistent color, and visually disconnected curb/pavement/landscape.
  Check actual geometry intersections as well as purely visual artifacts.
- Check the adjacent context; do not excuse a bad building because it is in
  the background. Verify the public road and sidewalk geometry, parking access,
  terrain grade and tree clearance separately. A photorealistic appearance is
  not established by a new material or lighting preset alone.
- Review at normal player camera height during an actual drive; additionally
  check the far LOD transition and day/night/sunset, and mobile rendering.
  Log frame timing and physical driving results separately.
- Keep a per-feature status: source matched, modeled candidate, visually
  reviewed with open defects, or visually accepted. Record the specific
  screenshot and outstanding discrepancy; rerender after correction before
  changing status. Never declare an entire city complete based on representative
  samples or unit tests.

## Current open visual observations (Dec 24)

- Fox: east-side marquee location corrected; prior actual image showed
  lettering touching upper trim, overly simple geometry, and a canopy hidden
  in the base model. Candidate now has clear lettering margins and more
  physically responsive masonry, but match against both street directions
  before accepting. Generic neighboring hotel and sidewalk/grass edge remain
  open; south Ponce angle must expose the real dome and ornament.
- North Avenue: two measured exterior mass candidates are physically placed;
  actual render lacks the characteristic projecting glazed bays, gable detail
  and broad highway-side retaining wall visible in the source exterior. The
  exact GT-lettered wing is unverified. No signage placement guess.
- Paideia: incorrect pairing removed. School sign is not placed until a
  reliable public exterior reference establishes the relationship. No
  campus access or private detail.
- Graphics: desktop material A/B held ~60 Hz outside short staging spikes,
  but a mobile-viewport run ended with only three wheel contacts, so it did
  not pass the physical gate. Investigate instead of presenting a pass.

### Framing is a distinct check

The localhost-only `atlantaLandmarkFrameQA(osmId)` audit projects a conservative
world-space bounding box for the actual loaded landmark, reports active LOD
and eye height, and checks that the frame has at least 5% margin on each edge.
It does not prove visibility: inspect the rendered image for occlusion by trees,
neighboring buildings or UI. Use an explicit wider review lens if required;
do not confuse a close architectural detail shot with a full-building review.
Hotel Indigo south approach has a complete in-frame silhouette, but the
near entrance is partly tree-obscured; the north approach is substantially
occluded by its neighboring tower. The roadway grade and raised sidewalk/
platform seams are also unresolved. A visual pass cannot be recorded until
these defects and source comparison are reviewed.

### Regression witness for a visual defect

When a screenshot exposes a surface defect despite passing general tests,
record an actual pixel-visible before/after at the same camera and add a
small geometry witness for that exact failure. For roofs, raycast down to
the intended exposed material and measured height on both LODs, not just
the maximum model bounding box. The 715 Peachtree candidate passed its
height and general mesh checks but had a coplanar dark core visible through
the roof; this check rejects that failure. On broad paved sites, inspect the
interior at a grazing street view and aerial angle, not just the outline;
two sampled edges can conceal terrain poking through the middle. Drape
the actual surface with interior samples and rerender. A near composition
that intentionally crops the top is not a malformed building if the
separate full silhouette and material ray checks pass.
