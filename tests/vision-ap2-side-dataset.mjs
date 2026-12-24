// Local rendered synthetic training data. No dataset or labels reach the game
// unless a separately validated pixel-only classifier is implemented.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({headless:true,executablePath:process.env.SWIM_BROWSER,args:['--use-angle=metal']});
const out=process.env.SWIM_SIDE_DATA||'/private/tmp/swim-ap2-side-synthetic.jsonl';
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto((process.env.SWIM_URL||'http://127.0.0.1:4333/fsd.html')+'?vision=1&ap=2&traffic=empty&markings=dashed&laneChange=1&inspect=1&seed=43');
 await p.locator('#vision-drive-inputs').waitFor({timeout:90000});await p.keyboard.press('Escape');await p.locator('#pause-menu').waitFor();
 const run=Number(process.env.SWIM_DATASET_RUN||1),independent=run===2;
 const stations=run===4?[8600,8930,9200,9560,9870,10200,10500,10880,11200,11500]:run===3?[5200,5530,5820,6150,6560,6910,7220,7600,7920,8300]:independent?[2050,2316,2650,2920,3250,3610,3920,4230,4600,4970]:[0,96,232,410,580,710,920,1300,1550,1770],types=['sedan','suv','van','prius','impala','truck','armada','lincoln'],colors=[0xececec,0x2b2c30,0x4d6477,0x9b4238,0x7b7f86,0xcca96e];
 const n=Number(process.env.SWIM_SIDE_SAMPLES||240);await fs.writeFile(out,'');
 for(let i=0;i<n;i++){
  let randomState=(i+1+(run===4?742211:run===3?420983:independent?195113:0))*2654435761>>>0;const rng=()=>{randomState^=randomState<<13;randomState^=randomState>>>17;randomState^=randomState<<5;return(randomState>>>0)/4294967296;};
  const pick=a=>a[Math.floor(rng()*a.length)];
  const side=i%2?1:-1,positive=Math.floor(i/2)%2===0,station=stations[Math.floor(i/48)%stations.length]+Math.floor(rng()*34),time=pick(['day','day','sunset','night']),weather=pick(['dry','dry','rain']),type=pick(types),gap=pick([-24,-19,-14,-9,-5,-1,3,7,11])+rng()*2-1;
  // Near-adjacent hazard labels are derived from synthetic fixture inputs
  // offline. Negatives include opposing side, second adjacent lane, empty
  // and distant traffic in the target lane; they never certify real safety.
  const variant=Math.floor(rng()*4),color=pick(colors);
  const actors=positive?[{type,x:side*3.7,gap,color}]:variant===0?[]:[{type,x:(variant===1?-side:variant===2?side*2:side)*3.7,gap:variant===3?pick([-65,-48,32,45]):gap,color}];
  if(rng()<.3)actors.push({type:pick(types),x:-side*3.7,gap:25+rng()*23,color:pick(colors)});
  const frames=await p.evaluate(args=>window.__swimQA.sideCameraTrainingFrame(args),{station,actors,time,weather});
  assert.equal(frames.length,4);for(const f of frames)assert.equal(f.rgb.length,96*54*3);
  const relevant=frames.filter(f=>f.id.startsWith(side===1?'right':'left'));
  const row={i,station,stationGroup:Math.floor(i/48)%stations.length,time,weather,type,side,label:positive?1:0,gap,frames:relevant};
  await fs.appendFile(out,JSON.stringify(row)+'\n');
  if(i%24===0)console.log('captured',i+1,n);
 }
 assert.deepEqual(errors,[]);console.log('complete',n,out);
}finally{await browser.close()}
