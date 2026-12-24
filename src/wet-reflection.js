import {Matrix4, PlaneGeometry, Vector2} from 'three';
import {Reflector} from 'three/addons/objects/Reflector.js';

const WIDTH=512, HEIGHT=256, INTERVAL=1/30;

// Public profile choices, not the renderer's resolved Auto tier.
export const useSceneReflection=(quality,weather)=>quality==='high'&&weather==='rain';

const vertexHeader=`
uniform mat4 wetWorldToTexture;
varying vec4 vWetProjection;
varying vec3 vWetPosition;
`;
const fragmentHeader=`
uniform sampler2D wetScene;
uniform vec2 wetTexel;
uniform float wetSceneAmount;
varying vec4 vWetProjection;
varying vec3 vWetPosition;
`;
const wetComposite=`
if ( wetSceneAmount > 0.0 && vWetProjection.w > 0.001 ) {
  vec2 p = vWetProjection.xy / vWetProjection.w;
  float maskEdge = smoothstep( 0.001, 0.028, min( p.x, 1.0-p.x ) )
                 * smoothstep( 0.001, 0.028, min( p.y, 1.0-p.y ) );
  vec3 eye = cameraPosition - vWetPosition;
  float d = length( eye );
  float fresnel = pow( 1.0 - clamp( eye.y/max(d,0.001), 0.0, 1.0 ), 3.0 );
  float film = smoothstep( -0.55, 0.62, sin(vWetPosition.z*0.47)
              * cos(vWetPosition.x*0.8) + 0.35*sin(vWetPosition.x*4.2+vWetPosition.z*0.83) );
  float a = wetSceneAmount * maskEdge * fresnel * mix(0.36,1.0,film)
          * (1.0-smoothstep(68.0,130.0,d));
  if ( a > 0.001 ) {
    p += wetTexel * vec2( sin(vWetPosition.x*11.0+vWetPosition.z*1.1),
                          cos(vWetPosition.z*7.4) ) * 0.8;
    vec2 k = wetTexel * mix( 2.1, 1.0, film );
    vec3 r = texture2D( wetScene, p ).rgb * 0.40;
    r += (texture2D( wetScene, p+vec2(k.x,0.0) ).rgb
        + texture2D( wetScene, p-vec2(k.x,0.0) ).rgb
        + texture2D( wetScene, p+vec2(0.0,k.y) ).rgb
        + texture2D( wetScene, p-vec2(0.0,k.y) ).rgb) * 0.15;
    // Blend captured linear light into the asphalt, leaving the albedo and normals readable.
    gl_FragColor.rgb = gl_FragColor.rgb * (1.0-a*0.16) + min(r,vec3(6.0))*a;
  }
}
`;

// A single manually-timed render target supplies the shared asphalt material only.
// The reflector itself is never added to the scene; markings stay separate and opaque.
export function makeWetReflection(material,renderer){
 const uniforms={wetScene:{value:null},wetWorldToTexture:{value:new Matrix4()},
  wetTexel:{value:new Vector2(1/WIDTH,1/HEIGHT)},wetSceneAmount:{value:0}};
 const originalCompile=material.onBeforeCompile.bind(material);
 material.onBeforeCompile=(shader,r)=>{
  originalCompile(shader,r);
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader=vertexHeader+shader.vertexShader.replace('#include <worldpos_vertex>',`
    #include <worldpos_vertex>
    vec4 wetWorld = modelMatrix * vec4( transformed, 1.0 );
    vWetPosition = wetWorld.xyz;
    vWetProjection = wetWorldToTexture * wetWorld;
  `);
  shader.fragmentShader=fragmentHeader+shader.fragmentShader.replace('#include <tonemapping_fragment>',
   wetComposite+'\n#include <tonemapping_fragment>');
 };
 material.needsUpdate=true;
 const dataset=renderer.domElement.dataset;
 let reflector=null,passes=0,elapsed=INTERVAL;
 const inactive=()=>{
  uniforms.wetSceneAmount.value=0;
  elapsed=INTERVAL;
  dataset.roadReflection='off';
 };
 inactive();
 dataset.roadReflectionPasses='0';
 return {
  invalidate:inactive,
  render(scene,camera,dt,quality,weather,time,exclude){
   if(!useSceneReflection(quality,weather)||camera.position.y<.08){inactive();return;}
   if(!renderer.extensions.has('EXT_color_buffer_float')){
    inactive();dataset.roadReflection='unsupported';return;
   }
   if(!reflector){
    reflector=new Reflector(new PlaneGeometry(1,1),{
     textureWidth:WIDTH,textureHeight:HEIGHT,multisample:0,clipBias:.001
    });
    reflector.rotation.x=-Math.PI/2;
    reflector.position.y=.021;
    reflector.updateMatrixWorld(true);
    uniforms.wetScene.value=reflector.getRenderTarget().texture;
   }
   elapsed+=Math.max(0,dt);
   if(elapsed+1e-6>=INTERVAL){
    elapsed%=INTERVAL;
    camera.updateMatrixWorld();
    const hidden=exclude.filter(o=>o?.visible);
    const previousTexture=uniforms.wetScene.value;uniforms.wetScene.value=null;uniforms.wetSceneAmount.value=0;
    for(const o of hidden)o.visible=false;
    try{reflector.onBeforeRender(renderer,scene,camera);}
    finally{uniforms.wetScene.value=previousTexture;for(const o of hidden)o.visible=true;}
    uniforms.wetWorldToTexture.value.copy(reflector.material.uniforms.textureMatrix.value)
     .multiply(reflector.matrixWorld.clone().invert());
    dataset.roadReflectionPasses=String(++passes);
   }
   uniforms.wetSceneAmount.value=time==='day'?.13:.29;
   dataset.roadReflection='planar';
  }
 };
}
