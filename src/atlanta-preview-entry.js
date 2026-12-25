// Local opt-in only: no Atlanta route or score enters either highway runtime.
export const ATLANTA_PREVIEW_FLAG='atlanta-preview';
export function isLoopback(hostname){return ['localhost','127.0.0.1','[::1]','::1'].includes(hostname);}
export function previewEnabled(href,{dev=false}={}){
 const url=new URL(href);
 return dev&&isLoopback(url.hostname)&&['http:','https:'].includes(url.protocol)&&
  url.searchParams.get(ATLANTA_PREVIEW_FLAG)==='1'&&
  !url.searchParams.has('challenge')&&!url.searchParams.has('ranked-drive');
}
export function passiveCitySensorEnabled(href,{dev=false}={}){
 const url=new URL(href);
 return dev&&isLoopback(url.hostname)&&['http:','https:'].includes(url.protocol)&&url.searchParams.get('citySensors')==='1'&&!url.searchParams.has('challenge')&&!url.searchParams.has('ranked-drive');
}
export function previewEntryURL(href,product,{dev=false,traffic=true}={}){
 if(!previewEnabled(href,{dev})||!['swim','fsd'].includes(product))return null;
 const url=new URL('atlanta-drive.html',href);
 url.searchParams.set(ATLANTA_PREVIEW_FLAG,'1');
 url.searchParams.set('from',product);url.searchParams.set('stream','1');url.searchParams.set('place','tech');
 if(traffic)url.searchParams.set('traffic','1');
 return url;
}
export function previewExitURL(href,{dev=false}={}){
 if(!previewEnabled(href,{dev}))return null;
 const from=new URL(href).searchParams.get('from');
 if(!['swim','fsd'].includes(from))return null;
 const url=new URL(from==='fsd'?'fsd.html':'index.html',href);
 url.searchParams.set(ATLANTA_PREVIEW_FLAG,'1');
 if(from==='fsd')url.searchParams.set('vision','1');
 return url;
}
export function mountPreviewEntry(anchor,{product,canEnter=()=>true,beforeEnter=()=>{},dev=false,placement='afterend'}={}){
 const url=previewEntryURL(location.href,product,{dev});
 if(!anchor||!url)return null;
 const button=document.createElement('button');button.type='button';button.className='swim-choice atlanta-preview-choice';
 const label=document.createElement('span');label.textContent=product==='fsd'?'Atlanta · manual driving':'Explore Atlanta';
 const badge=document.createElement('span');badge.className='mode-beta';badge.textContent='Beta';
 button.append(label,document.createTextNode(' '),badge);
 button.title='Unscored local driving · experimental traffic · no Autopilot';
 button.style.cssText='width:100%;margin-top:6px';
 button.addEventListener('click',()=>{if(!canEnter())return;beforeEnter();location.assign(url.href);});
 anchor.insertAdjacentElement(placement,button);return button;
}
