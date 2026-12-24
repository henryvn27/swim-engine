import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pixelGround,groundPixel,createWideRectifier,fuseLaneMeasurements} from '../src/vision-ap2-fusion.js';
const main={x:0,height:1.45,forward:.36,pitch:5,hfov:60,width:320,rows:180};
const wide={x:.07,height:1.45,forward:.36,pitch:7,hfov:112,width:320,rows:180};
test('calibrated projection maps a shared ground point through both forward camera views',()=>{
 const road={x:1.7,z:13};
 for(const camera of [main,wide]){
  const p=groundPixel(road,camera);const q=pixelGround(p,camera);
  assert(Math.abs(q.x-road.x)<1e-6);assert(Math.abs(q.z-road.z)<1e-6);
 }
 assert.equal(pixelGround({x:160,y:0},main),null);
});
test('wide rectification takes real source pixels and does not fabricate paint from no image',()=>{
 const rgba=new Uint8ClampedArray(320*180*4);
 for(let y=0;y<180;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4;rgba[i]=x%256;rgba[i+1]=y;rgba[i+2]=73;rgba[i+3]=255}
 const rectify=createWideRectifier(main,wide);
 const got=rectify({width:320,height:180,rgba});
 const point={x:190,y:130},src=groundPixel(pixelGround(point,main),wide),i=(130*320+190)*4;
 assert(Math.abs(got.rgba[i]-src.x)<2);assert(Math.abs(got.rgba[i+1]-src.y)<2);assert.equal(got.rgba[i+2],73);
 assert.equal(rectify(null),null);
 assert.equal(got.rgba[2],0);
});
const lane=(shift=0,conf=.8)=>({valid:true,confidence:conf,crossTrackNormalized:shift,headingNormalized:shift/2,offsetNormalized:shift,centerX:160+shift*100,farLeft:{x:135+shift*10,y:83},farRight:{x:185+shift*10,y:83},left:{x:22+shift*100,y:175},right:{x:298+shift*100,y:175},leftSamples:[{x:135,y:83}],rightSamples:[{x:185,y:83}]});
test('two independently detected lanes contribute to steering estimate; inconsistent evidence abstains',()=>{
 const a=lane(.05),b=lane(.13);
 const fused=fuseLaneMeasurements(a,b);
 assert(fused.valid);assert.deepEqual(fused.sensorIds,['front-main','front-wide']);
 assert(fused.crossTrackNormalized>a.crossTrackNormalized&&fused.crossTrackNormalized<b.crossTrackNormalized);
 assert.deepEqual(fused.leftSamples,a.leftSamples);
 assert.equal(fuseLaneMeasurements(a,lane(-.4)).valid,false);
 assert.deepEqual(fuseLaneMeasurements(a,{valid:false}).sensorIds,['front-main']);
 assert.equal(fuseLaneMeasurements({valid:false},b).valid,false);
});

test('actual synchronized SWIM main and wide frames both contribute to measured lane estimate',async()=>{
 const {createAP2Detector}=await import('../src/vision-ap2-fusion.js');
 const {readFileSync}=await import('node:fs');
 const frame=id=>({id,width:320,height:180,rgba:readFileSync(new URL('./fixtures/tesla-camera/ap2-'+id+'.rgba',import.meta.url))});
 const detector=createAP2Detector(),main=frame('front-main'),wide=frame('front-wide');
 const fused=detector({frames:[main,wide]});
 assert.equal(fused.valid,true);assert.deepEqual(fused.sensorIds,['front-main','front-wide']);
 assert.deepEqual(detector({frames:[main]}).sensorIds,['front-main']);
 assert.equal(detector({frames:[wide]}).valid,false);
});

test('actual disagreeing wide view does not destroy an independently confirmed current main lane',async()=>{
 const {createAP2Detector}=await import('../src/vision-ap2-fusion.js');
 const {readFileSync}=await import('node:fs');
 const frame=(id,file)=>({id,width:320,height:180,rgba:readFileSync(new URL('./fixtures/tesla-camera/ap2-disagree-'+file+'.rgba',import.meta.url))});
 const prior=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-disagree-prior.json',import.meta.url)));
 const detector=createAP2Detector(),bundle={frames:[frame('front-main','main'),frame('front-wide','wide')]};
 const observed=detector(bundle,prior);
 assert(observed.valid);assert.deepEqual(observed.sensorIds,['front-main']);assert(observed.fusionStatus.includes('Wide disagrees'));
 assert(Math.abs(observed.crossTrackNormalized-prior.crossTrackNormalized)<.07);
 assert.equal(fuseLaneMeasurements(lane(.1),lane(-.3),null).valid,false);
 assert.equal(fuseLaneMeasurements(lane(.1),lane(-.3),lane(.4)).valid,false);
});

test('a real main-camera disagreement can retain independently consistent wide-camera evidence',async()=>{
 const {createAP2Detector}=await import('../src/vision-ap2-fusion.js');
 const {readFileSync}=await import('node:fs');
 const frame=(id,file)=>({id,width:320,height:180,rgba:readFileSync(new URL('./fixtures/tesla-camera/ap2-wide-recovery-'+file+'.rgba',import.meta.url))});
 const prior=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-wide-recovery-prior.json',import.meta.url)));
 const detector=createAP2Detector(),bundle={frames:[frame('front-main','main'),frame('front-wide','wide')]};
 const observed=detector(bundle,prior);
 assert(observed.valid);assert.deepEqual(observed.sensorIds,['front-wide']);assert.equal(observed.leftSamples.length,0);assert.equal(observed.rightSamples.length,0);assert(observed.wideSamples.left.length>0);assert(observed.wideSamples.right.length>0);
 assert(Math.abs(observed.crossTrackNormalized-prior.crossTrackNormalized)<.07);
 assert.equal(detector({frames:[bundle.frames[1]]}).valid,false);
});

test('actual main view is supported even when previous combined confidence is lower',async()=>{
 const {createAP2Detector}=await import('../src/vision-ap2-fusion.js');const {readFileSync}=await import('node:fs');
 const frame=(id,file)=>({id,width:320,height:180,rgba:readFileSync(new URL('./fixtures/tesla-camera/ap2-main-recovery-'+file+'.rgba',import.meta.url))});
 const prior=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-main-recovery-prior.json',import.meta.url)));
 const r=createAP2Detector()({frames:[frame('front-main','main'),frame('front-wide','wide')]},prior);
 assert(r.valid);assert.deepEqual(r.sensorIds,['front-main']);assert(Math.abs(r.crossTrackNormalized-prior.crossTrackNormalized)<.07);
});

test('captured stable main-view geometry beats a different wide corridor even if its pixel support is higher',async()=>{
 const {createAP2Detector}=await import('../src/vision-ap2-fusion.js');const {readFileSync}=await import('node:fs');
 for(const seed of [45,51]){
  const frame=(id,file)=>({id,width:320,height:180,rgba:readFileSync(new URL('./fixtures/tesla-camera/ap2-geometry-'+seed+'-'+file+'.rgba',import.meta.url))});
  const prior=JSON.parse(readFileSync(new URL('./fixtures/tesla-camera/ap2-geometry-'+seed+'-prior.json',import.meta.url)));
  const bundle={frames:[frame('front-main','main'),frame('front-wide','wide')]};
  const observation=createAP2Detector()(bundle,prior);
  assert(observation.valid,JSON.stringify({seed,observation}));
  assert.deepEqual(observation.sensorIds,['front-main']);assert(Math.abs(observation.crossTrackNormalized-prior.mainMeasurement.crossTrackNormalized)<.04);
 }
});

test('a fresh independently measured narrow view can refine far geometry or recover a matching prior, never invent a lane',async()=>{
 const {includeNarrowLane}=await import('../src/vision-ap2-fusion.js');
 const combined=fuseLaneMeasurements(lane(.05),lane(.07)),narrow=lane(.08);
 const refined=includeNarrowLane(combined,narrow,combined);
 assert(refined.valid);assert(refined.sensorIds.includes('front-narrow'));assert.notEqual(refined.headingNormalized,combined.headingNormalized);
 assert.equal(refined.crossTrackNormalized,combined.crossTrackNormalized,'narrow view does not redefine the near corridor');
 assert.deepEqual(includeNarrowLane(combined,lane(-.4),combined).sensorIds,combined.sensorIds);
 const lost={valid:false,reason:'Both lane boundaries not visible'};
 assert.deepEqual(includeNarrowLane(lost,narrow,combined).sensorIds,['front-narrow']);
 assert.equal(includeNarrowLane(lost,narrow,null).valid,false);
 assert.equal(includeNarrowLane(lost,lane(-.4),combined).valid,false);
});

test('one-boundary recovery requires two fresh matching camera observations and recent complete geometry',async()=>{
 const {inferObservedCorridor}=await import('../src/vision-ap2-fusion.js');
 const prior=lane(0),first={side:'right',near:{x:299,y:175},far:{x:186,y:83},samples:[{x:186,y:83}],confidence:.7},second={...first,near:{x:300,y:175},confidence:.6};
 const inferred=inferObservedCorridor(first,second,prior,.3,20);
 assert(inferred?.valid&&inferred.partial);assert.equal(inferred.leftSamples.length,0);assert.deepEqual(inferred.rightSamples,first.samples);
 assert.equal(inferObservedCorridor(first,null,prior,.3,20),null);
 assert.equal(inferObservedCorridor(first,{...second,side:'left'},prior,.3,20),null);
 assert.equal(inferObservedCorridor(first,{...second,near:{x:330,y:175}},prior,.3,20),null);
 assert.equal(inferObservedCorridor(first,second,prior,.95,20),null);
 assert.equal(inferObservedCorridor(first,second,prior,.6,40),null);
});
