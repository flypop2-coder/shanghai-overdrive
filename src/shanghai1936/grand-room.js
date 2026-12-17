// 大光明大戲院 • compact, playable interpretation of Hudec's 1933 auditorium.
// Period palette and seating: https://m.thepaper.cn/newsDetail_forward_17372557
// https://m.thepaper.cn/baijiahao_4411237  — illuminated foyer fountain:
// https://www.cnr.cn/shanghai/tt/20191206/t20191206_524887845.shtml
export function buildRoom(h) {
  const black=0x191e21, jade=0x28453e, gold=0xca994f, amber=0xffd894, ivory=0xecd39d,
    rose=0x922238, wine=0x540d20, wood=0x43221d, glow='glow', vel='velvet',
    metal='metal', stone='marble', sides=[-1,1], pi=Math.PI, {cos,sin}=Math;
  const b=(...args)=>h.box(...args), c=(...args)=>h.cyl(...args);
  // Shallow horizontal arcs. Vary trim depth independently of the fascia.
  function sweep(z,reach,y,height,depth,color,mat="paint",segments=20) {
    const edge=i=>z-reach*(i*2/segments-1)**2;
    for(let i=0;i<segments;i++){
      const a=edge(i), d=edge(i+1), w=20/segments;
      b(-10+(i+.5)*w,y,(a+d)/2,Math.hypot(d-a,w)+.014,height,depth,color,mat,Math.atan2(a-d,w));
    }
  }
  b(0,-.09,0,20,.18,26,0x302327,stone);
  b(0,5.3,13.11,20,10.6,.22,jade);
  b(0,5.3,-13.1,20,10.6,.2,black);
  b(0,10.7,0,20,.2,26,0xe3b774);
  b(0,.003,-2,19.97,.006,16.9,0x472326,vel);
  b(0,.008,1.3,2.34,.01,23.38,0x842033,vel);
  b(0,.004,9.75,19.98,.008,6.5,0xd0ae81,stone);
  for(const s of sides) {
    for(const [x,w,col] of [[1.12,.065,gold],[1.01,.018,ivory],[.96,.022,gold]])
      b(s*x,.015,1.29,w,.005,23.37,col,metal);
    for(let i=0;i<22;i++) b(s*.919,.017,-9.84+i*1.04,.107,.006,.107,gold,metal,pi/4);
    b(s*8.54,.009,-1.86,1.86,.005,16.63,0x691827,vel);
    b(s*7.74,.014,-1.86,.045,.004,16.63,gold,metal);
    for(let i=0;i<4;i++) b(s*(2.56+i*1.99),.009,9.75,.32,.002,6.46,jade,stone);
  }
  // Gold-leaf scallops and warm, concealed cove lighting.
  for(let i=0;i<4;i++) {
    const z=-5.4+4.7*i, y=10.31-.095*i;
    sweep(z,3.2,y,.63,.72,0xbc8449,stone);
    sweep(z+.34,3.2,y-.21,.12,.40,amber,glow);
    sweep(z+.13,3.2,y-.37,.16,.7,ivory);
    sweep(z+.09,3.2,y-.47,.05,.67,gold,metal);
  }
  // Proscenium, 1.37 Academy screen, stepped front and footlights.
  h.solid(0,-11.62,20,2.76);
  for(const [z,y,d,t,col,mat] of [
    [-11.63,.19,2.74,.38,black,stone],[-11.66,.42,2.67,.08,gold,metal],
    [-11.72,.55,2.55,.18,wood,'wood'],[-11.71,.66,2.56,.04,ivory,stone],
    [-11.75,.7,2.49,.04,wine,vel]
  ]) b(0,y,z,19.98,t,d,col,mat);
  for(let i=-20;i<=20;i++){
    b(i*.45,.755,-10.58,.21,.09,.16,black,metal);
    b(i*.45,.806,-10.58,.145,.015,.09,amber,glow);
  }
  b(0,5.2,-12.36,11.53,8.56,.49,jade);
  b(0,5.2,-12.1,10.94,8.12,.10,gold,metal);
  b(0,5.2,-12.02,10.84,8.03,.06,black,vel);
  h.screen(0,5.2,-11.96,10.41,7.6);
  // Pleated velvet: gather at a waist cord and flare at stage level.
  for(const s of sides){
    b(s*7.168,5.103,-12.313,3.47,8.757,.34,0x3f0b17,vel);
    const hem=(i,f)=>[s*(5.36+i*.113+[.12,.91,0][f]*(1-i/31)),[.723,3.84,9.4][f],-11.57+[.01,-.09,.16][f]+.22*sin(i*pi/2)];
    for(let i=0;i<31;i++) for(let f=0;f<2;f++)
      h.quad(hem(i,f),hem(i+1,f),hem(i+1,f+1),hem(i,f+1),[0x992132,0x6d1221,0x450d1c,0x741426][i%4],vel);
    h.rod([s*6.24,3.86,-11.2],[s*8.86,3.68,-11.2],.055,gold,metal);
    c(s*6.35,3.53,-11.16,.115,.44,gold,metal,10,.05);
    h.ball(s*6.35,3.78,-11.16,.108,.13,.108,ivory,metal);
    for(let j=0;j<4;j++){
      b(s*(9.77-.28*j),5.32,-11.78-.10*j,.32,9.28,2.05,gold,metal);
      b(s*(9.77-.28*j),5.32,-10.72-.10*j,.102,8.58,.09,amber,glow);
    }
  }
  for(let i=0;i<7;i++){
    const x=(i-3)*2.53;
    const point=(j,dy)=>[x+(j/10-.5)*2.53,9.47-.36*sin(pi*j/10)+dy,-10.92+.065*cos(j*pi)];
    for(let j=0;j<10;j++){
      h.quad(point(j,0),point(j+1,0),point(j+1,1.05),point(j,1.05),j%2?rose:wine,vel);
      h.quad(point(j,0),point(j+1,0),point(j+1,-.056),point(j,-.056),ivory,metal);
    }
  }
  b(0,10.05,-10.82,19.96,.51,.39,gold,metal);
  b(0,10.05,-10.61,19.95,.35,.04,jade);
  h.sign(0,10.05,-10.57,4.26,.31,'G R A N D    T H E A T R E',ivory,null);
  // Curved, upholstered boxes of seating on a common centre of curvature.
  const audience=[[1,1,3,10],[1,2,3,2],[-1,3,1,11],[-1,3,2,14],
    [1,5,5,6],[-1,6,3,7],[-1,6,4,12],[1,7,1,8],[1,7,2,4],[-1,8,7,15]];
  for(const s of sides){
    // One narrow obstacle per pair of columns keeps the curved apron walkable.
    for(let i=0;i<5;i++){
      const x=1.82+i*1.27, front=-5.68-(x+.64)**2/47, back=5.46-(x-.64)**2/68;
      h.solid(s*x,(front+back)/2,1.28,back-front);
    }
    for(let row=0;row<10;row++) for(let col=0;col<10;col++){
      const r=23+row*1.15, x=s*(1.51+.631*col), z=Math.sqrt(r*r-x*x)-28.3, yaw=Math.asin(x/r);
      const seat=(u,y,v,w,t,d,color,mat)=>b(x+u*cos(yaw)+v*sin(yaw),y,z+v*cos(yaw)-u*sin(yaw),w,t,d,color,mat,yaw);
      seat(0,.195,0,.24,.39,.27,black,metal);
      seat(0,.403,-.043,.55,.156,.48,rose,vel);
      seat(0,.676,.228,.553,.71,.126,wood,'wood');
      seat(0,.754,.177,.536,.566,.153,rose,vel);
      // Inlaid back panel and brass seat plaque share the chair's local basis.
      const back=(u,y,v)=>[x+u*cos(yaw)+v*sin(yaw),y,z+v*cos(yaw)-u*sin(yaw)];
      for(const [w,low,high,v,col,mat] of [[.24,.643,1.009,.298,wine,vel],[.046,.92,.964,.303,gold,metal]])
        h.quad(back(-w,low,v),back(w,low,v),back(w,high,v),back(-w,high,v),col,mat);
      seat(0,1.039,.234,.514,.048,.11,0xb73c40,vel);
      for(const u of col?[s*.31]:[s*.31,-s*.31]){
        seat(u,.32,0,.049,.64,.224,black,metal);
        seat(u,.617,-.036,.081,.065,.541,wood,'wood');
      }
      if(!col||col===9) seat(col?s*.34:-s*.34,.24,-.04,.024,.075,.12,amber,glow);
      const guest=audience.find(a=>a[0]===s&&a[1]===row&&a[2]===col);
      if(guest) h.actor(guest[3],x,z-.05,pi+yaw,'audience');
    }
  }
  // Fluted green walls, black marble skirting, opal glass sconces.
  for (const s of sides){
    b(s*10.11,5.3,0,.22,10.6,26,0x668470,stone);
    b(s*9.94,.685,0,.15,1.37,25.99,black,stone);
    for(const y of [.17,1.28,1.38,4.2,4.31,8.91,9.12])
      b(s*9.86,y,0,.24,.048,25.96,gold,metal);
    for(let i=0;i<6;i++){
      const z=-8.68+i*3.89;
      b(s*9.94,5.16,z,.146,7.49,2.55,jade,stone);
      for(let j=-3;j<=3;j++){
        const hgt=6.77-.43*Math.abs(j);
        b(s*9.823,5.15,z+j*.317,.096,hgt,.264,j%2?0x496657:0x506d5d,stone);
        b(s*9.754,5.15,z+j*.317,.06,hgt+.1,.031,gold,metal);
      }
      for(const y of i===5?[2.84]:[2.84,7.14]){
        b(s*9.67,y,z,.22,1.9,.52,black,stone);
        for(let j=-1;j<=1;j++){
          const t=1.51-.48*Math.abs(j);
          c(s*9.511,y,z+j*.176,.082,t,amber,glow,8);
          for(const end of sides) c(s*9.511,y+end*t/2,z+j*.176,.089,.113,gold,metal,8);
        }
        b(s*9.485,y-.39,z,.252,.066,.562,gold,metal);
      }
    }
    h.solid(s*9.897,0,.206,26);
  }
  // An overhanging, curved dress-circle and three projection ports.
  b(0,4.49,10.014,19.99,.41,5.972,ivory);
  b(0,7.35,10.35,19.99,5.8,5.29,0x405246,stone);
  sweep(6.94,.58,4.7,1.03,1.31,jade,stone);
  sweep(6.214,.58,4.39,.085,.17,amber,glow);
  sweep(6.209,.58,4.6,.035,.16,gold,metal);
  sweep(6.864,.58,5.23,.15,1.6,gold,metal);
  sweep(6.839,.58,5.343,.103,1.67,wood,'wood');
  b(0,6.36,7.395,5.7,1.962,1.12,0x352c24,'wood');
  for(const i of [-1,0,1]){
    b(i*1.54,6.25,6.817,1.25,.812,.082,gold,metal);
    b(i*1.54,6.25,6.75,1.12,.71,.056,black);
    if(i) b(i*1.54,6.25,6.71,.93,.5,.036,0x92b4b5,'mirror');
  }
  for(let j=0;j<3;j++)
    h.rod([0,6.25,6.74-.083*j],[0,6.25,6.656-.083*j],.245-j*.046,j===2?amber:j?gold:black,j===2?glow:metal,20);
  for(const s of sides){
    for(let j=0;j<9;j++){
      const x=s*(3.42+j*.706), z=7.05-.58*(x/10)**2;
      b(x,5.63,z,.655,.7,.197,rose,vel,-.085*s);
      b(x,5.623,z-.117,.55,.65,.06,wine,vel,-.085*s);
    }
    // Foyer double doors, with reeded brass and fanlight.
    b(s*.802,1.556,12.939,1.598,3.112,.119,wood,'wood');
    b(s*.809,1.811,12.87,1.26,2.12,.047,gold,metal);
    b(s*.809,1.811,12.843,1.173,2.033,.04,jade,'mirror');
    b(s*.809,.325,12.86,1.36,.28,.045,gold,metal);
    for(let j=0;j<5;j++) b(s*(.46+j*.179),1.81,12.82,.021,2.07,.033,gold,metal);
    h.rod([s*.255,.917,12.744],[s*.255,1.543,12.744],.035,ivory,metal);
    for(const y of [.958,1.506]) b(s*.255,y,12.79,.09,.09,.143,gold,metal);
    for(let j=0;j<3;j++) b(s*(1.66+.11*j),1.7,12.85+j*.036,.1,3.4,.24,gold,metal);
    b(s*5.91,1.48,12.93,7.862,2.96,.18,black,stone);
    for(const y of [.181,2.81,2.96]) b(s*5.91,y,12.83,7.87,.046,.071,gold,metal);
    for(let j=0;j<4;j++) b(s*(3.09+j*1.94),1.51,12.83,.036,2.61,.064,gold,metal);
  }
  // Original hand-spaced cinema broadsides on the foyer marble panels.
  // Foreshortened sunburst, stepped towers and vertical Art Deco lettering.
  for(const s of sides) for(let j=0;j<2;j++){
    const x=s*(4.06+3.88*j), paper=j?0xe1af66:0xf1d79f, ink=j?jade:0x932a1b;
    b(x,1.564,12.766,1.56,2.205,.091,gold,metal);
    b(x,1.564,12.71,1.46,2.116,.04,black);
    b(x,1.564,12.681,1.346,2.012,.03,paper);
    const ray=(a,r)=>[x+r*cos(a),1.528+r*sin(a),12.657];
    for(let k=0;k<18;k++){
      const a=k*pi/9;
      h.quad(ray(a,.12),ray(a,.62),ray(a+.158,.62),ray(a+.158,.12),ink);
    }
    h.rod([x,1.528,12.658],[x,1.528,12.637],.197,ink,'paint',24);
    for(let k=-4;k<=4;k++){
      const t=[.762,.471,.682,.302,.39][Math.abs(k)], u=x+k*.134;
      b(u,.84+t/2,12.619,.138,t,.023,black);
      for(let l=.91;l<.8+t;l+=.071){
        const row=(dx,dy)=>[u+dx,l+dy,12.601];
        h.quad(row(-.039,0),row(.039,0),row(.039,.029),row(-.039,.029),paper);
      }
    }
    h.sign(x,2.347,12.635,1.177,.264,j?'光 影 上 海':'有 聲 電 影',ink,null,pi);
    h.sign(x,.735,12.622,1.21,.155,j?'上 海   •   民 國 廿 五 年':'G R A N D   T H E A T R E',ink,null,pi);
  }
  b(0,3.451,12.799,3.73,.686,.29,gold,metal);
  h.sign(0,3.45,12.632,3.58,.53,'出 口    •    E X I T',amber,jade,pi);
  h.sign(0,4.853,6.222,3.83,.382,'大 光 明 大 戲 院',ivory,null,pi);
  // The curved cashier's booth is open toward the central entrance.
  const tx=-3.56,tz=9.14;
  h.solid(tx,tz,2.89,2.89);
  for(const [y,r,t,col,mat] of [
    [.06,1.42,.12,black,stone],[.51,1.32,.8,jade,stone],
    [.87,1.4,.072,gold,metal],[.966,1.462,.125,black,stone],
    [1.031,1.45,.023,ivory,stone],[2.56,1.446,.087,amber,glow],
    [2.77,1.423,.369,jade,stone],[2.956,1.449,.061,gold,metal],
    [3.061,1.206,.155,black,stone],[3.16,1.163,.048,gold,metal]
  ]) c(tx,y,tz,r,t,col,mat,32);
  const booth=(a,r,y)=>[tx+r*cos(a),y,tz+r*sin(a)];
  for(let j=0;j<24;j++){
    const a=j*pi/12;
    c(...booth(a,1.325,.48),.019,.745,gold,metal,6);
    if(j===0||j===23) continue;
    const low=j===1||j===22?1.16:1.035;
    c(...booth(a,1.291,1.786),.024,1.488,gold,metal,8);
    h.quad(booth(a,1.28,low),booth(a+pi/12,1.28,low),booth(a+pi/12,1.28,2.57),booth(a,1.28,2.57),0xa9d9cd,'glass');
  }
  c(tx,1.774,tz-1.16,.116,1.46,jade,stone);
  for(const s of sides) {
    b(tx,2.759,tz+1.414*s,1.315,.313,.105,black,stone);
    h.sign(tx,2.76,tz+1.482*s,1.18,.245,'T I C K E T S',amber,null,s===1?0:pi);
    c(tx+1.1,1.086,tz+s*.33,.069,.075,gold,metal);
  }
  b(tx+1.405,2.762,tz,.139,.333,1.48,black,stone);
  h.sign(tx+1.486,2.76,tz,1.316,.279,'售 票 處',amber,null,pi/2);
  b(tx+1.122,1.065,tz,.225,.038,.34,ivory);
  for(let i=-2;i<=2;i++) b(tx+1.12,1.086,tz+.064*i,.179,.007,.019,wine);
  h.actor(12,tx+.292,tz,pi/2,'clerk');
  h.action('ticket',-1.4,9,2.55,'領取戲票','大光明大戲院 · 池座');
  h.action('film',0,3.05,3.8,'觀看電影','大光明大戲院 · 正場');
  // Illuminated stepped fountain with two rings of parabolic water jets.
  const fx=4.6,fz=9.713, water=0x5c9997;
  h.solid(fx,fz,3.044,3.044);
  const tier=(y,r,t,col,mat,top=r)=>c(fx,y,fz,r,t,col,mat,32,top);
  tier(.056,1.524,.108,black,stone);
  tier(.223,1.358,.245,jade,stone,1.467);
  tier(.371,1.479,.048,gold,metal);
  tier(.437,1.506,.09,ivory,stone);
  tier(.491,1.359,.022,water,'mirror');
  tier(.512,1.276,.028,0x82c5bc,'glass');
  tier(.726,.443,.452,jade,stone,.239);
  tier(.99,.249,.177,gold,metal,.574);
  tier(1.089,.6,.059,ivory,stone);
  tier(1.13,.533,.043,water,'mirror');
  tier(1.359,.172,.45,jade,stone,.104);
  tier(1.599,.127,.129,gold,metal,.275);
  tier(1.68,.238,.05,amber,glow);
  h.ball(fx,1.881,fz,.184,.184,.184,0xedf2cb,glow,12);
  for(let i=0;i<12;i++){
    const a=i*pi/6;
    const jet=(r,y)=>[fx+r*sin(a),y,fz+r*cos(a)];
    c(...jet(1.39,.204),.029,.222,gold,metal,6,.066);
    c(...jet(1.249,.51),.056,.031,0xcbf9db,glow,8);
    for(let j=0;j<2;j++){
      const path=t=>jet(.205+j*.305+t*(.282+j*.414),1.68-.55*j+.97*t-(1.498+.085*j)*t*t);
      for(let k=0;k<6;k++) h.rod(path(k/6),path((k+1)/6),.016+j*.002,0x9cd6d6,i%3?'glass':glow,5);
      h.ball(...path(1),.078,.045,.069,0xd7f2dc,'glass',6);
    }
  }
  // Hanging tiered opal glass discs in the foyer.
  for(const x of [-7.175,0,fx]){
    const z=x===fx?fz:9.46;
    for(const [y,r,t,col,mat] of [[4.231,1.35,.108,gold,metal],[4.148,1.191,.065,black,stone],
      [4.052,1.065,.157,amber,glow],[3.963,.837,.048,gold,metal],[3.869,.68,.17,0xffedd4,glow],
      [3.762,.476,.05,gold,metal],[3.687,.332,.119,amber,glow],[3.592,.127,.083,gold,metal]])
      c(x,y,z,r,t,col,mat,24);
  }
  h.lamp(fx,2.768,fz,0xb0ffe0,3.4,5.7);
  h.lamp(tx+1.705,2.397,tz+.576,0xffce8e,4.6,5.27);
  h.lamp(0,4.15,-9.15,0xfff1d1,8.1,11);
}
