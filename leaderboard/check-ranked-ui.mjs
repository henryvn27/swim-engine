// True loopback browser+replay E2E. Disposable memory ledger; no provider.
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {LeaderBoard,route} from './local-ui-test-service.mjs';
process.env.VITE_SWIM_RANKED='true';
const ledger=new LeaderBoard();
const server=await createServer({server:{host:'127.0.0.1',port:0},plugins:[{
 name:'ranked-e2e-only',configureServer(vite){
  vite.middlewares.use(async(req,res,next)=>{
   if(!req.url.startsWith('/api/swim-ranked/'))return next();
   console.log('server request',req.method,req.url);
   try{
    const body=[];for await(const part of req)body.push(part);
    const headers=new Headers(req.headers);if(req.method==='POST')headers.set('Origin','https://ranked.local.test');
    const input=new Request('https://ranked.local.test'+req.url,{method:req.method,headers,...(body.length?{body:Buffer.concat(body)}:{})});
    const reply=await route(ledger)(input);res.statusCode=reply.status;for(const [k,v] of reply.headers)res.setHeader(k,v);res.end(await reply.text());
   }catch(e){console.error(e);res.statusCode=500;res.end(String(e));}
  });
 }
}]});
let browser;
try{
 await server.listen();const url='http://127.0.0.1:'+server.httpServer.address().port+'/?seed=43';
 browser=await chromium.launch({headless:true,args:['--use-angle=metal'],executablePath:process.env.HIGHWAY_BROWSER});
 const p=await browser.newPage({viewport:{width:1180,height:750}}),errors=[];
 p.on('pageerror',e=>errors.push(String(e)));
 p.on('requestfailed',r=>{if(r.url().includes('/api/swim-ranked/'))console.log('failed',r.failure());});
 p.on('console',m=>{if(m.type()==='error'||m.text().startsWith('Ranked board:'))console.log('Console',m.text());});
 p.on('response',r=>{if(r.url().includes('/api/swim-ranked/'))console.log('route',r.status(),new URL(r.url()).pathname);});
 await p.goto(url);await p.waitForSelector('body.ready',{timeout:48000});
 await p.getByRole('button',{name:'Leaderboard',exact:true}).click({timeout:4500});
 await p.waitForFunction(()=>document.querySelector('#ranked-status').textContent!=='Checking access…',undefined,{timeout:6000});
 assert.equal(await p.locator('#ranked-status').textContent(),'');
 await p.getByRole('textbox',{name:'Display name'}).pressSequentially('Local Tester');
 assert.equal(await p.getByRole('textbox',{name:'Display name'}).inputValue(),'Local Tester');
 await p.getByLabel('Invite code').fill('local-test-only-2026');
 await p.getByRole('button',{name:'Join ranked'}).click();
 await p.getByRole('button',{name:'Start ranked drive'}).click();
 await p.getByRole('button',{name:'Submit ranked run'}).waitFor();
 await p.keyboard.down('w');await p.waitForFunction(()=>+document.querySelector('#speed').textContent>26,undefined,{timeout:18000});await p.waitForTimeout(1500);await p.keyboard.up('w');
 await p.getByRole('button',{name:'Submit ranked run'}).click();
 await p.getByText(/Verified streak: [1-9]/).waitFor({timeout:23000});
 await p.locator('#ranked-board strong').filter({hasText:'Local Tester'}).waitFor({timeout:7000});
 assert.equal(await p.locator('#ranked-board').getAttribute('hidden'),null);
 const top=ledger.top({mode:'endless',car:'porsche',weather:'dry'});
 assert.equal(top.length,1);assert.equal(top[0].alias,'Local Tester');assert(top[0].score>0);
 assert.deepEqual(errors,[]);console.log(JSON.stringify(top[0]));
}finally{await browser?.close();await server.close();ledger.close();}
