import {linear} from './city-geometry.js';
import {edges,frame,circle,len,mix,pt} from './pujiang-detail.js';
import {quay,terminalBody,northArm,eastArm,matrixPoint as at,matrixY} from './park-sites.js';
import {walkGrade} from './north-bund-park-layout.js';
import {planting} from './river-planting.js';

const iron=0x484540,timber=0xab7245,bronze=0x795138,steel=0x9ea5a6;
const local=(a,b,c,d)=>[at(a,b),at(c,b),at(c,d),at(a,d)];
const base=.12;
const stepRise=(matrixY-base)/10;

// Separate the accessible stair and observation deck from the suspended
// challenge elements. Leave the stair void open through every rope level.
function stair(k){
  const mid=-2.92,left=-4,right=0,turn=2.3;
  k.floor(local(left-turn,-5.02,right+turn,-.82),base,0xbdafa1);
  for(let i=0;i<10;i++){
    const back=i%2,dir=back?-1:1,x=back?right:left,d=mid-dir*1.02;
    const y=base+i*stepRise,top=y+stepRise;
    const f=(t,b)=>at(x+t*4*dir,d+b);
    for(let j=0;j<11;j++){
      const a=j/11,b=(j+1)/11,h=y+b*stepRise;
      k.floor([f(a,-.98),f(b,-.98),f(b,.98),f(a,.98)],h,0xbda683);
      k.beam(f(a,-.98),f(a,.98),h-stepRise/11,.058,stepRise/11,iron);
      k.beam(f(a,-.983),f(a,.983),h,.05,.012,0xdfc9a3);
      if(j%3===0)k.face(k.lights,f(a-.009,-.93),f(a-.009,.93),h-.062,.033,0xffd08a);
    }
    for(const s of [-.994,.994]){
      const a=f(0,s),b=f(1,s);
      k.tube(a,b,y-.12,top-.12,.117,iron);
      k.walls.quad(pt(a,y-.06),pt(b,top-.06),pt(b,top+1.08),pt(a,y+1.08));
      for(const h of [.4,.71,1.08])k.tube(a,b,y+h,top+h,h>1?.057:.022,iron);
      for(let m=0;m<=4;m++)k.box(f(m/4,s),y+m*stepRise/4,.06,.06,1.1,iron);
    }
    if(i===9)break;
    const near=x+4*dir,far=near+turn*dir;
    k.floor(local(near,-5,far,-.84),top,0xc4a77e);
    k.beam(at(far,-5),at(far,-.84),top-.19,.18,.19,iron);
    k.railing([at(near,-5),at(far,-5),at(far,-.84),at(near,-.84)],top,1.09,false);
    k.face(k.lights,at(near,-.82),at(far,-.82),top-.11,.052,0xffbb73);
  }
  const hole=local(-4,-5.02,2.4,-.82);
  k.floor(local(-15,-7,15,7),matrixY,0xb48257,k.deck,[hole]);
  k.railing([hole[3],hole[2],hole[1],hole[0],at(-4,-2.92)],matrixY,1.12,false);
  for(let i=0;i<61;i++){
    const s=i*.49-14.82;
    if(s>=-4&&s<=2.4){
      k.beam(at(s,-7),at(s,-5.02),matrixY,.023,.007,bronze);
      k.beam(at(s,-.82),at(s,7),matrixY,.023,.007,bronze);
    }else k.beam(at(s,-7),at(s,7),matrixY,.023,.007,bronze);
  }
  const rim=local(-15,-7,15,7);
  k.railing([...rim,rim[0]],matrixY,1.24,false);
  edges(rim,(a,b)=>{
    k.beam(a,b,matrixY-.46,.33,.46,iron);
    k.face(k.lights,mix(a,at(0),-.035),mix(b,at(0),-.035),matrixY-.14,.078,0xffb65d);
  });
  for(const s of [-9,9]){
    const p=at(s,5.8);
    k.tube(p,p,matrixY,matrixY+1.38,.1,iron);
    for(const a of [-.12,.12])k.tube(at(s+a,5.45),at(s+a,6.22),matrixY+1.32,matrixY+1.53,.109,0xa4afb1);
  }
}

function ropes(k,buildings){
  const spars=[-14,-7,0,7,14];
  for(const s of spars)for(const d of [-6.5,0,6.5]){
    const p=at(s,d);
    k.tube(p,p,base,matrixY,.209,bronze,k.solid,10);
    k.tube(p,p,base,base+.64,.37,iron,k.solid,10);
    buildings.push({ring:circle(p,.25,8),base:0,height:matrixY});
    for(let i=1;i<=4;i++){
      const y=base+stepRise*i*2;
      k.beam(at(s-1,d),at(s+1,d),y-.2,1.41,.2,timber);
      k.tube(p,p,y-.38,y-.21,.343,iron);
      for(const h of [1.27,2.66])k.tube(p,p,y+h,y+h+.12,.27,iron);
    }
  }
  for(let l=0;l<5;l++){
    const top=base+(l+1)*stepRise*2;
    for(const s of spars){
      if(s===0)k.beam(at(s,-7),at(s,-5.04),top-.37,.19,.29,iron);
      k.beam(at(s,s===0?-.75:-7),at(s,7),top-.37,.19,.29,iron);
    }
    for(const d of [-6.5,0,6.5])k.beam(at(-15,d),at(15,d),top-.45,.15,.28,iron);
    if(l===4)continue;
    for(const d of [-6.5,6.5])for(let j=0;j<4;j++){
      const a=at(spars[j]+.32,d),b=at(spars[j+1]-.32,d);
      k.tube(a,b,top-.485,top-.485,.045,0xf3b36f,k.lights,4);
    }
    for(const s of [-14,14])k.tube(at(s,-6),at(s,6),top-.43,top-.43,.047,0xe8b97a,k.lights,4);
    for(const d of [-6.5,6.5,0])for(let j=0;j<4;j++){
      const f=(u,v=0)=>at(spars[j]+u,d+v),mode=(l+j+(d<0?0:d>0?1:2))%4;
      for(const h of [1.29,2.72])k.tube(f(0),f(7),top+h,top+h-.04,.029,iron,k.solid,4);
      if(mode===0){
        for(let n=1;n<7;n++){
          const a=f(n),b=f(n-1);
          k.tube(a,a,top,top+2.71,.025,0x967b58,k.solid,4);
          k.tube(a,b,top,top+.87,.025,0x967b58,k.solid,4);
          k.tube(a,b,top+.87,top,.025,0x967b58,k.solid,4);
        }
        k.tube(f(0),f(7),top,top,.034,0xa49172);
      }else for(let n=1;n<=6;n++){
        const u=.38+n*.87,z=(n%2?1:-1)*.24,y=top+.089*Math.cos(n*2);
        if(mode===1){
          const loop=Array.from({length:10},(_,i)=>[u+.298*Math.sin(i*.6283),1.46+.298*Math.cos(i*.6283)]);
          edges(loop,([a,h],[b,H])=>k.tube(f(a),f(b),top+h,top+H,.075,0x292d2c,k.solid,4));
          k.tube(f(u),f(u),top+1.76,top+2.69,.028,0x43423e);
        }else{
          if(mode===2)k.tube(f(u,-.54),f(u,.54),y,y+z,.105,timber);
          else k.beam(f(u-.3,z),f(u+.3,z),y-.08,.48,.125,timber);
          for(const a of [-1,1]){
            const p=f(u,mode===2?a*.48:z+a*.21);
            k.tube(p,p,y+(mode===2&&a===1?z:0),top+2.68,.022,n%2?0xb65332:0x326580,k.solid,4);
          }
        }
      }
    }
  }
  // Twin seats on the river side. Suspended on the upper cross member.
  for(const x of [-10.48,-3.5]){
    for(const s of [-1,1]){
      k.tube(at(x+s*1.54,6.5),at(x+s*1.54,8.24),15.1,15.1,.108,iron);
      k.tube(at(x+s*1.54,8.24),at(x+s*1.54,6.5),15.1,16.74,.083,steel);
      const seat=at(x+s*.39,8.06);
      k.beam(at(x+s*.39-.34,8.06),at(x+s*.39+.34,8.06),12.14,.76,.17,0x9b3525);
      k.beam(at(x+s*.39-.34,7.77),at(x+s*.39+.34,7.77),12.28,.16,.6,0xbd4527);
      k.tube(at(x+s*.81,8.24),seat,15.1,12.21,.04,steel);
    }
    k.beam(at(x-1.56,8.24),at(x+1.56,8.24),15,.26,.2,iron);
  }
  // A partial shade frame on the rear half, open towards the skyline.
  for(const s of [-14,-7,0,7,14]){
    for(const d of s===0?[-6.5]:[-6.5,-2.2])k.tube(at(s,d),at(s,d),matrixY,matrixY+3.23,.093,iron);
    k.beam(at(s,-6.8),at(s,-1.82),matrixY+3.24,.12,.18,iron);
  }
  for(let j=0;j<15;j++)k.beam(at(-14.6,-6.78+j*.35),at(14.6,-6.78+j*.35),matrixY+3.42,.182,.127,timber);
  k.beam(at(-5,7.11),at(5,7.11),matrixY-2.18,.24,1.85,0x443930);
  k.sign(at(-4.4,7.24),at(4.4,7.24),matrixY-1.98,1.49,12,0xffdd9c);
}

function slide(k,buildings){
  const p=at(17.1,1.16);
  k.tube(p,p,.15,matrixY+.26,.21,steel,k.solid,12);
  buildings.push({ring:circle(p,1.78,18),base:0,height:matrixY});
  // Five turns, a 1.145 m centre radius and a 17.1 m drop give a
  // developed helix length of 39.8 m before the entry and run-out.
  let last;
  for(let i=0;i<=160;i++){
    const t=i/160,a=Math.PI*10*t+Math.PI,y=matrixY+.64-17.1*t;
    const f=r=>at(17.1+r*Math.cos(a),1.16+r*Math.sin(a));
    const rim=Array.from({length:14},(_,j)=>{
      const u=j*Math.PI/7,r=1.145+.574*Math.cos(u),b=.25*Math.sin(u);
      return pt(at(17.1+r*Math.cos(a)-b*Math.sin(a),1.16+r*Math.sin(a)+b*Math.cos(a)),y+.521*Math.sin(u));
    });
    if(i%8===0)k.tube(p,f(1.15),y-.52,y-.52,.077,iron);
    if(last)edges(rim,(a,b,j)=>{
      k.solid.quad(last[j],last[(j+1)%14],b,a,linear(j<7?j<4?0xcad6de:0xa5b4c2:0x697886));
      if(i%5===0)k.tube([a[0],a[2]],[b[0],b[2]],a[1],b[1],.031,iron,k.solid,4);
    });
    last=rim;
  }
  k.tube(at(15.9,1.16),at(14.55,2.87),matrixY+.64,matrixY+.67,.57,steel,k.solid,14);
  k.tube(at(15.94,1.16),at(16,-2.72),1.26,.72,.571,steel,k.solid,14);
  k.block(local(15.26,-5.8,16.83,-2.27),.14,.22,0x597580);
}

function terminal(k,buildings){
  const H=6.64;
  // The OSM footprint includes both arms. Only the central hall closes
  // the ground floor. The two bridge undersides stay above the red path.
  k.block(terminalBody,.02,H-.19,0xd3d0c8,k.stone);
  buildings.push({ring:terminalBody,base:0,height:H-.23});
  k.floor(terminalBody,H,0xd1c9be);
  edges(terminalBody,(a,b,i)=>{
    const f=frame(a,b),l=f.lengthM;
    k.beam(a,b,H-.34,.32,.34,0xd2d4d0);
    const n=Math.max(1,Math.ceil(l/1.75));
    for(let j=0;j<n;j++){
      const p=f(l*j/n,.08),q=f(l*(j+1)/n,.08);
      k.face(k.glass,p,q,.54,5.29,0x394e5c);
      k.box(p,.43,.15,.15,5.65,steel);
    }
    if(i!==8&&i!==9)k.railing([a,b],H,1.15,false);
    if(i===4||i===13)k.sign(f(.28,.15),f(l-.28,.15),2.17,2.6,14,0xfff9d6);
  });
  for(const line of [eastArm,northArm]){
    const ramp=line===eastArm,f=frame(...line),L=f.lengthM,w=ramp?1.8:2.22;
    const Y=ramp?2.94:.12;
    const n=ramp?1:37;
    for(let i=0;i<n;i++){
      const a=f(L*i/n,-w),b=f(L*i/n,w),c=f(L*(i+1)/n,w),d=f(L*(i+1)/n,-w);
      const u=H+(Y-H)*i/n,v=H+(Y-H)*(i+1)/n;
      k.deck.quad(pt(a,u),pt(b,u),pt(c,ramp?v:u),pt(d,ramp?v:u),linear(0xc5bfb4));
      if(!ramp)k.face(k.solid,c,d,v,u-v,0x807e7c);
    }
    const y=p=>H+(Y-H)*len(f(0),p)/L;
    for(const d of [-w,w]){
      const a=f(0,d),b=f(L,d);
      const open=ramp&&d>0;
      k.railing([a,open?f(L-1.77,d):b],p=>p===a?H:open?y(f(L-1.77)):Y,1.11,false);
      k.solid.quad(pt(a,H-.41),pt(b,Y-.41),pt(b,Y+.04),pt(a,H+.04),linear(0xe0dfd6));
      k.tube(a,b,H+.14,Y+.14,.043,0xffc483,k.lights);
    }
    k.solid.quad(pt(f(0,-w),H-.41),pt(f(0,w),H-.41),pt(f(L,w),Y-.41),pt(f(L,-w),Y-.41),linear(0x838788));
    for(const s of ramp?[6,15,32,42]:[6,15]){
      const p=f(s);
      k.tube(p,p,0,y(p)-.3,.34,0x979a98,k.solid,10);
      buildings.push({ring:circle(p,.37,8),height:y(p)-.25,base:0});
    }
    if(!ramp){
      k.floor([f(L,-w),f(L+4,-w),f(L+4,w),f(L,w)],Y,0xc2b8aa);
      k.ribbon([f(L+2),[12,-2630],[21,-2631],[34,-2638]],3.1,.11,0xc3bba9);
    }else{
      const path=[f(L-1.76),f(L+1.81),f(L+1.81,2.11),f(L-1.76,2.11)];
      k.floor(path,Y+.01,0xcbc8c1);
      k.floor([f(L,-w),f(L+1.81,-w),f(L+1.81),f(L)],Y,0xcbc8c1);
      k.railing([f(L,-w),f(L+1.81,-w),f(L+1.81,2.11)],Y,1.14,false);
      const g=frame(f(L,2.11),[35.73,-2591.04]),end=6.09;
      for(let j=0;j<17;j++){
        const a=j*end/17,b=(j+1)*end/17,h=Y-(Y-.095)*j/17;
        k.floor([g(a,-1.73),g(b,-1.73),g(b,1.73),g(a,1.73)],h,0xc2b8aa);
        k.face(k.stone,g(b,-1.73),g(b,1.73),h-.18,.18,0x8c8f8f);
      }
      for(const d of [-1.73,1.73]){
        const a=g(0,d),b=g(end,d);
        k.railing([a,b],p=>p===a?Y:.1,1.12,false);
        k.solid.quad(pt(a,.02),pt(b,.02),pt(b,.13),pt(a,Y),linear(0x959b97));
      }
      k.ribbon([g(end),g(g.lengthM)],3.46,.09,0xb9b7b0);
    }
  }
}

function gardens(k,plants){
  k.floor(local(-16,-8.2,19.8,8.1),.093,0xbdb4a8);
  k.floor([[-192,-2513],[-174,-2520],[-140,-2536],[-22,-2593],[3,-2603],[25,-2615],[37,-2620],[41,-2606],[-93,-2540],[-180,-2502]],.034,0xc7c6c0);
  k.ribbon([at(-5.2,-4),at(-16.7,-4),at(-18,0),at(-18,9.2),[-183.1,-2519.4]],3.23,.115,0xd2c4a4);
  k.ribbon([at(-18,8.6),at(18,8.6),[-146.2,-2536.8]],2.7,.104,0xc8bba7);
  for(const [j,path] of quay.links.entries()){
    const grade=p=>p[0]<-180?walkGrade(...p)+.043:.064+.003*j;
    const width=[6.9,2.2,2.4,2.8,7.8,4.4][j];
    const strip=k.ribbon(path,width,grade,0xc8c4b9);
    if(j===0)k.floor(circle(path[0],width/2,16),grade(path[0])+.002,0xc8c4b9);
    for(let i=1;i<strip.length;i++)for(const side of ['left','right']){
      const a=strip[i-1],b=strip[i],u=grade(a.p),v=grade(b.p);
      if(Math.max(u,v)<.21)continue;
      k.stone.quad(pt(a[side],-.15),pt(b[side],-.15),pt(b[side],v),pt(a[side],u),linear(0x9d9584));
    }
  }
  const path=quay.runner;
  k.floor(circle(path.at(-1),1.7,16),.139,0xdad5c8);
  for(let i=1;i<=2;i++){
    const f=frame(path[i-1],path[i]);
    for(let s=8;s<f.lengthM-1;s+=13.5){
      const p=f(s,2.41);
      k.box(p,.04,.28,.28,.31,0x787878);
      k.tube(p,p,.31,4.72,.078,0x606462);
      k.tube(p,p,4.71,4.97,.18,0xffdfb5,k.lights);
      k.tube(p,p,4.97,5.06,.304,0x565956);
    }
  }
  k.ribbon(path,3.51,p=>p===path[0]?.273:.141,0xe4ded1);
  k.ribbon(path,2.92,p=>p===path[0]?.281:.15,0xb2483e,k.solid);
  for(let j=1;j<path.length;j++){
    const f=frame(path[j-1],path[j]),l=f.lengthM;
    for(let d=5;d<l;d+=17){
      const p=f(d,-1.98);
      k.box(p,.09,.14,.15,.86,iron);
      k.tube(p,p,.76,.94,.098,0xffdea5,k.lights);
      if(j===2)k.bench(f(d+1,-2.57),f(d+3,-2.57),.07);
    }
    if(j!==2)continue;
    for(let i=10;i<l-16;i+=1.32){
      if(Math.abs(i-24)<5)continue;
      const p=f(i,-4.6-plants.rand());
      plants.leaf(p,.56,1.39,.66+plants.rand()*.52,i%7<2?0x80533e:0x466533);
    }
  }
  for(const [x,z,h] of [[-154,-2558,6.3],[-151.9,-2553.5,5],[-150.4,-2556.1,6.9],[-187,-2547.3,5.2],[-185,-2549.4,6.1]]){
    const p=[x,z];
    k.tube(p,p,0,h,.206,bronze,k.solid,8);
    for(let i=0;i<19;i++){
      const f=frame(p,[x+Math.sin(i*2.4),z+Math.cos(i*2.4)]);
      const y=.83+plants.rand()*2.46;
      const tip=(u,d=0)=>pt(f(u*3.4,d),h+u*y-u*u*3.2);
      for(let j=0;j<9;j++){
        const a=j/9,b=(j+1)/9,w=.48*Math.sin(b*Math.PI);
        for(const s of [-w,w])k.foliage.tri(tip(a),tip(b),tip(b+.05,s),linear(i%3?0x456b32:0x668a43));
      }
    }
  }
}
export function matrixQuay(k,night){
  const buildings=[],plants=planting(659234615);
  stair(k);ropes(k,buildings);slide(k,buildings);
  terminal(k,buildings);gardens(k,plants);
  const model=k.finish(night,false),change=plants.install(model),set=model.setNight;
  model.buildings=buildings;
  const trim=model.group.getObjectByName('檐口、屋顶与滨江栏杆');
  const wood=model.group.getObjectByName('门窗、挑檐、灯柱与沿街小品');
  model.setNight=v=>{
    change(v);set(v);
    trim.material.emissive.setHex(v?0x342921:0);
    wood.material.emissive.setHex(v?0x3c2d22:0);
  };
  model.setNight(night);
  return model;
}
