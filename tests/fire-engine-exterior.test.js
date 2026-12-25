import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createFireEngineExterior} from '../src/fire-engine-exterior.js';
import {fireClosureAhead,fireVehicles} from '../src/work-zone.js';

test('original fire engine fits the existing static actor envelope exactly',()=>{
 const actor=fireVehicles(fireClosureAhead(43,0)).find(a=>a.incidentRole==='engine');
 const {g}=createFireEngineExterior();
 const b=new T.Box3().setFromObject(g);
 assert.equal(g.name,'RoadsideFireEngine');
 assert(b.min.x>=-actor.width/2-1e-5&&b.max.x<=actor.width/2+1e-5);
 assert(b.min.y>=-1e-5&&b.max.y<=actor.height+1e-5);
 assert(b.min.z>=-actor.length/2-1e-5&&b.max.z<=actor.length/2+1e-5);
 assert(b.max.y>2.75&&b.max.x-b.min.x>2.58&&b.max.z-b.min.z>7.2);
});

test('exterior batches static geometry and preserves independent emissive lamps',()=>{
 const {g,lamps}=createFireEngineExterior();
 assert.equal(lamps.length,4);
 assert.equal(new Set(lamps.map(l=>l.material)).size,4);
 for(const l of lamps){assert(g.children.includes(l));assert(l.material.emissive.r>0);}
 assert(g.children.length<=14);
 const triangles=g.children.reduce((n,o)=>n+(o.geometry.index?.count||o.geometry.attributes.position.count)/3,0);
 assert(triangles<=3200);
 assert(g.children.every(o=>o.geometry.attributes.position.array.every(Number.isFinite)));
});
