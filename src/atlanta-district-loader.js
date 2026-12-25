import {atlantaDataRoot} from './atlanta-data-root.js';
import {elevationSampler} from './atlanta-terrain.js';
import {siteAdjustedElevation} from './atlanta-site-grades.js';
export class DistrictLoader {
 constructor(terrain,{canopy=false,campus=false,parked=false,dataRoot=atlantaDataRoot(location.href,import.meta.env.BASE_URL)}={}){
  this.rawTerrainAt=elevationSampler(terrain,300);this.terrainAt=siteAdjustedElevation(this.rawTerrainAt);
  this.worker=new Worker(new URL('./atlanta-district-worker.js',import.meta.url),{type:'module'});this.pending=null;this.id=0;
  this.worker.onmessage=({data:m})=>{const p=this.pending;if(!p||p.id!==m.id)return;this.pending=null;clearTimeout(p.timer);if(m.kind==='ready')p.resolve({...m.region,terrainAt:this.terrainAt,rawTerrainAt:this.rawTerrainAt});else p.reject(Error(m.message??'district worker failed'));};
  this.worker.onerror=err=>{const p=this.pending;if(p){clearTimeout(p.timer);this.pending=null;p.reject(Error(err.message??'district worker failed'));}};
  this.worker.postMessage({kind:'init',terrain,canopy,campus,parked,dataRoot});
 }
 load(cx,cz,radius=720,ambient=null){
  if(this.pending)throw Error('district load already pending');
  return new Promise((resolve,reject)=>{const id=++this.id,timer=setTimeout(()=>{if(this.pending?.id===id){this.pending=null;reject(Error('district load timed out'));}},30000);this.pending={id,resolve,reject,timer};this.worker.postMessage({kind:'load',id,cx,cz,radius,ambient});});
 }
 dispose(){if(this.pending){clearTimeout(this.pending.timer);this.pending.reject(Error('district loader disposed'));this.pending=null;}this.worker.terminate();}
}
