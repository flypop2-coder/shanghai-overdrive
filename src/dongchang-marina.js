import {Batch,linear,meshInto} from './city-geometry.js';
import {frame,len,pt} from './pujiang-detail.js';
import {stillWaterY} from './huangpu-tide.js';
import {quay as f,bankRing} from './dongchang-layout.js';

// A representative set of moored boats, not a permanent berth assignment.
// The four short craft sit between the fingers. The larger hulls follow
// the surveyed river edge of the outer pontoon, clear of the ferry slip.
const [,one,two]=bankRing(165245207),dock=frame(one,two);
const berth=(stern,bow,beam,side)=>({stern,bow,beam,side,axis:frame(stern,bow),length:len(stern,bow)});
export const marinaFleet=[
  berth(f(104.48,64.18),f(104.64,75.54),3.43,0x244366),
  berth(f(118.38,64.31),f(118.59,75.03),3.18,0xdde0dd),
  berth(f(149.82,64.16),f(150.01,74.82),3.48,0xd3d2cc),
  berth(f(163.44,64.08),f(163.58,74.41),3.36,0x4c6573),
  berth(dock(2.84,4.46),dock(26.46,4.46),6.16,0xe6e2d8),
  berth(dock(78.44,4.94),dock(49.65,4.94),6.87,0xbcc9ce),
];
const hull=0x242f38,white=0xedece7,bronze=0xaa825d,top=0xc4c9c9,glass=0x223947;
const skin=[[0,.83,0],[.07,.943,0],[.25,.989,.01],[.56,1,.03],[.7,.955,.08],
  [.815,.81,.18],[.91,.53,.31],[.962,.29,.36],[1,.013,.43]];
function launch(k,body,lights,{axis,side,beam,length:L}){
  const wide=L>18,H=wide?1.82:1.03;
  const a=(x,d)=>axis(x*L,d*beam*.5),v=(x,d,y)=>pt(a(x,d),y*H);
  // A narrow keel, widening chines, sheer and a continuous teak deck.
  for(const sign of [-1,1]){
    const profile=([x,w,h])=>[
      v(.05+x*.83,0,-.72),v(.027+x*.923,sign*w*.89,-.12),
      v(.01+x*.984,sign*w*.987,.67+h),v(x,sign*w,.755+h),
      v(x,sign*w,1+h),v(x,sign*w*.884,1+h),v(x,0,1+h),
    ];
    let last;
    for(const row of skin){
      const p=profile(row);
      if(last)for(const [j,color] of [hull,side,0x486580,white,top,bronze].entries()){
        body.quad(last[j],last[j+1],p[j+1],p[j],linear(color));
      }
      last=p;
    }
    const rail=wide?.48:.656;
    for(let i=1;i<skin.length;i++){
      const [s,w,h]=skin[i-1],[t,W,z]=skin[i];
      const p=a(s,sign*w*.944),q=a(t,sign*W*.944);
      k.tube(p,q,(1+rail+h)*H,(1+rail+z)*H,.027,top,body,4);
      k.tube(p,p,(.99+h)*H,(1+rail+h)*H,.023,top,body,4);
    }
    const n=wide?6:3;
    for(let i=0;i<n;i++){
      const x=.215+.376*i/n;
      k.face(body,a(x,1.007*sign),a(x+.288/n,1.007*sign),H*.395,H*.177,hull);
    }
    for(const x of [.19,.49]){
      const p=axis(x*L,sign*(beam*.5+.055));
      k.tube(a(x,sign*.925),p,H*1.27,H*.76,.019,hull,body,4);
      k.tube(p,p,.21*H,.811*H,.113,white,body,7);
    }
  }
  k.face(body,a(0,-.83),a(0,.83),-.76*H,1.76*H,white);
  k.block([a(-.033,-.728),a(.046,-.728),a(.046,.728),a(-.033,.728)],.34*H,.122,bronze,body);
  const window=(x,d,y,u,D,Y,tint)=>{
    const corners=(s,w)=>[a(s,-w),a(s,w)];
    const ring=([...p])=>p.map(([s,w])=>a(s,w));
    const deck=(x,u,w)=>[...corners(x,w),...corners(u,w).reverse()];
    k.block(deck(x,u,d),y*H,.18*H,white,body);
    const lower=ring([[x,-d],[u-.035,-d],[u,-D],[u,D],[u-.035,d],[x,d]]);
    const upper=ring([[x+.021,-D],[u-.13,-D],[u-.109,-D*.88],[u-.109,D*.88],[u-.13,D],[x+.021,D]]);
    const lo=(y+.179)*H,hi=Y*H;
    for(const [i,p]of lower.entries()){
      const j=(i+1)%6;
      body.quad(pt(p,lo),pt(lower[j],lo),pt(upper[j],hi),pt(upper[i],hi),linear(glass));
      k.tube(p,upper[i],lo,hi,.054,white,body,4);
      if(i===0||i===4)for(let t=x+.096;t<u-.135;t+=.094){
        const z=i===0?-1:1;
        k.tube(a(t,z*d),a(t-.031,z*D),lo,hi,.029,0x6b7778,body,4);
        k.face(lights,a(t-.042,z*(d+.005)),a(t-.013,z*(d+.005)),lo+.008,.071,tint);
      }
    }
    k.block(deck(x-.026,u-.068,D+.14),hi-.026,.169*H,white,body);
  };
  window(.145,.813,1.01,.761,.702,wide?2.12:1.957,0xffd69d);
  if(wide)window(.256,.638,2.275,.654,.524,3.156,0xdab990);
  const h=wide?3.3:2.1;
  const base=a(.396,0),mast=a(.361,0);
  k.tube(base,mast,h*H,(h+.83)*H,.073,white,body);
  k.tube(a(.38,-.427),a(.38,.427),(h+.45)*H,(h+.45)*H,.058,white,body);
  k.tube(mast,mast,(h+.83)*H,(h+.917)*H,.066,0xffdea4,lights);
  k.block([a(.424,-.14),a(.46,-.14),a(.46,.14),a(.424,.14)],h*H,.21,top,body);
}
function followTide(renderer,scene){
  const y=scene.userData.huangpuTide?.level??stillWaterY;
  if(y!==this.position.y){
    this.position.y=y;
    this.updateMatrix();
    this.updateMatrixWorld(true);
  }
}
export function mooredLaunches(k,model){
  const body=new Batch(),lights=new Batch();
  for(const ship of marinaFleet)launch(k,body,lights,ship);
  for(const [batch,part,material] of [[body,'船体','檐口、屋顶与滨江栏杆'],[lights,'船灯','沿江照明']]){
    const mesh=meshInto(model.group,batch,model.group.getObjectByName(material).material);
    mesh.name='东昌路游艇码头 · '+part;
    mesh.position.y=stillWaterY;
    mesh.geometry.boundingSphere.radius+=3;
    // Stream updates may be two seconds apart when the player stands
    // still. Follow the same water datum on every draw, including reflections.
    mesh.onBeforeRender=followTide;
    mesh.receiveShadow=batch===body;
  }
}
