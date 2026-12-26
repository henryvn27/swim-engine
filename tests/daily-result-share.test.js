import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyResultShare,dailyResultCopy,writeDailyClipboard} from '../src/daily-result-share.js';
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
 let denied=false,clipboardAllowed=false,copied='';
 class FakeItem{constructor(data){this.data=data;}}
 put('ClipboardItem',FakeItem);
 put('navigator',{share:async payload=>{assert.match(payload.url,/\/swimmer%20123$/);if(denied){const e=Error('Activation lost');e.name='NotAllowedError';throw e;}},
  clipboard:{write:async items=>{if(!clipboardAllowed)throw Error('Activation lost');copied=await (await items[0].data['text/plain']).text();},writeText:async ()=>{throw Error('Activation lost');}}});
 put('setTimeout',()=>0);
 put('fetch',async (url,options)=>{requests.push([url,options.method]);const action=url.split('/').at(-1);
  const data={daily:{round,records:[{alias,score}],bestOnly:true,offlineSubmissions:true,writesEnabled:true},'daily-status':{key:today,publicBest:score},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true,writesEnabled:true},session:{alias}}[action];
  assert.ok(data,'no POST or unplanned request');return {ok:true,json:async()=>data};
 });
 try{
  const controller=installPublicDaily({history:make(),result,syncRound(){},localBest:()=>0,onLocalStatusChange(){}});
  await controller.refresh();assert.equal(shareButton.textContent,'Share result');
  const attempt={...round,challenge:round,best:score,complete:true};
  const first=requests.length;
  controller.choose(false);assert.equal((await controller.resultShare(attempt)).verified,false);assert.equal(requests.length,first);
  controller.choose(true);assert.equal((await controller.resultShare(attempt)).verified,true);assert.equal(requests.length,first+3);
  const n=requests.length;await shareButton.onclick();assert.equal(requests.length,n+3);
  controller.begin();controller.step({throttle:1,brake:0,steer:0});
  const higher={...attempt,best:score+1};controller.finish(higher);
  assert.deepEqual(await controller.resultShare(higher),{url:origin+'/games/swim/daily',verified:false,pending:true});
  assert.equal(requests.length,n+3);assert.ok(requests.every(([,method])=>method==='GET'));
  denied=true;await shareButton.onclick();assert.equal(shareButton.textContent,'Copy link');
  clipboardAllowed=true;await shareButton.onclick();assert.equal(shareButton.textContent,'Link copied');
  assert.match(copied,/\/swimmer%20123$/);assert.equal(requests.length,n+9);assert.ok(requests.every(([,method])=>method==='GET'));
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

test('verified owner must survive status refresh; expired session or transient status failure cannot share stale nickname',async()=>{
 const oldGlobals=new Map(),put=(k,v)=>{oldGlobals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});};
 const make=()=>({hidden:false,children:[],textContent:'',setAttribute(){},replaceChildren(...rows){this.children=rows},append(...rows){this.children.push(...rows)},before(){}});
 const board=make(),scores=make(),inlineNote=make(),shareButton=make(),retry=make(),panel=make(),result=make();
 board.querySelector=s=>({'#daily-standings':scores,'#daily-board-state':inlineNote,'#daily-share':shareButton}[s]);result.querySelector=()=>panel;
 const today=dailyKey(),rulesVersion='a'.repeat(64),round={key:today,car:'porsche',mode:'endless',class:'stock',route:'rural',weather:'dry',time:'day',seconds:90,maxFrames:5400,tickHz:60,seed:43,name:'Pine County Backroads',rulesVersion,endsAt:Date.now()+180000};
 const receiptKey='swim.daily.posted.v1',candidateKey='swim.daily.public-candidate.v2';
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let phase='good',statusRead=false,sent='',posts=0,releaseBoard;
 put('location',{origin});put('document',{querySelector:s=>({'#daily-inline-board':board,'#daily-retry-save':retry}[s]),createElement:()=>make()});
 put('localStorage',storage);put('sessionStorage',storage);put('navigator',{share:async p=>{sent=p.url}});
 put('fetch',async(url,opt)=>{
  if(opt.method==='POST')posts++;
  const action=url.split('/').at(-1);
  if(phase==='in-flight'&&action==='daily')await new Promise(resolve=>{releaseBoard=resolve;});
  if(action==='session'){
   if(phase==='expired'&&statusRead)return {ok:false,status:401,json:async()=>({})};
   if(phase==='switched'&&statusRead)return {ok:true,json:async()=>({alias:'Swimmer 999'})};
  }
  if(action==='daily-status')statusRead=true;
  if(phase==='unavailable'&&action==='daily-status')return {ok:false,status:503,json:async()=>({error:'temporary'})};
  if(phase==='score-changed'&&action==='daily-status')return {ok:true,json:async()=>({key:today,publicBest:score+1})};
  const data={daily:{round,records:[{alias,score},{alias:'Swimmer 999',score}],bestOnly:true,offlineSubmissions:true,writesEnabled:true},'daily-status':{key:today,publicBest:score},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true,writesEnabled:true},session:{alias}}[action];
  assert.ok(data);return {ok:true,json:async()=>data};
 });
 try{
  const c=installPublicDaily({history:make(),result,syncRound(){},localBest:()=>1,onLocalStatusChange(){}});
  await c.refresh();assert.equal(shareButton.textContent,'Share result');assert.equal(c.displayBest().status,'On leaderboard');
  const receipt=memory.get(receiptKey);assert.ok(receipt);
  phase='in-flight';statusRead=false;const refresh=c.refresh();assert.ok(releaseBoard);
  assert.equal(shareButton.textContent,'Share');assert.deepEqual(c.displayBest(),{score:1,status:'Local best · leaderboard unconfirmed'});
  await shareButton.onclick();assert.equal(sent,origin+'/games/swim/daily');
  releaseBoard();await refresh;assert.equal(c.displayBest().status,'On leaderboard');
  const retryReplay=JSON.stringify({intent:'disclosed-play-v2',key:today,alias,score:score+1,seed:43,route:'rural',weather:'dry',time:'day',segments:[{n:1,t:1,b:0,s:0}]});memory.set(candidateKey,retryReplay);
  // Session expires after refresh, before either user action.
  phase='expired';statusRead=true;await shareButton.onclick();assert.equal(sent,origin+'/games/swim/daily');
  assert.equal(c.displayBest().status,'Local best · leaderboard unconfirmed');
  phase='good';statusRead=false;await c.refresh();c.choose(true);
  phase='expired';statusRead=true;const copied=await c.resultShare({key:today,best:score});
  assert.deepEqual(copied,{url:origin+'/games/swim/daily',verified:false,pending:false});
  phase='good';statusRead=false;await c.refresh();
  phase='score-changed';statusRead=false;await shareButton.onclick();assert.equal(sent,origin+'/games/swim/daily');
  phase='good';statusRead=false;await c.refresh();
  for(const next of ['expired','unavailable','switched']){
   phase=next;statusRead=false;await c.refresh();
   assert.equal(shareButton.textContent,'Share');
   assert.deepEqual(c.displayBest(),{score:1,status:next==='expired'?'Local best · not on leaderboard':'Local best · leaderboard unconfirmed'});
   c.choose(true);assert.equal((await c.resultShare({key:today,best:score})).verified,false);
   await shareButton.onclick();assert.equal(sent,origin+'/games/swim/daily');
   assert.equal(memory.get(receiptKey),receipt,'previous receipt preserved without treating it as current owner');
   assert.equal(memory.get(candidateKey),retryReplay,'consented retry bytes preserved');
   phase='good';statusRead=false;await c.refresh();
   assert.equal(c.displayBest().status,'On leaderboard');
  }
  assert.equal(posts,0);
 }finally{for(const [k,desc] of oldGlobals)if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];}
});

test('signed-out Public Play can create exactly one consented owner and save; private/copy before leave creates nothing',async()=>{
 const oldGlobals=new Map(),put=(k,v)=>{oldGlobals.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{value:v,writable:true,configurable:true});};
 const make=()=>({hidden:false,children:[],textContent:'',setAttribute(){},replaceChildren(...rows){this.children=rows},append(...rows){this.children.push(...rows)},before(){}});
 const board=make(),scores=make(),inlineNote=make(),shareButton=make(),retry=make(),panel=make(),result=make();
 board.querySelector=s=>({'#daily-standings':scores,'#daily-board-state':inlineNote,'#daily-share':shareButton}[s]);result.querySelector=()=>panel;
 const today=dailyKey(),rulesVersion='a'.repeat(64),round={key:today,car:'porsche',mode:'endless',class:'stock',route:'rural',weather:'dry',time:'day',seconds:90,maxFrames:5400,tickHz:60,seed:43,name:'Pine County Backroads',rulesVersion,endsAt:Date.now()+90000};
 const memory=new Map(),storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 let owner=null,accepted=0,posted=[];
 put('location',{origin});put('document',{querySelector:s=>({'#daily-inline-board':board,'#daily-retry-save':retry}[s]),createElement:()=>make()});
 put('localStorage',storage);put('sessionStorage',storage);put('navigator',{share:async()=>{}});
 put('fetch',async(url,opt)=>{
  const action=url.split('/').at(-1);
  if(opt.method==='POST')posted.push(action);
  if(action==='players'){
   const body=JSON.parse(opt.body);assert.equal(body.publish,true);owner=body.alias;return {ok:true,json:async()=>({alias:owner})};
  }
  if(action==='daily-save'){
   assert.ok(owner);const body=JSON.parse(opt.body);accepted=body.expectedScore;return {ok:true,json:async()=>({key:today,rulesVersion,score:accepted})};
  }
  if(!owner&&['session','daily-status'].includes(action))return {ok:false,status:401,json:async()=>({error:'No session'})};
  const data={daily:{round,records:accepted?[{alias:owner,score:accepted}]:[],bestOnly:true,offlineSubmissions:true,writesEnabled:true},'daily-status':{key:today,publicBest:accepted},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true,writesEnabled:true},session:{alias:owner}}[action];
  assert.ok(data);return {ok:true,json:async()=>data};
 });
 try{
  const c=installPublicDaily({history:make(),result,syncRound(){},localBest:()=>score,onLocalStatusChange(){}});
  await c.refresh();assert.equal(c.displayBest().status,'Local best · not on leaderboard');
  c.choose(false);c.begin();c.finish({...round,challenge:round,best:score,complete:true});await c.leave();assert.deepEqual(posted,[]);
  c.choose(true);c.begin();c.step({throttle:1,brake:0,steer:0});const attempt={...round,challenge:round,best:score,complete:true};c.finish(attempt);
  assert.equal((await c.resultShare(attempt)).verified,false);await shareButton.onclick();assert.deepEqual(posted,[]);
  await c.leave();await c.refresh();assert.deepEqual(posted,['players','daily-save']);assert.equal(c.displayBest().status,'On leaderboard');
  await c.leave();assert.deepEqual(posted,['players','daily-save']);
 }finally{for(const [k,desc] of oldGlobals)if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];}
});


test('deferred ClipboardItem write begins before asynchronous ownership/text resolves',async()=>{
 let release,started=false,copied='';
 const text=new Promise(resolve=>{release=resolve;});
 class Item{constructor(data){this.data=data;}}
 const clipboard={write(items){started=true;return items[0].data['text/plain'].then(blob=>blob.text()).then(value=>{copied=value;});},writeText(){throw Error('unexpected fallback');}};
 const write=writeDailyClipboard(text,clipboard,Item);
 assert.equal(started,true);assert.equal(copied,'');
 release('Verified link');await write;assert.equal(copied,'Verified link');
 let fallback='';await writeDailyClipboard(Promise.resolve('Generic link'),{writeText:async value=>{fallback=value;}},undefined);
 assert.equal(fallback,'Generic link');
});
