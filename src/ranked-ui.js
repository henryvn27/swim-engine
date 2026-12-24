import {RankedClient} from '../leaderboard/client.mjs';

export function installRankedUI({eligible,start,onOpened,description,friendsBeta=false,publicBoard=false,launch=null,leave=null}){
 const client=new RankedClient({publicBoard});
 const button=document.createElement('button');button.type='button';button.id='home-ranked';button.textContent='Leaderboard';
 document.querySelector('#home-links').append(button);
 const modal=document.createElement('dialog');modal.className='swim-rank-dialog';modal.setAttribute('aria-labelledby','ranked-title');
 modal.innerHTML='<h2 id="ranked-title">Leaderboard</h2><p id="ranked-desc"></p><form id="ranked-form" hidden><label>Display name <input maxlength="20" autocomplete="off" required></label><label>Invite code <input type="password" autocomplete="off" required></label><button class="swim-action-primary" type="submit">Join ranked</button></form><p id="ranked-status" role="status"></p><ol role="list" id="ranked-board" aria-label="Verified best streaks" hidden></ol><div class="swim-rank-actions"><button type="button" class="swim-action-primary" id="ranked-begin" hidden>Start ranked drive</button><button type="button" class="swim-action-back" id="ranked-close">Back</button></div>';
 document.querySelector('main').append(modal);
 const at=x=>modal.querySelector(x),notice=(text)=>{at('#ranked-status').textContent=text};
 const form=at('#ranked-form'),go=at('#ranked-begin');
 if(publicBoard){
  at('#ranked-close').textContent=leave?'Back to game':'Back';
  go.textContent='Start ranked';
  const rules=document.createElement('p');rules.className='swim-rank-rules';
  rules.textContent='Best clean streak. Crashing submits your score.';
  at('#ranked-desc').after(rules);
 }
 const readDescription=()=>publicBoard?'Stock 911 · Dry Connector · 10 min max':friendsBeta?'Friends beta · Stock 911 · Dry Connector · 10 minutes max':description();
 if(publicBoard){
  const nickname=form.querySelector('input');
  nickname.closest('label').firstChild.textContent='Public nickname ';
  nickname.placeholder='Pick a game name';
  const consent=document.createElement('label');consent.className='swim-rank-consent';
  consent.innerHTML='<input type="checkbox" required> Show this nickname and my best ranked score to everyone. Don’t use your real name.';
  form.querySelector('input[type=password]').closest('label').replaceWith(consent);
 }
 function show(){if(!modal.open)modal.showModal();}
 async function showBoard(settings){
  const list=at('#ranked-board');
  list.hidden=true;list.replaceChildren();
  try{
   const names=await client.board({mode:settings.mode,car:settings.car,weather:settings.weather});
   for(const {alias,score} of names.slice(0,10)){const li=document.createElement('li'),name=document.createElement('strong'),points=document.createElement('span');name.textContent=alias;points.textContent=score.toLocaleString()+' points';li.append(name,points);list.append(li);}
   if(publicBoard&&names.length===0){const empty=document.createElement('li');empty.textContent='No ranked scores yet';empty.className='swim-rank-empty';list.append(empty);}
   list.hidden=!publicBoard&&names.length===0;
  }catch(e){if(publicBoard){const unavailable=document.createElement('li');unavailable.textContent='Scores are temporarily unavailable';unavailable.className='swim-rank-empty';list.append(unavailable);list.hidden=false;}if(import.meta.env.DEV)console.debug('Ranked board:',e.message);/* Verified local and just-submitted results still usable. */}
 }

 let submitting=false;
 modal.addEventListener('cancel',event=>{if(submitting)event.preventDefault();});
 window.addEventListener('pageshow',event=>{if(event.persisted)go.disabled=false;});
 modal.addEventListener('close',()=>{if(leave){leave();return;}if(button.getClientRects().length)button.focus();});
 at('#ranked-close').onclick=()=>modal.close();
 button.onclick=async()=>{
  if(onOpened?.()===false)return;
  at('#ranked-desc').textContent=readDescription();notice('Checking access…');form.hidden=true;go.hidden=true;at('#ranked-board').hidden=true;show();
  const settings=eligible();if(!settings&&!publicBoard){notice(friendsBeta?'Choose Endless, Connector, and Dry in Drive Setup, then equip the stock 911 in Garage.':'Use a stock car on the Connector in Endless or Pursuit.');return;}
  try{
   const status=await client.info();
   if(publicBoard)void showBoard(status.preset);
   if(!status.writesEnabled){notice('Ranked drives are not open. Your local records still work.');return;}
   const alias=await client.resume();if(!publicBoard&&(alias||!friendsBeta))void showBoard(settings);form.hidden=!!alias;go.hidden=!alias;notice(alias?'Playing as '+alias:'');
  }catch{notice('Ranked scores are unavailable. Your local records still work.');}
 };
 form.onsubmit=async event=>{
  event.preventDefault();const submit=form.querySelector('button'),[alias,invite]=form.querySelectorAll('input');submit.disabled=true;
  try{await client.join(alias.value,publicBoard?invite.checked:invite.value);form.reset();form.hidden=true;go.hidden=false;notice('Ready for a ranked drive.');const selection=publicBoard?client.status?.preset:eligible();if(selection)void showBoard(selection);}
  catch(e){notice(publicBoard?(e?.status===409?'That nickname is taken. Try another.':e?.status===429?'Ranked is at capacity right now. Try again later.':'Couldn’t join ranked. Use a 3–20 character nickname.'):'Couldn’t join ranked. Check the invite code and name.');}
  finally{submit.disabled=false;}
 };
 async function beginRanked(selection){
  if(!selection)return;
  go.disabled=true;
  try{
   const ticket=await client.start(selection);
   if(!leave)modal.close();
   start(ticket);
  }catch{
   client.cancel();notice('Couldn’t start ranked. Try again in a bit.');show();
  }finally{go.disabled=false;}
 }
 go.onclick=()=>{
  if(launch){go.disabled=true;modal.close();launch();return;}
  void beginRanked(publicBoard?client.status?.preset:eligible());
 };
 async function autoStart(){
  at('#ranked-desc').textContent=readDescription();
  try{
   const status=await client.info();
   if(!status.writesEnabled||!status.preset||!await client.resume()){
    notice('Open Leaderboard in the main menu and join ranked first.');show();return;
   }
   await beginRanked(status.preset);
  }catch{notice('Ranked is temporarily unavailable.');show();}
 }
 const finish=document.createElement('button');finish.type='button';finish.className='swim-rank-finish';finish.textContent=publicBoard?'Submit score':'Submit ranked run';finish.hidden=true;
 document.querySelector('main').append(finish);
 async function complete(){
  if(finish.hidden)return;
  finish.hidden=true;
  if(onOpened?.()===false){client.cancel();return;}
  at('#ranked-desc').textContent='Ranked result';form.hidden=true;go.hidden=true;submitting=true;at('#ranked-close').disabled=true;notice('Verifying your best clean streak…');show();
  try{const score=await client.finish();notice(publicBoard?(score.score>0?'Score saved: '+score.score.toLocaleString()+' points.':'No score posted. Drive a clean streak to earn points.'):'Verified streak: '+score.score.toLocaleString()+' points.');void showBoard(client.run);}
  catch{notice('No verified score was posted for this run.');}
  finally{submitting=false;at('#ranked-close').disabled=false;}
 }
 finish.onclick=complete;
 return {
  started(){finish.hidden=false;},
  step(input){if(finish.hidden)return;if(!client.step(input))void complete();},
  complete,autoStart,
  cancel(){client.cancel();finish.hidden=true;},
  active(){return !finish.hidden;},
 };
}
