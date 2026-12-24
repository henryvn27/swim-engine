import {TUNNEL} from './connector.js';
const transition=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
// The same lamp centres as the physical fixture mesh. Overlapping wash is
// stationary in world coordinates, not attached to the moving camera.
export function fixedTunnelBrightness(z){
 const envelope=transition((z-TUNNEL.start)/13)*transition((TUNNEL.end-z)/13);
 return envelope*(.72+.21*(.5+.5*Math.cos((z-10)*Math.PI*2/10.5)));
}
export function tunnelAmbient(outside,interior){
 const mix=(a,b)=>a+(b-a)*interior;
 return {hemisphere:mix(outside.hemisphere,.28),sun:mix(outside.sun,.018),fill:mix(outside.fill,.19),street:outside.street*(1-interior)};
}
export function attachFixedTunnelLight(material,strength,road=false){
 const prior=material.onBeforeCompile.bind(material);
 const priorKey=material.customProgramCacheKey.bind(material);
 material.onBeforeCompile=(shader,renderer)=>{
  prior(shader,renderer);
  const header='varying float swimTunnelZ;\n'+(road?'attribute float swimTunnelLane; varying float swimTunnelWeight;\n':'');
  shader.vertexShader=header+shader.vertexShader.replace('#include <worldpos_vertex>',
   '#include <worldpos_vertex>\nswimTunnelZ=-(modelMatrix*vec4(transformed,1.0)).z;'+(road?'\nswimTunnelWeight=swimTunnelLane;':''));
  shader.fragmentShader='varying float swimTunnelZ;\n'+(road?'varying float swimTunnelWeight;\n':'')+
   shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   float wash = smoothstep(${TUNNEL.start.toFixed(1)},${(TUNNEL.start+13).toFixed(1)},swimTunnelZ)
       * (1.-smoothstep(${(TUNNEL.end-13).toFixed(1)},${TUNNEL.end.toFixed(1)},swimTunnelZ));
   float fixture = .72+.21*(.5+.5*cos((swimTunnelZ-10.)*6.2831853/10.5));
   totalEmissiveRadiance += diffuseColor.rgb*vec3(1.,.87,.68)*wash*fixture*${strength.toFixed(3)}${road?'*swimTunnelWeight':''};`);
 };
 material.customProgramCacheKey=()=>priorKey()+'-swim-fixed-tunnel-'+strength+'-'+road;
 material.needsUpdate=true;
 return material;
}
