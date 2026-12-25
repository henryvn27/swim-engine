// Use the existing exact clipping machinery to remove the obscured visual
// terrain below these already physical, source-constrained turf transitions.
// Rejoin them into one indexed ground mesh with continuous world UVs. This
// changes no underlying collision heights or road/footway triangles.
import {createPavementTerrainClipper} from './atlanta-pavement.js';
export function integratePcmTurfVisual(land,pavement){
 const turf=pavement?.pcmTurf;if(!turf?.length)return land;
 const ground=createPavementTerrainClipper({pcmTurf:turf},{west:1975,east:2010,north:-2559,south:-2504,forceClip:true,onlyTypes:['pcmTurf'],preserveVerticalOutsideSite:true})(land);
 const vertices=[],uv=[],indices=[],map=new Map();
 const point=(x,y,z)=>{const key=[x,y,z].map(v=>Math.round(v*1000)).join(',');let i=map.get(key);if(i==null){i=vertices.length/3;map.set(key,i);vertices.push(x,y,z);uv.push(x/5,z/5);}return i;};
 for(const i of ground.indices){const j=i*3;indices.push(point(ground.vertices[j],ground.vertices[j+1],ground.vertices[j+2]));}
 for(let i=0;i<turf.length;i+=3)indices.push(point(turf[i],turf[i+1],turf[i+2]));
 return {vertices:new Float32Array(vertices),uv:new Float32Array(uv),indices:new Uint32Array(indices),terrainCuts:ground.terrainCuts,terrainClosures:ground.terrainClosures};
}
