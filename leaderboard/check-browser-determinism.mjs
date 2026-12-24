// Run only after reserving the browser/computer for this QA. No production URLs.
import {createServer} from 'vite';
import {chromium,webkit,firefox} from 'playwright-core';
import assert from 'node:assert/strict';
import {witnessScenarios} from './determinism-fixture.mjs';

const engine=process.argv[2]||'chromium';
const type={chromium,webkit,firefox}[engine];
if(!type)throw new Error('Choose chromium, webkit, or firefox');
const server=await createServer({server:{host:'127.0.0.1',port:0},configFile:new URL('../vite.config.js',import.meta.url).pathname});
let browser;
try{
  await server.listen();
  const url='http://127.0.0.1:'+server.httpServer.address().port+'/leaderboard/fixture.html';
  const expected=await witnessScenarios();
  browser=await type.launch({headless:true,...process.env.SWIM_BROWSER?{executablePath:process.env.SWIM_BROWSER}:{}});
  const page=await browser.newPage();
  await page.goto(url);
  const actual=await page.evaluate(async()=>{
    const {witnessScenarios}=await import('/leaderboard/determinism-fixture.mjs');
    return witnessScenarios();
  });
  assert.deepEqual(actual,expected);
  console.log(JSON.stringify({engine,scenarioCount:actual.length,exactCheckpoints:actual.reduce((n,s)=>n+s.witness.length,0),outcomes:actual.map(s=>({seed:s.seed,car:s.car,mode:s.mode,final:s.witness.at(-1)}))},null,2));
} finally {
  await browser?.close();
  await server.close();
}
