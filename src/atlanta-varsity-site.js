import {ribbon} from './atlanta-world-geometry.js';
// Original line geometry modeled using the 2024 Fulton County public aerial,
// not a copied texture. Pixel measurements are approximate reference anchors.
const local=([x,y])=>[741707+x/7-741952.0104808517,3737391.3601162923-(3739996-y/7)];
export function varsityGroundPaint(elev){
 const lines=[];
 // East side: two angled rows with a travel aisle between them.
 for(let y=565;y<=865;y+=29){lines.push([[528,y],[566,y-36]]);lines.push([[611,y-32],[650,y+5]]);}
 // North surface lot under the deck edge: a second angled row.
 for(let x=421;x<=615;x+=29)lines.push([[x,401],[x+32,436]]);
 // Drive-in canopy aisle cross markings visible in the aerial.
 for(let y=542;y<=832;y+=38)lines.push([[264,y],[297,y+1]]);
 const out=[];
 for(const line of lines){const a=local(line[0]),b=local(line[1]),n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.5)),points=[];
 for(let j=0;j<=n;j++)points.push([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
 const v=ribbon(points,.11);for(let i=0;i<v.length;i+=3)v[i+1]=(elev(v[i],v[i+2])??0)-.17;out.push(...v);}
 return out;
}
