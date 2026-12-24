import test from 'node:test';
import assert from 'node:assert/strict';
import {fireIncidentAt} from '../src/fire-incident.js';

test('rare Connector incidents have consistent positions and stay out of work-zone slots',()=>{
 for(let seed=0;seed<35;seed++){
  const locations=new Set();
  for(let z=0;z<10000;z+=9){
   const stop=fireIncidentAt(seed,z);
   if(stop!==null){
    assert(stop%3200>=2240&&stop%3200<=2380);
    assert(stop-217<=z&&stop+60>=z);
    // Entire interval, including the pre-warning sign, clears the latest
    // possible construction taper and the next section's earliest warning.
    assert((stop-217)%3200>1837);
    locations.add(stop);
   }
  }
  assert.equal(locations.size,3);
 }
});
