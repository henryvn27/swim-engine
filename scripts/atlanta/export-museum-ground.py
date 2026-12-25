#!/usr/bin/env python3
"""Reduce a public USGS 2m class-2 median grid to the museum's public
street-facing surface. No raw points or building interiors are exported."""
import argparse
import json
from pathlib import Path

p=argparse.ArgumentParser(__doc__)
p.add_argument('grid',type=Path)
p.add_argument('output',type=Path)
args=p.parse_args()
g=json.loads(args.grid.read_text())
assert g['classification']==2 and g['spacing']==2 and g['minPoints']>=4
rows=[]
for j,row in enumerate(g['elevations']):
    z=g['z0']+j*g['spacing']
    for i,h in enumerate(row):
        x=g['x0']+i*g['spacing']
        spread=g['p10p90SpreadMetres'][j][i]
        if h==g['nodata'] or not 0<=spread<=.5 or not 309.3<=h<=311.9:continue
        # Public north street and west street corridor; no samples inside the
        # preserved museum footprint or elevated unrelated adjacent plateau.
        if not (1438<=x<=1504 and -773<=z<=-748 or 1438<=x<=1462 and -748<z<=-723):continue
        rows.append([int(x),int(z),h])
args.output.write_text('// Public USGS GA_Statewide_B2_2018 reduced class-2 exterior ground.\nexport const MUSEUM_GROUND_SAMPLES='+json.dumps(rows,separators=(',',':'))+';\n')
print(len(rows),'public exterior cells')
