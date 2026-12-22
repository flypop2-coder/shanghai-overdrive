import {linear} from './city-geometry.js';
import {circle,edges,frame,len,mix,pt} from './pujiang-detail.js';
import {publicRoom} from './culture-finishes.js';
import {one as o,oneTip,oneRear,jade as j,jadeTip,jadeBase,hang as h,hangTip,hangSkirt,hangBody,hangNorth,hangSouth} from './yincheng-site.js';
import {eastStreets} from './yincheng-streets.js';

export const eastCaptions=['68','时代金融中心','ONE LUJIAZUI','中融 · 碧玉蓝天','Zhong Rong Jasper Tower',
  '恒生银行大厦','Hang Seng Bank Tower','恒 生','银城中路','YINCHENG ZHONGLU','陆家嘴环路','LUJIAZUI HUANLU','8','金洲街','JINZHOU JIE'];
const white=0xf4f2e9,steel=0x84939b,alum=0xb7c2c7,bronze=0xa97c45,ink=0x242e39,warm=0xffdfa9;
const facade={entrances:[[...h(10.32,2),17],[...j(20.47,6.1),15]],name:'银城中路 · 蓝玻璃、碧玉色幕墙和石材窗洞',fragment:`
  vec2 a=moduleUV,c=fract(a);
  float stone=step(150.,a.y);
  float jasper=step(70.,a.y)-stone;
  float seed=fract(sin(dot(vec2(floor(a.x*.323),floor(a.y)),vec2(17.5,4.91)))*4873.);
  vec2 w=clamp(.65*fwidth(a),.003,.27);
  vec2 q=min(c,1.-c);
  float joints=smoothstep(.014,.017+w.x,q.x)*smoothstep(.011,.016+w.y,q.y);
  float glazing=smoothstep(.043,.09+w.y,c.y)*(1.-smoothstep(.788,.828+w.y,c.y));
  float fine=1.-smoothstep(.31,1.09,length(fwidth(a)));
  float frame=mix(.35,.93+.12*glazing,joints);
  float blinds=mix(1.,.44,smoothstep(.33+.52*seed,.38+.52*seed,c.y));
  diffuseColor.rgb*=mix(.88,frame*(.9+.15*blinds),fine)*(.88+.17*seed);
  vec3 suites=districtRoom(13.+27.*jasper+48.*stone,0.,.19+.055*jasper,glazing*joints);
  totalEmissiveRadiance+=evening*(suites+
    mix(vec3(.006,.011,.021),vec3(.004,.017,.014),jasper)*(1.-.82*stone));
`};
function skin(r,a,b,c,d,y,z,H,G,u,v,x,X,col){
  r.office.quad(pt(a,y),pt(b,z),pt(c,H),pt(d,G),linear(col),[[u,x],[v,x],[v,X],[u,X]]);
}
function pane(r,a,b,y,h,n,m,tone,offset=0,phase=0){
  skin(r,a,b,b,a,y,y,h,h,phase,phase+n,offset,offset+m,tone);
}
function strip(batch,a,b,y,h,H,G,col){
  batch.quad(pt(a,y),pt(b,h),pt(b,H),pt(a,G),linear(col));
}
function frameWall(k,p,q,Y,H,n,metal=alum){
  const f=frame(p,q);
  for(let i=0;i<=n;i++){
    k.beam(f(i*f.lengthM/n-.042),f(i*f.lengthM/n+.042),Y,.13,H-Y,metal);
  }
}
function revolving(k,r,p,x,v,radius,col){
  const y=.198,cap=3.55;
  k.block(circle(p(x,v),radius+.09,24),cap,.14,col);
  k.floor(circle(p(x,v),radius-.045,24),cap-.02,warm,k.lights);
  k.tube(p(x,v),p(x,v),y,cap,.063,col);
  for(const side of [-1,1]){
    for(let i=-4;i<4;i++){
      const at=t=>p(x+side*radius*Math.cos(t*.202),v+radius*Math.sin(t*.202));
      k.face(r.panes,at(i),at(i+1),y,cap-y,steel);
      k.beam(at(i),at(i+1),y,.085,.16,col);
    }
    for(const sign of [-1,1]){
      const a=p(x,v),b=p(x+side*radius*.68,v+sign*radius*.68);
      k.face(r.panes,a,b,y,cap-y,0x81a1ad);
      k.tube(b,b,y,cap,.023,col);
      k.beam(a,b,1.17,.06,.037,col);
    }
  }
  edges(circle(p(x,v),radius,12),(a,b)=>k.face(k.walls,a,b,.12,3.52,white));
}

// The central face widens towards the crown. The curved faces on its
// flanks are ruled between corresponding bays, leaving a narrow south tip
// at the lobby and a recessed strip between the two upper blades.
function onePlan(y){
  const t=Math.max(0,Math.min(1,(y-24)/221)),w=1.48+5.34*Math.pow(t,1.52);
  const side=s=>{
    const out=[o(s*w,-.56-2.1*t),o(s*(w+.29),-.18-2.1*t)];
    const arc=(from,mid,to,n)=>{
      for(let i=1;i<=n;i++){
        const a=i/n, [x,v]=mix(mix(from,mid,a),mix(mid,to,a),a);
        out.push(o(x*s,v));
      }
    };
    arc([w+.29,-.18-2.1*t],[17.9+2.6*t,-9.6],[28.39,-30.81],10);
    out.push(o(s*28.36,-36.91));
    arc([28.36,-36.91],[20.18,-53.53],[4.32,-66.54],10);
    return out;
  };
  return [...side(-1).reverse(),...side(1)];
}
const oneShell=onePlan(22);
function oneTower(k,r){
  const mid=oneShell.length/2-1;
  const bottom=i=>{
    const d=Math.min(Math.abs(i-mid),Math.abs(i-mid-1));
    return Math.max(9.1,26.32-1.72*Math.max(0,d-1));
  };
  // One Lujiazui has 47 storeys including the lobby. The sloping
  // fanlight clips the first office bank without shifting the rows above.
  const bands=[[24,35.55,1,6],[35.55,89.4,6,16],[89.4,143.25,16,26],
    [143.25,182.41,26,33],[182.41,221.57,33,41],[221.57,241.15,41,45],[241.15,251.35,45,47]];
  for(const [y,Y,m,n]of bands){
    const first=m===1;
    const A=onePlan(y),B=onePlan(Y);
    let run=0;
    edges(A,(a,b,i)=>{
      const l=(i+1)%A.length,d=Math.abs(i-mid);
      const z=first?bottom(i):y,g=first?bottom(l):y;
      const rise=i=>Math.abs(i-mid-.5)>1.4?0:2.85;
      const high=i=>Y+(n===47?rise(i):0);
      const count=i===mid?6:Math.max(.26,len(oneShell[i],oneShell[l])/1.48);
      const officeTone=d===0?0x799cb5:d===1?0x1d3f56:n>45?0x7298ab:0x407da2;
      if(first){
        const at=h=>1+5*(h-9.1)/(Y-9.1);
        r.office.quad(pt(a,z),pt(b,g),pt(B[l],high(l)),pt(B[i],high(i)),linear(officeTone),
          [[run,at(z)],[run+count,at(g)],[run+count,n],[run,n]]);
      }else skin(r,a,b,B[l],B[i],z,g,high(l),high(i),run,run+count,m,n,officeTone);
      if(d===0){
        const start=first?9.1:y;
        for(let h=m;h<n;h++){
          const H=start+(high(i)-start)*(h-m)/(n-m);
          if(H<z)continue;
          const t=(H-z)/(high(i)-z);
          k.beam(mix(a,B[i],t),mix(b,B[l],t),H,.23,.21,ink);
        }
      }
      if(d===1||d===12)k.tube(a,B[i],z,high(i),d===1?.098:.135,steel,k.solid,5);
      if(first&&d>1){
        strip(r.panes,a,b,.08,.08,g,z,0x87b1b9);
        k.tube(a,a,.12,z,.059,steel);
        k.tube(a,b,z,g,.097,steel);
        for(let row=4.5;row<Math.min(z,g);row+=3.08)k.beam(a,b,row,.07,.05,steel);
      }
      run+=count;
    });
  }
  const cap=onePlan(251.35);
  k.floor(cap,249.8,0x515c64,k.solid);
  k.block(o.rect(-12,-47,12,-19),249.75,2.51,0x71818a);
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    const q=o(6*s,-33+i*4.84);
    k.block(circle(q,1.78,12),252.26,.65,ink);
    k.tube(q,q,252.91,253.18,.42,steel);
  }
  for(const s of [-1,1]){
    k.tube(o(s*7.11,-2.27),o(s*7.11,-2.27),244.2,255.38,.15,alum);
    k.tube(o(s*7.11,-2.27),o(s*7.11,-2.27),255.38,255.61,.15,0xed413e,k.lights);
  }
  const mast=o(0,-31.2);
  k.tube(mast,mast,252.22,259.17,.39,steel);
  k.tube(mast,mast,259.17,oneTip-.23,.16,alum);
  k.tube(mast,mast,oneTip-.23,oneTip,.18,0xff4541,k.lights);
  for(const s of [-1,1])k.tube(o(4*s,-31.2),mast,252.25,259.24,.084,steel);
}

function oneLobby(k,r){
  k.floor(o.rect(-14.7,-19,14.7,.55),.191,0xe7dfd3);
  // The opaque office slab ends inside the curtain line. A dark setback
  // behind the upper fanlight keeps the lobby visible from the plaza.
  const wall=[o(-16,-15),o(-10,-8.8),o(-3.23,-4.15),o(3.23,-4.15),o(10,-8.8),o(16,-15)];
  k.floor([...wall,o(16,-19),o(-16,-19)],12.77,0x98afb1,r.wood);
  for(let i=1;i<wall.length;i++)k.face(r.mirror,wall[i-1],wall[i],12.78,13.6,0x547480);
  k.floor(oneShell,26.42,0x52616b,k.solid);
  k.floor(oneShell.slice(0,15).concat(oneShell.slice(-15)),9.09,0x3f525e,k.solid);
  // The trapezoid tilts back over the glass doors. The outer pair of
  // tapered mullions meet the blue curtain wall just below the south tip.
  const at=(s,t)=>o(s*(5.98-3.11*t),-.14-3.53*t);
  for(let side of [-1,1]){
    k.tube(at(side,0),at(side,1),.18,26.32,.137,alum);
    const edge=o(1.79*side,-.18);
    r.panes.tri(pt(at(side,1),26.32),pt(edge,26.32),pt(at(side,0),.18),linear(0x94acb2));
    k.tube(o(side*5.73,-.79),at(side,1),.18,26.2,.081,steel);
    r.screen(o(side*5.8,-1.24),o(side*4.1,-1.24),.19,3.97,2);
    revolving(k,r,o,side*2.92,-1.34,1.11,bronze);
    frameWall(k,o(side*1.66,-1.24),o(side*4.14,-1.24),.18,4.21,1);
    k.face(k.walls,o(side*6.13,.05),o(side*12.44,-4.8),.12,6,white);
    k.face(k.walls,o(side*12.44,-4.8),o(side*13.25,-15.34),.12,6,white);
  }
  const t=(4.23-.18)/(26.32-.18);
  k.block(o.rect(-5.7,-2.38,5.7,.45),4.12,.19,steel);
  for(let x=-5.48;x<=5.56;x+=.92)k.beam(o(x,-2.38),o(x,.56),4.04,.063,.112,alum);
  k.floor([at(-1,1),at(1,1),o(2.16,.01),o(-2.16,.01)],26.31,steel,k.solid);
  const pos=(u,v)=>mix(at(-1,v),at(1,v),u);
  for(let i=0;i<8;i++){
    const v=t+i*(1-t)/8,w=t+(i+1)*(1-t)/8,Y=.18+v*26.14,H=.18+w*26.14;
    r.panes.quad(pt(at(-1,v),Y),pt(at(1,v),Y),pt(at(1,w),H),pt(at(-1,w),H),linear(0x92a7ac));
    k.beam(at(-1,v),at(1,v),Y,.094,.064,steel);
    for(let x=1;x<=5;x++)k.tube(pos(x/6,v),pos(x/6,w),Y,H,.034,steel,k.solid,4);
  }
  for(let i=-6;i<=6;i++){
    k.beam(o(2*i,-15),o(2*i,-1.5),.193,.013,.006,0xb1a99a);
    if(i<6)k.beam(o(-13,-1.16*i-8),o(13,-1.16*i-8),.193,.018,.006,0xb1a99a);
  }
  for(const s of [-1,1]){
    // Rounded wood-lined core either side of the central reception.
    const core=circle(o(s*11.69,-15.04),4.49,28);
    k.block(core,.2,12.72,0xad835c,r.wood);
    edges(core,(a,b)=>{
      for(let y=.76;y<12.6;y+=.83)k.beam(a,b,y,.062,.04,0x6e482e);
      k.beam(a,b,2.78,.091,.52,ink);
      k.beam(a,b,3.38,.065,.04,warm);
    });
    k.tube(o(9.84*s,-9.6),o(9.84*s,-9.6),.18,12.84,.46,white);
    for(let i=0;i<5;i++){
      const u=s*(1.22+i*1.22);
      k.beam(o(u,-14.43),o(u,-12.41),.18,.21,1.02,steel);
      k.beam(o(u,-14.45),o(u,-12.4),1.2,.23,.11,ink);
      k.face(k.lights,o(u-.053,-12.392),o(u+.053,-12.392),1.12,.063,0x42ffc1);
    }
  }
  k.face(k.walls,o(-14,-12.13),o(14,-12.13),.16,6,white);
  k.face(r.wood,o(-14,-17),o(14,-17),.15,13.15,0x6d5541);
  k.sign(o(-4.2,-16.92),o(4.2,-16.92),3.31,1.15,1,white);
  k.sign(o(-3.93,-16.91),o(3.93,-16.91),2.67,.53,2,white);
  for(let y=4.89;y<12.79;y+=1.69)k.beam(o(-14,-16.89),o(14,-16.89),y,.12,.044,bronze);
  k.block(o.rect(-6,-15.95,6,-15.02),.18,1.08,ink,r.wood);
  for(let x=-11;x<=11;x+=2)k.tube(o(x,-11.5),o(x,-11.5),12.68,12.77,.17,warm,k.lights);
}


// The white stone wings climb from the south entrance to the taller
// service block on the north. A bowed leading edge frames the lobby.
function slopingWings(k,r){
  const high=([x,z])=>6.09-.281*o.local(x,z)[1];
  const back=oneRear.slice(0,7);
  for(let i=1;i<back.length;i++){
    const a=back[i-1],b=back[i],y=high(a),h=high(b);
    strip(k.solid,a,b,.12,.12,h,y,0xe4e2dd);
    const n=Math.ceil(len(a,b)/2.4);
    for(let m=1;m<n;m++){
      const p=mix(a,b,m/n);
      k.tube(p,p,.19,high(p),.045,steel,k.solid,4);
    }
    for(let y0=3;y0<Math.min(y,h)-1.5;y0+=4.1)k.beam(a,b,y0,.152,.87,steel);
    k.solid.tri(pt(a,y),pt(b,h),pt(o(0,-39),high(o(0,-39))),linear(0xdadbd8));
  }
  for(const side of [-1,1]){
    const nose=o(20.41*side,-10.84),corner=back[side<0?0:6],fold=o(11.61*side,-8.1),anchor=o(0,-39);
    const end=o(21.12*side,-11.93);
    const lip=t=>mix(mix(fold,o(side*15.28,-8.56),t),mix(o(side*15.28,-8.56),nose,t),t);
    const top=t=>7.26-3.14*t*t;
    for(let i=0;i<9;i++){
      const a=lip(i/9),b=lip((i+1)/9),y=top(i/9),h=top((i+1)/9);
      strip(r.panes,a,b,.14,.14,h,y,0x648597);
      strip(k.solid,a,b,y,h,h+.39,y+.39,white);
      k.tube(a,a,.16,y,.054,alum);
      k.beam(a,b,.18,.13,.57,steel);
      k.solid.tri(pt(a,y+.39),pt(b,h+.39),pt(corner,high(corner)),linear(0xebeae6));
      k.tube(a,corner,y+.4,high(corner),.027,0xb5b6b6,k.solid,4);
    }
    k.solid.tri(pt(fold,top(0)+.39),pt(corner,high(corner)),pt(anchor,high(anchor)),linear(0xe8e6de));
    const lipH=top(1)+.39,roof=high(corner);
    strip(k.solid,nose,corner,.15,.15,roof,lipH,0xdddcd8);
    for(let l=0;l<18;l++){
      const t=l/18,p=mix(nose,corner,t),y=lipH*(1-t)+roof*t;
      const inner=mix(o(side*11.61,-8.1),corner,t),h=(top(0)+.39)*(1-t)+roof*t;
      k.tube(p,inner,y+.021,h+.021,.023,0xc2c0bb,k.solid,4);
      k.tube(p,p,.36,y,.025,0xaaa9a5,k.solid,4);
    }
    k.face(r.wood,o(side*10,-16),o(side*24,-20),.14,11.25,0x796d5d);
    k.face(k.walls,nose,fold,.12,6,white);
    k.face(k.walls,fold,o(side*11.61,-5.1),.12,6,white);
    k.face(k.walls,nose,corner,.18,6,white);
    const x=side*21.55;
    k.block(o.rect(x-1.56,-12.23,x+1.56,-10.53),.17,2.83,white);
    for(const [id,y,H,L]of [[0,1.87,.58,.51],[1,1.28,.32,1.24],[2,.87,.22,1.21]])
      k.sign(o(x-L,-10.5),o(x+L,-10.5),y,H,id,ink);
    k.tube(end,end,.18,3.26,.16,alum);
  }
}

// The three faces curve outwards between vertical corner ribs. The side
// with the entrance has a straight section below the overhead tie rods.
function jadePlan(){
  const outline=[];
  function arc(start,bend,end,n){
    for(let a=0;a<n;a++){
      const t=a/n;
      outline.push(j(...mix(mix(start,bend,t),mix(bend,end,t),t)));
    }
  }
  arc([0,0],[20.14,10.3],[40.98,-.02],18);
  arc([40.98,-.02],[45.3,-22.7],[24.03,-50.36],24);
  outline.push(j(24.03,-50.36),j(19.43,-50.09));
  arc([15.37,-49.85],[-6.34,-25.4],[0,0],24);
  return outline;
}
const jadeShell=jadePlan();
function jasper(k,r){
  let run=0;
  edges(jadeShell,(a,b,i)=>{
    const n=len(a,b)/1.45;
    const crown=p=>{
      const [u,v]=j.local(...p);
      return 199.21+20.51*Math.max(0,1-Math.hypot(u,v)/31.38)+6.43*Math.max(0,1-Math.hypot(u-24,v+50)/29);
    };
    const low=crown(a),high=crown(b);
    const corner=[0,18,42,44].includes(i);
    const door=i>=5&&i<13;
    // 43 above ground. At the portal the lobby replaces three rows.
    // The two recessed strips between banks have no office windows.
    for(const [y,Y,z,N] of [[door?14.2:.21,78.59,door?73:70,door?14:17],[80.7,154.2,87,16],[156.33,198.24,103,10]]){
      pane(r,a,b,y,Y,n,N,i>=42&&i<=43?0x407272:0x449d93,z,run);
    }
    for(const y of [78.59,154.2]){
      const glass=i>=7&&i<11;
      k.face(glass?r.mirror:k.solid,a,b,y,glass?2.13:2.16,glass?0x4b8581:ink);
      for(const h of [y,y+2.06])k.beam(a,b,h,.19,.105,steel);
    }
    // Open silver truss over the green glass parapet.
    k.face(r.mirror,a,b,198.24,1.58,0x457b75);
    strip(r.mirror,a,b,199.82,199.82,high,low,0x52978d);
    const roofA=mix(a,j(20,-17),.014),roofB=mix(b,j(20,-17),.014);
    k.solid.tri(pt(roofA,low-.25),pt(roofB,high-.25),pt(j(18,-18),207.2),linear(0x97a6ae));
    k.tube(a,b,low,high,.27,white);
    k.tube(a,a,198.24,low,.116,alum);
    k.tube(a,b,199.38,high,.113,alum);
    if(corner||i%2===0)k.tube(a,a,.19,198.51,corner?.41:.057,corner?steel:0x8ea9a7,k.solid,5);
    run+=n;
  });
  k.floor(jadeShell,198.38,steel,k.solid);
  k.block(j.rect(11,-28,29,-10),198.39,4.87,0x6c8585);
  const ridge=j(1.12,-1.79);
  k.tube(ridge,ridge,198.38,jadeTip-.17,.37,alum);
  k.tube(ridge,ridge,jadeTip-.17,jadeTip,.15,0xe64737,k.lights);
  for(const side of [-1,1])k.tube(j(20.5+12*side,-15),ridge,198.38,jadeTip-.18,.17,white);
  k.tube(j(0,0),ridge,219.72,jadeTip-.18,.17,white);
  const center=20.48;
  // Lower commercial crescent wraps round the east and northeast faces.
  k.floor(jadeBase,15.03,0x8b9294,k.solid);
  edges(jadeBase,(a,b,i)=>{
    if(i<3)return;
    pane(r,a,b,.15,15.03,len(a,b)/1.36,3,0x558f95,70,i*7);
    k.beam(a,b,15,.39,.72,alum);
    for(let h=3.93;h<14.92;h+=.75)k.beam(a,b,h,.29,.19,0xc6c9cb);
    const off=frame(a,b);
    for(let s=.08;s<off.lengthM;s+=3.65){
      const x=off(s),tip=off(s,-2.1);
      k.tube(x,tip,15,17.4,.108,steel);
      k.beam(tip,off(Math.min(s+3.72,off.lengthM),-2.1),17.25,.32,.25,alum);
    }
  });
  const doorA=jadeShell[5],doorB=jadeShell[13];
  r.screen(doorA,doorB,.18,14.22,9,false,0x729f9e);
  k.face(r.mirror,j(9,2.8),j(32,2.8),.04,14.62,0x315753);
  k.block(j.rect(11.45,3.86,29.51,9.1),4.74,.39,alum);
  k.floor(j.rect(11.45,3.86,29.51,9.1),4.734,0x6d716c,k.solid);
  for(let x=-8;x<=8;x+=4){
    k.tube(j(center+x,9),j(center+x,4.2),5.02,9.56,.046,alum);
    k.beam(j(center+x,7.58),j(center+x,8.1),4.69,.17,.057,warm);
  }
  for(let x of [14.25,26.69])k.tube(j(x,5.21),j(x,5.21),.18,5.11,.21,white);
  for(let x of [16.52,20.48,24.44])revolving(k,r,j,x,5.06,1.54,steel);
  k.sign(j(15.08,8.47),j(26.16,8.47),6.19,1.09,3,white);
  k.sign(j(15.08,8.47),j(26.16,8.47),5.52,.53,4,white);
  k.sign(j(11.97,8.48),j(13.61,8.48),5.54,1.88,12,white);
  for(let u=12.12;u<26.27;u+=1.71)k.beam(j(u,8.26),j(u+.037,8.26),5.05,.034,2.03,steel);
}


// Height datum and proportional transitions from Mori's section drawing.
// The river-facing elevations have punched stone openings, dark corner
// strips and a central glazed channel that widens above the podium.
const corniceLevel=185.89;
const limestone=0xccb7aa,sill=0xd8c6b8,silver=0xdedcd6;
function archRoof(k,p,start,end,width,y,rise,depth,tone){
  const z=x=>y+rise*(1-x*x);
  for(let i=-10;i<10;i++){
    const a=i/10,b=a+.1;
    const A=p(width*a,start),B=p(width*b,start),C=p(width*b,end),D=p(width*a,end);
    k.solid.quad(pt(A,z(a)),pt(B,z(b)),pt(C,z(b)),pt(D,z(a)),linear(tone));
    for(const [l,r]of [[A,B],[D,C]])strip(k.solid,l,r,z(a)-depth,z(b)-depth,z(b),z(a),sill);
    k.tube(A,D,z(a),z(a),.045,steel,k.solid,4);
  }
}
function hangTower(k,r){
  const base=30.44,cornice=corniceLevel,cap=173.76;
  edges(hangBody,(a,b,s)=>{
    const f=frame(a,b),l=f.lengthM,at=(u,d=0)=>f(l/2+u,-d);
    // All four faces are traversed clockwise in map coordinates.
    k.face(k.stone,a,b,.03,base,limestone);
    k.face(k.solid,a,b,base,cornice-base,limestone);
    k.beam(a,b,base-.55,.98,.59,silver);
    k.beam(a,b,cornice-.38,.44,.39,sill);
    for(const side of [-1,1]){
      const x=t=>t*side;
      for(let col=0;col<6;col++){
        const v=2.08+col*3.27;
        pane(r,at(x(v),.073),at(x(v+2.02),.073),3.82,base-.73,1,6,0x53687b,160,col+s*14);
        k.beam(at(x(v-.34),.125),at(x(v-.24),.125),.1,.24,base-.71,sill);
      }
      for(let m=1;m<6;m++)k.beam(at(x(1.55),.12),at(x(l/2-.48),.12),3.53+m*4.29,.18,.47,limestone);
      pane(r,at(x(16.23),.1),at(x(l/2-.57),.1),base,cornice-.53,3,39,0x3c5068,161,15*s);
      for(const u of [16.08,l/2-.37])k.beam(at(x(u-.21),.27),at(x(u+.21),.27),base,.62,cornice-base,sill);
      for(let col=0;col<4;col++){
        const u=x(5.03+col*3.08);
        for(let m=0;m<36;m++){
          const y=base+.78+m*(cap-base)/36;
          pane(r,at(u-.85,.066),at(u+.85,.066),y,y+2.08,1,1,0x354a60,160+m,13*s+side*(col+4));
          k.beam(at(u-.944,.156),at(u+.944,.156),y-.104,.32,.153,sill);
        }
        pane(r,at(u-.87,.077),at(u+.87,.077),cap+.7,cornice-4.06,1,2,0x24384a,198,col*4);
      }
      for(const u of [3.45,9.56,15.8])k.beam(at(x(u-.11),.147),at(x(u+.11),.147),base,.28,cap-base,sill);
    }
    pane(r,at(-1.51,.13),at(1.51,.13),.21,base,2,7,0x414c5a,160);
    pane(r,at(-3.32,.16),at(3.32,.16),base,cornice-2.41,4,38,0x435669,161);
    for(let x=-4;x<4;x++){
      const point=i=>at(i*.87,.176),height=i=>181.72+1.74*(1-i*i/16);
      strip(r.mirror,point(x),point(x+1),179.45,179.45,height(x+1),height(x),0x536477);
      k.tube(point(x),point(x+1),height(x),height(x+1),.15,sill);
    }
  });
  const p=(x,v)=>h(12.43+x,v);
  k.floor(hangBody,cornice,steel,k.solid);
  // Both curved caps run from the Ring Road face to Jinzhou Street.
  for(const [w,near,far,y,top,rise] of [[16.52,-11.17,-54.91,cornice,190.81,5.79],[10.51,-17.22,-48.79,193.65,199.9,3.39]]){
    for(const v of [near,far]){
      const H=x=>top+rise*(1-x*x/100);
      for(let x=-10;x<10;x++){
        const A=p(x*w/10,v),B=p((x+1)*w/10,v);
        strip(k.solid,A,B,y,y,H(x+1),H(x),limestone);
        k.tube(A,A,y,H(x),.052,steel);
      }
    }
    for(const z of [-w,w])k.face(k.solid,p(z,near),p(z,far),y,top-y,limestone);
    archRoof(k,p,near+.23,far-.23,w,top,rise,.91,white);
  }
  for(let x of [-9.09,9.09])k.block(h.rect(12.43+x-1.46,-47.46,12.43+x+1.46,-18.47),193.3,hangTip-193.3,steel);
  for(const [v,direction] of [[-10.84,1],[-55.24,-1]]){
    const at=(u,y,offset=.35)=>pt(p(direction*u,v+direction*offset),y);
    k.sign(p(-3.1*direction,v+direction*.33),p(7.6*direction,v+direction*.33),186.89,4.06,7,0x181c21);
    const D=(x,y)=>at(x-6.8,189+y);
    k.solid.tri(D(-2.45,-1.74),D(0,2.07),D(2.45,-1.74),linear(0xb32d37));
    k.lights.tri(D(-.78,-.83),D(0,.9),D(.78,-.83),linear(white));
  }
}

function hangLobby(k,r){
  const x=10.32,p=(u,v)=>h(x+u,v);
  for(const wing of [hangNorth,hangSouth]){
    edges(wing,(a,b,i)=>{
      if(wing===hangSouth&&i===5)return;
      k.face(k.stone,a,b,.1,hangSkirt-.1,limestone);
      const f=frame(a,b),n=Math.ceil(f.lengthM/2.5);
      for(let u=0;u<n;u++){
        const left=f(f.lengthM*(u+.11)/n),right=f(f.lengthM*(u+.89)/n);
        const off=.07;
        const v=f(f.lengthM*(u+.11)/n,off),w=f(f.lengthM*(u+.89)/n,off);
        pane(r,v,w,.71,3.59,2,1,0x566576,160,u);
        pane(r,v,w,4.64,10.05,2,2,0x768796,161,u);
        k.beam(left,right,4.09,.4,.18,sill);
      }
      k.beam(a,b,10.81,.36,.52,sill);
    });
    k.floor(wing,hangSkirt,steel,k.solid);
  }
  // Circular lights on the low stone walls, separate from the
  // rectangular office lights above the eighth-floor belt.
  for(const [u,z] of [[-16.1,-26.65],[-11.9,-26.65],[32.6,.45],[51.14,.45]]){
    const dot=(a,y)=>pt(h(u+a,z+.21),7.61+y);
    for(let i=0;i<32;i++){
      const t=Math.PI*i/16,v=t+Math.PI/16;
      const edge=(q,a)=>dot(q*Math.cos(a),q*Math.sin(a));
      k.solid.quad(edge(2.27,t),edge(2.27,v),edge(1.82,v),edge(1.82,t),linear(sill));
      r.mirror.tri(dot(0,0),edge(1.82,t),edge(1.82,v),linear(0x5d8493));
    }
    k.beam(h(u-1.81,z+.28),h(u+1.81,z+.28),7.54,.065,.092,alum);
    k.beam(h(u-.041,z+.28),h(u+.041,z+.28),5.8,.085,3.62,alum);
  }
  for(let u of [-24,-20,-16,-12,12,16,20,24]){
    k.block(h.rect(37.31,-29+u*.53,50.54,-27.52+u*.53),hangSkirt,.53,0xc9cdce);
  }
  k.floor(h.rect(.02,-10.82,20.63,1.09),.197,0xe7dfd1);
  k.floor(h.rect(.05,-10.82,20.62,-4.44),12.23,white,r.wood);
  // Arched fanlight, V-shaped brace, and six stainless-steel door pairs.
  const arch=t=>12.54+2.68*(1-t*t);
  archRoof(k,p,1.78,-9.74,8.17,12.59,2.73,.47,silver);
  for(let i=-8;i<8;i++){
    const a=p(i,0),b=p(i+1,0);
    strip(r.panes,a,b,4.1,4.1,arch((i+1)/8),arch(i/8),0x87a4af);
    k.tube(a,a,4.1,arch(i/8),.049,steel);
    strip(r.mirror,p(i,-9.52),p(i+1,-9.52),10.91,10.91,arch((i+1)/8),arch(i/8),0x5e727d);
  }
  for(let y=4.55;y<=12.37;y+=1.38)k.beam(p(-10.25,-.02),p(10.25,-.02),y,.136,.086,alum);
  for(let s of [-1,1]){
    k.tube(p(0,.18),p(5.68*s,.18),4.57,13.88,.145,alum,r.wood);
    const c=p(8.09*s,-1.09);
    k.tube(c,c,.18,12.74,.64,white,k.solid,16);
    r.screen(p(5.67*s,0),p(10.33*s,0),.19,3.93,3);
    r.screen(p(8*s,0),p(10.33*s,0),4.12,7.17,3);
    k.face(k.walls,p(10.25*s,.09),p(10.25*s,-10.72),.12,6,white);
    k.face(k.walls,p(5.68*s,0),p(1.98*s,0),.19,4,white);
    k.face(r.wood,p(10.22*s,-.02),p(10.22*s,-10.75),.14,11.14,0xe0cfbe);
    for(const u of [4.69,7.14]){
      const column=p(u*s,-8.38);
      k.tube(column,column,.18,12.34,.61,white,k.solid,12);
    }
    for(let v=1;v<8;v++)k.face(k.lights,p(2.16*s,-v),p(9.33*s,-v),11.2,.071,0xfff4dc);
  }
  k.solid.tri(pt(p(0,.31),4.49),pt(p(-.86,.31),6.02),pt(p(.86,.31),6.02),linear(white));
  k.block(h.rect(1.13,-1.52,19.51,2.37),3.96,.96,silver);
  k.face(k.lights,p(-9.19,2.38),p(9.19,2.38),3.99,.89,0xe2dfd4);
  for(const s of [-1,1]){
    for(let x=.7;x<9;x+=1.13)k.tube(p(x*s,1.14),p(x*s,1.14),3.899,3.934,.103,0xfff7db,k.lights);
    k.tube(p(8.12*s,-1.23),p(8.12*s,-1.23),.167,11.9,.648,0xe9dbbd,r.wood,14);
  }
  k.sign(p(-6.23,2.405),p(-1.34,2.405),4.11,.66,5,ink);
  k.sign(p(-.91,2.405),p(6.23,2.405),4.15,.56,6,ink);
  k.floor(h.rect(1.12,-1.5,19.52,2.36),3.946,0x77766c,k.solid);
  for(let u=-6;u<=6;u++){
    if(Math.abs(u)>=2)k.tube(p(u*.946,.1),p(u*.946,.1),.19,3.91,.062,alum,k.solid,5);
    if(u===6)break;
    const a=p(u*.946,.07),b=p((u+1)*.946,.07);
    if(u< -2||u>=2)k.face(r.panes,a,b,.21,3.61,0x9fb2b6);
    k.beam(a,b,3.36,.13,.39,alum);
    if(u%2===0)k.face(k.lights,p((u+.91)*.946,.16),p((u+1.09)*.946,.16),3.49,.108,0xef5154);
  }
  k.face(r.wood,p(-10.28,-10.25),p(10.28,-10.25),.18,12.1,0xab998a);
  for(let u of [-8.5,-5.65,-2.8,2.8,5.65,8.5]){
    k.beam(p(u,-10.18),p(u+.04,-10.18),.21,.11,10,0x6d625c);
    k.face(k.lights,p(u-.87,-10.08),p(u+.87,-10.08),6.78,.139,0xffedcd);
  }
  // Leave a slot to the landing between the two gallery balustrades.
  // The fixed escalators at the back mark the public extent of the lobby.
  for(const s of [-1,1]){
    const lo=s<0?1.36:12.28,hi=s<0?8.36:19.31;
    k.block(h.rect(lo,-10.49,hi,-7.74),3.21,.61,white,r.wood);
    for(let n=0;n<2;n++){
      const top=3.82+n*1.03;
      k.beam(p(1.96*s,-7.74),p(8.96*s,-7.74),top,.133,.09,n?bronze:alum);
    }
    k.face(r.panes,p(1.96*s,-7.74),p(8.96*s,-7.74),3.89,1,0x71949b);
    for(let n=0;n<5;n++){
      const u=(1.96+n*1.75)*s;
      k.tube(p(u,-7.74),p(u,-7.74),3.87,4.91,.035,steel);
      k.beam(p(u-.272,-7.79),p(u+.272,-7.79),3.17,.087,.041,0xffd58c);
    }
    for(const u of [2.6,5.1,7.6]){
      k.face(r.mirror,p(u*s-.91,-10.14),p(u*s+.91,-10.14),.19,2.65,0x6a6965);
      k.beam(p(u*s,-10.1),p(u*s+.03,-10.1),.2,.042,2.61,steel);
    }
    for(let i=0;i<16;i++){
      const z=-4.58-i*.365;
      k.beam(p(.15*s,z),p(1.55*s,z),.185+i*.224,.375,.235,0x505b5d);
      k.beam(p(.15*s,z+.17),p(1.55*s,z+.17),.414+i*.224,.029,.028,alum);
    }
    for(let u of [.09,1.61]){
      const a=p(s*u,-4.39),b=p(s*u,-10.16);
      strip(r.panes,a,b,.24,3.87,4.92,1.24,0x739493);
      k.tube(a,b,1.26,4.94,.062,ink);
    }
  }
  k.face(k.walls,p(-1.78,-4.25),p(1.78,-4.25),.17,3.91,white);
  for(let i=-6;i<=6;i++)k.beam(p(i*1.52,-10.46),p(i*1.52,0),.199,.018,.003,0xb1ad9f);
  for(let v=1;v<7;v++)k.beam(p(-10.24,-v*1.52),p(10.24,-v*1.52),.199,.018,.003,0xb1ad9f);
}

export function yincheng(k,night){
  const r=publicRoom(k,facade);
  oneTower(k,r);
  oneLobby(k,r);
  slopingWings(k,r);
  jasper(k,r);
  hangTower(k,r);
  hangLobby(k,r);
  const planting=eastStreets(k,r);
  const model=r.install(k.finish(night,false),night,o(0,0),21);
  model.buildings=[
    {ring:oneShell,height:251.35,base:26.32},{ring:oneRear,height:17,base:0},
    {ring:jadeShell,height:198.38,base:0},{ring:jadeBase,height:15.03,base:0},
    {ring:hangBody,height:corniceLevel,base:0},{ring:hangNorth,height:hangSkirt,base:0},
    {ring:hangSouth,height:hangSkirt,base:10.94},
    {ring:h.rect(-5.58,-10.74,.03,-5.99),height:hangSkirt,base:0},
    {ring:h.rect(20.6,-26.65,55.57,-5.47),height:hangSkirt,base:0},
    {ring:h.rect(25.32,-5.4,55.57,.44),height:hangSkirt,base:0},
    {ring:h.rect(34.28,-44.21,62.44,-10.81),height:hangSkirt,base:0}];
  const light=planting.install(model),phase=model.setNight;
  model.setNight=on=>{phase(on);light(on)};
  model.setNight(night);
  return model;
}

