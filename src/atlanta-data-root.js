// Vite's public base, not the JS worker bundle URL. Never accept user query
// strings as an external dataset origin; this preview uses one same-origin mount.
export function atlantaDataRoot(href,base='/'){
 const current=new URL(href),root=new URL(base,current);
 if(root.origin!==current.origin||root.search||root.hash||!['http:','https:'].includes(root.protocol))throw Error('Invalid Atlanta data root');
 if(!root.pathname.endsWith('/'))root.pathname+='/';
 return root.href;
}
export function atlantaDataPaths(root){
 const url=new URL(root);
 if(!url.pathname.endsWith('/')||url.search||url.hash||!['http:','https:'].includes(url.protocol))throw Error('Invalid Atlanta data root');
 const path=relative=>new URL(relative,url).href;
 return Object.freeze({world:path('atlanta-world-v2'),places:path('atlanta-places-v2'),scenery:path('atlanta-scenery-v1'),terrain:path('atlanta-data/terrain.json'),hill:path('atlanta-data/hill-lidar-ground-v1.json'),relations:path('atlanta-world-v2/relations.json.gz'),canopy:path('atlanta-canopy-preview-2023'),campus:path('atlanta-campus-trees-local')});
}
