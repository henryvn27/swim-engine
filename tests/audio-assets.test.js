import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),report=JSON.parse(readFileSync(new URL('docs/audio-candidates/turbo-loop-revision/results.json',root),'utf8'));
const hash=(b)=>createHash('sha256').update(b).digest('hex');
function pcm16(b){assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');let p=12;while(p+8<b.length){const id=b.toString('ascii',p,p+4),n=b.readUInt32LE(p+4);if(id==='data')return Array.from({length:n/2},(_,i)=>b.readInt16LE(p+8+i*2)/32768);p+=8+n+(n&1)}throw Error('missing data chunk')}
function rms(x){return Math.sqrt(x.reduce((s,v)=>s+v*v,0)/x.length)}
test('re-cut Turbo loops are byte-verified real-file derivatives with quieter seams and unchanged RMS',()=>{
 for(const r of report){
  const old=readFileSync(new URL('src/assets/audio/candidates/turbo-original-0160/'+r.file,root)),next=readFileSync(new URL('src/assets/audio/turbos/'+r.file,root));
  assert.equal(hash(old),r.shaOriginal);assert.equal(hash(next),r.shaRevised);
  const a=pcm16(old),b=pcm16(next);
  assert(Math.abs(b[0]-b.at(-1))<=1/32768, r.file);
  assert(Math.abs(20*Math.log10(rms(b)/rms(a)))<.02,r.file);
  assert(r.after.maxInterorderEnergyDb<r.before.maxInterorderEnergyDb,r.file);
  assert(r.after.rmsVariationDb<r.before.rmsVariationDb,r.file);
 }
});
