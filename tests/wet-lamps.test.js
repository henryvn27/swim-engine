import test from 'node:test';
import assert from 'node:assert/strict';
import {WET_LAMP_CAP,makeWetLampMaterial,wetLampFootprint,wetLampTexturePixels} from '../src/wet-lamps.js';

test('wet glints keep a soft bounded strip instead of an illuminated rectangle',()=>{
 const width=32,height=96,p=wetLampTexturePixels(width,height);
 const alpha=(x,y)=>p[(y*width+x)*4+3];
 assert.equal(p.length,width*height*4);
 for(let y=0;y<height;y++){assert.equal(alpha(0,y),0);assert.equal(alpha(width-1,y),0);}
 assert(alpha(16,64)>120);
 assert(alpha(16,64)>3*alpha(16,4));
 assert(alpha(16,64)>3*alpha(16,95));
});
test('braking increases a rear reflection without making the player and traffic identical',()=>{
 const brake=wetLampFootprint('tail',true),tail=wetLampFootprint('tail',false),playerBrake=wetLampFootprint('hero-tail',true),head=wetLampFootprint('head');
 assert(brake.length>tail.length&&brake.width>tail.width);
 assert(playerBrake.length<brake.length);
 assert(head.length>brake.length);
 assert((head.color&255)>((head.color>>16)&255));
 assert.equal(WET_LAMP_CAP,162);
});
test('wet lamp material reuses one transparent non-depth-writing pass with world-locked texture breakup',()=>{
 const material=makeWetLampMaterial();
 assert.equal(material.depthWrite,false);
 assert.equal(material.toneMapped,false);
 const shader={vertexShader:'#include <project_vertex>',fragmentShader:'#include <alphatest_fragment>'};
 material.onBeforeCompile(shader);
 assert.match(shader.vertexShader,/instanceMatrix\*wetLampProjected/);
 assert.match(shader.fragmentShader,/vWetLampWorld.xz/);
 assert.match(shader.fragmentShader,/smoothstep\(42\.0,95\.0,range\)/);
});
