import test from 'node:test';import assert from 'node:assert/strict';import{overlaps,contact}from'../src/collision.js';
const a={x:0,z:0,yaw:0,width:1.8,length:4.3};
test('adjacent car with clear space does not falsely collide',()=>{assert(!overlaps(a,{...a,x:2.05,z:1.0}));assert(!overlaps({...a,yaw:.10},{...a,x:2.20,z:1.9}));assert(overlaps(a,{...a,x:1.4,z:1}));});
test('bumper contact and angled crossing',()=>{assert(!overlaps(a,{...a,z:4.35}));assert(overlaps(a,{...a,z:3.9}));assert(overlaps({...a,yaw:Math.PI/3},{...a,x:1.8,z:.3}));});

test('contact gives a separation vector that resolves overlap',()=>{let b={...a,x:1.4,z:0},c=contact(a,b);assert(c&&c.nx<0);assert(!overlaps({...a,x:a.x+c.nx*c.depth,z:a.z+c.nz*c.depth},b))});
