import * as T from 'three';
// Existing mesh surfaces only: dedicated lamp materials or a red rear texture mask.
// No free-floating lamps, quads or overlays.
export function attachBrakeMaterial(meshMaterial,geometry,type,width,length){
 const mats=Array.isArray(meshMaterial)?meshMaterial:[meshMaterial];
 if(mats.length===1){const source=mats[0],match=source.name?.match(/Siren(Red|Blue|White)$/i);if(match){const color=match[1].toLowerCase(),rgb=type==='police'?'vec3(.018,.12,1.)':color==='red'?'vec3(1.,.015,.01)':color==='blue'?'vec3(.018,.12,1.)':'vec3(.88,.94,1.)',attr=new T.InstancedBufferAttribute(new Float32Array(80),1);attr.setUsage(T.DynamicDrawUsage);geometry.setAttribute('aEmergency',attr);const m=source.clone();m.emissive?.set(0);m.emissiveIntensity=0;m.onBeforeCompile=shader=>{shader.vertexShader='attribute float aEmergency; varying float vEmergency;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvEmergency=aEmergency;');shader.fragmentShader='varying float vEmergency;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += '+rgb+'*vEmergency*5.;');};m.customProgramCacheKey=()=> 'swim-emergency-'+type+'-'+color;return{material:m,brake:null,signal:null,emergency:{attr,color}};}}
 const attr=new T.InstancedBufferAttribute(new Float32Array(80),1);attr.setUsage(T.DynamicDrawUsage);
 const signal=new T.InstancedBufferAttribute(new Float32Array(80),1);signal.setUsage(T.DynamicDrawUsage);
 let use=false,useSignal=false;
 const out=mats.map(original=>{
  const name=original.name||'';
  let dedicated=/redlamp|taillight|taillamps|brakelight|lightred|redlight/i.test(name);
  const chargerSignature=type==='police'&&name==='PoliceRedLampLensSignature';
  const brakeOnly=/BrakeOnly|_RedLampBrakeLens$/i.test(name);
  const teslaRear=type==='sedan'&&/^(TeslaRedLampLens|RedLight)$/i.test(name);
  let atlas=(type==='sedan'&&!!original.map)||(type==='van'&&/lamp/i.test(name)&&!!original.map);
  const signalDedicated=/orange.?lights|light.?amber|amber.?light|amber.?indicator/i.test(name),signalAtlas=!!original.map&&/lamp/i.test(name),frontAtlas=type==='van'&&/lamp_Material|glassLamp/i.test(name);
  if(!dedicated&&!atlas&&!signalDedicated&&!signalAtlas&&!frontAtlas)return original;
  use=true;useSignal ||=signalDedicated||signalAtlas||dedicated||atlas;const m=original.clone();
  if(frontAtlas)m.userData.frontLampAmount={value:0};if(chargerSignature){m.userData.chargerRearRunning={value:0};m.emissive.set(0);m.emissiveIntensity=0;}
  else if(dedicated){m.emissive?.set(0x1f0202);m.emissiveIntensity=brakeOnly?0:.3;m.color.set(0x961a14)}
  m.onBeforeCompile=shader=>{
   shader.vertexShader='attribute float aBrake; attribute float aSignal; varying float vBrake; varying float vSignal; varying vec3 vLampLocal;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBrake=aBrake; vSignal=aSignal; vLampLocal=position;');
   if(chargerSignature){shader.uniforms.uChargerRearRunning=m.userData.chargerRearRunning;shader.fragmentShader='uniform float uChargerRearRunning;\n'+shader.fragmentShader;}
   if(frontAtlas){shader.uniforms.uFrontLamp=m.userData.frontLampAmount;shader.fragmentShader='uniform float uFrontLamp;\n'+shader.fragmentShader;}shader.fragmentShader='varying float vBrake; varying float vSignal; varying vec3 vLampLocal;\n'+shader.fragmentShader;
   const mask=dedicated?'1.0':!atlas?'0.0':`step(${(length*.32).toFixed(3)}, vLampLocal.z) * step(${(width*.22).toFixed(3)}, abs(vLampLocal.x)) * step(.37, vLampLocal.y) * step(vLampLocal.y, 1.48) * smoothstep(.08,.26, diffuseColor.r-max(diffuseColor.g,diffuseColor.b))`;
   const rearSignalMask=!teslaRear&&(dedicated||atlas)&&!brakeOnly?mask:'0.0';
   const amberMask=teslaRear?'teslaTurnLens':signalDedicated?'1.0':signalAtlas?'smoothstep(.08,.22,diffuseColor.r-diffuseColor.b)*smoothstep(.06,.18,diffuseColor.g-diffuseColor.b)*step(diffuseColor.g,diffuseColor.r)':'0.0';
   shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\nfloat teslaTurnLens = ${teslaRear?`step(${(width*.19).toFixed(3)},abs(vLampLocal.x))*step(abs(vLampLocal.x),${(width*.365).toFixed(3)})*step(.825,vLampLocal.y)*step(vLampLocal.y,.888)*step(${(length*.40).toFixed(3)},vLampLocal.z)`:'0.0'};\nfloat lampMask = ${mask} * (1.0-teslaTurnLens);\ntotalEmissiveRadiance += ${chargerSignature?'vec3(.72,.001,.011) * lampMask * mix(uChargerRearRunning, 2.25, vBrake)':`vec3(0.83,0.005,0.003) * lampMask * (${brakeOnly?"0.0":"0.045"} + ${teslaRear?'1.05':'1.8'}*vBrake)`};\nfloat turnSide = max(step(.20, vLampLocal.x*vSignal),step(1.5,vSignal)*step(.20,abs(vLampLocal.x)));\nfloat turnMask = ${amberMask} * turnSide;\nfloat rearTurnMask = ${rearSignalMask} * turnSide;\ntotalEmissiveRadiance *= 1.0-teslaTurnLens*turnSide;\ntotalEmissiveRadiance += vec3(1.0,${teslaRear?'.24':'.37'},${teslaRear?'.012':'.015'})*turnMask*${teslaRear?'1.65':'2.5'} + vec3(1.0,.015,.005)*rearTurnMask*1.85;
${frontAtlas?`float frontMask=step(vLampLocal.z,-${(length*.31).toFixed(3)})*step(${(width*.24).toFixed(3)},abs(vLampLocal.x))*step(.45,vLampLocal.y)*step(vLampLocal.y,1.36);totalEmissiveRadiance+=vec3(.91,.95,1.)*frontMask*uFrontLamp;`:''}`);
  };
  m.customProgramCacheKey=()=>`swim-lamp-v4-${type}-${dedicated}-${brakeOnly}-${chargerSignature}-${atlas}-${signalDedicated}-${signalAtlas}-${width}-${length}`;
  return m;
 });
 if(use){geometry.setAttribute('aBrake',attr);geometry.setAttribute('aSignal',signal);}
 return {material:Array.isArray(meshMaterial)?out:out[0],brake:use?attr:null,signal:useSignal?signal:null};
}
