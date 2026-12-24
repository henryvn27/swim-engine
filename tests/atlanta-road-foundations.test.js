import test from 'node:test';import assert from 'node:assert/strict';
import {roadFoundationVertices} from '../src/atlanta-road-foundations.js';
const piece={vertices:[0,1,0,4,1,0,0,2,5,0,2,5,4,1,0,4,2,5],layer:0};
test('small ground-road gap gets two vertical edge skirts, bridge and tunnel do not',()=>{const v=roadFoundationVertices(piece,()=>0);assert.equal(v.length,36);assert.ok(v.includes(-.85));assert.deepEqual(roadFoundationVertices({...piece,structure:{}},()=>0),[]);assert.deepEqual(roadFoundationVertices({...piece,tunnel:true},()=>0),[]);});
