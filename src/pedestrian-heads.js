import {DoubleSide,MeshBasicMaterial} from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {circle,pt} from './pujiang-detail.js';
import {signalSeconds} from './traffic-signal-phases.js';

const plate=0x252a2e,black=0x121618,steel=0x51595e;
const dark=linear(0x261c1c),unlit=linear(0x142b25),red=linear(0xff3931),green=linear(0x29ff8c);

// One housing per pole and one batched set of symbols for the whole site.
// A lamp can be repositioned behind a refuge without moving the crossing.
export function pedestrianHeads(k,marks,place,indicate,name){
  const panel=new Batch(),rows=[];
  for(const mark of marks){
    for(const [p,q] of [[mark.a,mark.b],[mark.b,mark.a]]){
      const start=panel.c.length;
      const {at,y}=place(mark,p,q);
      signalBox(k,panel,at,at(0),y);
      rows.push({mark,start,end:panel.c.length});
    }
  }
  const material=new MeshBasicMaterial({side:DoubleSide,vertexColors:true});
  const mesh=meshInto(k.group,panel,material);
  mesh.name=name;
  const colors=mesh.geometry.attributes.color;
  let tick;
  function advance(seconds){
    if(tick===Math.floor(seconds*2))return;
    tick=Math.floor(seconds*2);
    let dirty=false;
    for(const row of rows){
      const state=indicate(row.mark,seconds);
      if(state===row.state)continue;
      dirty=true;row.state=state;
      const split=(row.start+row.end)/2;
      for(let i=row.start;i<row.end;i+=3)
        colors.array.set(i<split?(state===0?red:dark):(state===1?green:unlit),i);
    }
    if(dirty)colors.needsUpdate=true;
  }
  advance(0);
  mesh.onBeforeRender=(_,scene)=>advance(signalSeconds(scene));
  return model=>{
    const release=model.release,set=model.setNight;
    model.release=()=>{material.dispose();release();};
    model.setNight=value=>{set(value);material.color.setScalar(value?1.497:1.08);};
  };
}

function signalBox(k,panel,at,base,y){
  k.tube(base,base,y-.017,y+3.445,.064,steel);
  k.block(circle(base,.152,8),y-.014,.312,steel);
  k.beam(at(.091,-.234),at(.091,.234),y+2.458,.257,.967,plate);
  k.face(k.solid,at(.223,-.218),at(.223,.218),y+2.49,.903,black);
  for(const l of [0,1]){
    const h=y+3.167-.47*l;
    const dot=(u,y)=>pt(at(.233,u*.149),h+y*.149);
    k.beam(at(.307,-.215),at(.307,.215),h+.192,.196,.026,black);
    const limb=(u,y,v,z,r=.092)=>{
      const n=Math.hypot(u-v,y-z),dx=(y-z)*r/n,dy=(v-u)*r/n;
      panel.quad(dot(u+dx,y+dy),dot(v+dx,z+dy),dot(v-dx,z-dy),dot(u-dx,y-dy));
    };
    const cx=l?.164:0;
    for(let i=0;i<10;i++){
      const d=t=>dot(cx+.191*Math.cos(.2*Math.PI*t),.779+.191*Math.sin(.2*Math.PI*t));
      panel.tri(dot(cx,.779),d(i),d(i+1));
    }
    limb(cx,.562,0,-.163,.177);
    for(const sign of [-1,1]){
      const r=l?.276:.086,foot=l?.531:.086;
      limb(.068*sign,-.127,r*sign,-.547);
      limb(r*sign,-.519,foot*sign,-.934);
      limb(cx+.064*sign,.465,.338*sign,.192);
      limb(.338*sign,.218,(l?.601:.326)*sign,l?.347*sign:-.247);
    }
  }
}
