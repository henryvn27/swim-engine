import assert from 'node:assert/strict';import{test}from'node:test';
import{imageSupportedLead}from'../src/vision-ap2-front-track-overlay.js';
const config={position:[0,1.45,-.36],yaw:0,pitch:-5,hfov:60},lead={rangeM:15,bearingDeg:0,rangeRateMps:-2,returnCount:3},association={status:'tracked',time:1,lead};
test('front camera overlays do not invent a box from radar alone, stale frames or a uniform image',()=>{
 const rgba=new Uint8ClampedArray(320*180*4).fill(100),frame={id:'front-main',width:320,height:180,rgba,time:1};
 assert.equal(imageSupportedLead(frame,config,association,1),null);
 assert.equal(imageSupportedLead(frame,config,{...association,time:.5},1),null);
 assert.equal(imageSupportedLead(frame,config,{status:'clear',time:1},1),null);
});
test('a synchronized radar track and visible rectangular image support can produce a bounded annotation',()=>{
 const rgba=new Uint8ClampedArray(320*180*4);for(let y=0;y<180;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4,v=x>=144&&x<=175&&y>=64&&y<=89?225:50;rgba[i]=rgba[i+1]=rgba[i+2]=v;rgba[i+3]=255;}
 const r=imageSupportedLead({id:'front-main',width:320,height:180,rgba,time:1},config,association,1);
 assert(r);assert(r.x0>=0&&r.x1<320&&r.y0>=0&&r.y1<180);assert.equal(r.rangeM,15);
});
function fixture(rect,occluded=false){
 const rgba=new Uint8ClampedArray(320*180*4);
 for(let y=0;y<180;y++)for(let x=0;x<320;x++){
  const i=(y*320+x)*4,inVehicle=x>=rect[0]&&x<=rect[2]&&y>=rect[1]&&y<=rect[3];
  const value=inVehicle&&(!occluded||x<rect[0]+3)?48:y<72?174:114;
  rgba[i]=rgba[i+1]=rgba[i+2]=value;rgba[i+3]=255;
 }
 return{id:'front-main',width:320,height:180,rgba,time:1};
}
test('image boundary fitting centers the box when a taller SUV sits off the radar centroid',()=>{
 const expected=[149,55,181,89],result=imageSupportedLead(fixture(expected),config,association,1);
 assert(result);for(const [i,k] of ['x0','y0','x1','y1'].entries())assert(Math.abs(result[k]-expected[i])<=1,k+': '+JSON.stringify(result));
});
test('a thin pole, road horizon, or unseen vehicle does not establish four box boundaries',()=>{
 assert.equal(imageSupportedLead(fixture([149,55,181,89],true),config,association,1),null);
});
test('a tall vehicle is outlined from its roof rather than its bumper',()=>{
 const rgba=new Uint8ClampedArray(320*180*4);
 for(let y=0;y<180;y++)for(let x=0;x<320;x++){
  const i=(y*320+x)*4;
  // Tapered tall truck roof, full body, brighter bumper inside silhouette.
  const edge=Math.max(0,Math.ceil((51-y)/2)),inside=x>=149+edge&&x<=172-edge&&y>=46&&y<=78;
  const value=inside?(y>=69&&y<=72?162:48):y<70?175:110;
  rgba[i]=rgba[i+1]=rgba[i+2]=value;rgba[i+3]=255;
 }
 const r=imageSupportedLead({id:'front-main',width:320,height:180,rgba,time:1},config,{...association,lead:{...lead,rangeM:23}},1);
 assert(r);assert(Math.abs(r.x0-149)<=1&&Math.abs(r.x1-172)<=1&&Math.abs(r.y0-46)<=1&&Math.abs(r.y1-78)<=2,JSON.stringify(r));
});
test('actual AP3 front-main truck frame encloses the full visible silhouette',async()=>{
 const {readFile}=await import('node:fs/promises'),{gunzipSync}=await import('node:zlib');
 const base=new URL('./fixtures/tesla-camera/',import.meta.url);
 const data=JSON.parse(await readFile(new URL('ap3-lead-truck.json',base),'utf8'));
 const rgba=new Uint8ClampedArray(gunzipSync(await readFile(new URL('ap3-lead-truck.rgba.gz',base))));
 const r=imageSupportedLead({...data.frame,rgba},config,data.association,data.frame.time);
 assert(r);for(const [i,k] of ['x0','y0','x1','y1'].entries())assert(Math.abs(r[k]-data.expected[i])<=1,k+': '+JSON.stringify(r));
});
