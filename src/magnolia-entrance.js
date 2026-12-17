import contours from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import {axis} from './river-culture-sites.js';
import {edges,pt,circle} from './pujiang-detail.js';
import {storefront} from './magnolia-fronts.js';
import {linear} from './city-geometry.js';

const f=axis(-236.325,-2776.225,46.57,13.71);
const curtain=storefront(contours.office);
const foot=.162,silver=0xc1c2bf,titanium=0x767672,graphite=0x3e4342,brass=0xb99958;
const light=0xffdf9c,vitreous=0xacc9c9;

// The lower curtain wall is taken at the foot of the tower, including
// its convex corners and the shallow dish at the centre of each face.
function glazing({k,retail,wall}){
  const show=(s,t)=>curtain.span(s,t,(a,b)=>{
    const p=curtain(a,.183),q=curtain(b,.183);
    retail.panel(retail.lobby,p,q,.163,8.403,a,b);
    k.beam(p,q,.154,.171,.136,graphite);
    k.beam(p,q,4.329,.084,.095,titanium);
    k.tube(p,p,.15,8.4,.043,graphite,k.solid,5);
    wall(p,q,.127,8.27);
  });
  show(0,23.127);show(161.386,curtain.lengthM);
}

export function revolvingDoor({k,guard,wall,lamp},x,angle,f){
  const center=f(x,.678);
  const at=(t,r=1.381)=>f(x+r*Math.cos(t),.678+r*Math.sin(t));
  const base=circle(center,1.428,36);
  k.floor(base,foot+.018,0x383b3b,k.solid);
  for(const [h,l,r,c]of [[3.286,.145,1.385,titanium],[3.427,.031,1.446,graphite],[3.457,.183,1.423,silver]]){
    k.block(circle(center,r,36),h,l,c);
  }
  k.floor(base,3.281,0x5e615e,k.solid);
  k.tube(center,center,foot+.017,3.341,.06,graphite);
  for(let j=0;j<36;j++){
    const a=at(j*Math.PI/18),b=at((j+1)*Math.PI/18);
    wall(a,b,foot,3.31);
    if(j>=6&&j<12||j>=24&&j<30)continue;
    k.face(guard,a,b,foot,3.168,vitreous);
    k.face(k.solid,a,b,1.476,.104,brass);
    k.beam(a,b,.185,.051,.091,graphite);
    k.tube(a,b,3.252,3.252,.026,0xd7d6ce,k.solid,5);
    if(j%6===0||j===5||j===23){
      const p=j===5||j===23?b:a;
      k.tube(p,p,foot,3.267,.037,graphite);
    }
  }
  // The glass blades have different rest angles. Only their public
  // exterior is accessible. The office interior is outside the walk map.
  for(let j=0;j<3;j++){
    const a=at(angle+j*Math.PI*2/3,1.347);
    k.face(guard,center,a,.26,3.011,0x72a0a3);
    k.tube(a,a,.235,3.26,.027,graphite);
    k.beam(center,a,1.464,.039,.123,brass);
    for(const h of [.235,3.205])k.beam(center,a,h,.055,.073,0x282e2c);
  }
  const sensor=f(x,2.12);
  k.beam(f(x-.133,2.092),f(x+.133,2.092),3.301,.093,.092,0x282e2c);
  k.tube(sensor,sensor,3.284,3.301,.014,0x39b787,lamp,7);
}

function nameplate({k,lamp,streetStart},x){
  const p=s=>f(x+s,.57);
  for(let i=0;i<8;i++){
    const t=i*Math.PI/4;
    const a=Math.cos(t)*.357,b=Math.sin(t)*.357;
    const v=Math.cos(t+.585)*.354,w=Math.sin(t+.585)*.354;
    k.tube(p(a),p(v),2.246+b,2.246+w,.064,brass,k.solid,5);
    k.tube(f(x+a,.612),f(x+v,.612),2.246+b,2.246+w,.049,light,lamp,5);
  }
  k.sign(f(x-1.005,.59),f(x+1.005,.59),1.536,.205,streetStart+4,0xfed98c);
  k.sign(f(x-.905,.59),f(x+.905,.59),1.239,.246,streetStart+5,0xffda96);
}

function doors(ctx){
  const {k,retail,wall,guard,lamp}=ctx;
  for(const sign of [-1,1]){
    const a=f(3.123*sign,.523),b=f(5.841*sign,.523);
    retail.panel(retail.metal,a,b,foot,3.674,.014,.98,0xd0ceca);
    nameplate(ctx,4.499*sign);
    wall(a,b,foot,3.547);
    const left=sign*5.85,right=sign*7.92;
    const start=f(left,.39),end=f(right,.39);
    for(const d of [start,end,f((left+right)*.5,.39)]){
      k.tube(d,d,foot,3.684,.047,graphite,k.solid,4);
    }
    for(const x of [6.75,7.023])k.tube(f(x*sign,.468),f(x*sign,.468),.889,1.866,.028,brass);
    k.face(guard,start,end,foot,3.376,vitreous);
    k.beam(start,end,foot,.058,.098,titanium);
    k.beam(start,end,1.46,.051,.129,brass);
    k.beam(start,end,3.346,.104,.268,graphite);
    wall(start,end,foot,3.46);
    const edge=f(7.978*sign,1.72),back=f(7.978*sign,-.993);
    k.beam(edge,back,foot,.184,3.68,0xbcbfbe);
    wall(edge,back,foot,3.68);
    k.beam(f(8.083*sign,1.72),f(7.866*sign,1.72),foot,.095,3.687,silver);
    const p=f(4.462*sign,1.26);
    k.tube(p,p,3.581,3.637,.103,light,lamp,12);
    for(const u of [5.886,7.87]){
      const foot=f(u*sign,1.032);
      k.block(circle(foot,.164,12),.173,.051,0x535650);
      k.tube(foot,foot,.215,.943,.032,silver);
      k.tube(foot,foot,.917,1.032,.052,graphite);
    }
    k.beam(f(5.886*sign,1.032),f(7.87*sign,1.032),.938,.042,.063,graphite);
    wall(f(5.985*sign,1.032),f(7.871*sign,1.032),.14,.898);
  }
  const soffit=f.path([[-8.104,-1.822],[8.104,-1.822],[8.104,1.786],[5.28,2.109],
    [2.922,2.24],[0,2.303],[-2.922,2.24],[-5.28,2.109],[-8.104,1.786]]);
  k.block(soffit,3.642,.247,silver);k.floor(soffit,3.639,0x81837f,k.solid);
  revolvingDoor(ctx,-1.508,.63,f);revolvingDoor(ctx,1.508,1.183,f);
}

function canopy({k,lamp,guard}){
  const x=i=>i*1.082,lip=i=>5.256-.0157*i*i,top=4.812;
  for(let i=-13;i<=13;i++){
    const p=f(x(i),-1.607),q=f(x(i),lip(i));
    k.beam(p,q,top-.139,.079,.21,graphite);
    k.beam(p,q,top-.151,.169,.042,titanium);
    if(!(i%3)){
      const t=f(x(i),lip(i)-.534),a=f(x(i),-.382),b=f(x(i),lip(i)-.74);
      k.tube(t,a,top+.122,7.429,.031,silver);
      k.tube(t,t,top,top+.219,.062,graphite);
      k.tube(b,b,top-.216,top-.146,.075,light,lamp,8);
    }
    if(i===13)break;
    const B=f(x(i+1),-1.607),Q=f(x(i+1),lip(i+1));
    guard.quad(pt(p,top),pt(B,top),pt(Q,top),pt(q,top),linear(0x698284));
    k.beam(q,Q,top-.188,.116,.324,silver);
    k.tube(q,Q,top-.169,top-.169,.026,0x776c58,k.solid,5);
    for(const v of [.14,.49,.809]){
      const a=f(x(i),v*(lip(i)+1.51)-1.51),b=f(x(i+1),v*(lip(i+1)+1.51)-1.51);
      k.beam(a,b,top+.014,.04,.033,titanium);
    }
  }
}

// A fan-laid mat within the oblique, light-coloured paving bands.
function threshold({k,lamp}){
  const base=f.path([[-10.138,-.46],[10.138,-.46],[10.138,1.636],
    [7.469,2.62],[4.666,3.112],[0,3.406],[-4.666,3.112],[-7.469,2.62],[-10.138,1.636]]);
  k.floor(base,foot+.004,0x6e615f,k.deck);
  for(let i=-9;i<=8;i++){
    const u=i*1.03;
    for(let j=1;j<8;j++){
      let pts=[];
      for(let n=0;n<=7;n++){
        const a=n*Math.PI/14;
        pts.push(f(u+n*.147,1.944-.017*u*u-j*.179+.208*Math.sin(a*2)));
      }
      k.ribbon(pts,.0151,foot+.009,0xaa9990,k.solid);
    }
  }
  for(let i=-10;i<10;i++){
    const u=i*1.497;
    k.floor(f.path([[u,.14],[u+.58,.14],[u-2.58,5.319],[u-3.046,5.319]]),foot-.003,
      i%3===0?0xb8b7b1:0xd5d3c7,k.deck);
  }
  for(let j=0;j<2;j++)for(let n=0;n<6;n++){
    const p=f((j?-1:1)*(5.935+n*1.747),4.775);
    k.block(circle(p,.131,12),.159,.031,titanium);
    k.floor(circle(p,.086,12),.191,light,lamp);
  }
}

export function officeEntrance(ctx){
  glazing(ctx);threshold(ctx);canopy(ctx);doors(ctx);
}
