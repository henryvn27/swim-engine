import {test} from 'node:test';import assert from 'node:assert/strict';
import {plotUltrasonic} from '../src/vision-ap1-ultrasonic-view.js';
test('top-down plot places bumper sensors and measured echoes in ego coordinates',()=>{
 const plot=plotUltrasonic({sensors:[{id:'front-right',mount:{x:1,z:-2},rangeM:2,echoBearingDeg:90},{id:'rear-left',mount:{x:-1,z:2},rangeM:null,echoBearingDeg:null}]});assert.equal(plot.length,2);assert.equal(plot[0].start.x,84.5);assert.equal(plot[0].start.y,45);assert.equal(plot[0].end.x,99.5);assert(Math.abs(plot[0].end.y-45)<.001);assert.equal(plot[0].feet,7);assert.equal(plot[1].end,null);
});
