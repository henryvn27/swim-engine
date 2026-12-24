"""Experimental pixel-only camera patch classifier for SWIM. No runtime
scene positions, object IDs or ground-truth labels. Candidate image crops
are projected from fixed virtual camera calibration, then classified on RGB.
The synthetic actor gaps in this script are offline training labels only.
"""
import argparse,json,math
from pathlib import Path
import numpy as np
from PIL import Image

W,H=96,54
GAPS=[-24,-19,-14,-9,-5,-1,3,7,11]
def box_for(side,kind,gap):
    # Coordinate conventions: x right, negative z forward; camera inverse
    # yaw/pitch and perspective. All distances are virtual simulation units.
    position=(side*.94,1.19,.03) if kind=='pillar' else (side*.95,.78,-1.05)
    yaw=math.radians(-side*(65 if kind=='pillar' else 136));pitch=math.radians(-4)
    f=W*.5/math.tan(math.radians((92 if kind=='pillar' else 100)/2))
    points=[]
    for dx in (-.95,.95):
      for dy in (0,1.65):
       for dz in (-2.35,2.35):
        x=side*3.7+dx-position[0];y=dy-position[1];z=-gap+dz-position[2]
        cx=math.cos(yaw)*x-math.sin(yaw)*z;z1=math.sin(yaw)*x+math.cos(yaw)*z
        cy=math.cos(pitch)*y+math.sin(pitch)*z1;cz=-math.sin(pitch)*y+math.cos(pitch)*z1
        if cz>=-.3:continue
        points.append((W*.5+f*cx/-cz,H*.5-f*cy/-cz))
    if len(points)<4:return None
    xmin,xmax=min(x for x,y in points),max(x for x,y in points)
    ymin,ymax=min(y for x,y in points),max(y for x,y in points)
    box=(max(0,int(math.floor(xmin-1))),max(0,int(math.floor(ymin-1))),min(W,int(math.ceil(xmax+1))),min(H,int(math.ceil(ymax+1))))
    x0,y0,x1,y1=box
    if x1-x0<4 or y1-y0<3 or (x1-x0)*(y1-y0)<12:return None
    return box

def patch_features(rgb,box,side):
    x0,y0,x1,y1=box
    patch=np.asarray(Image.fromarray(rgb[y0:y1,x0:x1]).resize((20,16),Image.Resampling.BILINEAR),dtype=np.float32)/255
    if side<0:patch=patch[:,::-1]
    gray=patch@np.array([.2126,.7152,.0722],np.float32)
    dx=np.zeros_like(gray);dy=np.zeros_like(gray)
    dx[:,1:-1]=(gray[:,2:]-gray[:,:-2])*.5;dy[1:-1]=(gray[2:]-gray[:-2])*.5
    mag=np.sqrt(dx*dx+dy*dy);bins=np.minimum(7,(np.mod(np.arctan2(dy,dx),np.pi)/np.pi*8).astype(int))
    features=[]
    for y in range(0,16,4):
     for x in range(0,20,5):
      sl=np.s_[y:y+4,x:x+5]
      hist=np.bincount(bins[sl].ravel(),weights=mag[sl].ravel(),minlength=8).astype(np.float32);v=float(hist.sum())
      hist/=max(.04,v);p=patch[sl];g=gray[sl]
      features.extend(hist.tolist());features.extend([v/20,float(g.mean()),float(g.std()),float(np.mean(p.max(-1)-p.min(-1)))])
    return np.asarray(features,np.float32)

def rows_to_patches(rows):
    xs=[];ys=[];indices=[]
    for i,row in enumerate(rows):
      for frame in row['frames']:
       kind=frame['id'].split('-')[-1];rgb=np.asarray(frame['rgb'],np.uint8).reshape(H,W,3)
       for gap in GAPS:
        box=box_for(row['side'],kind,gap)
        if not box:continue
        distance=abs(row['gap']-gap)
        label=int(row['label'] and distance<=2.6)
        if row['label'] and not label and distance<7:label=-1
        xs.append(patch_features(rgb,box,row['side']));ys.append(label);indices.append(i)
    return np.stack(xs),np.asarray(ys),np.asarray(indices)
def sigmoid(z):return 1/(1+np.exp(-np.clip(z,-30,30)))
def metrics(y,p,t):
    pred=p>=t;tp=int(sum(pred&(y==1)));tn=int(sum(~pred&(y==0)));fp=int(sum(pred&(y==0)));fn=int(sum(~pred&(y==1)))
    return dict(tp=tp,tn=tn,fp=fp,fn=fn,recall=tp/max(1,tp+fn),precision=tp/max(1,tp+fp),fpr=fp/max(1,fp+tn))
def scenario_predictions(w,b,x,idx,n):
    result=np.zeros(n,np.float32);np.maximum.at(result,idx,sigmoid(x@w+b));return result
def main():
    a=argparse.ArgumentParser();a.add_argument('data');a.add_argument('--independent');a.add_argument('--out',default='/private/tmp/swim-ap2-side-patch-v2.json');args=a.parse_args()
    rows=[json.loads(l) for l in Path(args.data).read_text().splitlines()]
    x,py,idx=rows_to_patches(rows);sy=np.array([r['label'] for r in rows]);g=np.array([r['stationGroup'] for r in rows])
    tr=(g[idx]<=6)&(py>=0);val=g==7;test=g>=8
    mean=x[tr].mean(0);std=np.maximum(.025,x[tr].std(0));x=np.clip((x-mean)/std,-5,5)
    weight=np.where(py[tr]==1,4.,1.);norm=weight.sum()
    candidates=[]
    for reg in (.025,.08,.18):
     w=np.zeros(x.shape[1],np.float32);b=0.
     for i in range(650):
      error=(sigmoid(x[tr]@w+b)-py[tr])*weight;lr=.055 if i<350 else .025
      w-=lr*((x[tr].T@error)/norm+reg*w);b-=lr*error.sum()/norm
     scenario=scenario_predictions(w,b,x,idx,len(rows))
     for threshold in (.45,.6,.7,.8,.9,.95):
      m=metrics(sy[val],scenario[val],threshold);score=2*m['precision']*m['recall']/max(1e-9,m['precision']+m['recall'])-max(0,m['fpr']-.12)
      candidates.append((score,threshold,reg,w.copy(),b,m))
    _,threshold,reg,w,b,valid=max(candidates,key=lambda v:v[0]);scenario=scenario_predictions(w,b,x,idx,len(rows))
    report={'trainingPatches':int(tr.sum()),'validation':valid,'exploratoryHeldout':metrics(sy[test],scenario[test],threshold),'threshold':threshold,'regularization':reg}
    if args.independent:
     held=[json.loads(l) for l in Path(args.independent).read_text().splitlines()]
     hx,_,hi=rows_to_patches(held);hx=np.clip((hx-mean)/std,-5,5);hy=np.array([r['label'] for r in held]);report['independent']=metrics(hy,scenario_predictions(w,b,hx,hi,len(held)),threshold)
    print(json.dumps(report,indent=2))
    Path(args.out).write_text(json.dumps({'report':report,'mean':mean.tolist(),'std':std.tolist(),'weights':w.tolist(),'bias':b,'gaps':GAPS,'featureVersion':2}))
if __name__=='__main__':main()
