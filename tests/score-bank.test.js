import test from 'node:test';import assert from 'node:assert/strict';import {ScoreBank} from '../src/score-bank.js';
test('forward distance and passes continuously increase the current run; timer expires combo only',()=>{let b=new ScoreBank();b.tick(1,false,100);assert.equal(b.pending,46);b.pass(.6,30);assert.equal(b.pending,246);b.tick(4,false,0);assert.equal(b.score,246);assert.equal(b.pending,246);assert.equal(b.combo,1)});
test('crash resets score and retains only the best streak, not a cumulative total',()=>{let b=new ScoreBank();b.pass(.6,30);assert.equal(b.tick(1,true),'crashed');assert.equal(b.score,0);assert.equal(b.best,200);b.pass(.2,30);b.pass(.2,30);assert.equal(b.combo,3);assert.equal(b.tick(.01,true),'crashed');assert.equal(b.score,0);assert.equal(b.best,1050);assert.equal(b.pending,0);assert.equal(b.combo,1);b.pass(.6,30);b.tick(1,true);assert.equal(b.best,1050) });
test('closer faster in-game passes score more, invalid passes none',()=>{let a=new ScoreBank(),b=new ScoreBank();assert(a.pass(.2,45)>b.pass(1,22));assert.equal(a.pass(-.4,45),0);assert.equal(a.pass(2,45),0)});

test('speed bonus pays more for the same distance, grows smoothly, and caps at double',()=>{
 const points=mph=>{const bank=new ScoreBank();bank.tick(.1,false,100,mph/2.23694);return bank.score};
 assert.equal(points(60),46);
 assert.equal(points(80),46);
 assert.ok(Math.abs(points(110)-69)<1e-9);
 assert.ok(points(115)>points(110));
 assert.ok(Math.abs(points(140)-92)<1e-9);
 assert.equal(points(210),92);
});
test('speed alone never scores without new forward distance, and contact wins over the bonus',()=>{
 const b=new ScoreBank();b.tick(.1,false,0,65);b.tick(.1,false,-1,65);assert.equal(b.score,0);
 b.tick(.1,false,100,65);assert.equal(b.score,92);
 b.tick(.1,true,100,65);assert.equal(b.score,0);assert.equal(b.best,92);
});
