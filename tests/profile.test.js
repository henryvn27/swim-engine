import test from 'node:test';import assert from 'node:assert/strict';import {freshProfile,loadProfile,saveProfile,creditRecord,selectPaint,PROFILE_KEY,bestStreak,recordStreak} from '../src/profile.js';
const storage=()=>{let data=new Map;return{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
test('record reward credits only unprecedented high score and persist across reload',()=>{let s=storage(),p=freshProfile();assert.equal(creditRecord(p,500),500);assert.equal(creditRecord(p,500),0);assert.equal(creditRecord(p,800),300);saveProfile(s,p);let q=loadProfile(s);assert.equal(q.wallet,800);assert.equal(q.lifetime,800);assert.equal(q.best,800);assert.equal(creditRecord(q,800),0);assert.equal(creditRecord(q,200),0);assert.equal(q.wallet,800)});
test('garage paint purchase validates wallet, charges only once, preserves lifetime',()=>{let p=freshProfile();assert(!selectPaint(p,'blue'));creditRecord(p,650);assert(selectPaint(p,'blue'));assert.equal(p.wallet,400);assert(selectPaint(p,'blue'));assert.equal(p.wallet,400);assert.equal(p.lifetime,650);assert(selectPaint(p,'red'));assert.equal(p.paint,'red');assert(!selectPaint(p,'not-a-paint'));});
test('invalid profile safely falls back rather than corrupting game',()=>{let s=storage();s.setItem(PROFILE_KEY,'broken');assert.deepEqual(loadProfile(s),freshProfile());s.setItem(PROFILE_KEY,JSON.stringify({version:2,wallet:-10,lifetime:50,paint:'hacked',paints:['hacked']}));let p=loadProfile(s);assert.equal(p.wallet,0);assert.equal(p.paint,'red')});

test('sunset is a persisted time of day without changing legacy night defaults',()=>{
 const writes=new Map();const storage={getItem:k=>writes.get(k)||null,setItem:(k,v)=>writes.set(k,v)};
 const profile=freshProfile();profile.timeOfDay='sunset';saveProfile(storage,profile);assert.equal(loadProfile(storage).timeOfDay,'sunset');
 profile.timeOfDay='invalid';saveProfile(storage,profile);assert.equal(loadProfile(storage).timeOfDay,'night');
});

test('Snow persists alongside its chosen time and never replaces Rain or Dry',()=>{
 for(const weather of ['snow','rain','dry']){
  const storage={getItem:()=>JSON.stringify({...freshProfile(),weather,timeOfDay:'day'})};
  const profile=loadProfile(storage);
  assert.equal(profile.weather,weather);
  assert.equal(profile.timeOfDay,'day');
 }
});

test('all-time records track clean streak by car/mode without summing or touching credits',()=>{
 const s=storage();s.setItem(PROFILE_KEY,JSON.stringify({version:2,best:500,lifetime:500,wallet:300}));
 const p=loadProfile(s);
 assert.equal(bestStreak(p,'porsche','endless'),500);
 assert.equal(bestStreak(p,'i3','endless'),0);
 assert(recordStreak(p,'i3','endless',210));
 assert(recordStreak(p,'i3','pursuit',127));
 assert(!recordStreak(p,'i3','pursuit',72));
 assert(!recordStreak(p,'i3','pursuit',-1));
 assert(!recordStreak(p,'__proto__','pursuit',200));
 saveProfile(s,p);const q=loadProfile(s);
 assert.equal(bestStreak(q,'porsche','endless'),500);
 assert.equal(bestStreak(q,'porsche','pursuit'),0);
 assert.equal(bestStreak(q,'i3','endless'),210);
 assert.equal(bestStreak(q,'i3','pursuit'),127);
 assert.equal(q.wallet,300);
});

test('three active starter cars are free, additional cars charge only once and persist; legacy ownership is preserved',async()=>{
 const {STARTER_CARS,CAR_COSTS,hasCar,purchaseCar}=await import('../src/profile.js');
 const p=freshProfile();assert.deepEqual(p.owned,STARTER_CARS);
 assert(!hasCar(p,'odyssey'));assert(!purchaseCar(p,'odyssey'));assert(!purchaseCar(p,'__proto__'));
 creditRecord(p,800);assert(purchaseCar(p,'odyssey'));assert.equal(p.wallet,800-CAR_COSTS.odyssey);
 assert(purchaseCar(p,'odyssey'));assert.equal(p.wallet,800-CAR_COSTS.odyssey);
 const s=storage();p.selected='odyssey';saveProfile(s,p);assert.equal(loadProfile(s).selected,'odyssey');
 assert(hasCar(loadProfile(s),'odyssey'));assert(!hasCar(loadProfile(s),'police'));
 s.setItem(PROFILE_KEY,JSON.stringify({version:2,owned:['porsche','hgv'],selected:'hgv',wallet:123,lifetime:456}));
 const legacy=loadProfile(s);assert(hasCar(legacy,'hgv'));assert.equal(legacy.selected,'hgv');assert.equal(legacy.wallet,123);
 s.setItem(PROFILE_KEY,JSON.stringify({version:3,owned:['hgv','bogus'],selected:'police'}));
 assert.equal(loadProfile(s).selected,'porsche');
});

test('paint is per vehicle; colors are owned globally but factory livery cannot be recolored',async()=>{
 const {selectedPaint,paintColor,selectPaint,purchaseCar,paintable}=await import('../src/profile.js'),p=freshProfile();
 assert.equal(selectedPaint(p,'tesla'),'factory');
 assert.equal(paintColor(p,'tesla'),0xd6d7d4);assert.equal(paintColor(p,'porsche'),0x9d2224);
 creditRecord(p,1000);assert(selectPaint(p,'blue','tesla'));assert.equal(p.wallet,750);
 assert.equal(selectedPaint(p,'porsche'),'red');assert(selectPaint(p,'blue','crv'));assert.equal(p.wallet,750);
 assert.equal(selectedPaint(p,'tesla'),'blue');assert.equal(selectedPaint(p,'crv'),'blue');
 assert(selectPaint(p,'factory','tesla'));assert.equal(selectedPaint(p,'tesla'),'factory');
 assert(paintable('crv'));assert(!paintable('ambulance'));assert(!selectPaint(p,'red','police'));
 assert(!selectPaint(p,'red','odyssey'));assert(purchaseCar(p,'odyssey'));assert(selectPaint(p,'blue','odyssey'));
 const s=storage();saveProfile(s,p);const q=loadProfile(s);assert.equal(selectedPaint(q,'odyssey'),'blue');assert.equal(selectedPaint(q,'tesla'),'factory');
});

test('upgrades are bounded, cost credits, toggle stock, and do not replace clean stock records',async()=>{
 const {purchaseUpgrade,upgradeQuote,purchasedTune,equippedTune,equipTune}=await import('../src/profile.js');
 const {tunedCar,tuneKey}=await import('../src/garage-tuning.js');
 const p=freshProfile();assert(!purchaseUpgrade(p,'tesla','power'));assert(!equipTune(p,'tesla',true));assert(!purchaseUpgrade(p,'police','power'));
 creditRecord(p,2500);
 assert(purchaseUpgrade(p,'tesla','power'));assert.equal(p.wallet,2100);assert.equal(tuneKey(equippedTune(p,'tesla')),'p1b0t0');
 assert(purchaseUpgrade(p,'tesla','power'));assert.equal(p.wallet,1350);
 assert.equal(upgradeQuote(p,'tesla','power').cost,null);assert(!purchaseUpgrade(p,'tesla','power'));assert.equal(p.wallet,1350);
 assert(purchaseUpgrade(p,'tesla','brakes'));assert(purchaseUpgrade(p,'tesla','tires'));
 const tune=equippedTune(p,'tesla'),key=tuneKey(tune);assert.deepEqual(tune,{power:2,brakes:1,tires:1});
 const spec=tunedCar('tesla',tune),stock=tunedCar('tesla',{});assert.equal(spec.maxForce,stock.maxForce*1.12);assert.equal(spec.maxPower,stock.maxPower*1.12);assert.equal(spec.brakeAccel,stock.brakeAccel*1.06);assert.equal(spec.gripG,stock.gripG*1.06);
 assert(recordStreak(p,'tesla','endless',650));assert(recordStreak(p,'tesla','endless',920,key));
 assert.equal(bestStreak(p,'tesla','endless'),650);assert.equal(bestStreak(p,'tesla','endless',key),920);
 assert(equipTune(p,'tesla',false));assert.equal(tuneKey(equippedTune(p,'tesla')),'stock');assert.equal(tuneKey(purchasedTune(p,'tesla')),key);
 const s=storage();saveProfile(s,p);const q=loadProfile(s);assert.equal(tuneKey(purchasedTune(q,'tesla')),key);assert.equal(tuneKey(equippedTune(q,'tesla')),'stock');assert.equal(bestStreak(q,'tesla','endless',key),920);
 assert(equipTune(q,'tesla',true));assert.equal(tuneKey(equippedTune(q,'tesla')),key);
 assert(!recordStreak(q,'tesla','endless',1200,'invalid'));
});

test('invalid serialized levels and record IDs cannot introduce arbitrary car/tune settings',async()=>{
 const {purchasedTune,equippedTune}=await import('../src/profile.js');
 const {tunedCar,tuneKey}=await import('../src/garage-tuning.js');
 const s=storage(),p=freshProfile();s.setItem(PROFILE_KEY,JSON.stringify({...p,owned:[...p.owned,'i3'],upgrades:{i3:{power:9999,brakes:1.3,tires:-4},hgv:{power:1}},equipped:{i3:true,hgv:true},streakRecords:{'porsche:endless':12,'i3:endless:p2b0t0':15,'i3:endless:p9b0t0':10000,'bad:endless':99999,'i3:endless:stock':4}}));
 const q=loadProfile(s);assert.deepEqual(purchasedTune(q,'i3'),{power:2,brakes:0,tires:0});assert.equal(tuneKey(equippedTune(q,'hgv')),'stock');assert.equal(bestStreak(q,'i3','endless','p9b0t0'),0);assert.equal(bestStreak(q,'i3','endless'),4);assert.equal(bestStreak(q,'i3','endless','p2b0t0'),15);assert.equal(bestStreak(q,'porsche','endless'),12);
 const stock=tunedCar('porsche',{}),tuned=tunedCar('porsche',{power:2,tires:2,brakes:2});assert.equal(tuned.powerMultiplier,1.12);assert.equal(tuned.tireMultiplier,1.12);assert.equal(tuned.topSpeed,stock.topSpeed);assert.equal(tuned.width,stock.width);
});
