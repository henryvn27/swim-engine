import * as T from 'three';

// GPU-only cache for the simulated debug camera previews. The main perception
// frame is the only production readback. The final viewport tiles are one
// compositing scene in the same WebGL canvas, not seven independent 2D copies.
export class CameraPreviewAtlas{
 constructor(rig,width,height){
  this.width=width;this.height=height;this.cols=Math.min(4,rig.length);this.rows=Math.ceil(rig.length/this.cols);
  this.target=new T.WebGLRenderTarget(width*this.cols,height*this.rows,{depthBuffer:true});
  this.target.texture.colorSpace=T.SRGBColorSpace;this.target.texture.generateMipmaps=false;
  this.target.scissorTest=true;
  this.scene=new T.Scene();this.camera=new T.OrthographicCamera(0,1,1,0,.01,10);this.camera.position.z=1;
  this.material=new T.MeshBasicMaterial({map:this.target.texture,depthTest:false,depthWrite:false,toneMapped:false});
  this.detailTarget=null;this.detailReady=false;
  this.detailMesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({depthTest:false,depthWrite:false,toneMapped:false}));this.detailMesh.frustumCulled=false;this.detailMesh.visible=false;this.scene.add(this.detailMesh);
  this.tiles=rig.map((view,i)=>{
   const x=(i%this.cols)*width,y=Math.floor(i/this.cols)*height;
   const geo=new T.PlaneGeometry(1,1),uv=geo.attributes.uv,baseUV=uv.array.slice();
   // Half-texel inset prevents sampling the neighboring tile at its boundary.
   for(let n=0;n<uv.count;n++)uv.setXY(n,(x+.5+uv.getX(n)*(width-1))/this.target.width,(y+.5+uv.getY(n)*(height-1))/this.target.height);
   const mesh=new T.Mesh(geo,this.material);mesh.frustumCulled=false;mesh.visible=false;this.scene.add(mesh);
   return {view,x,y,mesh,baseUV,sampleWidth:width,sampleHeight:height};
  });
 }
 tile(view){return this.tiles.find(t=>t.view===view);}
 renderTile(renderer,view,scale=1){
  const tile=this.tile(view),w=Math.max(32,Math.round(this.width*scale)),h=Math.max(18,Math.round(this.height*scale));
  if(tile.sampleWidth!==w||tile.sampleHeight!==h){const uv=tile.mesh.geometry.attributes.uv;for(let n=0;n<uv.count;n++)uv.setXY(n,(tile.x+.5+tile.baseUV[n*2]*(w-1))/this.target.width,(tile.y+.5+tile.baseUV[n*2+1]*(h-1))/this.target.height);uv.needsUpdate=true;tile.sampleWidth=w;tile.sampleHeight=h;}
  this.target.viewport.set(tile.x,tile.y,w,h);
  this.target.scissor.copy(this.target.viewport);this.target.scissorTest=true;
  renderer.setRenderTarget(this.target);
  return tile;
 }
 layout(canvas,panel){
  const full=canvas.getBoundingClientRect(),strip=panel.getBoundingClientRect();
  if(panel.hidden||strip.height<1||full.height<1)return null;
  const floating=panel.dataset.floating==='true';
  return {full,strip,floating,viewportHeight:Math.max(1,Math.round(floating?full.height:strip.top-full.top)),width:Math.round(full.width),height:Math.round(full.height)};
 }
 captureDetail(renderer,scene,camera){
  if(!this.detailTarget){
   this.detailTarget=new T.WebGLRenderTarget(960,540,{depthBuffer:true});this.detailTarget.texture.colorSpace=T.SRGBColorSpace;this.detailMesh.material.map=this.detailTarget.texture;this.detailMesh.material.needsUpdate=true;
  }
  renderer.setRenderTarget(this.detailTarget);renderer.clear();renderer.render(scene,camera);this.detailReady=true;
 }
 renderPrimary(renderer,layout,view){
  const {width,height,viewportHeight}=layout,stripHeight=height-viewportHeight;
  this.camera.right=width;this.camera.top=height;this.camera.updateProjectionMatrix();
  const w=Math.min(width,viewportHeight*16/9),h=w*9/16;
  for(const t of this.tiles)t.mesh.visible=!this.detailReady&&t.view===view;
  this.detailMesh.visible=this.detailReady;
  const mesh=this.detailReady?this.detailMesh:this.tile(view).mesh;mesh.position.set(width/2,stripHeight+viewportHeight/2,0);mesh.scale.set(w,h,1);
  const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;renderer.setViewport(0,0,width,height);renderer.setScissor(0,stripHeight,width,viewportHeight);renderer.setScissorTest(true);renderer.setClearColor(0x161515,1);renderer.clear();renderer.autoClear=false;renderer.render(this.scene,this.camera);renderer.autoClear=auto;renderer.setClearColor(color,alpha);
 }
 composite(renderer,layout,exclude=null){
  const {full,width,height,viewportHeight,floating}=layout,stripHeight=height-viewportHeight;
  if(stripHeight<1&&!floating)return;
  this.camera.right=width;this.camera.top=height;this.camera.updateProjectionMatrix();
  for(const {view,mesh} of this.tiles){
   const r=view.canvas.getBoundingClientRect();
   mesh.visible=view!==exclude&&Number(view.canvas.dataset.capture)>0&&r.width>0&&r.height>0&&r.right>full.left&&r.left<full.right;
   mesh.position.set(r.left-full.left+r.width/2,height-(r.top-full.top+r.height/2),0);
   mesh.scale.set(r.width,r.height,1);
  }
  this.detailMesh.visible=false;
  const savedColor=renderer.getClearColor(new T.Color()),savedAlpha=renderer.getClearAlpha(),auto=renderer.autoClear;
  renderer.setRenderTarget(null);renderer.setViewport(0,0,width,height);
  renderer.setScissor(0,0,width,floating?height:stripHeight);renderer.setScissorTest(true);
  if(!floating){renderer.setClearColor(0x161515,1);renderer.clear(true,true,true);}renderer.autoClear=false;
  renderer.render(this.scene,this.camera);
  renderer.autoClear=auto;renderer.setClearColor(savedColor,savedAlpha);
  renderer.setScissorTest(false);renderer.setViewport(0,0,width,height);
 }
 dispose(){this.detailTarget?.dispose();this.detailMesh.geometry.dispose();this.detailMesh.material.dispose();for(const t of this.tiles)t.mesh.geometry.dispose();this.material.dispose();this.target.dispose();}
}
