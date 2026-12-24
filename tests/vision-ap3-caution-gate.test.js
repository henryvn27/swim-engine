import {test} from 'node:test';import assert from 'node:assert/strict';
import {mayEvaluateAP3Caution as gate} from '../src/vision-ap3-caution-gate.js';
const base={status:'unresolved',reason:'in-lane return uncertain'},active={base,active:true,target:{available:true},front:'clear',side:'no-return'};
test('AP3 permits measured cautious current-corridor evaluation while waiting or during independently clear crossing',()=>{
 assert(gate({base}));assert(gate(active));assert(gate({base:{status:'caution',reason:'Distant unconfirmed return · restrained speed'}}));
});
test('active crossing cannot refine current corridor in presence of unsafe target, partial evidence, or tracked/unknown hazard',()=>{
 for(const patch of [{target:{available:false}},{target:{available:true,partial:true}},{side:'occupied'},{side:'unknown'},{front:'occupied'},{front:'caution'},{front:'unresolved'},{parking:true},{base:{status:'tracked',lead:{rangeM:12}}},{base:{status:'unresolved',reason:'stale radar'}},{base:{status:'caution',lead:{rangeM:42},reason:'Distant unconfirmed return · restrained speed'}}])assert(!gate({...active,...patch}));
});
