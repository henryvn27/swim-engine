import test from 'node:test';import assert from 'node:assert/strict';
import {createAtlantaPlaceIndex} from '../src/atlanta-place-search.js';
const p=(id,name,point,extra={})=>({id,name,point,kind:'shop',category:'supermarket',...extra});
const fixtures={schema:1,places:[p('n1','Café Café',[10,20]),p('n2','Whole Foods Market',[100,200],{address:{number:'650',street:'Ponce de Leon Avenue'}}),p('w3','Whole Foods Market',[200,300]),p('w4','Ponce City Market',[500,600],{category:'mall',parkingLinks:[{id:'w9',relation:'r2'}]}),p('n5','Other Place',[900,700],{category:'restaurant'}),p('n5','Duplicate',[900,700]),p('n6','Bad',[])],parking:[{id:'w9',kind:'parking',category:'parking',point:[1000,1000]},{id:'n7',kind:'parking',category:'parking_entrance',point:[505,610]},{id:'n8',kind:'parking',category:'parking',point:[509,610],access:'private'}]};
test('public places normalize names, rank exact names and keep distinct branches',()=>{const i=createAtlantaPlaceIndex(fixtures);assert.equal(i.count,5);assert.equal(i.search('cafe cafe')[0].id,'n1');assert.deepEqual(i.search('whole foods',{near:[220,330]}).map(x=>x.id),['w3','n2']);assert.equal(i.search('650 ponce de leon')[0].id,'n2');assert.equal(i.search('ponce city market')[0].id,'w4');assert.deepEqual(i.search('does not exist'),[]);});
test('mapped parking relation outranks nearby candidates, but never claims a slot',()=>{const i=createAtlantaPlaceIndex(fixtures);const x=i.parkingFor('w4');assert.deepEqual(x.map(p=>[p.id,p.association]),[['w9','osm_relation'],['n7','nearby_candidate']]);assert.ok(x.every(p=>!('available' in p)));});
test('unsupported catalog or ordinary private parking does not become a destination',()=>{assert.throws(()=>createAtlantaPlaceIndex({schema:2}));assert.deepEqual(createAtlantaPlaceIndex(fixtures).search('parking'),[]);});
test('everyday destination categories return actual mapped types, sorted nearby',()=>{
 const i=createAtlantaPlaceIndex({schema:1,places:[
 p('n11','Southern Company Gas',[2,0],{kind:'office',category:'company'}),
 p('n12','Shell',[220,0],{kind:'amenity',category:'fuel'}),
 p('n13','Chevron',[100,0],{kind:'amenity',category:'fuel'}),
 p('n14','Pet Supermarket',[1,0],{category:'pet'}),
 p('n15','Publix',[500,0]),
 p('n20','Convenience Stop',[20,0],{category:'convenience'}),
 p('n16','Espresso Bar',[130,0],{kind:'amenity',category:'cafe'}),
 p('n17','Rocket Farm Restaurants',[2,0],{kind:'office',category:'company'}),
 p('n18',"McDonald's",[300,0],{kind:'amenity',category:'fast_food'}),
 p('n19','Blink',[1000,0],{kind:'amenity',category:'charging_station'}),
 ],parking:[]});
 const near=[0,0],ids=q=>i.search(q,{near}).map(x=>x.id);
 assert.deepEqual(ids('gas station'),['n13','n12']);
 assert.deepEqual(ids('gas near me'),['n13','n12']);
 assert.deepEqual(ids('grocery store'),['n15']);
 assert.deepEqual(ids('coffee near me'),['n16']);
 assert.deepEqual(ids('restaurants'),['n18']);
 assert.deepEqual(ids('ev charging'),['n19']);
 assert.deepEqual(ids('McDonalds'),['n18']);
 assert.deepEqual(ids('McDonald’s'),['n18']);
 assert.deepEqual(ids('Southern Company Gas'),['n11']);
});
