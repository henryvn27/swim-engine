import {test} from 'node:test';import assert from 'node:assert/strict';
import {scenarioSettings} from '../src/vision-ap1-scenarios.js';
test('normal remains the default; repeatable scenarios have distinct traffic fixtures',()=>{
 assert.equal(scenarioSettings('normal').trafficMode,'normal');assert.equal(scenarioSettings('bad'),null);
 assert.deepEqual(scenarioSettings('stopgo'),{trafficMode:'stopgo',leadCourse:true,leadLane:2,leadMph:40,setMph:45});
 assert.deepEqual(scenarioSettings('cutin'),{trafficMode:'cutin',leadCourse:true,leadLane:3,leadMph:45,setMph:65});
 assert.equal(scenarioSettings('empty').leadCourse,false);
});
