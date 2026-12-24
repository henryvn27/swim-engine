// This describes which recording a detected game event should use.
// It adds no horn events and does not change cooldowns or traffic behavior.
export function hornStyle(kind,{relativeSpeed=0,gap=Infinity,assertive=false,impactSeverity=0}={}){
 if(kind==='angry')return 'long';
 if(kind==='impact')return impactSeverity>=.58?'long':'tap';
 const timeToContact=Math.max(0,gap)/Math.max(.1,relativeSpeed);
 return (relativeSpeed>=17&&timeToContact<.75)||(assertive&&relativeSpeed>=11&&timeToContact<.45)?'long':'tap';
}
