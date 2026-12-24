#!/usr/bin/env python3
"""Select bounded, classified public exterior grades from an existing 2m
USGS ground-grid export. Upper plaza and lower service corridor are kept
separate; no bridge deck/roof/inside building geometry is inferred."""
import argparse,json,math
from pathlib import Path

parser=argparse.ArgumentParser(__doc__);parser.add_argument('grid',type=Path);parser.add_argument('output',type=Path);args=parser.parse_args()
g=json.loads(args.grid.read_text())
# Exact mapped service corridor centerline and continuation. Access tags are
# unchanged; only the visible exterior bottom grade is sampled.
lines=[[[2084.04,-2688.39],[2083.83,-2681.84],[2083.01,-2668.77],[2087.3,-2663.16],[2088.77,-2601.77],[2087.58,-2586.27],[2081.33,-2579.83],[2078.52,-2546.74],[2080.31,-2540.37],[2079.35,-2523.98],[2075.75,-2519.33]],[[2073.84,-2559.1],[2073.0,-2546.89],[2074.12,-2540.61],[2073.27,-2523.27],[2075.75,-2519.33],[2075.3,-2508.5]],[[2078.52,-2546.74],[2074.12,-2540.61]]]
def distance(x,z):
 best=1e9
 for line in lines:
  for (a,b),(c,d) in zip(line,line[1:]):
   dx,dz=c-a,d-b;t=max(0,min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));best=min(best,math.hypot(x-a-t*dx,z-b-t*dz))
 return best
def upper(x,z):
 return (1892<=x<=2009 and -2635<=z<=-2517) or (2003<=x<=2075 and -2565<=z<=-2517) or (1899<=x<=2088 and -2519<=z<=-2497)
lots=[[[2005.35,-2559.36],[2005.3,-2549.13],[2018.82,-2531.23],[2049.41,-2529.77],[2055.72,-2534.52],[2059.78,-2543.47],[2060.08,-2548.29],[2058.91,-2552.2],[2056.91,-2555.03],[2052.79,-2556.85],[2005.35,-2559.36]],[[1951.25,-2532.12],[1952.22,-2553.15],[2000.67,-2552.14],[2002.73,-2611.46],[1915.92,-2616.56],[1910.91,-2525.46],[1946.54,-2524.31],[1946.54,-2532.0],[1951.25,-2532.12]]]
def inside(x,z,r):
 hit=False
 for (a,b),(c,d) in zip(r,r[1:]):
  if (b>z)!=(d>z) and x<(c-a)*(z-b)/(d-b)+a:hit=not hit
 return hit
u=[];l=[]
for j,row in enumerate(g['elevations']):
 z=g['z0']+j*g['spacing']
 for i,h in enumerate(row):
  x=g['x0']+i*g['spacing']
  if h==g['nodata'] or h<268 or h>279:continue
  if distance(x,z)<=4.5 and (h<273.7 if z<-2537 else h<275):l.append([int(x),int(z),round(h,2)])
  # Avoid using lower-corridor returns as top of the adjacent elevated
  # public parking approach. Where the plaza's real steps are evident on
  # the west/central lot, retain the classified ground instead.
  if upper(x,z) and not (x>=2068 and z<-2537 and h<274.0) and not (h<273.8 and any(inside(x,z,r) for r in lots)):u.append([int(x),int(z),round(h,2)])
args.output.write_text('// Derived from USGS GA_Statewide_B2_2018 class2 2m crop, via scripts/atlanta/export-pcm-grade.py. No raw returns.\nexport const PCM_GRADE_UPPER='+json.dumps(u,separators=(',',':'))+';\nexport const PCM_GRADE_LOWER='+json.dumps(l,separators=(',',':'))+';\nexport const PCM_LOWER_LINES='+json.dumps(lines,separators=(',',':'))+';\nexport const PCM_UPPER_LOTS='+json.dumps(lots,separators=(',',':'))+';\n')
print(len(u),'upper',len(l),'lower cells')
