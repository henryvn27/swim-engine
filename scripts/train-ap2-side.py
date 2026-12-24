"""Offline SWIM-only synthetic RGB classifier experiment. Not Tesla software.
Training labels come from developer fixture configuration; deployed inference
must consume only actual RGB images. Station groups are held out, never mixed
into training, and a negative result is never a clearance certificate.
"""
import argparse, json
from pathlib import Path
import numpy as np

W,H=96,54
def features(row):
    result=[]
    for suffix in ('pillar','repeater'):
        f=next(f for f in row['frames'] if f['id'].endswith(suffix))
        rgb=np.asarray(f['rgb'],dtype=np.float32).reshape(H,W,3)/255
        if row['side']<0: rgb=rgb[:,::-1]
        gray=rgb@np.array([.2126,.7152,.0722],np.float32)
        dx=np.zeros_like(gray);dy=np.zeros_like(gray)
        dx[:,1:-1]=(gray[:,2:]-gray[:,:-2])*.5
        dy[1:-1]=(gray[2:]-gray[:-2])*.5
        mag=np.sqrt(dx*dx+dy*dy);ang=np.mod(np.arctan2(dy,dx),np.pi)
        bins=np.minimum(7,(ang/np.pi*8).astype(int))
        # Crop to the horizon and road, exclude the very bottom edge/sky.
        for y in (12,21,30,39):
            for x in range(0,W,12):
                sl=np.s_[y:y+9,x:x+12]
                hist=np.bincount(bins[sl].ravel(),weights=mag[sl].ravel(),minlength=8).astype(np.float32)
                strength=float(hist.sum());hist/=max(.04,strength)
                patch=rgb[sl];g=gray[sl]
                result.extend(hist.tolist())
                result.extend([strength/108,float(g.std()),float(np.mean(patch.max(axis=-1)-patch.min(axis=-1)))])
    return np.asarray(result,dtype=np.float32)

def sigmoid(z):return 1/(1+np.exp(-np.clip(z,-35,35)))
def metrics(y,p,threshold):
    predicted=p>=threshold
    tp=int(np.sum(predicted & (y==1)));tn=int(np.sum(~predicted & (y==0)))
    fp=int(np.sum(predicted & (y==0)));fn=int(np.sum(~predicted & (y==1)))
    return dict(tp=tp,tn=tn,fp=fp,fn=fn,recall=tp/max(1,tp+fn),precision=tp/max(1,tp+fp),fpr=fp/max(1,fp+tn),accuracy=(tp+tn)/len(y))

def main():
    a=argparse.ArgumentParser();a.add_argument('data');a.add_argument('--out',default='/private/tmp/swim-ap2-side-model-v1.json');args=a.parse_args()
    rows=[json.loads(l) for l in Path(args.data).read_text().splitlines()]
    x=np.stack([features(r) for r in rows]);y=np.array([r['label'] for r in rows]);g=np.array([r['stationGroup'] for r in rows])
    train=g<=6;val=g==7;test=g>=8
    assert train.any() and val.any() and test.any()
    mean=x[train].mean(axis=0);std=np.maximum(.025,x[train].std(axis=0));x=np.clip((x-mean)/std,-5,5)
    candidates=[]
    for reg in (.015,.04,.10,.20):
        w=np.zeros(x.shape[1],np.float32);b=0.
        for i in range(1400):
            err=sigmoid(x[train]@w+b)-y[train]
            lr=.07 if i<700 else .035
            w-=lr*((x[train].T@err)/train.sum()+reg*w);b-=lr*err.mean()
        pv=sigmoid(x[val]@w+b)
        for threshold in (.35,.45,.55,.65,.75,.85):
            m=metrics(y[val],pv,threshold);score=2*m['precision']*m['recall']/max(1e-9,m['precision']+m['recall'])
            if m['fpr']>.20:score-=.35
            candidates.append((score,reg,threshold,w.copy(),b,m))
    _,reg,threshold,w,b,valid=max(candidates,key=lambda c:c[0])
    evaluation=metrics(y[test],sigmoid(x[test]@w+b),threshold)
    report={'train':int(train.sum()),'validation':int(val.sum()),'test':int(test.sum()),'regularization':reg,'threshold':threshold,'validationMetrics':valid,'heldoutMetrics':evaluation,'qualified':bool(evaluation['precision']>=.9 and evaluation['recall']>=.8 and evaluation['fpr']<=.12)}
    Path(args.out).write_text(json.dumps({'report':report,'mean':mean.tolist(),'std':std.tolist(),'weights':w.tolist(),'bias':b,'width':W,'height':H,'featureVersion':1}))
    print(json.dumps(report,indent=2))
if __name__=='__main__':main()
