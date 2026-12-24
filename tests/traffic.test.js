import test from 'node:test';import assert from 'node:assert/strict';
import {seeded,initialTraffic,stepTraffic,vehicle,neighbors,safeGap,scenarioCutInGap,connectorMergePace,LANE} from '../src/traffic.js';
test('dense seeded traffic is staggered and every lane populated',()=>{let a=initialTraffic(seeded(23)),b=initialTraffic(seeded(23));assert.deepEqual(a,b);assert(a.length>45);for(let l=0;l<5;l++){let q=a.filter(c=>c.lane===l);assert(q.length>6);for(let i=1;i<q.length;i++)assert(q[i].z-q[i-1].z>19)}});
test('traffic reacts to a slower leader and does not teleport laterally',()=>{let r=seeded(7),a=vehicle(1,0,2,r),b=vehicle(2,31,2,r);a.speed=25;b.speed=14;a.cooldown=10;b.cooldown=10;for(let i=0;i<30;i++)stepTraffic([a,b],1/60);assert(a.speed<25);assert(a.z<b.z);assert.equal(a.x,0);a.cooldown=0;let old=a.x;stepTraffic([a,b],1/60);assert(a.change);assert(Math.abs(a.x-old)<.25)});
test('lane change reserves lane with pre-signal, then aborts if new gap closes',()=>{let r=seeded(7),a=vehicle(1,0,2,r),b=vehicle(2,31,2,r);a.speed=25;b.speed=14;a.cooldown=0;b.cooldown=10;stepTraffic([a,b],1/60);assert(a.change&&a.change.t<0);assert.equal(a.x,0);assert.equal(a.turnSignal,Math.sign(a.change.to-a.lane));let obstruction=vehicle(3,1,a.change.to,r);obstruction.cooldown=10;stepTraffic([a,b,obstruction],1/60);assert.equal(a.change,null);assert.equal(a.turnSignal,0);assert.equal(a.x,0)});
test('weighted palette and fleet stay near North American colors across seeded samples',()=>{let count={},types={},n=0;for(let seed=0;seed<150;seed++){for(let c of initialTraffic(seeded(seed))){count[c.paintFamily]=(count[c.paintFamily]||0)+1;types[c.type]=(types[c.type]||0)+1;n++}}assert(Math.abs(count.white/n-.31)<.025);assert(Math.abs(count.gray/n-.21)<.025);assert(Math.abs(count.black/n-.19)<.025);assert((types.suv+types.armada)/n>.38&&(types.suv+types.armada)/n<.55);assert((types.sedan+types.prius+types.impala+types.lincoln)/n>.39);assert(types.van/n<.12);assert(types.truck/n<.08)});

test('driver panics and brakes when a stopped player cuts into its path',()=>{let r=seeded(13),a=vehicle(4,0,2,r);a.speed=27;a.cooldown=10;let player={id:-1,x:.2,z:12,lane:2,speed:0,width:1.9,length:4.4,relativeYaw:.1};stepTraffic([a],1/60,player);assert(a.panic&&a.braking);assert(a.accel<-8);assert(a.speed<27)});
test('cross-lane crashed car occupies adjacent lanes so both followers brake',()=>{let r=seeded(9),a=vehicle(2,0,2,r),b=vehicle(3,0,3,r);a.speed=b.speed=25;a.cooldown=b.cooldown=10;let wreck={id:-1,x:1.8,z:11,lane:2,speed:0,width:2,length:5.0,relativeYaw:Math.PI/2};stepTraffic([a,b],1/60,wreck);assert(a.panic&&b.panic&&a.braking&&b.braking)});

test('spawn windows avoid exact repeated paint and three identical rare color families',()=>{for(let seed=0;seed<200;seed++){let cars=initialTraffic(seeded(seed));for(let c of cars){let near=cars.filter(o=>o.z<=c.z&&c.z-o.z<55&&o.id!==c.id);assert(!near.some(o=>o.color===c.color));if(!['white','gray','black','silver'].includes(c.paintFamily))assert(near.filter(o=>o.paintFamily===c.paintFamily).length<2)}}});

test('imminent player cut-ins may trigger a horn once, not repeated each frame',()=>{let r=seeded(13),requests=0,threats=0;for(let id=1;id<=40;id++){let c=vehicle(id,0,2,r);c.speed=25;c.cooldown=100;c.style='assertive';let player={id:-1,x:0,z:9,speed:2,lane:2,width:1.9,length:4.4};stepTraffic([c],1/60,player);if(c.playerThreat)threats++;if(c.hornRequest)requests++;for(let i=0;i<10;i++){stepTraffic([c],1/60,player);assert(!c.hornRequest)}}assert(threats===40);assert(requests>0&&requests<40)});

test('approaching emergency actor causes safe signaled courtesy lane move, not a panic stop',()=>{let rng=seeded(44),civilian=vehicle(5,50,2,rng),ambulance=vehicle(101,0,2,rng);civilian.speed=22;civilian.desired=25;civilian.cooldown=20;Object.assign(ambulance,{emergencyVehicle:true,ambientRole:'ambulance',sirenActive:true,speed:32});stepTraffic([civilian,ambulance],1/60);assert.equal(civilian.yieldingTo,ambulance.id);assert(civilian.change?.yielding&&civilian.change.to===3);assert.equal(civilian.turnSignal,1);assert(!civilian.panic);assert(civilian.accel>=-1);const original=civilian.x;assert(Math.abs(civilian.x-original)<.01);for(let i=0;i<230;i++)stepTraffic([civilian,ambulance],1/60);assert(civilian.x>3.6);});
test('emergency courtesy does not force a lane move when both neighboring gaps occupied',()=>{let r=seeded(12),c=vehicle(3,50,2,r),e=vehicle(100,0,2,r);Object.assign(c,{speed:22,desired:22,cooldown:20});Object.assign(e,{police:true,sirenActive:true,speed:32});let left=vehicle(4,50,1,r),right=vehicle(5,50,3,r);left.cooldown=right.cooldown=100;stepTraffic([c,e,left,right],1/60);assert.equal(c.yieldingTo,100);assert(!c.change);assert(!c.panic);assert(c.speed>21.9);e.parkedTrap=true;e.sirenActive=false;stepTraffic([c,e,left,right],1/60);assert.equal(c.yieldingTo,null);});

test('a visible signal reserves a gap without creating a solid phantom leader',()=>{
 const r=seeded(72),c=vehicle(7,0,2,r),signaler=vehicle(8,17,1,r);
 Object.assign(c,{speed:24,desired:24,cooldown:100});
 Object.assign(signaler,{speed:16,desired:16,cooldown:100,change:{from:1,to:2,t:-1,duration:2.6}});
 assert.equal(neighbors([c,signaler],c,2).front,null);
 assert.equal(neighbors([c,signaler],c,2,true).front,signaler);
 stepTraffic([c,signaler],1/60);
 assert.equal(c.braking,false);assert.equal(c.speed,24);
 // Physical body (not membership) does make a brake-worthy intrusion.
 signaler.x=-1;signaler.change=null;
 assert.equal(neighbors([c,signaler],c,2).front,signaler);
 stepTraffic([c,signaler],1/60);
 assert(c.speed<24);
});

test('cleared shoulder does not cause phantom braking in a through lane',()=>{
 const r=seeded(53),c=vehicle(4,0,4,r),wreck=vehicle(5,12,4,r);
 Object.assign(c,{speed:24,desired:24,cooldown:100});
 Object.assign(wreck,{x:c.x+3.3,speed:0,hazards:true,pullOver:c.x+3.3});
 stepTraffic([c,wreck],1/60);
 assert(!c.braking);assert.equal(c.speed,24);
});

test('fast closing player reserves the adjacent gap before changing lane even at low current overlap',()=>{
 const r=seeded(7),c=vehicle(3,0,2,r),lead=vehicle(4,29,2,r),wall=vehicle(6,0,3,r);
 Object.assign(c,{speed:24,desired:26,cooldown:0,style:'assertive'});
 Object.assign(lead,{speed:16,desired:16,cooldown:100});
 Object.assign(wall,{speed:24,desired:24,cooldown:100});
 const player={id:-1,x:-LANE,z:-31,lane:1,speed:48,width:1.9,length:4.4,desired:48,headway:.8};
 stepTraffic([c,lead,wall],1/60,player);
 assert.equal(c.change,null);assert.equal(c.x,0);
 c.decisionTimer=0;
 stepTraffic([c,lead,wall],1/60);
 assert.equal(c.change?.to,1);assert.equal(c.turnSignal,-1);
});

test('each driver profile telegraphs its planned lane change before visible movement',()=>{
 for(const style of ['cautious','normal','assertive']){
  const r=seeded(13),c=vehicle(7,0,2,r),lead=vehicle(8,31,2,r);
  Object.assign(c,{speed:25,desired:26,cooldown:0,signalLead:.9,style});
  Object.assign(lead,{speed:14,desired:14,cooldown:100});
  let signal=0,braked=false,turned=false;
  for(let i=0;i<220;i++){
   stepTraffic([c,lead],1/60);
   if(c.turnSignal&&Math.abs(c.x)<.025)signal+=1/60;
   braked ||= c.braking;
   if(Math.abs(c.x)>.1){turned=true;break}
  }
  assert(turned,style);assert(braked,style);assert(signal>=.8,`${style}: ${signal}s`);
 }
});

test('connector wave eases only selected right lane traffic, without steering or imposing a lane closure',()=>{
 const r=seeded(4),lane4=vehicle(8,620,4,r),lane3=vehicle(9,620,3,r);
 for(const c of [lane4,lane3])Object.assign(c,{speed:24,desired:24,cooldown:60,mergeResponsive:true});
 const rampWidth=()=>LANE;
 assert(connectorMergePace(lane4,rampWidth)<20);assert.equal(connectorMergePace(lane3,rampWidth),24);
 assert.equal(connectorMergePace({...lane4,z:370},rampWidth),24);
 assert.equal(connectorMergePace({...lane4,mergeResponsive:false},rampWidth),24);
 for(let i=0;i<60;i++)stepTraffic([lane4,lane3],1/60,null,{rampWidth});
 assert(lane4.braking&&lane4.speed<23);assert.equal(lane3.speed,24);assert.equal(lane4.x,2*LANE);
});

test('endless traffic adds both playable cars without changing seeded positions or count',()=>{
 for(let seed=0;seed<80;seed++){
  const regular=initialTraffic(seeded(seed)),expanded=initialTraffic(seeded(seed),{roadCars:true});
  assert.equal(expanded.length,regular.length);
  assert.deepEqual(expanded.map(({id,z,lane})=>[id,z,lane]),regular.map(({id,z,lane})=>[id,z,lane]));
  for(const type of ['i3','porsche']){
   const matches=expanded.filter(c=>c.type===type);
   assert.equal(matches.length,1);assert(matches[0].speed>0);assert(matches[0].width>1.7);
  }
 }
});

test('short rear gap is reserved exclusively for an explicit Vision stress actor, not ordinary traffic',()=>{
 const c=vehicle(9,17,3,seeded(9)),ego={id:-1,x:0,z:0,lane:2,speed:20,width:1.9,length:4.7};
 Object.assign(c,{speed:17,desired:17,cooldown:100,change:{from:3,to:2,t:-.2,duration:1.6,startX:c.x}});
 assert.equal(safeGap(c,[c,ego],2).safe,false);assert(scenarioCutInGap(c,[c,ego],2));
 const third=vehicle(10,20,2,seeded(10));third.speed=20;
 assert.equal(scenarioCutInGap(c,[c,ego,third],2),false,'other traffic remains protected by ordinary margins');
 stepTraffic([c],1/60,ego);assert.equal(c.change,null,'ordinary NPC cancels the tight move');
 c.change={from:3,to:2,t:-.2,duration:1.6,startX:c.x,visionCutIn:true};
 stepTraffic([c],1/60,ego);assert(c.change,'only scenario actor attempts the tight merge');
 c.z=6;assert.equal(scenarioCutInGap(c,[c,ego],2),false,'never start with overlapping or projected overlapping footprints');
});
