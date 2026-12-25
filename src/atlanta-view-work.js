// Stage expensive view construction outside the render frame. Yield when
// preparation has used its frame budget; the currently installed world keeps
// rendering and physics remains on the existing region until the new is ready.
export function finishViewWork(iterator){
 for(;;){const next=iterator.next();if(next.done)return next.value;}
}
// Attach a coarse label to existing nested yields, preserving their exact
// count, work ordering and return. Never insert a new scheduling boundary.
export function* labelViewWork(iterator,label){
 for(;;){const next=iterator.next();if(next.done)return next.value;yield typeof next.value==='string'?next.value:label;}
}
export async function finishViewWorkAsync(iterator,{budgetMs=7,now=()=>performance.now(),pause=()=>new Promise(resolve=>requestAnimationFrame(resolve))}={}){
 let began=now(),worstSlice=0,worstStep=0,worstStepIndex=0,steps=0,overBudgetSteps=0,yields=0,worstStepLabel=null,totalStepMs=0;
 const phases=new Map();
 for(;;){const started=now(),next=iterator.next(),finished=now(),elapsed=finished-began,stepMs=finished-started;steps++;worstSlice=Math.max(worstSlice,elapsed);
  // A label describes the work completed before that yield, not the next step.
  const label=next.done?'finalize':typeof next.value==='string'?next.value:'unlabelled',phase=phases.get(label)??{steps:0,totalStepMs:0,worstStep:0,overBudgetSteps:0};
  phase.steps++;phase.totalStepMs+=stepMs;phase.worstStep=Math.max(phase.worstStep,stepMs);totalStepMs+=stepMs;
  if(stepMs>worstStep){worstStep=stepMs;worstStepIndex=steps;worstStepLabel=label;}if(stepMs>budgetMs){overBudgetSteps++;phase.overBudgetSteps++;}phases.set(label,phase);
  if(next.done)return {value:next.value,worstSlice,yields,worstStep,worstStepIndex,overBudgetSteps,steps,worstStepLabel,totalStepMs,phases:Object.fromEntries(phases)};
  if(elapsed>=budgetMs){await pause();began=now();yields++;}
 }
}
