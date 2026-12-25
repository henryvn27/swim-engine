// Stage expensive view construction outside the render frame. Yield when
// preparation has used its frame budget; the currently installed world keeps
// rendering and physics remains on the existing region until the new is ready.
export function finishViewWork(iterator){
 for(;;){const next=iterator.next();if(next.done)return next.value;}
}
export async function finishViewWorkAsync(iterator,{budgetMs=7,now=()=>performance.now(),pause=()=>new Promise(resolve=>requestAnimationFrame(resolve))}={}){
 let began=now(),last=began,worstSlice=0,worstStep=0,worstStepIndex=0,steps=0,overBudgetSteps=0,yields=0;
 for(;;){const next=iterator.next();const finished=now(),elapsed=finished-began,stepMs=finished-last;last=finished;steps++;worstSlice=Math.max(worstSlice,elapsed);
  if(stepMs>worstStep){worstStep=stepMs;worstStepIndex=steps;}if(stepMs>budgetMs)overBudgetSteps++;
  if(next.done)return {value:next.value,worstSlice,yields,worstStep,worstStepIndex,overBudgetSteps,steps};
  if(elapsed>=budgetMs){await pause();began=now();last=began;yields++;}
 }
}
