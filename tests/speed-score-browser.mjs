import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--use-angle=metal']});
try {
 const page=await browser.newPage({viewport:{width:1180,height:760}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.env.SWIM_URL||'http://127.0.0.1:4412/')+'?seed=43&inspect=1');
 await page.locator('body.ready').waitFor({timeout:60000});
 assert(!(await page.locator('#speed-bonus').isVisible()));
 await page.keyboard.down('w');
 await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>=95&&document.querySelector('#speed-bonus').hidden===false,{},{timeout:40000});
 const a=await page.evaluate(()=>({mph:Number(document.querySelector('#speed').textContent),score:Number(document.querySelector('#score').textContent.replaceAll(',','')),bonus:document.querySelector('#speed-bonus').textContent}));
 assert(a.score>0);
 assert.match(a.bonus,/^1\.[2-9]× speed$/);
 await page.keyboard.up('w');
 await page.keyboard.press('r');
 await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)===0&&document.querySelector('#speed-bonus').hidden);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log(JSON.stringify({mph:a.mph,score:a.score,bonus:a.bonus,resetHidesBonus:true}));
} finally{await browser.close();}
