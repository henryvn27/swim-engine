import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('SWIM serves a dedicated opaque 180px iPhone Home Screen icon',()=>{
 const html=readFileSync('index.html','utf8');
 assert.match(html,/<link rel="apple-touch-icon" sizes="180x180" href="\/apple-touch-icon\.png">/);
 const png=readFileSync('public/apple-touch-icon.png');
 assert.equal(png.subarray(1,4).toString(),'PNG');
 assert.equal(png.readUInt32BE(16),180);assert.equal(png.readUInt32BE(20),180);
 assert.equal(png[25],2,'Use an RGB icon, without transparency');
});
