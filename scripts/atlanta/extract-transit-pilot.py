#!/usr/bin/env python3
"""Compact, dated public passenger *schedule* pilot; no realtime/vehicle IDs.

Pass the official static ZIP downloaded from MARTA's developer resources.
Requires existing pyproj environment; no ZIP or raw tables are retained.
"""
import argparse, collections, csv, gzip, hashlib, io, json, math, zipfile
from pathlib import Path
import pyproj

SELECT={'BLUE','GOLD','GREEN','RED','2','23'}
DAY_KEYS=('monday','tuesday','wednesday','thursday','friday','saturday','sunday')
SOURCE='https://itsmarta.com/google_transit_feed/google_transit.zip'
ORIGIN=(741952.0104808517,3737391.3601162923)

def seconds(v):
    if not v.strip(): raise ValueError('pilot requires published stop time')
    h,m,s=map(int,v.strip().split(':'))
    if not (0<=h<48 and 0<=m<60 and 0<=s<60): raise ValueError('invalid GTFS time')
    return h*3600+m*60+s

def projection(p,a,b):
    dx,dz=b[0]-a[0],b[1]-a[1];den=dx*dx+dz*dz
    t=min(1,max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/den)) if den else 0
    return math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dz*t),t

def simplify(points,tolerance=3):
    """Preserve line direction/endpoints; omit metre-scale variation in game route art."""
    if len(points)<3:return points
    keep={0,len(points)-1};todo=[(0,len(points)-1)]
    while todo:
        a,b=todo.pop();best=tolerance;idx=None
        for i in range(a+1,b):
            d,_=projection(points[i],points[a],points[b])
            if d>best:best=d;idx=i
        if idx is not None:keep.add(idx);todo.extend(((a,idx),(idx,b)))
    return [points[i] for i in sorted(keep)]

def along(points,stops):
    accum=[0]
    for a,b in zip(points,points[1:]):accum.append(accum[-1]+math.dist(a,b))
    # Monotonic global route matching: an individually closer candidate may
    # be on a later return leg of a looping city bus route. Preserve order.
    layers=[]
    for stop in stops:
        candidates=[]
        for i,(a,b) in enumerate(zip(points,points[1:])):
            err,t=projection(stop,a,b);d=accum[i]+t*(accum[i+1]-accum[i]);candidates.append([d,err,float('inf'),None])
        candidates.sort(key=lambda c:c[0])
        if not layers:
            for c in candidates:c[2]=c[1]**2
        else:
            prev=layers[-1];j=0;best=None
            for c in candidates:
                while j<len(prev) and prev[j][0]<=c[0]+1e-6:
                    if best is None or prev[j][2]<prev[best][2]:best=j
                    j+=1
                if best is not None:c[2]=prev[best][2]+c[1]**2;c[3]=best
        layers.append(candidates)
    idx=min(range(len(layers[-1])),key=lambda i:layers[-1][i][2]);path=[];errors=[]
    for layer in reversed(layers):
        d,err,cost,prev=layer[idx];path.append(round(d,1));errors.append(err);idx=prev
    return list(reversed(path)),max(errors,default=0)

def main():
    ap=argparse.ArgumentParser(__doc__);ap.add_argument('zip',type=Path);ap.add_argument('--output',required=True,type=Path);ap.add_argument('--effective',required=True);a=ap.parse_args()
    if a.zip.stat().st_size>30_000_000:raise ValueError('bounded feed size exceeded')
    tr=pyproj.Transformer.from_crs(4326,26916,always_xy=True)
    def xy(lon,lat):
        e,n=tr.transform(float(lon),float(lat));return [round(e-ORIGIN[0],1),round(ORIGIN[1]-n,1)]
    with zipfile.ZipFile(a.zip) as z:
        def rows(name):return csv.DictReader(io.TextIOWrapper(z.open(name),encoding='utf-8-sig'))
        routes={r['route_id']:{'number':r['route_short_name'],'name':r['route_long_name'],'type':int(r['route_type']),'color':r['route_color']} for r in rows('routes.txt') if r['route_short_name'] in SELECT}
        trips={r['trip_id']:(r['route_id'],r['service_id'],r['shape_id'],int(r['direction_id'])) for r in rows('trips.txt') if r['route_id'] in routes}
        shapeids={v[2] for v in trips.values()};shape_rows=collections.defaultdict(list)
        for r in rows('shapes.txt'):
            if r['shape_id'] in shapeids:shape_rows[r['shape_id']].append((int(r['shape_pt_sequence']),xy(r['shape_pt_lon'],r['shape_pt_lat'])))
        shapes={k:simplify([p for _,p in sorted(v)]) for k,v in shape_rows.items()};stopxy={r['stop_id']:xy(r['stop_lon'],r['stop_lat']) for r in rows('stops.txt')}
        times=collections.defaultdict(list)
        for r in rows('stop_times.txt'):
            if r['trip_id'] in trips:times[r['trip_id']].append((int(r['stop_sequence']),r['stop_id'],seconds(r['arrival_time']),seconds(r['departure_time'])))
        calendars={r['service_id']:{'weekdays':[r[k]=='1' for k in DAY_KEYS],'start':r['start_date'],'end':r['end_date']} for r in rows('calendar.txt')}
        exceptions=[(r['service_id'],r['date'],int(r['exception_type'])) for r in rows('calendar_dates.txt')]
        groups=collections.defaultdict(list);project_cache={};worst=0;unmapped=0
        for trip,kind in trips.items():
            stop_times=sorted(times[trip]);stops=tuple(t[1] for t in stop_times)
            if len(stops)<2:raise ValueError('trip missing stop times')
            key=(kind[2],stops)
            if key not in project_cache:
                project_cache[key]=along(shapes[kind[2]],[stopxy[k] for k in stops])
            distances,error=project_cache[key];worst=max(worst,error)
            # Some shapes/stops may be mismatched or far off-route. Keep
            # their actual passenger times but no fabricated map placement.
            if error>120:unmapped+=1
            start=stop_times[0][2];relative=tuple((d if error<=120 else None,arr-start,dep-start) for d,(_,_,arr,dep) in zip(distances,stop_times))
            if any(arr>dep for _,arr,dep in relative) or any(relative[i][2]>relative[i+1][1] for i in range(len(relative)-1)):raise ValueError('non-monotonic stop time')
            groups[(*kind,relative)].append(start)
        patterns=[{'route':k[0],'service':k[1],'shape':k[2],'direction':k[3],'stops':k[4],'starts':sorted(v)} for k,v in sorted(groups.items(),key=lambda ent:str(ent[0]))]
        out={'schema':1,'source':SOURCE,'sha256':hashlib.sha256(a.zip.read_bytes()).hexdigest(),'effective':a.effective,'timeZone':'America/New_York','projection':'EPSG:26916','originProjectedMetres':ORIGIN,'scope':'Static schedule pilot: four passenger metro lines and buses 2/23; independent simulator clock, not live service or vehicle tracking. Shape paths are approximate public passenger routes, not track/lane placement.','routes':routes,'calendars':calendars,'exceptions':exceptions,'shapes':shapes,'patterns':patterns,'stats':{'tripCount':len(trips),'patternCount':len(patterns),'shapeCount':len(shapes),'shapePoints':sum(map(len,shapes.values())),'tripCountWithoutPlacement':unmapped,'maxStopProjectionErrorM':round(worst,1)}}
    a.output.parent.mkdir(parents=True,exist_ok=True)
    raw=(json.dumps(out,separators=(',',':'))+'\n').encode()
    a.output.write_bytes(gzip.compress(raw,compresslevel=9,mtime=0) if a.output.suffix=='.gz' else raw)
    print(out['stats'],a.output.stat().st_size)
if __name__=='__main__':main()
