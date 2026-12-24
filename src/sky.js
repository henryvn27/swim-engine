import * as T from 'three';
// Lightweight world-locked sky without external images. The cloud opacity and
// illumination change by weather; camera motion does not drag the cloud field.
export function makeSky(){
 const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,depthTest:false,fog:false,toneMapped:false,
 uniforms:{uDay:{value:1},uSunset:{value:0},uRain:{value:0},uTime:{value:0}},
 vertexShader:'varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 vSky;uniform float uDay,uSunset,uRain,uTime;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
 float fbm(vec2 p){float a=0.,w=.52;for(int i=0;i<5;i++){a+=w*noise(p);p=mat2(1.6,-1.1,1.1,1.6)*p+17.;w*=.5;}return a;}
 void main(){vec3 d=normalize(vSky);float h=max(0.,d.y);vec3 night=mix(vec3(.015,.024,.041),vec3(.002,.004,.011),smoothstep(0.,.65,h));vec3 day=mix(vec3(.66,.77,.86),vec3(.20,.42,.70),pow(h,.7));day=mix(day,mix(vec3(.50,.56,.61),vec3(.23,.29,.36),h),uRain*.84);
 vec2 p=d.xz/max(.15,d.y+.21)*2.9+vec2(uTime*.003,0.);float n=fbm(p);float clouds=smoothstep(mix(.51,.40,uRain),mix(.73,.62,uRain),n)*smoothstep(.025,.17,h);
 vec3 cloudColor=mix(vec3(.92,.94,.95),vec3(.58,.63,.69),smoothstep(.58,.8,n));cloudColor=mix(cloudColor,vec3(.43,.48,.53),uRain*.85);day=mix(day,cloudColor,clouds*.9);
 vec3 md=normalize(vec3(.30,.27,-1.));float dotMoon=dot(d,md);float disc=smoothstep(cos(.011),cos(.008),dotMoon);float halo=smoothstep(cos(.048),1.,dotMoon)*.10;night+=vec3(.38,.53,.72)*halo*(1.-uRain);night=mix(night,vec3(.80,.83,.86)*(0.89+.11*noise(d.xz*910.)),disc*(1.-uRain*.93));night=mix(night,vec3(.052,.064,.08),clouds*uRain*.42);
 vec3 sd=normalize(vec3(.38,.12,-1.));float dotSun=dot(d,sd);float horizon=exp(-h*4.7);float glow=pow(max(0.,dotSun),9.);vec3 dusk=mix(vec3(.21,.30,.46),vec3(.77,.48,.36),horizon);dusk+=vec3(.22,.11,.045)*glow*horizon*(1.-uRain*.7);
 vec3 duskCloud=mix(vec3(.34,.29,.39),vec3(.84,.51,.39),glow*.78);dusk=mix(dusk,duskCloud,clouds*.62);dusk=mix(dusk,vec3(.39,.39,.44),uRain*.48);float sunDisc=smoothstep(cos(.015),cos(.012),dotSun);dusk=mix(dusk,vec3(1.,.87,.66),sunDisc*(1.-uRain*.97)*(1.-clouds*.85));
 gl_FragColor=vec4(mix(mix(night,day,uDay),dusk,uSunset),1.);
 }`});
 const sky=new T.Mesh(new T.SphereGeometry(410,32,18),material);sky.frustumCulled=false;sky.renderOrder=-100;return sky;
}
