# Crossing omission audit

This is a QA-only diagnostic, not a paint generator. It runs against the
existing local Atlanta source tiles and the same district road pieces and
strip/fan/reviewed path marking functions as the game. No image, source
atlas, physical surface, control, or renderer behavior is changed.

```sh
node scripts/atlanta/audit-crossing-omissions.mjs > crossing-audit.jsonl
node --test tests/atlanta-crossing-omission-audit.test.js tests/atlanta-crosswalk-style.test.js
```

The six 180m representative interiors (each with a 270m physical district
and 450m source crop) count unique, connected, marking-style-eligible mapped
crossing nodes. The JSONL omissions contain source ways and station
memberships, actual strip center/width and product band availability, and
associated mapped path IDs; the final summary reconciles painted and
omitted groups separately for signalized and other crossings.

On f445618 with the archived Dec. 23, 2026 source atlas:

| Site | Signalized painted/eligible | Other painted/eligible |
| --- | ---: | ---: |
| Fourteenth | 12/13 | 15/20 |
| Midtown | 10/10 | 10/11 |
| Downtown | 8/8 | 33/88 |
| Edgewood | 8/8 | 16/18 |
| Ponce | 0/0 | 21/22 |
| Tech | 6/6 | 20/23 |
| Total | 44/45 | 115/182 |

The sole signalized omission was endpoint-only Williams/14th source node
13129051190. Other omissions: 56 no motor membership (many path-only
crossings), five endpoint-only, five interior missing full-band support,
one grade-excluded. No unexplained eligible interior omission appeared.
This does **not** verify all existing paint against aerial evidence,
establish citywide completeness, count unmapped crossings, or assert that
every omission is a defect.

At Williams/14th, archived adjoining ways 1428164322 and 1428164320 share the
crossing node and identical source lane tags (9.45m modeled width), but
corresponding physical strip end corners differ approximately 0.11m in plan.
The single-way band test cannot span the split. Source curb nodes imply
15.69m. Official Fulton County 2023 and 2024 Pictometry orthophoto references,
60m square in EPSG26916 centered on the public crossing, show faded paint
fragments, insufficient to establish a complete marking pattern or span.
Adjacent north crossing 12857347577 has clear ladder paint in both images,
but existing modeled corridor extends beyond the photographed endpoints.
Do not infer a refreshed ladder, wider road, crosswalk through a seam, or
legal traffic behavior from these data. No paint correction proposed.

Public source reference: Fulton County GIS Imagery/Pictometry2023_NAIP and
Imagery/Pictometry2024_NAIP MapServer exports (EPSG26916 bbox
741590.290480852,3741512.740116292,741650.290480852,3741572.740116292;
600x600 px, layers 4 and 3 respectively). Images are local reference only
and not distributed with this audit. Model/source width discrepancies
remain explicit.
