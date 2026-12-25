import test from 'node:test';import assert from 'node:assert/strict';
import {mappedReviewedStopBars} from '../src/atlanta-reviewed-stop-bars.js';
const nodes=['other','9561221611','9561221610','last'],points=[[22.31,-2753.15],[68.26,-2751.12],[104.33,-2749.52],[138.52,-2748.01]];
const road={id:'9246349',osmWay:'9246349',nodes,points,tags:{highway:'residential'}};
const controls=[{id:nodes[1],point:points[1],connected:true,tags:{highway:'stop',direction:'forward'}},{id:nodes[2],point:points[2],connected:true,tags:{highway:'stop',direction:'backward'}}];
const p=(x,z)=>[x,2+(x-70)*.02+(z+2750)*.01,z];
const rect=(x0,x1,z0,z1)=>[...p(x0,z0),...p(x1,z0),...p(x0,z1),...p(x1,z0),...p(x1,z1),...p(x0,z1)];
const west={junction:true,junctionId:'8082786908',centre:[68.26,-2751.12],layer:0,mouths:[{roadId:'9246349'}],vertices:rect(66,78,-2754,-2748),paint:[]};
const strip={roadId:'9246349',centre:[62,-2751.2],layer:0,vertices:rect(58,66,-2754,-2748)};
const east={junction:true,junctionId:'12408544652',centre:[104.33,-2749.52],layer:0,mouths:[{roadId:'9246349'}],vertices:rect(100,112,-2753,-2746),paint:[]};
const make=(r=[road],p=[west,strip,east],c=controls,m=[])=>mappedReviewedStopBars(r,p,c,m);
test('only two reviewed partial bars, correct directional half and exact underlying plane across strip/fan joint',()=>{
 const marks=make();assert.equal(marks.length,2);
 for(const m of marks){assert.equal(m.spanSource,'fulton-2023-2024-reviewed-partial');assert(m.modelWidth<m.referenceWidth);
  for(let i=0;i<m.vertices.length;i+=3){const [x,y,z]=m.vertices.slice(i,i+3);assert(Math.abs(y-p(x,z)[1]-.026)<1e-7);
   if(m.direction==='forward'){assert(z>-2750.5&&z<-2748.4);assert(Math.abs(x-66.06)<=.240001)}else{assert(z<-2749.8&&z>-2751.94);assert(Math.abs(x-104.93)<=.240001)}
  }
 }
});
test('reject moved control, reversed or absent direction, mismatched way, one-way, elevated or disconnected',()=>{
 for(const mutate of [c=>({...c,point:[c.point[0]+1,c.point[1]]}),c=>({...c,tags:{...c.tags,direction:'forward'}}),c=>({...c,tags:{highway:'stop'}}),c=>({...c,connected:false})])assert.equal(make([road],[west,strip,east],[mutate(controls[1])]).length,0);
 for(const tags of [{oneway:'yes'},{layer:'1'},{bridge:'yes'},{lanes:'4'}])assert.equal(make([{...road,tags:{...road.tags,...tags}}]).length,0);
 assert.equal(make([{...road,osmWay:'other'}]).length,0);
});
test('reject incomplete same-level coverage, overlapping road, or crossing paint, duplicate stop source',()=>{
 assert.equal(make([road],[west,east]).length,1);
 const overlap={roadId:'other',centre:strip.centre,layer:0,vertices:rect(65.8,66.2,-2751,-2748)};
 assert.equal(make([road],[west,strip,east,overlap]).length,1);
 const prior={node:'other',kind:'mapped-crosswalk',vertices:rect(65.8,66.2,-2751,-2748)};
 assert.equal(make([road],[west,strip,east],controls,[prior]).length,1);
 const old={node:controls[1].id,kind:'mapped-stop-line',vertices:rect(102,102.2,-2750,-2748)};
 assert.equal(make([road],[west,strip,east],controls,[old]).length,1);
});
