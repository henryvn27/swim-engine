// Same-origin ranked session for a future, explicitly enabled release.
// A local game never requires this service, and tokens never enter URLs.
import {ReplayRecorder,MAX_RANKED_FRAMES} from './protocol.mjs';
const PREFIX='/api/swim-ranked',PUBLIC_PREFIX='/api/swim-ranked-public';
const choices=new Set(['mode','car','weather']);
const tokenOK=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const digestOK=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
const isChoice=v=>v&&Object.keys(v).length===3&&Object.keys(v).every(k=>choices.has(k))
 &&['endless','pursuit'].includes(v.mode)&&/^[a-z0-9]+$/.test(v.car)&&['dry','rain','snow'].includes(v.weather);

export class RankedClient{
 constructor({fetcher=(...args)=>globalThis.fetch(...args),clock=Date.now,publicBoard=false}={}){
  this.prefix=publicBoard?PUBLIC_PREFIX:PREFIX;this.publicBoard=publicBoard;this.fetcher=fetcher;this.clock=clock;this.token=null;this.alias=null;this.status=null;this.run=null;this.trace=null;this.closed=false;
 }
 async request(action,value=null,auth=false){
  if(!['status','session','board','players','start','submit'].includes(action))throw new Error('Invalid ranked request');
  const headers={Accept:'application/json'};
  if(value!==null)headers['Content-Type']='application/json';
  if(auth&&!this.status?.cookieSessions){if(!tokenOK(this.token))throw new Error('Ranked sign-in required');headers.Authorization='Bearer '+this.token;}
  const res=await this.fetcher(this.prefix+'/'+action,{method:value===null?'GET':'POST',headers,redirect:'error',credentials:'same-origin',
    ...(value===null?{}:{body:JSON.stringify(value)})});
  if(!res.ok){const e=new Error('Ranked service unavailable ('+res.status+')');e.status=res.status;throw e;}
  return res.json();
 }
 async info(){
  const status=await this.request('status');
  if(!status.available||!digestOK(status.rulesVersion)||status.maxFrames!==MAX_RANKED_FRAMES||status.tickHz!==60)throw new Error('Unsupported ranked service');
  return this.status=status;
 }
 async board(choice){
  if(!isChoice(choice))throw new Error('Invalid leaderboard category');
  const query=new URLSearchParams(choice);
  const response=await this.fetcher(this.prefix+'/board'+(this.publicBoard?'':'?'+query),{redirect:'error',cache:this.publicBoard?'default':'no-cache',credentials:this.publicBoard?'omit':'same-origin',headers:{Accept:'application/json'}});
  if(!response.ok)throw new Error('Ranked board unavailable');
  const result=await response.json();
  if(result.rulesVersion!==this.status?.rulesVersion||!Array.isArray(result.records)||result.records.length>50
    ||[...choices].some(k=>result[k]!==choice[k]))throw new Error('Invalid leaderboard result');
  return result.records.filter(v=>typeof v.alias==='string'&&/^[A-Za-z0-9][A-Za-z0-9 _-]{1,18}[A-Za-z0-9]$/.test(v.alias)
    &&Number.isSafeInteger(v.score)&&v.score>=0);
 }
 async resume(){
  if(!this.status?.cookieSessions)return this.alias;
  try{const {alias}=await this.request('session');if(typeof alias!=='string'||!alias)throw new Error('Invalid ranked profile');return this.alias=alias;}
  catch(e){if(e?.status===401)return this.alias=null;throw e;}
 }
 async join(alias,code){
  if(!this.status?.writesEnabled)throw new Error('Ranked sign-ups are closed');
  const reply=await this.request('players',this.publicBoard?{alias:String(alias),publish:code===true}:{alias:String(alias),code:String(code)},false);
  if(typeof reply.alias!=='string'||!reply.alias)throw new Error('Invalid ranked profile');
  if(!this.status.cookieSessions){if(!tokenOK(reply.token))throw new Error('Invalid ranked credentials');this.token=reply.token;}
  return this.alias=reply.alias;
 }
 async start(choice){
  if(!this.status?.writesEnabled||!isChoice(choice))throw new Error('Invalid ranked mode');
  if(this.run&&!this.closed)throw new Error('Finish or cancel the active ranked run');
  const ticket=await this.request('start',choice,true);
  const expires=ticket.expiresAt;
  if(!/^[a-f0-9-]{36}$/.test(ticket.id)||ticket.rulesVersion!==this.status.rulesVersion||ticket.class!=='stock'
   ||!Number.isInteger(ticket.seed)||ticket.seed<0||ticket.seed>0xffffffff||!Number.isInteger(expires)||expires<=this.clock()
   ||ticket.maxFrames!==MAX_RANKED_FRAMES||[...choices].some(k=>ticket[k]!==choice[k]))throw new Error('Invalid ranked ticket');
  this.run=Object.freeze({...ticket});
  this.trace=new ReplayRecorder(ticket.rulesVersion);this.closed=false;
  return this.run;
 }
 step(input){return !this.closed&&this.run&&this.clock()<this.run.expiresAt&&this.trace.add(input);}
 cancel(){this.run=null;this.trace=null;this.closed=true;}
 async finish(){
  if(!this.run||this.closed||!this.trace.frames||this.clock()>=this.run.expiresAt)throw new Error('No eligible ranked replay');
  // Submission is one-use even if the network reports an ambiguous result.
  this.closed=true;const replay=this.trace.export(),ticket=this.run;
  const accepted=await this.request('submit',{runId:ticket.id,replay},true);
  if(accepted.rulesVersion!==ticket.rulesVersion||accepted.frames!==this.trace.frames
    ||!Number.isSafeInteger(accepted.score)||accepted.score<0||accepted.class!=='stock')throw new Error('Invalid ranked result');
  return accepted;
 }
}
