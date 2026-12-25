import test from 'node:test';
import assert from 'node:assert/strict';
import {placeAtlantaRoadLabels} from '../src/atlanta-map-labels.js';
test('major roads win scarce space, duplicates collapse, labels fit and avoid UI',()=>{
 const candidates=[
 {name:'Local Avenue',priority:1,positions:[[150,90],[150,130]]},
 {name:'Interstate 85',priority:3,positions:[[150,90]]},
 {name:'Interstate 85',priority:3,positions:[[200,170]]},
 {name:'Hidden road',priority:2,positions:[[45,20]]},
 {name:'At map edge',priority:1,positions:[[10,170]]},
 ];
 const options={width:300,height:200,measure:s=>s.length*6,avoid:[{left:0,right:95,top:0,bottom:45}]};
 assert.deepEqual(placeAtlantaRoadLabels(candidates,options).map(v=>[v.name,v.point]),[['Interstate 85',[150,90]],['Local Avenue',[150,130]]]);
});

import {placeAtlantaMarkerLabels,groupAtlantaMapMarkers,describeAtlantaMarkerLabels,placeAtlantaMarkerKey} from '../src/atlanta-map-labels.js';
const marker=(id,name,point,ring=8)=>({id,name,point,ring,color:id==='destination'?'#e84c57':'#0b66c6'});
const overlap=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const measure=s=>s.length*6.8;
function assertClear(layout,markers,avoid,width,height){
 for(const [i,l] of layout.labels.entries()){
  assert.equal(l.point,markers.find(m=>m.id===l.id).point,'anchor must be unchanged');
  assert(l.box.left>=8&&l.box.right<=width-8&&l.box.top>=8&&l.box.bottom<=height-8);
  assert(!avoid.some(b=>overlap(l.box,b)));
  assert(!layout.labels.slice(i+1).some(m=>overlap(l.box,m.box)));
  if(l.leader)assert(Math.abs(Math.hypot(l.leader[0][0]-l.point[0],l.leader[0][1]-l.point[1])-l.ring)<1e-9);
 }
 assert.equal(layout.labels.length+layout.hidden.length,markers.length);
}
test('actual close Chipotle and Varsity marker projections have distinct nonoverlapping labels',()=>{
 const width=1240,height=820,avoid=[{left:13,right:361,top:13,bottom:505},{left:1176,right:1231,top:13,bottom:169},{left:7,right:370,top:790,bottom:820}];
 for(const markers of [
  [marker('destination','Chipotle',[853,315],10),marker('approach','Street estimate',[845,315]),marker('you','You',[734,496],10)],
  [marker('destination','The Varsity',[490,420],10),marker('approach','Road approach',[496,433]),marker('you','You',[1125,417],10)]
 ]){
  const opts={width,height,measure,avoid},layout=placeAtlantaMarkerLabels(markers,opts);assertClear(layout,markers,avoid,width,height);assert.equal(layout.hidden.length,0);
  assert.deepEqual(layout,placeAtlantaMarkerLabels(markers,opts),'deterministic repaint');
  assert.equal(layout.labels.filter(l=>l.id!=='you').length,2);
  assert.notDeepEqual(layout.labels[0].labelPoint,layout.labels[1].labelPoint);
  if(markers[0].name==='Chipotle')assert(layout.labels[1].labelPoint[0]<markers[1].point[0],'approach leader points away from the neighboring destination');
  const roads=placeAtlantaRoadLabels([{name:'Road alongside markers',priority:3,positions:[layout.labels[0].labelPoint,[780,650]]}],{...opts,avoid:[...avoid,...layout.avoid]});
  assert.deepEqual(roads[0].point,[780,650]);
 }
});
test('small portrait layouts, panning, zoom and viewport edges retain exact anchors or use fallback',()=>{
 for(const [width,height] of [[390,844],[320,640],[700,400]]){
  const avoid=[{left:3,right:width-55,top:3,bottom:height*.51},{left:width-55,right:width,top:3,bottom:170},{left:4,right:width-80,top:height-35,bottom:height}];
  const source=[[-5,0],[0,0],[10,20],[15,-10]],names=['An exceptionally long mapped public shop name with no abbreviation','Street estimate','You','Parking candidate'];
  for(const scale of [.065,.26,1.8]){
   const markers=source.map((p,i)=>marker(['destination','approach','you','parking'][i],names[i],[width*.52+p[0]*scale,height*.72+p[1]*scale],i===0?10:8));
   const opts={width,height,measure,avoid},layout=placeAtlantaMarkerLabels(markers,opts);assertClear(layout,markers,avoid,width,height);if(measure(names[0])+8>width-16)assert(layout.hidden.some(m=>m.id==='destination'),'long name covered by fallback rather than clipping');
   const panned=markers.map(m=>({...m,point:[m.point[0]-width,m.point[1]]}));assert.equal(placeAtlantaMarkerLabels(panned,opts).hidden.length,4);
   assert.deepEqual(layout,placeAtlantaMarkerLabels(markers,opts));
  }
 }
});
test('only exactly coincident centers share a glyph; roles and nearby exact marker positions survive',()=>{
 const markers=[marker('destination','Chipotle',[200,200],10),marker('approach','Street estimate',[200,200]),marker('parking','Parking candidate',[200.01,200])],groups=groupAtlantaMapMarkers(markers);
 assert.deepEqual(groups.map(g=>g.map(m=>m.id)),[['destination','approach'],['parking']]);assert.equal(groups[1][0].point,markers[2].point);
 const opts={width:390,height:640,measure},pair=placeAtlantaMarkerLabels(markers.slice(0,2),opts);assertClear(pair,markers.slice(0,2),[],390,640);assert.equal(pair.hidden.length,0);
 const layout=placeAtlantaMarkerLabels(markers,opts);assertClear(layout,markers,[],390,640);assert(layout.hidden.length>0,'subpixel distinct anchor may require fallback, not a false merged coordinate');
});

test('the readable fallback and accessible map name preserve marker roles without relying on color',()=>{
 const markers=[
  {...marker('destination','Chipotle',[0,0]),role:'Destination'},
  {...marker('approach','Street estimate',[0,0]),role:'Estimated public-road approach'},
  {...marker('you','You',[10,10]),role:'Current simulated position'},
  {...marker('parking','Parking candidate',[10,10]),role:'Mapped parking candidate, not an entrance'}
 ];
 const opts={hasDestination:true,hasRoute:true};
 const model=describeAtlantaMarkerLabels(markers,[markers[1]],opts);
 for(const text of ['Destination: Chipotle','Estimated public-road approach: Street estimate','Current simulated position: You','Mapped parking candidate, not an entrance: Parking candidate'])assert(model.description.includes(text)&&model.fallback.some(r=>r.text===text));
 assert.equal(describeAtlantaMarkerLabels(markers,[],opts).fallback.length,0);
 assert.equal(describeAtlantaMarkerLabels(markers,[markers[2]],opts).fallback.length,4);
 assert.equal(describeAtlantaMarkerLabels(markers,[markers[2]],{hasDestination:true,hasRoute:false}).fallback.length,0);
});

test('fallback key avoids actual small-screen zoom route, sidebar, attribution, scale and marker dots',()=>{
 const width=390,height=844,avoid=[{left:3,right:336,top:3,bottom:442},{left:334,right:390,top:3,bottom:157},{left:7,right:280,top:810,bottom:844},{left:280,right:390,top:792,bottom:844}];
 const markers=[marker('you','You',[62,739],10),marker('destination','Chipotle',[244,411],10),marker('approach','Street estimate',[255,414])];
 const route=[[62,739],[50,739],[50,749],[334,749],[334,640],[295,638],[276,605],[286,502],[255,439],[255,414]];
 const opts={width,height,keyWidth:240,keyHeight:68,avoid,markers,route},box=placeAtlantaMarkerKey(opts);
 assert.ok(box);assert(box.bottom<739,'key moves above the route crossing the default bottom position');assert(!avoid.some(b=>overlap(box,b)));assert.deepEqual(box,placeAtlantaMarkerKey(opts));
 const blocked={...opts,avoid:[{left:0,right:390,top:0,bottom:844}]};assert.equal(placeAtlantaMarkerKey(blocked),null,'never choose a rectangle obscuring mandatory UI');
});
test('narrow 320px key finds free left-side space beside the actual zoomed route',()=>{
 const width=320,height=640,avoid=[{left:3,right:266,top:3,bottom:338},{left:265,right:320,top:3,bottom:157},{left:6,right:240,top:609,bottom:640},{left:210,right:320,top:588,bottom:640}],markers=[marker('you','You',[46,578],10)],route=[[46,578],[41,545],[35,545],[35,585],[282,582],[282,491],[258,489],[237,471],[233,448],[240,405],[241,361],[225,333]];
 const wide=placeAtlantaMarkerKey({width,height,keyWidth:240,keyHeight:78,avoid,markers,route});
 assert.equal(wide,null);
 const narrow=placeAtlantaMarkerKey({width,height,keyWidth:182,keyHeight:96,avoid,markers,route});
 assert.ok(narrow);assert(narrow.right<220);assert(narrow.bottom<545);assert(narrow.top>338);
});
