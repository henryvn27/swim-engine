import * as T from 'three';
import {pavementMaps} from './pavement.js';
function rng(seed){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
export function asphaltTextures(anisotropy){
 const size=256;
 return Object.fromEntries(Object.entries(pavementMaps(size)).map(([name,data])=>{
  const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=Math.min(8,anisotropy);
  if(name==='color')t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;return[name,t];
 }));
}
export function groundTexture(kind){
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d'),r=rng(kind==='grass'?28281:39289),im=g.createImageData(256,256);
 const base=kind==='snow'?[209,214,218]:kind==='grass'?[69,75,49]:[120,115,105];
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){let idx=(y*256+x)*4,wide=5*Math.sin(x*.052)+6*Math.cos(y*.061)+5*Math.sin((x+y)*.082),grain=(r()-.5)*(kind==='grass'?29:46),dry=kind==='grass'&&r()<.033?18:0;for(let k=0;k<3;k++)im.data[idx+k]=Math.max(0,Math.min(255,base[k]+wide+grain+dry));im.data[idx+3]=255}
 g.putImageData(im,0,0);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.wrapS=tx.wrapT=T.RepeatWrapping;tx.repeat.set(kind==='grass'?5:3,1);return tx;
}
