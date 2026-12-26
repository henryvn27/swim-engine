import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const main=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),render=fs.readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
test('compile-time flag and actual ordinary rigid entry only select optional concept transport',()=>{
 const m=main.match(/const regularConceptAssetUrl=(.*);/);assert(m);
 const expr=m[1].replace('import.meta.env.VITE_SWIM_CONCEPT_MESHOPT','flag').replace("new URL('./assets/swim-concept-meshopt.glb',import.meta.url).href","candidate");
 const choose=new Function('driverViewsEnabled','flag','candidate','return '+expr);
 assert.equal(choose(true,'true','new.glb'),'new.glb');
 for(const eligible of [false,null,undefined])assert.equal(choose(eligible,'true','new.glb'),null);
 for(const flag of ['false',true,null,undefined])assert.equal(choose(true,flag,'new.glb'),null);
 assert.match(main,/const driverViewsEnabled=regularDriverViewsAllowed\(\{rigid,daily,rankedDrive\}\)/);
 assert.match(main,/polishedHeroPaint:true,regularConceptAssetUrl,driverViewRigFactory:/);
 assert.doesNotMatch(main,/searchParams\.get\(['"]concept-meshopt|localStorage\.getItem\(['"]concept-meshopt/);
});
test('actual renderer hero and garage URL expressions preserve original fallback/FSD isolation',()=>{
 const matches=[...render.matchAll(/concept:(REGULAR_DRIVER_VIEWS[^,}\n]*?conceptUrl)(?=[,}])/g)];assert.equal(matches.length,2);
 assert.equal(matches[0][1],matches[1][1]);
 const choose=new Function('REGULAR_DRIVER_VIEWS','visionFleet','conceptUrl','options','return '+matches[0][1]);
 assert.equal(choose(true,false,'original.glb',{regularConceptAssetUrl:'new.glb'}),'new.glb');
 for(const [regular,vision,opts] of [[false,false,{regularConceptAssetUrl:'new.glb'}],[true,true,{regularConceptAssetUrl:'new.glb'}],[false,true,{regularConceptAssetUrl:'new.glb'}],[true,false,{}],[true,false,null],[true,false,{regularConceptAssetUrl:''}],[true,false,{regularConceptAssetUrl:3}]])assert.equal(choose(regular,vision,'original.glb',opts),'original.glb');
 assert.match(render,/const fastCarUrl=\{mustang:mustangUrl,concept:REGULAR_DRIVER_VIEWS/);
 assert.match(render,/const url=\(\{mustang:mustangUrl,concept:REGULAR_DRIVER_VIEWS/);
 assert.doesNotMatch(render,/swim-concept-meshopt\.glb/);
});
