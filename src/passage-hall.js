import {Batch} from './city-geometry.js';
import {DoubleSide,MeshBasicMaterial} from 'three';
import {edges,frame} from './pujiang-detail.js';
import {concourse as low,mezzanine as mid,rectangle,hallCenter,ifcGate,jinGate} from './financial-passage.js';
import {downLight,panel,guard,column,flight,entrance,marker,pearl,metal,slate,warm,ivory,ink} from './passage-kit.js';

const top=-1.04,X=hallCenter[0],Z=hallCenter[1];
const oval=(a,r=18.42,s=13.33)=>[X+Math.cos(a)*r,Z+Math.sin(a)*s];
const loop=(r,s)=>Array.from({length:56},(_,i)=>oval(i*Math.PI/28,r,s));
function lightWell(k){
  const panes=new Batch();
  for(const [r,s,h,w,c] of [[18.42,13.33,mid-.24,.66,pearl],[18.37,13.28,mid-.36,.065,warm],
    [16.2,11.69,top-.81,.54,pearl],[15.92,11.41,top-.62,.085,warm],
    [13.47,9.52,top-.45,.363,ivory],[13.25,9.31,top-.281,.092,warm]]){
    edges(loop(r,s),(a,b)=>{
      if(c===warm)k.face(k.lights,a,b,h,w,c);
      else k.beam(a,b,h,.45,w,c);
    });
  }
  for(let i=0;i<56;i++){
    const a=i*Math.PI/28,b=a+Math.PI/28;
    k.face(panes,oval(a),oval(b),mid+.142,.935,0x87bfc2);
    k.beam(oval(a),oval(b),mid,.143,.174,metal);
    k.beam(oval(a),oval(b),mid+1.06,.087,.068,slate);
    k.box(oval(a),mid+.09,.054,.054,1.01,metal);
    k.face(k.walls,oval(a),oval(b),mid,1.14,metal);
    if(i%2===0){
      const p=oval(a,14.95,10.63);
      downLight(k,p,top-.51,.178);
      k.beam(hallCenter,oval(a,13,9.35),top-.146,.036,.093,metal);
    }
    if(i%4===0){
      const p=oval(a,9.83,6.76);
      downLight(k,p,top-.176);
    }
  }
  for(const i of [4,10,16,22,31,37,45,51]){
    const p=oval(i*Math.PI/28,19.43,14.52);
    column(k,p,low,mid-.4,.611);column(k,p,mid,top,.49);
  }
  const glass=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,transparent:true,
    opacity:.265,depthWrite:false,forceSinglePass:true});
  const screen=panes.mesh(glass);
  screen.name='交通大厅 · 中庭玻璃栏板';
  k.group.add(screen);
  return ()=>glass.dispose();
}
function highWall(k,a,b,y,Y){
  const f=frame(a,b),L=f.lengthM;
  panel(k,a,b,y,Y-y,0xbebbb3);
  k.beam(a,b,y,.17,.24,slate);
  k.beam(a,b,Y-.41,.21,.336,pearl);
  for(let i=0;i<L;i+=2.5)k.box(f(i),y,.048,.06,Y-y,metal);
  for(let i=1.32;i<L-1;i+=7.5){
    const p=f(i,.086);
    k.tube(p,p,Y-.417,Y-.345,.116,warm,k.lights);
  }
}
function stepsToJin(k){
  for(const [x,w] of [[405.19,4.64],[408.61,1.79],[410.61,1.79]]){
    const escalator=w<2;
    if(escalator)flight(k,[x,-1224.02],[x,-1244],low,mid,w,52,true);
    else for(let i=0;i<3;i++){
      const z=-1224.02-7.3*i,y=low+1.8*i;
      flight(k,[x,z],[x,z-5.38],y,y+1.8,w,11);
      if(i===2)continue;
      const pad=rectangle(x-w/2,z-7.32,x+w/2,z-5.35);
      k.floor(pad,y+1.8,ivory);k.floor(pad,y+1.43,slate,k.solid);
      for(let v of [x-w/2,x+w/2])guard(k,[v,z-5.38],[v,z-7.3],y+1.8);
    }
  }
  for(let x of [402.8,411.61]){
    guard(k,[x,-1244],[x,-1224],mid);
    panel(k,[x,-1244],[x,-1224],mid-.41,.41,ivory,false);
    panel(k,[x,-1244],[x,-1231.17],low,1.31,metal);
  }
  panel(k,[402.8,-1231.17],[411.61,-1231.17],low,1.26,metal);
  guard(k,[402.8,-1224],[411.61,-1224],mid);
  marker(k,[403.31,-1222.76],[411.11,-1222.76],low+3.43,8,.798,2);
  marker(k,[411.32,-1244.24],[403.26,-1244.24],mid+3.07,10,.798,8);
}
// The approach to IFC is a sixty metre passage under Middle Yincheng
// Road. The parallel dark ceiling strips and light boxes follow the
// published opening photographs. The mall beyond the doors is omitted.
function passage(k,origin,to,y,jin=false){
  const f=frame(origin,to),L=f.lengthM,w=2.63;
  const height=s=>jin?y+Math.max(0,Math.min(1,(s-3.8)/3.18))*1.105:y;
  const band=(a,b,r,t)=>[f(a,r),f(a,t),f(b,t),f(b,r)];
  if(jin){
    k.floor(band(0,3.82,-w,w),y,ivory);
    flight(k,f(3.8),f(6.98),y,y+1.105,4.97,7);
    k.floor(band(6.96,L,-w,w),y+1.105,ivory);
  }else k.floor(band(0,L,-w,w),y,0xd9d4c8);
  const roof=jin?top-.107:y+3.87;
  k.floor(band(0,L,-w,w),roof,0x464547,k.solid);
  k.beam(f(0),f(L),roof-.24,2.19,.23,pearl);
  const n=Math.ceil(L/2.68);
  for(let i=0;i<n;i++){
    const d=L/n*(i+.5);
    for(let side of [-1,1]){
      const u=w*side;
      if(i===0)for(const h of [.086,1.01,2.44,3.047])k.beam(f(0,u),f(L,u),y+h,.081,.043,0x928f8a);
      const p=f(d,.534*side);
      downLight(k,p,roof-.318);
      k.face(k.lights,f(d-.061,side*1.08),f(d+.061,side*1.08),roof-.274,.074,warm);
      k.floor(band(d-.096,d+.096,side*1.09,side*2.56),roof-.091,0xf3faff,k.lights);
      if(i%2||i===0||jin)continue;
      const a=d-1.37,b=d+1.37,v=side*2.542;
      k.beam(f(a,v),f(b,v),y+.956,.164,1.947,0x625b53);
      // Backlit display bays, with a geometric cityscape in place of adverts.
      k.face(k.solid,f(a+.081,v-side*.094),f(b-.081,v-side*.094),y+1.026,1.814,0x668493);
      for(let j=0;j<16;j++){
        const x=a+.102+.158*j;
        k.beam(f(x,v-side*.124),f(x+.149,v-side*.124),y+1.041,.026,.31+.91*Math.sin((j+i)*2.359)**6,ink);
      }
    }
  }
  for(let v of [-w,w])panel(k,f(0,v),f(L,v),y,roof-y,ivory);
  if(!jin)for(let u of [-1.659,-1.58,-1.501,-1.422])
    k.beam(f(0,u),f(L,u),y+.005,.049,.011,0x958e7a);
  entrance(k,f(L,-w),f(L,w),height(L),jin?8:6,roof-.24-height(L));
  if(!jin){
    marker(k,f(9,-2.26),f(9,2.26),y+2.738,6,.633);
    marker(k,f(9.18,2.26),f(9.18,-2.26),y+2.738,2,.633);
    marker(k,f(48,2.21),f(48,-2.21),y+2.738,2,.633);
    marker(k,f(47.82,-2.21),f(47.82,2.21),y+2.738,6,.633);
    for(const x of [9,48])for(const t of [-1.86,1.86])k.tube(f(x,t),f(x,t),y+3.26,roof,.025,slate);
  }
}

export function transitHall(k){
  const N=-1259.7,S=-1207.2,L=355.2,R=414;
  const edge=rectangle(L,N,R,S),holes=[loop(18.42,13.33),rectangle(402.8,-1244,411.61,-1224)];
  k.floor(edge,low,0xdedacf);
  k.floor(edge,mid,ivory,k.deck,holes);
  k.floor(edge,mid-.416,pearl,k.solid,holes);
  k.floor(edge,top,0xe0dfda,k.solid);
  for(const [z,x] of [[N,363.52],[S,396.25]]){
    highWall(k,[L,z],[x-4.71,z],low,mid);
    highWall(k,[x+4.71,z],[R,z],low,mid);
    highWall(k,[L,z],[R,z],mid,top);
    marker(k,...(z===N?[[x-3.16,z+.22],[x+3.16,z+.22]]:[[x+3.16,z-.22],[x-3.16,z-.22]]),
      low+3.24,z===N?6:4);
  }
  highWall(k,[L,N],[L,S],low,top);highWall(k,[R,N],[R,S],low,mid);
  highWall(k,[R,N],[R,Z-2.63],mid,top);highWall(k,[R,Z+2.63],[R,S],mid,top);
  for(const [y,Y]of [[low,mid-.416],[mid,top]]){
    for(let z=N+3;z<S-2;z+=5.5){
      for(let x of [358.52,411.87]){
        const p=[x,z];
        if(x>400&&Math.abs(z-Z)<12)continue;
        downLight(k,p,Y-.087,.166);
      }
    }
    for(let z of [N+2.1,S-2.1]){
      k.beam([L,z],[R,z],Y-.46,.41,.45,pearl);
      k.face(k.lights,[L,z+.23],[R,z+.23],Y-.44,.092,warm);
    }
  }
  for(let x of [369,378,389,404])for(let z of [-1253.63,-1213.21]){
    column(k,[x,z],low,mid-.41);column(k,[x,z],mid,top);
  }
  // A continuous dark fascia lines the back of B1. Backlit panels
  // and flecks of stone break up the larger, opaque wall bays on B2.
  for(const [x,d] of [[L,1],[R,-1]]){
    for(let j=0;j<9;j++){
      const z=-1257.7+j*5.49;
      if(d<0&&Math.abs(z-Z)<7.03)continue;
      const f=(u,v)=>[x+d*v,z+u];
      k.beam(f(0,.14),f(5.38,.14),mid+.16,.19,3.37,0x294654);
      for(let i=0;i<5;i++){
        const h=.77+1.42*Math.sin(i+j)**4;
        k.beam(f(i+.18,.261),f(i+1.11,.261),mid+.37,.087,h,0x395f78);
        k.box(f(i+1.13,.28),mid+.16,.118,.064,3.4,metal);
      }
      k.beam(f(0,.32),f(5.39,.32),mid+3.41,.13,.15,metal);
      if(j%2||d<0)continue;
      k.beam(f(.19,.19),f(5.12,.19),low+.79,.18,2.79,ink);
      k.beam(f(.29,.287),f(5.01,.287),low+.89,.04,2.58,0x65879c);
      for(let i=0;i<22;i++){
        const h=.38+1.76*Math.sin(i*1.87+j)**6;
        k.beam(f(i*.211+.31,.33),f(i*.211+.49,.33),low+.898,.06,h,0x294054);
      }
    }
  }
  const dispose=lightWell(k);stepsToJin(k);
  passage(k,[L,-1268.8],ifcGate,low);
  passage(k,[R,Z],jinGate,mid,true);
  return dispose;
}
