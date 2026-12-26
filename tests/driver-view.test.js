import test from 'node:test';
import assert from 'node:assert/strict';
import {
 CAMERA_MODE, cameraModeLabel, supportedCameraModes, resolveCameraMode,
 decodeCameraPreference, encodeCameraPreference, nextCameraMode,
 beginCameraReplay, endCameraReplay, effectiveCameraView, mountedCameraPose
} from '../src/driver-view.js';

const {CHASE,FORWARD,HOOD,COCKPIT}=CAMERA_MODE;
const none={}, hood={hood:true}, all={hood:true,cockpit:true};
test('mode indexes preserve legacy 0 chase and 1 clean forward',()=>{
 assert.deepEqual(CAMERA_MODE,{CHASE:0,FORWARD:1,HOOD:2,COCKPIT:3});
 assert.deepEqual([CHASE,FORWARD,HOOD,COCKPIT].map(cameraModeLabel),['Chase','Forward','Hood','Cockpit']);
});
test('old persisted hood is legacy forward, never new mounted hood',()=>{
 assert.equal(decodeCameraPreference('hood'),FORWARD);
 assert.equal(decodeCameraPreference('chase'),CHASE);
 assert.equal(decodeCameraPreference('hood-mounted'),HOOD);
 assert.equal(decodeCameraPreference('cockpit'),COCKPIT);
 for(const bad of [null,undefined,'',{},'future','2',2])assert.equal(decodeCameraPreference(bad),CHASE);
 assert.equal(encodeCameraPreference(FORWARD),'hood'); // retain old version compatibility
 assert.equal(encodeCameraPreference(HOOD),'hood-mounted');
 for(const mode of Object.values(CAMERA_MODE)) assert.equal(decodeCameraPreference(encodeCameraPreference(mode)),mode);
});
test('unsupported per-vehicle mounts cannot become selectable',()=>{
 assert.deepEqual(supportedCameraModes(none),[CHASE,FORWARD]);
 assert.deepEqual(supportedCameraModes(hood),[CHASE,FORWARD,HOOD]);
 assert.deepEqual(supportedCameraModes({cockpit:true}),[CHASE,FORWARD,COCKPIT]);
 assert.deepEqual(supportedCameraModes({hood:'yes',cockpit:1}),[CHASE,FORWARD]);
 assert.deepEqual(supportedCameraModes(all),[CHASE,FORWARD,HOOD,COCKPIT]);
 assert.equal(resolveCameraMode(HOOD,none),FORWARD);
 assert.equal(resolveCameraMode(COCKPIT,hood),FORWARD);
 assert.equal(resolveCameraMode(COCKPIT,all),COCKPIT);
 assert.equal(resolveCameraMode(99,all),CHASE);
});
test('cycle follows all four views only when validated and skips unavailable',()=>{
 let mode=CHASE;
 for(const expected of [FORWARD,HOOD,COCKPIT,CHASE])assert.equal(mode=nextCameraMode(mode,all),expected);
 mode=CHASE;
 for(const expected of [FORWARD,CHASE]) assert.equal(mode=nextCameraMode(mode,none),expected);
 assert.equal(nextCameraMode(FORWARD,{cockpit:true}),COCKPIT);
 assert.equal(nextCameraMode(COCKPIT,hood),HOOD);
});
test('rear, menu and scripted replay override effective view without mutating choice',()=>{
 const selected=COCKPIT, before=Object.freeze({mode:selected,rear:true});
 assert.equal(effectiveCameraView(selected,{rear:true},all),'rear');
 assert.equal(effectiveCameraView(selected,{menu:true,rear:true},all),'chase');
 assert.equal(effectiveCameraView(selected,{replay:true,rear:true},all),'chase');
 assert.equal(effectiveCameraView(selected,{},all),'cockpit');
 assert.equal(effectiveCameraView(selected,{},none),'forward');
 const replay=beginCameraReplay(before);
 assert.deepEqual(replay,{mode:CHASE,rear:false,saved:{mode:COCKPIT,rear:true}});
 assert.deepEqual(before,{mode:COCKPIT,rear:true});
 assert.deepEqual(endCameraReplay(replay.saved,all),before);
 assert.deepEqual(endCameraReplay(replay.saved,none),{mode:FORWARD,rear:true});
});
const close=(actual,expected,eps=1e-9)=>{assert.equal(actual.length,expected.length);for (let i=0;i<actual.length;i++) assert.ok(Math.abs(actual[i]-expected[i])<eps,`${actual} != ${expected}`)};
const mount={position:[-.34,1.1,.32],direction:[0,0,-1]};
test('calibrated mount is transformed by actual normalized car pose, never inferred road heading',()=>{
 const pose=mountedCameraPose(mount,{position:[100,7,-300],quaternion:[0,0,0,1]});
 close(pose.position,[99.66,8.1,-299.68]);close(pose.target,[99.66,8.1,-319.68]);close(pose.up,[0,1,0]);
 const q=[0,Math.SQRT1_2,0,Math.SQRT1_2];
 const turned=mountedCameraPose(mount,{position:[100,7,-300],quaternion:q});
 close(turned.position,[100.32,8.1,-299.66]);close(turned.target,[80.32,8.1,-299.66]);
});
test('pitch and roll follow car mount while up remains finite and perpendicular',()=>{
 const pitch=mountedCameraPose({position:[0,1,0],direction:[0,0,-1]},{position:[0,0,0],quaternion:[Math.SQRT1_2,0,0,Math.SQRT1_2]});
 close(pitch.position,[0,0,1]);close(pitch.target,[0,20,1]);
 assert.ok(pitch.up.every(Number.isFinite)); assert.ok(Math.abs(pitch.up[1])<1e-8);
 const roll=mountedCameraPose({position:[-1,1,0],direction:[0,0,-5]},{position:[0,0,0],quaternion:[0,0,Math.SQRT1_2,Math.SQRT1_2]});
 close(roll.position,[-1,-1,0]);close(roll.target,[-1,-1,-20]);close(roll.up,[0,1,0]);
});
test('malformed, degenerate or nonfinite anchor rejects instead of fabricating mount',()=>{
 for(const bad of [null,{position:[0,1,0],direction:[0,0,0]},{position:[0,NaN,0],direction:[0,0,-1]}])
  assert.equal(mountedCameraPose(bad,{position:[0,0,0],quaternion:[0,0,0,1]}),null);
 assert.equal(mountedCameraPose(mount,{position:[0,0,0],quaternion:[0,0,0,0]}),null);
 assert.equal(mountedCameraPose(mount,{position:[0,0,Infinity],quaternion:[0,0,0,1]}),null);
});
test('car switch silently falls back to available views without changing saved preference',()=>{
 const persisted=encodeCameraPreference(COCKPIT);
 assert.equal(resolveCameraMode(decodeCameraPreference(persisted),none),FORWARD);
 assert.equal(nextCameraMode(FORWARD,none),CHASE);
 assert.equal(resolveCameraMode(decodeCameraPreference(persisted),hood),FORWARD);
 assert.equal(nextCameraMode(FORWARD,hood),HOOD);
 assert.equal(nextCameraMode(HOOD,hood),CHASE);
 assert.equal(persisted,'cockpit');
 assert.equal(resolveCameraMode(decodeCameraPreference(persisted),all),COCKPIT);
});
