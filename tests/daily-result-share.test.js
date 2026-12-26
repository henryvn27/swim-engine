import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyResultShare,dailyResultCopy} from '../src/daily-result-share.js';
const origin='https://henryvanness.com',key='2026-12-25',now=Date.parse('2026-12-26T01:20:00Z');
const alias='Swimmer 123',score=104125,round={key,endsAt:Date.parse('2026-12-26T05:00:00Z')};
const input={origin,key,now,round,alias,publicScore:score,score,publicRows:[{alias,score}]};
test('only the exact verified current round row yields an existing score-card URL',()=>{
 assert.deepEqual(dailyResultShare(input),{verified:true,url:origin+'/games/swim/daily/2026-12-25/swimmer%20123'});
});
test('empty board, mismatched score, old round, expired round, invalid alias, different identity, private result stay generic',()=>{
 for(const patch of [{publicRows:[]},{publicRows:[null]},{score:score+1},{publicScore:score-1},{round:{...round,key:'2026-12-24'}},{round:{...round,endsAt:now}},{now:round.endsAt},{alias:'../someone'},{publicRows:[{alias:'Swimmer 999',score}]},{allowPublic:false},{score:NaN}]){
  assert.deepEqual(dailyResultShare({...input,...patch}),{verified:false,url:origin+'/games/swim/daily'});
 }
});
test('copy text labels local/pending honestly and never invents leaderboard rank',()=>{
 const result={dayLabel:'December 25',name:'Pine County Backroads',score};
 const local=dailyResultShare({...input,publicRows:[]}),verified=dailyResultShare(input);
 assert.match(dailyResultCopy({...result,share:local}),/104,125 points · Best clean streak\nLocal result · not verified on the leaderboard\nPlay today: https:\/\/henryvanness.com\/games\/swim\/daily$/);
 assert.match(dailyResultCopy({...result,share:local,pending:true}),/Public result pending verification/);
 assert.match(dailyResultCopy({...result,share:verified}),/Matches your verified leaderboard best\nView verified result: https:\/\/henryvanness.com\/games\/swim\/daily\/2026-12-25\/swimmer%20123$/);
 assert.doesNotMatch(dailyResultCopy({...result,share:local}),/#\d+/);
});

import {installPublicDaily} from '../src/public-daily.js';
import {dailyKey} from '../src/daily-swim.js';
import {MAX_RANKED_FRAMES} from '../leaderboard/protocol.mjs';
test('actual Public Daily controller shares a verified matching row, keeps private and pending scores generic, never submits on share',async()=>{
 const oldGlobals=new Map(),put=(k,v)=>{oldGlobals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});};
 const make=()=>({hidden:false,children:[],textContent:'',setAttribute(){},replaceChildren(...rows){this.children=rows},append(...rows){this.children.push(...rows)},before(){}});
 const board=make(),scores=make(),inlineNote=make(),shareButton=make(),retry=make(),panelActions=make();
 board.querySelector=s=>({'#daily-standings':scores,'#daily-board-state':inlineNote,'#daily-share':shareButton}[s]);
 const result=make();result.querySelector=()=>panelActions;
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const today=dailyKey(),rulesVersion='a'.repeat(64),round={key:today,car:'porsche',mode:'endless',class:'stock',route:'rural',weather:'dry',time:'day',seconds:90,maxFrames:5400,tickHz:60,seed:43,name:'Pine County Backroads',rulesVersion,endsAt:Date.now()+60000};
 const requests=[];
 put('location',{origin:'https://henryvanness.com'});
 put('document',{querySelector:s=>({'#daily-inline-board':board,'#daily-retry-save':retry}[s]),createElement:()=>make()});
 put('localStorage',storage);put('sessionStorage',storage);
 put('navigator',{share:async payload=>{assert.match(payload.url,/\/swimmer%20123$/)}});
 put('fetch',async (url,options)=>{requests.push([url,options.method]);const action=url.split('/').at(-1);
  const data={daily:{round,records:[{alias,score}],bestOnly:true,offlineSubmissions:true,writesEnabled:true},'daily-status':{key:today,publicBest:score},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true,writesEnabled:true},session:{alias}}[action];
  assert.ok(data,'no POST or unplanned request');return {ok:true,json:async()=>data};
 });
 try{
  const controller=installPublicDaily({history:make(),result,syncRound(){},localBest:()=>0,onLocalStatusChange(){}});
  await controller.refresh();assert.equal(shareButton.textContent,'Share result');
  const attempt={...round,challenge:round,best:score,complete:true};
  controller.choose(false);assert.equal(controller.resultShare(attempt).verified,false);
  controller.choose(true);assert.equal(controller.resultShare(attempt).verified,true);
  const n=requests.length;await shareButton.onclick();assert.equal(requests.length,n);
  controller.begin();controller.step({throttle:1,brake:0,steer:0});
  const higher={...attempt,best:score+1};controller.finish(higher);
  assert.deepEqual(controller.resultShare(higher),{url:origin+'/games/swim/daily',verified:false,pending:true});
  assert.equal(requests.length,n);assert.ok(requests.every(([,method])=>method==='GET'));
 }finally{for(const [k,desc] of oldGlobals)if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];}
});

test('accepted save plus stale empty CDN list is pending, not falsely visible; one bounded GET confirms and never replays POST',async()=>{
 const oldGlobals=new Map(),put=(k,v)=>{oldGlobals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});};
 const make=()=>({hidden:false,children:[],textContent:'',setAttribute(){},replaceChildren(...rows){this.children=rows},append(...rows){this.children.push(...rows)},before(){}});
 const board=make(),scores=make(),inlineNote=make(),shareButton=make(),retry=make(),panelActions=make();
 board.querySelector=s=>({'#daily-standings':scores,'#daily-board-state':inlineNote,'#daily-share':shareButton}[s]);
 const result=make();result.querySelector=()=>panelActions;
 const today=dailyKey(),rulesVersion='a'.repeat(64),round={key:today,car:'porsche',mode:'endless',class:'stock',route:'rural',weather:'dry',time:'day',seconds:90,maxFrames:5400,tickHz:60,seed:43,name:'Pine County Backroads',rulesVersion,endsAt:Date.now()+180000};
 const receiptKey='swim.daily.posted.v1',candidateKey='swim.daily.public-candidate.v2',memory=new Map([[receiptKey,JSON.stringify({key:today,best:score,alias:'Old nickname'})]]);
 const storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const requests=[],timers=new Map();let nextTimer=0,accepted=0,records=[],sent=null;
 put('location',{origin});put('document',{querySelector:s=>({'#daily-inline-board':board,'#daily-retry-save':retry}[s]),createElement:()=>make()});
 put('localStorage',storage);put('sessionStorage',storage);
 put('navigator',{share:async payload=>{sent=payload.url}});
 put('setTimeout',(fn,delay)=>{timers.set(++nextTimer,{fn,delay});return nextTimer;});
 put('clearTimeout',id=>timers.delete(id));
 put('fetch',async (url,options)=>{
  requests.push([url,options.method]);const action=url.split('/').at(-1);
  if(action==='daily-save'){
   const body=JSON.parse(options.body);assert.equal(body.key,today);assert.equal(body.expectedScore,score);assert.ok(body.replay.segments.length>0);accepted=score;
   return {ok:true,json:async()=>({key:today,rulesVersion,score})};
  }
  assert.equal(options.method,'GET');
  const data={daily:{round,records,bestOnly:true,offlineSubmissions:true,writesEnabled:true},'daily-status':{key:today,publicBest:accepted},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true,writesEnabled:true},session:{alias}}[action];
  assert.ok(data);return {ok:true,json:async()=>data};
 });
 try{
  const controller=installPublicDaily({history:make(),result,syncRound(){},localBest:()=>score,onLocalStatusChange(){}});
  await controller.refresh();
  assert.deepEqual(controller.displayBest(),{score,status:'Local best · not on leaderboard'});
  assert.equal(shareButton.textContent,'Share');assert.equal(retry.hidden,true);
  controller.choose(true);controller.begin();controller.step({throttle:1,brake:0,steer:0});
  controller.finish({...round,challenge:round,best:score,complete:true});
  assert.equal(controller.displayBest().status,'Local best · awaiting verification');
  await controller.leave();await controller.refresh();
  assert.deepEqual(controller.displayBest(),{score,status:'Awaiting leaderboard confirmation'});
  assert.equal(inlineNote.textContent,'Your result is not visible yet.');assert.equal(retry.hidden,true);
  assert.ok(memory.has(candidateKey),'keep original consented retry until visible public row');
  await shareButton.onclick();assert.equal(sent,origin+'/games/swim/daily');
  assert.equal(timers.size,1);const [id,{fn,delay}]=timers.entries().next().value;assert.equal(delay,65000);
  records=[{alias,score}];timers.delete(id);fn();await controller.refresh();
  assert.deepEqual(controller.displayBest(),{score,status:'On leaderboard'});
  assert.equal(shareButton.textContent,'Share result');assert.equal(memory.has(candidateKey),false);
  await shareButton.onclick();assert.match(sent,/\/swimmer%20123$/);
  assert.equal(requests.filter(([,method])=>method==='POST').length,1);
  assert.equal(timers.size,0);
 }finally{for(const [k,desc] of oldGlobals)if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];}
});
