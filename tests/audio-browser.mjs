import {chromium} from 'playwright-core';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const source=await readFile(new URL('../src/audio.js',import.meta.url),'utf-8');
const browser=await chromium.launch({executablePath:process.env.HIGHWAY_BROWSER,headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try {
 const page=await browser.newPage();await page.goto('data:text/html,<title>Audio QA</title>');
 const result=await page.evaluate(async(source)=>{
  const {DriveAudio}=await import('data:text/javascript;base64,'+btoa(source));
  const a=new DriveAudio();a.start();
  await a.ctx.resume();
  const analyser=a.ctx.createAnalyser(); analyser.fftSize=4096;a.compressor.connect(analyser);
  const buf=new Float32Array(analyser.fftSize);const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  function measure(){analyser.getFloatTimeDomainData(buf);let sum=0,peak=0;for(const val of buf){sum+=val*val;peak=Math.max(peak,Math.abs(val))}return {rms:Math.sqrt(sum/buf.length),peak}}
  a.update({speed:0,rpm:1000,throttle:0,gear:1,time:0},true);await sleep(400);const idle=measure();
  a.update({speed:70,rpm:6500,throttle:1,gear:4,time:.1},true);await sleep(450);const fast=measure();
  a.impact(1);await sleep(65);const contact=measure(); const transients=a.transients.size;
  a.toggle();await sleep(180);const mute=measure();await sleep(130);const mutedState=a.ctx.state;
  a.toggle();await sleep(80);a.update({speed:45,rpm:4000,drifting:true,throttle:.3,gear:3,time:.2},true);await sleep(350);const resumed=measure();
  a.update({},false);await sleep(300);const pauseState=a.ctx.state;
  a.dispose();return {idle,fast,contact,mute,resumed,mutedState,pauseState,transients,disposed:a.ctx===null};
 },source);
 console.log(JSON.stringify(result,null,2));
 assert(result.idle.rms>.001);assert(result.fast.rms>result.idle.rms);assert(result.contact.rms>result.fast.rms);
 assert(result.contact.peak<1);assert(result.mute.rms<.002);assert.equal(result.mutedState,'suspended');
 assert(result.resumed.rms>.001);assert.equal(result.pauseState,'suspended');assert(result.transients===2);assert(result.disposed);
} finally {await browser.close()}
