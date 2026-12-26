// Authorization to evaluate independent measured corridor evidence, not
// authorization to accelerate or change lanes. Existing tracked hazards and
// active-crossing hazards always retain their ordinary response.
const distant=new Set(['Distant unconfirmed return · restrained speed','Distant closing echo · restrained speed','Distant broad stationary surface · restrained speed']);
export function mayEvaluateAP3Caution({base,parking=false,active=false,target,front,side}={}){
 if(parking||!base||active&&(!target?.available||target.partial||front!=='clear'||side!=='no-return'))return false;
 return base.status==='unresolved'&&base.reason==='in-lane return uncertain'||base.status==='caution'&&!base.lead&&distant.has(base.reason);
}
