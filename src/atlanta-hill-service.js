// Power Plant Drive Northwest (OSM 70866271), actual open, narrow,
// continuous paved service road visible in ATL's 2024 aerial. Station-height
// anchors from USGS 2018 classified ground (median within 1.8m; >=5 returns).
// No ground returns through station ~127–153; use bounded interpolation
// between measured ends, not unrelated utility-pit/roof-edge interpolation.
const anchors=[[0,-9.91],[4.4,-9.39],[8.8,-8.85],[13.2,-8.38],[17.7,-7.87],[22.1,-7.36],[26.5,-6.85],[30.9,-6.48],[34.8,-6.4],[38.9,-6.26],[43.1,-6],[47.3,-5.57],[51.4,-5.3],[55.6,-4.96],[59.7,-4.72],[63.9,-4.35],[68,-4.08],[72.2,-3.77],[76.3,-3.45],[80.5,-3.1],[84.7,-2.86],[88.8,-2.5],[93,-2.19],[97.12,-1.88],[101.4,-1.93],[105.8,-1.99],[110.1,-2.01],[114.4,-2.07],[118.7,-2.28],[123,-2.55],[156.9,-3.26],[161.1,-3.68],[169.4,-4.71],[173.6,-5.33],[177.7,-6.2],[181.9,-6.61],[188.2,-6.86]];
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
export function hillServiceHeight(station){for(let i=1;i<anchors.length;i++){const [s1,h1]=anchors[i],[s0,h0]=anchors[i-1];if(station<=s1)return h0+(h1-h0)*clamp((station-s0)/(s1-s0));}return anchors.at(-1)[1];}
export function regradeHillServicePieces(pieces,siteGrid){
 if(!siteGrid)return {count:0,maxCorrection:0};
 let count=0,maxCorrection=0;for(const p of pieces){if(String(p.way)!=='70866271'||p.structure||p.tunnel||p.layer!==0)continue;
  p.hillMeasuredService=true;p.terrainGap=0;count++;
  const v=p.vertices;for(const [i,j,s] of [[0,3,p.station],[6,15,p.station+p.length]]){
   // Preserve exact shared junction cap grades. Transition local measured
   // road back to unchanged neighboring approaches over 12/14m.
   const a=smooth(s/12)*smooth((188.2-s)/14),h=hillServiceHeight(s);
   for(const k of [i,j]){const y=v[k+1],updated=y+(h-y)*a;maxCorrection=Math.max(maxCorrection,Math.abs(updated-y));v[k+1]=updated;}
  }
  v[10]=v[7];v[13]=v[4];
 }
 return {count,maxCorrection};
}
