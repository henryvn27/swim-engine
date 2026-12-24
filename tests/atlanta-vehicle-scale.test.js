import test from 'node:test';import assert from 'node:assert/strict';import {atlantaVehicleSpec,ATLANTA_MODEL3} from '../src/atlanta-vehicle-scale.js';import {playerCar} from '../src/player-cars.js';
test('geographic Model 3 uses OEM body scale, preserves ranked stock calibration',()=>{
 const s=atlantaVehicleSpec('tesla');assert.equal(s.length,4.695);assert.equal(s.width,1.85);assert.equal(s.height,1.445);
 assert.equal(s.wheelPositions[2][1]-s.wheelPositions[0][1],2.875);assert.equal(s.wheelPositions[1][0]-s.wheelPositions[0][0],1.58);assert.ok(ATLANTA_MODEL3.mirrorWidth>s.width);
 assert.equal(playerCar('tesla').length,4.45);assert.equal(atlantaVehicleSpec('porsche'),playerCar('porsche'));
});
