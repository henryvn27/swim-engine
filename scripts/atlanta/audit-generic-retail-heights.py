#!/usr/bin/env python3
"""One bounded public retail exterior test. Retains aggregate measurements only.

No private/residential targets, raw points, roof access details, or production
height patch. The 2019 source can only support historical massing evidence.
"""
import argparse, importlib.util, io, json, math
from pathlib import Path
import numpy as np
import pyproj
import laspy

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
spec=importlib.util.spec_from_file_location('height_audit',HERE/'audit-lidar-heights.py')
base_audit=importlib.util.module_from_spec(spec);spec.loader.exec_module(base_audit)
BBOX=(558,-3711,658,-3611)
PUBLIC_RETAIL_IDS=('218548419','218548421','218548423','218548427','218549364')
METADATA='https://www.fisheries.noaa.gov/inport/item/67264/full-list'

def fetch_crop():
    x0,z0,x1,z1=BBOX
    assert x1-x0<=100 and z1-z0<=100
    manifest=json.loads((ROOT/'public/atlanta-data/manifest.json').read_text());ex,ny=manifest['originProjectedMetres']
    tr=pyproj.Transformer.from_crs(26916,3857,always_xy=True);back=pyproj.Transformer.from_crs(3857,26916,always_xy=True)
    xy=[tr.transform(ex+x,ny-z) for x in (x0,x1) for z in (z0,z1)]
    xyz=[min(p[0] for p in xy),min(p[1] for p in xy),220,max(p[0] for p in xy),max(p[1] for p in xy),400]
    fetch=base_audit.BoundedFetch(5_000_000);url=base_audit.BUCKET+'/'+base_audit.DATASET
    meta=fetch.json(url+'/ept.json');root=meta['bounds']
    if str(meta['srs'].get('horizontal'))!='3857' or meta['dataType']!='laszip':raise ValueError('unexpected EPT encoding')
    if max(root[i+3]-root[i] for i in range(3))-min(root[i+3]-root[i] for i in range(3))>1e-5:raise ValueError('expected cubic EPT bounds')
    selected={};seen=set()
    def walk(key):
        if key in seen:return
        seen.add(key)
        for k,v in fetch.json(url+'/ept-hierarchy/'+key+'.json').items():
            if k==key and v==-1:continue
            d,*pos=map(int,k.split('-'))
            if d>12:continue
            w=(root[3]-root[0])/2**d;b=[root[i]+pos[i]*w for i in range(3)]
            if not all(b[i]<=xyz[i+3] and b[i]+w>=xyz[i] for i in range(3)):continue
            if v==-1:walk(k)
            elif d>=8:selected[k]=v
    walk('0-0-0-0')
    chunks=[];overlap_flag_missing=0
    for key in selected:
        las=laspy.read(io.BytesIO(fetch.get(url+'/ept-data/'+key+'.laz')))
        east,north=back.transform(np.asarray(las.x),np.asarray(las.y));x=east-ex;z=ny-north;h=np.asarray(las.z);cls=np.asarray(las.classification)
        overlap=getattr(las,'overlap',None)
        if overlap is None:overlap_flag_missing+=1;overlap=np.zeros(len(cls),bool)
        valid=(x>=x0)&(x<=x1)&(z>=z0)&(z<=z1)&np.isin(cls,[2,6])&(~np.asarray(las.withheld,dtype=bool))&(~np.asarray(overlap,dtype=bool))
        chunks.append(np.stack((x[valid],z[valid],h[valid],cls[valid]),axis=1))
    if not chunks:raise RuntimeError('no EPT return nodes')
    return np.concatenate(chunks),{'source':url+'/ept.json','pointCountClass2And6':sum(len(x) for x in chunks),'downloadedBytes':fetch.used,'selectedNodes':len(selected),'nodesWithoutOverlapFlag':overlap_flag_missing}

def cells(points,origin):
    result={}
    for x,z,y in points:
        key=tuple(np.floor((np.array([x,z])-origin)/2).astype(int));result.setdefault(key,[]).append((x,z,y))
    return result

def plane_holdout(points,origin):
    """2 m cell medians; spatial 1/3 holdout, not random neighboring returns."""
    c=cells(points,origin)
    train=[];test=[]
    for key,values in c.items():
        if len(values)<3:continue
        row=np.median(values,axis=0)
        (test if (key[0]+2*key[1])%3==0 else train).append(row)
    if len(train)<10 or len(test)<5:return None
    t=np.asarray(train);h=np.asarray(test);center=np.asarray(origin)
    design=lambda rows:np.column_stack((rows[:,:2]-center,np.ones(len(rows))))
    d=design(t);coef=np.linalg.lstsq(d,t[:,2],rcond=None)[0]
    if np.linalg.matrix_rank(d)<3:return None
    # Robust refit cannot hide bad holdout or excluded roof cells: report
    # all occupied held-out cells, including points from alternate surfaces.
    err=np.abs(d@coef-t[:,2]);good=err<=max(.20,3*float(np.median(err)))
    if good.sum()>=10 and np.linalg.matrix_rank(d[good])==3:coef=np.linalg.lstsq(d[good],t[good,2],rcond=None)[0]
    e=np.abs(design(h)@coef-h[:,2]);train_error=np.abs(d@coef-t[:,2])
    return {'cellCount':len(train)+len(test),'trainingCells':len(train),'heldOutCells':len(test),'p50AbsoluteErrorM':float(np.median(e)),'p90AbsoluteErrorM':float(np.percentile(e,90)),'trainingP90AbsoluteErrorM':float(np.percentile(train_error,90)),'slope':float(np.hypot(*coef[:2])),'centerHeightM':float(coef[2])}

def audit_one(a,b,occupied_ground_mask):
    ring=b['ring'];r=np.array(ring);origin=(r.min(axis=0)+r.max(axis=0))/2
    xy=a[:,:2];inside,edge=base_audit.poly_distance(xy,ring)
    q=a[(a[:,3]==6)&inside&(edge>=1),:3]
    g=a[(a[:,3]==2)&(~inside)&(edge>=.5)&(edge<=4)&(~occupied_ground_mask),:3]
    # Grid cells with centers inside the inset roof core; only count cells
    # with >=3 classified returns for spatial coverage; no extrapolated roof.
    lo=np.floor((r.min(axis=0)-origin)/2).astype(int);hi=np.ceil((r.max(axis=0)-origin)/2).astype(int)
    keys=np.array([(i,j) for i in range(lo[0],hi[0]+1) for j in range(lo[1],hi[1]+1)],dtype=int)
    corners=origin+(keys+.5)*2;inside_grid,edge_grid=base_audit.poly_distance(corners,ring)
    expected={tuple(k) for k in keys[inside_grid&(edge_grid>=1)]}
    observed={k for k,v in cells(q,origin).items() if len(v)>=3}
    coverage=len(expected&observed)/len(expected) if expected else 0
    roof=plane_holdout(q,origin);ground=plane_holdout(g,origin)
    ground_sectors=len({int(math.floor((math.atan2(z-origin[1],x-origin[0])+math.pi)/(math.pi/2)))%4 for x,z,y in g})
    qstats=base_audit.quantile(q[:,2],[10,50,90,99]);gstats=base_audit.quantile(g[:,2],[10,50,90])
    row={'roofReturns':len(q),'groundReturns':len(g),'roofCoverage':coverage,'expectedRoofCoreCells':len(expected),'coveredRoofCoreCells':len(expected&observed),'groundSectors':ground_sectors,'roofHeightQuantilesP10P50P90P99':qstats,'groundHeightQuantilesP10P50P90':gstats,'roofHoldout':roof,'groundHoldout':ground}
    return decide_support(row)

def decide_support(row):
    # Roof shape evidence stands on its own, but a relative height also
    # requires a separately supported exterior ground plane.
    roof=row['roofHoldout'];ground=row['groundHoldout'];qs=row['roofHeightQuantilesP10P50P90P99'];gs=row['groundHeightQuantilesP10P50P90']
    roof_enough=row['roofReturns']>=50 and row['roofCoverage']>=.60 and roof is not None
    ground_enough=row['groundReturns']>=35 and row['groundSectors']>=3 and ground is not None
    roof_flat=bool(roof_enough and roof['slope']<=.06 and roof['p90AbsoluteErrorM']<=.35 and roof['trainingP90AbsoluteErrorM']<=.35 and qs[2]-qs[0]<=.8)
    stable_ground=bool(ground_enough and ground['slope']<=.15 and ground['p90AbsoluteErrorM']<=.4 and ground['trainingP90AbsoluteErrorM']<=.4 and gs[2]-gs[0]<=1.5)
    proxy=float(roof['centerHeightM']-ground['centerHeightM']) if roof_flat and stable_ground else None
    if proxy is not None and not 2.5<=proxy<=30:proxy=None
    # Approximation uncertainty combines held-out model residuals. It
    # excludes temporal changes, alignment/footprint uncertainty and eaves.
    interval=[proxy-(roof['p90AbsoluteErrorM']+ground['p90AbsoluteErrorM']),proxy+(roof['p90AbsoluteErrorM']+ground['p90AbsoluteErrorM'])] if proxy is not None else None
    return {**row,'historicalFlatSupport':roof_flat,'groundSupport':stable_ground,'acceptedHistoricalHeightProxyM':proxy,'heldoutResidualBandM':interval,'rendererMayUse':False}

def main():
    ap=argparse.ArgumentParser(__doc__);ap.add_argument('--output',required=True,type=Path);args=ap.parse_args()
    buildings=json.loads((ROOT/'public/atlanta-data/buildings.json').read_text());by_id={b['id']:b for b in buildings}
    chosen=[by_id[k] for k in PUBLIC_RETAIL_IDS]
    if any(b['tags'].get('building')!='retail' or b['tags'].get('building:part') for b in chosen):raise ValueError('target changed from ordinary retail')
    a,source=fetch_crop()
    # Exclude nearby footprints from class-2 ground prior, but do not
    # classify, report, retain or analyze other buildings' roof surfaces.
    neighbors=[b for b in buildings if min(x for x,z in b['ring'])<=BBOX[2] and max(x for x,z in b['ring'])>=BBOX[0] and min(z for x,z in b['ring'])<=BBOX[3] and max(z for x,z in b['ring'])>=BBOX[1]]
    groundmask=np.zeros(len(a),bool)
    for b in neighbors:
        inside,_=base_audit.poly_distance(a[:,:2],b['ring']);groundmask|=inside
    rows=[audit_one(a,b,groundmask) for b in chosen]
    notes={'sourceMetadata':METADATA,'acquisition':'2019-01-28 through 2019-04-24 (B2)','datum':'EPSG:3857 to EPSG:26916; vertical NAVD88/GEOID12B metres','cropSizeM':[100,100],'classPolicy':'2 bare earth, 6 building; exclude withheld and available overlap flags; spatial cell medians guard uneven density','source':source,'mappedOrdinaryRetailFootprints':len(chosen),'acceptedHistoricalHeightProxies':sum(r['acceptedHistoricalHeightProxyM'] is not None for r in rows),'historicalFlatRoofSupportCount':sum(r['historicalFlatSupport'] for r in rows),'currentDateValidation':False,'rowsAnonymous':rows,'limitations':['No raw points retained','Only historical broad commercial massing; no current survey or facade inference','All estimates require temporal alignment validation before rendering; unaccepted rows abstain','Spatial holdout is internal consistency, not independent contemporary survey']}
    args.output.write_text(json.dumps(notes,indent=2)+'\n');print(json.dumps({k:v for k,v in notes.items() if k!='rowsAnonymous'}))
if __name__=='__main__':main()
