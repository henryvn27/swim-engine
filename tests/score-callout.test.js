import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreCallout} from '../src/score-callout.js';
const event=(id,kind,time)=>({id,kind,time});
test('streak loss replaces a close call and holds priority until it clears',()=>{
 let prior=scoreCallout(null,4,event(1,'pass',4),null);
 assert.equal(prior.action,'show');
 prior=scoreCallout(prior,4,event(2,'crashed',4.3),{id:1});
 assert.equal(prior.action,'show');
 prior=scoreCallout(prior,4,event(3,'pass',5.2),{id:1});
 assert.equal(prior.action,'keep');
 prior=scoreCallout(prior,4,event(4,'pass',5.9),{id:1});
 assert.equal(prior.action,'show');
});
test('fresh contact clears a pass, but a remembered contact does not block the next pass',()=>{
 const prior=scoreCallout(null,5,event(1,'pass',1),null);
 const contact=scoreCallout(prior,5,event(1,'pass',1),{id:1});
 assert.equal(contact.action,'clear');
 assert.equal(scoreCallout(contact,5,event(2,'pass',2),{id:1}).action,'show');
 assert.equal(scoreCallout(contact,5,null,null).action,'clear');
});
