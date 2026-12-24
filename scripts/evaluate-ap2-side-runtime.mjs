// Evaluate a frozen browser model on an independently rendered dataset.
import fs from 'node:fs';import {observeSideFrame,sideModelMetadata} from '../src/vision-ap2-side-model.js';
const dataset=process.argv[2];if(!dataset)throw Error('Supply independently rendered JSONL');
let tp=0,tn=0,fp=0,fn=0;
for(const line of fs.readFileSync(dataset,'utf8').trim().split('\n')){
 const r=JSON.parse(line),pred=r.frames.some(f=>observeSideFrame({...f,rgb:Uint8Array.from(f.rgb)},r.side)?.occupied);
 if(pred&&r.label)tp++;else if(pred)fp++;else if(r.label)fn++;else tn++;
}
const recall=tp/(tp+fn),precision=tp/(tp+fp),fpr=fp/(tn+fp);
console.log(JSON.stringify({threshold:sideModelMetadata.threshold,tp,tn,fp,fn,recall,precision,fpr,qualified:recall>=.8&&precision>=.9&&fpr<=.12},null,2));
