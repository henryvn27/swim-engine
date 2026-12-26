import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Color,InstancedMesh,PlaneGeometry} from 'three';
import {makeWetLampMaterial,wetLampFootprint} from '../src/wet-lamps.js';
import * as regular from '../src/regular-wet-glints.js';
const rgb=c=>new Color(c).toArray().map(Math.fround);
const shader=()=>({vertexShader:'void main(){\n#include <project_vertex>\n}',fragmentShader:'void main(){\n#include <alphatest_fragment>\n}'});
function oldShader(material){const x=shader();material.onBeforeCompile(x,{});return x;}
test('actual InstancedMesh Float32 palette is unambiguous; no near, default or scaled tint classified',()=>{
 const material=makeWetLampMaterial(),mesh=new InstancedMesh(new PlaneGeometry(1,1),material,10);
 const kinds=[['head',false,true],['beam',false,true],['hero-tail',false,false],['hero-tail',true,false],['tail',false,false],['tail',true,false]];
 for(const [i,[kind,braking,expected]] of kinds.entries()){
  const color=new Color(wetLampFootprint(kind,braking).color);mesh.setColorAt(i,color);
  const data=Array.from(mesh.instanceColor.array.slice(i*3,i*3+3));
  assert.deepEqual(data,rgb(wetLampFootprint(kind,braking).color));assert.equal(regular.isEncodedWetFrontRGB(data),expected,kind);
 }
 const whites=[1,1,1],black=[0,0,0],scaled=rgb(wetLampFootprint('beam').color).map(x=>Math.fround(x*.45));
 for(const value of [whites,black,scaled,[NaN,0,1],null,[...rgb(wetLampFootprint('head').color)].map((x,i)=>i===0?Math.fround(x+1e-6):x)])assert.equal(regular.isEncodedWetFrontRGB(value),false);
 const front=rgb(wetLampFootprint('head').color),bits=new Uint32Array(new Float32Array(front).buffer);bits[0]++;
 assert.equal(regular.isEncodedWetFrontRGB(Array.from(new Float32Array(bits.buffer))),false,'one ULP does not classify');
});
test('actual old callback invoked once with receiver, exact shader only fronts .77, rear original and color define guard',()=>{
 const mesh=new InstancedMesh(new PlaneGeometry(1,1),makeWetLampMaterial(),8),material=mesh.material,old=material.onBeforeCompile,oldKey=material.customProgramCacheKey(),before=oldShader(material);
 const decorated=regular.createRegularWetGlints(mesh);assert.equal(decorated.setEnabled(true),true);assert.notEqual(material.customProgramCacheKey(),oldKey);
 const x=shader();material.onBeforeCompile(x,{});
 assert(x.vertexShader.includes('#ifdef USE_INSTANCING_COLOR'));assert(x.vertexShader.includes('all(equal(instanceColor,'));assert(x.vertexShader.includes('vRegularWetFront=0.0;'));
 const constants=[...x.vertexShader.matchAll(/all\(equal\(instanceColor,vec3\(([^)]+)\)\)\)/g)].map(m=>m[1].split(',').map(v=>Math.fround(Number(v))));
 assert.deepEqual(constants,['head','beam'].map(kind=>rgb(wetLampFootprint(kind).color)));
 assert(x.fragmentShader.includes('if(vRegularWetFront>.5) strip=.77;'));assert(x.fragmentShader.includes('float strip = .54+.46*smoothstep'));assert(x.fragmentShader.includes('diffuseColor.a *= strip*'));
 assert.equal(decorated.setEnabled(false),false);assert.equal(material.onBeforeCompile,old);assert.equal(material.customProgramCacheKey(),oldKey);assert.deepEqual(oldShader(material),before);
});
test('descriptor restoration, actual version increments once per toggle, receiver and exact legacy key',()=>{
 const material=makeWetLampMaterial(),mesh={material},callback=material.onBeforeCompile;
 let receiver,glRenderer;const observed=function(s,r){receiver=this;glRenderer=r;callback(s,r);};Object.defineProperty(material,'onBeforeCompile',{value:observed,writable:true,configurable:true,enumerable:false});
 const oldCompile=Object.getOwnPropertyDescriptor(material,'onBeforeCompile'),oldKey=Object.getOwnPropertyDescriptor(material,'customProgramCacheKey'),key=material.customProgramCacheKey(),version=material.version;
 const d=regular.createRegularWetGlints(mesh),r={};assert(d.setEnabled(true));assert.equal(material.version,version+1);assert(d.setEnabled(true));assert.equal(material.version,version+1);material.onBeforeCompile(shader(),r);assert.equal(receiver,material);assert.equal(glRenderer,r);
 assert.equal(d.setEnabled(false),false);assert.equal(material.version,version+2);assert.deepEqual(Object.getOwnPropertyDescriptor(material,'onBeforeCompile'),oldCompile);assert.deepEqual(Object.getOwnPropertyDescriptor(material,'customProgramCacheKey'),oldKey);assert.equal(material.customProgramCacheKey(),key);
 assert.equal(d.setEnabled(false),false);assert.equal(material.version,version+2);
});
test('shader missing or duplicated exact needle fails closed, no partially modified shader',()=>{
 const material=makeWetLampMaterial(),mesh={material};
 const old=material.onBeforeCompile;material.onBeforeCompile=function(s,r){old.call(this,s,r);s.fragmentShader=s.fragmentShader.replace('diffuseColor.a *= strip*','diffuseColor.a *= other*');};
 const before=oldShader(material),d=regular.createRegularWetGlints(mesh);d.setEnabled(true);assert.deepEqual(oldShader(material),before);assert.equal(d.status,'unsupported');d.setEnabled(false);
 const duplicate=makeWetLampMaterial(),original=duplicate.onBeforeCompile;duplicate.onBeforeCompile=function(s,r){original.call(this,s,r);const needle='vWetLampWorld=(modelMatrix*wetLampProjected).xyz;';s.vertexShader=s.vertexShader.replace(needle,needle+needle);};
 const duplicateBefore=oldShader(duplicate),e=regular.createRegularWetGlints({material:duplicate});e.setEnabled(true);assert.deepEqual(oldShader(duplicate),duplicateBefore);assert.equal(e.status,'unsupported');e.setEnabled(false);
});
test('regular-only source preserves all excluded lifecycle paths and no FSD module import',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),fsd=readFileSync(new URL('../src/main-fsd.js',import.meta.url),'utf8'),render=readFileSync(new URL('../src/render.js',import.meta.url),'utf8');
 assert.match(main,/createRegularWetGlints\(world\.wetLights\)/);assert.match(main,/rigid&&!daily&&!rankedDrive/);assert.match(main,/!wasRanked&&!rankedUI\?\.active\(\)&&!qaReplay&&!dailyWatch&&!homeOpen&&!garageOpen&&!worldOpen&&!paused/);
 assert.match(main,/function tick\(now\)\{\s*syncRegularWetGlints\(\)/);assert.match(main,/function frameWorldSettings\(\)\{\s*syncRegularWetGlints\(\)/);
 assert.match(main,/function changeDrivePage\(url,action='assign'\)\{\s*regularWetGlints\?\.setEnabled\(false\)/);
 assert.match(main,/start:ticket=>\{\s*usage\.end\('mode_change'\);wasRanked=true;cameraRankedLocked=true;world\.camType=resolveCameraMode\(world\.camType,\{\}\);regularWetGlints\?\.setEnabled\(false\);\$\('#camera'\)\.textContent=/);
 assert.match(main,/beginRecording:rulesVersion=>\{[\s\S]*?regularWetGlints\?\.setEnabled\(false\)/);
 assert.match(main,/function openGarage\(\)\{[^\n]*regularWetGlints\?\.setEnabled\(false\)/);
 assert.doesNotMatch(fsd,/regular-wet-glints|createRegularWetGlints/);assert.doesNotMatch(render,/regular-wet-glints|createRegularWetGlints/);
 assert.equal((render.match(/this\.wetLights\.setColorAt\(/g)??[]).length,1);
 assert.equal((render.match(/addWetLampPair\(/g)??[]).length,4);
 assert.match(render,/wetColor\.setHex\(info\.color\);[\s\S]*?if\(navigation&&kind==='beam'\)wetColor\.multiplyScalar\(\.45\);[\s\S]*?this\.wetLights\.setColorAt\(wetCount\+\+,wetColor\)/);
 assert.match(render,/addWetLampPair\(px,pz,beamYaw,this\.heroSpec\.width,this\.heroSpec\.length,'beam',false\)/);
 assert.match(render,/addWetLampPair\(px,pz,beamYaw,this\.heroSpec\.width,this\.heroSpec\.length,'hero-tail',!!s\.braking\)/);
 assert.match(render,/addWetLampPair\(x,z,angle,v\.width,v\.length,'head',false\)/);assert.match(render,/addWetLampPair\(x,z,angle,v\.width,v\.length,'tail',!!v\.braking\)/);
});

test('actual regular lifecycle expression restores exact shader across every excluded state and re-entry',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8'),f=main.match(/function syncRegularWetGlints\(\)\{([^{}]+)\}/);assert(f);
 const mat=makeWetLampMaterial(),decorator=regular.createRegularWetGlints({material:mat}),before=oldShader(mat),original=mat.onBeforeCompile;
 const keys=['regularWetGlints','rigid','daily','rankedDrive','wasRanked','rankedUI','qaReplay','dailyWatch','homeOpen','garageOpen','worldOpen','paused','wetGlintsTransition','document'];
 const run=new Function(...keys,f[1]),base={regularWetGlints:decorator,rigid:true,daily:false,rankedDrive:false,wasRanked:false,rankedUI:{active:()=>false},qaReplay:null,dailyWatch:null,homeOpen:false,garageOpen:false,worldOpen:false,paused:false,wetGlintsTransition:false,document:{hidden:false}};
 const sync=patch=>run(...keys.map(k=>({...base,...patch})[k]));
 for(const patch of [{rigid:false},{daily:true},{rankedDrive:true},{wasRanked:true},{rankedUI:{active:()=>true}},{qaReplay:{}},{dailyWatch:{}},{homeOpen:true},{garageOpen:true},{worldOpen:true},{paused:true},{wetGlintsTransition:true},{document:{hidden:true}}]){
  sync({});assert.notEqual(mat.onBeforeCompile,original);
  sync(patch);assert.equal(mat.onBeforeCompile,original);assert.deepEqual(oldShader(mat),before);
 }
});
test('changed stable material or callback identity fails closed and does not overwrite another owner',()=>{
 const material=makeWetLampMaterial(),mesh={material},original=material.onBeforeCompile,d=regular.createRegularWetGlints(mesh);assert(d.setEnabled(true));
 mesh.material=makeWetLampMaterial();assert.equal(d.setEnabled(true),false);assert.equal(material.onBeforeCompile,original);
 const another=makeWetLampMaterial(),e=regular.createRegularWetGlints({material:another});const changed=()=>{};another.onBeforeCompile=changed;
 assert.equal(e.setEnabled(true),false);assert.equal(another.onBeforeCompile,changed);
});

test('active external ownership change preserves replacement and restores only still-owned descriptor, permanently disables',()=>{
 for(const changed of ['onBeforeCompile','customProgramCacheKey','both']){
  const material=makeWetLampMaterial(),oldCompile=material.onBeforeCompile,oldKey=material.customProgramCacheKey;
  const d=regular.createRegularWetGlints({material});assert(d.setEnabled(true));
  const otherCompile=()=>{},otherKey=()=> 'external';
  if(changed!=='customProgramCacheKey')Object.defineProperty(material,'onBeforeCompile',{value:otherCompile,writable:false,configurable:true,enumerable:true});
  if(changed!=='onBeforeCompile')Object.defineProperty(material,'customProgramCacheKey',{value:otherKey,writable:false,configurable:true,enumerable:true});
  const externalCompile=Object.getOwnPropertyDescriptor(material,'onBeforeCompile'),externalKey=Object.getOwnPropertyDescriptor(material,'customProgramCacheKey');
  // Detection must occur even if caller requests true again, not only when disabling.
  assert.equal(d.setEnabled(changed==='both'),false);assert.equal(d.status,'unsupported');
  if(changed!=='customProgramCacheKey')assert.deepEqual(Object.getOwnPropertyDescriptor(material,'onBeforeCompile'),externalCompile);
  else assert.equal(material.onBeforeCompile,oldCompile);
  if(changed!=='onBeforeCompile')assert.deepEqual(Object.getOwnPropertyDescriptor(material,'customProgramCacheKey'),externalKey);
  else assert.equal(material.customProgramCacheKey,oldKey);
  assert.equal(d.setEnabled(true),false);assert.equal(d.setEnabled(false),false);
 }
});

test('actual pagehide and hidden visibility restore synchronously independent of sim state and RAF',()=>{
 const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 assert.match(main,/window\.addEventListener\('pagehide',\(\)=>regularWetGlints\?\.setEnabled\(false\)\)/);
 assert.match(main,/document\.addEventListener\('visibilitychange',\(\)=>\{usageActivity\(\);if\(document.hidden\)\{regularWetGlints\?\.setEnabled\(false\);impactFlash\.clear\(\);/);
 const hidden=main.match(/if\(document.hidden\)\{(regularWetGlints\?\.setEnabled\(false\);)/);
 assert(hidden);
 const pagehide=main.match(/window\.addEventListener\('pagehide',\(\)=>(regularWetGlints\?\.setEnabled\(false\))\)/);
 assert(pagehide);
 for(const action of [pagehide[1],hidden[1]]){
  const material=makeWetLampMaterial(),original=material.onBeforeCompile,d=regular.createRegularWetGlints({material});
  assert(d.setEnabled(true));new Function('regularWetGlints',action)(d);
  assert.equal(material.onBeforeCompile,original);assert.equal(d.status,'legacy');
 }
});

test('retained wrapper/key are inert after descriptor-only takeover, before and after disable',()=>{
 for(const field of ['onBeforeCompile','customProgramCacheKey']){
  const material=makeWetLampMaterial(),before=oldShader(material),legacyKey=material.customProgramCacheKey();
  const d=regular.createRegularWetGlints({material});assert(d.setEnabled(true));
  const retainedCompile=material.onBeforeCompile,retainedKey=material.customProgramCacheKey;
  Object.defineProperty(material,field,{...Object.getOwnPropertyDescriptor(material,field),writable:false});
  const replaced=Object.getOwnPropertyDescriptor(material,field);
  let actual=shader();retainedCompile.call(material,actual,{});assert.deepEqual(actual,before);assert.equal(retainedKey.call(material),legacyKey);assert.equal(d.status,'unsupported');
  assert.equal(d.setEnabled(false),false);assert.deepEqual(Object.getOwnPropertyDescriptor(material,field),replaced);
  actual=shader();retainedCompile.call(material,actual,{});assert.deepEqual(actual,before);assert.equal(retainedKey.call(material),legacyKey);assert.equal(d.status,'unsupported');assert.equal(d.setEnabled(true),false);
 }
});
test('externally adopted chained callbacks are inert and never overwrite new owner',()=>{
 const material=makeWetLampMaterial(),before=oldShader(material),legacyKey=material.customProgramCacheKey();
 const d=regular.createRegularWetGlints({material});assert(d.setEnabled(true));
 const retainedCompile=material.onBeforeCompile,retainedKey=material.customProgramCacheKey;
 const adoptedCompile=function(s,r){retainedCompile.call(this,s,r);};
 const adoptedKey=function(){return retainedKey.call(this)+'|external';};
 material.onBeforeCompile=adoptedCompile;material.customProgramCacheKey=adoptedKey;
 assert.deepEqual(oldShader(material),before);assert.equal(material.customProgramCacheKey(),legacyKey+'|external');
 assert.equal(d.setEnabled(false),false);assert.equal(material.onBeforeCompile,adoptedCompile);assert.equal(material.customProgramCacheKey,adoptedKey);
 assert.deepEqual(oldShader(material),before);assert.equal(material.customProgramCacheKey(),legacyKey+'|external');assert.equal(d.status,'unsupported');
});
