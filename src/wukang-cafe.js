import {flat,linear} from './city-geometry.js';

// The mature trees obscure the leading wing in the roof survey. Fit the
// storefront to the NE-facing edge of the plaza, retaining the back court.
// Elevation and tenancies follow the player's street photographs (4, 8–11).
export const cafeRing=[
  [-5975,2294.9],[-5999.6,2281.8],[-6007.8,2287.9],[-5996,2296.7],
  [-5997.2,2334.7],[-5988.2,2334.9],[-5978.4,2335],[-5977.9,2324.2],
  [-5987.9,2324.1],[-5995,2323.9],[-5994.8,2311.4],[-5977.1,2311.7]
];

const [plaster,side,slab,shadow,capping,green,windowBlack,rail,oldIron,fan,bronze,glass,paint]=[
  0xe0dbcf,0xc8c3b9,0xeeeae0,0x918f88,0x8d918f,0x112d2a,0x303839,0x424341,
  0x696966,0x4e5354,0xb5995d,0x768a95,0xebedea
].map(linear);

function fascia(tea) {
  return (ctx,w,h)=>{
    ctx.save();ctx.scale(w/1024,h/128);
    const metal=ctx.createLinearGradient(0,0,0,128);
    metal.addColorStop(0,'#aeb6bc');metal.addColorStop(.55,'#c3c8cb');metal.addColorStop(1,'#a9afb2');
    ctx.fillStyle=metal;ctx.fillRect(0,0,1024,128);
    ctx.fillStyle='#ffffff22';
    for(let v=0;v<128;v+=3)ctx.fillRect(0,v,1024,1);
    for(let i=0;i<6;i++){ctx.fillStyle='#17191624';ctx.fillRect(i*190+13,0,1.4,128)}
    ctx.textBaseline='middle';ctx.textAlign='center';
    function lettering(t,x,y,font,tint){
      ctx.font=font;ctx.shadowColor='#221c18';ctx.shadowBlur=7;ctx.shadowOffsetY=5;
      ctx.fillStyle=tint;ctx.fillText(t,x,y);
      ctx.shadowColor=tea?'#ffad33':'#fff7e6';ctx.shadowBlur=tea?18:6;ctx.shadowOffsetY=0;
      ctx.fillText(t,x,y);
    }
    if(tea){
      ctx.save();ctx.translate(237,71);ctx.strokeStyle='#654527';ctx.lineWidth=7;ctx.lineCap='round';
      ctx.shadowColor='#ffc75c';ctx.shadowBlur=24;
      for(const color of ['#805a2a','#fff1bb']){
        ctx.strokeStyle=color;ctx.lineWidth=color[1]==='8'?8:6;
        for(let i=-4;i<=4;i++){
          ctx.beginPath();ctx.moveTo(0,25);ctx.quadraticCurveTo(i,3,Math.sin(i*.3)*40,17-Math.cos(i*.3)*34);ctx.stroke();
        }
      }
      ctx.restore();
      lettering('今 香',397,74,'600 58px Songti SC, serif','#fff1ba');
      lettering('现 烤 银 杏 饼',646,84,'600 26px PingFang SC, sans-serif','#fff4bd');
    }else{
      ctx.translate(486,78);ctx.scale(.5,1.05);
      lettering('B A K E R   &   S P I C E',0,0,'500 46px Helvetica Neue, Arial, sans-serif','#fffcf2');
      ctx.shadowBlur=0;ctx.fillStyle='#484949';ctx.font='14px PingFang SC, sans-serif';ctx.fillText('烘 焙 食 品 店',334,12);
    }
    ctx.restore();
  };
}

function shopWindows(tea){
  return (ctx,w,h)=>{
    ctx.save();ctx.scale(w/1024,h/256);
    const rect=(x,y,X,Y,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,X-x,Y-y)};
    const gradient=ctx.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,tea?'#68391f':'#251c19');
    gradient.addColorStop(.6,tea?'#f1b958':'#573b2b');
    gradient.addColorStop(1,tea?'#92501e':'#201a18');
    rect(0,0,1024,256,gradient);
    for(const u of [0,303,400,630,835,941]){
      rect(u,0,u+8,255,tea?'#c9a473':'#281e19');
      rect(u+8,0,u+12,255,'#ffffff29');
    }
    for(let j=0;j<4;j++){
      const y=96+j*32;
      for(let i=0;i<44;i++){
        const x=3+i*23,H=10+Math.sin(i*6.023+j)*6;
        rect(x,y-H,x+16,y,tea?'#e8b554':i%3?'#8d6244':'#c28b50');
        rect(x,y-H,x+16,y-H+2,'#ebbb75');
      }
      rect(0,y,1024,y+7,tea?'#81593c':'#322018');rect(0,y,1024,y+2,'#ad8051');
    }
    for(const x of [24,214,501,766,903]){
      rect(x,0,x+1.9,39,'#201710');
      const g=ctx.createRadialGradient(x,42,4,x,42,51);
      g.addColorStop(0,'#fff4b0');g.addColorStop(.23,'#ffad35a0');g.addColorStop(1,'#ff903300');
      rect(x-52,-9,x+52,94,g);
      ctx.fillStyle='#fff3c5';ctx.beginPath();ctx.ellipse(x,42,tea?20:11,10,0,0,Math.PI*2);ctx.fill();
    }
    // Counter, brass edging, trays, and small paper price tickets.
    rect(416,136,1024,246,'#25170d85');
    for(let i=0;i<3;i++){
      const y=162+i*29;
      for(let j=0;j<19;j++){
        const x=424+j*32;
        ctx.fillStyle=tea?'#c98029':'#af6926';ctx.beginPath();ctx.ellipse(x+11,y-5,11,7,0,0,Math.PI*2);ctx.fill();
        rect(x+3,y-10,x+18,y-8,'#f9c374');if(j%3===2)rect(x,y-4,x+16,y+3,'#ffeece');
      }
      rect(417,y+3,1024,y+10,'#624224');rect(417,y+3,1024,y+5,'#ffd185');
    }
    rect(416,134,1024,139,'#ffdf94');rect(416,231,1024,256,tea?'#915435':'#473024');
    for(const x of [97,615,836]){
      rect(x,69,x+70,125,'#e8decc');rect(x+9,77,x+46,80,'#482b1e');
      for(let y=87;y<118;y+=6)rect(x+10,y,x+50+y%12,y+1.3,'#7c6955');
    }
    // Blue-grey sky reflections over the warm glass.
    for(const x of [-43,232,645,705]){
      ctx.fillStyle='#bad1d720';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+51,0);
      ctx.lineTo(x+157,256);ctx.lineTo(x+90,256);ctx.fill();
    }
    ctx.restore();
  };
}

function ivy(ctx,w,h){
  ctx.save();ctx.scale(w/512,h/256);
  ctx.fillStyle='#112921';ctx.fillRect(0,0,512,256);
  let n=517;
  const rand=()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296};
  for(let i=0;i<4000;i++){
    const x=rand()*512,y=rand()*256;
    const hue=x>260&&Math.cos(y*.091+x*.011)>.22?329:96+rand()*26;
    ctx.fillStyle='hsl('+hue+',28%,'+(9+rand()*22)+'%)';
    ctx.beginPath();ctx.ellipse(x,y,2+rand()*5,1+rand()*2,rand()*Math.PI,0,Math.PI*2);ctx.fill();
  }
  ctx.lineCap='round';ctx.lineWidth=5;ctx.shadowBlur=14;
  ctx.shadowColor=ctx.strokeStyle='#ff283c';ctx.beginPath();ctx.arc(133,104,25,Math.PI,Math.PI*2);
  ctx.lineTo(158,109);ctx.lineTo(108,109);ctx.lineTo(108,103);ctx.stroke();
  ctx.shadowColor=ctx.strokeStyle='#ffe195';ctx.strokeRect(111,118,44,11);
  ctx.shadowColor=ctx.strokeStyle='#ff8f1d';
  ctx.beginPath();ctx.moveTo(115,139);ctx.lineTo(151,139);ctx.lineTo(133,180);ctx.closePath();ctx.stroke();
  for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(122+i*8,139);ctx.lineTo(120+i*4,145+i*10);ctx.stroke()}
  ctx.shadowBlur=0;ctx.beginPath();ctx.moveTo(290,256);ctx.lineTo(290,47);
  ctx.quadraticCurveTo(290,-6,349,48);ctx.lineTo(478,173);ctx.lineTo(478,256);ctx.closePath();
  ctx.fillStyle='#163831';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#ab996b';ctx.stroke();
  for(const x of [335,372,409]){ctx.beginPath();ctx.moveTo(x,256);ctx.lineTo(x,128+(x-335)*.95);ctx.stroke()}
  ctx.restore();
}


export function wukangCafe(data,solid,windows,sign){
  if(data[5]!==480095311143059||!windows?.wall)return false;
  const h=data[0],profile={seed:4726,casement:true,use:1};
  flat(solid,cafeRing,h-.09,capping);
  for(let i=0;i<cafeRing.length;i++){
    const [x,z]=cafeRing[i], [X,Z]=cafeRing[(i+1)%cafeRing.length];
    const L=Math.hypot(X-x,Z-z),a=(X-x)/L,b=(Z-z)/L;
    const p=(s,y,d=0)=>[x+a*s-b*d,y,z+b*s+a*d];
    const points=(s,t,y,Y,d,D=d)=>[p(s,y,d),p(t,y,d),p(t,Y,D),p(s,Y,D)];
    const field=(s,t,y,Y,d,c)=>solid.quad(...points(s,t,y,Y,d),c);
    function box(s,t,y,Y,d,D,c){
      const [A,B,C,E]=points(s,t,y,Y,d),[F,G,H,J]=points(s,t,y,Y,D);
      solid.quad(F,G,H,J,c);solid.quad(B,A,E,C,c);
      solid.quad(A,F,J,E,c);solid.quad(G,B,C,H,c);
      solid.quad(J,H,C,E,c);solid.quad(A,B,G,F,shadow);
    }
    function pane(s,t,y,Y,d,id,k,n=1){
      const room=12*i+id;
      windows.wall(...points(s,t,y,Y,d),glass,
        [[.007,.006],[(n-.06)/8,.006],[(n-.06)/8,.102],[.007,.102]],profile,room,room+n,k,k+.95);
    }
    field(0,L,-.2,h-.075,0,i?side:plaster);
    box(-.03,L+.03,h-.11,h,-.16,.13,slab);
    if(i){
      field(0,L,.06,.43,.015,shadow);
      const n=Math.max(1,Math.round(L/3.65)),pitch=L/n;
      for(let k=0;k<5;k++){
        const y=k===0?.91:1.87+k*2.94;
        if(i===1||i===11)box(0,L,y+1.72,y+1.79,-.02,.27,slab);
        for(let j=0;j<n;j++){
          const s=pitch*(j+.5),r=Math.min(.92,pitch*.29);
          pane(s-r,s+r,y,y+1.5,.026,j,k);
          field(s-r-.06,s+r+.06,y-.11,y-.02,.06,slab);
        }
      }
      continue;
    }
    // Slightly tilted continuous fascia above the two separate shopfronts.
    box(0,L,.07,.38,-.08,.21,capping);
    box(0,L,3.08,3.22,-.06,.88,shadow);
    box(0,L,3.22,4.43,-.02,.25,paint);
    for(const s of [0,L])solid.quad(p(s,3.22,.24),p(s,3.22,.88),p(s,4.43,.35),p(s,4.43,.24),paint);
    solid.quad(p(0,4.43,.35),p(L,4.43,.35),p(L,4.43,.22),p(0,4.43,.22),paint);
    for(const [s,t,tea] of [[0,19.9,false],[19.9,L,true]]){
      const corners=points(s,t,3.22,4.43,.88,.35);
      sign?.(tea?'wk-jinxiang':'wk-baker',fascia(tea),...corners);
    }
    box(0,L,3.18,3.22,.73,.90,slab);
    for(const [s,t,tea,n] of [[4.14,16.55,false,12],[19.9,L,true,6]]){
      const col=tea?bronze:green;
      const door=tea?2:4;
      field(s,t,.38,3.08,.015,green);
      sign?.(tea?'wk-tea-display':'wk-pastry-display',shopWindows(tea),...points(s,t,.42,3.068,.043));
      for(let j=0;j<=n;j++){
        const u=s+(t-s)*j/n;
        box(u-.044,u+.044,.36,3.1,.05,.206,col);
        if(j===n)continue;
        const v=s+(t-s)*(j+1)/n;
        if(j!==door && j!==door+1){
          box(u+.028,v-.028,.365,.92,.083,.18,col);
          for(let y=.42;y<.89;y+=.105)field(u+.08,v-.08,y,y+.016,.193,windowBlack);
          box(u+.025,v-.025,.92,.966,.075,.24,col);
        }else{
          const handle=j===door?v-.153:u+.153;
          box(handle-.023,handle+.023,1.02,1.60,.095,.265,bronze);
        }
      }
      box(s,t,2.64,2.706,.05,.195,col);
      box(s,t,3,3.1,.05,.22,col);
    }
    for(const [s,t,u] of [[0,4.14,0],[16.55,19.9,.5]]){
      field(s,t,.37,3.09,.016,green);
      sign?.('wk-ivy',ivy,...points(s,t,.399,3.07,.168),[[u+.003,0],[u+.497,0],[u+.497,1],[u+.003,1]]);
    }
    // Exposed conduits, brackets and wire baskets are set off the render.
    function basket(x,y,unit){
      const width=unit ? .91:1.29,l=x-width*.5,r=x+width*.5;
      const d=unit ? .582:.41;
      box(l,r,y,y+.032,.01,d,rail);
      if(unit){
        box(l+.026,r-.026,y+.04,y+.615,.02,.43,side);
        const disc=(x,y,r,d,c)=>{
          const P=k=>p(x+r*Math.cos(k*Math.PI/8),y+r*Math.sin(k*Math.PI/8),d);
          for(let j=0;j<16;j++)solid.tri(p(x,y,d),P(j),P(j+1),c);
        };
        disc(x-.08,y+.319,.24,.438,fan);disc(x-.08,y+.319,.066,.447,capping);
        for(let j=0;j<6;j++)field(x-.28,x+.12,y+.14+.067*j,y+.154+.067*j,.453,oldIron);
      }
      const top=y+(unit ? .68:.36);
      for(const s of [l,r])box(s-.012,s+.012,top-.021,top,.03,d+.02,rail);
      box(l,r,top-.021,top,d-.009,d+.018,rail);
      for(let j=0;j<=7;j++){
        const s=l+(r-l)*j/7;
        field(s-.011,s+.011,y,top,d,rail);
      }
    }
    for(const x of [4.17,6.96,19.08,24.02]){
      box(x-.049,x+.049,4.25,h-.26,.018,.154,side);
      for(let j=0;j<9;j++)box(x-.071,x+.071,4.56+j*1.32,4.61+j*1.32,.007,.179,shadow);
    }
    for(let k=0;k<4;k++){
      const y=4.81+k*2.94,Y=y+1.64;
      box(7.52,18.92,y-.16,Y+.08,-.016,.29,plaster);
      box(7.49,18.95,y-.122,y-.03,.16,.432,slab);
      box(7.34,19.04,Y+.007,Y+.095,.174,.588,slab);
      for(const [j,s] of [1.53,4.94,20.36,24.73].entries()){
        const w=j===3?1.61:1.24;
        pane(s,s+w,y,Y,.046,2*j,k+1);
        box(s-.12,s+w+.13,Y+.02,Y+.09,.015,.265,slab);
        if(j===0||j===1&&k===0||j===2&&k%2)basket(s+w*.5,y-.023,false);
        if(j===1&&k===1||j===2&&k===2)basket(s+w*.46,y-.43,true);
      }
      // Different casement subdivisions within the two long glazed balconies.
      for(const [j,s,t] of [[0,7.72,13.23],[1,13.31,18.68]]){
        pane(s,t,y,Y,.307,8+j*4,k+1,4);
        for(let m=0;m<=8;m++){
          const u=s+(t-s)*m/8;
          field(u-.022,u+.022,y,Y,.342,windowBlack);
        }
        field(s,t,Y-.403,Y-.357,.344,windowBlack);
        if((j+k)%3===1)basket(s+.71,y-.48,true);
      }
      box(0,4.12,Y+.04,Y+.105,-.02,.254,slab);
      box(19.09,L,Y+.06,Y+.118,-.02,.205,slab);
      const run=y-.25;
      box(4.14,7.45,run,run+.044,.028,.10,side);
      box(19.07,24.04,run,run+.049,.026,.13,side);
    }
  }
  return true;
}

