import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,webkit} from 'playwright-core';
const engine=process.argv[2]??'chromium',base=process.env.SWIM_URL??'http://127.0.0.1:4524',dir=process.env.SWIM_OVERLAP_PROOF??'/private/tmp/swim-ghost-overlap-proofs';
await mkdir(dir,{recursive:true});
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{ }});
try{
 for(const [name,viewport,touch] of [['desktop',{width:940,height:620},false],['phone',{width:390,height:660},true]]){
  const p=await browser.newPage({viewport,hasTouch:touch}),errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.route('**/ghost-proof',ctx=>ctx.fulfill({contentType:'text/html',body:'<style>body{margin:0}canvas{width:100vw;height:100vh}</style><canvas></canvas>'}));
  await p.goto(new URL('/ghost-proof',base).href);
  await p.evaluate(async touch=>{
   const [{HighwayRenderer},{createDailyGhost},{dailyGhostFrame},{center,heading}]=await Promise.all([import('/src/render.js'),import('/src/daily-ghost.js'),import('/src/daily-swim.js'),import('/src/sim.js')]);
   const w=new HighwayRenderer(document.querySelector('canvas'),'porsche','endless');
   const ghost=createDailyGhost(w.scene);w.arrivalEnabled=false;w.dailyGhostAccent=ghost.occluded;
   w.setQuality(touch?'compatibility':'high');w.setEnvironment('day','dry');
   await ghost.prepare();window.proofWorld=w;
   const route={center,heading},tracks=[[0,0,35,0],[.5,0,35,0],[1,0,35,0]];
   const forceCamera=()=>{
    const x=center(35);
    w.camera.position.set(x+(touch?3.6:5),3.25,-35+(touch?9:8));
    w.camera.lookAt(x,.75,-35);w.camera.updateMatrixWorld();w.camera.fov=touch?45:42;w.camera.updateProjectionMatrix();
   };
   window.shot=(kind,showAccent=true)=>{
    const x=kind==='separated'?3.7:0;
    let s={seed:43,time:.53,x,z:35,speed:18,braking:false,throttle:0,yaw:0,gear:1,traffic:[],route:'connector',mode:'endless'};
    const g=dailyGhostFrame(tracks,.50,.50,1,s);
    w.frame(s,1/60);
    forceCamera();
    if(kind==='baseline')ghost.frame(null,route,0,0);
    else ghost.frame(g.pose,route,g.opacity,showAccent?g.occlusion:0);
    w.renderer.render(w.scene,w.camera);
    const {drawingBufferWidth:width,drawingBufferHeight:height}=w.renderer.getContext();
    const pixels=new Uint8Array(width*height*4);
    const gl=w.renderer.getContext();gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const known=ghost.occluded.children.flatMap(t=>t.children);
    return {loaded:ghost.loaded,visible:ghost.group.visible,occlusion:ghost.occluded.visible,materials:known.length,depth:known[0]?.material.depthFunc,mask:known[0]?.material.depthTest,sample:pixels};
   };
   window.metrics=()=>{
    const a=shot('baseline'),b=shot('exact',false),c=shot('exact'),d=shot('separated');
    let red=0,readable=0,cyan=0,added=0;
    for(let i=0;i<a.sample.length;i+=4){
     if(a.sample[i]>a.sample[i+1]+29&&a.sample[i]>a.sample[i+2]+31){
      red++;if(c.sample[i]>c.sample[i+1]+14&&c.sample[i]>c.sample[i+2]+18)readable++;
      if(c.sample[i+2]>a.sample[i+2]+8 && c.sample[i+1]>a.sample[i+1]+6)cyan++;
      if(c.sample[i+2]>b.sample[i+2]+8 && c.sample[i+1]>b.sample[i+1]+6)added++;
     }
    }
    return {red,readable,cyan,added,loaded:c.loaded,visible:c.visible,occlusion:c.occlusion,materials:c.materials,depth:c.depth,mask:c.mask,normalOcclusion:d.occlusion};
   };
  },touch);
  await p.waitForFunction(()=>window.proofWorld?.assetsReady,{},{timeout:60000});
  const result=await p.evaluate(()=>window.metrics());console.log(engine,name,result);
  assert(result.loaded&&result.visible&&result.occlusion&&!result.normalOcclusion);
  assert.equal(result.materials,1);assert.equal(result.mask,true);
  assert(result.red>500&&result.readable>result.red*.55&&result.added>result.red*.08);
  for(const [label,kind] of [['baseline','baseline'],['overlap','exact'],['separated','separated']]){
   await p.evaluate(kind=>{window.shot(kind);},kind);
   await p.screenshot({path:dir+'/'+engine+'-'+name+'-'+label+'.png'});
  }
  assert.deepEqual(errors,[]);await p.close();
 }
}finally{await browser.close();}
