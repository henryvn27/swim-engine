import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright-core';
import {dailyChallenge,dailySeed} from '../src/daily-swim.js';
import {MAX_RANKED_FRAMES} from '../leaderboard/protocol.mjs';
const engine=process.argv[2]??'chromium',key='2026-12-23',alias='Sample Driver';
const rulesVersion='a'.repeat(64);
const round={key,...dailyChallenge(key),seed:dailySeed(key),seconds:90,maxFrames:5400,tickHz:60,
 car:'porsche',mode:'endless',class:'stock',rulesVersion,endsAt:Date.parse('2026-12-24T05:00:00Z')};
const browser=await {chromium,webkit}[engine].launch({executablePath:process.env.SWIM_BROWSER,headless:true,...engine==='chromium'?{args:['--use-angle=metal']}:{}});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 await page.clock.setFixedTime(new Date(key+'T19:00:00Z'));
 await page.addInitScript(({round,alias})=>{
  if(sessionStorage.getItem('initialized'))return;
  sessionStorage.setItem('initialized','1');
  localStorage.setItem('swim.daily.pending.v1',JSON.stringify({...round,score:52340,segments:[[1,1]]}));
  localStorage.setItem('swim.daily.v1',JSON.stringify({key:round.key,challenge:round.name,best:52340,frames:[[0,0,0,0]]}));
  localStorage.setItem('swim.daily.auto-post.v1',alias);
  localStorage.setItem('swim.daily.posted.v1',JSON.stringify({key:round.key,best:36934,alias}));
 },{round,alias});
 const requests=[];
 await page.route('**/api/swim-ranked-public/*',route=>{
  const action=new URL(route.request().url()).pathname.split('/').at(-1);
  requests.push(route.request().method()+' '+action);
  const data={
    daily:{round,records:[{alias,score:36934}],bestOnly:true,writesEnabled:true,offlineSubmissions:true},
    'daily-status':{key,publicBest:36934},status:{available:true,rulesVersion,maxFrames:MAX_RANKED_FRAMES,tickHz:60,cookieSessions:true},
    session:{alias}
  }[action];
  return route.fulfill({status:data?200:404,json:data??{}});
 });
 const base=new URL(process.env.SWIM_URL);assert(['localhost','127.0.0.1'].includes(base.hostname),'Fixture must remain on loopback');
 await page.goto(base.href+'?challenge=daily');
 await page.locator('body.ready').waitFor({timeout:65000});
 await page.getByRole('listitem').filter({hasText:alias}).waitFor();
 const status=page.locator('#daily-local-status');
 assert.equal(await page.locator('#daily-personal-best').textContent(),'52,340');
 assert.equal(await status.textContent(),'Best on this device · 36,934 on the leaderboard');
 assert.equal(await page.getByRole('button',{name:'Join leaderboard'}).count(),0);
 assert.equal(await page.getByRole('button',{name:'Retry leaderboard save'}).isVisible(),false);
 assert.equal(requests.filter(r=>r.startsWith('POST')).length,0);
 console.log(engine+': a higher private on-device score is distinct from the verified public best; legacy replay never uploads on entry');
}finally{await browser.close();}
