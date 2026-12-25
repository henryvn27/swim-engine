import test from 'node:test';import assert from 'node:assert/strict';import {drapeLandcover,drapeLandcoverWork} from '../src/atlanta-landcover-drape.js';import {sampleDistrictGround} from '../src/atlanta-pavement.js';
test('landcover conforms to exact triangulated ground including diagonals and mapped holes',()=>{
 const elevation=(x,z)=>Math.sin(x*.21)*4+Math.cos(z*.17)*3,groundAt=sampleDistrictGround(elevation,0,0,50,10,-.85);
 const p={outer:[[-38,-29],[38,-29],[38,29],[-38,29],[-38,-29]],holes:[[[-8,-7],[8,-7],[8,7],[-8,7],[-8,-7]]]};
 const g=drapeLandcover(p,{cx:0,cz:0,radius:50,spacing:10,groundAt,offset:.04}),a=g.attributes.position;
 let n=0,area=0;
 for(let i=0;i<a.count;i+=3){let x=0,y=0,z=0;for(let j=0;j<3;j++){x+=a.getX(i+j)/3;y+=a.getY(i+j)/3;z+=a.getZ(i+j)/3;}assert.ok(Math.abs(y-groundAt(x,z)-.04)<1e-4);assert.ok(!(Math.abs(x)<8&&Math.abs(z)<7));n++;
 const dx=a.getX(i+1)-a.getX(i),dz=a.getZ(i+1)-a.getZ(i),qx=a.getX(i+2)-a.getX(i),qz=a.getZ(i+2)-a.getZ(i);area+=Math.abs(dx*qz-dz*qx)*.5;}
 assert.ok(n>100);assert.ok(Math.abs(area-(76*58-16*14))<.01);g.dispose();
});

test('cooperative drape preserves exact geometry and limits repeated terrain samples',()=>{
 const p={outer:[[-70,-65],[70,-65],[70,65],[-70,65],[-70,-65]],holes:[[[0,0],[30,0],[30,25],[0,25],[0,0]]]};
 let calls=0;const options={cx:0,cz:0,radius:100,spacing:10,groundAt:(x,z)=>{calls++;return x*.03+z*.02;},refined:(x,z)=>x>=0&&z>=0,fineSpacing:2};
 const sync=drapeLandcover(p,options),syncCalls=calls;calls=0;const iterator=drapeLandcoverWork(p,options);let next,steps=0;while(!(next=iterator.next()).done)steps++;
 assert.ok(steps>10);assert.equal(calls,syncCalls);assert.ok(calls<sync.attributes.position.count*.5);
 for(const k of ['position','uv','normal'])assert.deepEqual(next.value.attributes[k].array,sync.attributes[k].array);sync.dispose();next.value.dispose();
});
