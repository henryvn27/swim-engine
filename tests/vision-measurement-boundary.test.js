import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../src/'+name,import.meta.url),'utf8');
test('FSD actuation and perception modules do not import the simulated world or traffic state',()=>{
 const modules=['camera-lane-perception.js','camera-lane-gate.js','vision-lane-assist.js','vision-ap1-adjacent-lanes.js','vision-ap1-association.js','vision-ap1-follow.js','vision-ap1-lane-change.js','vision-ap1-signal-queue.js','vision-ap2-fusion.js','vision-ap2-safety.js','vision-ap2-side-model.js','vision-ap2-front-track-overlay.js','vision-ap2-autopark.js','vision-ap2-parking-camera.js','vision-ap2-summon.js','vision-ap2-summon-camera.js','vision-ap2-parking-authority.js'];
 for(const file of modules){const source=read(file);assert(!/from\s+['"][^'"]*(?:rigid-sim|rigid-vehicle|traffic\.js|road-navigation|parking-route|render\.js|@dimforge|three)['"]/.test(source),file+' imports environment truth');assert(!/window\.__swimQA|\bsim\.snapshot\(|\bsim\.traffic\b/.test(source),file+' reads game/debug state');}
});
test('FSD orchestration supplies ego sensor measurements, not the game snapshot, to actuation',()=>{
 const source=read('main-fsd.js');
 const tick=source.slice(source.indexOf('let cruiseOptions=visionRadar?'),source.indexOf('if(rigid&&!wasRanked&&!visionMode)',source.indexOf('let cruiseOptions=visionRadar?')));
 assert(tick.includes('...visionEgo'));assert(tick.includes('speed:visionEgo.speed'));
 assert(!/current\.(?:speed|reverse|yaw|motionHeading|x|z|traffic)|sim\.route|sim\.traffic/.test(tick),'direct game snapshot in controller orchestration');
 assert(!/current\.(?:yaw|motionHeading|speed|reverse)/.test(source),'direct snapshot ego input in FSD entry');
});

test('AP3 navigation intent consumes abstract route and observed measurements, not the physical course',()=>{
 for(const file of ['vision-ap3-route.js','vision-ap3-intent.js']){
  const source=read(file);
  assert(!/from\s+['"][^'"]*(?:vision-ap3-road|vision-ap3-world-route|vision-ap3-gnss|rigid-sim|rigid-vehicle|traffic\.js|render\.js|@dimforge|three)['"]/.test(source),file+' imports environment geometry');
  assert(!/window\.__swimQA|\bsim\.snapshot\(|\bsim\.traffic\b|chassis\.translation\(/.test(source),file+' reads world truth');
 }
});
