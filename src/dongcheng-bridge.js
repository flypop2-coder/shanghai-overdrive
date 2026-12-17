import {CatmullRomCurve3,Vector3} from 'three';
import {linear} from './city-geometry.js';
import {circle,extendPath,frame,len,mix,pt} from './pujiang-detail.js';
import {parkBypass,parkToe,eastToe,spanY,highRoute} from './dongcheng-site.js';

const half=1.94,granite=0xb6afa0,steel=0xc0c6c4,shadow=0x566464,edge=0x929890,cream=0xe2dfce;
const footY=.181,treads=39,rise=(spanY-footY)/treads;
function fence(k,a,b,y,h){
  k.walls.quad(pt(a,y-.18),pt(b,h-.18),pt(b,h+1.22),pt(a,y+1.22));
  const n=Math.max(1,Math.round(len(a,b)/1.64));
  for(let j=0;j<n;j++){
    const p=mix(a,b,j/n),q=mix(a,b,(j+1)/n),Y=y+(h-y)*j/n,H=y+(h-y)*(j+1)/n;
    k.tube(p,p,Y-.04,Y+1.17,.048,steel);
    for(let i=1;i<8;i++){
      const u=mix(p,q,i/8),height=Y+(H-Y)*i/8;
      k.tube(u,u,height+.24,height+1.012,.014,steel);
    }
  }
  for(const z of [.232,1.013,1.185])k.tube(a,b,y+z,h+z,z>1.1?.062:.033,steel);
  k.solid.quad(pt(a,y-.067),pt(b,h-.067),pt(b,h+.154),pt(a,y+.154),linear(edge));
  k.lights.quad(pt(a,y+.128),pt(b,h+.128),pt(b,h+.165),pt(a,y+.165),linear(0xffe7bf));
}

// The two stair footprints are unequal. Fit the runs and their rest landings
// independently, using the identical upper edge as the first deck cross-section.
function stairs(k,toe,target,park){
  const line=frame(toe,target),top=line.lengthM-(park?3.98:1.65);
  const rest=park?2.08:1.63,depth=(top-2*rest-.44)/treads;
  const tread=(s,t,y,h,step)=>{
    const a=line(s,half),b=line(s,-half),c=line(t,-half),d=line(t,half);
    k.floor([a,b,c,d],h,step?granite:cream);
    if(step){
      k.face(k.solid,a,b,y-.016,h-y+.016,edge);
      k.beam(line(s+.052,half),line(s+.052,-half),h,.06,.012,cream);
      for(let i of [1,2])k.beam(line(s+.08+.049*i,half-.12),line(s+.08+.049*i,-half+.12),h,.016,.009,shadow);
    }
    for(const u of [half,-half]){
      const a=line(s,u),b=line(t,u);
      k.solid.quad(pt(a,y-.42),pt(b,h-.42),pt(b,h),pt(a,h),linear(edge));
    }
  };
  function flight(s,t,y,Y){
    const a=line(s,half),b=line(s,-half),c=line(t,-half),d=line(t,half);
    k.solid.quad(pt(a,y-.42),pt(b,y-.42),pt(c,Y-.42),pt(d,Y-.42),linear(shadow));
    for(const u of [half,-half]){
      fence(k,line(s,u),line(t,u),y,Y);
      k.tube(line(s,u),line(t,u),y-.29,Y-.29,.137,steel);
      k.tube(line(s,.9*u),line(t,.9*u),y+.89,Y+.89,.047,steel);
      for(let z=.66;z<t-s;z+=1.56){
        const h=y+(Y-y)*z/(t-s);
        k.tube(line(s+z,u),line(s+z,.9*u),h+.81,h+.89,.023,edge);
      }
    }
  }
  for(let level=0;level<3;level++){
    const s=.44+level*(13*depth+rest),y=footY+13*level*rise;
    for(let j=0;j<13;j++)tread(s+j*depth,s+(j+1)*depth,y+j*rise,y+(j+1)*rise,true);
    const t=s+13*depth,Y=y+13*rise;
    flight(s,t,y,Y);
    if(level<2){
      tread(t,t+rest,Y,Y,false);flight(t,t+rest,Y,Y);
      for(const u of [-1.37,1.37]){
        const p=line(t+rest/2,u);
        k.tube(p,p,.08,Y-.36,.215,edge);
        k.tube(p,p,.085,.44,.32,shadow);
      }
      k.face(k.walls,line(t+rest/2,-1.55),line(t+rest/2,1.55),.08,Y-.67,shadow);
    }
  }
  for(let sign of [-1,1]){
    const u=sign*half;
    k.tube(line(-.31,u),line(-.31,u),.07,1.374,.072,steel);
    k.tube(line(-.31,u),line(.44,u),1.374,1.374,.065,steel);
    k.tube(line(top,u),line(top,u),spanY,spanY+1.18,.051,steel);
  }
  k.floor([line(-2.13,-2.06),line(.46,-2.06),line(.46,2.06),line(-2.13,2.06)],footY,granite);
  for(let a=0;a<5;a++)k.beam(line(-.53-a*.107,-1.72),line(-.53-a*.107,1.72),.189,.066,.013,0xd9b66a);
  return line(top);
}

export function dongchengBridge(k){
  const A=stairs(k,parkToe,highRoute[0],true),B=stairs(k,eastToe,highRoute.at(-1),false);
  const curve=new CatmullRomCurve3(highRoute.map(([x,z])=>new Vector3(x,0,z)));
  const arc=curve.getPoints(25).map(v=>[v.x,v.z]);
  const path=[A,...arc,B];
  const ends=k.ribbon(path,half*2,spanY,0xd1cbbf);
  k.ribbon(path,half*2,spanY-.84,0x7b8683,k.solid);
  // Rail and soffit follow the same mitres, including the sharp park turn.
  for(let i=1;i<ends.length;i++){
    const a=ends[i-1],b=ends[i];
    for(let key of ['left','right']){
      const p=a[key],q=b[key];
      fence(k,p,q,spanY,spanY);
      k.face(k.solid,p,q,spanY-.84,.78,0xb2baba);
      k.beam(p,q,spanY-.85,.108,.12,shadow);
      k.beam(p,q,spanY-.23,.082,.11,cream);
    }
    for(const u of [.18,.82]){
      const p=mix(a.left,a.right,u),q=mix(b.left,b.right,u);
      k.beam(p,q,spanY-.975,.212,.16,shadow);
      k.beam(p,q,spanY,.064,.009,0x8a8a82);
    }
    k.beam(b.left,b.right,spanY,.021,.008,0x918a78);
    if(i>1&&i%4===1)k.tube(mix(b.left,b.right,.29),mix(b.left,b.right,.71),spanY-.872,spanY-.872,.034,0xffebb5,k.lights);
  }
  // No piers on the four closely-spaced carriageways or the descending
  // Xinjian ramp. The western footpath runs underneath the outer elbow.
  for(let p of [[672.1,-1620.43],[721.91,-1629.88],[734.31,-1636.52]]){
    const leg=frame(p,[p[0]+.42,p[1]+.88]);
    k.tube(p,p,.085,.43,.86,edge,k.solid,20);
    k.tube(p,p,.39,4.46,.575,0xa6aba5,k.solid,18);
    for(let s of [-1,1])k.tube(p,leg(1.1*s),3.96,5.56,.38,edge,k.solid,10);
    k.beam(leg(-1.58),leg(1.58),5.37,.92,.31,edge);
    k.block(circle(p,.62,14),.08,2.46,shadow,k.walls);
  }
  k.ribbon(extendPath([[641.2,-1640.8],[653.1,-1645.8],[659.7,-1646.1],parkToe]),4.15,.154,granite);
  k.ribbon(extendPath(parkBypass),2.28,.14,granite);
}
