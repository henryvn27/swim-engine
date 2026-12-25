# Generic Atlanta fenestration depth

Reference-only source photographs inspected:
- [Georgia Tech College of Design building photos](https://design.gatech.edu/buildings-and-facilities),
  [Hinman exterior](https://design.gatech.edu/sites/default/files/2019-10/feature.hinman.jpg)
  and [760 Spring Street exterior](https://design.gatech.edu/sites/default/files/2025-08/feature.760springstreet.jpg).
  The former shows brick walls with dark reflective glass, slim metal
  divisions and shallow horizontal stone/concrete bands; the latter has
  restrained rectangular punched openings, narrow jambs and distinct
  horizontal lintels and sills, not thick black symmetric stickers.
- [Georgia Tech Technology Square educational development report,
  p.16](https://westendhub.gatech.edu/archives/edev/TechSquareDoD.pdf#page=16)
  describes and depicts brick/glass facades, horizontal divisions and
  sunshades. No pixels or copied textures from any reference are included.

The generic procedural window atlas previously had a thick black outer
rectangle plus broad symmetric beige/gray frame on most profiles. The
original 64x64 RGBA art now depicts slender jambs, a shaded inner reveal,
horizontal stone sill/lintel where appropriate, slimmer metal mullions,
and subdued directional sky gradients. Parking apertures stay dark
rather than becoming glass. The storefront profile is byte-for-byte
unchanged (SHA256 03ca3565f092ebf2bf0850e16696a80513df06a8e5dd00751458e2b08b626a85).
This is tasteful estimated visual relief within an existing flat quad,
not a surveyed building-specific window recess. No geometry, footprint,
height, source building tags, collision, labels or local storefront
overrides changed.

Actual source ODbL public district crops, same CPU renderer before/after
1ffcfc7/c8ff717, generic buildings within 260m:

| Crop | Buildings | Window instances | Window triangles | Draws | Base RGBA bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Tech | 64 | 5089 | 10178 | 3 | 49152 |
| Midtown | 76 | 6126 | 12252 | 4 | 65536 |
| Downtown | 34 | 2960 | 5920 | 4 | 65536 |

All above values are identical before and after, including observed
source-derived use/levels distributions. Same opaque Lambert material,
one shared 64x64 mipmapped texture per profile, same plane geometry and
same shader texture lookup. No added texture, normal map or per-frame
calculation. Alternating warm CPU generation of all six profiles over 100
paired runs: baseline p50 .579ms/p95 1.430ms, candidate p50 .716ms/p95
1.659ms; this small one-time cost is cached per profile. Actual mobile
frame timing is not yet measured. Atlas comparison image retained locally
only: /tmp/swim-window-atlas-comparison.png. Focused material tests 6/6
and building-style tests 7/7; no GPU/deployment yet.
