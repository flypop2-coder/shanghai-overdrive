// North of Soochow Creek, 1936. The street gate and boiler complex are
// the main landmarks inside the two surveyed Yangtszepoo compounds.
export const sizes={postal:[100,66,59.4],abattoir:[94,88,23],waterworks:[108,66,29],turbine:[160,85,70],northhall:[31,49,16]};

const P=Math.PI,A=P/2,S=[-1,1],stone='marble',metal='metal',brick='brick',factory='factory',
  iron=0x343e3c,cream=0xe6d4b3,gold=0xc29758,shade=0x434237,light=0xffda91;
function face(h,N,x=0,z=0,a=0){
  const s=Math.sin(a),c=Math.cos(a),
  p=(u,y,d=0)=>[x+u*c+d*s,y,z+d*c-u*s],
  b=(u,y,d,w,l,r,col,m,t=0)=>h.box(...p(u,y,d),w,l,r,col,m,a+t),
  w=(u,y,d,l,r,m='steel',lit=Math.sin(35*u+13*y+z)>.18)=>h.window(...p(u,y,d),l,r,m,a,N&&lit),
  t=(u,y,d,l,r,str,col,back)=>h.sign(...p(u,y,d),l,r,str,col,back,a),
  o=(u,y,d,r,l,col,m=stone,k=10,e=r)=>h.cyl(...p(u,y,d),r,l,col,m,k,e),
  line=(u,y,d,v,k,f,r,col,m=metal)=>h.rod(p(u,y,d),p(v,k,f),r,col,m,6);
  return {p,b,w,t,o,line};
}
function block(h,N,x,z,W,D,H,col,m,fn){
  h.box(x,H/2,z,W,H,D,col,m)
  for(let j=0;j<4;j++){
    let a=j*A,d=(j%2?W:D)/2
    fn(face(h,N,x+d*Math.sin(a),z+d*Math.cos(a),a),j%2?D:W,j)
  }
}
function row(n,l,fn){
  for(let i=0;i<n;i++)fn(((i+.5)/n-.5)*l,l/n,i)
}
function stairs(b,L,n,d,y=0){
  for(let i=0;i<n;i++)b(0,y+.09*(i+1),d+.15*(n-i),L,.18*(i+1),.3*(n-i),0xb5a893,stone)
}
function drum(h,x,y,z,r,l,col,m=metal,k=16,end=r){h.cyl(x,y,z,r,l,col,m,k,end)}
export const designs={
// 1924 GPO. Height and plans: https://www.shhk.gov.cn/xwzx/002008/002008040/20221012/541527b2-9ca9-4182-83ac-9b1d39763351.html
// 1930s clock, air mail lettering and portal: https://www.hpcbristol.sjtu.edu.cn/visual/Ev-s03
postal(h,N){
  const wall=0xb29c82,ash=0xcab79b,dark=0x83715f,bronze=0x3c574f,
    X=34.5,Z=17.5,L=13*Math.SQRT2
  h.box(-6.5,11.5,24.5,83,23,13,wall,stone)
  h.box(37.5,11.5,-6.5,21,23,49,wall,stone)
  h.box(-10.5,11.5,-21.5,75,23,19,wall,stone)
  h.box(-10.5,1.6,3,75,3.2,30,dark,stone)
  h.quad([35,23,18],[48,23,18],[35,23,31],[35,23,31],wall,stone)
  // Gallery lanterns and short chimney pots on the inner roof slopes.
  row(5,63,x=>{
    h.box(x-9,23.38,22,9,.76,3.6,dark,stone)
    for(let v of S){
      let z=22+v*1.65
      h.quad([x-13.31,23.77,z],[x-4.69,23.77,z],[x-4.69,24.5,22],[x-13.31,24.5,22],bronze,'glass')
      for(let k of [-4,-2,0,2,4])h.rod([x-9+k,23.82,z],[x-9+k,24.52,22],.073,iron,metal,5)
    }
    h.box(x-9,24.16,-22,2.41,2.32,1.36,wall,stone)
    h.box(x-9,25.4,-22,2.71,.34,1.56,ash,stone)
    for(let v of S)h.cyl(x-9+v*.65,26,-22,.31,.88,dark,stone,8)
  })
  const base=face(h,N,41.5,24.5,P/4)
  base.b(0,11.488,-.6,L,22.976,1.2,wall,stone)
  function shaft({o,b},u,y,d,f=1){
    b(u,y+.48*f,d,1.96*f,.96*f,1.96*f,ash,stone)
    o(u,y+1.1*f,d,.93*f,.36*f,cream)
    o(u,y+7*f,d,.8*f,11.6*f,ash,stone,14,.69*f)
    o(u,y+12.96*f,d,.78*f,.42*f,dark)
    o(u,y+13.45*f,d,.72*f,.7*f,ash,stone,10,1.07*f)
    b(u,y+13.98*f,d,2.24*f,.42*f,2.24*f,cream,stone)
  }
  function wing(F,U,n,bays){
    let {b,w,p}=F
    for(let [y,l,d,c] of [[.61,1.22,.6,dark],[1.38,.32,.8,ash],[15.84,.48,.9,dark],[16.7,1.32,1,wall],[17.53,.38,1.45,cream],[22.18,.9,.67,wall],[22.82,.36,1.15,ash]])b(0,y,d/2,U,l,d,c,stone)
    row(bays,U,u=>{
      w(u,19.91,.04,3.35,2.94)
      b(u,18.32,.17,3.77,.27,.45,ash,stone)
    })
    if(!n)return
    let gap=(U-10)/(n-1)
    row(n,gap*n,u=>shaft(F,u,1.41,.91))
    row(n-1,gap*(n-1),(u,g,i)=>{
      let gate=n===12&&(i===0||i===8)
      if(gate){
        w(u,3.28,.1,3.34,5.36,'door')
        b(u,6.05,.48,4,.34,.93,ash,stone)
        for(let v of S)F.line(u+v*2,6.24,.83,u,7.34,.83,.18,cream,stone)
        let B=(x,...r)=>b(u+x,...r)
        stairs(B,3.89,4,.06)
      }else{
        w(u,3.96,.055,g-1.08,4.65)
        b(u,2.32,1.05,g-1,.17,.27,cream,stone)
        row(8,g-1.69,v=>b(u+v,1.9,1.05,.11,.84,.12,ash,stone))
      }
      w(u,9.62,.05,g-1.08,3.98)
      w(u,14.21,.055,g-1.08,2.91)
      for(let y of [6.99,12.18]){
        b(u,y,.14,g-1,1.32,.29,bronze,metal)
        b(u,y+.59,.31,g-1,.07,.08,gold,metal)
        h.rod(p(u,y,.29),p(u,y,.43),.49,gold,metal,10)
        h.rod(p(u,y,.43),p(u,y,.47),.36,bronze,metal,10)
      }
    })
    for(let v of S){
      let u=(U/2-1.95)*v
      for(let i=0;i<18;i++)b(u,1.95+i*.777,.27,3.84,.735,.59,ash,stone)
      w(u,12.3,.59,1.5,3.34)
    }
  }
  wing(face(h,N,-6.5,31),83,12,13)
  wing(face(h,N,48,-6.5,A),49,7,8)
  wing(base,L,0,3)
  // Service sides and central parcel court.
  for(let [x,z,a,U,bays] of [[0,-31,P,16,96],[-48,-21.5,-A,3,19],[-48,24.5,-A,2,13],[27,3,-A,5,30],[-10.5,-12,0,12,75],[-10.5,18,P,12,75]]){
    let {b,w}=face(h,N,x,z,a)
    for(let y of [7,17.65,22.53])b(0,y,.2,bays,.48,.43,ash,stone)
    row(U,bays,(u,g,i)=>{
      for(let y of [4.22,9.64,14.23,20])w(u,y,.04,g*.61,3.22,y===4.22?'wood':'steel')
      if(i)b(u-g/2,11,.23,.61,22,.5,ash,stone)
    })
  }
  // Splayed corner portal and round arch over the bronze doors.
  const {b,w,t,p,line}=base
  for(let v of S){
    for(let i=0;i<19;i++)b(v*7,1.89+i*.73,.48,4.1,.682,.98,ash,stone)
    for(let x of [2.77,4.21])shaft(base,v*x,1.45,1.16,.43)
    w(7*v,13.31,1,1.58,2.57)
  }
  stairs(b,9.7,8,.82)
  w(0,4.32,.055,5.18,6.07,'door',true)
  b(0,7.76,.93,10.16,.6,2,cream,stone)
  w(0,8,.032,5.75,5.86,'arched',true)
  row(11,P,a=>line(0,7.89,.21,2.9*Math.sin(a),7.89+2.9*Math.cos(a),.21,.065,gold))
  row(5,8.4,u=>w(u,13.63,.08,1.28,2.86))
  b(0,11.48,.23,8.8,1.26,.55,ash,stone)
  t(0,11.48,.53,8.02,1.06,'局理管政郵海上',shade,null)
  // Clock and open lantern, copper cap and flagstaff.
  let cyl=(y,r,l,col,e=r)=>drum(h,X,y,Z,r,l,col,stone,24,e)
  cyl(28,6.19,10,wall)
  cyl(23.71,6.64,1.3,ash)
  cyl(32.66,6.67,.78,ash)
  cyl(33.32,6.23,.78,dark,5.18)
  const clock=face(h,N,X,Z,P/4),K=clock.p
  for(let [r,d,c] of [[2.21,6.42,dark],[1.93,6.57,gold],[1.73,6.69,N?light:cream]])h.rod(K(0,28.5,5.8),K(0,28.5,d),r,c,N&&r===1.73?'glow':metal,24)
  row(12,2*P,(u,_,i)=>{
    let a=u+P/12
    clock.line(1.39*Math.sin(a),28.5+1.39*Math.cos(a),6.74,1.61*Math.sin(a),28.5+1.61*Math.cos(a),6.74,.055,iron)
  })
  for(let x of S)clock.line(0,28.5,6.8,x*1.12,29.25+.24*x,6.8,.087,iron)
  clock.t(0,31.38,6.28,6.41,1.1,'AIR MAIL',cream,null)
  clock.t(0,25.8,6.34,7.9,.79,'TRAVEL BY AIR',cream,null)
  clock.t(0,24.71,6.83,6.23,1.04,'C N A C',cream,null)
  for(let v of S)for(let j of S){
    let x=X+v*4.85,z=Z+j*4.85
    h.box(x,24,z,1.4,2,1.4,dark,stone)
    h.ball(x,25.55,z,.48,.72,.48,bronze,metal)
    for(let q of S)shaft(face(h,N,x-.99*v,z-.99*j,P/4),q*.66,33.4,0,.58)
  }
  cyl(41.64,6.16,.94,ash)
  for(let [y,r,l,e] of [[42.5,6.05,.8,4.37],[43.85,4.37,1.9,2.85],[45.72,2.85,1.84,2.34],[46.85,2.75,.43,2.75],[47.92,2.33,1.71,1.52],[49.27,1.52,1,.44],[50.21,.42,.9,.42]])
    drum(h,X,y,Z,r,l,0x487368,metal,12,e)
  h.ball(X,50.8,Z,.41,.41,.41,gold,metal)
  drum(h,X,55.2,Z,.08,8.4,iron)
},
// Façade drawing and opening photograph (1933). Note original open windows,
// gate mouldings, wavy fascia and sign. No glass addition or modern logo.
// https://www.shhk.gov.cn/xwzx/002008/002008040/20230420/d1a09064-daa6-4509-9043-b1c2e93f28bd.html
// https://www.thepaper.cn/newsDetail_forward_11430259
abattoir(h,N){
  let cement=0xb4a58b,trim=0xd1c3a8,base=0x867e70,voids=0x343532
  for(let j=0;j<4;j++){
    let a=j*A,d=j%2?46.25:j?43:38,U=j%2?58:j?92:78
    let {b,w,p,t,line}=face(h,N,d*Math.sin(a),d*Math.cos(a),a)
    b(0,9.48,-7.25,U,18.96,14.5,cement)
    b(0,1.01,.15,U,2.02,.32,base,stone)
    b(0,18.98,.12,U,.35,.64,trim)
    b(0,j%2?19.11:19.15,-7,U,.35,14,base)
    for(let y of [5.2,10.24,15.02])b(0,y,-14.71,U,.44,.68,trim)
    if(j){
      row(j%2?10:16,U,(u,g,i)=>{
        b(u-g*.46,10,.26,.49,17.7,.74,trim)
        for(let y of [2.5,7,11.55,16.1])w(u,y,.34,g*.71,3.17,y===2.5?'wood':factory)
        w(u,11,-14.56,g*.75,3.45,factory)
      })
      continue
    }
    for(let v of S){
      // Offset north and south return bays.
      let x=v*42.6
      b(x,9.37,-5.61,7.22,18.74,6.9,cement)
      for(let y of [2.38,6.95,11.56,16.16])for(let k of S)w(x+1.6*k,y,-2.11,2.47,3.36,factory)
      let end=face(h,N,46.21*v,32.54,v*A)
      for(let y of [2.38,6.95,11.56,16.16])end.w(0,y,.045,4.64,3.36,factory)
      row(7,34.64,(a,g,i)=>{
        let u=(a+21.21)*v
        w(u,11.68,.055,3.37,13.21,factory,false)
        b(u+g*.496*v,11.64,.39,1.28,14.62,.84,cement)
        for(let k of [-1.42,-.86,.86,1.42])b(u+k,11.6,.32,.121,13.47,.2,trim)
        for(let m=0;m<7;m++){
          let y=6.05+1.86*m
          let point=(a,r)=>p(u+Math.sin(a)*r,y+Math.cos(a)*r,.51)
          for(let k=0;k<8;k++){
            let a=k*P/4,c=a+P/4
            h.quad(point(a,.94),point(c,.94),point(c,.79),point(a,.79),trim)
          }
          b(u,y-.925,.33,3.56,.11,.15,trim)
        }
        w(u,1.86,.345,4.04,3.55,'wood')
        b(u,4.12,.48,4.95,1.42,1.08,cement)
        for(let k of S)b(u+1.49*k,3.52,.73,1.21,.53,.63,trim)
      })
      b(v*2.82,12.15,.92,1.28,15.94,1.86,trim)
      b(v*1.36,12.48,1.06,.49,14.6,2.2,trim)
      w(v*2.12,12.47,1.038,1.56,13.3,factory)
      b(v*3,2,.76,1.33,4,1.67,trim)
      // Low compound wall and inset vehicle exits.
      b(v*19.25,1.31,5,32.1,2.62,.6,cement)
      b(v*19.25,2.72,5,32.35,.25,.78,trim)
      row(24,31.7,(x,g)=>{
        let u=v*19.25+x
        b(u,2.26,5.325,g,.63,.077,voids)
        for(let k of S)line(u+k*g/2,2.58,5.38,u,1.95,5.38,.082,trim,stone)
      })
      for(let x of [35.43,44.6])b(v*x,1.73,5,1.23,3.46,1.15,cement)
      b(v*40,1.43,5,8.31,2.86,.31,iron,metal)
      t(v*40,2.21,5.18,3.89,.68,'EXIT ONLY',cream,null)
    }
    b(0,11.91,.48,6.33,17.64,1.02,base)
    b(0,20.41,.7,7.95,.43,2.84,trim)
    b(0,21.29,-3.22,6.54,1.2,7.73,cement)
    b(0,22.44,-3.52,4.64,1.12,6.35,base)
    w(0,11.96,1.06,1.97,13.67,factory)
    w(0,2.43,1.06,4.69,4.86,'arched')
    t(0,4.01,5.61,6.99,.92,'場牲宰局部工',shade,trim)
    b(0,4.02,5.18,7.24,1.17,.8,base)
    for(let k of S)b(k*3.24,2,5.12,.59,4,.64,trim)
  }
  drum(h,0,10.33,-2.5,16.8,20.66,cement,'paint',24)
  for(let y of [4.76,9.61,14.48,20.54])drum(h,0,y,-2.5,17.22,.52,base,'paint',24)
  for(let i=0;i<24;i++){
    let a=(i+.5)*P/12,F=face(h,N,0,-2.5,a)
    for(let y of [7.18,12,17.63])F.w(0,y,16.7,3.5,3.11,factory)
    if(i%3<2){
      let y=5+4.72*(i%3)
      F.b(0,y,24,2.4,.62,17,base)
      for(let v of S)F.b(v*1.1,y+.48,24,.26,1.22,17,cement)
    }
  }
},
// 1928 gate, pointed heads to windows, striped brickwork and the engine
// house facing the river. https://www.shyp.gov.cn/shypq/myyp/20250307/475623.html
// https://mzj.sh.gov.cn/lnb-wsws/20200518/MZ_LNB12_12396.html
waterworks(h,N){
  const red=0x635954,dress=0xb9694c,pale=0xad604a
  function battlements(b,u,y,d,W,n){
    b(u,y,d,W,.41,.57,dress,stone)
    row(n,W,(v,g)=>{
      b(u+v,y+.54,d,g*.64,.8,.49,red,brick)
      b(u+v,y+.98,d,g*.69,.15,.6,dress,stone)
    })
  }
  function lancet({w,b,line},u,y,d,W,H){
    w(u,y,d,W,H,'arched')
    for(let v of S){
      b(u+v*W*.54,y-.19*W,d+.08,.21,H-.32*W,.26,dress,stone)
      line(u+v*W*.54,y+.5*H-W*.32,d+.11,u,y+H/2+.15,d+.11,.137,dress,stone)
    }
    b(u,y-H*.5,d+.05,W+.56,.24,.47,dress,stone)
  }
  for(let v of S){
    let x=12.36*v
    drum(h,x,5.94,27,5.21,11.88,red,brick,8)
    for(let y of [.43,5.67,10.57])drum(h,x,y,27,5.45,y===.43?.86:.45,dress,stone,8)
    for(let i=0;i<8;i++){
      let F=face(h,N,x,27,(i+.5)*P/4)
      battlements(F.b,0,11.82,4.91,4.3,2)
      for(let y of [3.3,8.48]){
        lancet(F,0,y,4.9,1.77,3.39)
        for(let d of [-1,0,1])F.b(1.91,y+d*1.31,4.84,.58,.58,.43,dress,stone)
      }
    }
    drum(h,x,15.5,27,.085,8,iron)
    h.ball(x,19.52,27,.148,.19,.148,gold,metal)
    let F=face(h,N)
    F.b(v*35.4,2.56,26.52,36.92,5.12,1.25,red,brick)
    battlements(F.b,v*35.4,5.12,26.87,36.9,16)
    row(5,35,a=>F.b(v*35.4+a,2.62,27.18,1.04,5.24,.46,pale,brick))
    for(let k of [4.55,7.14]){
      F.o(k*v,3.26,27,1,6.52,dress)
      for(let y of [1.15,5.27,6.47])F.o(k*v,y,27,1.18,.33,cream)
    }
  }
  let {t,b}=face(h,N)
  for(const side of S){
   const gate=face(h,N,side*5.74,27,-side*P/2);
   row(17,5.1,v=>gate.b(-side*(v+2.55),1.77,0,.067,3.54,.067,iron,metal));
   for(const y of [.36,1.38,3.19,3.46])gate.b(-side*2.55,y,0,5.1,.084,.082,iron,metal);
  }
  b(0,5.57,27,14.31,.29,.32,iron,metal)
  t(0,5.04,27.25,8,.73,'SHANGHAI WATERWORKS',cream,iron)
  t(0,4.17,27.25,6.65,.89,'司公水來自海上',cream,iron)
  for(let [x,z,W,D,H] of [[-18.75,-1,24.5,16,11.8],[18.75,-1,24.5,16,11.8],[-39,1,16,39,9.6],[39,1,16,39,9.6],[-21,-21,29,20,14.5],[13,-21,13,20,14.5]]){
    block(h,N,x,z,W,D,H,red,brick,(F,L,j)=>{
      let {b,w}=F,n=Math.floor(L/5)
      for(let y of [.69,H-1.15])b(0,y,.16,L,.46,.52,dress,stone)
      battlements(b,0,H,.18,L,Math.ceil(L/2.75))
      row(n,L,(u,g,i)=>{
        if(z===-21)lancet(F,u,6.68,.06,3.28,9.31)
        else{
          lancet(F,u,H*.713,.05,2.4,3.51)
          w(u,2.61,.04,g*.57,3.59,(i===n/2&&j===0)?'door':'wood')
        }
      })
    })
    b(x,H+.84,z,W-4,1.65,5,0x554739,metal)
    b(x,H+1.73,z,W-3,.19,5.6,iron,metal)
  }
  for(let [y,r,l,e,c] of [[1.5,3.73,3,3.73,dress],[13.86,3.38,21.72,2.24,red],[25.4,2.56,1.35,2.81,pale],[27.38,2.64,2.62,2.64,red],[28.84,2.91,.32,2.91,dress]])drum(h,23,y,-23,r,l,c,brick,8,e)
  for(let y of [6,12,18,23])drum(h,23,y,-23,3.72-y*.052,.45,dress,stone,8)
},
// 1937 Shanghai Riverside Station, low dark stacks, framed boiler sheds
// and pier sign. https://www.hpcbristol.sjtu.edu.cn/visual/ro-n0742
// Boiler elevation: 建築月刊 1937 vol 5 no 1 plate 15, also 1933 vol 1 no 7.
// https://museum.cmes.org/machinery/mechanism/detail/9f13ee8323314a58b3a078bcb670499a
turbine(h,N){
  let wall=0xb3a38a,rib=0xd2c5ac,soot=0x352e28,steel=0x574f46
  let {b,t}=face(h,N)
  // The large boiler hall has no intermediate floors to its end windows.
  for(let [x,z,W,D,H] of [[42,13,68,46,40],[-34,9,80,42,33],[-12,-26,121,24,21]]){
    let main=H===40,river=H===21
    block(h,N,x,z,W,D,H,main?wall:0x987c62,main?'paint':brick,(F,L,j)=>{
      let {b,w}=F
      let n=Math.round(L/(main?5.25:7))
      for(let y of [.61,5.83,H-4.51,H-.24])b(0,y,.27,L,.66,.61,rib)
      row(n,L,(u,g,i)=>{
        let large=!(n%2) ? (i===n/2||i===n/2-1):i===Math.floor(n/2)
        if(main){
          let wide=large?g*.87:g*.52
          w(u,H/2+.16,.06,wide,H-13.42,factory)
          b(u,6.75,.18,wide+.39,.46,.5,rib)
          b(u,H-6.27,.18,wide+.39,.43,.41,rib)
          b(u,H-2,.19,.25,2.45,.5,rib)
        }else{
          row(river?2:4,H-6.1,(v,k)=>w(u,v+H/2+2.7,.08,g*.83,k-.86,factory))
          b(u-g*.5,H*.5,.33,.76,H,.94,rib)
        }
        let gate=i===2||i===n-3
        w(u,gate?2.46:3.61,.09,g*(gate?.82:.45),gate?4.78:2.31,gate?'wood':factory)
        if(gate)b(u,5.12,.62,g,.28,1.41,steel,metal)
      })
      for(let v of S){
        b(v*(L/2-1.05),H/2+.5,.28,2.16,H+1,.91,rib)
        b(v*(L/2-1.05),H+.45,.36,2.44,.44,1.13,cream)
      }
    })
    b(x,H+.21,z,W-1,.44,D-1,steel,metal)
    b(x,H+2,z-6,W-6,4,6,wall)
    b(x,H+4.11,z-6,W-5,.43,6.77,steel,metal)
    row(Math.ceil(W/5),W-9,u=>face(h,N).w(u+x,H+2,z-2.9,3.88,2.43,factory))
    if(river)continue
    // Boiler flues, hooped metal jackets and inspection ladders.
    row(4,W-6,(u,g,i)=>{
      let top=main?70:57,base=H+3.66,dx=x+u,dz=i%2===0?z+8:z-5,r=3.54
      b(dx,H+2,dz,9.21,4,9.21,soot,metal)
      drum(h,dx,(top+base)/2,dz,r,top-base-.09,iron,metal,14,r-.33)
      for(let j=0;j<6;j++)drum(h,dx,top-.36-j*4.31,dz,3.38+j*.055,.41,soot,metal,14)
      drum(h,dx,top-.04,dz,3.06,.08,0x211f1c,metal,14)
      for(let v of S)b(dx+v*.53,(top+base)/2,dz+r,.11,top-base,.11,steel,metal)
      row(24,top-base,y=>b(dx,(top+base)/2+y,dz+r,1.08,.079,.09,steel,metal))
    })
  }
  // Pier lettering reads from the Whangpoo.
  let back=face(h,N,45,-41,P)
  back.b(0,7.71,-1.64,23,15.42,3.28,steel,metal)
  for(let i=0;i<3;i++)back.t(0,12.82-i*3.86,.1,19.41,3.21,['SHANGHAI','POWER','COMPANY'][i],cream,null)
  // Exposed conveyor frame and angled lower flight.
  for(let z of [32,36]){
    let slope=(x)=>7+(x+76)*.325
    for(let y of [0,3.4])h.rod([-76,7+y,z],[0,slope(0)+y,z],.24,steel,metal,6)
    for(let i=0;i<19;i++){
      let x=-76+i*4
      h.rod([x,slope(x)+(i%2)*3.4,z],[x+4,slope(x+4)+(1-i%2)*3.4,z],.14,iron,metal,6)
      if(!(i%4))b(x,slope(x)/2,z,.43,slope(x),.58,iron,metal)
    }
  }
  for(let y of [7,10.4])h.quad([-76,y,32],[-76,y,36],[0,y+24.7,36],[0,y+24.7,32],steel,metal)
  b(0,17.77,34,8.26,35.54,8.71,steel,metal)
  for(let y of [4,10,16,22,28,34])face(h,N).w(0,y,38.41,5.96,2.94,factory)
  // Works gate.
  b(0,1.38,41.36,159,2.76,.9,0x8a644b,brick)
  b(0,2.8,41.36,159,.39,1.21,rib)
  b(-16,1.74,42,16.78,3.48,.63,iron,metal)
  for(let k of S)b(-16+8.34*k,2.35,42,1.52,4.7,1.75,wall)
  t(-16,3.95,42.37,15.31,1.28,'處電發浦樹楊司公力電海上',shade,cream)
},
// 1932 photograph https://commons.wikimedia.org/wiki/File:Isis_Theater,_1932.jpg
// Reopening and 1936 programme https://hqlib.cn/Web/detail.aspx?ID=01379ee8&classID=395&className=
northhall(h,N){
  const red=0x742f25,terra=0x734f3f,grey=0xa5947b,dark=0x302c29,white=0xe5d7bd
  const {b,w,t,o,line}=face(h,N)
  // Theatre hall, stepped rear exits and high roof over the auditorium.
  block(h,N,0,-5,29,38,11.1,terra,brick,({b,w},U,j)=>{
    if(j===0)return
    row(7,U,(u,g,i)=>{
      b(u+g/2,5.6,.19,.57,11.2,.45,grey)
      w(u,8.68,.035,2.33,2.71,'steel')
      if(i%3===1){
        w(u,1.88,.04,2.64,3.71,'wood')
        b(u,4.02,.51,3.49,.22,1.11,dark,metal)
      }
    })
    for(let y of [.73,5.82,10.83])b(0,y,.18,U,.41,.43,grey)
  })
  for(let v of S){
    h.quad([0,15.8,-24],[0,15.8,14],[v*14.91,11.08,14],[v*14.91,11.08,-24],0x524b43,metal)
    let z=v===1?14:-24
    h.quad([-14.5,11.1,z],[14.5,11.1,z],[0,15.8,z],[0,15.8,z],terra,brick)
    row(5,33,u=>b(v*7,13.93,u-4,2.6,.52,1.93,iron,metal))
  }
  h.rod([0,15.8,14],[0,15.8,-24],.18,dark,metal)
  // Entrance hall with side ticket displays and an inset run of doors.
  b(0,6.31,16.54,30,12.62,5.08,terra,brick)
  for(let v of S){
    b(v*10.47,6.33,20.34,9.06,12.66,3,terra,brick)
    b(v*10.47,.73,22,9.08,1.46,.42,grey,stone)
    w(11.36*v,3.37,21.91,5.8,3.51,'shop',true)
    w(11.36*v,8.76,21.93,5.53,3.71,'wood')
    b(11.34*v,5.32,22,6.13,.46,.6,white)
    b(11.34*v,6.73,22,6.13,.25,.56,white)
    for(let u of [6.24,7.97,14.45]){
      let x=u*v
      b(x,6.33,22,.94,11.66,.77,white,stone)
      for(let [y,l,W,c] of [[1.66,.31,1.14,grey],[10.32,.13,1.02,gold],[10.94,.81,1.17,grey],[11.4,.24,1.37,white]])b(x,y,22.27,W,l,.67,c,stone)
      for(let q of S)h.ball(x+q*.3,10.93,22.63,.24,.27,.15,white,stone)
    }
    // Flanking poster boxes. Printed sunbursts, frames and a globe lamp.
    let x=7.09*v
    b(x,3.68,22.54,2.18,3.82,.27,dark,metal)
    b(x,3.68,22.71,1.86,3.49,.11,cream)
    row(10,2*P,a=>{
      let p=(q,r)=>[x+.83*r*Math.sin(q),3.79+1.45*r*Math.cos(q),22.78]
      h.quad(p(a,.11),p(a,.98),p(a+.24,.98),p(a+.24,.11),v===1?red:iron)
    })
    h.ball(x,5.92,22.56,.34,.38,.34,light,N?'glow':'paint')
    for(let a of [16.47,19.97])face(h,N,15*v,a,v*A).w(0,8.81,.05,2.51,3.54,'wood')
  }
  b(0,9.22,20.44,12.02,7.03,2.99,white,stone)
  stairs(b,12.1,6,19.19)
  row(3,11.85,(x,g)=>{
    w(x,3.31,19.16,3.61,4.44,'door',true)
    w(x,8.74,22,3.51,3.73,'wood',true)
    b(x,6.24,22,3.75,.94,.37,grey)
    b(x,6.24,22.24,3.31,.7,.16,white)
    for(let v of S)b(x+1.74*v,3.29,19.28,.21,4.39,.23,gold,metal)
  })
  for(let [y,l,d,c] of [[10.69,.24,.77,white],[11.41,1.17,.65,grey],[12.28,.44,1.17,white],[12.76,.29,1.33,grey]])b(0,y,22,30.36,l,d,c,stone)
  row(38,29.96,u=>b(u,11.97,22.52,.26,.33,.42,white))
  // Proscenium over the pavement. Amber lamps read at road speed.
  b(0,5.32,21.99,13.33,.51,5.44,red,metal)
  b(0,5.56,22.27,13.61,.17,5.07,gold,metal)
  row(26,13.21,(x,g,i)=>{
    b(x,5,24.5,.34,.51,.3,gold,metal)
    h.ball(x,4.77,24.54,.137,.156,.135,N?light:cream,N?'glow':'paint',6)
  })
  // Five individual characters allow a vertical street blade.
  b(0,9.83,24.29,1.76,7.51,.43,red,metal)
  for(let v of S){
    b(.84*v,9.83,24.6,.097,7.54,.12,gold,metal)
    b(0,9.83+v*3.68,24.6,1.72,.096,.12,gold,metal)
    line(0,9.74+v*3.1,22.23,0,9.74+v*3.1,24.3,.075,iron)
    line(5.92*v,7.37,22.18,5.92*v,5.73,24.37,.052,iron)
  }
  Array.from('上海大戲院').forEach((c,i)=>t(0,12.64-i*1.43,24.64,1.41,1.36,c,N?light:white,null))
}
}
