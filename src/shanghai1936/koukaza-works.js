import * as T from 'three';
import {angle,basins,uv,waters,ellipse} from './koukaza-park.js';
import {random} from './network.js';
import {kit,finish} from './nanking-street.js';
import {birdhouse,waterfowl} from './koukaza-birds.js';
import {bench,globe} from './garden-works.js';
import {resident,gait} from './citizens.js';
const pi=Math.PI,tau=2*pi,both=[-1,1];
const lip=0xddcdaa,stone=0xb1a38a,iron=0x233c36,grass=0x455f35,wood=0x633823,
 bronze=0x876533,brass=0xfad582,amber=0xeda745,ivory=0xffedbb,glass=0x75908b,roof=0x364d48;
function hedge(h,path,height=.469,breadth=.721,color=grass){
 for(let j=2;j<path.length;j+=2){
  const x=path[j-2],z=path[j-1],X=path[j],Z=path[j+1];
  const l=Math.hypot(x-X,z-Z);
  h.box((X+x)/2,height*.5-.051,(Z+z)/2,l+.134,height,breadth,color,'paint',Math.atan2(z-Z,X-x));
 }
}
function gardens(h,rng){
 const b=h.box;
 function bud(u,v,H,c,d){
  h.ball(u,H,v,d*1.78,d*1.381,d*1.78,rng()>.54?0x304e32:0x476539,'paint',6);
  h.ball(u+d*.417,H+d*1.012,v,d*.994,d*.684,d*.972,c,'paint',6);
 }
 // Four curving panels leave a cross walk and circular aisle.
 for(const s of both)for(const t of both){
  for(const m of [.7,.883]){
   const q=[];
   for(let j=0;j<23;j++){
    const a=.182+1.207*j/22;
    q.push(43+s*24.9*m*Math.cos(a),78+t*36.1*m*Math.sin(a));
   }
   hedge(h,q,.411,.589,0x314f32);
  }
  for(let j=0;j<91;j++){
   const a=.16+1.224*(j%30)/29,r=.744+.053*Math.floor(j/30);
   const x=43+s*24.9*r*Math.cos(a),z=78+t*36.1*r*Math.sin(a);
   bud(x,z,.419+rng()*.113,[0xb4364b,0xe58b67,0x963047,0xf1c997][(s+t+3+j%2)%4],.308);
  }
  for(let i=0;i<2;i++){
   const x=43+s*(8+i*3.689),z=78+t*(12-i*4.114);
   h.cyl(x,.137,z,3.281,.328,0x354c2e,'paint',18);
   h.cyl(x,.296,z,2.706,.178,0x806547,'paint',18);
   for(let k=0;k<19;k++)bud(x+2.05*Math.cos(tau*k/19),z+2.05*Math.sin(tau*k/19),.608,k%3?0xc54040:0xe8896d,.269);
   h.cyl(x,1.03,z,.733,1.639,iron,'paint',10,.084);
  }
 }
 // Three inset courses mark the change of level at the parterre.
 for(const x of [104,170])for(const s of both){
  const z=139+s*9.727;
  b(x,-.043,z,32.17,.063,14.61,0x5a5432);
  for(const t of both)for(let j=0;j<3;j++){
   b(x+t*(15.73-.31*j),.201-j*.094,z,.326,.489-.172*j,13.997,j===0?lip:stone);
   b(x,.201-j*.094,z+t*(7.048-.315*j),31.764-j*.611,.488-.172*j,.316,j?stone:lip);
  }
  hedge(h,[x-14.03,z-5.504,x+14.03,z-5.504,x+14.03,z+5.504,x-14.03,z+5.504,x-14.03,z-5.504],.534,.63,0x284c2e);
  for(const m of [-1,1]){
   const u=x+m*6.195;
   hedge(h,ellipse(u,z,6.13,4.035,20),.417,.572);
   for(let i=0;i<49;i++){
    const a=tau*i/49,d=2.189+1.003*Math.cos(4*a);
    bud(u+1.51*d*Math.sin(a),z+d*Math.cos(a),.29,i%4?0xaf3344:0xf6d381,.293);
   }
   h.cyl(u,.098,z,1.057,.258,0x65823f,'paint',12);
   for(let i=0;i<10;i++)bud(u+.827*Math.cos(i*pi/5),z+.827*Math.sin(i*pi/5),.368,0xf4e1b1,.248);
  }
  for(const j of both)for(const k of both){
   const u=x+j*13.226,v=z+k*4.651;
   h.cyl(u,.829,v,.674,1.807,0x305133,'paint',9,.215);
   h.ball(u,1.775,v,.472,.374,.483,grass,'paint',8);
  }
 }
 for(const s of both){
  const z=139+s*15.994;
  hedge(h,ellipse(137,z,11.469,1.924,32),.421,.56);
  for(let j=-14;j<=14;j++)bud(137+j*.69,z,.333,j%2?0xe6ad47:0xd64b3b,.384);
 }
 // French lawn and its central jet, with sloping borders on the diagonals.
 for(const s of both)for(const t of both){
  const u=137+47.9*s,v=80.46+22.489*t;
  hedge(h,[u,v-.81*t,137+9.474*s,80.46+4.716*t],.352,.432,0x315133);
  for(let j=0;j<5;j++)h.ball(137+s*(8.534+7.78*j),.284,80.46+19.73*t,.752,.621,.764,0x365437,'paint',8);
 }
}
function fountain(h,x,z,r,night,tower,spray){
 const b=h.box;
 h.cyl(x,.061,z,r+.386,.231,stone,'paint',48);
 h.cyl(x,.246,z,r+.124,.271,lip,'paint',48);
 h.cyl(x,.394,z,r-.219,.057,night?0x364e4b:0x67918a,'paint',48);
 for(let i=0;i<48;i++){
  const a=tau*i/48;
  b(x+r*Math.sin(a),.443,z+r*Math.cos(a),2*r*Math.tan(pi/48)-.011,.173,.419,i%5?lip:stone,'paint',a);
 }
 if(tower){
  const palette=[0xff915e,0xe6c775,0x7fc7c8,0xeaa2bb,0xd3c283];
  // The 1947 account describes a polychrome glass tower, lit from
  // inside at night, with water from the top cascading over the glass.
  for(let j=0;j<5;j++){
   const radius=2.318-.346*j,y=.423+j*.866;
   h.cyl(x,y+.419,z,radius,.872,0x485753,'paint',12);
   for(let k=0;k<12;k++){
    const a=tau*(k+.5)/12,X=Math.sin(a),Z=Math.cos(a);
    b(x+X*(radius*.966+.018),y+.497,z+Z*(radius*.966+.018),radius*.487,.618,.044,night?palette[(j+k)%5]:[0x91a99c,0xa3bcb1,0xbfad90][(k+j)%3],night?'glow':'paint',a);
   }
   h.cyl(x,y+.131,z,radius+.124,.216,0x817864,'paint',12);
   h.cyl(x,y+.818,z,radius+.099,.104,lip,'paint',12);
  }
  h.ball(x,4.806,z,.284,.368,.284,night?ivory:glass,night?'glow':'paint');
 }else{
  h.cyl(x,.827,z,.468,.886,stone,'paint',12,.261);
  h.cyl(x,1.228,z,.291,.316,lip,'paint',18,.913);
 }
 const count=tower?20:9;
 for(let i=0;i<count;i++){
  const a=tau*i/count;
  const height=tower?4.951:1.433,reach=tower?(i%2?.9:4.966):r*.698,apex=tower?(i%2?1.516:3.228):2.23;
  const point=t=>{
   const d=.107+t*reach;
   return [x+d*Math.sin(a),height+(apex*t-(height-.442+apex)*t*t),z+d*Math.cos(a)];
  };
  for(let j=0;j<8;j++)h.rod(point(j/12),point((j+1)/12),.027,night?0xb3c2c3:0xb4d6ce,'paint',4);
  for(let j=0;j<24;j++)spray.push([x,z,a,height,reach,apex,j/24+.213*i]);
 }
}
// The particles share a single draw and a clock uniform. No per-drop
// object or CPU position buffer update, including when seen from above.
function sprayCloud(data,night){
 const geo=new T.BufferGeometry(),velocity=[],pos=[],time={value:0};
 for(const [x,z,a,h,r,k,t] of data){
  pos.push(x,h,z);
  velocity.push(Math.sin(a)*r,Math.cos(a)*r,k,t);
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('flight',new T.Float32BufferAttribute(velocity,4));
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time},
  vertexShader:`
   attribute vec4 flight;
   uniform float time;
   varying float alpha;
   void main(){
    float t=fract(time*sqrt(4.905/(position.y+flight.z-.442))+flight.w);
    vec3 p=position;
    p.xz+=flight.xy*t+normalize(flight.xy)*.107;
    p.y+=t*(flight.z-(position.y-.442+flight.z)*t);
    vec4 eye=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(53./max(1.,-eye.z),1.,5.);
    alpha=smoothstep(.16,.78,t)*(1.-smoothstep(78.,143.,-eye.z));
   }`,
  fragmentShader:`
   varying float alpha;
   void main(){
    float d=length(gl_PointCoord-.5);
    gl_FragColor=vec4(${night?'0.65,0.79,0.85':'0.94,0.97,1.0'},alpha*(1.-smoothstep(.22,.5,d))*.86);
   }`
 });
 const object=new T.Points(geo,mat);
 geo.computeBoundingSphere();geo.boundingSphere.radius+=12;
 return {object,time};
}
function pavilion(h,x,z,r,night,band=false){
 const y=band?.665:.219,H=band?4.605:3.093,n=8;
 for(let i=0;i<(band?4:2);i++)h.cyl(x,y-.062-i*.165,z,r-i*-.178,.19,stone,'paint',n);
 const pt=(i,d,Y)=>[x+d*Math.sin(i*pi/4),Y,z+d*Math.cos(i*pi/4)];
 for(let i=0;i<n;i++){
  const d=r-.271;
  h.rod(pt(i,d,y),pt(i,d,H),band?.101:.071,iron,'paint',8);
  for(const t of [y+.141,H-.276,H-.079])h.cyl(...pt(i,d,t),.167,.148,amber,'paint',8);
  for(const t of [-1,1])h.rod(pt(i,d,H-.794),pt(i+.396*t,d-.13,H),.044,iron);
  if(i!==5&&i!==6){
   for(const v of [.161,1.017])h.rod(pt(i,d,y+v),pt(i+1,d,y+v),.042,iron);
   const a=pt(i,d,0),b=pt(i+1,d,0);
   for(let j=1;j<=9;j++){
    const u=a[0]+j*(b[0]-a[0])/10,v=a[2]+j*(b[2]-a[2])/10;
    h.cyl(u,y+.581,v,.023,.817,iron,'paint',5);
   }
  }
  h.rod(pt(i,r+.7,H+.194),pt(i+1,r+.7,H+.194),.114,iron);
  h.rod(pt(i,r+.7,H+.227),pt(i,.324,H+r*.476),.062,0x817349);
 }
 h.cyl(x,H+.213,z,r+.723,.283,iron,'paint',n);
 h.cyl(x,H+.116+r*.235,z,r+.806,r*.529,roof,'paint',n,.133);
 h.ball(x,H+r*.532,z,.146,.192,.146,amber,'paint',8);
 h.ball(x,H-.496,z,.241,.317,.241,night?ivory:stone,night?'glow':'paint');
 if(!band)return;
 for(let j=0;j<6;j++){
  const a=j*pi/3,b=Math.sin(a)*2.191,c=Math.cos(a)*2.191;
  h.cyl(x+b,y+.27,z+c,.036,.49,iron);
  h.cyl(x+b,y+.523,z+c,.281,.085,wood);
  h.cyl(x+b*.71,y+.571,z+c*.71,.023,1.184,iron);
  h.box(x+b*.71,y+1.138,z+c*.71,.582,.396,.051,wood,'paint',a);
  for(const s of both)h.box(x+b*.688+s*.127*Math.cos(a),y+1.164,z+c*.688-s*.127*Math.sin(a),.238,.339,.014,ivory,'paint',a);
 }
}
function lakeGarden(h,rng,night){
 const b=h.box;
 // Water is supplied by the city's water material at the measured
 // bank, including the winding outflow. No flat second surface.
 for(let i=0;i<74;i++){
  const a=rng()*pi*2,k=rng()*3.648,y=4.2-k*.987;
  const u=16.984+Math.sin(a)*k,v=254.521+Math.cos(a)*k+2.8;
  h.ball(u,y*.373,v,.71+rng(),y*.824,1.221,i%3?0x6c6755:0x958975,'paint',7);
 }
 for(let j=0;j<42;j++){
  const a=j*.159,u=28.841+10.45*Math.cos(a),v=245+5.1*Math.sin(a);
  h.cyl(u,.018+Math.sin(j)*.022,v,.273+rng()*.31,.043,j%2?0x56733a:0x426540,'paint',8);
  if(j%6)continue;
  h.cyl(u,.22,v,.018,.39,grass,'paint',5);
  for(let i=0;i<7;i++)h.ball(u+.091*Math.cos(i),.391+.04*Math.sin(i),v+.091*Math.sin(i),.081,.116,.081,0xddafa2,'paint',6);
 }
 for(let j=0;j<21;j++){
  const d=(j-10)*.061;
  for(let k=0;k<9;k++){
   const pt=i=>[16.094+d*1.141,3.672-.0443*i*i,253-i*.592+Math.sin(j)*.144];
   h.rod(pt(k),pt(k+1),.036,j%2?0x9cbbac:0x94a59b,'paint',4);
  }
 }
 // Rock borders are irregular and kept well below the garden vistas.
 for(const p of waters)for(let i=0;i<p.length;i+=2){
  const a=uv(p[i],p[i+1]);
  h.ball(a[0],.043,a[1],.521+rng()*.447,.211+rng()*.335,.433+rng()*.496,i%3?0x857862:0x767865,'paint',7);
 }
 // Nursery, glazed ridge and work tables on the west of the terrace.
 const x=46,z=185.5;
 b(x,1.303,z,8.421,2.826,5.341,glass);
 for(const s of both){
  for(let j=-6;j<=6;j++){
   b(x+j*.677,1.381,z+s*2.71,.084,2.821,.094,iron);
   h.rod([x+j*.677,2.738,z+s*2.712],[x+j*.677,4.491,z],.047,iron);
  }
  b(x,.324,z+s*2.654,8.577,.76,.193,stone);
  for(const y of [2.021,2.716])b(x,y,z+s*2.681,8.643,.085,.108,iron);
  h.quad([x-4.309,2.709,z+s*2.694],[x+4.309,2.709,z+s*2.694],[x+4.309,4.467,z],[x-4.309,4.467,z],0x678079);
  h.quad([x+s*4.212,2.683,z-2.694],[x+s*4.212,2.683,z+2.694],[x+s*4.212,4.474,z],[x+s*4.212,4.474,z],0x819692);
 }
 b(x,4.491,z,8.864,.127,.17,iron);
 b(x,1.132,z+2.767,1.257,2.348,.117,wood);
 b(x,1.433,z+2.844,1.064,1.323,.052,night?amber:0x2e484a,night?'glow':'paint');
}
function vallon(h){
 const x=20,z=101,b=h.box;
 for(const [y,w,t] of [[.121,2.913,.327],[.384,2.531,.212],[.633,2.201,.287],[1.638,1.913,1.846],[2.631,2.17,.191],[2.834,1.651,.218]]){
  b(x,y,z,w,t,w,lip);
 }
 h.cyl(x,4.134,z,.754,2.434,lip,'paint',4,.432);
 b(x,5.425,z,.787,.211,.789,stone);
 h.ball(x,5.724,z,.31,.31,.31,bronze,'paint',12);
 for(let i=0;i<4;i++){
  const a=i*pi/2,X=Math.sin(a),Z=Math.cos(a);
  b(x+.96*X,1.665,z+.96*Z,1.232,1.313,.116,iron,'paint',a);
  h.sign(x+1.024*X,1.855,z+1.024*Z,1.094,.229,i%2?'環 龍':'R. VALLON',brass,iron,a);
  h.sign(x+1.024*X,1.419,z+1.024*Z,1.034,.159,'1880 – 1911',brass,iron,a);
 }
}
function patrons(root){
 const visitors=[];
 // Follow the outer walks around the roses and the parterre, keeping a
 // common walking speed even in the tight halves of the rose garden.
 const circuits=[ellipse(43,78,24.89,36.14,44),[76,110,194,110,194,168,76,168,76,110]];
 for(const [idx,points] of circuits.entries()){
  const path=new T.CurvePath();
  for(let i=2;i<points.length;i+=2)path.add(new T.LineCurve3(new T.Vector3(points[i-2],-.056,points[i-1]),new T.Vector3(points[i],-.056,points[i+1])));
  for(let i=0;i<6;i++){
   const man=resident((i*3+idx*7)%16);root.add(man);
   visitors.push({man,path,loop:path.getLength(),offset:i/6,speed:i%3?1.089:-1.218});
  }
 }
 return (x,z,t,traffic)=>{
  for(const {man,path,offset,speed,loop} of visitors){
   if(!traffic){man.visible=false;continue;}
   const d=offset+speed*t/loop;
   const pt=n=>path.getPoint((d+n+1)%1<0?1+(d+n+1)%1:(d+n+1)%1);
   const a=pt(0),far=(a.x-x)**2+(a.z-z)**2;
   man.visible=far<91**2&&far>1.05;if(!man.visible)continue;
   man.position.copy(a);
   const v=pt(1.245/loop).sub(pt(-1.245/loop));
   man.rotation.y=Math.atan2(v.x*speed,v.z*speed);
   gait(man,Math.abs(speed)*t*4.45/man.scale.y,Math.abs(speed));
  }
 };
}
export function inPark(scene,night){
 let group,cloud,walk,birds;
 return (x,z,t,traffic)=>{
  const [u,v]=uv(x,z);
  if((u-104)**2+(v-165)**2>671**2){if(group)group.visible=false;return;}
  if(!group){
   const h=kit(),rng=random(7251),spray=[];
   gardens(h,rng);lakeGarden(h,rng,night);vallon(h);birdhouse(h,rng);
   for(const [x,z,r] of basins)fountain(h,x,z,r,night,r>7,spray);
   pavilion(h,87,204,4.291,night,true);
   for(const [a,b] of [[22,311],[110,315],[169,313]])pavilion(h,a,b,2.874,night);
   for(const s of both)for(let i=0;i<7;i++){
    const x=88+i*15.6;
    bench(h,x,s<0?113.01:165.149,s<0?0:pi);
    if(i%2===0)globe(h,x+2.321,s<0?113.01:165.149,night);
   }
   for(let j=0;j<10;j++){
    globe(h,198.229,69+j*26.286,night);
    if(j%2===0)bench(h,198.487,79+j*26.286,-pi/2);
   }
   for(const [x,z,a] of [[13,72,pi/2],[13,84,pi/2],[32,38,.275],[55,38,-.328],[27,226,0],[59,232,0],[95,292,pi]])bench(h,x,z,a);
   group=finish(h,'顾家宅公园 · 玫瑰园、沉床花坛、草坪与荷池');
   group.position.set(-3181,0,643);group.rotation.y=angle;
   scene.add(group);
   cloud=sprayCloud(spray,night);group.add(cloud.object);
   walk=patrons(group);birds=waterfowl(group);
  }
  group.visible=true;
  cloud.time.value=t%1024;
  walk(u,v,t,traffic);birds(u,v,t);
 };
}
