import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyResultShare,localDailyResultShare,dailyResultCopy,MAX_LOCAL_SHARE_SCORE} from '../src/daily-result-share.js';
const origin='https://henryvanness.com',key='2026-12-27',now=Date.parse('2026-12-27T16:00:00Z');
const base={origin,key,score:58545,route:'rural',complete:true,now};
const generic={url:origin+'/games/swim/daily',verified:false};
test('completed local Copy result gets anonymous score-specific link without leaderboard claims',()=>{
 const link=localDailyResultShare({...base,share:generic});
 assert.deepEqual(link,{url:origin+'/games/swim/daily/local/2026-12-27/rural/58545',verified:false,local:true});
 const text=dailyResultCopy({dayLabel:'December 27',name:'Pine County Rain',score:base.score,share:link});
 assert.match(text,/58,545 points · Best clean streak\nLocal result · not verified on the leaderboard\nView local result: https:\/\/henryvanness.com\/games\/swim\/daily\/local\/2026-12-27\/rural\/58545$/);
 assert.doesNotMatch(text,/#\d+/);
});
test('verified share remains exact, pending local never invents a verified URL or exposes alias',()=>{
 const verified=dailyResultShare({...base,round:{key,endsAt:now+1000},alias:'Red 911',publicScore:base.score,publicRows:[{alias:'Red 911',score:base.score}]});
 assert.equal(verified.verified,true);
 assert.equal(localDailyResultShare({...base,share:verified}),verified);
 const result=localDailyResultShare({...base,share:{...generic,pending:true,alias:'do not expose'}});
 assert.equal(result.pending,true);assert.equal(result.verified,false);assert.equal(result.alias,undefined);assert.doesNotMatch(result.url,/alias|Red|nickname/);
 assert.match(dailyResultCopy({dayLabel:'December 27',name:'Pine County Rain',score:58545,share:result,pending:true}),/Public result pending verification/);
 assert.equal(dailyResultShare({...base,allowPublic:false}).url,generic.url);
});
test('incomplete, malformed, future, invalid route or unbounded scores stay generic',()=>{
 for(const patch of [{complete:false},{key:'2026-02-30'},{key:'2026-12-28'},{key:'2026-12-27/alias'},{route:'atlanta'},{route:'rural/alias'},{score:'58545'},{score:-1},{score:1.5},{score:NaN},{score:Infinity},{score:MAX_LOCAL_SHARE_SCORE+1},{now:NaN}]){
  assert.equal(localDailyResultShare({...base,...patch,share:generic}),generic);
 }
 for(const score of [0,MAX_LOCAL_SHARE_SCORE])assert.equal(localDailyResultShare({...base,score,share:generic}).url,origin+'/games/swim/daily/local/2026-12-27/rural/'+score);
});

import fs from 'node:fs';
import vm from 'node:vm';
test('actual Copy result handler uses the completed attempt and one local URL, with no board submission',async()=>{
 const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
 const start=source.indexOf("$('#daily-copy').onclick=async e=>{"),end=source.indexOf("\n$('#home-daily').onclick",start);
 assert.ok(start>=0&&end>start);
 const button={textContent:'Copy result'},attempt={key,complete:true,best:58545,challenge:{route:'rural',name:'Pine County Rain'}};
 let copied='',shareReads=0,tracked=0;
 const context={dailyRun:attempt,usage:{prepareFeature:()=>()=>{tracked++}},rankedDrive:false,wasRanked:false,qaReplay:null,dailyWatch:null,
  location:{origin},dailyLabelDay:{format:()=> 'December 27'},
  publicDaily:{resultShare:async run=>{assert.equal(run,attempt);shareReads++;return generic}},
  dailyResultShare,dailyResultCopy,localDailyResultShare,writeDailyClipboard:async v=>{copied=await v},$:id=>{assert.equal(id,'#daily-copy');return button},Date,Promise};
 vm.runInNewContext(source.slice(start,end),context);
 await button.onclick({isTrusted:true});
 assert.equal(shareReads,1);assert.equal(tracked,1);assert.equal(button.textContent,'Copied');
 assert.match(copied,/58,545 points.*\nLocal result · not verified on the leaderboard\nView local result: https:\/\/henryvanness.com\/games\/swim\/daily\/local\/2026-12-27\/rural\/58545$/);
 assert.equal((copied.match(/https:\/\//g)||[]).length,1);
 context.dailyRun={...attempt,complete:false};copied='';await button.onclick({isTrusted:true});assert.equal(copied,'');assert.equal(shareReads,1);
});
