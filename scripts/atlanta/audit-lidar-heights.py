#!/usr/bin/env python3
"""Small bounded public-USGS EPT roof/ground audit. No raw data is retained.

Requires numpy, pyproj, laspy, lazrs (install into an isolated environment).
Example: python scripts/atlanta/audit-lidar-heights.py --output /tmp/hill-metrics.json
"""
import argparse,io,json,math,urllib.request
from pathlib import Path
import numpy as np
import pyproj
import laspy

ROOT=Path(__file__).resolve().parents[2]
DATASET='GA_Statewide_B2_2018'
BUCKET='https://s3-us-west-2.amazonaws.com/usgs-lidar-public'
IDS=['42706709','42706705','42706710','42706702','42706703','42830543','42830610','42830641','42706690']
APPROACH={'42706709':[-2.65,20.3],'42706705':[17.4,7.57],'42706710':[0,16.0],'42706702':[0,15.7],'42706703':[0,18.2],'42830543':[-13.1,0],'42830610':[10.5,1.8],'42830641':[-15.7,0],'42706690':[17.9,16.3],'42706711':[-10.45,0],'177021936':[6,-16.2],'269885907':[0,0],'269885911':[0,0],'42830677':[-15.8,0],'42706681':[0,-5.45],'179212361':[4.9,11.5],'42831047':[21.2,33],'42831050':[12.6,17],'42831079':[16.8,29.5],'42831083':[0,11.95]}
class BoundedFetch:
    def __init__(self,cap):self.cap=cap;self.used=0
    def get(self,url):
        with urllib.request.urlopen(url,timeout=20) as response:
            remaining=self.cap-self.used
            if remaining<=0 or int(response.headers.get('Content-Length','0'))>remaining:raise RuntimeError('hard byte cap reached')
            raw=response.read(remaining+1)
            if len(raw)>remaining:raise RuntimeError('hard byte cap reached')
            self.used+=len(raw);return raw
    def json(self,url):return json.loads(self.get(url))

def poly_distance(p,ring):
    inside=np.zeros(len(p),bool);edge=np.full(len(p),np.inf)
    for j in range(len(ring)):
        x,y=ring[j];xx,yy=ring[(j+1)%len(ring)];dx=xx-x;dy=yy-y
        if dx*dx+dy*dy<1e-12:continue
        inside ^= ((p[:,1]>y)!=(p[:,1]>yy)) & (p[:,0]<(xx-x)*(p[:,1]-y)/(yy-y+1e-30)+x)
        t=np.clip(((p[:,0]-x)*dx+(p[:,1]-y)*dy)/(dx*dx+dy*dy),0,1)
        edge=np.minimum(edge,np.hypot(p[:,0]-x-t*dx,p[:,1]-y-t*dy))
    return inside,edge

def frame(r):
    pts=r[:-1] if r[0]==r[-1] else r;ca=sa=0
    for j,a in enumerate(pts):
        b=pts[(j+1)%len(pts)];dx=b[0]-a[0];dz=b[1]-a[1];le=math.hypot(dx,dz);t=math.atan2(dz,dx)*4
        ca+=le*math.cos(t);sa+=le*math.sin(t)
    angle=math.atan2(sa,ca)/4;c,s=math.cos(angle),math.sin(angle)
    q=[(c*x+s*z,-s*x+c*z)for x,z in pts];x0=(min(x for x,z in q)+max(x for x,z in q))/2;z0=(min(z for x,z in q)+max(z for x,z in q))/2
    return c*x0-s*z0,s*x0+c*z0,angle

def quantile(points,qs):
    return np.percentile(points,qs).round(3).tolist() if len(points) else []

def export_ground(a,bbox,origin,source,path):
    ground=a[a[:,3]==2];x0=math.ceil(bbox[0]);z0=math.ceil(bbox[1])+1
    # Keep aligned 2m samples; no extrapolated terrain below buildings.
    if x0%2:x0+=1
    if z0%2==0:z0+=1
    step=2.;w=int((bbox[2]-x0)//step)+1;h=int((bbox[3]-z0)//step)+1
    buckets={}
    for x,z,y,_ in ground:
        ix=round((x-x0)/step);iz=round((z-z0)/step)
        for j in range(max(0,iz-1),min(h,iz+2)):
            for i in range(max(0,ix-1),min(w,ix+2)):
                if (x-(x0+i*step))**2+(z-(z0+j*step))**2<=4.0:buckets.setdefault((j,i),[]).append(y)
    elevations=[];counts=[];spreads=[]
    for j in range(h):
        er=[];cr=[];sr=[]
        for i in range(w):
            values=buckets.get((j,i),[]);n=len(values);cr.append(n)
            if n>=4:
                lo,med,hi=np.percentile(values,[10,50,90]);er.append(round(float(med),2));sr.append(round(float(hi-lo),2))
            else:er.append(-9999);sr.append(-9999)
        elevations.append(er);counts.append(cr);spreads.append(sr)
    grid={'schema':1,'name':'hill-lidar-ground','source':source,'sourceMetadata':'https://www.fisheries.noaa.gov/inport/item/67264/full-list','acquisition':'Winter 2018/Spring 2019 statewide USGS 3DEP','sourceHorizontal':'EPSG:3857 (EPT), reprojected to EPSG:26916','verticalDatum':'NAVD88 (GEOID12B), EPSG:5703, absolute orthometric metres','originProjectedMetres':origin,'worldAxes':'x=east,z=south','classification':2,'sourcePointCount':len(ground),'supportRadiusMetres':2,'minPoints':4,'x0':float(x0),'z0':float(z0),'spacing':step,'width':w,'height':h,'nodata':-9999,'elevations':elevations,'sampleCounts':counts,'p10p90SpreadMetres':spreads,'coverage':sum(v!=-9999 for r in elevations for v in r)/(w*h)}
    path.write_text(json.dumps(grid,separators=(',',':'))+'\n')

def summarize(a,buildings,ids,coarse_roof_bins=False):
    results={}
    for id in ids:
        b=buildings[id];inside,edge=poly_distance(a[:,:2],b['ring']);isRoof=(a[:,3]==6)&inside
        item={'name':b['tags'].get('name',id),'roofCore':{},'approachGround':{},'interiorClassCounts':{str(k):int(((a[:,3]==k)&inside&(edge>.3)).sum()) for k in [1,2,6]}}
        for inset in [.4,1,2,3,4]:
            q=a[isRoof&(edge>inset)]
            item['roofCore'][str(inset)]={'count':len(q),'p50p90p95p99p995p999max':quantile(q[:,2],[50,90,95,99,99.5,99.9,100])}
        ground=a[(a[:,3]==2)&(~inside)&(edge<3)]
        item['nearGround']={'count':len(ground),'minP10P50P90Max':quantile(ground[:,2],[0,10,50,90,100])}
        if id in APPROACH:
            fx,fz,ang=frame(b['ring']);x,z=APPROACH[id];cx=fx+math.cos(ang)*x-math.sin(ang)*z;cz=fz+math.sin(ang)*x+math.cos(ang)*z
            item['approachPointXZ']=[round(cx,3),round(cz,3)]
            for rr in [1.8,3,5,8]:
                q=a[(a[:,3]==2)&(np.hypot(a[:,0]-cx,a[:,1]-cz)<rr)]
                item['approachGround'][str(rr)]={'count':len(q),'p10P50P90':quantile(q[:,2],[10,50,90])}
        # Specialized front-central Carnegie roof, original Holland east/west, Tech Tower top:
        fx,fz,ang=frame(b['ring']);q=a[isRoof&(edge>1)];c,s=math.cos(ang),math.sin(ang)
        x=c*(q[:,0]-fx)+s*(q[:,1]-fz);z=-s*(q[:,0]-fx)+c*(q[:,1]-fz)
        sub={'42706710':{'frontCenter':(np.abs(x)<4)&(z>9)},'42706690':{'westExtension':x<6.8,'eastHistoric':x>8},'42706709':{'tower':(np.abs(x+2.65)<4.2)&(np.abs(z-15.68)<4.45),'westWing':x<-9,'eastWing':x>7,'northWing':z<-8},'42830641':{'westMain':x<-5,'eastWing':x>0},'42830543':{'centerRoof':(np.abs(x)<5)&(np.abs(z)<5)},'42831047':{'southOriginal':z>26,'eastLongWing':(x>2.9)&(z<24),'westWing':(x<-7)&(z<24)},'42831050':{'centralRoof':(np.abs(z)<13)&(np.abs(x)<8)},'179212361':{'westModern':x<-1,'eastHistoric':x>5},'42831079':{'eastLongRoof':x>-2,'westProjection':x<-2,'northRoofEquipment':(z<-26)&(x>0),'northLong':(z<-12)&(x>-2),'centerLong':(np.abs(z)<12)&(x>-2),'southLong':(z>12)&(x>-2)},'42831083':{'centralRoof':(np.abs(x)<7)&(np.abs(z)<6),'southFront':z>7}}.get(id,{})
        item['roofSubregions']={k:{'count':int(mask.sum()),'p50p90p95p99max':quantile(q[mask,2],[50,90,95,99,100])} for k,mask in sub.items()}
        if coarse_roof_bins and len(q):
            # Public broad exterior massing only, never per-residence detail,
            # roof access routes or raw point locations. Bin width 10 metres.
            item['coarsePublicRoofBins']={}
            for ix in range(math.floor(float(x.min()/10)),math.floor(float(x.max()/10))+1):
                for iz in range(math.floor(float(z.min()/10)),math.floor(float(z.max()/10))+1):
                    m=(x>=ix*10)&(x<(ix+1)*10)&(z>=iz*10)&(z<(iz+1)*10)
                    if int(m.sum())>=20:
                        item['coarsePublicRoofBins'][f'{ix*10},{iz*10}']={'count':int(m.sum()),'p50p90':quantile(q[m,2],[50,90])}

        if id=='42706712':
            p=a[inside];x=c*(p[:,0]-fx)+s*(p[:,1]-fz);z=-s*(p[:,0]-fx)+c*(p[:,1]-fz)
            item['standCrossSection']={}
            for lo in range(-27,27,3):
                reg=(x>=lo)&(x<lo+3)&(np.abs(z)<50)
                item['standCrossSection'][str(lo)]={
                    'all':{'count':int(reg.sum()),'p10P50P90P99Max':quantile(p[reg,2],[10,50,90,99,100])},
                    'class6':{'count':int((reg&(p[:,3]==6)).sum()),'p10P50P90P99Max':quantile(p[reg&(p[:,3]==6),2],[10,50,90,99,100])}
                }
        if id=='245699027':
            p=a[inside];x=c*(p[:,0]-fx)+s*(p[:,1]-fz);z=-s*(p[:,0]-fx)+c*(p[:,1]-fz)
            item['bowlCrossSections']={}
            for label,coordinate,transverse,lo,hi in [('east',x,z,38,77),('north',-z,x,36,103),('south',z,x,82,101)]:
                for start in range(lo,hi,3):
                    reg=(coordinate>=start)&(coordinate<start+3)&(np.abs(transverse)<(38 if label=='east' else 18))
                    item['bowlCrossSections'][f'{label}-{start}']={'count':int(reg.sum()),'p10P50P90P99Max':quantile(p[reg,2],[10,50,90,99,100])}
            # 2024 overhead visibly shows an untagged continuation of the north
            # deck beyond the old OSM ring; report only small public rooftop strips.
            x=c*(a[:,0]-fx)+s*(a[:,1]-fz);z=-s*(a[:,0]-fx)+c*(a[:,1]-fz)
            item['northAerialExtension']={}
            for lo in range(75,103,4):
                reg=(x>=29)&(x<=47)&(-z>=lo)&(-z<lo+4)&(a[:,3]==6)
                item['northAerialExtension'][str(lo)]={'count':int(reg.sum()),'p10P50P90P99Max':quantile(a[reg,2],[10,50,90,99,100])}
        if id=='42706714':
            p=a[inside];x=c*(p[:,0]-fx)+s*(p[:,1]-fz);z=-s*(p[:,0]-fx)+c*(p[:,1]-fz)
            item['southRoofCrossSection']={str(lo):{'count':int(((z>=lo)&(z<lo+3)&(np.abs(x)<25)&(p[:,3]==6)).sum()),'p10P50P90P99Max':quantile(p[(z>=lo)&(z<lo+3)&(np.abs(x)<25)&(p[:,3]==6),2],[10,50,90,99,100])} for lo in range(-13,14,3)}
        if id in ('51305117','r7192095:0'):
            # Coarse public-facing roof zones only. These older scan levels
            # calibrate the broad exterior silhouette, not interior layout.
            zones={'51305117':{'northPitched':z<-0.75,'southAnnex':z>0.5},'r7192095:0':{'westernRange':x<-26,'middleRange':(x>=-26)&(x<10),'roofConnector':(x>=10)&(x<24),'easternRange':x>=24}}[id]
            item['publicRoofZones']={k:{'count':int(mask.sum()),'p10p50p90p95p99max':quantile(q[mask,2],[10,50,90,95,99,100])} for k,mask in zones.items()}
        if id=='184803195':
            zones={'northwestRoof':(x<-20)&(z<-40),'northCentralRoof':(x>=-20)&(x<10)&(z<-40),'northeastRoof':(x>30)&(z<-40),'northTower':(x>10)&(x<27)&(z<-65),'westWing':(x<-55)&(z>-38),'eastWingNorth':(x>20)&(z>=-38)&(z<20),'eastWingSouth':(x>20)&(z>=20),'northGreenRoof':(x>-45)&(x<0)&(z<-55)}
            item['historicRoofZones']={k:{'count':int(mask.sum()),'p10p50p90p95p99max':quantile(q[mask,2],[10,50,90,95,99,100])} for k,mask in zones.items()}
            p=a[(~inside)&(edge<3)&(a[:,3]==2)];u=c*(p[:,0]-fx)+s*(p[:,1]-fz);v=-s*(p[:,0]-fx)+c*(p[:,1]-fz)
            item['exteriorGroundZones']={k:{'count':int(mask.sum()),'p10p50p90':quantile(p[mask,2],[10,50,90])} for k,mask in {'northStreet':v<-78,'southPublicRoad':v>72,'westStreet':u<-89,'eastTrailSide':u>79,'courtyard':(u>-54)&(u<20)&(v>-39)}.items()}
        results[id]=item
    # Separate public Holland stack: high, isolated class-6 cluster outside
    # the L-shaped building footprint. Confirm measured top and near ground.
    if '42706690' in results:
        q=a[(a[:,3]==6)&(a[:,2]>335)&(np.hypot(a[:,0]+690.35,a[:,1]+2667.2)<8)]
        if len(q)>10:
            top=q[q[:,2]>=np.percentile(q[:,2],50)];cx,cz=np.median(top[:,:2],axis=0);g=a[(a[:,3]==2)&(np.hypot(a[:,0]-cx,a[:,1]-cz)<5)]
            results['hollandPublicStack']={'count':len(q),'topCenterXZ':[round(cx,3),round(cz,3)],'topP50P90P95Max':quantile(top[:,2],[50,90,95,100]),'topBoundsXZ':np.stack([top[:,:2].min(axis=0),top[:,:2].max(axis=0)]).round(3).tolist(),'groundWithin5m':{'count':len(g),'p10P50P90':quantile(g[:,2],[10,50,90])}}
    return results

def main():
    ap=argparse.ArgumentParser(__doc__)
    ap.add_argument('--dataset',default=DATASET)
    ap.add_argument('--bbox',type=float,nargs=4,default=[-777.0104808517,-2748.6398837077,-602.0104808517,-2438.6398837077],metavar=('X0','Z0','X1','Z1'))
    ap.add_argument('--ids',nargs='+',default=IDS);ap.add_argument('--buildings',type=Path,default=ROOT/'public/atlanta-data/buildings.json')
    ap.add_argument('--coarse-roof-bins',action='store_true');ap.add_argument('--max-bytes',type=int,default=20_000_000);ap.add_argument('--output',type=Path,required=True);ap.add_argument('--ground-output',type=Path)
    args=ap.parse_args()
    if not all(c.isalnum() or c in '_-' for c in args.dataset):raise ValueError('invalid dataset name')
    x0,z0,x1,z1=args.bbox
    if not (0<x1-x0<=500 and 0<z1-z0<=500 and 0<args.max_bytes<=20_000_000):raise ValueError('crop must be <=500m per side and <=20MB')
    manifest=json.loads((ROOT/'public/atlanta-data/manifest.json').read_text());ex,ny=manifest['originProjectedMetres']
    tr=pyproj.Transformer.from_crs(26916,3857,always_xy=True);back=pyproj.Transformer.from_crs(3857,26916,always_xy=True)
    xy=[tr.transform(ex+x,ny-z) for x in (x0,x1) for z in (z0,z1)]
    xybox=[min(p[0] for p in xy),min(p[1] for p in xy),220,max(p[0] for p in xy),max(p[1] for p in xy),400]
    fetch=BoundedFetch(args.max_bytes);base=BUCKET+'/'+args.dataset
    meta=fetch.json(base+'/ept.json');rootb=meta['bounds']
    if str(meta['srs'].get('horizontal'))!='3857' or meta['dataType']!='laszip':raise ValueError('unsupported EPT coordinate/data encoding')
    select={};seen=set()
    def walk(key):
        if key in seen:return
        seen.add(key)
        h=fetch.json(base+'/ept-hierarchy/'+key+'.json')
        for k,v in h.items():
            if k==key and v==-1:continue
            d,*pos=map(int,k.split('-'))
            if d>12:continue
            w=(rootb[3]-rootb[0])/2**d;box=[rootb[i]+pos[i]*w for i in range(3)]
            if not all(box[i]<=xybox[i+3] and box[i]+w>=xybox[i] for i in range(3)):continue
            if v==-1:walk(k)
            elif d>=8:select[k]=v
    walk('0-0-0-0')
    arrays=[]
    for k,v in select.items():
        las=laspy.read(io.BytesIO(fetch.get(base+'/ept-data/'+k+'.laz')))
        x,y=back.transform(np.asarray(las.x),np.asarray(las.y));x=x-ex;z=ny-y;h=np.asarray(las.z);cls=np.asarray(las.classification)
        mask=(x>=x0)&(x<=x1)&(z>=z0)&(z<=z1)&np.isin(cls,[1,2,6])
        arrays.append(np.stack([x[mask],z[mask],h[mask],cls[mask]]).T)
    if not arrays:raise RuntimeError('no point nodes intersect crop')
    a=np.concatenate(arrays)
    if args.ground_output:export_ground(a,args.bbox,[ex,ny],base+'/ept.json',args.ground_output)
    buildings={b['id']:b for b in json.loads(args.buildings.read_text())}
    results=summarize(a,buildings,args.ids,args.coarse_roof_bins)
    args.output.write_text(json.dumps({'dataset':args.dataset,'source':base+'/ept.json','area':args.bbox,'pointCount':len(a),'classCounts':{str(int(k)):int(v) for k,v in zip(*np.unique(a[:,3],return_counts=True))},'downloadedBytes':fetch.used,'selectedNodes':len(select),'originProjectedMetres':[ex,ny],'results':results},indent=2)+'\n')
    print(f'{len(a):,} crop points, {fetch.used:,} downloaded bytes, {len(select)} local nodes')

if __name__=='__main__':main()
