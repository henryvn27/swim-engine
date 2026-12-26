import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {create911Cockpit} from '../src/cockpit-911.mjs';
test('actual display active surface fully visible from new eye: no dash or trim crossing',()=>{
 const c=create911Cockpit(T);c.group.visible=true;c.group.updateMatrixWorld(true);
 const eye=new T.Vector3(-.38,1.085,.46),blocked=[];
 for(let ix=0;ix<=32;ix++)for(let iy=0;iy<=24;iy++){
 const q=new T.Vector3(.068-.118+.236*ix/32,.813-.065+.13*iy/24,-.3635);
 const ray=new T.Raycaster(eye,q.clone().sub(eye).normalize()),h=ray.intersectObject(c.group,true)[0];
 const disp=h&&['11181d','536775','d1dde2'].includes(h.object.material.color.getHexString())&&Math.abs(h.point.z-q.z)<.006;
 if(!disp)blocked.push({x:+q.x.toFixed(3),y:+q.y.toFixed(3),mat:h?.object.material.color.getHexString(),z:h?.point.z});
 }
 console.log('blocked screen samples',blocked.length,'of',33*25);assert.equal(blocked.length,0,JSON.stringify(blocked.slice(0,12)));
 c.dispose();
});
