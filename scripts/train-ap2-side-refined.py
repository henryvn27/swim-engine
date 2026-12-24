"""Refined experimental SWIM pixel-only adjacent-traffic model.
Keep validation groups disjoint; any already viewed independent result is
development data, never treated as final independent evidence again.
"""
import argparse, importlib.util, json
from pathlib import Path
import numpy as np
spec=importlib.util.spec_from_file_location('patches',Path(__file__).with_name('train-ap2-side-patches.py'))
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)

def read(path):return [json.loads(line) for line in Path(path).read_text().splitlines()]
def eval_rows(rows,mean,std,model):
    x,_,indices=p.rows_to_patches(rows);x=np.clip((x-mean)/std,-5,5)
    prob=p.sigmoid(model(x));out=np.zeros(len(rows),np.float32);np.maximum.at(out,indices,prob)
    return np.array([r['label'] for r in rows]),out
def main():
    a=argparse.ArgumentParser();a.add_argument('development',nargs='+');a.add_argument('--independent');a.add_argument('--out',required=True);args=a.parse_args()
    rows=sum([read(path) for path in args.development],[]);x,py,idx=p.rows_to_patches(rows)
    groups=np.array([r['stationGroup'] for r in rows]);labels=np.array([r['label'] for r in rows])
    train=(groups[idx]<8)&(py>=0);valid=groups>=8
    mean=x[train].mean(0);std=np.maximum(.025,x[train].std(0));x=np.clip((x-mean)/std,-5,5);xt=x[train];yt=py[train]
    candidates=[]
    for positive_weight in (4.,7.):
      weight=np.where(yt==1,positive_weight,1.).astype(np.float32);norm=weight.sum()
      for reg in (.02,.06):
        w=np.zeros(x.shape[1],np.float32);b=0.
        for step in range(500):
          err=(p.sigmoid(xt@w+b)-yt)*weight;lr=.06 if step<300 else .025
          w-=lr*((xt.T@err)/norm+reg*w);b-=lr*err.sum()/norm
        for kind,model,params in [('logistic',lambda z:z@w+b,{'weights':w.tolist(),'bias':b})]:
          prob=np.zeros(len(rows),np.float32);np.maximum.at(prob,idx,p.sigmoid(model(x)))
          for t in np.arange(.35,.96,.05):
            m=p.metrics(labels[valid],prob[valid],float(t))
            # precision and recall gates, FPR bound set before new independent capture.
            score=m['recall']-max(0,.9-m['precision'])*3-max(0,m['fpr']-.12)*3
            candidates.append((score,float(t),kind,params,m))
    rng=np.random.default_rng(2027)
    for width in (24,48):
      w=rng.normal(0,.075,(xt.shape[1],width)).astype(np.float32);b=np.zeros(width,np.float32);v=rng.normal(0,.08,width).astype(np.float32);c=np.float32(0)
      weight=np.where(yt==1,5.,1.).astype(np.float32)
      for epoch in range(100):
        order=rng.permutation(len(xt))
        for first in range(0,len(order),256):
          i=order[first:first+256];z=xt[i];m=weight[i];s=m.sum();h=np.tanh(z@w+b)
          err=(p.sigmoid(h@v+c)-yt[i])*m/s
          dv=h.T@err+.005*v;dc=err.sum();dh=err[:,None]*v[None,:]*(1-h*h)
          dw=z.T@dh+.005*w;db=dh.sum(axis=0);lr=.065 if epoch<60 else .025
          w-=lr*dw;b-=lr*db;v-=lr*dv;c-=lr*dc
      prob=np.zeros(len(rows),np.float32);np.maximum.at(prob,idx,p.sigmoid(np.tanh(x@w+b)@v+c))
      params={'hiddenWeights':w.tolist(),'hiddenBias':b.tolist(),'outputWeights':v.tolist(),'bias':float(c)}
      for t in np.arange(.35,.96,.05):
        m=p.metrics(labels[valid],prob[valid],float(t));score=m['recall']-max(0,.9-m['precision'])*3-max(0,m['fpr']-.12)*3
        candidates.append((score,float(t),'mlp',params,m))
    _,t,kind,params,m=max(candidates,key=lambda v:v[0]);report={'validation':m,'threshold':t,'kind':kind,'trainingExamples':int(train.sum())}
    if args.independent:
      def model(z):
        if kind=='logistic':return z@np.asarray(params['weights'])+params['bias']
        return np.tanh(z@np.asarray(params['hiddenWeights'])+np.asarray(params['hiddenBias']))@np.asarray(params['outputWeights'])+params['bias']
      labels2,prob=eval_rows(read(args.independent),mean,std,model);report['independent']=p.metrics(labels2,prob,t)
    print(json.dumps(report,indent=2));Path(args.out).write_text(json.dumps({'report':report,'mean':mean.tolist(),'std':std.tolist(),'gaps':p.GAPS,'featureVersion':2,**params}))
if __name__=='__main__':main()
