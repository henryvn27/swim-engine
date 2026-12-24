// Local, versioned garage progression. This is not a competitive leaderboard;
// client-side wallet data is intentionally local and never asserted server-verified.
import {PLAYER_CARS,isRetiredCar} from './player-cars.js';
import {UPGRADE_PARTS,cleanTune,tuneKey} from './garage-tuning.js';
export const PROFILE_KEY='swim.profile.v2'; // retain key to migrate legacy saves in place
export const PAINTS=[{id:'red',name:'Carmine',color:0x9d2224,cost:0},{id:'white',name:'Chalk',color:0xe2e1da,cost:250},{id:'silver',name:'Silver',color:0xaeb4bc,cost:250},{id:'black',name:'Onyx',color:0x202328,cost:250},{id:'blue',name:'Deep blue',color:0x284e75,cost:250},{id:'green',name:'Forest',color:0x2b483b,cost:250}];
export const STARTER_CARS=Object.freeze(['porsche','tesla','crv']);
export const CAR_COSTS=Object.freeze({porsche:0,i3:0,tesla:0,crv:0,prius:300,odyssey:450,impala:500,lincoln:600,armada:650,defender:650,truck:750,hgv:900,ambulance:900,police:1100,mustang:600,concept:1000});
const int=x=>Number.isSafeInteger(x)&&x>=0?x:0;
const validCar=id=>Object.hasOwn(PLAYER_CARS,id);
export const isGarageCar=id=>validCar(id)&&!isRetiredCar(id);
const validMode=mode=>['endless','pursuit'].includes(mode);
export const paintable=car=>validCar(car)&&!['police','ambulance','truck'].includes(car);
export function freshProfile(){return {version:3,wallet:0,lifetime:0,best:0,timeOfDay:'night',weather:'dry',audioMix:'standard',quality:'auto',selected:'porsche',owned:[...STARTER_CARS],paint:'red',paints:['red'],carPaint:{},upgrades:{},equipped:{},runReceipts:{},streakRecords:{}}}
export function hasCar(p,id){return isGarageCar(id)&&(STARTER_CARS.includes(id)||p.owned?.includes(id))}
export function purchaseCar(p,id){
 if(!isGarageCar(id))return false;
 if(hasCar(p,id))return true;
 const price=CAR_COSTS[id];if(!Number.isInteger(price)||price>p.wallet)return false;
 p.wallet-=price;(p.owned??=[...STARTER_CARS]).push(id);return true;
}
export function garagePaints(car){
 const stock={id:'factory',name:car==='i3'?'Fluid Black':car==='defender'?'Santorini Black':'Factory',color:car==='i3'?0x17191c:PLAYER_CARS[car]?.paint??0x9d2224,cost:0};
 return car==='porsche'?PAINTS:[stock,...PAINTS];
}
export function selectedPaint(p,car='porsche'){return car==='porsche'?p.paint:p.carPaint?.[car]??'factory'}
export function paintColor(p,car='porsche'){return garagePaints(car).find(x=>x.id===selectedPaint(p,car))?.color??garagePaints(car)[0].color}
export function selectPaint(p,id,car='porsche'){
 if(!hasCar(p,car)||!paintable(car))return false;
 const paint=garagePaints(car).find(x=>x.id===id);if(!paint)return false;
 if(id!=='factory'&&!p.paints.includes(id)){if(p.wallet<paint.cost)return false;p.wallet-=paint.cost;p.paints.push(id)}
 if(car==='porsche')p.paint=id;else (p.carPaint??={})[car]=id;
 return true;
}
export function purchasedTune(p,car){return cleanTune(validCar(car)?p.upgrades?.[car]:null)}
export function equippedTune(p,car){return p.equipped?.[car]===true?purchasedTune(p,car):cleanTune(null)}
export function upgradeQuote(p,car,part){
 const row=UPGRADE_PARTS.find(x=>x.id===part);
 if(!hasCar(p,car)||!row)return null;
 const level=purchasedTune(p,car)[part];
 return {level,cost:row.costs[level]??null,next:Math.min(2,level+1)};
}
export function purchaseUpgrade(p,car,part){
 const quote=upgradeQuote(p,car,part);
 if(!quote||quote.cost==null||p.wallet<quote.cost)return false;
 p.wallet-=quote.cost;(p.upgrades??={})[car]={...purchasedTune(p,car),[part]:quote.next};(p.equipped??={})[car]=true;return true;
}
export function equipTune(p,car,enabled){
 if(!hasCar(p,car))return false;
 if(enabled&&tuneKey(purchasedTune(p,car))==='stock')return false;
 (p.equipped??={})[car]=!!enabled;return true;
}
const recordPattern=/^(?:stock|p[0-2]b[0-2]t[0-2])$/;
export function loadProfile(storage){try{
 const p=JSON.parse(storage.getItem(PROFILE_KEY));if(![2,3].includes(p?.version))return freshProfile();
 const d=freshProfile();for(let k of ['wallet','lifetime','best'])d[k]=int(p[k]);d.wallet=Math.min(d.wallet,d.lifetime);
 // Existing v2 drivers keep access to already-owned vehicles and their saved
 // selection when available. Withdrawn cars retain inventory and setup.
 const owned=Array.isArray(p.owned)?p.owned.filter(validCar):[];
 d.owned=[...new Set([...STARTER_CARS,...owned])];
 if(p.version===2&&validCar(p.selected)&&!d.owned.includes(p.selected))d.owned.push(p.selected);
 d.selected=hasCar(d,p.selected)?p.selected:'porsche';
 d.timeOfDay=['day','sunset','night'].includes(p.timeOfDay)?p.timeOfDay:'night';
 d.weather=['rain','snow'].includes(p.weather)?p.weather:'dry';
 d.audioMix=p.audioMix==='calm'?'calm':'standard';d.quality=['auto','high','compatibility'].includes(p.quality)?p.quality:'auto';
 d.paints=['red',...PAINTS.map(x=>x.id).filter(x=>x!=='red'&&Array.isArray(p.paints)&&p.paints.includes(x))];d.paint=d.paints.includes(p.paint)?p.paint:'red';
 for(const car of d.owned){
  const paint=p.carPaint?.[car];if(car!=='porsche'&&paintable(car)&&d.paints.includes(paint))d.carPaint[car]=paint;
  const tune=cleanTune(p.upgrades?.[car]);if(tuneKey(tune)!=='stock'){d.upgrades[car]=tune;d.equipped[car]=p.equipped?.[car]===true;}
 }
 if(p.streakRecords&&typeof p.streakRecords==='object'){
  for(const [key,raw] of Object.entries(p.streakRecords)){
   const [car,mode,tune,...extra]=key.split(':');if(extra.length||!validCar(car)||!validMode(mode)||(tune&&!recordPattern.test(tune)))continue;
   const score=int(raw);if(score>0){
    const cleanKey=car+':'+mode+(tune&&tune!=='stock'&&tune!=='p0b0t0'?':'+tune:'');
    d.streakRecords[cleanKey]=Math.max(score,d.streakRecords[cleanKey]||0);
   }
  }
 }else if(d.best>0){d.streakRecords['porsche:endless']=d.best;}
 d.runReceipts=Object.fromEntries(Object.entries(p.runReceipts||{}).filter(([k,v])=>/^[a-zA-Z0-9-]{1,90}$/.test(k)&&int(v)>0).slice(-100));return d;
}catch{return freshProfile()}}
export function saveProfile(storage,p){try{storage.setItem(PROFILE_KEY,JSON.stringify(p));return true}catch{return false}}
// Unlock credits reflect new personal records, never aggregate crashed streaks.
// A weaker run earns no currency, and repeated observations of the same PB are idempotent.
export function creditRecord(p,best){if(!Number.isSafeInteger(best)||best<0)return 0;const delta=Math.max(0,best-p.best);if(!delta)return 0;p.best=best;p.wallet+=delta;p.lifetime+=delta;return delta}

// Keep each car, mode and tuning state independent; default remains the legacy
// stock record. This is not a server-verified competitive result.
const streakKey=(car,mode,tune='stock')=>validCar(car)&&validMode(mode)&&recordPattern.test(tune)?car+':'+mode+(tune==='stock'||tune==='p0b0t0'?'':':'+tune):null;
export function bestStreak(profile,car,mode,tune='stock'){const key=streakKey(car,mode,tune);return key?int(profile.streakRecords?.[key]):0}
export function recordStreak(profile,car,mode,raw,tune='stock'){
 const key=streakKey(car,mode,tune),score=int(raw);
 if(!key||score<=bestStreak(profile,car,mode,tune))return false;
 (profile.streakRecords??={})[key]=score;return true;
}
