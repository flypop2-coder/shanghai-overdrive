// Huaihai Rd / Yuqing Rd / Tianping Rd. The street elevations and proportions
// come from the supplied intersection and courtyard photos. The return walls,
// tile ridges and upper setbacks are estimates on the mapped building rings.
// Shop location: https://gs.ctrip.com/html5/you/foods/fooddetail/2/122721789.html
const corner=1125899907525065, red=334929793186052;
const court=1125899907525060, lane=1125899907525059;
const r=5.62, sweep=1.515, theta=2.596+sweep;
const arc=(t,d=0)=>[-5945.47+(r+d)*Math.cos(theta-sweep*t),2250.57+(r+d)*Math.sin(theta-sweep*t)];
const steps=16;
const cornerRing=[[-5933.2,2263],[-5944.6,2244.4],
  ...Array.from({length:steps+1},(_,i)=>arc(i/steps)),[-5941.4,2268.1]];

export const tianpingSites=new Map([
  [corner,{height:11.24,ring:cornerRing}],[red,{height:8.8}],
  // Keep a walking strip between the two opposite eaves and the
  // carriageways where the side streets almost meet.
  [court,{height:10.6,ring:[[-5956.4,2317.2],[-5956.4,2310.4],[-5941.2,2303.5],
    [-5945.6,2293.8],[-5959.57,2300.02],[-5960.57,2316.73]]}],[lane,{height:8.7}]
]);

const cream=[.72,.67,.565], chalk=[.81,.777,.692], ochre=[.59,.536,.438], plaster=[.58,.54,.46];
const rust=[.36,.13,.082], oxblood=[.19,.047,.027], wood=[.102,.05,.031];
const shade=[.084,.071,.055], iron=[.026,.028,.026], dark=[.043,.073,.065];
const zinc=[.23,.234,.215], olive=[.056,.145,.096], stone=[.33,.315,.273];
const clay=[.187,.102,.074], slate=[.108,.087,.071], glow=[1,.786,.42];

function fascia(ctx,w,h) {
  ctx.fillStyle='#e8ddc3';ctx.fillRect(0,0,w,h);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#973127';ctx.font='bold 128px "Songti SC",serif';
  ctx.fillText('娄氏双囍老铺',w/2,99);
  ctx.fillStyle='#3f2722';ctx.font='bold 37px "PingFang SC",sans-serif';
  ctx.fillText('广 式 甜 品   ·   余 庆 路 店',w/2,207);
}

export function tianpingHouse(data,solid,windows,sign) {
  const id=data[5],site=tianpingSites.get(id);
  if(!site||!windows?.wall)return false;
  const ring=site.ring??data[2],H=site.height;
  const q=(...args)=>solid.quad(...args);
  const profile={seed:id%65536,casement:true,use:1};
  let group=0;

  // A facade station increases to the pedestrian's right. Projecting
  // features share the radial frame through the entire curved corner.
  function face(i,bow=false){
    const [x,z]=ring[i], [X,Z]=ring[(i+1)%ring.length],len=Math.hypot(X-x,Z-z);
    const u=(X-x)/len,v=(Z-z)/len,L=bow?sweep*r:len;
    const p=bow?(s,y,d=0)=>{const [a,b]=arc(s/L,d);return [a,y,b];}
      :(s,y,d=0)=>[x+u*s-v*d,y,z+v*s+u*d];
    function run(a,b,fn){
      const n=bow?Math.max(1,Math.ceil((b-a)/.54)):1;
      for(let j=0;j<n;j++)fn(a+(b-a)*j/n,a+(b-a)*(j+1)/n);
    }
    function panel(a,b,y,Y,d,col){
      run(a,b,(l,h)=>q(p(l,y,d),p(h,y,d),p(h,Y,d),p(l,Y,d),col));
    }
    function sill(a,b,y,Y,d,D,col,cap=col){
      run(a,b,(l,h)=>{
        q(p(l,y,D),p(h,y,D),p(h,Y,D),p(l,Y,D),col);
        q(p(l,Y,D),p(h,Y,D),p(h,Y,d),p(l,Y,d),cap);
        q(p(l,y,d),p(h,y,d),p(h,y,D),p(l,y,D),shade);
      });
      for(const s of [a,b])q(p(s,y,d),p(s,y,D),p(s,Y,D),p(s,Y,d),col);
    }
    function pane(a,b,y,Y,n,trim,dep=.066,shop=false){
      const tex=s=>(.06+.878*(s-a)/(b-a))/8;
      const bay=group++,c=shop?[.89,.655,.382]:[.43,.45,.408];
      const level=Math.floor(y/3.15);
      // Use only the glass portion of one curtain-wall atlas bay.
      run(a,b,(l,h)=>windows.wall(p(l,y,dep),p(h,y,dep),p(h,Y,dep),p(l,Y,dep),c,
        [[tex(l),.055/8],[tex(h),.055/8],[tex(h),.83/8],[tex(l),.83/8]],profile,
        bay+(l-a)/(b-a),bay+(h-a)/(b-a),level,level+1,shop?4:1));
      for(let j=0;j<=n;j++){
        const s=a+(b-a)*j/n;
        panel(s-.027,s+.027,y,Y,dep+.027,trim);
      }
      for(const top of [y,Y-.062,Y-(Y-y)*.24])panel(a,b,top,top+.062,dep+.043,trim);
      sill(a-.10,b+.10,y-.095,y,dep-.08,dep+.15,ochre,chalk);
    }
    function grille(a,b,y,Y,d){
      for(let at=a+.04;at<b;at+=.155)panel(at-.013,at+.013,y,Y,d,iron);
      for(const at of [y,y+.12,Y-.16,Y])panel(a,b,at,at+.035,d+.018,iron);
      for(const s of [a,b])q(p(s,y,.04),p(s,y,d),p(s,Y,d),p(s,Y,.04),iron);
    }
    function awning(a,b,y,col){
      q(p(a,y,.025),p(b,y,.025),p(b,y-.19,.54),p(a,y-.19,.54),col);
      panel(a,b,y-.276,y-.186,.54,col);
      for(const s of [a,b])solid.tri(p(s,y),p(s,y-.27,.54),p(s,y-.27),shade);
      for(let s=a+.09;s<b;s+=.19)
        q(p(s,y+.01,.025),p(s+.028,y+.01,.025),p(s+.028,y-.18,.54),p(s,y-.18,.54),shade);
    }
    function drain(s,y,Y,col){
      sill(s-.049,s+.049,y,Y,.007,.138,col);
      for(let at=y+.65;at<Y;at+=2.95)panel(s-.067,s+.067,at,at+.064,.15,zinc);
    }
    function cooler(s,y){
      sill(s-.43,s+.43,y,y+.57,.03,.38,stone,plaster);
      const fan=(a,t)=>p(s+.15+t*Math.cos(a),y+.29+t*Math.sin(a),.39);
      for(let k=0;k<12;k++)
        solid.tri(fan(0,0),fan(k*Math.PI/6,.232),fan((k+1)*Math.PI/6,.232),shade);
      for(let i=0;i<7;i++)panel(s-.414,s+.414,y+.06+i*.07,y+.084+i*.07,.406,zinc);
      for(const edge of [s-.36,s+.36])sill(edge-.034,edge+.034,y-.056,y,.004,.425,iron);
    }
    function tileCap(a,b,y,d){
      sill(a,b,y-.12,y+.03,d-.14,d+.14,slate);
      for(let s=a;s<b-.05;s+=.18){
        const t=Math.min(s+.17,b);
        q(p(s,y+.22,d-.08),p(t,y+.22,d-.08),p(t,y+.01,d+.19),p(s,y+.01,d+.19),clay);
        panel(s,t,y-.043,y+.035,d+.19,wood);
      }
    }
    return {L,p,panel,sill,pane,grille,awning,drain,cooler,tileCap};
  }

  // Recessed soffits, steel casements and the shallow projecting planter
  // parapets wrap the corner. The ground-floor curved fascia uses one UV run.
  function cornerFront(f,bow){
    const {L,p,panel,sill,pane,awning,drain,cooler}=f;
    const limit=bow?L:4.35;
    panel(0,L,-.1,H,0,cream);
    sill(0,L,0,.38,-.015,.085,stone);
    sill(0,L,H-.15,H,-.015,.27,ochre,chalk);
    sill(0,L,H-.28,H-.15,-.005,.14,chalk);
    for(const y of [3.87,7.19]){
      const count=bow?2:4,w=L/count;
      for(let k=0;k<count;k++){
        const s=(k+.5)*w,h=w*(bow ? .39 : k===0 ? .395 : .284);
        pane(s-h,s+h,y+.73,y+2.57,k?4:5,wood);
        if(bow||k===0||k===2){
          const l=s-h-.1,R=s+h+.1;
          sill(l,R,y+.12,y+.74,-.02,.56,cream,chalk);
          panel(l,R,y+.10,y+.18,.573,stone);
          panel(l,R,y+.67,y+.72,.574,chalk);
        }
        if(!bow&&k===3)awning(s-h-.11,s+h+.11,y+2.7,slate);
      }
      if(!bow)cooler(4.21,y+.83);
    }
    if(!bow){
      for(const s of [8.5,16.3])drain(s,.24,H-.27,ochre);
      pane(5.1,9.2,.68,3.02,6,wood);
      grilleWindow(f,10.5,12.65,1.02,2.95);
      pane(13.9,15.88,.21,2.76,3,wood);
      awning(13.65,16.1,2.92,oxblood);
      panel(4.61,13.23,3.25,3.33,.012,stone);
      // Small panels at the service door and edge of the shop.
      panel(14.77,15.04,1.23,1.72,.146,oxblood);
      panel(4.69,5.04,2.57,2.93,.076,dark);
      for(let j=0;j<3;j++)panel(4.72,4.99,2.63+j*.09,2.66+j*.09,.089,chalk);
    }
    panel(0,limit,.23,3.25,.011,wood);
    const count=bow?3:2;
    for(let j=0;j<count;j++){
      const a=limit*j/count,b=limit*(j+1)/count;
      pane(a+.095,b-.084,.54,3.035,3,wood,.094,true);
      sill(a,a+.10,.21,3.04,.01,.205,wood);
      panel(a+.14,b-.13,.21,.58,.188,oxblood);
      for(const frac of [.26,.73]){
        const x=a+(b-a)*frac;
        panel(x-.011,x+.011,2.47,2.97,.165,wood);
        panel(x-.084,x+.084,2.37,2.48,.167,glow);
      }
    }
    sill(0,limit,3.07,3.24,-.012,.68,stone,chalk);
    sill(0,limit,3.24,3.85,-.012,.52,chalk);
    panel(0,limit,3.79,3.85,.543,wood);
    if(bow&&sign){
      for(let i=0;i<6;i++){
        const a=L*.52+3.9*(i/6-.5),b=a+3.9/6;
        sign('yuqing-dessert',fascia,p(a,3.235,.586),p(b,3.235,.586),
          p(b,3.815,.586),p(a,3.815,.586),[[i/6,0],[(i+1)/6,0],[(i+1)/6,1],[i/6,1]]);
      }
    }
  }
  function grilleWindow(f,a,b,y,Y){
    f.pane(a,b,y,Y,3,dark);
    f.grille(a,b,y-.03,Y,.22);
  }

  function apartment(f,wall,top,levels){
    const {L,panel,pane,sill}=f;
    panel(0,L,-.1,top,0,wall);
    sill(0,L,top-.19,top,-.03,.17,ochre,chalk);
    const count=Math.max(1,Math.floor(L/3.7)),width=L/count;
    for(let k=0;k<count;k++)for(let j=0;j<levels;j++){
      const s=width*(k+.5),hw=Math.min(.95,width*.29),lo=j*top/levels+1.01;
      pane(s-hw,s+hw,lo,lo+1.7,3,dark);
    }
  }

  // Three-storey courtyard house. The north-facing stepped main stair
  // and round-front window ledges rise just behind the green front door.
  function courtFront(f,west){
    const {L,panel,pane,sill,awning,drain,cooler,tileCap,grille}=f;
    panel(0,L,-.08,H,0,plaster);
    sill(0,L,H-.16,H,-.01,.19,chalk);
    panel(0,L,.08,.38,.009,stone);
    drain(west ? .38 : L-.32,.16,H-.16,cream);
    const pitch=L/5;
    for(let j=0;j<5;j++){
      const s=(j+.5)*pitch,a=s-1.02,b=s+1.02;
      if(west&&j===0){
        panel(a,b,.16,2.67,.07,dark);
        for(let k=0;k<7;k++)panel(a+.12+k*.275,a+.16+k*.275,.28,2.51,.095,olive);
        panel(a+.12,b-.12,2.23,2.44,.105,wood);
        awning(a-.15,b+.15,2.82,slate);
      }
      for(let k=west?1:0;k<3;k++){
        const low=k*3.16+.99,high=low+1.73;
        if(!west&&j===4&&k===2)continue;
        if(west&&j===0){
          sill(a,b,low-.55,low+1.84,-.015,.38,cream);
          // Rounded bottom panels curl back toward the side walls.
          const c=(a+b)/2;
          for(let i=0;i<9;i++){
            const ledge=(j,y,d)=>f.p(c+1.02*Math.sin((j/9-.5)*Math.PI),y,
              .38+d*Math.cos((j/9-.5)*Math.PI));
            q(ledge(i,low-.56,.23),ledge(i+1,low-.56,.23),
              ledge(i+1,low-.04,.23),ledge(i,low-.04,.23),cream);
            for(const h of [low-.56,low-.04]){
              if(i<8)solid.tri(ledge(i,h,.23),ledge(i+1,h,.23),ledge(i+1,h,0),ochre);
              if(i>0)solid.tri(ledge(i,h,.23),ledge(i+1,h,0),ledge(i,h,0),ochre);
            }
          }
          pane(a+.055,b-.05,low,high,4,dark,.422);

        }else{
          pane(a+.17,b-.17,low,high,3,k===2?olive:dark);
          if(k<2||j===3)grille(a+.1,b-.1,low-.04,high,.217);
          if((j+k)%3||k===1)awning(a+.02,b-.02,high+.2,k===2?olive:slate);
        }
        if(k===1&&j===2)cooler(s+.75,low-.79);
        if(k===2&&j===3){
          for(let l=0;l<6;l++)panel(a+.19,b-.19,low+.65+.115*l,low+.739+.115*l,.128,olive);
          sill(a+.15,b-.15,low-.16,low-.075,.03,.51,zinc);
          grille(a+.15,b-.15,low-.072,low+.52,.48);
        }
      }
    }
    if(west){
      // A low garden wall, including the two dark sloping tile courses.
      sill(3.63,L,0,2.32,.23,.51,cream);
      sill(3.63,L,.05,.36,.49,.575,stone);
      for(const y of [2.31,2.54])tileCap(3.61,L,y,.47);
      for(const at of [3.58,L-.2])sill(at,at+.25,.09,2.55,.15,.58,ochre);
    }else{
      for(const y of [3.41,6.64])panel(.12,L-.18,y,y+.061,.042,cream);
      drain(pitch+.07,.21,9.95,cream);
    }
  }

  function annexFront(f){
    const {L,p,panel,sill,drain,pane,awning}=f;
    panel(0,L,-.12,H,0,rust);
    sill(0,L,.06,.61,-.012,.11,stone);
    sill(0,L,H-.22,H,-.02,.23,slate);
    sill(0,L,3.66,3.83,-.02,.28,ochre,chalk);
    const w=L/7;
    for(let k=0;k<7;k++){
      const x=(k+.5)*w;
      panel(x-1.25,x+1.25,4.28,7.24,.015,ochre);
      pane(x-.98,x+.98,4.47,7.07,4,wood);
      const center=2.04,rad=1.33;
      pane(x-rad,x+rad,.45,center,4,dark);
      const pt=(i,d,z)=>p(x+Math.cos(i*Math.PI/12)*d,center+Math.sin(i*Math.PI/12)*d,z);
      for(let i=0;i<12;i++){
        solid.tri(p(x,center,.045),pt(i,rad,.045),pt(i+1,rad,.045),dark);
        q(pt(i,rad,.07),pt(i+1,rad,.07),pt(i+1,rad+.17,.07),pt(i,rad+.17,.07),ochre);
        if(i%2===1)solid.tri(p(x,center,.084),pt(i-.06,rad,.084),pt(i+.06,rad,.084),stone);
      }
      if(k%2)drain(x+w*.46,.23,H-.25,wood);
      if(k===0||k===3)awning(x-1.46,x+1.46,2.05,wood);
    }
  }

  if(id===corner){
    cornerFront(face(2,true),true);
    cornerFront(face(steps+2),false);
    for(const i of [0,1,ring.length-1])apartment(face(i),cream,H,3);
  }else if(id===red){
    annexFront(face(3));
    for(const i of [0,1,2])apartment(face(i),rust,H,2);
  }else if(id===court){
    courtFront(face(3),false);courtFront(face(4),true);
    for(const i of [0,1,2,5])apartment(face(i),plaster,H,3);
  }else{
    // Ridge and hip ends face the lane, with rows of barrel tile shadows.
    const h=H-1.83;
    for(let i=0;i<4;i++)apartment(face(i),cream,h,2);
    const a=face(0),b=face(2);
    const A=a.p(3.92,H,-5.25),B=a.p(a.L-3.92,H,-5.25);
    for(const [f,l,r] of [[a,A,B],[b,B,A]]){
      const u=f.p(0,h),v=f.p(f.L,h);
      q(u,v,r,l,clay);
      const slope=(i,j)=>u.map((n,k)=>(n+(v[k]-n)*i)*(1-j)+(l[k]+(r[k]-l[k])*i)*j+(k===1 ? .017 : 0));
      for(let k=1;k<18;k++){
        const y=k/18;
        q(slope(0,y),slope(1,y),slope(1,y+.014),slope(0,y+.014),slate);
      }
    }
    for(const [i,tip] of [[1,B],[3,A]]){
      const f=face(i);
      solid.tri(f.p(0,h),f.p(f.L,h),tip,wood);
    }
    return true;
  }
  // The court roof is L-shaped. A fan centre inside the kernel keeps the
  // light court open. The other plans are convex.
  const [X,Z]=id===court?[-5957.9,2305]:id===corner?[-5944,2252]:[-5927,2239];
  for(let i=0;i<ring.length;i++){
    const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];
    solid.tri([X,H,Z],[x,H,z],[u,H,v],zinc);
  }
  return true;
}

