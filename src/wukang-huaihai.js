// 兴国大厦 · WK 1946. OSM 1117538713 describes the residential wings.
// https://www.shcn.gov.cn/col7344/20220824/1220673.html (two retail floors)
// https://www.taiwu.com/zufang/TWZ2026072800283-1.html (26 floors)
// The lower shopfront and upper bay shapes are fitted to the supplied views
// along Huaihai Rd and constrained by the existing Xingguo Rd kerb.
const c=.808513, s=Math.sqrt(1-c*c);
const at=(u,v,y)=>[-5989.6+c*u-s*v,y,2248.9-s*u-c*v];
const back=[[26.47,16.48],[26.35,25.84],[16.2,26.67],[16.3,35.14],[6.87,35.44],[5.9,27.99],[-2.09,21.93],[-9.4,20.57]];
const start=-6-4.5*Math.PI/2, bend=9.15+11*1.16, end=bend+9.57;
function lower(u,d=0){
  const x=u<0?-6:9.15, r=u<0?4.5:11;
  const a=u<0?Math.min(0,(u-x)/r):Math.min(1.16,Math.max(0,(u-x)/r));
  if(a===0)return [u,-d];
  const run=Math.max(0,u-bend);
  return [x+(r+d)*Math.sin(a)+run*Math.cos(a),r-(r+d)*Math.cos(a)+run*Math.sin(a)];
}
function strip(a,b,emit){
  // Shared arc stations avoid scalloping or crossing the storefront at seams.
  const pts=[start,-6,9.15,bend,end];
  for(let i=1;i<10;i++)pts.push(start+(-6-start)*i/10);
  for(let i=1;i<17;i++)pts.push(9.15+(bend-9.15)*i/17);
  let prev=a;
  for(const u of pts.sort((l,r)=>l-r))if(u>a+.0001&&u<b-.0001){emit(prev,u);prev=u;}
  if(b>prev+.0001)emit(prev,b);
}
const shopPlan=[];
strip(start,end,u=>shopPlan.push(lower(u)));
shopPlan.push(lower(end),...back);
export function huaihaiPodium(){return shopPlan.map(([u,v])=>{const [x,,z]=at(u,v,0);return [x,z];});}

const tile=[.589,.553,.502], sill=[.723,.706,.666], ceramic=[.524,.482,.455], rib=[.428,.39,.356];
const shadow=[.18,.17,.17], seam=[.205,.20,.2], aluminium=[.48,.50,.51], shade=[.265,.281,.296];
const seal=[.045,.052,.062], black=[.024,.03,.043], brick=[.35,.151,.124], glow=[1,.78,.41];
const paneTints=[[.65,.711,.791],[.31,.405,.50],[.435,.538,.625],[.823,.796,.744]];
const trace=(ctx,w,h)=>{ctx.save();ctx.scale(w/1024,h/256);ctx.textAlign='center';ctx.textBaseline='middle';};
function wordmark(ctx,w,h){
  trace(ctx,w,h);ctx.fillStyle='#1b202a';ctx.fillRect(0,0,1024,256);
  ctx.fillStyle='#303645';for(let x=0;x<1024;x+=13)ctx.fillRect(x,0,2,256);
  ctx.scale(.78,1);ctx.fillStyle='#fffdf2';ctx.font='italic 900 208px Arial';ctx.fillText('WK',308,143);
  ctx.font='italic 200px Arial';ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=6;ctx.strokeText('°1946',741,142);
  ctx.font='bold 96px sans-serif';ctx.fillText('和',1092,79);ctx.fillText('集',1092,174);ctx.restore();
}
function fashion(ctx,w,h){
  // Illustrated winter display in place of the campaign portrait.
  trace(ctx,w,h);
  const fill=(x,y,r,l,colors)=>{
    const g=ctx.createLinearGradient(x,y,x+r,y+l);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));ctx.fillStyle=g;
  };
  fill(0,0,760,16,['#946349','#e6ccc0','#e9e9e5','#c6ccce']);ctx.fillRect(0,0,1024,256);
  ctx.translate(354,142);ctx.scale(2,1);ctx.rotate(-.23);
  for(let n=0;n<2;n++){
    const x=n?6:-62;
    fill(x,-50,124,52,n?['#2e2026','#945244','#381d1b']:['#854938','#512c26','#392322']);
    ctx.fillRect(x-29,-33,137,157);ctx.fillStyle='#bb845c';ctx.fillRect(x-28,-4,135,2);
    ctx.strokeStyle=n?'#45231d':'#925f44';ctx.lineWidth=7;ctx.beginPath();ctx.arc(x+39,-27,34,Math.PI,Math.PI*2);ctx.stroke();
    ctx.fillStyle='#d9b785';ctx.fillRect(x+36,-10,7,15);
  }
  ctx.fillStyle='#dab48b';ctx.font='bold 6px Georgia';ctx.fillText('TEENIE WEENIE',45,21);
  ctx.rotate(.23);ctx.scale(.5,1);ctx.translate(-354,-142);
  ctx.fillStyle='#fffdf5';ctx.font='bold 27px Georgia';ctx.fillText('TEENIE  WEENIE',808,130,343);
  ctx.font='13px Georgia';ctx.fillText('H E R I T A G E',808,153);ctx.restore();
}
function boutique(ctx,w,h){
  trace(ctx,w,h);ctx.fillStyle='#dbd9ce';ctx.fillRect(0,0,1024,256);
  ctx.shadowColor='#99622a';ctx.shadowBlur=6;ctx.shadowOffsetY=5;ctx.fillStyle='#fffae4';
  ctx.font='bold 157px Georgia';ctx.fillText('TEENIE',269,140,350);ctx.fillText('WEENIE',770,140,356);
  ctx.fillStyle='#c79850';ctx.beginPath();ctx.ellipse(515,127,59,106,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fffdf2';ctx.font='italic bold 60px Georgia';ctx.fillText('Teenie',510,104,100);
  ctx.fillText('Weenie',515,161,100);ctx.restore();
}
function bank(ctx,w,h){
  trace(ctx,w,h);ctx.fillStyle='#d6d4ce';ctx.fillRect(0,0,1024,256);
  ctx.shadowOffsetY=6;ctx.shadowColor='#605550';ctx.shadowBlur=5;ctx.scale(.58,1);
  ctx.fillStyle='#292e37';ctx.font='900 137px Arial';ctx.fillText('ICBC',293,141);
  ctx.strokeStyle='#b32832';ctx.lineWidth=14;ctx.beginPath();ctx.arc(574,134,84,0,Math.PI*2);ctx.stroke();
  ctx.beginPath();ctx.moveTo(519,92);ctx.lineTo(629,92);ctx.moveTo(574,90);ctx.lineTo(574,178);
  ctx.moveTo(519,176);ctx.lineTo(629,176);ctx.stroke();
  ctx.font='bold 142px "PingFang SC",sans-serif';ctx.fillText('中国工商银行',1136,130);ctx.restore();
}
function corner(ctx,w,h){
  trace(ctx,w,h);ctx.fillStyle='#504948';ctx.fillRect(0,0,1024,256);
  ctx.fillStyle='#695c58';for(let x=0;x<1024;x+=9)ctx.fillRect(x,0,2,256);
  ctx.fillStyle='#ff4a4c';ctx.shadowColor='#f4212b';ctx.shadowBlur=13;ctx.font='700 126px Arial';
  ctx.fillText('WK 1946',512,89);ctx.fillRect(0,154,1024,5);
  ctx.font='700 49px Arial';ctx.fillText('X I N G G U O    R O A D',512,209);ctx.restore();
}

export function huaihaiTower(data,solid,windows,sign){
  if(data[5]!==1117538713 || !windows?.wall)return false;
  const top=data[0], deck=9.35,storey=(top-deck-.63)/24;
  const quad=(...args)=>solid.quad(...args);
  const profile={use:1,seed:1946,casement:true};
  function glass(a,b,A,B,bay,floor,n=1,tint=paneTints[2],use=1){
    const u=(bay%8+.024)/8,v=(floor%8+.03)/8,U=u+(n-.048)/8,V=v+.796/8;
    windows.wall(a,b,A,B,tint,[[u,v],[U,v],[U,V],[u,V]],profile,bay,bay+n,floor,floor+1,use);
  }
  const front=(x,y,d)=>at(...lower(x,d),y);
  function panel(a,b,y,Y,d,col){
    strip(a,b,(x,z)=>quad(front(x,y,d),front(z,y,d),front(z,Y,d),front(x,Y,d),col));
  }
  function run(a,b,y,Y,d,D,col){
    panel(a,b,y,Y,D,col);
    strip(a,b,(x,z)=>{
      quad(front(x,y,d),front(z,y,d),front(z,y,D),front(x,y,D),shadow);
      quad(front(x,Y,D),front(z,Y,D),front(z,Y,d),front(x,Y,d),col);
    });
    for(const x of [a,b])quad(front(x,y,d),front(x,y,D),front(x,Y,D),front(x,Y,d),col);
  }
  function shopGlass(a,b,y,Y,d,bay){
    strip(a,b,(x,z)=>glass(front(x,y,d),front(z,y,d),front(z,Y,d),front(x,Y,d),
      bay,y>4?1:0,Math.max(1,Math.round((z-x)/1.3)),paneTints[2],4));
  }
  function board(a,b,y,Y,d,name,draw){
    if(!sign)return;
    strip(a,b,(x,z)=>{
      const u=(x-a)/(b-a),v=(z-a)/(b-a);
      sign('wk-xg-'+name,draw,front(x,y,d),front(z,y,d),front(z,Y,d),front(x,Y,d),[[u,0],[v,0],[v,1],[u,1]]);
    });
  }
  function vault(u,r,y,base,index){
    const a=u-r,b=u+r;
    shopGlass(a,b,base,y,.059,index);
    for(const x of [a,b])run(x-.026,x+.026,base,y,.004,.095,seal);
    for(let i=0;i<14;i++){
      const p=Math.PI*(i/14-1),q=p+Math.PI/14;
      const x=u+r*Math.cos(p),z=u+r*Math.cos(q),l=y-r*Math.sin(p),h=y-r*Math.sin(q);
      const fan=r>1 ? [.115,.129,.122] : [.102,.106,.124];
      solid.tri(front(u,y-.004,.068),front(x,l,.068),front(z,h,.068),fan);
      if((i&1)===0&&i>0)quad(front(u-.012,y,.084),front(u+.012,y,.084),
        front(x+.012,l,.084),front(x-.012,l,.084),seal);
      quad(front(x,l,.078),front(z,h,.078),front(z,h+.066,.078),front(x,l+.066,.078),seal);
    }
    panel(a,b,y-.03,y+.008,.094,seal);
    panel(u-.018,u+.018,base,y-.01,.081,seal);
  }
  panel(start,end,-.24,deck,0,ceramic);
  run(start,end,.08,.41,0,.084,shade);
  const left=3.1,right=16.05;
  // Horizontal clinker strips beneath the lit curved advertisement.
  panel(start,left,.37,3.91,.011,[.397,.295,.187]);
  for(let i=.43;i<3.91;i+=.091)panel(start,left,i,i+.016,.017,[.244,.171,.126]);
  for(let i=0;i<6;i++){
    const x=-8.65+2.07*i;vault(x,.51,2.58,.48,i);
    panel(x-.5,x+.5,.48,1.31,.093,[.096,.102,.109]);
    panel(x-.44,x+.44,.52,1.25,.102,[.051,.063,.077]);
  }
  shopGlass(start+.1,-9.83,.34,3.71,.06,6);
  for(const u of [start+.14,-11.7,-10.35,-9.9])run(u-.044,u+.044,.25,3.75,.04,.13,seal);
  run(start,left,3.62,3.8,-.04,.54,black);run(start,left,3.8,3.93,-.02,.36,seal);
  run(start,left,3.93,4.86,-.01,.22,sill);board(-9.7,1.1,3.94,4.85,.25,'fashion',boutique);
  board(start,left,4.97,8.79,.095,'display',fashion);
  for(const y of [4.87,8.8])run(start,left,y,y+.084,0,.16,glow);
  run(start,right,8.91,9.63,0,.14,black);
  board(-8.25,-1.45,8.92,9.62,.16,'wk',wordmark);
  // Bank arches, upper shopping gallery and a dark chevron frieze.
  panel(left,right,.42,4.08,.018,shade);
  panel(left,right,4.11,8.54,.019,brick);
  run(left,right,3.63,4.76,-.02,.38,sill);board(left+.61,right-1,3.67,4.71,.42,'bank',bank);
  run(left,right,4.77,4.84,.02,.27,brick);
  const pitch=(right-left)/3;
  for(let i=0;i<3;i++){
    const x=left+i*pitch;
    vault(x+pitch*.5,1.45,1.97,.39,i+6);
    shopGlass(x+.28,x+pitch-.28,5.65,7.91,.074,12+i*4);
    run(x+.21,x+pitch-.21,5.52,5.65,.06,.22,sill);
    for(let k=1;k<4;k++){
      const m=x+pitch*k*.25;panel(m-.027,m+.027,5.66,7.91,.093,seal);
    }
    panel(x+.26,x+pitch-.26,7.43,7.48,.097,seal);
    panel(x,x+pitch,7.96,8.94,.062,seal);
    for(const dir of [-1,1])for(let j=-2;j<=2;j++){
      const p=x+.5*pitch,q=x+(.50+.44*dir)*pitch,Y=8.43+j*.18;
      quad(front(p,8.43,.097),front(q,Y,.097),front(q,Y+.037,.097),front(p,8.47,.097),shade);
    }
  }
  for(let i=0;i<=3;i++){
    const u=left+i*pitch;
    run(u-.21,u+.21,4.84,9.22,.02,.24,sill);
    for(const y of [7.92,8.92,9.2])run(u-.25,u+.25,y,y+.074,.17,.32,aluminium);
  }
  // A low florist's trough and iron rails separate the branch from the pavement.
  for(const x of [4.15,11.91]){
    run(x,x+2.69,.105,.61,.04,.656,ceramic);
    run(x-.04,x+2.73,.61,.68,.04,.697,sill);
    run(x+.035,x+2.655,.68,.795,.12,.622,[.036,.087,.034]);
    for(let j=0;j<63;j++){
      const a=x+.10+(j*47%64)*.039, y=.749+(j*19%13)*.013, d=.337+(j*17%31)*.01;
      const red=j%4===0?[.368,.024,.042]:[.554,.031,.057];
      solid.tri(front(a-.076,y,d),front(a+.021,y-.117,d+.016),front(a+.084,y+.11,d-.014),[.063,.116,.034]);
      quad(front(a-.054,y,d),front(a+.056,y-.012,d),front(a+.045,y+.064,d+.014),front(a-.036,y+.098,d+.018),red);
    }
    for(let j=0;j<17;j++){
      const a=x+.073+.16*j;panel(a-.012,a+.012,.68,1.49,.173,seal);
    }
    for(const y of [1.27,1.45])panel(x,x+2.69,y,y+.039,.178,seal);
  }
  // The red-lit shop at the bend toward Xingguo Road.
  shopGlass(right,end,.39,9.39,.065,32);
  for(let u=right+.3;u<end;u+=1.34)run(u-.052,u+.052,.31,9.44,.064,.18,seal);
  run(right,end,8.94,9.61,.04,.22,tile);
  run(right,end,3.5,4.79,.034,.58,black);
  board(right+.05,25.82,3.54,4.87,.61,'corner',corner);
  for(const h of [3.38,4.77])run(right,25.96,h,h+.071,.04,.63,[1,.075,.074]);
  for(const u of [right+.52,24.86]){
    run(u-.59,u+.59,.21,3.51,.004,.49,black);
    for(const y of [1.4,2.3,3.21])panel(u-.59,u+.59,y,y+.052,.52,[1,.07,.07]);
  }
  // Back, service driveway and roof. These surfaces follow the L-shaped
  // residential block on the side adjoining the secondary building.
  function cap(plan,y,center,col){
    const hub=at(...center,y);
    for(let i=0;i<plan.length;i++)solid.tri(hub,at(...plan[i],y),at(...plan[(i+1)%plan.length],y),col);
  }
  cap(shopPlan,deck,[12,18],shade);
  function reverse(plan,base,high){
    for(let i=0;i<plan.length-1;i++){
      const a=plan[i],b=plan[i+1];
      quad(at(...a,base),at(...b,base),at(...b,high),at(...a,high),tile);
      const x=b[0]-a[0],z=b[1]-a[1],len=Math.hypot(x,z);
      if(len<2.5)continue;
      const pt=(u,y)=>at(a[0]+x*u+.041*z/len,a[1]+z*u-.041*x/len,y);
      const n=Math.max(1,Math.round(len/2.9));
      for(let j=0;j<n;j+=1){
        const a=(j+.21)/n,b=(j+.79)/n;
        for(let k=0;k<(base>0?24:2);k++){
          const y=base+k*(base>0?storey:4.45)+(base>0?.76:1.06),Y=y+(base>0?1.43:2.17);
          glass(pt(a,y),pt(b,y),pt(b,Y),pt(a,Y),80+i*8+j,k,1,paneTints[(j+k+i)%4]);
        }
      }
    }
  }
  reverse([lower(end),...back,lower(start)],-.21,deck);

  // The two curved loggias turn in opposite directions on either side of
  // the projecting rectangular stack. The front bay contains unglazed floors.
  const arcL=[],arcR=[];
  for(let i=0;i<=7;i++){
    const t=i*Math.PI/14;
    arcL.push([-4.7+4*Math.sin(t),7.56+4*Math.cos(t)]);
    arcR.push([15.49+5.43*Math.sin(t),10.29-5.11*Math.cos(t)]);
  }
  const leftEnd=[-9.27,12.07];
  const tower=[leftEnd,...arcL,[0,1.18],[9.14,1.18],[9.74,4.54],...arcR,[23.06,15.37],...back];
  const upper=top-.65;
  cap(tower,upper,[8.15,18],shade);
  const around=[[23.06,15.37],...back,leftEnd];
  reverse(around,deck,upper);
  const wall=(a,b,y,Y,col)=>quad(at(...a,y),at(...b,y),at(...b,Y),at(...a,Y),col);
  for(let k=0;k<tower.length;k++){
    const a=tower[k],b=tower[(k+1)%tower.length];
    wall(a,b,upper,top-.09,tile);wall(a,b,top-.09,top,[.725,.729,.71]);
    const inset=p=>[p[0]+(8-p[0])*.011,p[1]+(18-p[1])*.011];
    wall(inset(a),inset(b),upper,top,shade);
    quad(at(...a,top),at(...b,top),at(...inset(b),top),at(...inset(a),top),sill);
  }
  // Vertical piers, isolated condenser racks and rain pipes.
  function flatFront(a,b,layout,lines){
    const X=b[0]-a[0],V=b[1]-a[1],w=Math.hypot(X,V);
    const p=(x,y,d)=>at(a[0]+(X*x+V*d)/w,a[1]+(V*x-X*d)/w,y);
    const bar=(x,z,y,Y,d,col)=>quad(p(x,y,d),p(z,y,d),p(z,Y,d),p(x,Y,d),col);
    function ledge(x,z,y,Y,d,col){
      bar(x,z,y,Y,d,col);
      quad(p(x,y,0),p(z,y,0),p(z,y,d),p(x,y,d),shadow);
      quad(p(x,Y,d),p(z,Y,d),p(z,Y,0),p(x,Y,0),sill);
      for(const X of [x,z])quad(p(X,y,0),p(X,y,d),p(X,Y,d),p(X,Y,0),ceramic);
    }
    wall(a,b,deck,upper,tile);
    for(let x=.23;x<w-.04;x+=.238)bar(x,x+.012,deck,upper,.013,rib);
    for(const x of lines){
      bar(x-.103,x+.103,deck,upper,.023,ceramic);
      ledge(x-.048,x+.045,deck,upper,.115,sill);
    }
    for(let i=0;i<24;i++){
      const y=deck+i*storey;
      for(let j=0;j<5;j++)bar(0,w,y+j*.41,y+j*.41+.013,.017,rib);
      for(const [x,width,n,ac] of layout){
        const l=x-width*.5,r=x+width*.5;
        glass(p(l,y+.8,.042),p(r,y+.8,.042),p(r,y+2.20,.042),p(l,y+2.20,.042),n,i+2,
          1,paneTints[(i*3+n)%4]);
        bar(l-.032,r+.032,y+.705,y+.8,.085,sill);
        if(!ac || (n*2+3*i)%11===3)continue;
        const L=x-.49,R=x+.49;
        ledge(L,R,y+.13,y+.73,.479,aluminium);
        bar(x-.362,x+.34,y+.19,y+.68,.494,shade);
        for(let j=0;j<4;j++)bar(L-.09,R+.09,y+.14+.17*j,y+.171+.17*j,.555,sill);
        for(const X of [L-.077,R+.077]){
          bar(X-.018,X+.018,y+.105,y+.818,.55,aluminium);
          quad(p(X,y+.759,.01),p(X,y+.759,.56),p(X,y+.79,.56),p(X,y+.79,.01),aluminium);
        }
      }
    }
  }
  flatFront(leftEnd,arcL[0],[[1.31,1.47,1,1],[3.36,1.228,2,1]],[2.33]);
  flatFront(arcL.at(-1),[0,1.18],[[1.84,1.39,3,0],[4.84,1.5,4,1]],[5.95]);
  flatFront([0,1.18],[9.14,1.18],[[1.17,1.47,7,1],[2.86,1.1,8,1],[8.11,1.26,11,0]],[.23,2.093,7.3,8.97]);
  flatFront([9.14,1.18],[9.74,4.54],[[1.76,1.48,12,0]],[.37]);
  flatFront([9.74,4.54],arcR[0],[[1.21,1.49,13,1],[3.93,1.44,14,1]],[.16,2.65,5.33]);
  flatFront(arcR.at(-1),around[0],[[1.05,1.22,18,1],[3.6,1.56,19,0]],[2.1]);
  for(let i=0;i<24;i++){
    const y=deck+storey*i,Y=y+storey;
    for(const arc of [arcL,arcR]){
      const open=arc===arcL && (i===2||i===5||i===19);
      for(let j=1;j<arc.length;j++){
        const a=arc[j-1],b=arc[j];
        wall(a,b,y,y+.87,ceramic);wall(a,b,y+.87,y+.97,sill);
        if(!open)glass(at(...a,y+.97),at(...b,y+.97),at(...b,Y-.22),at(...a,Y-.22),
          (arc===arcL?21:31)+Math.floor(j/2),i+2,1,paneTints[(i+(arc===arcL?1:0))%4]);
        else wall(a,b,y+.97,Y-.22,seal);
        const dx=(b[0]-a[0])*.035,dv=(b[1]-a[1])*.035;
        wall([a[0]+dv,a[1]-dx],[a[0]+dv+dx,a[1]-dx+dv],y+.96,Y-.219,aluminium);
        wall(a,b,Y-.22,Y-.133,shadow);wall(a,b,Y-.133,Y,sill);
      }
    }
    const l=3.59,r=7.08,h=1.18,open=[1,5,12,21].includes(i);
    const q=(u,v)=>at(u,.027,v);
    const panel=(x,X,m,M,col)=>quad(q(x,m),q(X,m),q(X,M),q(x,M),col);
    panel(l,r,y+.12,y+.996,tile);
    for(const t of [.18,.38,.89])quad(at(l,.005,y+t),at(r,.005,y+t),at(r,.005,y+t+.035),at(l,.005,y+t+.035),rib);
    quad(q(l,y+.12),q(r,y+.12),at(r,h,y+.12),at(l,h,y+.12),shadow);
    for(const x of [l,r])wall([x,.027],[x,h],y+.12,y+.996,ceramic);
    const v=open?1.12:.109;
    glass(at(l,v,y+.996),at(r,v,y+.996),at(r,v,Y-.102),at(l,v,Y-.102),45,i+2,2,paneTints[(i*3)%4]);
    for(const x of [l,r]){
      if(!open)wall([x,.109],[x,h],y+.996,Y-.102,shade);
      panel(x-.033,x+.033,y+.995,Y-.098,sill);
    }
    if(!open)for(let j=1;j<4;j++){
      const u=l+(r-l)*j/4;panel(u-.026,u+.026,y+.995,Y-.102,sill);
    }
    panel(l,r,y+.988,y+1.063,sill);panel(l,r,Y-.103,Y+.006,sill);
    quad(q(l,Y-.103),q(r,Y-.103),at(r,h,Y-.103),at(l,h,Y-.103),shadow);
    if(open)quad(q(l,y+.995),q(r,y+.995),at(r,h,y+.995),at(l,h,y+.995),ceramic);
  }
  return true;
}
