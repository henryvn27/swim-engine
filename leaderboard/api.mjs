// Pure Request/Response handler; intentionally no deployment or environment
// secret bundled here. Hosted writes must stay disabled through preview QA.
import {timingSafeEqual} from 'node:crypto';
import {RULES_VERSION} from './replay.mjs';
import {currentDailyRound} from './daily-replay.mjs';
import {MAX_RANKED_FRAMES,TICK_HZ} from './protocol.mjs';

export const MAX_REPLAY_BYTES=2*1024*1024;
const TWO_KILOBYTES=2048;
const COOKIE='__Secure-swim-ranked';
class RequestError extends Error {
  constructor(status,message){super(message);this.status=status;}
}
const headers=(cache='no-store')=>({'content-type':'application/json; charset=utf-8','cache-control':cache,'x-content-type-options':'nosniff','referrer-policy':'no-referrer'});
const response=(status,value,cache,extra)=>new Response(JSON.stringify(value),{status,headers:{...headers(cache),...extra}});
const exact=(data,keys)=>data&&typeof data==='object'&&!Array.isArray(data)&&Object.keys(data).length===keys.length&&keys.every(k=>Object.hasOwn(data,k));
function matchSecret(provided,expected){
  if(typeof provided!=='string'||typeof expected!=='string'||expected.length<8||provided.length!==expected.length)return false;
  const a=Buffer.from(provided),b=Buffer.from(expected);
  return a.length===b.length&&timingSafeEqual(a,b);
}
async function readBody(req,max){
  if(req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')throw new RequestError(415,'JSON request required');
  const bytes=req.headers.get('content-length');
  if(bytes!==null&&(!/^\d+$/.test(bytes)||Number(bytes)>max))throw new RequestError(413,'Replay upload too large');
  if(!req.body)throw new RequestError(400,'Missing request body');
  const reader=req.body.getReader();
  const chunks=[];
  let length=0;
  try{
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      length+=value.byteLength;
      if(length>max){await reader.cancel();throw new RequestError(413,'Replay upload too large');}
      chunks.push(Buffer.from(value));
    }
  }finally{reader.releaseLock();}
  try{return JSON.parse(Buffer.concat(chunks,length).toString('utf8'));}
  catch{throw new RequestError(400,'Invalid JSON');}
}
function token(req,cookieSessions,cookieName=COOKIE){
  if(cookieSessions){
    const names=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));
    const value=names.length===1?names[0].slice(cookieName.length+1):'';
    if(/^[a-f0-9]{64}$/.test(value))return value;
  }else{
    const m=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/);
    if(m)return m[1];
  }
  throw new RequestError(401,'Player session required');
}
const safeStatus=err=>{
  if(err instanceof RequestError)return [err.status,err.message];
  const message=err?.message||'';
  if(/Run not available|expired or unavailable/i.test(message))return [409,'Run not available'];
  if(/Player not available/i.test(message))return [401,'Player session not available'];
  if(message==='Daily submission limit reached')return [429,'Three Daily submissions already used'];
  if(message==='Daily score did not improve')return [409,'This run does not beat your public Daily best'];
  if(message==='Daily save verification in progress')return [409,'A Daily save is already being verified; try again'];
  if(message==='Daily replay already submitted')return [409,'This run was already submitted'];
  if(/budget reached|limit reached/i.test(message))return [429,'Ranked capacity reached; try later'];
  if(/too early/i.test(message))return [409,'Replay submitted too early'];
  if(/Display name unavailable/i.test(message))return [409,'Display name unavailable'];
  if(/Choose a .*character display name|Unknown ranked mode|Unknown leaderboard|Invalid replay|Unsupported rules|Unsupported ranked|Control inputs out of range|Invalid control|Ranked window exceeded|continued after terminal|Invalid physics outcome/i.test(message))
    return [400,'Invalid ranked request or replay'];
  // Never expose provider responses, DB internals, file paths, or credentials.
  return [503,'Ranked leaderboard temporarily unavailable'];
};

export function createRankedHandler({service,origin,allowWrites=false,registrationCode,cookieSessions=false,privateBoard=false,preset=null,statusProbe=true,prefix='/api/swim-ranked',publicEnrollment=false,cookieName=COOKIE,dailyRanked=false,clock=Date.now}){
  if(!service?.top||typeof origin!=='string'||!origin.startsWith('https://'))
    throw new Error('Leaderboard API configuration required');
  if(privateBoard&&!service?.topFor&&!service?.aliasFor)throw new Error('Private board verification required');
  const validPreset=(choice)=>!preset||['mode','car','weather'].every(key=>choice[key]===preset[key]);
  if(publicEnrollment&&(privateBoard||!cookieSessions||prefix==='/api/swim-ranked'||cookieName===COOKIE))throw new Error('Public board requires isolated enrollment');
  const dailyEnabled=publicEnrollment&&dailyRanked&&service?.startDaily&&service?.submitDaily&&service?.topDaily;
  const enabled=allowWrites===true&&(publicEnrollment||(typeof registrationCode==='string'&&registrationCode.length>=8));
  const send=(status,value,cache,extra)=>response(status,value,cache??(publicEnrollment?'private, no-store':undefined),extra);
  return async function ranked(req){
    try{
      const url=new URL(req.url);
      if(url.origin!==origin)throw new RequestError(403,'Invalid leaderboard origin');
      const route=url.pathname.startsWith(prefix+'/')?url.pathname.slice(prefix.length):'';
      if(publicEnrollment&&url.search)throw new RequestError(400,'Unexpected leaderboard parameters');
      if(req.method==='GET'&&route==='/daily'&&dailyEnabled){
        const now=clock(),round=currentDailyRound(now),records=await service.topDaily(round);
        const ttl=Math.min(60,Math.floor((round.endsAt-clock())/1000));
        return send(200,{round,records,offlineSubmissions:!!service.submitOfflineDaily,bestOnly:!!(service.submitOfflineDaily&&service.dailyStatus),writesEnabled:enabled&&round.endsAt>now},
          ttl>0?'public, max-age=0, s-maxage='+ttl:'private, no-store',
          ttl>0?{'Vercel-CDN-Cache-Control':'public, s-maxage='+ttl}:undefined);
      }
      if(dailyEnabled&&route==='/daily-status'&&service.dailyStatus){
        if(req.method!=='GET')throw new RequestError(405,'GET required');
        return send(200,await service.dailyStatus(token(req,true,cookieName)));
      }
      if(dailyEnabled&&route==='/daily-allowance'&&service.dailyAllowance){
        if(req.method!=='GET')throw new RequestError(405,'GET required');
        return send(200,await service.dailyAllowance(token(req,true,cookieName)));
      }
      if(dailyEnabled&&['/daily-start','/daily-submit','/daily-save'].includes(route)){
        if(req.method!=='POST')throw new RequestError(405,'POST required');
        if(req.headers.get('origin')!==origin)throw new RequestError(403,'Invalid leaderboard origin');
        if(!enabled)throw new RequestError(503,'Ranked submissions are closed');
        const owner=token(req,true,cookieName),body=await readBody(req,route==='/daily-start'?TWO_KILOBYTES:768*1024);
        if(route==='/daily-start'){
          if(!exact(body,['key'])||typeof body.key!=='string')throw new RequestError(400,'Invalid Daily settings');
          return send(201,await service.startDaily(owner,body.key));
        }
        if(route==='/daily-save'){
          if(!service.submitOfflineDaily||!exact(body,['key','replay','expectedScore'])||typeof body.key!=='string'||!Number.isSafeInteger(body.expectedScore)||body.expectedScore<1)throw new RequestError(400,'Invalid Daily replay');
          return send(200,await service.submitOfflineDaily(owner,body.key,body.replay,body.expectedScore));
        }
        if(!exact(body,['runId','replay']))throw new RequestError(400,'Invalid Daily replay');
        return send(200,await service.submitDaily(owner,body.runId,body.replay));
      }
      if(req.method==='GET'&&route==='/board'){
        const mode=url.searchParams.get('mode')||'endless',car=url.searchParams.get('car')||'porsche',weather=url.searchParams.get('weather')||'dry';
        const choice={mode,car,weather};
        const owner=privateBoard?token(req,cookieSessions,cookieName):null;
        if(!validPreset(choice))throw new RequestError(400,'Unsupported beta track and car');
        let records;
        if(owner&&service.topFor)records=await service.topFor(owner,choice);
        else {if(owner)await service.aliasFor(owner);records=await service.top(choice);}
        return send(200,{category:'server-replayed-stock',humanPlayVerified:false,rulesVersion:RULES_VERSION,maxRankedSeconds:MAX_RANKED_FRAMES/TICK_HZ,mode,car,weather,records},privateBoard?'no-store':publicEnrollment?'public, max-age=0, s-maxage=60, stale-while-revalidate=60':'public, s-maxage=30, stale-while-revalidate=60',publicEnrollment?{'Vercel-CDN-Cache-Control':'public, s-maxage=60, stale-while-revalidate=60'}:undefined);
      }
      if(req.method==='GET'&&route==='/status'){
        // Read an actual isolated ledger to distinguish available from absent.
        if(statusProbe)await service.top({mode:'endless',car:'porsche',weather:'dry'});
        return send(200,{available:true,writesEnabled:enabled,rulesVersion:RULES_VERSION,maxFrames:MAX_RANKED_FRAMES,tickHz:TICK_HZ,...cookieSessions?{cookieSessions:true}:{},...preset?{preset}:{}});
      }
      if(cookieSessions&&req.method==='GET'&&route==='/session'){
        const alias=await service.aliasFor(token(req,true,cookieName));
        return send(200,{alias});
      }
      if(!['/players','/start','/submit'].includes(route))throw new RequestError(404,'Leaderboard route not found');
      if(req.method!=='POST')throw new RequestError(405,'POST required');
      if(req.headers.get('origin')!==origin)throw new RequestError(403,'Invalid leaderboard origin');
      if(!enabled)throw new RequestError(503,'Ranked submissions are closed');
      const body=await readBody(req,route==='/submit'?MAX_REPLAY_BYTES:TWO_KILOBYTES);
      if(route==='/players'){
        if(publicEnrollment){
          if(!exact(body,['alias','publish'])||body.publish!==true)throw new RequestError(400,'Opt in to publishing the nickname and score');
        }else{
          if(!exact(body,['alias','code']))throw new RequestError(400,'Invalid player registration');
          if(!matchSecret(body.code,registrationCode))throw new RequestError(403,'Ranked registration is invite-only');
        }
        const guest=await service.createPlayer(body.alias);
        if(!cookieSessions)return send(201,guest);
        return send(201,{alias:guest.alias},undefined,{'set-cookie':cookieName+'='+guest.token+'; Path='+prefix+'; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict'});

      }
      const owner=token(req,cookieSessions,cookieName);
      if(route==='/start'){
        if(!exact(body,['mode','car','weather']))throw new RequestError(400,'Invalid run settings');
        if(!validPreset(body))throw new RequestError(400,'Unsupported beta track and car');
        return send(201,await service.start(owner,body));
      }
      if(!exact(body,['runId','replay']))throw new RequestError(400,'Invalid replay submission');
      return send(200,await service.submit(owner,body.runId,body.replay));
    }catch(error){
      const [status,message]=safeStatus(error);
      return send(status,{error:message});
    }
  };
}
