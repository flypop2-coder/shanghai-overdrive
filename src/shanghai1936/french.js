// Street elevations interpreted from photographs. Model envelopes are approximate,
// with shorter secondary wings and inferred courtyard/roof details. Local +Z is the front.
export const sizes={guotai:[42,46,24],lyceum:[32,42,19],aurore:[42,36,21],moliere:[25,28,11],verdun:[100,36,38]}
const PI=Math.PI,R=PI/2,cream=0xe7d7bb,white=0xf6ebd7,stone=0xbca88c,
  ink=0x282933,iron=0x3f4648,gold=0xd79d4b,red=0x87453a,slate=0x6c6862,
  B='brick',M='marble',T='metal',P='paint',G='glow',sides=[-1,1]
function row(n,step,fn){for(let i=0;i<n;i++)fn((i-(n-1)/2)*step,i)}
function face(h,X,Z,a=0){
  const c=Math.cos(a),s=Math.sin(a),p=(x,y,z)=>[X+x*c+z*s,y,Z-x*s+z*c]
  return {
    p,b:(x,y,z,w,t,d,k,m=P)=>h.box(...p(x,y,z),w,t,d,k,m,a),
    w:(x,y,z,u,t,m='steel',l=false)=>h.window(...p(x,y,z),u,t,m,a,l),
    tag:(x,y,z,u,t,str,fg,bg=null)=>h.sign(...p(x,y,z),u,t,str,fg,bg,a),
    line:(x,y,u,v,z,r,k,m=T)=>h.rod(p(x,y,z),p(u,v,z),r,k,m,6)
  }
}
// Vault soffit with open centre or glazed fanlight. The curve is built in depth.
function arch(h,f,x,y,r,z,d,k,glazed=false){
  const pt=(i,v=0)=>[x+r*Math.cos(i*PI/12),y+r*Math.sin(i*PI/12),z-v]
  for(let i=0;i<12;i++){
    let [u,v]=pt(i),[a,b]=pt(i+1),p=f.p
    h.quad(p(u,v,z),p(a,b,z),p(a,y+r+.12,z),p(u,y+r+.12,z),k,M)
    h.quad(p(u,v,z),p(a,b,z),p(a,b,z-d),p(u,v,z-d),slate,M)
    if(glazed){
      h.quad(p(u,v,z-d),p(a,b,z-d),p(x,y,z-d),p(x,y,z-d),0x374049,'glass')
      f.line(u,v,a,b,z+.02,.065,glazed)
      if(i%3===0&&i)f.line(x,y,u,v,z-d+.04,.028,glazed)
    }
  }
}
function mast(h,p,a,b){
  h.cyl(...p(0,(a+b)/2,0),.07,b-a,iron,T,8,.035)
  h.ball(...p(0,b-.11,0),.12,.11,.12,gold,T,6)
}
// Both theatres occupy the NE lot, across the intersection from a southwest approach.
function theatre(h,night,ly){
  const [W,D]=ly?sizes.lyceum:sizes.guotai,X=W/2-.55,Z=D/2-.55,
    cut=ly?9:11,l=cut/Math.SQRT2,H=ly?10.1:11.4,k=ly?0x8e4e3f:0x7d3931,
    cap=ly?16:14.9,light=night?G:T,
    corners=[[-X,Z-cut],[-X+cut,Z],[X,Z],[X,-Z],[-X,-Z]],
    f=face(h,-X+cut/2,Z-cut/2,-PI/4),{p,b,w,tag,line}=f
  // Continuous five-sided shell with a recessed parapet.
  const base=(i,y)=>[corners[i][0],y,corners[i][1]]
  for(let i=0;i<5;i++){
    const j=(i+1)%5,t=[0,ly?4.5:.66,H]
    for(let n=0;n<2;n++)h.quad(base(i,t[n]),base(j,t[n]),base(j,t[n+1]),base(i,t[n+1]),n?k:stone,n?B:M)
    h.quad(base(i,H),base(j,H),[0,H,0],[0,H,0],slate)
  }
  for(let [g,len,sg] of [[face(h,cut/2,Z),X*2-cut,-1],[face(h,-X,-cut/2,-R),Z*2-cut,1],[face(h,0,-Z,PI),2*X,0],[face(h,X,0,R),2*Z,0]]){
    const {b,w,p}=g
    b(0,H+.22,0,len,.48,.32,k,B)
    for(let y of [ly?4.5:4.14,H+.54]) b(0,y,.06,len,.18,.46,cream,M)
    const n=Math.round(len/3.75)
    row(n,len/n,(x,i)=>{
      const near=sg&&sg*x>len/2-5.7
      if(near){
        b(x,(cap+4.5)/2,-1.93,len/n+.04,cap-4.5,4.06,k,B)
        b(x,cap,.16,len/n,.25,.55,cream,M)
      }
      if(ly){
        const t=near?13.6:8.3
        b(x,t,.16,1.89,2.81,.22,cream,M)
        w(x,t,.29,1.54,2.47,'steel',night&&i%3===0)
        b(x,t-1.36,.29,2,.16,.39,white,M)
        if(near)w(x,8,.17,1.5,3.1)
        if(i%3===1)w(x,1.8,.03,2.12,3.55,'door',night)
        else w(x,2.3,.03,1.43,1.92)
        if(sg)b(x+1.43,2.22,.04,.08,4.4,.14,stone,M)
      }else{
        for(let j of sides){
          b(x+j*1.39,near?9.4:7.88,.16,.32,near?10.1:6.82,.36,cream,M)
          if(near)for(let y of [7.08,11.8])w(x+j*.51,y,.15,.65,2.85)
        }
        if(sg){
          w(x,2.01,.04,len/n-.42,3.35,'shop',night)
          const u=len/n*.43
          row(7,u*2/7,(v,j)=>{
            let e=u/7
            h.quad(p(x+v-e,3.65,0),p(x+v+e,3.65,0),p(x+v+e,2.98,1.12),p(x+v-e,2.98,1.12),j%2?cream:0x536962)
          })
        }else if(i%3===0) w(x,1.74,.03,2.16,3.4,'door')
        if(!near&&(!sg||i%3===1))w(x,8.5,.05,1.58,1.43,'factory')
      }
    })
  }
  // Fly loft or ventilators behind the street fronts.
  if(ly){
    h.box(1,13,-10,23,6,18,0x824c41,B)
    h.box(1,16,-10,23.5,.24,18.5,slate,M)
    row(6,3.2,x=>h.window(1+x,13.6,-.974,2,1.9,'factory'))
  }
  row(4,5,x=>{
    h.box(x,H+.6,1,2.7,1.25,2.35,iron,T)
    h.box(x,H+1.28,1,3,.15,2.65,slate,T)
  })
  // Upper street corner and the three bronze entrance doors.
  b(0,(cap+4.5)/2,-2.1,2*l,cap-4.5,4.44,k,B)
  row(3,ly?3.24:2.2,x=>{
    b(x,1.76,.07,2.07,3.46,.23,ink,T)
    w(x,1.78,.208,1.89,3.28,'door',night)
    for(let s of sides)b(x+s*1,1.78,.21,.08,3.38,.1,gold,T)
  })
  for(let s of sides){
    b(s*(l-.55),2.18,.18,1.06,4.36,.65,cream,M)
    h.ball(...p(s*(l-1.1),2.83,.54),.18,.38,.18,0xffdd9d,light,8)
  }
  b(0,.105,.47,l*2-1.92,.21,1.25,stone,M)
  let u=ly?10.06:12.85
  b(0,3.68,1.35,u,.27,3.22,iron,T)
  b(0,4.23,2.75,u,1,.45,ly?0x594339:0x551f24,T)
  for(let y of [3.72,4.75])b(0,y,2.78,u+.17,.09,.55,gold,light)
  row(17,ly?.56:.67,x=>h.ball(...p(x,3.51,2.58),.082,.099,.082,0xffdda5,light,6))
  if(ly){
    tag(0,4.22,3.01,8.9,.95,'LYCEUM',0xffdea1)
    for(let s of sides){
      b(s*(l-.47),10.2,.21,.94,11.3,.29,cream,M)
      row(12,.89,y=>b(s*(l-.97),10.1+y,.225,.74,.42,.28,cream,M))
    }
    row(3,3.31,x=>{
      b(x,7.99,.2,2.75,2.32,.32,cream,M)
      w(x,8.04,.39,1.97,2.14,'steel',night)
      arch(h,f,x,9.11,.99,.48,.12,k,iron)
      for(let t of sides)b(x+1.17*t,8.04,.44,.34,2.13,.24,cream,M)
      for(let i=0;i<12;i++){
        let a=PI*i/12,c=PI*(i+1)/12
        line(x+1.17*Math.cos(a),9.11+1.17*Math.sin(a),x+1.17*Math.cos(c),9.11+1.17*Math.sin(c),.49,.197,white,M)
      }
      b(x,10.34,.51,.33,.54,.27,cream,M)
      for(let y of [6.79,7.52])b(x,y,.58,2.62,.15,.68,cream,M)
      row(7,.28,q=>h.cyl(...p(x+q,7.15,.76),.1,.62,white,M,6,.069))
    })
    b(0,13.08,.23,5.57,2.86,.37,white,M)
    row(3,1.72,x=>w(x,13.12,.44,1.48,2.26,'steel',night))
    b(0,11.75,.79,5.8,.78,1.72,cream,M)
    b(0,12.18,.81,6.03,.13,1.78,white,M)
    for(let i of [-2.4,-1.72,1.72,2.4])b(i,11.03,.67,.3,.66,1.14,cream,M)
    row(24,.53,x=>b(x,15.42,.44,.25,.48,.55,cream,M))
    for(let y of [15.66,16.06])b(0,y,.28,l*2+.52,.29,1,white,M)
    b(0,16.49,-.18,11.84,.58,1,cream,M)
    tag(0,17.65,.16,10.5,2.2,'LYCEUM',night?0xffda7a:0x8b5a2b)
    row(7,1.48,x=>b(x,17.35,-.03,.055,1.98,.08,iron,T))
  }else{
    tag(0,4.23,3.02,10.82,.91,'C A T H A Y   T H E A T R E',white)
    // Vertical neon drawn as individual letter strokes as in Raymond Vibien's photo.
    for(let i=0;i<4;i++){
      let y=cap+i*.92
      b(0,y-.07,-1.32,12.65-i*3.27,1.26,3.04,k,B)
      b(0,y+.55,-1.32,12.86-i*3.27,.15,3.33,cream,M)
    }
    for(let s of sides){
      w(s*4.92,2.05,.055,2.14,2.94,'shop',night)
      for(let i=0;i<3;i++){
        let x=(2.3+i*2.16)*s,top=16.6-i*.92
        b(x,(top+4.7)/2,.29,1.92,top-4.7,.45,stone,M)
        for(let j of sides){
          b(x+j*.79,(top+4.7)/2,.51,.28,top-4.7,.36,white,M)
          for(let y of [7.24,11.99])w(x+j*.29,y,.54,.47,2.89)
        }
      }
    }
    b(0,11.74,.65,2.17,12.97,1.13,ink,T)
    for(let s of sides)b(s*.91,11.98,1.25,.094,12.36,.14,cream,light)
    row(6,1.57,(v,i)=>{
      const glyph=['60101001010808191969','093030691555','00603039','000960690464','093030691555','003460343439'][i]
      // Pairs of xy points, pen up every second point.
      for(let j=0;j<glyph.length-3;j+=4){
        let [a,c,d,e]=Array.from(glyph.slice(j,j+4),Number)
        line((a-3)*.152,12.07-v+.65-c*.14,(d-3)*.152,12.07-v+.65-e*.14,1.36,.081,0xffcf84,light)
      }
    })
    for(let i=0;i<4;i++)b(0,5.33+i*.27,1.38,2.6+i*.91,.15,.68,gold,light)
    tag(0,6.97,1.79,6.15,.91,'國 泰 大 戲 院',cream,0x632727)
    b(0,6.95,1.46,6.32,1.1,.52,iron,T)
    b(0,18.65,-.28,.78,2.5,.82,cream,M)
    mast(h,p,18,24)
  }
}
export const designs={
  // Charles H. Gonda. https://www.virtualshanghai.net/Photos/Images?ID=214
  // https://sh.people.com.cn/n2/2025/0703/c134768-41280328.html
  guotai(h,n){theatre(h,n,false)},
  // 1931 Lyceum, including the archival photograph sequence in the municipal restoration report.
  // https://whlyj.sh.gov.cn/wbzx/20220927/965b05ba8d7c410293ed465d541ea90b.html
  lyceum(h,n){theatre(h,n,true)},
  // 震旦博物院. Three-storey L-plan. Sign, staircase and first-floor grilles from Wen Hui Bao.
  // https://wenhui.whb.cn/third/yidian/201807/27/205888.html
  // https://mzj.sh.gov.cn/lnb-wsws/20211207/28a39ddded264d12be250b3a05878290.html
  aurore(h,n){
    const pale=0xdacfb4,grey=0x9a8e7e
    for(let [x,z,u,d] of [[0,10,40,13],[-12,-7,15.98,21.02]]){
      h.box(x,1.2,z,u,2.4,d,grey,M)
      h.box(x,9.28,z,u,13.76,d,pale,M)
      h.box(x,16.28,z,u+.39,.24,d+.5,cream,M)
      h.box(x,16.49,z,u-.18,.19,d-.18,slate)
    }
    for(let [x,z,a,count,len] of [[-6,16.5,0,5,28],[-20.01,-.5,-R,6,34],
      [-12,-17.51,PI,3,16],[-4.01,-7,R,4,21],[8,3.5,PI,4,24],[20,10,R,2,13]]){
      let {b,w}=face(h,x,z,a),e=len/count,r=e*.235
      b(0,16.76,-.06,len,.83,.28,grey,M)
      b(0,17.19,-.06,len,.12,.41,pale,M)
      row(count,e,(v,i)=>{
        b(v-e/2+.29,9.32,.14,.72,13.94,.69,0xb4a186,M)
        for(let y of [4.04,8.99,13.94]){
          row(3,r+.092,(u,j)=>w(v+u+.27,y,.04,r,1.94,'steel',n&&(i+y+j)%5<1))
          b(v+.27,y-1.04,.12,3*r+.58,.18,.36,cream,M)
          b(v+.27,y+1,.07,3*r+.4,.1,.21,grey,M)
        }
      })
    }
    const {b,w,tag,p}=face(h,0,16.5)
    // Deep stairwell and a small cantilevered slab over the entry.
    b(10.4,8.81,.07,4.75,17.62,.32,iron,T)
    for(let y of [8.32,13.81])w(10.4,y,.24,2.79,4.85,'steel',n)
    for(let x of [8.53,12.27]){
      b(x,9,.35,1,18,.95,grey,M)
      b(x-.19,9,.83,.19,18,.19,stone,M)
    }
    b(10.4,5.48,.97,3.93,.23,1.77,white,M)
    w(10.4,3.08,.27,2.72,4.4,'door',n)
    for(let i=0;i<5;i++)b(10.4,.095+i*.188,.37+(4-i)*.32,2.68,.19,.36,stone,M)
    b(16,9.73,.17,6.11,9.21,.44,cream,M)
    row(3,1.91,x=>{
      w(16+x,4.07,.04,1.67,2.07)
      row(7,.222,u=>b(16+x+u,4.04,.29,.038,2.03,.046,iron,T))
      for(let y of [3.1,4.95])b(16+x,y,.18,1.74,.057,.32,iron,T)
    })
    for(let [i,t] of ['MUSEE','HEUDE','博','物','院'].entries()){
      let top=i<2
      tag(16,[13.29,11.78,9.97,8.12,6.23][i],.42,top?5.62:1.73,top?1.44:1.78,t,0x755c46)
    }
    b(10.36,17.76,-3.28,6.06,2.45,5.93,stone,M)
    b(10.36,19,-3.28,6.42,.23,6.29,cream,M)
    for(let x of [-15,-10,-5,0]){
      b(x,17.32,-6,2.61,1.53,3.82,iron,T)
      b(x,18.16,-6,3,.24,4.04,slate,T)
    }
    for(let x of [-16,-13])h.cyl(...p(x,18.66,-14),.33,4.65,grey,M,10)
  },
  // Rue Molière 29. House and lawn in the period of Soong Ching-ling's residence.
  // https://sghservices.shobserver.com/html/baijiahao/2020/06/30/215199.html
  // https://newsxmwb.xinmin.cn/minglan/2020/07/23/31772302.html
  moliere(h,n){
    const pebble=0x8d867f,tile=0xa3432c,wood=0x7a332a,
      f=face(h,0,2),{b,w}=f,roof=(a,c,d,e)=>h.quad(a,c,d,e,tile),
      ridge=(a,c)=>h.rod(a,c,.12,red,'wood',7)
    h.box(0,.028,0,24.78,.056,27.8,0x9b9c6a)
    h.box(0,4.11,-5.25,12.8,8.2,10.5,pebble,M)
    h.box(0,.49,1,12.8,.84,2,pebble,M)
    h.box(0,6.14,1,12.8,4.14,2,pebble,M)
    h.box(0,4.11,-5.23,13.03,.19,10.72,red,B)
    row(4,3.2,(x,i)=>{
      arch(h,f,x,2.75,1.2,0,.39,pebble)
      w(x,2.39,-1.96,1.74,2.84,i===3?'door':'wood',n)
      if(i<3){
        b(x,1.18,-.18,2.42,.58,.36,pebble,M)
        b(x,1.51,-.18,2.53,.13,.52,0xb88973,M)
      }
      if(i>=2){
        b(x,5.91,.025,2.56,1.86,.095,wood,'wood')
        w(x,5.9,.084,2.34,1.64,'wood',n)
        arch(h,f,x,6.85,1.2,.12,.066,pebble,wood)
        b(x,4.92,.12,2.7,.15,.36,0xb88973,M)
      }
    })
    row(5,3.2,x=>{
      let outer=Math.abs(x)>6
      b(x-(outer?.2*Math.sign(x):0),2.5,-.195,outer?.4:.8,3.15,.39,pebble,M)
    })
    b(-3.21,6.22,.02,5.79,2.65,.13,wood,'wood')
    row(5,1.11,x=>w(x-3.21,6.22,.104,1.01,2.39,'wood',n))
    b(-3.21,4.83,.09,6,.13,.35,red,M)
    for(let i=0;i<5;i++)b(4.8,.148+i*.17,.14+(4-i)*.3,2.37,.18,.32,stone,M)
    for(let s of sides){
      const {b,w}=face(h,s*6.4,-5.25,s*R)
      for(let x of [-3.24,.19,3.53])for(let y of [2.45,6.31]){
        b(x,y,.044,1.88,1.96,.12,wood,'wood')
        w(x,y,.12,1.67,1.73,'wood',n&&x<1)
        b(x,y-1.04,.08,2.03,.15,.32,red,M)
      }
      b(-1.6,5.33,.22,.73,10.48,.72,red,B)
      b(-1.6,10.51,.22,.93,.23,.96,cream,M)
      for(let x of [-1.77,-1.4])h.cyl(...face(h,s*6.4,-5.25,s*R).p(x,10.79,.22),.139,.42,red,B,8)
    }
    const g=face(h,0,-10.5,PI)
    row(4,3.1,(x,i)=>{
      g.w(x,6.21,.05,1.94,1.92,'wood',n&&i!==1)
      g.w(x,i===2?1.74:2.31,.04,1.84,i===2?3.21:1.9,i===2?'door':'wood')
      g.b(x,5.2,.14,2.2,.13,.32,red,M)
    })
    // Hipped roof and the front cross gable.
    let A=[-7,8.12,2.52],C=[7,8.12,2.52],D=[7,8.12,-11.04],E=[-7,8.12,-11.04],
      U=[-3.6,10.83,-4.26],V=[3.6,10.83,-4.26],K=[3.2,10.79,2.59],J=[3.2,10.79,-4.04]
    roof(A,C,V,U);roof(C,D,V,V);roof(D,E,U,V);roof(E,A,U,U)
    h.quad(A,C,D,E,cream)
    for(let [a,c] of [[A,U],[E,U],[D,V],[C,V],[U,V],[J,K]] )ridge(a,c)
    let top=[3.2,10.77,2]
    h.quad([0,8.2,2],[6.4,8.2,2],top,top,pebble,M)
    for(let x of [-.48,6.88]){
      let e=[x,8.12,2.59]
      roof(e,K,J,[x,8.12,-4.04])
      ridge(e,K)
    }
    b(3.2,9.31,.08,.82,.93,.18,wood,'wood')
    row(6,.13,v=>b(3.2,9.31+v,.19,.73,.051,.13,slate,T))
    // Lawn, hedges and the numbered street gate.
    b(-.84,.073,6.35,14.96,.038,8.89,0x769455)
    for(let s of sides){
      b(11.73*s,1,-2,.31,2,27.7,slate,M)
      b(11.73*s,2.05,-2,.48,.13,27.87,red,B)
      row(9,1.23,z=>h.ball(s*9.35,.89,z+7,1.26,.88,1.05,0x465f3c,P,7))
      h.box(s*6.95,1.01,-13.65,9.63,2.02,.32,pebble,M)
      h.box(s*6.95,2.03,-13.65,9.81,.16,.45,red,B)
      h.box(s*2.14,1.32,-13.65,.63,2.61,.59,red,B)
      h.box(s*2.14,2.66,-13.65,.77,.17,.77,cream,M)
    }
    h.box(0,.89,-13.63,3.74,1.73,.13,0x3d4942,T)
    h.sign(2.14,1.77,-13.98,.51,.31,'29',white,0x243752,PI)
    h.box(0,.89,13.54,23.57,1.74,.32,pebble,M)
  },
  // Immeuble Béarn. The 1930 image shows a continuous shop canopy, curved east
  // corner and a setback tower. Boutique names from the district's account.
  // https://m.thepaper.cn/baijiahao_9162556
  verdun(h,n){
    const tan=0xb59073,sepia=0x865f4a,z=16.35,x=-36.65,r=12,L=85.3,
      full=22,block=face(h,0,z),a=PI/12
    // Each curved bay is a chord of the same quarter circle.
    h.box(6,11,-.4,L,22,33.5,tan,B)
    h.box(x-6,10.998,-6.4,12,21.996,21.5,tan,B)
    function bay(g,u,i,d,front,round){
      const {b,w}=g,offset=front&&[1,4,8,9,11,12,14,15,19,22].includes(i)?.59:0,
        tone=(i+1)%3===0?cream:tan
      if(front||round)b(u,13,offset/2-.12,d-.05,17.9,.29+offset,tone,tone===tan?B:M)
      for(let j=0;j<5;j++){
        const y=6.09+j*3.53,wid=1.54+(i%3===0?.25:0)
        w(u,y,offset+.064,wid,2.02,'french',n&&(i*3+j*7)%11<4)
        b(u,y-1.07,offset+.089,wid+.26,.15,.36,cream,M)
      }
      if(front||round){
        b(u+d*.46,13,.09,.17,17.96,.31,stone,M)
        w(u,1.82,.065,d-.28,3.28,'shop',n)
        b(u-d/2,1.99,.07,.27,3.98,.49,sepia,M)
      }else w(u,2.07,.058,1.95,2.34,'factory')
    }
    function ledge(g,len,y){
      g.b(0,y,.39,len,.35,1.72,cream,M)
      g.b(0,y-.22,.9,len,.13,.66,sepia,M)
    }
    for(let [g,len,count,front] of [[face(h,6,z),L,25,true],[face(h,-48.65,-6.4,-R),21.5,6,true],
      [face(h,48.65,-.4,R),33.5,10,false],[face(h,0,-17.15,PI),97.3,28,false]]){
      row(count,len/count,(u,i)=>bay(g,u,i,len/count,front,false))
      if(front)ledge(g,len,4.14)
      ledge(g,len,full)
    }
    for(let i=0;i<6;i++){
      const angle=(i-5.5)*a,d=2*r*Math.sin(a/2),t=r*Math.cos(a/2),
        g=face(h,x+t*Math.sin(angle),4.35+t*Math.cos(angle),angle),
        p=g.p,tip=[x,full,4.35]
      h.quad(p(-d/2,0,0),p(d/2,0,0),p(d/2,full,0),p(-d/2,full,0),tan,B)
      h.quad(p(d/2,full,0),p(-d/2,full,0),tip,tip,slate)
      bay(g,0,i,d,true,true)
      for(let y of [4.14,full])ledge(g,d+.36,y)
      g.b(0,23.59,-1.47,d-.16,3.13,1.82,stone,M)
      g.w(0,23.64,-.53,d-.51,2.24,'steel',n&&i===1)
      g.b(0,25.24,-1.33,d-.09,.27,2.22,cream,M)
    }
    h.cyl(x,23.58,4.35,10.62,3.14,tan,B,24)
    h.box(-31.4,23.55,4.97,11,3.13,19,tan,B)
    // Three descending terraces and a roof lantern above the centre.
    const cx=6-L/25*2
    for(let i=0;i<3;i++){
      const count=13-i*4,wid=count*L/25,y=23.83+i*3.38,depth=19-i*2,
        v=z-.37-i*.38
      h.box(cx,y,v-depth/2,wid,3.39,depth,tan,B)
      h.box(cx,y+1.7,v-depth/2,wid+1.39,.34,depth+1.36,cream,M)
      h.box(cx,y+1.41,v-depth/2,wid+.93,.24,depth+1.02,sepia,M)
      for(let s of sides){
        const g=face(h,cx+wid/2*s,v-depth/2,s*R)
        row(4,3.22,u=>g.w(u,y,.04,1.65,1.82,'steel',n&&i===0))
        const k=face(h,cx,s===1?v:v-depth,s===1?0:PI)
        row(count,L/25,(u,j)=>{
          k.w(u,y,.042,1.76,1.95,'french',n&&(j+i)%3===0)
          k.b(u,y-1.07,.14,2.12,.15,.38,cream,M)
        })
      }
    }
    for(let s of sides){
      for(let j of [.5,2.5]){
        let u=cx+s*j*L/25
        block.b(u,14.61,.28,.71,20.51,1.07,cream,M)
        block.b(u,14.6,.84,.21,19.96,.11,sepia,M)
      }
    }
    h.box(cx,33.29,8,7.4,2.28,5.87,stone,M)
    h.box(cx,34.53,8,7.89,.26,6.29,cream,M)
    mast(h,face(h,cx,8).p,34.6,38)
    row(3,1.77,u=>h.window(cx+u,33.19,10.97,1.16,1.36,'steel'))
    for(let j of [-36,33])h.box(j,23.24,-7,7,2.7,9,stone,M)
    row(3,25,(u,i)=>{
      block.b(u+5.99,3.5,.24,9.4,.81,.38,ink,T)
      block.tag(u+5.99,3.5,.475,7.85,.74,['司 公 裝 時 裳 雲','司 公 裝 時 飛 霞','司 公 裝 時 都 麗'][i],0xffdea1)
    })
  }
}
