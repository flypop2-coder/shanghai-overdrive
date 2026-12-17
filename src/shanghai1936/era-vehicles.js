import * as T from 'three';
import {citizenHead} from './citizens.js';

// Original silhouettes in metres. Dimensions, liveries and painted adverts are
// interpretations, not records for individual vehicles. Visual references:
// https://commons.wikimedia.org/wiki/File:Nanking_Road,_Shanghai,_circa_1930s.jpg
// https://madspace.org/Photos/?ID=1877  (double-deckers on Nanking Road)
// https://m.thepaper.cn/baijiahao_9165155
// https://hpcbristol.net/visual/ro-n0273 (left-hand traffic)
// https://rchs.org.uk/wp-content/uploads/2023/08/Road-Transport-History-Association-Newsletter-9-November-1995.pdf
// https://www.sohu.com/a/443154616_156707  (rickshaw shafts, folded hoods)
// https://www.hpcbristol.sjtu.edu.cn/visual/ro-n0635 (Whangpoo, ca. 1937)
const pi=Math.PI,tau=pi*2,sides=[-1,1],{sin,cos}=Math;
const iron=0x262727,black=0x161918,tyre=0x202121,chrome=0xc8ceca,brass=0xc59347,
  lamp=0xffebbb, wood=0x74442b, tan=0xb2875c, cream=0xf0dcac, red=0x922d1c,
  skin=0xc78d64, navy=0x2a343d, cloth=0xc6bda8, ink=0x141618, glass=0x34434a;
const palette=[0x223839,0x5b2228,0x27323e,0x313334,0x735334,0x344232];
const colors=new Map();
function color(k){
  if(!colors.has(k))colors.set(k,new T.Color(k).toArray());
  return colors.get(k);
}
// Each rigid part is assembled into a single flat-shaded vertex colour batch.
export class Part{
  p=[]; c=[];
  tri(a,b,c,k){
    const rgb=color(k);
    this.p.push(...a,...b,...c);this.c.push(...rgb,...rgb,...rgb);
  }
  quad(a,b,c,d,k){this.tri(a,b,c,k);this.tri(c,d,a,k);}
  strip(a,b,k,cap=true){
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      this.quad(a[i],a[j],b[j],b[i],k);
      if(cap&&i>0&&j){this.tri(a[0],a[j],a[i],k);this.tri(b[0],b[i],b[j],k);}
    }
  }
  box(x,y,z,w,h,d,k){
    const x1=x-w/2,x2=x+w/2,z1=z-d/2,z2=z+d/2;
    const ring=t=>[[x1,t,z2],[x2,t,z2],[x2,t,z1],[x1,t,z1]];
    this.strip(ring(y-h/2),ring(y+h/2),k);
  }
  // [height, half-width, rear, nose, corner radius, optional centre x]
  shell(rows,k){
    let a;
    for(const [y,w,rear,nose,r,x=0] of rows){
      const b=[];
      for(let i=0;i<4;i++)for(let j=0;j<=3;j++){
        const t=(i+j/3)*pi/2,s=i===0||i===3?1:-1;
        b.push([x+s*(w-r)+r*cos(t),y,(i<2?nose-r:rear+r)+r*sin(t)]);
      }
      if(a)this.strip(a,b,k,false);
      if(!a||y===rows.at(-1)[0])for(let i=1;i<b.length-1;i++)this.tri(b[0],b[i],b[i+1],k);
      a=b;
    }
  }
  rod(a,b,r,k,R=r,n=6){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
    const u=new T.Vector3(0,0,1);
    if(Math.abs(v.z)>.98)u.set(0,1,0);
    u.cross(v).normalize();
    const w=v.clone().cross(u);
    const A=[],B=[];
    for(let i=0;i<n;i++){
      const t=tau*i/n,q=u.clone().multiplyScalar(cos(t)).addScaledVector(w,sin(t));
      A.push([a[0]+q.x*r,a[1]+q.y*r,a[2]+q.z*r]);B.push([b[0]+q.x*R,b[1]+q.y*R,b[2]+q.z*R]);
    }
    this.strip(A,B,k);
  }
  ball(x,y,z,w,h,d,k,n=8){
    let a;
    for(let j=0;j<=5;j++){
      const t=pi*(j/5-.5),b=[];
      for(let i=0;i<n;i++){
        const s=tau*i/n;b.push([x+w*cos(s)*cos(t),y+h*sin(t),z+d*sin(s)*cos(t)]);
      }
      if(a){
        if(j===1||j===5){
          for(let i=0;i<n;i++){
            const next=(i+1)%n;
            if(j===1)this.tri(a[0],b[next],b[i],k);
            else this.tri(a[i],a[next],b[0],k);
          }
        }else this.strip(a,b,k,false);
      }
      a=b;
    }
  }
  attach(parent,clear=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();
    const m=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
      specular:clear?0x969da0:0x252526,shininess:clear?35:28,
      transparent:clear,opacity:clear?.32:1,depthWrite:!clear});
    m.forceSinglePass=true;
    const mesh=new T.Mesh(g,m);
    mesh.castShadow=!clear;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  }
}

function wheel(p,x,y,z,r,t,bus=false){
  const s=Math.sign(x);
  const ring=(inset,d)=>Array.from({length:20},(_,i)=>[x+inset*s,y+sin(i*pi/10)*d,z+cos(i*pi/10)*d]);
  const layers=[[-t,.84],[-.65*t,1],[.65*t,1],[t,.86],[t,bus?.63:.77],[t,.62]];
  let a;
  for(let i=0;i<layers.length;i++){
    const b=ring(layers[i][0],r*layers[i][1]);
    if(a)p.strip(a,b,i===5&&!bus?cream:tyre,false);
    a=b;
  }
  const hub=(a,b,h,k)=>p.rod([x+s*a,y,z],[x+s*b,y,z],r*h,k,r*h,16);
  hub(-t,t+.003,.625,bus?iron:chrome);
  hub(t+.004,t+.011,.56,bus?wood:iron);
  for(let i=0;i<10;i++){
    const t0=tau*i/10;
    p.rod([x+s*(t+.016),y+r*.3*cos(t0),z+r*.3*sin(t0)],[x+s*(t+.012),y+r*.55*cos(t0),z+r*.55*sin(t0)],.009,bus?black:chrome,.014,4);
  }
  hub(t+.009,t+.04,.30,bus?iron:chrome);hub(t+.04,t+.046,.14,bus?black:brass);
}
function mudguard(p,x,y,z,w,r,k){
  let a;
  for(let i=0;i<=14;i++){
    const t=pi*(i/12-.08),v=y+r*sin(t),f=z+r*cos(t);
    const b=[[-.5,0],[-.42,.045],[.08,.064],[.44,.053],[.5,-.012],[.45,-.035],[-.5,-.035]].map(([d,h])=>[x+d*w,v+h*sin(t),f+h*cos(t)]);
    if(a)p.strip(a,b,k,false);a=b;
  }
}
export function head(p,x,y,z,hat=0){
  p.rod([x,y-.18,z],[x,y,z],.055,skin);
  p.ball(x,y,z,.091,.122,.106,skin);
  p.ball(x,y+.066,z-.015,.097,.075,.108,ink);
  p.box(x,y-.013,z+.101,.029,.035,.024,skin);
  for(const s of sides){
    p.box(x+s*.037,y+.006,z+.097,.018,.009,.008,0x38261e);
    p.box(x+s*.086,y-.005,z-.016,.021,.053,.033,skin);
  }
  p.box(x,y-.051,z+.091,.035,.009,.011,0x864739);
  if(hat){
    const r=hat===tan?.21:.145;
    p.rod([x,y+.07,z],[x,y+.086,z],r,hat,r,10);
    p.rod([x,y+.084,z],[x,y+.17,z],.102,hat,.082,10);
    p.rod([x,y+.088,z],[x,y+.114,z],.102,iron,.097,10);
  }
}
function driver(p,x,y,z,k=navy){
  p.rod([x,y-.52,z],[x,y-.17,z],.14,k,.174,8);
  head(p,x,y,z);
  for(const s of sides){
    const a=[x+s*.18,y-.175,z],b=[x+s*.21,y-.42,z+.11],c=[x+s*.14,y-.33,z+.36];
    p.rod(a,b,.068,k,.051);p.rod(b,c,.054,k,.041);
    p.ball(...c,.039,.039,.055,skin,6);
  }
}

function saloon(p,root,id,player){
  const k=palette[id%palette.length],trim=id%2?brass:chrome;
  p.box(0,.37,0,1.32,.18,4.17,iron);
  // Running boards, swept wings and a sloping cowl over the long inline engine.
  p.shell([[.43,.69,-2.02,.68,.16],[.86,.776,-2.09,.65,.23],[1.085,.745,-1.95,.57,.16]],k);
  p.shell([[.45,.46,.55,2.09,.11],[1.03,.49,.49,2.09,.12],[1.125,.426,.49,2.035,.088]],k);
  p.box(0,1.13,1.31,.029,.014,1.51,trim);
  p.shell([[1.545,.715,-1.786,.375,.158],[1.643,.716,-1.76,.347,.17],[1.71,.62,-1.655,.25,.155]],k);
  p.shell([[1.71,.585,-1.62,.21,.152],[1.729,.557,-1.59,.18,.145]],iron);
  const panes=new Part();
  panes.shell([[1.081,.731,-1.93,.55,.17],[1.55,.685,-1.765,.37,.15]],0x567882);
  panes.attach(root,true);
  p.box(0,.933,-.455,1.285,.655,.161,0x63442f);p.box(0,.94,-1.54,1.28,.67,.14,0x55392b);
  for(const z of [-1.469,-.372])for(let j=-6;j<=6;j++)
    p.box(j*.094,1.143,z,.079,.228,.016,0x734c36);
  if(!player)driver(p,-.33,1.36,-.244);
  p.rod([-.33,1.01,.02],[-.33,1.072,.18],.16,iron,.157,12);
  p.rod([0,1.086,.57],[0,1.55,.38],.018,chrome);
  p.rod([0,1.08,-1.964],[0,1.587,-1.779],.023,k);
  for(const s of sides){
    p.box(s*.798,.354,.026,.238,.076,2.132,black);
    p.box(s*.918,.373,.026,.014,.03,2.132,trim);
    for(const z of [-1.47,1.52]){
      if(player){
        const tire=new Part();
        wheel(tire,.772*s,.385,z,.385,.101);
        const mesh=tire.attach(root);
        mesh.name='wheel';mesh.rotation.order='YXZ';
        mesh.position.set(.772*s,.385,z);
        mesh.geometry.translate(-.772*s,-.385,-z);
      }else wheel(p,.772*s,.385,z,.385,.101);
      mudguard(p,.739*s,.385,z,.38,.445,id%3===0?iron:k);
      if(s>0)p.box(0,.38,z,1.52,.116,.105,black);
    }
    for(let j=0;j<4;j++)p.box(s*(.765+j*.035),.394,.018,.016,.009,2.04,iron);
    // Broad curved returns sweep down to meet each sill.
    for(const f of sides){
      const sweep=[[.68,.398],[.862,.511],[1.022,.675],[1.165,.783],[1.346,.839]];
      for(let i=1;i<sweep.length;i++){
        const pt=(n,w)=>[s*w,sweep[n][1],.025+f*sweep[n][0]];
        p.quad(pt(i-1,.618),pt(i-1,.907),pt(i,.907),pt(i,.618),id%3===0?iron:k);
        p.rod(pt(i-1,.902),pt(i,.902),.016,trim);
      }
    }
    p.box(s*.774,1.025,-.66,.026,.023,2.35,trim);
    for(const z of [-.58,.172]){
      p.box(s*.789,.974,z,.035,.032,.159,chrome);
      p.box(s*.783,.77,z-.124,.012,.453,.013,ink);
    }
    for(const [z,Z,w] of [[.491,.302,.056],[-.684,-.703,.043],[-1.25,-1.25,.033],[-1.767,-1.649,.086]]){
      p.rod([s*(.744-w*.455),1.071,z],[s*(.693-w*.455),1.562,Z],w,k,w*.85,6);
    }
    for(let i=0;i<11;i++)p.box(s*.491,.931,.82+i*.047,.014,.173,.016,black);
    p.rod([s*.569,.776,1.722],[s*.645,.892,1.836],.021,chrome);
    p.rod([s*.645,.895,1.723],[s*.645,.895,1.98],.068,chrome,.133,12);
    p.rod([s*.645,.895,1.979],[s*.645,.895,2.01],.109,lamp,.11,12);
    p.rod([s*.689,.753,-1.95],[s*.689,.753,-2.09],.067,chrome);
    p.rod([s*.689,.753,-2.09],[s*.689,.753,-2.106],.054,0xc73925);
    p.box(s*.597,.748,-2.014,.133,.049,.059,iron);
    p.rod([s*.727,1.075,.395],[s*.887,1.24,.35],.014,trim);
    p.ball(s*.883,1.241,.35,.05,.055,.019,chrome);
    p.box(0,.4,s*2.284,1.712,.1,.079,chrome);
    for(const j of sides){
      p.box(j*.468,.399,s*2.149,.061,.064,.281,iron);
      p.box(j*.465,.425,s*2.332,.071,.233,.046,chrome);
    }
  }
  p.shell([[.446,.24,2.024,2.216,.046],[1.029,.31,1.989,2.15,.067],[1.129,.235,1.98,2.074,.043]],chrome);
  for(let i=-10;i<=10;i++)p.rod([i*.021,.491,2.212],[i*.026,1.032,2.152],.01,black,.01,4);
  p.rod([0,1.136,2.014],[0,1.199,2.014],.019,brass);
  p.box(0,1.199,2.014,.107,.021,.052,trim);
  p.rod([0,.83,-1.978],[0,.83,-2.205],.375,tyre,.375,24);
  p.rod([0,.83,-2.206],[0,.83,-2.223],.289,trim,.289,24);
  p.rod([0,.83,-2.224],[0,.83,-2.238],.272,k,.272,24);
  p.rod([0,.83,-2.238],[0,.83,-2.261],.076,chrome);
  // Painted four-digit number plates. Use flat strokes in the same
  // body batch, avoiding a unique texture for every car.
  const number=String(1000+(936+id*781)%8799);
  const digits=[63,6,91,79,102,109,125,7,127,111];
  for(const s of sides){
    p.box(0,.476,2.338*s,.365,.14,.019,chrome);
    p.box(0,.476,2.349*s,.343,.119,.007,black);
    const point=(x,y)=>[s*x,.476+y,2.354*s];
    for(let i=0;i<4;i++){
      const mask=digits[number[i]],x=(i-1.5)*.072;
      for(let j=0;j<7;j++)if(mask&(1<<j)){
        const a=[0,1,1,0,-1,-1,0][j],b=[2,1,-1,-2,-1,1,0][j];
        const u=x+a*.021,v=b*.021,w=a?.006:.027,h=a?.024:.005;
        p.quad(point(u-w,v-h),point(u+w,v-h),point(u+w,v+h),point(u-w,v+h),cream);
      }
    }
  }
}


// A small painted-board atlas per vehicle. Horizontal Chinese advertisements
// are set from right to left, like the supersides in the street photographs.
function boards(root,bus,id,service){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const pos=[],uv=[];
  function board(x,y,z,w,h,s,side,top,high){
    const point=(u,v)=>[x+(side?0:u*s),y+v,z-(side?u*s:0)];
    for(const [a,b] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      pos.push(...point((a-.5)*w,(b-.5)*h));
      uv.push(.002+.996*a,1-(top+(1-b)*high)/512);
    }
  }
  function row(y,h,text,paper,paint,font){
    ctx.fillStyle=paper;ctx.fillRect(0,y,1024,h);
    ctx.strokeStyle=paint;ctx.lineWidth=3;ctx.strokeRect(6,y+5,1012,h-10);
    ctx.font='bold '+font+'px "Songti SC", "Noto Serif CJK TC", serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=paint;
    ctx.fillText(text,512,y+h/2+2,981);
  }
  const ad=id%2?'司 公 施 先    SINCERE':'司 公 安 永    WING ON';
  row(0,120,ad,'#ebd6a4','#692a1d',91);
  const operator=service?.slice(0,2),code=service?.slice(2)||'';
  const firm=operator==='华商'?'司 公 氣 電 商 華 海 上':operator==='法电'?'CIE. FRANÇAISE DE TRAMWAYS':operator==='联运'?'SERVICE COMMUN':'SHANGHAI ELECTRIC CONSTRUCTION CO.';
  const plate=operator==='华商'?'車 電 商 華':operator==='法电'?'車 電 商 法':operator==='联运'?'運 聯 法 英':'車 電 商 英';
  row(120,91,bus?'CHINA GENERAL OMNIBUS CO.':firm,'#203a33','#efdba1',48);
  const colour=operator==='华商'?({'1':'#8c2b1f','2':id%2?'#242323':'#8c2b1f','3':'#534331','4':'#194135'}[code]):null;
  row(211,220,bus?'園 生 冠':code+'  '+plate,colour||'#622620','#f4d59c',170);
  row(431,81,'','#20201c','#f9ebc2',61);
  ctx.save();ctx.translate(512,471);ctx.scale(3,1);
  ctx.fillText(bus?'150'+(67+id%5):(operator==='华商'?'':'B ')+(18+id%5),0,0,312);ctx.restore();
  for(const s of sides){
    board(s*(bus?1.208:1.151),bus?2.694:1.19,bus?-.36:0,bus?6.48:5.94,bus?.702:.61,s,true,0,120);
    board(s*(bus?1.198:1.151),bus?1.2:2.829,bus?-.631:0,5.36,.297,s,true,120,91);
    board(0,bus?2.696:2.764,s*(bus?3.929:5.059),1.83,bus?.692:.362,s,false,211,220);
    board(0,bus?.895:1.371,bus?(s>0?4.078:-3.886):s*5.074,.5,.136,s,false,431,81);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();
  const m=new T.MeshLambertMaterial({map,side:T.DoubleSide,emissive:0x261e14,emissiveMap:map});
  root.add(new T.Mesh(g,m));
}

// Passengers are modelled behind a continuous recessed sash. A low-detail
// silhouette is enough through the dark shopfront reflections.
function saloonWindows(p,x,y,z,n,step,rise,post,seed){
  const s=Math.sign(x);
  p.box(x-s*.164,y,z,.025,rise,step*n,glass);
  for(let i=0;i<n;i++){
    const t=z+(i-(n-1)/2)*step;
    if((i*3+seed)%5>1){
      const k=[navy,0x42372d,0x514a3d][(i+seed)%3];
      p.ball(x-s*.104,y-.044,t,.075,.109,.097,0x815d44,6);
      p.ball(x-s*.103,y+.011,t-.018,.081,.076,.103,ink,6);
      p.rod([x-s*.117,y-rise*.498,t],[x-s*.117,y-.143,t],.157,k,.119,6);
    }
  }
  for(let i=0;i<=n;i++)p.box(x-s*.013,y,z+(i-n/2)*step,.093,rise,.068,post);
  p.box(x,y+rise*.24,z,.069,.041,n*step,post);
  p.box(x,y-rise*.49,z,.079,.039,n*step,brass);
}

function transit(p,root,id,bus,service){
  const k=bus?(id%2?0x6d2620:0x3f532f):0x16483c;
  const trim=bus?cream:0xc6a978;
  p.box(0,.462,0,1.86,.224,bus?7.84:9.72,iron);
  if(bus){
    // Narrow driver's half-cab on the right; separate bonnet and radiator.
    p.shell([[.608,.964,-3.875,2.68,.2],[1.035,.964,-3.875,2.68,.2]],k);
    p.shell([[1.035,1.175,-3.875,2.68,.23],[1.486,1.175,-3.875,2.68,.23]],k);
    for(const s of sides){
      for(const [start,end] of [[-3.71,-3.374],[-2.415,-2.168],[-1.192,2.491]])
        p.box(s*1.061,.822,(start+end)*.5,.228,.427,end-start,k);
      p.box(s*1.133,.647,.69,.103,.074,3.695,iron);
      p.box(s*1.18,1.041,-.623,.019,.034,6.049,trim);
    }
    p.shell([[1.49,1.049,-3.865,2.663,.14],[2.37,1.05,-3.865,2.663,.14]],glass);
    p.shell([[2.321,1.19,-3.911,3.913,.22],[3.06,1.19,-3.911,3.913,.22]],cream);
    p.box(0,3.486,0,2.04,.88,7.506,glass);
    p.shell([[3.881,1.206,-3.921,3.921,.26],[4.027,1.197,-3.916,3.916,.26],[4.158,1.021,-3.827,3.827,.29],[4.205,.66,-3.701,3.701,.29]],cream);
    p.box(-.807,1.02,3.144,.715,1.06,1.092,k);
    p.box(-.802,1.953,2.64,.699,.828,.15,iron);
    driver(p,-.806,1.978,3.042);
    for(const x of [-1.146,-.467])p.box(x,1.926,3.638,.046,.816,.045,trim);
    p.box(-.809,1.513,3.638,.741,.048,.099,chrome);
    p.shell([[.482,.386,2.6,4.046,.048],[1.235,.386,2.6,4.046,.076],[1.397,.29,2.6,3.974,.067]],k);
    p.box(0,.927,4.052,.637,.689,.017,black);
    for(let j=-3;j<=3;j++)p.box(.093*j,.92,4.059,.016,.74,.01,chrome);
    p.box(0,.376,4.012,2.078,.103,.126,iron);
    for(const s of sides){
      saloonWindows(p,1.132*s,1.916,-.603,8,.786,.878,k,id+(s+1));
      saloonWindows(p,1.139*s,3.478,0,10,.75,.837,k,id+(s+2));
      for(const z of [-2.902,-1.68,2.956]){
        wheel(p,s*1.033,.477,z,.477,.127,true);
        mudguard(p,.992*s,.477,z,.43,.541,iron);
      }
      for(const x of [-1.083,0,1.083])p.box(x,3.469,3.824*s,.056,.857,.056,k);
      for(const y of [3.032,3.899])p.box(0,y,3.839*s,2.239,.06,.064,k);
      p.box(0,3.69,3.841*s,2.23,.046,.069,k);
      p.rod([s*.625,.78,3.361],[s*.625,.78,3.747],.081,iron,.122,10);
      p.rod([s*.625,.78,3.748],[s*.625,.78,3.783],.098,lamp,.095,10);
      p.box(s*.843,.98,-3.883,.093,.153,.029,red);
    }
    for(const x of [-1.08,0,1.08])p.box(x,1.86,-3.83,.079,.914,.092,k);
  }else{
    // Vestibules have open sides and hand rails, recessed below the canopy.
    p.shell([[.608,1.13,-3.84,3.84,.091],[1.55,1.13,-3.84,3.84,.091]],k);
    p.box(0,2.047,0,1.903,1.043,7.569,glass);
    p.box(0,2.793,0,2.27,.393,7.744,k);
    p.shell([[2.931,1.212,-5.144,5.144,.48],[3.052,1.204,-5.121,5.121,.443],[3.27,.834,-4.775,4.775,.427]],cream);
    p.box(0,3.301,0,.944,.256,6.95,wood);
    p.box(0,3.471,0,1.194,.099,7.25,cream);
    for(let i=-7;i<=7;i++)p.box(0,3.33,i*.425,.973,.126,.311,glass);
    driver(p,0,2.213,4.457);
    for(const s of sides){
      for(const z of [-2.898,-1.846,1.846,2.898])p.rod([.61*s,.326,z],[.82*s,.326,z],.326,iron,.326,12);
      p.box(.953*s,.508,0,.139,.29,7.724,iron);
      p.box(1.124*s,.711,0,.07,.108,7.689,trim);
      saloonWindows(p,s*1.107,2.069,0,11,.68,1.046,wood,id+(s+1));
      for(const y of [1.55,2.58,2.975])p.box(1.126*s,y,0,.09,.067,7.764,trim);
      p.box(0,.592,s*4.428,1.996,.167,1.328,wood);
      p.box(0,.36,s*5.009,1.862,.135,.246,black);
      p.box(0,1.096,s*4.977,1.763,.884,.15,k);
      p.box(0,1.547,s*4.99,1.856,.063,.172,trim);
      p.box(0,2.77,s*4.965,1.968,.431,.164,k);
      p.rod([0,1.068,s*5.04],[0,1.068,s*5.152],.139,chrome,.139,12);
      p.rod([0,1.068,s*5.154],[0,1.068,s*5.165],.115,lamp,.115,12);
      for(const j of sides){
        p.box(.874*j,2.04,s*4.985,.081,1.071,.079,wood);
        p.box(.992*j,1.003,s*4.844,.092,.779,.39,k);
        p.box(1.091*j,.352,s*4.231,.254,.111,.861,iron);
        for(const a of [3.886,4.642])p.rod([1.056*j,.436,s*a],[1.056*j,2.966,s*a],.026,brass);
      }
    }
    p.box(0,3.629,.1,.278,.226,.636,iron);
    p.rod([0,3.683,.32],[0,5.596,-3.614],.041,iron,.021);
    p.rod([-.061,5.584,-3.614],[.061,5.584,-3.614],.066,iron,.066,8);
    p.rod([0,5.552,-3.614],[0,2.955,-5.045],.009,wood);
  }
  boards(root,bus,id,service);
}


// Axle, bicycle frame and coachwork are fixed; each wheel carries its own
// rotating spokes. The two leg links and pedals are solved analytically.
function spoked(root,y,z,xs,metal){
  const p=new Part();
  for(const x of xs){
    const rim=(r,h)=>Array.from({length:32},(_,i)=>[x+h,r*sin(i*pi/16),r*cos(i*pi/16)]);
    const profile=[[y-.042,-.008],[y-.029,-.015],[y-.015,-.018],[y,0],[y-.015,.018],[y-.029,.015],[y-.042,.008]];
    for(let i=1;i<profile.length;i++)p.strip(rim(...profile[i-1]),rim(...profile[i]),i===1||i===6?metal:tyre,false);
    for(let j=0;j<20;j++){
      const a=j*pi/10;
      p.rod([x+(j%2?.034:-.034),0,0],[x,(y-.038)*sin(a),(y-.038)*cos(a)],.003,metal,.002,3);
    }
    p.rod([x-.067,0,0],[x+.067,0,0],.034,iron);
  }
  const mesh=p.attach(root);
  mesh.position.set(0,y,z);
  mesh.name='spokes';
}
function lightTransport(p,root,id,cycle){
  const k=cycle?palette[id%6]:[0xb98942,0x804030,0x333f34][id%3],coat=cycle?(id%2?navy:cloth):0xd8ccb3;
  const y=cycle?.981:.89,z=cycle?-.119:.949;
  if(cycle){
    const a=[0,.329,.037],b=[0,.956,-.119],c=[0,.922,.388],d=[0,.687,.389];
    for(const t of [[a,b],[a,d],[c,d],[b,c]])p.rod(...t,.019,k);
    for(const s of sides){
      const w=s*.514;
      spoked(root,.354,w,[0],chrome);
      const f=[0,.354,w];
      for(const t of (s>0?[d]:[a,b]))for(const j of sides)p.rod([j*.046,f[1],f[2]],t,.013,k);
    }
    p.rod([0,.9,.388],[0,1.094,.35],.014,chrome);
    p.rod([-.273,1.096,.35],[.273,1.096,.35],.017,chrome);
    p.ball(0,.941,-.122,.102,.042,.134,wood);
    p.rod([-.065,.334,.037],[-.055,.334,.037],.09,chrome,.09,12);
    for(const j of sides)p.rod([-.066,.334+j*.089,.037],[-.066,.354+j*.036,-.514],.006,iron);
    p.box(0,.739,-.486,.25,.043,.395,iron);
    for(const s of sides)p.rod([s*.079,.354,-.514],[s*.114,.73,-.645],.012,k);
    p.box(0,.886,-.491,.258,.252,.306,tan);
    p.box(0,.915,-.49,.264,.026,.311,wood);
    p.rod([0,.954,.398],[0,.954,.525],.048,iron,.064);
    p.rod([0,.954,.526],[0,.954,.533],.051,lamp);
  }else{
    spoked(root,.501,-.901,[-.522,.522],iron);
    p.rod([-.593,.501,-.901],[.593,.501,-.901],.037,iron);
    p.box(0,.646,-.914,.851,.24,.696,k);
    p.box(0,.765,-.893,.824,.132,.626,red);
    p.box(0,1.053,-1.256,.871,.805,.109,k);
    p.box(0,.409,-.286,.776,.081,.497,wood);
    for(const s of sides){
      p.rod([s*.38,.365,-.186],[s*.398,.525,-.946],.034,wood);
      p.box(s*.40,.942,-.951,.043,.353,.562,k);
      p.box(s*.397,1.118,-.951,.065,.041,.609,brass);
      p.rod([s*.365,.431,-.531],[s*.298,.776,.714],.032,wood,.025);
      p.rod([s*.298,.776,.714],[s*.293,.942,1.393],.025,iron,.023);
      p.box(s*.419,.622,-1.251,.069,.123,.07,red);
      for(let j=0;j<3;j++)p.rod([.431*s,.96,-.766],[s*.449,1.231+j*.094,-1.389],.018,iron);
    }
    p.box(0,1.311,-1.342,.906,.256,.127,navy);
    p.rod([-.293,.942,1.393],[.293,.942,1.393],.021,tan);
    if(id%2){
      for(const s of sides)p.rod([s*.433,.969,-.841],[s*.46,1.805,-.406],.012,iron);
      const hoop=[[-1.363,1.392],[-1.369,1.701],[-1.232,1.837],[-1.098,1.887],[-.527,1.87],[-.354,1.806],[-.383,1.732]];
      for(let i=1;i<hoop.length;i++){
        const a=hoop[i-1],b=hoop[i];
        p.quad([-.471,a[1],a[0]],[.471,a[1],a[0]],[.471,b[1],b[0]],[-.471,b[1],b[0]],navy);
        p.rod([-.476,b[1],b[0]],[.476,b[1],b[0]],.011,brass);
      }
    }
    const suit=id%2?navy:0x703338;
    driver(p,0,1.496,-.976,suit);
    if(!(id%2))p.ball(0,1.508,-1.051,.132,.149,.097,ink);
    for(const s of sides){
      p.rod([s*.097,.892,-.974],[s*.097,.876,-.501],.109,suit,.088);
      p.rod([s*.097,.878,-.501],[s*.097,.521,-.32],.079,suit,.054);
      p.ball(s*.097,.49,-.264,.067,.054,.124,iron);
    }
  }
  const lean=cycle?.216:.172;
  p.rod([0,y-.021,z],[0,y+.433,z+lean],.146,coat,.18,8);
  p.box(0,y+.008,z,.301,.065,.233,navy);
  p.rod([0,y+.374,z+lean],[0,y+.556,z+lean+.054],.069,skin,.061);
  const hat=cycle?(id%2?iron:0):tan;
  const eye=y+.637,face=z+lean+.068;
  citizenHead(root,{headAnchor:[0,eye,face],skin,hat,female:false},id+1);
  p.rod([0,eye-.136,face-.016],[0,eye-.062,face],.055,skin,.047);
  if(hat===tan){
    p.rod([0,eye+.052,face],[0,eye+.184,face],.216,hat,.025,16);
    p.rod([0,eye+.046,face],[0,eye+.054,face],.216,wood,.216,16);
  }else if(hat){
    p.rod([0,eye+.051,face],[0,eye+.132,face],.092,iron,.074,14);
    p.ball(0,eye+.056,face+.072,.081,.012,.064,iron,12);
  }
  p.rod([0,y+.401,z+lean],[0,y+.472,z+lean+.03],.101,coat,.077);
  for(const s of sides){
    const a=[s*.166,y+.402,z+lean],b=[s*.219,y+.162,z+(cycle?.244:-.035)];
    const c=cycle?[s*.258,1.097,.338]:[s*.296,.822,.854];
    p.ball(...a,.069,.074,.073,coat,6);p.rod(a,b,.079,coat,.055);p.rod(b,c,.048,cycle?coat:skin,.037);
    p.ball(...c,.039,.052,.054,skin,6);
    const upper=new Part(),lower=new Part();
    upper.rod([0,0,0],[0,-.443,0],.087,navy,.067,7);
    lower.rod([0,.027,0],[0,-.416,0],.063,cycle?navy:skin,.04,7);
    lower.ball(0,-.415,.047,.061,.049,.126,iron);
    if(cycle)lower.box(0,-.456,.043,.139,.019,.123,wood);
    const thigh=upper.attach(root),calf=lower.attach(thigh);
    thigh.position.set(s*.104,y,z);
    thigh.name='thigh';calf.position.y=-.443;
  }
}

// Match the foot arc to the rotating crank or the push and recovery phases.
// Pose state lives on the individual clone, never on its shared geometry.
export function poseVehicle(root,timeSeconds,speedMps){
  const d=root.userData;
  const cycle=d.kind==='cycle';
  if(!cycle&&d.kind!=='rickshaw')return;
  const speed=Number.isFinite(speedMps)?speedMps:0;
  const dt=d.lastTime===undefined?0:Math.min(.1,Math.max(0,timeSeconds-d.lastTime));
  d.lastTime=timeSeconds;
  d.distance=(d.distance??0)+dt*speed;
  const step=cycle?4.66:1.835;
  const amount=cycle?1:Math.min(1,Math.abs(speed)*.89);
  for(const part of root.children){
    if(part.name==='spokes')part.rotation.x=d.distance/part.position.y;
    if(part.name!=='thigh')continue;
    const phase=d.distance*tau/step+(part.position.x<0?pi:0);
    const y=part.position.y-(cycle?.371+.157*cos(phase):.11+.179*amount*Math.max(0,.292-sin(phase))**1.62);
    const z=cycle?.12+.157*sin(phase):amount*.291*cos(phase);
    const l=Math.min(.858,Math.hypot(y,z));
    part.rotation.x=-Math.atan2(z,y)-Math.acos((l*l+.443**2-.416**2)/(2*.443*l));
    part.children[0].rotation.x=pi-Math.acos((.443**2+.416**2-l*l)/(2*.443*.416));
  }
}


function junk(p,id){
  const hull=id%2?0x493423:0x51392a;
  const profile=[[-8.9,1.5,2.3],[-6.03,2.093,1.78],[-2.101,2.304,1.39],[1.54,2.283,1.33],[5.028,1.852,1.51],[7.78,1.153,1.992],[8.922,.272,2.204]];
  let last;
  for(const [z,w,y] of profile){
    const points=[[-w,y],[-w*.88,y*.52],[-w*.58,-.458],[w*.58,-.458],[w*.88,y*.52],[w,y]].map(([x,t])=>[x,t,z]);
    if(last){
      p.strip(last,points,hull,false);
      for(const [j,s] of [[0,-1],[5,1]]){
        const a=last[j],b=points[j];
        p.rod(a,b,.076,tan);
        p.rod([a[0]*.949,a[1]*.73,a[2]],[b[0]*.949,b[1]*.73,b[2]],.051,wood);
        p.rod([a[0]*.92,a[1],a[2]],[a[0]*.92,a[1]+.419,a[2]],.053,hull);
        if(Math.abs(z)>5)p.rod([a[0]*.92,a[1]+.38,a[2]],[b[0]*.92,b[1]+.38,b[2]],.034,tan);
        if(z>7&&z<8)p.ball(s*1.098,1.703,z,.106,.131,.169,cream);
      }
    }
    if(!last||z>8)for(let i=1;i<5;i++)p.tri(points[0],points[i],points[i+1],hull);
    last=points;
  }
  for(const z of [-5.71,-4.821,-3.936,-3.048,-2.16,-1.272,-.384]){
    let a;
    for(let j=0;j<=10;j++){
      const t=pi*j/10,b=[cos(t)*1.704,1.324+sin(t)*1.229,z];
      if(a){
        p.quad(a,b,[b[0],b[1],z+.872],[a[0],a[1],z+.872],0xa38558);
        p.rod(a,b,.037,wood);
      }
      a=b;
    }
  }
  for(const z of [1.218,2.43,3.636]){
    p.box(0,1.726,z,2.856,.831,1.114,tan);
    for(const x of [-1.081,-.334,.447,1.17])p.box(x,2.149,z,.064,.032,1.105,wood);
  }
  function sail(z,h,offset,battens){
    const radius=h/7.8, fabric=[0xc1a274,0x81513a,0x9f7150][id%3];
    p.rod([0,1.389,z],[0,h+.614,z-.416],.112,wood,.062,8);
    const tip=[0,h+.484,z-.414];
    for(const s of sides)p.rod(tip,[s*1.743,1.598,z-.148],.022,tan);
    p.rod(tip,[0,1.503,z+(z<0?-3.212:2.607)],.024,wood);
    let a;
    for(let i=0;i<=battens;i++){
      const t=i/battens,w=h*.473*(.758+.242*t),y=offset+(h-offset)*t;
      const b=[];
      for(let j=0;j<=4;j++){
        const f=j/4,d=w*(f-.29)-radius*t;
        b.push([d*.451+.392*sin(pi*f),y+(f-.29)*t*h*.109,z+d*.882]);
      }
      if(a){
        for(let j=0;j<4;j++)p.quad(a[j],a[j+1],b[j+1],b[j],fabric);
        for(const j of [0,4])p.rod(a[j],b[j],.027,wood);
      }
      for(let j=0;j<4;j++)p.rod(b[j],b[j+1],.036,i===0||i===battens?wood:0x67482c);
      if(!i)p.rod(b[0],[0,1.451,z-3.62],.024,tan);
      a=b;
    }
  }
  sail(-1.5,12.94,3.477,11);sail(4.783,9.566,2.83,8);
  driver(p,-.622,3.407,-6.803,navy);
  for(const s of sides)p.rod([-.622+s*.103,2.953,-6.803],[-.622+s*.199,1.915,-6.79],.102,iron);
}

const sizes={
  sedan:[4.8,1.86],tram:[10.4,2.45],bus:[8.2,2.45],
  rickshaw:[3.1,1.2],cycle:[1.87,.63],junk:[18,4.8]
};
// Ground at 0, or water at 0 for the junk. Positive Z points forward.
// Each group can be cloned recursively; the caller owns shared resources.
export function eraVehicle(kind,variant=0,player=false,service){
  const dims=sizes[kind];
  if(!dims)throw new RangeError('Unknown historic vehicle '+kind);
  const root=new T.Group(),p=new Part(),id=Math.abs(variant|0);
  root.name='1936 '+kind;
  root.userData={kind,length:dims[0],width:dims[1]};
  if(kind==='cycle'||kind==='rickshaw')root.userData.distance=(id%13)*.843;
  if(kind==='sedan')saloon(p,root,id,player);
  else if(kind==='bus'||kind==='tram')transit(p,root,id,kind==='bus',service);
  else if(kind==='junk')junk(p,id);
  else lightTransport(p,root,id,kind==='cycle');
  p.attach(root);
  poseVehicle(root,0,0);
  return root;
}
