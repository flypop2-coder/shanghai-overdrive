import {linear} from './city-geometry.js';
import {pt,edges,mix,frame} from './pujiang-detail.js';
import {mallLevel as low} from './magnolia-site.js';
import {stationStairs} from './magnolia-station.js';

function stationBoard(g,n){
  const text=(label,x,y,size)=>{
    g.font='500 '+size+'px "PingFang SC", system-ui, sans-serif';
    g.fillText(label,x,y);
  };
  g.fillStyle='#151e25';g.fillRect(0,0,1024,256);
  g.fillStyle='#008674';g.fillRect(14,33,141,191);
  g.fillStyle='#ffffff';g.textAlign='center';g.textBaseline='middle';
  text('12',83,130,110);
  text('号线',221,101,48);text('Line 12',221,166,29);
  text('国际客运中心站',542,93,68);text('International Cruise Terminal Station',542,176,26);
  text(n,856,125,152);text('号口',963,96,48);text('EXIT',962,173,35);
}

function poster(g,id){
  const color=['#116352','#047b78','#eaa829','#2945bb'][id];
  const grad=g.createLinearGradient(0,0,970,240);
  grad.addColorStop(0,color);grad.addColorStop(1,['#c6dbad','#6edbc7','#ffc352','#8946e0'][id]);
  g.fillStyle=grad;g.fillRect(0,0,1024,256);g.textAlign='center';g.textBaseline='middle';
  g.strokeStyle='#ffffff93';g.lineWidth=2;
  for(let i=0;i<8;i++){
    g.beginPath();g.moveTo(0,i*12+36);g.bezierCurveTo(450,-116+i*10,637,521-i*11,1024,169+i*12);g.stroke();
  }
  g.fillStyle='#fff';g.font='bold 76px "PingFang SC",system-ui,sans-serif';
  g.fillText(['北 外 滩','白玉兰广场','THE  STAGE','星 空 之 旅'][id],510,121);
}

export const stationCaptions=[...[1,2,3,4].map(n=>g=>stationBoard(g,n)),
  '1   新建路    ↗','2   白玉兰广场    ↗','3   白玉兰广场    ↗','4   双狮汇    ↗',
  '国际客运中心站','往七莘路','往金海路','←   3   4    出口    1   2   →','The Stage Shop','The Stage Coffee',
  ...[0,1,2,3].map(i=>g=>poster(g,i)),'7-ELEVEN','339','529','1 号口','国际客运中心站'];

const silver=0xb1b8bc,slab=0xb8b8b4,steel=0x696f75,black=0x1d252c;
function badge(ctx,at,y,r){
  const {paint}=ctx,face=(a,b,d=.3)=>pt(at(a*r,d),y+b*r);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
    const u=(angle,r,d)=>face(r*Math.cos(angle),r*Math.sin(angle),d);
    paint.tri(face(0,0),u(a,1,.3),u(b,1,.3),linear(0xd21c37));
    paint.quad(u(a,1,.3),u(b,1,.3),u(b,1.09,.3),u(a,1.09,.3),linear(0xf8f7f4));
  }
  for(const side of [-1,1]){
    const line=[[-.91,.02],[-.55,.02],[-.28,.29],[0,.045],[.26,.28],[.58,.02],[.91,.02]];
    for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[u,v]=line[i];
      paint.quad(face(a,b*side,.318),face(u,v*side,.318),face(u,(v+.185)*side,.318),
        face(a,(b+.185)*side,.318),linear(0xffffff));
    }
  }
}
function portalSign(ctx,id,at,y,inside=false){
  const {k,paint}=ctx;
  const insideSign=inside?-1.218:.12;
  const p=(a,d)=>at(a,d+insideSign);
  k.face(paint,p(-2.71,.227),p(2.72,.227),y,.69,black);
  k.sign(p(-2.064,.242),p(2.44,.242),y+.053,.591,9+id);
  if(!inside)badge(ctx,(u,d)=>p(u-2.4,d),y+.344,.259);
}

// Common twin escalator and stair runs, including real floor apertures
// through the plaza, sidewalk, base slab and ground-cover layers.
export function stationFlight(ctx,{at,run,width:w,level,id},lowFloor=low){
  const low=lowFloor;
  const {k,wall,paint,guard,terrazzo,lamp}=ctx;
  const N=32,t=run/N,rise=(level-low)/N;
  for(let i=0;i<N;i++){
    const a=t*i,b=a+t,h=level-rise*(i+1);
    // The retail well has a 7 mm construction joint before the first
    // riser. Continue the tread under the threshold so the walking
    // capsule always meets a stair, even at sub-centimetre increments.
    k.floor(at.rect(i===0&&id>=5?-.026:a,-w,b,w),h,0xa5aaab,terrazzo);
    k.face(paint,at(a,-w),at(a,w),h,rise,0x697079);
    k.floor(at.rect(b-.023,-w,b-.004,w),h+.003,0x4c5558,paint);
    for(const sign of [-1,1]){
      const l=sign<0?-w+.1:w-1.36;
      k.floor(at.rect(a,l,b,l+1.26),h+.004,0x586067,paint);
      k.face(paint,at(a,l),at(a,l+1.26),h,rise-.002,0x353b3b);
      k.floor(at.rect(b-.033,l,b-.005,l+1.26),h+.008,0xe7c539,paint);
      for(const u of [l+.042,l+1.19])k.floor(at.rect(a,u,b,u+.024),h+.007,0xe5be49,paint);
    }
  }
  for(const v of [-w-.04,w+.04]){
    const a=at(0,v),b=at(run,v);
    k.face(paint,a,b,low-.05,level-low+.26,0xb6bab9);
    wall(a,b,low-.1,level-low+2.82);
    for(let j=0;j<14;j++){
      const s=run*j/14;
      k.face(paint,at(s,v*.991),at(s+.016,v*.991),low,level-low,0x535761);
    }
    for(let i=1;i<7;i++)k.face(paint,at(0,v*.993),at(run,v*.993),low+i*.79,.018,0x525f69);
    k.face(lamp,at(0,v*.987),at(run,v*.987),level-.346,.058,0xf2ffff);
  }
  for(const d of [-w+.076,1.41-w,w-1.41,w-.076]){
    const a=at(0,d),b=at(run,d);
    const band=(batch,h,H,color)=>batch.quad(pt(a,level+h),pt(b,low+h),pt(b,low+H),pt(a,level+H),linear(color));
    band(guard,.1,.86,0x73acb6);band(k.walls,-.28,1.02,0xffffff);
    band(paint,-.23,.19,steel);band(paint,.12,.185,silver);
    band(paint,.84,.91,silver);band(paint,.91,.985,black);
    for(const [p,y,sign] of [[0,level,-1],[run,low,1]]){
      const e=at(p+sign*.57,d),f=at(p,d);
      k.face(guard,f,e,y,.93,0x72acac);
      k.beam(f,e,y+.905,.086,.087,black);
      k.beam(f,e,y,.11,.17,steel);
      wall(f,e,y,1);
      k.tube(e,e,y+.08,y+.92,.037,steel);
    }
  }
  if(id!==1&&id<5){
    k.floor(at.rect(run-.02,-w-.04,run+.45,w+.04),level-.09,0x606468,paint);
    k.face(paint,at(run,-w-.13),at(run,w+.13),low+3.21,level-low-3.1,slab);
  }
  for(const [s,h]of [[-1,level],[run+.91,low]]){
    for(let i=-5;i<=5;i++)k.floor(at.rect(s-.148,i*.156-.052,s+.14,i*.156+.052),h+.013,0xe2bb38,paint);
  }
}

function slopedEntry(ctx,e){
  const {k,wall,paint,terrazzo,lamp}=ctx,{at,level:y,width:w}=e;
  const view=(s,d)=>at(-.69-d,s);
  const top=s=>y+3.65-.236*(s+1);
  const roof=(s,d,h)=>pt(at(s,d),top(s)+h);
  k.face(k.solid,at(-4.65,-3.22),at(-4.65,3.22),top(-4.65)-.016,.255,0x62686b);
  k.beam(at(-4.567,-3.164),at(-4.567,3.164),top(-4.65)-.204,.239,.197,0x235858);
  for(let i=0;i<23;i++){
    const v=(i-11)*.261;
    k.tube(at(-4.437,v),at(10.22,v),top(-4.437)-.008,top(10.22)-.008,.011,0x949a9a,k.solid,4);
  }
  for(const h of [0,.21]){
    const batch=h?k.solid:paint;
    batch.quad(roof(-4.65,-3.22,h),roof(-4.65,3.22,h),roof(12.28,3.22,h),roof(12.28,-3.22,h),
      linear(h?0x8a9697:0xd7dddb));
  }
  k.floor(at.rect(-4.62,-w-.37,.02,w+.37),y,0xd3d1cc);
  for(const [s,h]of [[-4.99,y-.136],[-5.35,y-.27]]){
    k.floor(at.rect(s,-w-.26,s+.39,w+.26),h,slab);
    k.face(k.solid,at(s,-w-.26),at(s,w+.26),h-.13,.13,steel);
    k.beam(at(s+.07,-w),at(s+.07,w),h+.004,.094,.008,0x414342);
    for(let v=-w+.045;v<w-.094;v+=.242)
      k.floor([at(s+.025,v),at(s+.025,v+.113),at(s+.116,v+.171),at(s+.116,v+.058)],h+.014,0xecd342,paint);
  }
  k.beam(at(-5.537,-w),at(-5.537,w),.161,.19,.007,0x393e40);
  for(let x=-w+.041;x<w;x+=.089)
    k.beam(at(-5.649,x),at(-5.429,x),.17,.041,.008,0x919594);
  for(let j=0;j<4;j++)for(let i=-15;i<=15;i++)
    k.beam(at(-4.04+j*.084,i*.087),at(-4.006+j*.084,i*.087),y+.004,.035,.009,0xbebcb0);
  for(const side of [-1,1]){
    const v=(w+.17)*side;
    k.beam(at(-4.62,v),at(11.86,v),.079,.29,.811,slab);
    k.beam(at(-4.62,v),at(-.68,v),.875,.335,.061,silver);
    wall(at(-4.62,v),at(-.64,v),.13,.83);
    const a=at(-.68,v),b=at(11.86,v);
    k.solid.quad(pt(a,.71),pt(b,.71),pt(b,top(11.86)),pt(a,top(-.68)),linear(0x798c88));
    wall(a,b,.01,3.41);
    k.tube(at(-4.65,v),at(12.24,v),top(-4.65),top(12.24),.14,0x286260);
    k.tube(at(-4.65,v*1.1),at(12.24,v*1.1),top(-4.65)+.08,top(12.24)+.08,.145,0x57636b);
    for(let i=0;i<7;i++){
      const s=-.68+i*1.88;
      k.beam(at(s,v-.21),at(s,v+.21),.73,.16,top(s)-.68,steel);
      if(i<5){
        const left=at(s+.08,v+side*.036),right=at(s+1.8,v+side*.036);
        k.sign(...(side>0?[left,right]:[right,left]),1.02,Math.max(.38,top(s+1.8)-1.16),24+i%2);
      }
    }
    k.tube(at(-4.33,side*1.44),at(10.9,side*1.44),top(-4.33)-.056,top(10.9)-.056,.033,0xf3fcff,lamp);
    k.beam(at(-.91,v),at(-.46,v),y,.48,3.53,silver);
  }
  k.face(k.solid,at(11.86,-w-.17),at(11.86,w+.17),.03,.99,0x6f7978);
  k.face(paint,at(10.57,-w),at(10.57,w),low+3.2,.10-low-3.2,0x9aa1a3);
  // The round symbol sits on the pavement-side pillar. The main
  // black lightbox is set back between the two stone-clad jambs.
  k.face(paint,view(-2.638,.061),view(2.638,.061),y+3.146,.341,0xa19a8c);
  k.face(k.solid,view(-2.586,.146),view(2.586,.146),y+2.488,.686,black);
  k.sign(view(-2.294,.162),view(2.294,.162),y+2.527,.602,10);
  const pillar=(x,d=0)=>view(x-2.849,.279+d);
  k.beam(view(-3.195,.051),view(-2.514,.051),y+.104,.45,3.437,0xaaa8a3);
  badge(ctx,(u,d)=>view(-2.849+u,d+.067),y+2.948,.278);
  k.face(paint,pillar(-.13,.015),pillar(.193,.015),y+2.378,.19,0x09664e);
  k.sign(pillar(-.108,.029),pillar(.175,.029),y+2.397,.146,30);
  k.face(paint,pillar(-.303,.017),pillar(.297,.017),y+.702,1.517,0xe7ebed);
  k.sign(pillar(-.278,.028),pillar(.27,.028),y+1.969,.173,31,0x2b413e);
  k.sign(pillar(-.274,.029),pillar(.268,.029),y+1.792,.084,32,0x212b32);
  for(let i=0;i<9;i++){
    const h=y+1.668-i*.101;
    k.face(paint,pillar(-.238,.03),pillar(.203-(i%3)*.067,.03),h,i%3?.02:.056,i%3?steel:0x367263);
  }
  k.tube(at(-3.73,.881),at(-3.73,.881),top(-3.73)-.764,top(-3.73),.032,silver);
  k.tube(at(-3.73,.881),at(-3.73,.881),top(-3.73)-.891,top(-3.73)-.727,.127,0xe3e7eb,k.solid,10);
  k.tube(at(-3.73,.881),at(-3.73,.881),top(-3.73)-.977,top(-3.73)-.883,.086,0x27333b,k.solid,10);
}

// Entrances 2 and 3 are reflected at the stair only. The fascia, the
// central column at No. 2 and the recessed sign at No. 3 differ.
function gateDetails({k,paint,lamp},{face:p,id,level:y},near,gap,back){
  // Ribbed jambs and recessed lightboxes on the two different exits.
  const sign=id===2?-1:1;
  for(const end of [-gap,gap]){
    k.beam(p(end,near-.25),p(end,near+.542),y-.078,.21,3.866,0xaeaaa3);
    k.beam(p(end,near-.296),p(end,near-.217),y,.101,3.798,0x777c7b);
    for(let v=near+.82;v<back-.28;v+=1.221){
      const u=end*.987;
      k.face(paint,p(u,v),p(u,v+.024),y+.068,3.136,0x676b6c);
    }
  }
  for(let s=-gap+.95;s<gap;s+=1.042)
    k.face(paint,p(s,back-.023),p(s+.019,back-.023),y,3.178,0x848587);
  // Information panels on the side wall and the back of the lobby.
  const board=(f,x)=>{
    k.face(paint,f(x-.52,.013),f(x+.52,.013),y+.563,1.677,0x585c61);
    k.face(paint,f(x-.498,.025),f(x+.498,.025),y+.591,1.616,0xf0eeeb);
    for(const [i,tone]of [0x267c71,0x68809b,0x47615a].entries()){
      const h=y+2.064-i*.493;
      k.face(paint,f(x-.48,.033),f(x+.48,.033),h,.104,tone);
      for(let j=0;j<6;j++){
        const w=.814-.053*((i*4+j*3)%6);
        k.face(paint,f(x-.441,.043),f(x-.441+w,.043),h-.061-j*.055,.019,0x7c7e81);
      }
    }
  };
  board((v,d)=>p(-sign*(gap-.023-d),v),near+1.004);
  board((s,d)=>p(s,back-.038-d),-sign*1.771);
  if(id===2){
    for(const u of [1.064,2.254]){
      k.face(paint,p(u,back-.052),p(u+1.172,back-.052),y,2.413,0x646b71);
      k.face(paint,p(u+.031,back-.081),p(u+1.132,back-.081),y+.016,2.33,0xa6a9a4);
      const a=p(u+(u>2?.14:1.049),back-.16);
      k.tube(a,a,y+.859,y+1.25,.024,steel,k.solid,6);
    }
  }else{
    const x=gap+.19;
    k.beam(p(x,near-.317),p(x,near-.079),y+1.104,.365,.434,0x627683);
    k.face(lamp,p(x-.133,near-.335),p(x+.133,near-.335),y+1.223,.169,0xa5ddf4);
    k.tube(p(x,near-.171),p(x,near-.171),y,y+1.153,.018,steel,k.solid,5);
  }
  for(let i=0;i<5;i++){
    const s=(i-2)*.764;
    k.floor(p.rect(s-.32,near-.221,s+.321,near+.061),y+.021,0xb68948,paint);
    for(let j=-1;j<=1;j++)k.floor(p.rect(s-.282,near-.117+j*.092,s+.289,near-.069+j*.092),y+.028,0xd9b153,paint);
  }
}
function mallGate(ctx,e){
  const {k,wall,paint,terrazzo,lamp}=ctx,{face:p,start:[s,d],id,level:y,sign,width:w}=e;
  const [l,r]=id===2?[-20.65,7.6]:[-6.48,20.1],back=id===2?9.46:10.65;
  const left=id===2?s:-3.45,right=id===2?-s:s;
  const near=id===2?.71:.58;
  const front=(u,v)=>p(-u,near-v);
  const gap=id===2?3.9:3.45;
  const inner=id===2?left:right;
  const cap=6.02;
  k.floor(p.rect(left,near-1.23,right,d+w+.25),y,0xd2cfc5);
  k.floor(p.rect(left,near,right,d+w+.25),y+3.28,0x393d41,paint);
  k.block(p.rect(l,near,r,back),y+3.41,cap-3.41,0xc4c4bc);
  k.face(k.solid,p(l,back),p(r,back),y-.16,3.69,steel);
  wall(p(l,back),p(r,back),y-.16,3.69);
  for(const [a,b]of [[l,left],[right,r]]){
    k.face(k.solid,p(a,near),p(b,near),y-.22,3.69,0x9f9f98);
    wall(p(a,near),p(b,near),y-.16,3.65);
    for(let i=a;i<b-.25;i+=3.35){
      const u=Math.min(i+3.35,b);
      const col=id===3&&i<0?27:id===3?26:25;
      if(u-i>.74)k.sign(p(u-.1,near-.031),p(i+.1,near-.031),y+.19,2.83,col);
      k.beam(p(i,near-.13),p(i,near+.116),y,.11,3.25,steel);
    }
    const returnEdge=a===l?a:b;
    k.face(k.solid,p(returnEdge,near),p(returnEdge,back),y-.16,3.67,steel);
    wall(p(returnEdge,near),p(returnEdge,back),y-.16,3.67);
  }
  for(let u=l;u<r;u+=3.7)k.face(k.solid,p(u,near-.015),p(u+.046,near-.015),y+3.51,2.46,steel);
  for(let j=0;j<3;j++)k.beam(p(l,near-.021),p(r,near-.021),y+4+.733*j,.064,.031,steel);
  for(const [a,b]of [[p(left,d+w+.15),p(right,d+w+.15)],
      [p(-inner,near),p(-inner,d+w+.18)],[p(inner,near),p(inner,d-w)]]){
    k.face(paint,a,b,y,3.34,slab);
    wall(a,b,y-.09,3.46);
    for(const t of [.8,1.6,2.4])k.beam(a,b,y+t,.022,.025,0x717376);
  }
  k.face(paint,p(inner,d-w),p(inner,d+w),y+2.48,.91,0x4b5159);
  k.floor(e.at.rect(0,-w,e.run,w),y+2.88,0x7b8789,paint);
  for(const v of [-1,1])k.face(paint,e.at(0,w*v),e.at(e.run,w*v),y,3.12,0xadb0ac);
  k.face(paint,e.at(e.run,-w),e.at(e.run,w),y,3.1,0xadb0ac);
  for(let u=-gap;u<gap;u+=.28)k.beam(p(u,near),p(u,d+w),y+3.17,.05,.12,0x343538);
  for(let u of [-2.1,2.1])k.tube(p(u,near),p(u,d+w),y+3.13,y+3.13,.039,0xf0f9f8,lamp);
  for(let z of [near-.21,near+.146])k.face(paint,p(-gap,z),p(gap,z),
    y+(id===3?3.142:2.45),id===3?.312:.99,0x979b9f);
  k.beam(p(-gap,near),p(gap,near),y+2.43,.4,.1,silver);
  portalSign(ctx,id,front,y+(id===3?2.332:2.582),id===3);
  if(id===2){
    const post=p.rect(-.34,2.36,.34,3.17);
    k.block(post,y,3.28,0x878c94,paint);
    edges(post,(a,b)=>wall(a,b,y,3.35));
  }else badge(ctx,(u,v)=>front(u,v+.04),y+3.733,.262);
  gateDetails(ctx,e,near,gap,d+w+.15);
  k.beam(p(-gap,near-.88),p(gap,near-.88),y-.023,.091,.025,0xd2b465);
}

// A separate shop window is recessed on the left of the glass court.
// Keep its interior behind a collision plane, leaving the station open.
function shopWindow({k,wall,paint,lamp,guard},p,y){
  const face=-4.23,back=-6.25;
  const inner=(s,d)=>p(face-d,s);
  const tone=0x372a25;
  k.face(paint,p(back,0),p(back,6),y,3.31,0xde9852);
  k.floor(p.rect(back,0,face,6),y,0xaa8e6c,paint);
  k.floor(p.rect(back,0,face+.03,6),y+3.13,0xe4b87f,lamp);
  k.face(guard,inner(.56,0),inner(5.99,0),y,3.07,0xe3efe9);
  wall(inner(0,0),inner(6,0),y-.2,5.9);
  for(let j=0;j<7;j++){
    const s=.56+j*.903;
    k.beam(inner(s,-.055),inner(s,.055),y,.039,3.08,tone);
  }
  k.beam(inner(0,0),inner(.58,0),y,.14,3.14,tone);
  k.beam(inner(.52,.01),inner(5.98,.01),y,.101,.096,tone);
  k.beam(inner(.03,0),inner(6,0),y+3.05,.34,.64,tone);
  k.face(paint,inner(0,.03),inner(6,.03),y+3.68,2.02,0xb2aca3);
  for(const s of [1.03,2.77,4.46]){
    k.beam(inner(s-.63,.24),inner(s+.63,.24),y+3.088,.061,.06,0xffedcc);
    k.face(lamp,inner(s-.62,1.96),inner(s+.66,1.96),y+.19,2.6,0xf3cc8e);
    k.beam(inner(s-.63,1.54),inner(s+.66,1.54),y,.76,.56,0xa1613a);
    for(let j=0;j<4;j++){
      k.beam(inner(s-.59,1.52),inner(s+.62,1.52),y+.56+.434*j,.52,.061,0xf9d593);
      for(let i=0;i<5;i++){
        const l=s-.542+.236*i;
        k.face(paint,inner(l,1.32),inner(l+.174,1.32),y+.624+.434*j,.24+(i+j)%3*.053,
          [0xa54737,0xd97b36,0x8e593a,0xe5bc7a,0xaba354,0xe4cf97][(j+3*i)%6]);
      }
    }
  }
  k.face(paint,inner(1.43,-.016),inner(.58,-.016),y,.77,0x31211a);
  k.sign(inner(1.37,-.032),inner(.64,-.032),y+.294,.138,28);
  k.face(paint,inner(.49,-.085),inner(.07,-.085),y+2.38,.237,0x0f6e5c);
  k.sign(inner(.444,-.094),inner(.121,-.094),y+2.44,.137,29);
}

function fourth(ctx,e){
  const {k,wall,paint,lamp}=ctx,{at,face:p,start:[x,z],level:y,run,width:w}=e;
  const right=3.48,left=-4.23;
  const stone=0xbdb7aa,trim=0x79746c;
  k.floor(p.rect(x,-12.9,right,6),y,0x979798);
  const perimeter=p.path([[x,z-w],[x,-12.98],[right,-12.98],[right,6]]);
  const boundaries=[[p(x,0),p(x,z+w)],[p(x,0),p(-2.77,.15)],
    ...perimeter.slice(1).map((b,i)=>[perimeter[i],b])];
  for(const [a,b] of boundaries){
    const f=frame(a,b),L=f.lengthM;
    k.face(paint,a,b,y,5.68,stone);
    wall(a,b,y-.22,5.86);
    for(let i=1;i<9;i++)k.beam(a,b,y+i*.658,.024,.012,trim);
    for(let s=1.34;s<L;s+=1.34)k.beam(f(s,-.009),f(s,.009),y,.012,5.68,trim);
  }
  const mouth=(s,d)=>p(s+.3,-.14-.098*s+d);
  k.floor(p.rect(x,-12.96,right,-.65),y+3.33,0x8e9192,paint);
  k.floor(p.rect(x,-.67,right,1.21),y+3.59,0x818283,paint);
  k.block(p.rect(x,-13.16,right,-.64),y+3.34,3.52,stone);
  k.face(paint,mouth(-3.09,0),mouth(3.21,0),y+2.59,1.51,stone);
  k.beam(mouth(-3.08,0),mouth(3.2,0),y+2.39,.573,.25,0x5a4033);
  portalSign(ctx,4,mouth,y+2.733);
  for(const v of [-1,1])k.face(paint,at(0,w*v),at(run,w*v),y,3.21,0xc7c7bd);
  k.floor(at.rect(0,-w,run,w),y+3.12,slab,paint);
  k.face(paint,at(run,-w),at(run,w),y,3.13,slab);
  for(const side of [-1,1]){
    for(const a of [1.81,2.06])
      k.tube(p(side*a,-11.4),p(side*a,-.56),y+3.26,y+3.26,.034,0xf9fced,lamp);
    k.tube(at(.12,side*1.63),at(run,side*1.63),y+3.09,y+3.09,.032,0xf9fced,lamp);
    const s=side*2.38;
    k.block(p.rect(s-.23,-10.3,s+.23,-9.67),y,3.34,0xc8c8c3,paint);
    wall(p(s-.23,-9.67),p(s+.23,-9.67),y,3.34);
    k.tube(p(s,.68),p(s,.68),y+3.29,y+3.33,.074,0xfff5d7,lamp);
  }
  k.beam(p(-2.36,-12.85),p(2.36,-12.85),y+.934,.176,1.71,0x28313b);
  k.sign(p(-2.29,-12.741),p(2.29,-12.741),y+1.01,1.53,27);
  k.beam(p(x,-12.92),p(right,-12.92),y,.146,.144,steel);
  // Stone spandrel above the recessed sign and the exposed steel purlins.
  k.block(p.rect(left,-.86,right,1.22),y+3.61,2.18,0xc5bdb0);
  for(let s=left+.76;s<right;s+=1.21)k.beam(p(s,1.21),p(s,1.236),y+3.61,.013,2.18,trim);
  for(let i=1;i<4;i++)k.beam(p(left,1.223),p(right,1.223),y+3.61+.54*i,.016,.012,trim);
  k.floor(p.rect(left,1.16,right,6.08),y+5.71,0x8bb7cd,ctx.guard);
  for(const s of [1.23,2.76,4.31,6.08])k.beam(p(left,s),p(right,s),y+5.65,.115,.105,steel);
  for(let s=left;s<right;s+=1.27)k.beam(p(s,1.16),p(s,6.13),y+5.56,.09,.183,steel);
  for(const v of [.15,3.12]){
    k.beam(p(right-.074,v),p(right-.074,v+2.82),y,.12,.632,steel);
    for(let i=0;i<6;i++)k.beam(p(right-.139,v),p(right-.139,v+2.82),y+.09*i+.019,.044,.051,silver);
    k.beam(p(right-.163,v),p(right-.163,v+2.82),y+.56,.032,.058,0xf0b031);
    k.beam(p(right-.03,v),p(right-.202,v),y,.063,.69,silver);
  }
  shopWindow(ctx,p,y);
  k.beam(p(left,1.02),p(right,1.02),y+.008,.138,.014,0xbdbab4);
  k.beam(p(left,.947),p(right,.947),y+.009,.059,.016,0x545b5c);
}

export function stationPortals(ctx){
  for(const e of stationStairs){
    const {k}=ctx;
    const p=e.face;
    if(e.id===1){
      k.floor(p.rect(6.94,-4.4,13.4,7),.156,0xc9c5b9);
      k.floor(p.rect(-12,3.2,13.4,8.1),.149,0xbbb8b1);
    }else if(e.id===4){
      k.floor(p.rect(-6.8,5.7,6.5,8.91),.165,0xbbb8b2);
    }else{
      const first=e.id===2;
      k.floor(p.rect(first?-21.1:-9.15,first?-4.43:-8.8,first?9.2:21.2,.43),.158,0xcdccc7);
    }
    stationFlight(ctx,e);
    if(e.id===1)slopedEntry(ctx,e);
    else if(e.id===4)fourth(ctx,e);
    else mallGate(ctx,e);
  }
}
