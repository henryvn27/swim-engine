import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {detectLanePair,detectObservedBoundary} from '../src/camera-lane-perception.js';
import {createWideRectifier,AP2_MAIN,AP2_NARROW} from '../src/vision-ap2-fusion.js';

// Exact pre-optimization outputs from committed rendered RGB fixtures.
test('CPU optimization preserves actual RGB lane evidence and rectified pixels exactly',()=>{
 const dir=new URL('./fixtures/tesla-camera/',import.meta.url),frames=fs.readdirSync(dir).filter(n=>n.endsWith('.rgba')).sort().map(n=>({n,rgba:fs.readFileSync(new URL(n,dir)),width:320,height:180})).filter(f=>f.rgba.length===320*180*4);
 assert.equal(frames.length,24);
 const priors=frames.map(f=>detectLanePair(f)).filter(r=>r.valid).slice(0,5),lh=createHash('sha256'),rh=createHash('sha256'),rectifiers=[createWideRectifier(),createWideRectifier(AP2_MAIN,AP2_NARROW)];
 assert.equal(priors.length,5);
 for(const f of frames){
  lh.update(JSON.stringify(detectLanePair(f)));
  for(const p of priors){lh.update(JSON.stringify(detectLanePair(f,p)));lh.update(JSON.stringify(detectObservedBoundary(f,p)));}
  for(const fn of rectifiers)rh.update(fn(f).rgba);
 }
 assert.equal(lh.digest('hex'),'7cbedef9ded33bc5aab3245ac836c4d40ea4decba6642ab6efe00b90f9bcc034');
 assert.equal(rh.digest('hex'),'88ee8b57b37ee6f1d0c2f24f252f8dea540cbd5dc4980e791268bfa1e64573d4');
});
