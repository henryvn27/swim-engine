import {AdditiveBlending,DataTexture,LinearFilter,MeshBasicMaterial,RGBAFormat,UnsignedByteType} from 'three';

export const WET_LAMP_CAP=162;
export const WET_LAMP_RANGE=95;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

// The projection has a narrow bright source, a weaker spreading tail, and no
// sharp rectangle boundary. Material variation below belongs to fixed pixels
// of the road, not the vehicle or the screen.
export function wetLampTexturePixels(width=32,height=96){
 const pixels=new Uint8Array(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const u=(x+.5)/width*2-1,v=(y+.5)/height;
  const near=Math.sin(Math.PI*clamp((v+.018)/1.018,0,1))**.48*(.12+v**1.45*.88);
  const side=Math.max(0,1-(u/(.78-.34*v))**2)**1.8;
  const tip=clamp((1-v)*26,0,1),fade=clamp(v*7,0,1);
  const base=(y*width+x)*4;
  pixels[base]=pixels[base+1]=pixels[base+2]=255;pixels[base+3]=Math.round(255*near*side*tip*fade);
 }
 return pixels;
}

export function wetLampFootprint(kind,braking=false){
 if(kind==='head')return {width:1.05,length:8.8,color:0xbfd6f2};
 if(kind==='beam')return {width:1.32,length:12.6,color:0xb8cde3};
 if(kind==='hero-tail')return braking?{width:.82,length:4.35,color:0xc53b2a}:{width:.53,length:2.8,color:0x731c18};
 return braking?{width:.88,length:6.8,color:0xff4329}:{width:.54,length:3.45,color:0xa21f16};
}

export function makeWetLampMaterial(){
 const tex=new DataTexture(wetLampTexturePixels(),32,96,RGBAFormat,UnsignedByteType);
 tex.minFilter=tex.magFilter=LinearFilter;tex.needsUpdate=true;
 const material=new MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,blending:AdditiveBlending,
  opacity:.68,toneMapped:false});
 material.name='Wet pavement / lamp glints';
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vWetLampWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',`
   vec4 wetLampProjected = vec4(transformed,1.0);
   #ifdef USE_INSTANCING
    wetLampProjected=instanceMatrix*wetLampProjected;
   #endif
   vWetLampWorld=(modelMatrix*wetLampProjected).xyz;
   #include <project_vertex>
  `);
  shader.fragmentShader='varying vec3 vWetLampWorld;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
   vec2 p = vWetLampWorld.xz;
   vec3 eye = cameraPosition - vWetLampWorld;
   float range = length(eye);
   float grazing = 1.0-clamp(abs(eye.y)/max(range,.1),0.0,1.0);
   float strip = .54+.46*smoothstep(-.42,.49,sin(p.y*9.2+.8*sin(p.x*12.4))+ .48*cos(p.y*5.3-p.x*17.4));
   diffuseColor.a *= strip*(.52+.48*grazing*grazing)*(1.0-smoothstep(42.0,95.0,range));
   #include <alphatest_fragment>
  `);
 };
 return material;
}
