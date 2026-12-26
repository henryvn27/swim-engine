import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserGameUsage,isPublicGameUsageRoute,gameEndReason} from '../src/game-usage-hooks.mjs';
const RUN={state:'running',mode:'endless',map:'connector',vehicle:'porsche',playable:true,visible:true,paused:false};
function testHost({consent=false,late=false,origin='https://henryvanness.com',pathname='/games/swim',search='',production=true}={}){
 let now=0,allowed=consent,events=[],listeners=new Set(),host=new EventTarget();
 const provider={getConsent:()=>allowed,subscribe(fn){listeners.add(fn);fn(allowed);return ()=>listeners.delete(fn)},track(name,props){events.push([name,props])}};
 host.location=new URL(origin+pathname+search);if(!late)host.siteAnalytics=provider;
 const usage=createBrowserGameUsage({game:'swim',production,host,clock:()=>now,privacySignals:()=>({})});
 return {usage,events,advance:ms=>now+=ms,consent:v=>{allowed=v;for(const fn of listeners)fn(v)},ready:()=>{host.siteAnalytics=provider;host.dispatchEvent(new Event('siteanalytics:ready'))},remove:()=>{delete host.siteAnalytics},host};
}
test('strict HTTPS production routes only; no preview/local/other paths',()=>{
 assert(isPublicGameUsageRoute('swim',new URL('https://henryvanness.com/games/swim'),true));
 assert(isPublicGameUsageRoute('swim_fsd',new URL('https://henryvanness.com/swim-fsd/simulator'),true));
 for(const o of [{pathname:'/games/swim-fsd'},{origin:'http://localhost:4351'},{production:false},{origin:'https://preview.vercel.app'}]){const f=testHost({...o,consent:true});assert.equal(f.usage.start(RUN),false);assert.deepEqual(f.events,[])}
});
test('no provider or pre-consent start cannot backfill when ready/consent arrives',()=>{
 const f=testHost({late:true,consent:true});assert.equal(f.usage.start(RUN),false);f.ready();assert.equal(f.usage.start(RUN),false);assert.equal(f.usage.end('leave'),false);assert.deepEqual(f.events,[]);assert.equal(f.usage.start(RUN),true);f.usage.end('leave');assert.deepEqual(f.events.map(e=>e[0]),['game_start','game_end']);
 const g=testHost();g.usage.start(RUN);g.consent(true);g.usage.start(RUN);g.usage.end('restart');assert.deepEqual(g.events,[]);g.usage.start(RUN);assert.equal(g.events.length,1);
});
test('intro is not playable; real chase starts once and paused/hidden time excluded',()=>{
 const f=testHost({consent:true});assert.equal(f.usage.start({...RUN,mode:'pursuit',playable:false}),false);assert.equal(f.usage.start({...RUN,mode:'pursuit'}),true);f.advance(9000);f.usage.activity({visible:true,paused:true,playing:true});f.advance(120000);f.usage.activity({visible:true,paused:false,playing:true});f.advance(7000);f.usage.activity({visible:false,paused:false,playing:true});f.advance(300000);f.usage.activity({visible:true,paused:false,playing:true});f.advance(1000);f.usage.end('escaped');assert.deepEqual(f.events[1],['game_end',{game:'swim',mode:'pursuit',map:'connector',vehicle:'porsche',duration:'15to59s',reason:'escaped'}]);
});
test('provider revocation/unavailable suppresses end, repeated boundary cannot backfill',()=>{
 const f=testHost({consent:true});f.usage.start(RUN);f.consent(false);f.consent(true);assert.equal(f.usage.start(RUN),false);f.usage.end('restart');assert.equal(f.events.length,1);f.usage.start(RUN);f.remove();f.usage.end('leave');assert.equal(f.events.length,2);
});
test('only successful trusted features, exact normalized outcome strings',()=>{
 const f=testHost({consent:true});assert.equal(f.usage.feature('share_completed',{userInitiated:false,completed:true}),false);assert(f.usage.feature('share_completed',{userInitiated:true,completed:true}));assert.deepEqual(f.events,[['feature_use',{game:'swim',feature:'share_completed'}]]);
 assert.equal(gameEndReason({daily:true,dailyReason:'time'}),'completed');assert.equal(gameEndReason({daily:true,dailyReason:'crash'}),'crash');assert.equal(gameEndReason({patrolResult:'Suspect caught'}),'caught');assert.equal(gameEndReason({patrolResult:'Suspect escaped'}),'escaped');assert.equal(gameEndReason({patrolResult:'Time ran out'}),'completed');assert.equal(gameEndReason({pursuitResult:'Caught'}),'caught');assert.equal(gameEndReason({pursuitResult:'Escaped'}),'escaped');assert.equal(gameEndReason({}), 'crash');assert.equal(gameEndReason({patrolResult:'arbitrary text'}),null);
});

test('consent-at-action check cannot admit a pending asynchronous private share',()=>{
 const f=testHost();const pending=f.usage.prepareFeature('share_completed',{userInitiated:true});f.consent(true);assert.equal(pending(),false);assert.deepEqual(f.events,[]);const revoked=f.usage.prepareFeature('share_completed',{userInitiated:true});f.consent(false);f.consent(true);assert.equal(revoked(),false);const active=f.usage.prepareFeature('share_completed',{userInitiated:true});assert.equal(active(),true);assert.equal(active(),false);assert.equal(f.events.length,1);
});

// Source wiring checks complement the behavior tests above. They deliberately
// fail if a future refactor moves capture into the tick unconditionally or
// breaks the actual completion boundary. Browser acceptance remains separate.
import fs from 'node:fs';
const swim=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
const fsd=fs.readFileSync(new URL('../src/main-fsd.js',import.meta.url),'utf8');
test('real entries hook only state boundaries and exact finish/reset/visibility callbacks',()=>{
 assert.match(swim,/sim\.step\(control,DT\);current=sim\.snapshot\(\);if\(\(previous\.state!==[^;]+previous\.pursuit\?\.phase==='intro'&&current\.pursuit\?\.phase==='chase'\)\)usageStart\(\);if\(dailyRun\)/);
 assert.match(fsd,/sim\.step\(applied,DT\);sampleVisionEgo\(DT\);current=sim\.snapshot\(\);if\(previous\.state!=='running'&&current\.state==='running'\)usageStart\(\);if\(rigid/);
 for(const src of [swim,fsd]){assert.equal((src.match(/usageStart\(\)/g)||[]).length,1);assert.match(src,/addEventListener\('pagehide',\(\)=>usage\.end\('leave'\)\)/);assert.match(src,/addEventListener\('visibilitychange',\(\)=>\{usageActivity\(\)/);assert.match(src,/usage\.end\('restart'\)/);assert.match(src,/usage\.end\('mode_change'\)/);assert.match(src,/paused=true;usageActivity\(\)/);assert.match(src,/start:ticket=>\{\s*usage\.end\('mode_change'\);wasRanked=true/);}
});
test('Daily actual copy and replay completion preserve original outcomes; FSD hook accesses UI era only',()=>{
 assert.match(swim,/function finishDaily\(\)\{\s*usage\.end\(gameEndReason\(\{daily:true,dailyReason:dailyRun\.endReason\}\)\)/);assert.match(swim,/await writeDailyClipboard\(text\);\$\('#daily-copy'\)\.textContent='Copied';try\{recordShare\(\);\}catch\{\}/);assert.match(swim,/setDailyPlayback\(true\);\$\('#daily-replay-play'\)\.focus\([^;]+;\s*usage\.feature\('replay_opened'/);
 const line=fsd.split('\n').find(l=>l.startsWith('const usageStart='));assert.match(line,/document\.body\.dataset\.visionGeneration==='ap2'\?'ap2':'ap1'/);assert.doesNotMatch(line,/cruise|visionEgo|radar|camera|steer|applied|control|traffic|seed|score/);assert.match(fsd,/function switchVisionParking\(active,mode='summon',inPlace=visionParkingInPlace,side=mode==='parallel'\?-1:1\)\{\s*if\(!visionSummon\)return;\s*const keepWorld=!!inPlace&&sim\.route\.id==='navigation';\s*if\(active&&keepWorld&&!visionParkingInPlace&&!visionNav\?\.mallAvailable\)return;\s*usage\.end\('mode_change'\)/);assert.match(fsd,/production:import\.meta\.env\.PROD&&visionMode&&!ap3&&/);assert.equal(isPublicGameUsageRoute('swim_fsd',new URL('https://henryvanness.com/swim-fsd/simulator?ap=3'),true),false);
});
test('same static entry routes as shared site adapter, including exact public direct artifact',()=>{
 assert(isPublicGameUsageRoute('swim',new URL('https://www.henryvanness.com/games/swim/index.html'),true));
 assert(isPublicGameUsageRoute('swim_fsd',new URL('https://henryvanness.com/games/swim-fsd/index.html'),true));
 assert(isPublicGameUsageRoute('swim',new URL('https://henryvanness.com/games/swim/'),true));
 assert.equal(isPublicGameUsageRoute('swim',new URL('https://henryvanness.com/games/swim/daily'),true),false);
});


test('positive route query allowlist rejects ranked/QA/diagnostic and unknown/duplicate values',()=>{
 const site=(game,search)=>isPublicGameUsageRoute(game,new URL('https://henryvanness.com'+(game==='swim'?'/games/swim':'/swim-fsd/simulator')+search),true);
 for(const q of ['','?mode=group','?challenge=daily&utm_source=x&utm_campaign=swim','?utm_source=bio'])assert(site('swim',q),q);
 for(const q of ['','?ap=1','?ap=2&utm_source=youtube&utm_campaign=swim_fsd'])assert(site('swim_fsd',q),q);
 for(const q of ['?ranked-drive=1','?ranked-drive=0','?rankedDrive=1','?seed=43','?inspect=1','?qa=1','?physics=planar','?traffic=lead','?ap2perf=legacy','?cameraLab=1','?cameraCadence=30','?crossingDiagnostic=1','?paintFixture=gap','?replay=1','?unknown=1','?mode=group&mode=group','?challenge=daily&mode=group','?mode=cruise','?mode=','?utm_source=unknown','?utm_campaign=private','?utm_source=x&utm_source=x','?ap=2'])assert.equal(site('swim',q),false,q);
 for(const q of ['?ap=3','?ap=','?ap=2&ap=2','?mode=group','?challenge=daily','?ranked-drive=1','?inspect=1','?seed=43'])assert.equal(site('swim_fsd',q),false,q);
 const f=testHost({consent:true,search:'?ranked-drive=1'});assert.equal(f.usage.start(RUN),false);assert.deepEqual(f.events,[]);
 const g=testHost({consent:true});g.usage.start(RUN);g.host.location.search='?ranked-drive=1';g.usage.end('leave');assert.deepEqual(g.events.map(x=>x[0]),['game_start']);
});

test('public Daily share callback only at resolved native share or clipboard success, not AbortError',()=>{
 const src=fs.readFileSync(new URL('../src/public-daily.js',import.meta.url),'utf8');assert.match(src,/prepareUsageShare/);assert.match(src,/await navigator\.share\([^;]+;try\{recordUsageShare\(\);\}catch\{\}return;/);assert.match(src,/await writeDailyClipboard\(link\);copyOnly=false;share\.textContent='Link copied';try\{recordUsageShare\(\);\}catch\{\}/);assert.match(src,/catch\(error\)\{if\(error\.name==='AbortError'\)return;\}/);
 assert.match(swim,/prepareUsageShare:userInitiated=>usage\.prepareFeature\('share_completed'/);assert.match(swim,/userInitiated:e\?\.isTrusted===true/);
});


test('route identity parity rejects inconsistent origin/hostname/protocol and malformed percent search',()=>{
 const normal={origin:'https://henryvanness.com',protocol:'https:',hostname:'henryvanness.com',pathname:'/games/swim',search:''};assert(isPublicGameUsageRoute('swim',normal,true));
 for(const patch of [{protocol:'http:'},{hostname:'unrelated.example'},{search:'?utm_source=x%'},{search:'?utm_source=x%2'},{search:'?utm_source=x&%'}])assert.equal(isPublicGameUsageRoute('swim',{...normal,...patch},true),false);
});
