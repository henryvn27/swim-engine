import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {regularDriverViewsAllowed,driverCameraStorageKey,driverCameraLabel,decodeLegacyCameraPreference,resolveCameraMode,supportedCameraModes} from '../src/driver-view.js';
test('mounted camera default is ordinary regular rigid casual only, no query or public ranked/Daily override',()=>{
 assert.equal(regularDriverViewsAllowed({rigid:true}),true);
 for(const s of [{rigid:true,daily:true},{rigid:true,rankedDrive:true},{rigid:false},{rigid:1},{rigid:true,daily:null},{rigid:true,rankedDrive:'true'}])assert.equal(regularDriverViewsAllowed(s),false);
 assert.equal(driverCameraStorageKey(true),'swim.camera.driver.v1');assert.equal(driverCameraStorageKey(false),'swim.camera.v1');
 assert.equal(decodeLegacyCameraPreference('hood'),1);for(const bad of ['hood-mounted','cockpit','forward','invalid',null,3])assert.equal(decodeLegacyCameraPreference(bad),0);
 assert.equal(driverCameraLabel(1,false),'Hood');assert.equal(driverCameraLabel(1,true),'Forward');
 assert.deepEqual(supportedCameraModes({}),[0,1]);assert.equal(resolveCameraMode(3,{}),1);
});
test('actual main entry guards profiles, dynamic ranked ticket forces legacy before start; FSD no rig',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
 assert.match(main,/const driverViewsEnabled=regularDriverViewsAllowed\(\{rigid,daily,rankedDrive\}\)/);
 assert.doesNotMatch(main,/driver-views|swim\.camera\.preview/);
 assert.match(main,/driverViewsEnabled&&saved!==null\?decodeCameraPreference\(saved\):decodeLegacyCameraPreference/);
 assert.match(main,/const cameraCapabilities=\(\)=>cameraRankedLocked\?\{\}/);
 assert.match(main,/wasRanked=true;cameraRankedLocked=true;world\.camType=resolveCameraMode\(world\.camType,\{\}\);/);
 assert.match(main,/driverCameraStorageKey\(driverViewsEnabled&&!cameraRankedLocked\)/);
 assert.match(main,/driverViewRigFactory:driverViewProfile\?\(T,player,camera\)=>new DriverViewRig\(T,player,camera,driverViewProfile\):null/);
 assert.doesNotMatch(render,/import \{DriverViewRig\}/);
 assert.match(render,/const REGULAR_DRIVER_VIEWS=import\.meta\.env\.VITE_SWIM_VISION!=='true';/);
 assert.match(render,/if\(REGULAR_DRIVER_VIEWS&&!visionFleet\)\{/);
 assert.match(main,/dailyWatch=\{player,origin,fromHome,playing:true,last:null,acc:0,camera:world\.camType,rear:world\.rearView\}/);
 assert.match(main,/world\.camType=camera;world\.rearView=rear;world\.cameraStarted=false/);
});
