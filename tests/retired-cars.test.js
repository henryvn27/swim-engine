import test from 'node:test';
import assert from 'node:assert/strict';
import {freshProfile,hasCar,loadProfile,purchaseCar} from '../src/profile.js';
import {initialTraffic,extendTraffic,seeded} from '../src/traffic.js';
import {ruralInitialTraffic,ruralExtendTraffic} from '../src/rural-route.js';

const hidden=['i3','defender'];
test('old owners retain purchases, paint, tunes and records without equipping withdrawn cars',()=>{
 const p=freshProfile();
 p.owned.push(...hidden);p.wallet=p.lifetime=1200;p.paints.push('blue');
 for(const id of hidden){
  p.selected=id;p.carPaint[id]='blue';p.upgrades[id]={power:2};p.equipped[id]=true;p.streakRecords[id+':endless']=55;
  const migrated=loadProfile({getItem:()=>JSON.stringify(p)});
  assert.equal(migrated.selected,'porsche');
  assert(migrated.owned.includes(id));assert(!hasCar(migrated,id));assert(!purchaseCar(migrated,id));
  assert.equal(migrated.wallet,1200);assert.equal(migrated.carPaint[id],'blue');
  assert.equal(migrated.upgrades[id].power,2);assert.equal(migrated.equipped[id],true);
  assert.equal(migrated.streakRecords[id+':endless'],55);
 }
 assert(hidden.every(id=>!freshProfile().owned.includes(id)));
});
const slots=cars=>cars.map(({id,z,lane})=>[id,z,lane]);
for(const [route,initial,extend] of [['Connector',initialTraffic,extendTraffic],['Pine County',ruralInitialTraffic,ruralExtendTraffic]]){
 test(route+' hides withdrawn civilian models without removing traffic slots or changing the historical fleet',()=>{
  const historical={roadCars:true},casual={...historical,hideRetiredTraffic:true};
  const ra=seeded(43),rb=seeded(43),a=initial(ra,historical),b=initial(rb,casual);
  assert(a.some(c=>hidden.includes(c.type)));
  assert.deepEqual(slots(a),slots(b));assert(!b.some(c=>hidden.includes(c.type)));
  assert.deepEqual(a.filter(c=>c.type==='porsche'),b.filter(c=>c.type==='porsche'));
  let ia=Math.max(...a.map(c=>c.id)),ib=ia;
  for(let z=100;z<=2200;z+=110){
   ia=extend(a,z,ra,ia,historical);ib=extend(b,z,rb,ib,casual);
   assert.equal(ia,ib);assert.deepEqual(slots(a),slots(b));
   assert(!b.some(c=>hidden.includes(c.type)));
  }
 });
}
