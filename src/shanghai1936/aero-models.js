// The Shen Bao of 6 May names the trainer but gives no technical drawing.
// These civil models are period impressions. They are never attached to
// the regular street population, even when a visitor returns at night.
import {frame} from './foochow-street.js';
import {moving,sides} from './fittings.js';
import {close,landing} from './east-rooms.js';
import {fore} from './aero-plan.js';
const pi=Math.PI,cream=0xeed6a2,blue=0x21465c,ink=0x242521,red=0x8c3320,wire=0x6a6555,
 bronze=0x9e7532,walnut=0x59372a,pale=0xe7dabe;
const origin={x:0,z:0,a:1,b:0,angle:0};
export function trainer(h,style=0){
 // Local longitudinal axis +Z. Cockpits, windscreens and struts are
 // separate from the taper of the fuselage at both model scales.
 const tint=[cream,0xb7c9c6,0xc19856][style],trim=[red,0x19495a,0x44382e][style];
 const b=h.box;
 const ring=[[2.777,1.545,.506],[1.798,1.487,.567],[.846,1.409,.485],[-.914,1.191,.412],[-2.611,1.068,.274],[-4.269,.988,.097]];
 for(let j=1;j<ring.length;j++){
  const [u,v,r]=ring[j-1],[z,y,d]=ring[j];
  h.rod([0,v,u],[0,y,z],r,j===1?trim:tint,'paint',20,d);
 }
 for(const f of [.102,-.951]){
  const y=1.785+f*.174;
  h.ball(0,y,f,.354,.125,.463,walnut);
  h.ball(0,y+.047,f,.312,.121,.427,ink);
  h.ball(0,y+.164,f-.314,.31,.165,.092,walnut);
  h.ball(0,y+.149,f+.343,.342,.248,.079,0x648898,'glass');
  h.rod([-.32,y+.122,f+.31],[0,y+.394,f+.38],.022,wire);
  h.rod([.32,y+.122,f+.31],[0,y+.394,f+.38],.022,wire);
 }
 const levels=style===1?[[1.463,.6,5.304]]:[[.962,.614,4.61],[2.857,1.09,4.944]];
 for(const [y,z,w] of levels){
  b(0,y,z,2*w,.094,1.481,tint);
  h.rod([-w,y,z+.729],[w,y,z+.729],.062,trim,'paint',9);
  for(const s of sides){
   h.ball(s*w,y,z,.437,.061,.747,tint);
   for(let i=1;i<=7;i++)b(s*i*w/8,y+.048,z,.019,.009,1.42,0xbca578);
   b(s*w*.893,y+.054,z,.324,.02,1.448,trim);
  }
 }
 for(const s of sides){
  for(const d of sides){
   if(style!==1){
    const end=[3.639*s,2.853,1.088+.482*d];
    h.rod([3.264*s,.962,.616+.488*d],end,.048,walnut);
    h.rod([.437*s,1.632,.89+.48*d],[s*.952,2.835,1.088+.49*d],.034,wire);
    h.rod([1*s,.962,.63+.479*d],end,.011,wire,'metal',5);
    h.rod([3.264*s,.962,.616+.488*d],[s*.949,2.829,1.09+.493*d],.012,wire,'metal',5);
   }
   h.rod([s*.419,1.071,1.189+.611*d],[s*1.072,.388,1.309],.059,ink);
  }
  h.rod([s*.92,.392,1.309],[s*1.121,.392,1.309],.392,ink,'paint',24);
  h.rod([s*.898,.392,1.309],[s*1.144,.392,1.309],.274,wire,'metal',16);
  h.rod([s*1.132,.392,1.309],[s*1.167,.392,1.309],.119,trim,'paint',12);
  h.ball(s*.85,1.051,-3.731,1.052,.068,.648,tint);
 }
 h.ball(0,1.327,-3.923,.061,.841,.667,trim,'paint',16);
 h.rod([0,.935,-3.728],[0,.059,-4.422],.052,wire);
 h.rod([0,1.545,2.769],[0,1.545,2.919],.412,ink,'paint',20,.387);
 h.rod([0,1.545,2.914],[0,1.545,3.247],.186,bronze,'metal',14,.049);
 for(const s of sides){
  h.rod([0,1.545,3.071],[s*.419,1.545+s*.703,3.071],.095,walnut,'wood',8,.147);
  h.rod([s*.419,1.545+s*.703,3.071],[s*.633,1.545+s*1.082,3.071],.147,walnut,'wood',8,.063);
 }
}
export function scaleModel(h,x,z,style,active){
 const root=moving(h,x,1.216,z,k=>trainer(k,style),(o,t,dt,state)=>{
  o.rotation.y=-.879+style*1.039+(active&&state.activity==='models'?state.elapsed*.352:0);
 });
 root.scale.setScalar(.189);
 h.cyl(x,1.151,z,1.271,.122,walnut,'wood',28);
 h.cyl(x,.554,z,.676,1.096,blue,'paint',16,.978);
 h.cyl(x,.061,z,.983,.119,bronze,'metal',24);
 h.solid(x,z,2.406,2.406);
}
export function apron(h){
 h.title='五月开幕回看 · 门前草坪';
 h.entry=1.345;h.width=16.481;h.depth=10.961;
 const a=fore(0,36.38);
 h.outside=true;h.outlook={...a,y:.085,angle:-pi/2,omit:[]};
 h.solid(-8.72,0,1.54,1.54);
 const craft=moving(h,8.207,.008,1.04,trainer,()=>{});
 craft.rotation.y=-.541;
 h.solid(8.207,.931,10.611,7.551);
 h.solid(3.331,3.643,2.37,2.858);
 const g=frame(h,origin,0,0);
 for(const z of [-4.666,6.374]){
  for(let j=0;j<5;j++){
   const x=1.737+3.09*j;
   h.cyl(x,.437,z,.046,.864,bronze,'metal',8);
   h.cyl(x,.056,z,.179,.102,bronze,'metal');
   h.ball(x,.856,z,.077,.076,.078,bronze);
   if(j!==4)for(let k=0;k<8;k++){
    const p=t=>g.p(x+3.09*t/8,.822-.218*Math.sin(t*pi/8),z);
    h.rod(p(k),p(k+1),.021,red);
   }
  }
  h.solid(7.919,z,12.548,.146);
 }
 const b=h.box;
 b(5.476,1.228,-4.642,2.47,.663,.094,blue);
 h.sign(5.476,1.228,-4.707,2.251,.462,'號 副 廚 天',pale,blue,pi);
 h.actor(9,10.312,-6.81,-.31,'idle');
 h.actor(11,12.697,-5.718,-1.433,'idle');
 close(h,'trainer','教练机',5.345,-6.549,'看天厨副号','5月6日的《申报》记载，草坪上展出天厨副号教练机。这里按同期民用机推绘，机型和涂装未能核实。',[2.982,1.665,8.719],[8.635,1.329,.478],67);
 close(h,'field','从草坪看会所',-1.869,6.185,'从外场回望圆厅','当年的参观者沿甬道进入会所。这里回看5月5日的陈列，离开后回到普通街景。',[7.479,1.71,9.523],[.163,4.326,-20.91],77);
 landing(h,'back','陈列馆',0,-7.833,'回西门圆厅',1,.315,4.457,[0,1.63,-14.47]);
}
