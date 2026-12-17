import {detailKit,mix,len,frame} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {installDayGrassVariation} from './grass-material.js';
import {makeCanopies} from './street-canopy.js';
import {dongchang,pucheng,henan,fujian} from './renmin-alignments.js';
import inventory from '../tools/surveys/renmin-crowns.json' with {type:'json'};
import {puchengJunction} from './renmin-junction.js';

const pale=0xbdbcb3,granite=0x948f86,bronze=0xb69664,steel=0x8d989a;
const verge=0x687c43,teal=0x31515b;
const captions=['东昌路','Dongchang Rd.','浦城路','Pucheng Rd.',
  '人民路','Renmin Rd.','河南南路','Henan Rd. (S)','福建南路','Fujian Rd. (S)'];
const leaves=[0x52682f,0x445832,0x72823b,0x637832],purple=[0x632f40,0x75333c,0x533039];
const ring=rows=>[...rows.map(r=>r[0]),...rows.map(r=>r[1]).reverse()];
const project=(axis,data)=>data.map(([s,d,t])=>[axis.xy(s,d),axis.xy(s,t)]);

function edge(k,rows,i,y=.21){
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1][i],b=rows[j][i];
    k.beam(a,b,-.075,.15,y+.075,granite);
    k.beam(a,b,y-.019,.169,.032,pale);
  }
}
// Positive distance from the road edge is into the footway on either
// side. This keeps the guiding strip continuous round the flare.
function pavement(k,axis,data,offset=1.76){
  const rows=project(axis,data);
  k.floor(ring(rows),.207,0xc4c1b7);
  edge(k,rows,0);
  const guide=rows.map(([a,b])=>mix(a,b,offset/len(a,b)));
  for(let i=1;i<guide.length;i++){
    const a=guide[i-1],b=guide[i],f=frame(a,b);
    k.beam(a,b,.209,.327,.007,bronze);
    for(const d of [-.1,0,.1])k.beam(f(0,d),f(f.lengthM,d),.216,.037,.014,0xc8ad78);
  }
  // Raised warning pavers at the ends of the continuous tactile path.
  for(const end of [0,rows.length-1]){
    const [a,b]=rows[end],f=frame(a,b),d=end===0?.39:-.39;
    const side=Math.sign(data[end][2]-data[end][1]);
    const p=f(offset,-d*side);
    k.box(p,.211,.56,.56,.018,bronze);
    for(const x of [-.144,0,.144])for(const z of [-.144,0,.144])
      k.box([p[0]+x,p[1]+z],.225,.067,.067,.014,0xd1b47d);
  }
}
function path(k,points,y=.169){
  k.floor(points,y,0xbcb8b0);
}
function bed(ctx,axis,data,{planted=true,kerb=true,flowers=false,sides=[0,1],cap=.211}={}){
  const {k,plants}=ctx,rows=project(axis,data);
  k.floor(ring(rows),cap,verge,k.foliage);
  if(kerb){
    for(const side of sides)edge(k,rows,side,cap);
    for(const row of [rows[0],rows.at(-1)])k.beam(...row,.026,.136,cap-.014,pale);
  }
  if(!planted)return;
  for(let j=1;j<rows.length;j++){
    const [s,l,r]=data[j-1],[t,L,R]=data[j];
    const n=Math.max(1,Math.ceil((t-s)/.61));
    for(let i=0;i<n;i++){
      const q=(i+.5)/n,d=s+(t-s)*q;
      const lo=l+(L-l)*q,hi=r+(R-r)*q;
      const width=Math.abs(hi-lo);
      if(width<.39)continue;
      const green=flowers&&Math.floor(d/5.48)%3===1?purple:leaves;
      for(let h=0;h<(width>1.84?2:1);h++){
        const u=lo+(hi-lo)*(width>1.84?(h?.696:.304):.5)+.066*(plants.rand()-.5);
        const p=axis.xy(d,u),size=Math.min(.529,width*.414);
        plants.leaf(p,cap+.343,size,.357+plants.rand()*.118,
          green[Math.floor(plants.rand()*green.length)],size*.94);
        if(flowers&&plants.rand()>.63)
          plants.bloom(axis.xy(d+.071,u-.1),cap+.679,.104,green===purple?0xffccb3:0xd77987);
      }
    }
  }
}
function namePlate(k,axis,s,d,i,flip=1){
  const p=axis.xy(s,d),a=axis.xy(s,d-1.15*flip),b=axis.xy(s,d+1.15*flip);
  k.tube(p,p,.133,3.9,.069,steel);
  k.tube(p,p,.127,.59,.138,0x525c60);
  const f=frame(a,b),w=f.lengthM;
  k.beam(a,b,3.13,.092,.73,teal);
  for(const y of [3.143,3.833])k.beam(a,b,y,.112,.023,pale);
  for(const side of [1,-1]){
    const l=side>0?.145:w-.145,r=w-l;
    const u=f(l,-side*.06),v=f(r,-side*.06);
    k.sign(u,v,3.438,.348,i,0xf4f6ec);
    k.sign(u,v,3.205,.177,i+1,0xf4f6ec);
  }
}
function posts(k,axis,a,b,n,d){
  for(let j=0;j<n;j++){
    const p=axis.xy(a+(b-a)*j/(n-1),d);
    k.tube(p,p,.08,.163,.129,0x51575a);
    k.tube(p,p,.162,.84,.062,0xbf3d36);
    for(const h of [.49,.68])k.tube(p,p,h,h+.07,.064,0xeee7d6);
  }
}
// The garden wall runs parallel to the residential frontage rather
// than the centre of the ramp. The battens are interrupted at each pier.
function compound(k,axis,chain){
  for(let j=1;j<chain.length;j++){
    const a=axis.xy(...chain[j-1]),b=axis.xy(...chain[j]);
    k.face(k.stone,a,b,-.27,2.42,0xbeac91);
    k.face(k.walls,a,b,-.31,2.51,0x858585);
    for(const [h,w,y,tone] of [[.136,.309,.342,0x817365],[.61,.233,.093,0xd0b896],
      [2.29,.282,.124,0x77685b],[2.414,.311,.091,0xb2a18b]])
      k.beam(a,b,h,w,y,tone);
    const count=Math.ceil(len(a,b)/4.81);
    for(let i=0;i<count;i++){
      const p=mix(a,b,i/count);
      k.box(p,0,.39,.39,2.647,0xab937d);
      k.box(p,2.606,.45,.45,.084,0x88766a);
    }
  }
}
function gate(k,axis,s,d){
  const a=axis.xy(s,d),b=axis.xy(s+.19,d),f=frame(a,b);
  for(const h of [.224,.82,1.19])k.beam(f(-3),f(3),h,.033,.037,0xc5cbc7);
  for(let j=-3;j<=3;j+=.25)k.beam(f(j,-.011),f(j,.011),.25,.022,.94,steel);
  for(let n of [-3,0,3]){
    const p=f(n);
    k.tube(p,p,.19,1.264,.048,0x687573);
    k.tube(p,p,1.261,1.335,.054,pale);
  }
}

function dongchangApproach(ctx){
  const {k}=ctx,a=dongchang,b=pucheng;
  pavement(k,a,[[12.5,17.42,22.95],[78,17.89,23.58],[93,17.8,23.72],
    [145,16.43,23.89],[161,13.41,21.81],[184,10.36,18.98],[204,9.32,16.77],
    [215,8.95,16.34]],2.61);
  pavement(k,a,[[19,-18.44,-26],[83,-18.69,-25.87],[148,-18.91,-25.53],
    [162,-19.15,-25.63],[185,-21.32,-27.34],[199,-23.22,-29.73]]);
  pavement(k,b,[[-35,14.64,21.33],[-2,12.49,19.96],[55,8.99,17.6],
    [83,7.14,14.99],[103,5.97,12.6]]);
  pavement(k,b,[[-33,-15.91,-23.97],[-15,-17.21,-25.01],[2,-18.83,-25.67],
    [30,-21.39,-28.22],[50,-23.18,-29.64]],2.3);
  const west=pts=>path(k,pts.map(p=>a.xy(...p)));
  west([[213.71,8.6],[225.43,8.37],[234.83,9.38],[240.26,12.13],
    [243.89,17.74],[247.04,28.49],[231.13,28.36],[212.8,16.33]]);
  west([[246.15,21.03],[256.75,18.93],[261.44,43.6],[253.1,44.82]]);
  west([[253.03,-46.7],[262.91,-49.26],[267.16,-29.42],[280.93,-29.68],
    [281.27,-23.7],[265.32,-23.13],[259.2,-24.91],[254.72,-31.31]]);
  west([[259.91,-6.26],[276.84,-7.45],[280.05,-.28],[265.21,1.21],
    [266.06,17.38],[257.32,19.09],[255.23,5.41],[255.53,-1.79]]);
  west([[201.21,-23.55],[211.44,-26.09],[216.19,-28.91],[218.72,-34.88],
    [218.97,-40.82],[215.85,-51.91],[204.73,-48.82],[198.43,-31]]);
  // The western zebra is staggered across the central refuge. Stop
  // planting before the first crossing and give every bar a lowered
  // landing across the small joins between separately owned pavements.
  for(const [p,q,w] of puchengJunction.crossings){
    for(const [u,v] of [[p,q],[q,p]]){
      const f=frame(u,v),d=w*.49;
      k.floor([f(-1.91,-d),f(.62,-d),f(.62,d),f(-1.91,d)],.092,0xb2b0a7);
      k.beam(f(-.71,-d),f(-.71,d),.094,.325,.011,bronze);
    }
  }
  path(k,[[199.83,-9.82],[209.58,-10.16],[218.31,-9.25],[218.38,-8.04],
    [208.27,-7.36],[200,-7.45]].map(p=>a.xy(...p)),.147);
  path(k,[[235.7,-45.58],[243.79,-47.16],[244.71,-42.57],[236.5,-40.94]]
    .map(p=>a.xy(...p)),.148);
  // A central planted strip separates the twin cuts. The two smaller
  // strips end before the west approach opens into four lanes.
  bed(ctx,a,[[13,-4.84,-3.33],[42,-4.86,-3.54],[83,-4.86,-3.68],
    [125,-5.29,-4.11],[148,-5.48,-4.55],[164,-6.34,-5.11],
    [185,-9.04,-6.31],[199.82,-9.63,-7.77]],{flowers:true});
  bed(ctx,a,[[12.91,5.16,9.77],[49,4.91,9.97],[92,4.73,10.19],
    [121,4.42,9.42],[145,3.78,8.29],[158,3.04,5.96],[162,2.91,4.81]],{flowers:true});
  bed(ctx,a,[[13.47,-14.12,-13.36],[86,-14.25,-13.22],[123,-14.43,-13.56],
    [145,-14.51,-13.86],[153,-14.52,-13.79]],{sides:[0]});
  posts(k,a,162.8,171.89,6,3.86);
  bed(ctx,b,[[-38,-.82,3.43],[-29,-1.76,3.39],[-14,-2.94,3.43],[2.3,-3.19,3.33]],
    {planted:false});
  bed(ctx,b,[[3.73,-4.17,-3.23],[24,-5.95,-3.19],[49,-8.13,-4.53],
    [55,-8.47,-5.34],[63,-10.28,-5.85],[84,-10.89,-7.15],[93,-10.92,-6.13]],{flowers:true});
  bed(ctx,b,[[4.12,2.83,5.12],[38,2.26,2.92],[55,1.44,1.92],
    [71,-.11,.87],[77,-.14,.37]],{sides:[1]});
  bed(ctx,a,[[9,23.34,25.14],[97,24.06,26.64],[148,24.11,26.72],
    [189,19.1,22.78],[208,17.9,20.66]],{kerb:false,planted:false});
  compound(k,a,[[12,25.64],[97,27.15],[149,27.64],[191,23.11],[207,21.14]]);
  gate(k,a,213.21,-24.94);
  namePlate(k,a,207.7,10.42,0);
  namePlate(k,b,-28.8,17.67,2);
  namePlate(k,a,193.3,-23.82,0,-1);
}

function huangpuApproach(ctx){
  const {k}=ctx,a=fujian,b=henan;
  pavement(k,a,[[-39,23.87,28.91],[-15,18.25,23.45],[16,15.56,20.66],
    [69,15.19,20.61],[79,15.31,20.61]]);
  pavement(k,a,[[103,15.41,20.88],[155,15.81,20.78],[181,16.71,22.18]]);
  pavement(k,b,[[8,14.57,21.6],[32,15.33,21.4],[101,15.41,21.84],[165,16.22,22.05],
    [198,16.29,21.46],[221,16.71,22.19]]);
  bed(ctx,a,[[-9,.08,.28],[8,-1.37,-1.07],[34,-2.12,-1.79],[114,-2.26,-1.8],
    [140,-2.38,-1.48]],{planted:false,kerb:false});
  bed(ctx,a,[[9,-10.83,-9.91],[34,-11.29,-10.38],[77,-11.07,-10.52],
    [104,-10.73,-10.57],[136,-11.55,-10.69]],{flowers:true,sides:[0],cap:.529});
  bed(ctx,b,[[22,-3.47,.45],[50,-4.19,-1.66],[122,-4.09,-1.89],
    [168,-3.32,-1.89],[192,-2.93,-.44],[214,-2.19,.52]],{flowers:true});
  bed(ctx,b,[[48,8.28,8.62],[75,7.64,8.75],
    [135,7.69,8.93],[174,8.46,9.81],[183,8.94,9.98]],{sides:[0]});
  bed(ctx,b,[[83,-13.11,-12.46],[125,-14.82,-11.95],[160,-14.25,-11.17],
    [197,-12.66,-10.73],[220,-13.68,-10.89]],{flowers:true});
  bed(ctx,b,[[207,-19.97,-16.94],[223,-15.28,-12.42],[235,-13.01,-10.91]],
    {planted:false});
  namePlate(k,a,34,17.13,4);
  namePlate(k,b,51.42,16.46,4);
  namePlate(k,b,15,16.68,6,-1);
}

export function renminStreetscape(site,night,materials){
  const east=site==='dongchang-portal',k=detailKit(captions),plants=planting(49224800);
  (east?dongchangApproach:huangpuApproach)({k,plants});
  const model=k.finish(night,false),{group}=model;
  group.name=east?'陆家嘴 · 东昌路与浦城路':'黄浦 · 人民路隧道街面';
  const change=model.setNight,green=plants.install(model);
  const grass=installDayGrassVariation(group.getObjectByName('沿江花境').material,night,'lawn');
  model.setNight=v=>{change(v);green(v);grass(v);};
  model.setNight(night);
  const {peaks,row}=inventory[east?'dongchang':'huangpu'];
  if(materials?.crown){
    const crowns=makeCanopies([...peaks,...row],materials.crown,materials.trunk,materials.bark,()=>.094);
    group.add(crowns);
    const release=model.release;
    model.release=()=>{
      crowns.removeFromParent();
      crowns.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
      release();
    };
  }
  return model;
}
