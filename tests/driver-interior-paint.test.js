import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeCockpitBackfacePaint} from '../src/driver-interior-paint.js';
test('cockpit-only material clone preserves front paint and changes only actual backfacing fragments',()=>{
 const source=new T.MeshStandardMaterial({name:'nightline-body_Carpaint Simple Ruby_0',color:0xff0000,side:T.DoubleSide,roughness:.31,metalness:.43});
 const variant=makeCockpitBackfacePaint(T,source);
 assert.notEqual(variant,source);assert.equal(variant.color.getHex(),source.color.getHex());assert.equal(source.roughness,.31);assert.equal(variant.side,T.DoubleSide);
 const shader={fragmentShader:T.ShaderLib.standard.fragmentShader};variant.onBeforeCompile(shader,null);
 assert(shader.fragmentShader.includes('if (!gl_FrontFacing) diffuseColor.rgb ='));
 assert(shader.fragmentShader.includes('if (!gl_FrontFacing) roughnessFactor ='));
 assert(shader.fragmentShader.includes('if (!gl_FrontFacing) metalnessFactor ='));
 assert.notEqual(shader.fragmentShader,T.ShaderLib.standard.fragmentShader);
 assert.notEqual(variant.customProgramCacheKey(),source.customProgramCacheKey());
 assert.equal(makeCockpitBackfacePaint(T,new T.MeshStandardMaterial({side:T.FrontSide})),null);
});
