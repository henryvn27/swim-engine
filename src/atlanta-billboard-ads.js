// First-party fictional in-game advertisements. No remote ad service,
// analytics, player identity, bidding, scheduling network, or tracking.
import * as THREE from 'three';
import {setCoreyBillboardTexture} from './atlanta-landmarks.js';
export const ATLANTA_ADS=Object.freeze({
 scoutly:Object.freeze({name:'Scoutly',format:'portrait-25x80',url:new URL('./assets/atlanta-ads/scoutly-portrait.webp',import.meta.url).href}),
 pomelo:Object.freeze({name:'Pomelo',format:'portrait-25x80',url:new URL('./assets/atlanta-ads/pomelo-portrait.webp',import.meta.url).href})
});
export const ATLANTA_AD_SLOTS=Object.freeze({'88727583':Object.freeze({name:'ATL / Corey Tower',format:'portrait-25x80',defaultAd:'scoutly'})});
const textures=new Map(),assignments=new Map();
export function resolveAtlantaAd(slot,id){
 const spec=ATLANTA_AD_SLOTS[slot];if(!spec)throw Error('Unknown billboard slot');
 const ad=id===null?null:ATLANTA_ADS[id??spec.defaultAd];
 if(id!==null&&(!ad||ad.format!==spec.format))throw Error('Incompatible billboard creative');
 return ad;
}
export async function prepareAtlantaBillboardAds({loader=new THREE.TextureLoader()}={}){
 for(const id of Object.keys(ATLANTA_ADS))if(!textures.has(id)){
   try{const t=await loader.loadAsync(ATLANTA_ADS[id].url);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;textures.set(id,t);}
   catch(e){console.warn('Optional first-party billboard texture unavailable:',id,e);}
 }
}
export function assignAtlantaAd(slot,id){
 resolveAtlantaAd(slot,id);assignments.set(String(slot),id);
}
export function applyAtlantaBillboardAd(model){
 const slot=String(model?.userData?.osmId??'');if(!ATLANTA_AD_SLOTS[slot])return 0;
 const id=assignments.has(slot)?assignments.get(slot):ATLANTA_AD_SLOTS[slot].defaultAd;
 return setCoreyBillboardTexture(model,id===null?null:textures.get(id)??null);
}
