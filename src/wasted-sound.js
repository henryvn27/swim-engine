// Original single low impact and diffuse short tail; no sampled audio or melody.
export const WASTED_DELAY=.170;
export const WASTED_LENGTH=.53;
export function wastedWave(sampleRate){
 const pcm=new Float32Array(Math.round(sampleRate*WASTED_LENGTH));
 let seed=325708,low=0,mid=0,peak=0;
 for(let i=0;i<pcm.length;i++){
  const t=i/sampleRate;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const grit=seed/2147483648-1;
  low+=(grit-low)*.04;mid+=(grit-mid)*.16;
  const attack=Math.min(1,t/.010),end=Math.min(1,(WASTED_LENGTH-t)/.065);
  const weight=.68*Math.sin(2*Math.PI*(62*t+2.45*(1-Math.exp(-26*t))))*Math.exp(-10.2*t);
  const body=.22*Math.sin(2*Math.PI*117*t+.3)*Math.exp(-17*t);
  const strike=.32*(mid-low)*Math.exp(-57*t);
  const tail=.18*low*Math.exp(-6.8*t);
  pcm[i]=attack*end*(weight+body+strike+tail);peak=Math.max(peak,Math.abs(pcm[i]));
 }
 const scale=peak>0?.245/peak:1;for(let i=0;i<pcm.length;i++)pcm[i]*=scale;
 return pcm;
}
