import test from 'node:test';
import assert from 'node:assert/strict';
import {hornStyle} from '../src/horn-style.js';
test('ordinary cut-ins and light scrapes use a quick tap',()=>{
 assert.equal(hornStyle('cut-in',{relativeSpeed:8,gap:5}),'tap');
 assert.equal(hornStyle('cut-in',{relativeSpeed:14,gap:12,assertive:true}),'tap');
 assert.equal(hornStyle('impact',{impactSeverity:.34}),'tap');
});
test('severe cut-ins, hard impacts and rare angry-driver reactions can use a long blast',()=>{
 assert.equal(hornStyle('cut-in',{relativeSpeed:20,gap:8}),'long');
 assert.equal(hornStyle('cut-in',{relativeSpeed:12,gap:4,assertive:true}),'long');
 assert.equal(hornStyle('cut-in',{relativeSpeed:12,gap:4}),'tap');
 assert.equal(hornStyle('impact',{impactSeverity:.65}),'long');
 assert.equal(hornStyle('angry'),'long');
});
