import test from 'node:test';
import assert from 'node:assert/strict';
import {navigationDestination} from '../src/atlanta-nav-route-client.js';
test('curated places use explicit mapped approach instead of business marker',()=>{
 const market=navigationDestination({id:'w184803195',name:'Ponce City Market',point:[2000,-2500]});
 const tenant=navigationDestination({id:'n12177511391',name:'Pancake Social',point:[2010,-2505]});
 assert.equal(market.approach.way,'334574750');assert.deepEqual(market.approach,tenant.approach);
 assert.notDeepEqual(market.labelPoint,market.approach);assert.equal('parkingAuthorized' in market,false);
});
test('generic destination or nearby parking must not claim an exact mapped driveway',()=>{
 const place={id:'x',name:'Example',point:[1,2]};
 assert.equal(navigationDestination(place).approach,undefined);
 assert.throws(()=>navigationDestination(place,{point:[2,3]}),/parking/i);
 const nearby=navigationDestination(place,{id:'w2',kind:'parking',category:'parking',access:'yes',point:[2,3]});assert.deepEqual(nearby.approach,{x:2,z:3});
 assert.equal(nearby.approachName,'Public street near mapped parking');assert.equal('way' in nearby.approach,false);
 assert.throws(()=>navigationDestination({name:'Missing point'}));
});
