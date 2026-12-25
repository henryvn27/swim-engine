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
