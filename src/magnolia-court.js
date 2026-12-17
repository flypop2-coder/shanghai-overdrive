import {linear} from './city-geometry.js';
import {len,pt,mix,frame,circle,edges} from './pujiang-detail.js';
import {court,westStreet as at,plazaStairs,streetLevel as grade,lowerLevel as low} from './magnolia-court-site.js';
import {mallLevel as mid} from './magnolia-site.js';
import {streetWell,atrium} from './magnolia-station.js';

const cream=0xccc3b3,alum=0xa6a39b,steel=0x787976,slate=0x494c4e;
const warm=0xffde9f,glass=0x87b6b7;

const along=(line,fn)=>{
  for(let i=1;i<line.length;i++)fn(line[i-1],line[i],i-1);
};
const slab=({k},shapes,h,color,batch)=>{
  for(const [ring,...holes]of shapes)k.floor(ring,h,color,batch,holes);
};

// Handrail runs follow the horizontal landings. Four independently
// supported segments avoid a full-height barrier across the mouth.
export function handrail({k,guard,lamp},p,q,y,Y,lit=false){
  const h=1.163,n=Math.ceil(len(p,q)/1.24);
  const panel=[pt(p,y-.069),pt(q,Y-.069),pt(q,Y+h),pt(p,y+h)];
  guard.quad(...panel,linear(glass));
  k.walls.quad(...panel);
  k.tube(p,q,y+h,Y+h,.037,0x767570,k.solid,6);
  k.tube(p,q,y+.041,Y+.041,.041,steel,k.solid,5);
  if(lit)k.tube(p,q,y+.097,Y+.097,.014,warm,lamp,4);
  for(let j=0;j<n;j++){
    const v=j/n,P=mix(p,q,v),H=y+(Y-y)*v;
    k.tube(P,P,H-.062,H+h,.027,steel,k.solid,5);
    k.tube(P,P,H+.084,H+.177,.045,alum,k.solid,5);
  }
}
function stair(ctx,e,top,bottom){
  const {k,lamp,paint,terrazzo}=ctx;
  const {at:f,steps:n,run,half:w,landing}=e;
  const rise=(top-bottom)/n,midway=n/2,span=midway*run;
  let s=0;
  const tread=(i,d,level,land)=>{
    const a=f(s,-w),b=f(s,w),p=f(s+d,w),q=f(s+d,-w);
    k.floor([a,b,p,q],level,land?cream:i%2?0xb4ada5:0xbcb4aa,terrazzo);
    if(!land){
      k.face(paint,a,b,level,rise,0x827f7a);
      k.face(lamp,a,b,level+rise-.023,.019,0xffe9cb);
      k.beam(f(s+.06,-w),f(s+.06,w),level+.002,.035,.005,0x574f4a);
    }
    k.face(paint,a,q,bottom-.192,level-bottom+.192,alum);
    k.face(paint,b,p,bottom-.192,level-bottom+.192,alum);
    s+=d;
  };
  for(let j=0;j<n;j++){
    if(j===midway)tread(j,landing,top-j*rise,true);
    tread(j,run,top-(j+1)*rise,false);
  }
  for(const t of [-1,1]){
    const x=t*(w-.063);
    for(const [a,b,y,Y] of [[0,span,top,(top+bottom)/2],[span,span+landing,(top+bottom)/2,(top+bottom)/2],
      [span+landing,s,(top+bottom)/2,bottom]]){
      const p=f(a,x),q=f(b,x);
      handrail(ctx,p,q,y,Y);
      const r=f(a,x-.1*t),u=f(b,x-.1*t);
      k.tube(r,u,y+.91,Y+.91,.039,alum);
      k.tube(r,u,y+.884,Y+.884,.017,warm,lamp);
      if(a===span)continue;
      for(let i=0;i<5;i++){
        const v=i/4,H=y*(1-v)+Y*v+.89;
        k.tube(mix(r,u,v),mix(p,q,v),H,H,.024,steel,k.solid,4);
      }
      // Retain a solid parapet on the high side, closing the gap
      // between the underside of the flight and the floor it meets.
      k.walls.quad(pt(p,bottom-.15),pt(q,bottom-.15),pt(q,Y+.34),pt(p,y+.34));
    }
    k.face(k.walls,f(span,x),f(span+landing,x),bottom-.12,(top-bottom)/2+.171,0xffffff);
  }
}

function fascia(ctx,line,y,bottom,highSide=false){
  const {k,paint,lamp}=ctx;
  const depth=y===grade?1.229:1.017;
  along(line,(p,q,i)=>{
    const h=y-depth;
    handrail(ctx,p,q,y,y,i%5!==4);
    k.face(paint,p,q,h,depth,y===grade?0xb8b2a9:line===court.cascade?0x346251:0xbbb6aa);
    k.tube(p,q,h+.011,h+.011,.026,warm,lamp,4);
    k.tube(p,q,y-.035,y-.035,.066,alum,k.solid,5);
    k.tube(p,q,h+.494,h+.494,.014,0x686966,k.solid,4);
    const n=Math.ceil(len(p,q)/2.5);
    for(let j=0;j<n;j++){
      const u=mix(p,q,j/n);
      k.tube(u,u,h,y,.014,0x63625e,k.solid,4);
    }
    if(highSide)k.face(paint,p,q,bottom,h-bottom,slate);
  });
}

function decks(ctx){
  const {k,paint,terrazzo}=ctx;
  slab(ctx,court.mid,mid,0xbcafa2,terrazzo);
  slab(ctx,court.bottom,low,0xada297,terrazzo);
  slab(ctx,court.upperSoffit,grade-1.228,0x867968,paint);
  slab(ctx,court.lowerSoffit,mid-1.016,0x918777,paint);
  const shelf=at.path([[-10.721,-31.351],[6.727,-31.512],[7.13,-17.265],
    [10.51,-12.423],[15.133,-10.691],[21.691,-11.171],[24.71,-8.06],
    [24.441,-3.581],[25.633,3.264],[33.522,6.343],[38.057,17.646],
    [32.551,20.724],[5.587,18.039],[.47,13.699],[-2.851,7.723],[-9.956,-8.732]]);
  k.floor(shelf,grade,0xcbc7bd,k.deck,[court.cut]);
  // The glass over the water wall is carried by the edge of the deck.
  fascia(ctx,court.cut.slice(1,-1),grade,mid);
  fascia(ctx,court.lowerRim.slice(1,-1),mid,low);
  fascia(ctx,court.cascade,mid,low);
  for(const [index,e] of plazaStairs.entries()){
    const high=index===0?grade:mid;
    const lowY=index===0?mid:low;
    stair(ctx,e,high,lowY);
    const {at:f,half:w}=e;
    // The upper step is deliberately open. The edge on the concourse
    // beside the lower stair needs a second, level guard.
    if(index===1){
      for(const d of [-w,w])handrail(ctx,f(0,d),f(e.length,d),high,high);
    }else{
      handrail(ctx,f(e.length,-w),f(0,-w),high,high);
      handrail(ctx,f(0,w),f(e.length,w),high,high);
      for(const d of [-w,w]){
        const a=f(0,d),b=f(e.length,d);
        k.face(paint,a,b,mid-.01,grade-mid+.01,0xbcb5ab);
        k.face(k.walls,a,b,mid-.01,grade-mid,0xfffaf2);
        k.tube(a,b,grade-.382,grade-.382,.019,alum);
      }
    }
  }
}

function corner(ctx,p,y,height,r){
  const {k,paint,lamp,wall}=ctx;
  const body=circle(p,r,16);
  edges(body,(a,b,i)=>{
    const tone=[0x8c8c8c,0xa49f94,0xeee1c5,0xc6c1b7,0x94928d,0x757271,0x827b72,0xb5b1aa][i%8];
    const foot=[p[0]+(a[0]-p[0])*.82,p[1]+(a[1]-p[1])*.82];
    const base=[p[0]+(b[0]-p[0])*.82,p[1]+(b[1]-p[1])*.82];
    paint.quad(pt(foot,y),pt(base,y),pt(b,y+height),pt(a,y+height),linear(tone));
    wall(a,b,y,height);
    k.face(lamp,foot,base,y+.093,.047,0xffd290);
    if(i%2===0)k.tube(foot,a,y+.157,y+height,.008,steel,k.solid,4);
  });
  k.floor(circle(p,r+.124,20),y+height-.118,0x8a7e6d,paint);
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    k.floor(circle([p[0]+(r+.056)*Math.cos(a),p[1]+(r+.056)*Math.sin(a)],.039,8),y+height-.13,0xffeccd,lamp);
  }
}

function flanks(ctx){
  const {k,paint,wall,lamp,guard,retail:t,artStart}=ctx;
  for(const [y,b]of [[low,mid],[mid,grade]]){
    const top=b-1.022,h=top-y;
    const line=y===mid?[...court.outerOpen.slice(0,11),...streetWell.gate,...court.outerOpen.slice(11)]:
      [...court.outer.slice(0,25),...atrium.gate,court.outer[25],court.outer[0]];
    let distance=0;
    along(line,(p,q,j)=>{
      const f=frame(p,q),L=f.lengthM;
      const i=y===mid&&j>11?j-2:j;
      if(y===mid&&j===11||y===low&&j===25){
        k.beam(p,q,top-.777,.249,.804,0x493f34);
        k.tube(p,q,top-.79,top-.79,.033,warm,lamp,5);
        k.sign(f(.325,.159),f(L-.34,.159),top-.646,.531,ctx.streetStart+(y===mid?2:16));
        return;
      }
      const beneath=y===mid&&i>=12&&i<25;
      const palette=[0x624438,0x35565e,0x564840,0x453631,0x8a5747,0x293e3a];
      const band=beneath?0x3c3935:palette[Math.floor((distance+(y===mid?0:14))/11.32)%6];
      wall(p,q,y-.08,b-y+.08);
      k.face(paint,p,q,y-.03,h+.082,0x3d3732);
      const n=Math.max(1,Math.round(L/1.56)),w=L/n;
      const A=distance/1.55,B=A+L/1.55;
      t.panel(t.windows,f(.001,.051),f(L-.001,.051),y+.094,top-.813,A,B);
      t.panel(t.metal,f(-.018,.092),f(L+.018,.092),top-.827,top,A*.521,B*.521,band);
      const artLine=beneath&&i>=14&&i<23;
      // A continuous ribbon of colour folds around the curved wall below
      // the café. It is split into individual shop windows on the return.
      if(artLine){
        const start=k.signs.uv.length;
        k.sign(f(-.024,.093),f(L+.024,.093),y+.186,h-1.073,artStart,0xf6ece0);
        for(let j=start;j<k.signs.uv.length;j+=2)k.signs.uv[j]=(i-14+k.signs.uv[j])/9;
      }
      k.beam(f(0,.085),f(L,.085),y+.008,.127,.135,0x3d332b);
      k.beam(f(0,.161),f(L,.161),top-.873,.159,.104,0x705f4c);
      k.tube(f(0,.237),f(L,.237),top-.852,top-.852,.017,0xffe0a7,lamp,5);
      for(let j=0;j<n;j++){
        const s=j*w,pillar=f(s,.135);
        k.tube(pillar,pillar,y+.092,top-.808,.027,0x423e37,k.solid,4);
        const left=f(s+.06,.146),right=f(s+w-.06,.146);
        if(!artLine&&(i+j*7+(y===mid?4:0))%9===3&&w>1.21)
          k.sign(left,right,y+.323,h-1.36,artStart+((j+i)%3),0xfef0dd);
        else if(!artLine&&n>3&&(j===1||j===n-2)){
          k.face(guard,left,right,y+.112,h-1.046,0x96bab6);
          for(const side of [-1,1]){
            const q=f(s+w*.5+.133*side,.217);
            k.tube(q,q,y+.827,y+1.793,.026,0xd0b986,k.solid,6);
          }
          k.beam(left,right,y+.128,.071,.045,0x887a65);
        }
        if(j%2===0){
          const cap=f(s+.477*w,.731);
          const mount=top-(y===mid?.231:.032);
          k.floor(circle(cap,.102,8),mount,0x665f56,paint);
          k.floor(circle(cap,.078,8),mount-.011,0xffe8bc,lamp);
        }
      }
      if(L>6.51){
        for(let v=1.49;v<L-1.81;v+=7.172){
          k.sign(f(v,.116),f(v+1.393,.116),top-.596,.213,ctx.streetStart+4);
        }
      }
      distance+=L;
    });
  }
  for(const [x,v]of [[-6.87,-17.73],[-5.73,-8.762],[-3.52,.138],[.621,9.369],
    [7.19,15.824],[16.349,16.932],[23.823,16.849],[-4.86,-28.075]]){
    corner(ctx,at(x,v),low,grade-low-1.218,.468);
  }
}

// Keep both open, clear leaves beside the passage and sign the two
// directions independently. The middle of the landing remains level.
function arcadePortal({k,wall,lamp,guard,paint,streetStart}){
  const u=24.39,d=-8.944;
  const p=(x,v=0)=>at(u-v,d+x);
  k.beam(p(-2.872),p(2.872),mid+2.927,.229,.985,0x3c3834);
  k.tube(p(-2.824,.124),p(2.824,.124),mid+3.016,mid+3.016,.018,0xffd686,lamp);
  k.sign(p(-2.183,.133),p(2.183,.133),mid+3.146,.464,streetStart+2);
  k.sign(p(1.743,-.133),p(-1.743,-.133),mid+3.14,.45,streetStart+1);
  for(const side of [-1,1]){
    const a=p(2.803*side),q=p(1.777*side);
    k.tube(a,a,mid,mid+2.97,.101,slate,k.solid,6);
    k.tube(q,q,mid,mid+2.97,.042,alum,k.solid,5);
    k.face(guard,a,q,mid,2.954,0xb3d1cb);
    k.face(paint,a,q,mid+1.282,.076,0xd3b163);
    k.beam(a,q,mid+.02,.086,.107,slate);
    wall(a,q,mid-.11,3.106);
  }
  const stair=plazaStairs[1];
  const y=mid+1.252;
  const A=stair.at(1.07,-stair.half-.04),B=stair.at(3.11,-stair.half-.04);
  k.beam(A,B,y-.274,.122,.538,0x3b3d3c);
  k.sign(stair.at(3.08,-stair.half-.111),stair.at(1.114,-stair.half-.111),y-.137,.289,streetStart+3);
  k.sign(stair.at(1.114,-stair.half+.036),stair.at(3.08,-stair.half+.036),y-.137,.289,streetStart+3);
  for(const p of [A,B])k.tube(p,p,mid+.652,y,.027,steel);
}
function curvedCladding({k,retail:t,lamp,paint,wall}){
  const skin=[...court.feature,...court.cascadeBack];
  let u=0;
  edges(skin,(a,b,i)=>{
    const d=len(a,b),v=u+d/.863;
    t.panel(t.cascade,a,b,low+.087,grade-1.252,u,v,0x385269);
    wall(a,b,low-.16,grade-low+.26);
    const tone=i%3===1?0x7d817d:0x49596b;
    k.tube(a,a,low,grade-.052,.035,tone,k.solid,5);
    k.tube(a,b,low+.138,low+.138,.037,0x8ebdee,lamp,4);
    k.tube(a,b,grade-.106,grade-.106,.043,alum,k.solid,5);
    u=v;
  });
  k.floor(skin,grade-1.249,0x343d45,paint);
  // Short end returns close the service side behind the curved panels.
  along(court.cascadeBack,(a,b)=>{
    k.face(paint,a,b,low,mid-low,0x4c5761);
    wall(a,b,mid-.17,1.24);
    k.tube(a,b,mid+1.106,mid+1.106,.043,steel);
  });
}
export function sunkenCourt(ctx){
  decks(ctx);flanks(ctx);arcadePortal(ctx);curvedCladding(ctx);
}
