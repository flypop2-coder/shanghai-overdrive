import * as T from 'three';
import {Batch,flat,linear} from './city-geometry.js';
import {arcades,corner,atriumRadius,hotelFittings,doorOffsets,hotelHeading,floorY} from './peace-hotel-plan.js';
import {arcadeArt,artworkUV} from './peace-hotel-art.js';
import {hotelMaterial,marbleFloor} from './peace-hotel-materials.js';

// Interior studies: https://all.accor.com/hotel/A5G7/index.zh.shtml
//               https://www.goldmantis.com/case/250.html
// Local buffers are in the hotel frame. The room is a single registered
// feature of the Bund shell; no second building or scene transition.
const C=linear,cream=C('#f7e2bf'),ivory=C('#fff3d3'),limestone=C('#c9b592'),black=C('#241e1a'),
  bronze=C('#866131'),gold=C('#deb577'),wood=C('#673b25'),leather=C('#843528'),ink=C('#34271f'),
  amber=C('#ffcb54'),light=C('#fff2be'),cool=C('#d7edf0'),glass=C('#354642');
const pos=(x,v,h)=>[x,h,-v],section=(x,v)=>[x,-v];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);

export function addPeaceHotel(parent) {
  const room=new T.Group();
  room.position.set(-1083.35,0,-1654.65);
  room.rotation.y=-hotelHeading;
  room.name='和平饭店北楼 · 底层公共空间';
  room.userData.excludeFromRiverReflection=true;
  const stone=new Batch(),metal=new Batch(),lit=new Batch(),pictures=new Batch(),floor=new Batch(),outside=new Batch(),steps=new Batch();
  const box=(m,x,z,w,d,y,h,color)=>{
    const a=x-w/2,b=x+w/2,r=z-d/2,t=z+d/2;
    const bottom=[pos(a,r,y),pos(a,t,y),pos(b,t,y),pos(b,r,y)];
    const top=bottom.map(([x,,z])=>[x,y+h,z]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      m.quad(bottom[i],bottom[j],top[j],top[i],color);
    }
    m.quad(...top,color);m.quad(...bottom,color);
  };
  function lathe(m,x,z,rings,color,sides=20){
    let prev;
    for(const [y,r,depth=r] of rings){
      const pts=Array.from({length:sides},(_,i)=>pos(x+r*Math.cos(i*2*Math.PI/sides),z+depth*Math.sin(i*2*Math.PI/sides),y));
      if(prev)for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        m.quad(prev[i],prev[j],pts[j],pts[i],color);
      }
      prev=pts;
    }
  }
  function berry(m,x,z,h,w,d,r,col,n=10){
    lathe(m,x,z,[[-1,0],[-.68,.73],[0,1],[.68,.73],[1,0]].map(([t,k])=>[h+t*r,k*w,k*d]),col,n);
  }
  // Runners and arrises lie along an actual wall normal rather than along
  // world axes. Offsets are toward the open part of each corridor.
  function plane(a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l;
    const P=(t,y,d=0)=>pos(a[0]+ux*t-d*uz,a[1]+uz*t+d*ux,y);
    const panel=(m,x0,x1,y0,y1,d,col,uv)=>m.quad(P(x0,y0,d),P(x1,y0,d),P(x1,y1,d),P(x0,y1,d),col,uv);
    const band=(m,x0,x1,y0,y1,d0,d1,col)=>{
      panel(m,x0,x1,y0,y1,d1,col);
      for(const y of [y0,y1])m.quad(P(x0,y,d0),P(x1,y,d0),P(x1,y,d1),P(x0,y,d1),col);
      for(const x of [x0,x1])m.quad(P(x,y0,d0),P(x,y0,d1),P(x,y1,d1),P(x,y1,d0),col);
    };
    const plaque=(id,y,w,h,depth)=>panel(pictures,(l-w)/2,(l+w)/2,y,y+h,depth,ivory,artworkUV(id));
    return {P,l,panel,band,plaque};
  }
  function relief(frame,id){
    const {l,band,panel}=frame;
    band(stone,.25,l-.25,1.18,5.43,.01,.105,wood);
    band(metal,.33,l-.33,1.27,5.34,.11,.155,gold);
    panel(pictures,.423,l-.423,1.37,5.24,.161,cream,artworkUV(id));
    band(lit,.43,l-.43,5.26,5.302,.15,.20,light);
  }
  function wall(a,b,rotunda=false) {
    const frame=plane(a,b),{P,l,band,panel}=frame;
    if(l<.09)return;
    panel(stone,0,l,.31,8.56,0,cream);
    for(const [h,H,d,col] of [[.64,1.13,.09,black],[1.12,1.19,.12,bronze],[5.62,5.9,.115,limestone],
      [5.93,6.02,.18,gold],[7.79,7.91,.12,bronze],[7.95,8.12,.21,ivory],[8.15,8.37,.31,limestone]]){
      band(col===bronze||col===gold?metal:stone,0,l,h,H,0,d,col);
    }
    const count=Math.max(1,Math.round(l/4.3));
    for(let i=0;i<count;i++){
      const t=i*l/count,k=(i+1)*l/count;
      if(k-t<1.1)continue;
      panel(lit,t+.17,k-.17,6.15,7.75,.025,rotunda?amber:C('#e9b95e'));
      for(let j=0;j<=4;j++){
        const u=t+.16+(k-t-.32)*j/4;
        panel(metal,u-.028,u+.028,6.11,7.77,.046,bronze);
      }
      for(const h of [6.13,6.28,7.52,7.71])panel(metal,t+.14,k-.14,h,h+.035,.052,bronze);
      if(!rotunda) {
        panel(stone,t+.19,k-.19,1.31,5.58,.016,limestone);
        panel(stone,t+.28,k-.28,1.41,5.48,.03,wood);
        panel(stone,t+.39,k-.39,1.57,5.33,.05,i%3===1?glass:cream);
        for(const u of [t+.36,k-.36])panel(metal,u-.02,u+.02,1.5,5.4,.059,gold);
        for(const u of [t+.065,k-.065])panel(metal,u-.026,u+.026,1.2,5.63,.061,bronze);
        if(k-t>2.2) {
          const u=(t+k)*.5;
          if(i%3===1){
            for(const h of [2.2,3.2,4.2])band(metal,t+.4,k-.4,h,h+.055,.05,.16,gold);
            for(let j=-1;j<=1;j++)panel(lit,u+j*.35-.073,u+j*.35+.073,2.26,2.62,.11,amber);
          } else {
            band(metal,u-.17,u+.17,2.84,4.13,.05,.13,bronze);
            band(lit,u-.101,u+.101,3.02,4.01,.14,.22,light);
            for(let j=-1;j<=1;j++)panel(metal,u+j*.067-.009,u+j*.067+.009,3,4,.23,bronze);
          }
        }
      }
    }
    if(rotunda)relief(frame,a[0]*a[1]>0?-1:-2);
    if(l>1.15)for(const k of [0,l]){
      const p=P(k,0,.099);
      box(stone,p[0],-p[2],.36,.36,.61,7.82,ivory);
      box(stone,p[0],-p[2],.40,.40,.57,.67,black);
      box(metal,p[0],-p[2],.39,.39,5.72,.135,gold);
      for(const t of [-.115,.115])panel(metal,k+t-.019,k+t+.019,1.25,7.79,.314,bronze);
    }
  }
  for(const run of arcades)for(let i=1;i<run.length;i++){
    const a=run[i-1],b=run[i];
    const rotunda=Math.abs(Math.abs(b[0]-a[0])-(atriumRadius-corner))<.01;
    wall(a,b,rotunda);
  }
  // Four framed portals, four inset bas reliefs and eight tall pilasters.
  const octagon=(r,h)=>Array.from({length:8},(_,j)=>{
    const angle=Math.PI*(j+.5)/4,d=r/Math.cos(Math.PI/8);
    return pos(Math.cos(angle)*d,25+Math.sin(angle)*d,h);
  });
  function collar(r,y,R,Y,m,col){
    const a=octagon(r,y),b=octagon(R,Y);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;m.quad(a[i],a[j],b[j],b[i],col);
    }
  }
  const ring=octagon(7.4,0).map(([x,,z])=>[x,-z]);
  for(let i=1;i<8;i+=2){
    const {l,panel,band,plaque}=plane(ring[i],ring[(i+1)%8]);
    panel(stone,0,l,4.79,8.7,0,cream);
    band(stone,.05,l-.05,4.77,5.97,0,.19,limestone);
    band(metal,.37,l-.37,4.9,5.78,.18,.24,bronze);
    plaque([6,3,5,4][(i-1)/2],4.92,l-.83,.83,.25);
    panel(lit,.18,l-.18,6.13,7.77,.048,amber);
    for(let x=.2;x<l;x+=(l-.4)/5)panel(metal,x-.032,x+.032,6.1,7.78,.07,bronze);
    for(const h of [6.13,6.33,7.52,7.72])panel(metal,.15,l-.15,h,h+.047,.081,bronze);
  }
  for(const [x,v] of ring){
    const px=x*.982,pz=25+(v-25)*.982;
    lathe(stone,px,pz,[[.72,.4],[1.18,.4],[1.25,.30],[7.72,.30],[7.84,.43],[8.13,.48]],cream,8);
    for(let j=0;j<10;j++){
      const y=1.32+j*.62;
      lathe(metal,px,pz,[[y,.315],[y+.11,.315]],bronze,8);
    }
  }
  collar(7.42,7.84,7.04,8.05,stone,ivory);
  collar(7.04,8.05,6.95,8.13,metal,gold);
  collar(6.95,8.13,6.24,8.13,stone,cream);
  collar(6.24,8.13,6.17,8.19,lit,light);
  collar(6.17,8.19,6.17,8.86,lit,cool);
  collar(6.17,8.86,6.03,8.97,metal,bronze);
  // Art Deco leaded light. Each radial rib, transverse glazing bar and
  // lozenge sits on the pitch of its own pane.
  for(let i=0;i<8;i++){
    const j=(i+1)%8;
    const row0=octagon(6.03,8.97),row1=octagon(1.35,11.37);
    const at=(t,u)=>{
      return mix(mix(row0[i],row0[j],u),mix(row1[i],row1[j],u),t);
    };
    for(let v=0;v<7;v++)for(let u=0;u<7;u++){
      const s=u/7,e=(u+1)/7,a=v/7,b=(v+1)/7;
      lit.quad(at(a,s),at(a,e),at(b,e),at(b,s),((v+2*u+i)%5===0)?C('#f6ecd2'):C('#e3efee'));
    }
    for(let k=0;k<=7;k++){
      const t=k/7,w=k===0?.02:.005;
      const rib=p=>[p[0],p[1]-.046,p[2]];
      metal.quad(rib(at(0,t-w)),rib(at(0,t+w)),rib(at(1,t+w*2.7)),rib(at(1,t-w*2.7)),bronze);
      const down=p=>[p[0],p[1]-.018,p[2]];
      metal.quad(down(at(t-.004,0)),down(at(t+.004,0)),down(at(t+.004,1)),down(at(t-.004,1)),bronze);
    }
    const from=octagon(6.13,8.21),to=octagon(6.13,8.85);
    for(let k=0;k<6;k++){
      const a=k/6,b=(k+1)/6;
      lit.tri(mix(from[i],from[j],a),mix(from[i],from[j],b),mix(to[i],to[j],(a+b)/2),amber);
    }
    const lo=octagon(6.31,8.115),hi=octagon(6.85,8.115);
    for(let k=0;k<8;k++){
      const diamond=(t,u)=>mix(mix(lo[i],lo[j],(k+u)/8),mix(hi[i],hi[j],(k+u)/8),t);
      metal.quad(diamond(.5,.06),diamond(.95,.5),diamond(.5,.94),diamond(.05,.5),bronze);
      stone.quad(...[[.5,.24],[.79,.5],[.5,.76],[.21,.5]].map(([t,u])=>{const p=diamond(t,u);p[1]-=.01;return p;}),ivory);
    }
  }
  collar(1.35,11.37,.98,11.48,metal,gold);
  collar(.98,11.48,0,11.55,lit,light);
  lathe(metal,0,25,[[10.66,.05],[10.78,.38],[11.16,.66],[11.4,.2],[11.6,.13]],bronze,16);

  // Coffered aisles, pendant lights and the east barrel vault.
  const outline=arcades.flat().map(([u,v])=>section(u,v));
  flat(floor,outline,floorY,ivory);
  flat(stone,outline,8.44,limestone,[ring.map(([u,v])=>section(u*.976,25+(v-25)*.976))]);
  function pendant(x,v,y) {
    lathe(metal,x,v,[[y,.048],[8.49,.048]],bronze,8);
    lathe(lit,x,v,[[y-.57,0],[y-.47,.29],[y,.42],[y+.1,.25]],light,12);
    lathe(metal,x,v,[[y-.65,.045],[y-.55,.23],[y-.45,.32]],gold,12);
    lathe(metal,x,v,[[y-.02,.44],[y+.12,.44],[y+.21,.1]],bronze,12);
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4;
      const p=(a,r,h)=>pos(x+r*Math.cos(a),v+r*Math.sin(a),h);
      metal.quad(p(a,.432,y),p(a+.095,.432,y),p(a+.095,.305,y-.46),p(a,.305,y-.46),bronze);
    }
  }
  for(const [u,start,end] of [[-23,0,50],[0,0,17],[0,33,51],[22.3,0,41]]){
    for(let v=start+1.13;v<end;v+=3.8){
      box(stone,u,v,6.02,.32,7.72,.69,cream);
      box(metal,u,v,5.93,.16,7.68,.064,gold);
      if(v+2<end)pendant(u,v+1.93,6.61);
    }
    for(const x of [u-2.47,u+2.47]){
      box(stone,x,(start+end)/2,.23,end-start,7.65,.77,ivory);
      box(lit,x,(start+end)/2,.07,end-start,7.628,.022,light);
    }
  }
  for(const u of [-12.5,12.2])pendant(u,13.1,5.7);
  for(const u of [-35,-29,-16,-10,12,18,28,34,40,46,52,58,64,69])pendant(u,25-u*.193,6.33);
  function vault(x,t,r){
    const ang=t*Math.PI;
    return pos(x,25-x*.193-r*Math.cos(ang),5.1+r*Math.sin(ang));
  }
  for(let j=0;j<22;j++){
    const t=j/22,t1=(j+1)/22;
    stone.quad(vault(25,t,3.24),vault(71.8,t,3.24),vault(71.8,t1,3.24),vault(25,t1,3.24),cream);
    for(let x=26;x<71;x+=6)
      metal.quad(vault(x,t,3.2),vault(x+.13,t,3.2),vault(x+.13,t1,3.2),vault(x,t1,3.2),bronze);
  }
  const helpers={stone,metal,lit,pictures,steps,outside,box,plane,berry,lathe};
  interiors(helpers);
  entrances(helpers);
  const batches=[[stone,'石材'],[metal,'铜饰'],[lit,'灯饰'],[pictures,'图文'],[floor,'地坪'],[steps,'门阶'],[outside,'门廊']];
  for(const [batch,type] of batches){
    const mat=type==='图文'?arcadeArt():type==='地坪'?marbleFloor(room):
      type==='门廊'||type==='门阶'?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):hotelMaterial(type);
    const mesh=batch.mesh(mat);
    mesh.name='沙逊大厦 · '+type;
    mesh.userData.polishedImage=[stone,metal,lit,pictures].includes(batch);
    if(batch===floor||batch===steps)mesh.userData.walkSurface='paving';
    if(batch===outside||batch===steps)mesh.receiveShadow=true;
    mesh.geometry.addEventListener('dispose',()=>mat.dispose());
    room.add(mesh);
  }
  parent.add(room);
}


function interiors({stone,metal,lit,box,plane,lathe,berry}) {
  const f=floorY;
  for(const [x,v,w,d,h,type] of hotelFittings){
    if(type==='dove'){
      // Bronze and glass plinth, floral wreath and a faceted crystal dove.
      lathe(metal,x,v,[[f,1.22],[f+.11,1.22],[f+.18,1.09],[f+.22,.84],[f+.29,.84]],bronze);
      lathe(lit,x,v,[[f+.23,.79],[f+1.06,.79]],light);
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12;
        lathe(metal,.823*Math.cos(a),v+.823*Math.sin(a),[[f+.23,.048],[f+1.1,.048]],bronze,6);
      }
      lathe(metal,x,v,[[f+1,.88],[f+1.14,.94],[f+1.21,.9],[f+1.21,0]],gold);
      for(let i=0;i<66;i++){
        const a=i*2.4,r=.55+.31*(i%5)/5;
        berry(stone,x+r*Math.cos(a),v+r*Math.sin(a),f+1.21,.17,.136,.115,
          [C('#35451e'),C('#8c2034'),C('#f79b63'),ivory,C('#ac2d31')][i%5],6);
      }
      const crystal=C('#c6e6fa');
      berry(lit,x,v,f+1.53,.49,.215,.26,cool);
      berry(lit,x+.32,v,f+1.69,.226,.19,.315,crystal);
      berry(lit,x+.44,v,f+1.93,.18,.15,.175,ivory);
      lit.tri(pos(.57,v-.026,f+1.98),pos(.84,v,f+1.89),pos(.55,v-.03,f+1.87),light);
      for(const side of [-1,1]){
        berry(metal,x+.49,v+side*.142,f+1.954,.022,.02,.022,black,6);
        for(let k=0;k<11;k++){
          const t=k/10,r=side*(.86-.18*t);
          const A=pos(.25-t*.65,v+.07*side,f+1.59),B=pos(.32-t*.64,v+.47*side,f+1.97),
            D=pos(.07-t*.80,v+.39*side,f+1.84),tip=pos(.45-1.11*t,v+r,f+2.91-.68*t);
          lit.quad(A,B,tip,D,k%2?ivory:crystal);
          lit.tri(A,pos(-.78+.06*k,v-.2*side,f+1.36),D,cool);
        }
      }
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        lathe(metal,1.29*Math.cos(a),v+1.29*Math.sin(a),[[f,.11],[f+.08,.055],[f+.92,.029],[f+.94,.066],[f+1,.025]],gold,8);
      }
    }else if(type==='desk'||type==='bar'){
      box(stone,x,v,w,d,f,h,wood);
      box(stone,x,v,w+.09,d+.08,f+h-.12,.14,ink);
      for(const y of [.04,h-.19])box(metal,x,v,w+.12,d+.1,f+y,.06,gold);
      for(let i=-d*.5+.23;i<d/2;i+=.78)box(metal,x,v+i,w+.035,.042,f+.1,h-.27,bronze);
      const dir=x>0?-1:1;
      for(let i=-d*.34;i<d*.44;i+=d*.34){
        lathe(metal,x,v+i,[[f+h,.14],[f+h+.06,.14],[f+h+.09,.027],[f+h+.46,.027]],gold,10);
        lathe(lit,x,v+i,[[f+h+.39,.24],[f+h+.62,.146],[f+h+.63,0]],light,12);
      }
      const sign=plane([x+dir*.62,v+dir*1.92],[x+dir*.62,v-dir*1.92]);
      sign.plaque(type==='bar'?2:x< -32?3:7,3.83,3.82,.81,.02);
      if(type==='bar'){
        box(stone,17.3,v,.32,8.5,f,4.54,wood);
        for(let i=-3;i<=3;i++){
          lathe(metal,x-.96,v+i,[[f,.24],[f+.04,.23],[f+.09,.055],[f+.69,.055],[f+.74,.25],[f+.82,.25],[f+.83,0]],bronze,12);
          lathe(stone,x-.96,v+i,[[f+.81,.275],[f+.91,.275],[f+.948,0]],leather,12);
        }
        const bottles=[C('#324939'),C('#a35b23'),glass,C('#987040')];
        for(let k=0;k<3;k++){
          const y=f+1.38+.64*k;
          box(metal,16.94,v,.45,8.31,y,.07,bronze);
          box(lit,17.09,v,.11,8.27,y+.07,.14,amber);
          for(let j=0;j<28;j++){
            if((k+j)%7===4)continue;
            const z=v-4+j*.298,h=y+.29+.053*((j+k)%4);
            lathe(stone,16.91,z,[[y+.07,.086],[h,.086],[h+.05,.037],[h+.15,.035]],bottles[(j+2*k)%4],7);
            lathe(lit,16.91,z,[[y+.13,.089],[y+.218,.089]],j%3?cream:amber,7);
          }
        }
      }
    }else if(type==='sofa'){
      const back=x<-12||x>19&&x<22?-1:1;
      box(stone,x,v,w-.06,d,f+.1,.4,wood);
      box(stone,x+.48*back,v,.27,d,f+.43,.84,leather);
      for(const k of [-1,0,1]){
        box(stone,x-.1*back,v+k*d/3,.89,d/3-.04,f+.48,.18,leather);
        berry(stone,x+.315*back,v+k*d/3,f+.911,.17,d/6,.37,leather);
        for(const t of [-.29,.29])berry(metal,x+.159*back,v+k*d/3+t,f+.92,.029,.026,.03,bronze,6);
      }
      for(const k of [-1,1])box(stone,x,v+k*(d-.24)/2,w,.26,f+.44,.53,leather);
    }else if(type==='tea'){
      lathe(metal,x,v,[[f,.38],[f+.06,.3],[f+.14,.074],[f+h-.09,.074],[f+h-.05,w/2],[f+h,w/2]],bronze,20);
      lathe(stone,x,v,[[f+h,w/2],[f+h+.04,0]],ivory,20);
      lathe(metal,x,v,[[f+h,.09],[f+h+.22,.14],[f+h+.33,.07]],gold,10);
      berry(stone,x,v,f+h+.45,.22,.2,.172,C('#e56269'));
    }else if(type==='piano'){
      for(const k of [-1,1])for(const j of [-1,1])box(stone,x+k,v+j*.76,.115,.12,f,.86,black);
      box(stone,x,v,2.64,1.84,f+.75,.32,black);
      for(let i=0;i<43;i++){
        const z=v-.77+i*.036;
        box(stone,x+1.3,z,.24,.033,f+.87,.05,ivory);
        if(i%7!==2&&i%7!==6)box(stone,x+1.27,z+.015,.12,.023,f+.9,.048,black);
      }
      stone.quad(pos(x+1,v-.91,f+1.12),pos(x-1.28,v-.91,f+1.74),pos(x-1.28,v+.91,f+1.74),pos(x+1,v+.91,f+1.12),black);
    }
  }
  for(const [u,v,id] of [[-12.5,7.15,1],[12.3,8.15,2]]){
    plane([u-2.6,v],[u+2.6,v]).plaque(id,3.24,5.1,1.17,.01);
  }
}

function entrances({stone,metal,lit,steps,outside,box,plane}) {
  // The older full-width lobby photograph and fixed turnstile are replaced
  // by clear passages. Side leaves are parked open inside the reveals.
  for(const [a,b,side] of arcades.map((line,i)=>[line.at(-1),arcades[(i+1)%5][0],i])){
    const {P,l,panel,band}=plane(a,b);
    const main=side===0||side===3||side===4, bund=side===1;
    const extent=main?3.14:2.76;
    const y=.10;
    if(!bund) {
      for(let j=0;j<4;j++){
        const near=-j*extent/4,far=near-extent/4,top=floorY-j*(floorY-y)/4;
        steps.quad(P(-.24,top,near),P(l+.24,top,near),P(l+.24,top,far),P(-.24,top,far),limestone);
        steps.quad(P(-.24,top,far),P(l+.24,top,far),P(l+.24,top-(floorY-y)/4,far),P(-.24,top-(floorY-y)/4,far),cream);
        for(const [t,sign] of [[-.24,1],[l+.24,-1]]){
          steps.quad(P(t,y,near),P(t,y,far),P(t,top,far),P(t,top,near),limestone);
          lit.quad(P(t,top+.005,far),P(t+sign*.13,top+.005,far),P(t+sign*.13,top+.005,far+.03),P(t,top+.005,far+.03),light);
        }
      }
      // The north pavement resumes slightly beyond the last riser and is
      // angled to the street. Carry a level apron across that narrow cut.
      if(side===2) steps.quad(P(-.24,y,-extent),P(l+.24,y,-extent),P(l+.24,y,-4),P(-.24,y,-4),cream);
    }else {
      // Bridge the retained landing and the lower footway on Zhongshan Rd.
      let d=0;
      for(const [end,y,below] of [[1.55,.726,.558],[2.61,.558,.417],[3.1,.417,.286],[3.52,.286,.166],[3.99,.166,-.10]]){
        steps.quad(P(0,y,-d),P(l,y,-d),P(l,y,-end),P(0,y,-end),limestone);
        steps.quad(P(0,y,-end),P(l,y,-end),P(l,below,-end),P(0,below,-end),cream);
        for(const x of [0,l]) outside.quad(P(x,y,-d),P(x,y,-end),P(x,-.09,-end),P(x,-.09,-d),limestone);
        d=end;
      }
    }
    for(const t of [0,l]){
      band(metal,t-.088,t+.088,.31,4.32,-.23,.18,bronze);
      const q=t===0?.09:l-.09;
      metal.quad(P(q,.75,.13),P(q,3.97,.13),P(q,3.97,1.29),P(q,.75,1.29),wood);
      for(const h of [1.08,2.17,3.59])
        metal.quad(P(q,.0+h,.1),P(q,h+.04,.1),P(q,h+.04,1.31),P(q,h,1.31),gold);
    }
    band(metal,-.16,l+.16,4.08,4.32,-.29,.12,gold);
    if(!bund){
      band(stone,-.64,l+.64,4.34,5.3,-.14,.14,wood);
      plane(b,a).plaque(0,4.41,l+1.04,.81,.16);
      for(let j=0;j<=11;j++){
        const x=-.94+(l+1.88)*j/11;
        band(metal,x-.034,x+.034,4.05,4.18,-3.73,-.21,bronze);
        if(j===11)break;
        const t=x+(l+1.88)/11;
        lit.quad(P(x,4.12,-.17),P(t,4.12,-.17),P(t,4.12,-3.68),P(x,4.12,-3.68),C('#ecd6ac'));
      }
      band(metal,-1,l+1,4,4.31,-3.76,-3.62,bronze);
      band(lit,-1,l+1,4.14,4.18,-3.78,-3.73,light);
      plane(b,a).plaque(0,4.32,l+.55,.84,3.68);
      for(const t of [-.76,l+.76]){
        band(outside,t-.32,t+.32,-.08,6.2,-.45,-.025,limestone);
        for(let i=-1;i<=1;i++)band(metal,t+i*.16-.036,t+i*.16+.036,.42,5.97,-.508,-.46,gold);
        for(const h of [.04,3.81,5.77])band(outside,t-.41,t+.41,h,h+.34,-.62,-.09,cream);
        const u=P(t,4.21,-3.54),v=P(t,6.47,-.19);
        for(const dx of [-.04,.04])metal.quad([u[0]+dx,u[1],u[2]],u,v,[v[0]+dx,v[1],v[2]],bronze);
      }
    }
  }
  // Fluted shopfronts between the restored awnings on Nanjing East Road.
  for(const [a,b] of [[-63,-26.8],[-19.45,-3.35],[3.35,18.94],[25.68,63.8]]){
    const n=Math.max(1,Math.round((b-a)/4.25));
    for(let i=0;i<n;i++){
      const u=a+(b-a)*(i+.5)/n,w=(b-a)/n-.47;
      box(outside,u,-.132,w+.35,.23,.12,5,limestone);
      box(outside,u,-.26,w,.06,.54,3.76,glass);
      for(const t of [-.5,-.24,0,.24,.5])box(metal,u+t*w,-.32,.054,.09,.54,3.82,bronze);
      for(const h of [.5,3.49,4.25])box(metal,u,-.32,w+.06,.093,h,.064,gold);
      box(outside,u,-.214,w+.34,.32,4.53,.23,cream);
    }
  }
}


// Operate on the instance only. Keep the other eleven Bund registrations
// and the arched stone portal; remove the obsolete closed glass and bars.
const openDoors=new WeakMap();
export function openHotelPodium(model) {
  const old=model.children[8];
  if(old?.name.includes('和平饭店'))old.removeFromParent();
  const east=model.children[2];
  if(!east?.name.includes('和平饭店'))return;
  east.traverse(node=>{
    if(!node.isMesh||!['metal','stone','detail'].includes(node.material.name))return;
    const geometry=node.geometry,attr=geometry.attributes.position,indices=geometry.index;
    if(openDoors.has(geometry)){node.geometry=openDoors.get(geometry);return;}
    const kept=[];
    for(let i=0;i<(indices?.count??attr.count);i+=3){
      const tri=[0,1,2].map(j=>indices?indices.getX(i+j):i+j);
      const z=tri.reduce((s,j)=>s+attr.getZ(j),0)/3;
      const low=Math.min(...tri.map(j=>attr.getY(j))),high=Math.max(...tri.map(j=>attr.getY(j)));
      if(node.material.name==='metal' && Math.abs(z+.52)<1.31 && low<3.5)continue;
      // Front and back of the scanned door, in two different primitives.
      if(node.material.name!=='metal' && Math.abs(z+.52)<.52 && low<.75 && high>5.05)continue;
      kept.push(...tri);
    }
    const opened=geometry.clone().setIndex(kept);
    node.geometry=opened;
    openDoors.set(geometry,opened);
    geometry.addEventListener('dispose',function cleanup(){
      opened.dispose();openDoors.delete(geometry);geometry.removeEventListener('dispose',cleanup);
    });
  });
}

