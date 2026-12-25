#!/usr/bin/env python3
"""Select only public Edgewood street/sidewalk median class-2 cells from
the 2m USGS crop, never raw returns or building-interior elevations."""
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
        if 1458<=x<=1504 and -635<=z<=-619 and 311.4<=h<=313.3 and 0<=spread<=.5:
            rows.append([int(x),int(z),h])
args.output.write_text('// Reduced public USGS GA_Statewide_B2_2018 class-2 exterior street cells.\nexport const EDGEWOOD_PUBLIC_GROUND_SAMPLES='+json.dumps(rows,separators=(',',':'))+';\n')
print(len(rows),'public exterior cells')
