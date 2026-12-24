const LOSS_DISPLAY_SECONDS=1.35;
export function scoreCallout(previous,seed,event,impact){
 const same=previous?.seed===seed;
 const key=event?.id??null,contact=impact?.id??null;
 const freshContact=contact!==null&&(!same||previous.contact!==contact);
 let until=same?previous.until:0;
 let action='keep';
 if(!event){action='clear';until=0;}
 else if(!same||previous.key!==key){
  if(event.kind==='crashed'){until=event.time+LOSS_DISPLAY_SECONDS;action='show';}
  else if(!freshContact&&event.time>=until)action='show';
  else if(freshContact)action='clear';
 }else if(freshContact&&event.kind!=='crashed')action='clear';
 return {seed,key,contact,until,action};
}
