// Ordinary SWIM only. Reuse the existing shared material and its actual
// encoded instance palette; FSD never imports this presentation decorator.
import {Color} from 'three';
import {wetLampFootprint} from './wet-lamps.js';

const encoded=kind=>new Color(wetLampFootprint(kind).color).toArray().map(Math.fround);
const FRONT=[encoded('head'),encoded('beam')];
export function isEncodedWetFrontRGB(rgb){
 return Array.isArray(rgb)&&rgb.length===3&&FRONT.some(c=>c.every((v,i)=>rgb[i]===v));
}
const literal=c=>'vec3('+c.map(v=>v.toPrecision(9)).join(',')+')'; // round-trip Float32, exact equality
const vertexNeedle='vWetLampWorld=(modelMatrix*wetLampProjected).xyz;';
const fragmentNeedle='diffuseColor.a *= strip*(.52+.48*grazing*grazing)*(1.0-smoothstep(42.0,95.0,range));';
const once=(s,needle)=>typeof s==='string'&&s.split(needle).length===2;
function decorate(shader){
 const {vertexShader:v,fragmentShader:f}=shader;
 if(!once(v,vertexNeedle)||!once(f,fragmentNeedle)||v.includes('vRegularWetFront')||f.includes('vRegularWetFront'))return false;
 // instanceColor is the exact existing source encoding: addWetLampPair
 // sets its RGB from a finite enum, not a sensor or inferred color class.
 // Unmatched colors, absent instance color and rear lamps retain old strip.
 const classify='\n#ifdef USE_INSTANCING_COLOR\n vRegularWetFront=(all(equal(instanceColor,'+literal(FRONT[0])+'))||all(equal(instanceColor,'+literal(FRONT[1])+')))?1.0:0.0;\n#else\n vRegularWetFront=0.0;\n#endif\n';
 shader.vertexShader='varying float vRegularWetFront;\n'+v.replace(vertexNeedle,vertexNeedle+classify);
 shader.fragmentShader='varying float vRegularWetFront;\n'+f.replace(fragmentNeedle,'if(vRegularWetFront>.5) strip=.77;\n   '+fragmentNeedle);
 return true;
}
export function createRegularWetGlints(mesh){
 const material=mesh?.material;
 if(!material||typeof material.onBeforeCompile!=='function'||typeof material.customProgramCacheKey!=='function')return null;
 const compile=material.onBeforeCompile,keyMethod=material.customProgramCacheKey,key=keyMethod.call(material);
 const compileDescriptor=Object.getOwnPropertyDescriptor(material,'onBeforeCompile'),keyDescriptor=Object.getOwnPropertyDescriptor(material,'customProgramCacheKey');
 if(compileDescriptor?.configurable===false||keyDescriptor?.configurable===false||!Object.isExtensible(material))return null;
 const ownedDescriptor=(original,value)=>({value,writable:true,configurable:true,enumerable:original?.enumerable??false});
 const own=(name,original,value)=>Object.defineProperty(material,name,ownedDescriptor(original,value));
 const stillOwned=(name,original,value)=>{
  const current=Object.getOwnPropertyDescriptor(material,name),expected=ownedDescriptor(original,value);
  return !!current&&Object.keys(expected).every(k=>current[k]===expected[k]);
 };
 const restore=(name,descriptor)=>{if(descriptor)Object.defineProperty(material,name,descriptor);else delete material[name];};
 let enabled=false,unsupported=false,status='legacy';
 const reject=()=>{unsupported=true;status='unsupported';};
 const mayDecorate=()=>{
  if(!enabled||unsupported)return false;
  if(mesh.material!==material||!stillOwned('onBeforeCompile',compileDescriptor,wrapper)||!stillOwned('customProgramCacheKey',keyDescriptor,variantKey)){reject();return false;}
  return true;
 };
 const wrapper=function(shader,renderer){
  compile.call(this,shader,renderer);
  if(!mayDecorate())return;
  if(this!==material||!decorate(shader))reject();else status='active';
 };
 const variantKey=()=>mayDecorate()?key+'|regular-wet-front-matched-mean-v1':key;
 return {get status(){return status;},setEnabled(next){
  const ownsCompile=enabled&&stillOwned('onBeforeCompile',compileDescriptor,wrapper);
  const ownsKey=enabled&&stillOwned('customProgramCacheKey',keyDescriptor,variantKey);
  if(enabled&&(!ownsCompile||!ownsKey))reject();
  next=next===true&&!unsupported&&mesh.material===material;
  if(next&&!enabled&&(material.onBeforeCompile!==compile||material.customProgramCacheKey!==keyMethod)){reject();return false;}
  if(next===enabled)return enabled;
  enabled=next;
  if(enabled){own('onBeforeCompile',compileDescriptor,wrapper);own('customProgramCacheKey',keyDescriptor,variantKey);status='pending';}
  else{if(ownsCompile)restore('onBeforeCompile',compileDescriptor);if(ownsKey)restore('customProgramCacheKey',keyDescriptor);status=unsupported?'unsupported':'legacy';}
  material.needsUpdate=true;return enabled;
 }};
}
