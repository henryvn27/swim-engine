// Stage expensive view construction outside the render frame. Yield when
// preparation has used its frame budget; the currently installed world keeps
// rendering and physics remains on the existing region until the new is ready.
export function finishViewWork(iterator){
 for(;;){const next=iterator.next();if(next.done)return next.value;}
}
export async function finishViewWorkAsync(iterator,{budgetMs=7,now=()=>performance.now(),pause=()=>new Promise(resolve=>requestAnimationFrame(resolve))}={}){
 let began=now(),worstSlice=0,yields=0;
 for(;;){const next=iterator.next();const elapsed=now()-began;worstSlice=Math.max(worstSlice,elapsed);
  if(next.done)return {value:next.value,worstSlice,yields};
  if(elapsed>=budgetMs){await pause();began=now();yields++;}
 }
}
