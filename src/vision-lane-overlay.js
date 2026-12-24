// Display the accepted RGB evidence only. Preserve gaps and do not draw
// extrapolated paint where the detector did not observe a supported sample.
export function evidencePath(samples=[]){
 const sorted=[...samples].filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).sort((a,b)=>a.y-b.y),runs=[];
 for(const p of sorted){
  const run=runs.at(-1);
  if(!run||p.y-run.at(-1).y>5)runs.push([p]);else run.push(p);
 }
 return runs.filter(run=>run.length>=2).map(run=>run.map((p,i)=>{
  // Fit x against y in a small local window, including a one-sided window
  // at the ends. Averaging x alone while retaining y causes visible hooks
  // on straight sloped markings. Local linear fit preserves straight paint.
  const count=Math.min(5,run.length),start=Math.max(0,Math.min(i-2,run.length-count));
  const nearby=run.slice(start,start+count),xm=nearby.reduce((s,v)=>s+v.x,0)/count,ym=nearby.reduce((s,v)=>s+v.y,0)/count;
  let num=0,den=0;for(const v of nearby){num+=(v.y-ym)*(v.x-xm);den+=(v.y-ym)**2;}
  const x=den?xm+num/den*(p.y-ym):p.x;
  return (i?'L ':'M ')+x.toFixed(1)+' '+p.y.toFixed(1);
 }).join(' ')).join(' ');
}
