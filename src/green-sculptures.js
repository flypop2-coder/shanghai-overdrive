import {DoubleSide,MeshPhongMaterial} from 'three';
import {linear,Batch} from './city-geometry.js';
import {circle,edges,frame,mix,pt} from './pujiang-detail.js';

// Section rows give centre, height and two radii. Lofted rings keep the
// sculptures in the same static batches as the rest of the park.
function loft(k,f,rows,col,vertical=false,n=12){
  let last;
  for(const [s,d,h,r,w] of rows){
    const loop=circle([0,0],1,n).map(([x,y])=>vertical?
      pt(f(s+x*r,d+y*w),h):pt(f(s,d+x*r),h+y*w));
    if(last)for(let j=0;j<n;j++){
      const a=(j+1)%n;
      k.solid.quad(last[j],last[a],loop[a],loop[j],linear(col));
    }
    last=loop;
  }
}

function herd(k,buildings){
  const f=frame([613.82,-1628.71],[622,-1615.8]);
  const slab=[f(-6.6,-2.5),f(6.6,-2.5),f(6.6,2.5),f(-6.6,2.5)];
  k.block(slab,.1,.29,0x655f57,k.stone);
  buildings.push({ring:slab,base:0,height:.55});
  for(const [s,d,scale,rise] of [[3.77,.25,1,.46],[-.51,-1.06,.97,.08],[-3.31,1.05,.86,-.14]]){
    const g=(x,z)=>f(s+x*scale,d+z*scale),h=y=>.39+y*scale;
    const bronze=0x503529,light=0x75513b;
    const part=(rows,c=bronze)=>loft(k,g,rows.map(([x,z,y,r,w])=>[x,z,h(y),r*scale,w*scale]),c);
    part([[-1.74,0,1.51,.05,.15],[-1.55,0,1.54,.5,.54],[-1.1,0,1.49,.64,.66],
      [-.65,0,1.44,.58,.63],[.05,0,1.46,.68,.81],[.74,0,1.59,.65,.87],
      [1.09,0,1.79,.61,.86],[1.32,0,1.94+rise*.6,.47,.59],[1.63,0,2+rise,.3,.41]]);
    part([[1.3,0,1.93+rise,.28,.31],[1.61,0,2.1+rise,.41,.48],[1.94,0,2.07+rise,.35,.42],
      [2.19,0,1.96+rise,.26,.26],[2.37,0,1.93+rise,.29,.224],[2.48,0,1.93+rise,.09,.127]],0x58392b);
    const rod=(a,b,r,c=bronze)=>k.tube(g(a[0],a[1]),g(b[0],b[1]),h(a[2]),h(b[2]),r*scale,c,k.solid,9);
    for(const side of [-1,1]){
      const p=(x,z,y)=>[x,z*side,y];
      rod(p(1.66,.23,2.34+rise),p(1.82,.69,2.54+rise),.105,light);
      rod(p(1.82,.69,2.54+rise),p(2.02,.83,2.86+rise),.061,light);
      rod(p(2.02,.83,2.86+rise),p(2.11,.83,3.04+rise),.026,light);
      rod(p(1.59,.28,2.19+rise),p(1.38,.66,2.31+rise),.095);
      rod(p(1.92,.354,2.21+rise),p(1.98,.354,2.21+rise),.053,0xc4975c);
      for(const front of [false,true]){
        const phase=side*(front?1:-1)*(s<0?-1:1);
        const x=front?.84:-1.2,b=x+(front?.28:-.33)+phase*.37,c=b+(front?.23:-.14)+phase*.19;
        const joints=[p(x,.39,1.66),p(x+(front?.065:.16),.45,.99),p(b,.41,.56),p(c,.46,.133),p(c+.11,.46,.05)];
        for(let j=1;j<joints.length;j++)rod(joints[j-1],joints[j],[0,.265,.158,.102,.144][j],j===4?0x322921:bronze);
      }
    }
    const tail=[[-1.38,0,1.94],[-1.91,.1,2.19],[-2.3,.3,2.13],[-2.43,.32,1.83],[-2.31,.41,1.56]];
    tail.slice(1).forEach((p,i)=>rod(tail[i],p,i===3?.094:.047));
  }
}

function wings(k,plants,buildings){
  const f=frame([564.7,-1539.2],[581,-1548.8]);
  const side=[[0,-2.9],[3.9,-5.9],[6.6,-6.8],[9.8,-7.4],[9.1,-4.7],[9.4,-2.2],[8.9,.4],[7.1,2.4],[4.5,4.1],[2,6.5]];
  const heart=[[0,10],...side.slice(1).reverse().map(([x,z])=>[-x,z]),...side].map(p=>f(...p));
  const border=t=>heart.map(p=>mix(f(0,0),p,t));
  k.floor(border(1.36),.086,0xe2dbcb);
  k.block(heart,.09,.39,0x343938,k.stone);
  k.floor(border(.93),.49,0x224954,k.solid);
  buildings.push({ring:heart,base:0,height:.64});
  for(const t of [1,.92])edges(border(t),(a,b)=>k.beam(a,b,.49,.14,.075,t===1?0xb7ada4:0x94bec0));
  for(const sign of [-1,1]){
    const foot=f(4.5*sign,-.51);
    const figure=(s,d)=>f(sign*(4.5+s),d-.51);
    const white=0xe3ede6;
    loft(k,figure,[[0,0,.43,2.32,1.52],[0,0,.96,1.69,1.13],[-.2,0,1.4,1,.74],
      [-.45,.21,2,.63,.55],[-.68,.49,3.1,.37,.37],[-.86,.61,4.56,.33,.38],
      [-.64,.46,5.78,.47,.49],[-.24,.1,6.52,.72,.61],[-.1,.04,7.15,.43,.4],
      [0,0,7.88,.6,.47],[0,0,8.34,.83,.53],[-.16,.12,8.54,.26,.28],
      [-.42,.29,8.93,.411,.41],[-.4,.26,9.35,.29,.31],[-.36,.27,9.49,.05,.04]],white,true);
    k.tube(foot,foot,.49,.64,1.36,0xabe8fa,k.lights);
    for(const a of [-1,1]){
      const wing=(u,d)=>figure(a*u,-d);
      const offset=a===sign?.28:-.24;
      const wingPt=(t,d)=>pt(wing(.35+5.11*t,.08+1.2*Math.sin(t*2)+d),
        8.24+(3.25+offset)*t-.35*Math.sin(t*4.15)-d*.49);
      for(let j=0;j<13;j++){
        const u=j/13,v=(j+1)/13,L=.6+.81*Math.sin(Math.PI*u);
        const p=wingPt(u,0),q=wingPt(v,0),r=wingPt(u+.26,L),s=wingPt(u+.14,L*.86);
        k.solid.quad(p,q,r,s,linear(j%2?white:0xc7deda));
        k.solid.tri(p,r,wingPt(u+.04,L*.85),linear(0xacc8cc));
        k.tube([p[0],p[2]],[q[0],q[2]],p[1],q[1],.193-u*.16,white);
      }
    }
    // Petal borders and the crossing paths curve out from the two cusps.
    const bed=[[12,-6],[15,-3],[16,1],[14,5],[9,8],[5,10],[2,12],[5,7],[9,4],[12,1]].map(([a,b])=>f(a*sign,b));
    k.floor(bed,.08,0x814832,k.foliage);
    for(let i=0;i<106;i++){
      const p=mix(bed[i%7],bed[9-i%4],plants.rand());
      plants.leaf(p,.23,.67,.26,0x657932);
      for(let j=0;j<3;j++)plants.bloom([p[0]+plants.rand()-.5,p[1]+plants.rand()-.5],.45,.24,[0xe67933,0xd64835,0xffc161][i%3]);
    }
  }
  for(const line of [[f(-7,-8),[548,-1550],[549.7,-1552.7]],[f(4,-7),[574,-1559],[585,-1565]],
    [f(1,10),[576,-1529],[583,-1518],[587,-1506],[592.2,-1492.8]],[f(-4,6),[555,-1529],[550.7,-1523.2]]])
    k.ribbon(line,2.46,.128,0xe2dbcb);
}
export function gardenSculptures(k,plants,buildings){
  const bronze=new Batch(),ivory=new Batch();
  // Keep the metal patina and the pale surfaces independent of the concrete.
  function sculpture(solid){
    return {...k,solid,tube:(a,b,y,h,r,c,batch,n)=>k.tube(a,b,y,h,r,c,batch===k.solid||!batch?solid:batch,n)};
  }
  herd(sculpture(bronze),buildings);
  wings(sculpture(ivory),plants,buildings);
  return model=>{
    const materials=[];
    function draw(batch,name,shine,gloss){
      const mat=new MeshPhongMaterial({side:DoubleSide,vertexColors:true,specular:shine,shininess:gloss});
      materials.push(mat);
      const piece=batch.mesh(mat);
      piece.name=name;piece.castShadow=piece.receiveShadow=true;
      model.group.add(piece);
    }
    draw(bronze,'犇腾 · 三头青铜牛',0xd5985c,19);
    draw(ivory,'回翔绿洲 · 双翼与心形池',0x94c9df,33);
    const release=model.release;
    model.release=()=>{for(const mat of materials)mat.dispose();release();};
    return v=>{
      materials[0].emissive.setHex(v?0x64402a:0x1e140f);
      materials[1].emissive.setHex(v?0x638398:0);
    };
  };
}
