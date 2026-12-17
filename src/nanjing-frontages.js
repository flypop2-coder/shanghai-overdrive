import * as T from 'three';
import {nanjingFrontages} from './nanjing-building-survey.js';

const byId = new Map(nanjingFrontages.map(front => [front.id,front]));
const vec = (x,y,z) => new T.Vector3(x,y,z);
const up = vec(0,1,0);

// Each local +Z points from an actual mapped wall into the street; local +X
// reads left to right when facing the storefront from the pavement.
function frame(row, line, keepDirection=false) {
  let [x,z,xx,zz] = line;
  const forward = row.side === 'north';
  if (!keepDirection && (xx>x) !== forward) [x,z,xx,zz]=[xx,zz,x,z];
  const length = Math.hypot(xx-x,zz-z), dx = (xx-x)/length, dz = (zz-z)/length;
  return {length,dx,dz,yaw:-Math.atan2(dz,dx),
    point:(u,y,d) => vec(x+dx*u-dz*d,y,z+dz*u+dx*d),
    u:(px,pz) => (px-x)*dx+(pz-z)*dz};
}

// Generated elevations share the original sign atlas. Static show windows
// depict illuminated shelf backs, display islands and overhead downlights.
function retailPanel(ctx,label,y,h) {
  ctx.save();
  ctx.translate(0,y);
  ctx.beginPath();ctx.rect(0,0,512,h);ctx.clip();
  const grad=ctx.createLinearGradient(0,0,0,h);
  if(label==='showroom'){
    grad.addColorStop(0,'#9ea9b3');grad.addColorStop(.23,'#d8d6ca');
    grad.addColorStop(.76,'#d5d2c3');grad.addColorStop(1,'#867f72');
    ctx.fillStyle=grad;ctx.fillRect(0,0,512,h);
    ctx.lineWidth=1;
    for(let i=0;i<16;i++){
      const x=(i+.5)*32;
      ctx.strokeStyle='#858580';ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x*.75+64,h*.23);ctx.stroke();
      ctx.fillStyle='#fffce8';
      for(let k=1;k<=4;k++)ctx.fillRect(x+(256-x)*k*.05,h*k*.042,3,2);
    }
    for(let i=0;i<8;i++){
      const x=5+i*64;
      ctx.fillStyle='#9c9486';ctx.fillRect(x,h*.51,52,h*.25);
      ctx.fillStyle='#f5e9d3';ctx.fillRect(x+2,h*.52,48,h*.23);
      for(let k=1;k<=3;k++) {
        const y=h*(.52+.052*k);
        ctx.fillStyle='#b69370';ctx.fillRect(x+2,y,48,2);
        ctx.fillStyle='#645a56';for(let j=0;j<6;j++)ctx.fillRect(x+5+j*7,y-6,3.6,6);
      }
      ctx.fillStyle='#d3a96f';ctx.fillRect(x+4,h*.745,44,6);
      ctx.fillRect(x+6,h*.745,3,19);ctx.fillRect(x+42,h*.745,3,19);
      ctx.fillStyle='#313132';ctx.fillRect(x+14,h*.745-8,12,8);
    }
    ctx.fillStyle='rgba(137,164,184,.12)';ctx.fillRect(0,0,512,h);
  }else{
    grad.addColorStop(0,label==='display'?'#526fb3':'#112845');
    grad.addColorStop(.55,label==='display'?'#183f63':'#115b79');
    grad.addColorStop(1,'#281f40');ctx.fillStyle=grad;ctx.fillRect(0,0,512,h);
    for(let i=0;i<7;i++) {
      ctx.strokeStyle=['#ffbb77','#d8d6eb','#82d5da','#6e87dd'][i%4];
      ctx.lineWidth=5+i;
      ctx.beginPath();ctx.arc(245,h*.44,h*(.136+i*.029),i*.72,i*.72+4.7);ctx.stroke();
    }
    ctx.fillStyle='#f4f5fc';
    ctx.font='bold 60px sans-serif';ctx.fillText(label==='display'?'上海':'ZX',245,h*.48);
    ctx.font='bold 17px sans-serif';ctx.fillText('S H A N G H A I',245,h*.855);
  }
  ctx.restore();
}

function lettering() {
  const labels = [
    ['沈大成','#552720','#f2d3a0'],['真老大房','#742420','#f8d69b'],
    ['蔡同德堂','#322b25','#efd49e'],['百联ZX','#201c22','#faf9f7'],
    ['三阳南货店','#46362d','#edd2a7'],['第一医药','#ebeee7','#454e4a'],
    ['司公羅惠','#19243a','#e9c988'],['大白兔','#17283c','#f4e9bb'],
    ['Apple','#d8d9d5','#252c32'],['TAMASHII NATIONS STORE','#24232a','#ebefed'],
    ['悦荟','#217784','#f5f9ed'],['泰康食品','#f1ebdc','#ab201e'],
    ['media','#35293f','#d68771'],
  ];
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=2048;
  const ctx=canvas.getContext('2d');
  const height=88;
  ctx.textBaseline='middle'; ctx.textAlign='center';
  for (const [i,[label,bg,fg]] of labels.entries()) {
    ctx.fillStyle=bg;
    ctx.fillRect(0,i*height,canvas.width,height);
    if(label==='media') {
      // Original abstract light artwork; the billboards change their real
      // programming frequently, so no temporary campaign is baked into the map.
      const gradient=ctx.createLinearGradient(0,i*height,512,(i+1)*height);
      for(const [stop,tone] of [[0,'#26455e'],[.24,'#306f76'],[.52,'#b1c6a6'],[.72,'#956579'],[1,'#49304d']])
        gradient.addColorStop(stop,tone);
      ctx.fillStyle=gradient;ctx.fillRect(0,i*height,512,height);
      ctx.strokeStyle='rgba(235,219,189,.56)';ctx.lineWidth=1.3;
      for(let n=0;n<7;n++) {
        ctx.beginPath();ctx.moveTo(0,i*height+18+n*5);
        ctx.bezierCurveTo(140,i*height+3+n*4,270,i*height+91-n*4,512,i*height+24+n*6);ctx.stroke();
      }
      continue;
    }
    if(label==='悦荟' || label==='泰康食品') {
      // The narrow vertical boards use the same atlas stride as the fascias.
      ctx.save();ctx.fillStyle=fg;
      ctx.translate(256,(i+.5)*height);
      ctx.scale(6.1,label==='悦荟' ? .33 : .26);
      ctx.font='bold 59px "PingFang SC",sans-serif';
      for (let j=0;j<label.length;j++)ctx.fillText(label[j],0,(j-(label.length-1)*.5)*68);
      ctx.restore();continue;
    }
    ctx.fillStyle=fg;
    ctx.font= (i<3 ? 'bold 64px "Songti SC","STSong",serif' : 'bold 57px "PingFang SC",sans-serif');
    ctx.fillText(label,canvas.width/2,(i+.51)*height,480);
  }
  const panels={showroom:[1152,240],display:[1392,256],zxDisplay:[1648,400]};
  for (const [name,[y,h]] of Object.entries(panels))retailPanel(ctx,name,y,h);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return {texture,uv(label) {
    const i=labels.findIndex(item=>item[0]===label);
    const [y,h]=panels[label]??[i*height,height];
    return [.008,1-(y+h-2)/canvas.height,.992,1-(y+2)/canvas.height];
  }};
}

function districtDetail() {
  const group=new T.Group();
  const shapes={
    box:new T.BoxGeometry(1,1,1),
    tube:new T.CylinderGeometry(1,1,1,12),
    taper:new T.CylinderGeometry(.22,1,1,12),
    octagon:new T.CylinderGeometry(1,1,1,8),
  };
  const atlas=lettering();
  const surfaces={
    wall:new T.MeshStandardMaterial({color:0xffffff,roughness:.85}),
    metal:new T.MeshStandardMaterial({color:0xffffff,roughness:.49,metalness:.26}),
    glass:new T.MeshStandardMaterial({color:0xffffff,roughness:.19,metalness:.34}),
    lamp:new T.MeshStandardMaterial({color:0xf2d7a5,emissive:0xffc68d,roughness:.55}),
    letter:new T.MeshStandardMaterial({map:atlas.texture,emissiveMap:atlas.texture,emissive:0xffffff,roughness:.65}),
  };
  const instances=new Map(), textGroups=new Map(), resources=[], m=new T.Matrix4(), rot=new T.Quaternion();
  function stamp(shape,kind,pos,rotation,scale,color) {
    const key=[Math.floor(pos.x/150),Math.floor(pos.z/150),shape,kind].join('/');
    if (!instances.has(key)) instances.set(key,{shape,kind,items:[]});
    instances.get(key).items.push([m.compose(pos,rotation,scale).clone(),color]);
  }
  function block(f,u,y,d,w,h,depth,color,kind='wall') {
    stamp('box',kind,f.point(u,y,d),rot.setFromAxisAngle(up,f.yaw),vec(w,h,depth),color);
  }
  function rod(a,b,r,color,kind='metal',shape='tube') {
    const axis=b.clone().sub(a), length=axis.length();
    if(length<.01) return;
    stamp(shape,kind,a.clone().lerp(b,.5),rot.setFromUnitVectors(up,axis.normalize()),vec(r,length,r),color);
  }
  function sign(f,u,y,d,w,h,label,from=0,to=1) {
    const p=f.point(u,y,d), key=Math.floor(p.x/150)+'/'+Math.floor(p.z/150);
    if(!textGroups.has(key))textGroups.set(key,{v:[],uv:[],ids:[]});
    const g=textGroups.get(key), i=g.v.length/3;
    for (const [offset,level] of [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]])
      g.v.push(...f.point(u+offset,y+level,d).toArray());
    const [left,v0,right,v1] = atlas.uv(label);
    const u0=T.MathUtils.lerp(left,right,from), u1=T.MathUtils.lerp(left,right,to);
    g.uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
    g.ids.push(i,i+1,i+2,i,i+2,i+3);
  }
  function finish() {
    for (const {shape,kind,items} of instances.values()) {
      const mesh=new T.InstancedMesh(shapes[shape],surfaces[kind],items.length);
      for (const [i,[matrix,color]] of items.entries()) {
        mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,new T.Color(color));
      }
      mesh.computeBoundingSphere();
      mesh.castShadow=kind!=='lamp'; mesh.receiveShadow=true;
      resources.push(mesh);
      group.add(mesh);
    }
    for (const {v,uv,ids} of textGroups.values()) {
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids); g.computeVertexNormals();
      const mesh=new T.Mesh(g,surfaces.letter);
      resources.push(g);group.add(mesh);
    }
    return {group,setNight(night) {
      surfaces.lamp.emissiveIntensity=night ? .95 : .04;
      surfaces.letter.emissiveIntensity=night ? .62 : .025;
    },dispose() {
      group.removeFromParent();
      for (const resource of resources) resource.dispose();
      for (const g of Object.values(shapes)) g.dispose();
      for (const mat of Object.values(surfaces)) mat.dispose();
      atlas.texture.dispose();
    }};
  }
  return {block,rod,sign,finish};
}

function longWalls(id,minLength) {
  const front=byId.get(id);
  return front.walls.map(line=>frame(front,line)).filter(f=>f.length>minLength);
}

function shimao(d) {
  const silver=0xbfc2bf, red=0x9b211e;
  for(const f of longWalls(51317372,50)) {
    const bays=Math.round(f.length/7.8);
    for (let b=0;b<=bays;b++)
      d.block(f,.30+(f.length-.6)*b/bays,13,.15,.48,26,.34,silver,'metal');
    for (const elevation of [9.6,18.7])
      d.block(f,f.length*.5,elevation,.20,f.length,.48,.56,silver,'metal');
    if (f.point(0,0,0).x > -2320) continue;
    // Two adjacent flights climb from the western forecourt to the open L3
    // balcony. Keep all landings within the setback of this pedestrian frontage.
    const mid=f.length*.57, halfRun=12.8;
    for(const depth of [2.65,4.25]) {
      const low=f.point(mid-halfRun,.55,depth), high=f.point(mid+halfRun,9.65,depth);
      for(const shift of [-.63,.63]) {
        const a=f.point(mid-halfRun,.68,depth+shift), b=f.point(mid+halfRun,9.78,depth+shift);
        d.rod(a,b,.20,red);
        d.rod(a.clone().addScaledVector(up,.93),b.clone().addScaledVector(up,.93),.09,0x393638);
      }
      const steps=51;
      for (let k=0;k<steps;k++) {
        const frac=(k+.5)/steps, y=T.MathUtils.lerp(low.y,high.y,frac);
        d.block(f,mid-halfRun+2*halfRun*frac,y,depth,2*halfRun/steps+.018,.21,1.18,0x555451,'metal');
      }
    }
    for(const y of [9.6,18.7]) {
      d.block(f,mid+halfRun,y,.98,11,.64,2.25,red,'metal');
      d.block(f,mid+halfRun,y+1.05,2.1,11,.10,.11,0xb7b6ae,'metal');
    }
  }
  // Both masts stand over the narrow, separately mapped upper tower plate.
  for(const [x,z,footX,footZ] of [[-2358.9,-1167.4,-2367.3,-1150.6],[-2342.2,-1131.6,-2355.7,-1135.1]]) {
    const y=246.56;
    d.rod(vec(x,y-.85,z),vec(x,306,z),1.03,0xccc9c1);
    d.rod(vec(x,306,z),vec(x,333.3,z),.80,0xcdcbc6,'metal','taper');
    d.rod(vec(footX,y-3.7,footZ),vec(x,272.4,z),.70,0xd4d1c8);
    d.rod(vec(x+3.2,y-1.4,z-4.1),vec(x,260,z),.32,0xd5d1cb);
    for(const y of [265,288,307]) d.rod(vec(x,y,z),vec(x,y+.65,z),.93,0xf6d8ac,'lamp');
  }
}

function yuehui(d) {
  const pale=0xd3c4ae, recess=0x8e8072;
  for (const f of longWalls(494086374,7)) {
    const count=Math.max(2,Math.round(f.length/4.9)), pitch=f.length/count;
    for(let i=0;i<=count;i++) {
      const u=T.MathUtils.clamp(i*pitch,.28,f.length-.28);
      d.block(f,u,18.9,.16,.51,24.9,.42,pale);
      d.block(f,u,26,.39,.18,10.7,.12,0xdfd0bd);
      if(i===count)continue;
      const centre=(i+.5)*pitch;
      for(const y of [11.4,15.3,19.2,23.1,27]) {
        // Raised chevrons sit on actual opaque spandrels between storeys.
        const middle=f.point(centre,y-.18,.19);
        d.rod(f.point(centre-.64,y+.21,.19),middle,.069,recess,'wall');
        d.rod(middle,f.point(centre+.64,y+.21,.19),.069,recess,'wall');
      }
      if(i%3===0) d.block(f,u,6.18,.39,.36,.12,.27,0xf5ddb4,'lamp');
    }
    if(f.length>50) {
      doors(d,f,.30,f.length-.30,34,.33,4.76,0x6c5644,0x4e5b60);
      for(const u of [pitch*1.5,f.length-pitch*1.5]) {
        d.block(f,u,21.1,.52,2.36,8.62,.48,0x1e5759,'metal');
        d.sign(f,u,21.1,.77,2.31,8.51,'悦荟');
      }
      d.block(f,f.length/2,4.88,.74,f.length,.084,.23,0xf8d5b4,'lamp');
    }
    d.block(f,f.length/2,5.15,.36,f.length,.43,1.00,pale);
    d.block(f,f.length/2,30.35,.16,f.length,.42,.47,pale);
  }
  // The Shandong Middle Road corner is the eastern end of the long facade.
  const x=-1577.2,z=-1440.9;
  for(const [low,high,r] of [[29,33.8,6.1],[33.8,36,4.7],[36,38.3,3.2],[38.3,40.2,1.8]]) {
    d.rod(vec(x,low,z),vec(x,high,z),r,0xd2c5b5,'wall','octagon');
    d.rod(vec(x,high-.29,z),vec(x,high,z),r+.11,0xe1c4a9,'wall','octagon');
  }
  d.rod(vec(x,40.1,z),vec(x,42.6,z),.075,0xa1a199);
}


// Read each facade from the existing surveyed building ring. Signs and lighting
// reflect the references below; moulding depths and bay heights are estimated.
function doors(d,f,start,end,bays,y0,y1,trim,glass) {
  const pitch=(end-start)/bays;
  for(let i=0;i<bays;i++) {
    const x=start+(i+.5)*pitch;
    d.block(f,x,(y0+y1)/2,.11,pitch-.06,y1-y0,.095,glass,'glass');
    d.block(f,x-pitch/2+.02,(y0+y1)/2,.18,.066,y1-y0,.12,trim,'metal');
    d.block(f,x,y1-.77,.175,pitch-.06,.067,.09,trim,'metal');
    if(i===Math.floor(bays/2) || i===Math.floor(bays/2)-1) {
      const sign=i===Math.floor(bays/2) ? -1 : 1;
      d.block(f,x+sign*(pitch/2-.19),y0+1.23,.23,.055,.85,.067,0xc3aa7e,'metal');
    }
  }
  d.block(f,end-.04,(y0+y1)/2,.18,.083,y1-y0,.13,trim,'metal');
  d.block(f,(start+end)/2,y0+.10,.18,end-start,.21,.15,trim,'metal');
}

// No. 100, Whiteaway Laidlaw. The modern five-storey street face has four
// upper window rows, a right-to-left name frieze, gilded ribs and a shell fan.
// https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20260608/63f56cbd7e4f4db98596c464942434d7.html
// https://www.thepaper.cn/newsDetail_forward_25140650
function huiluo(d) {
  const r=byId.get(380339984),cream=0xd3c3a9,stone=0xc2b094,bronze=0x665743;
  // Join the two survey breaks at the actual footprint vertices, where
  // the half-metre visibility samples stop just short of the chamfer.
  const ring=[[-1230.3,-1653.9],[-1216.4,-1620.4],[-1209.7,-1618.4],[-1186.8,-1627.1]];
  for(let side=0;side<3;side++) {
    const f=frame(r,[...ring[side],...ring[side+1]],true),w=f.length;
    const n=[6,1,4][side], pitch=w/n;
    d.block(f,w/2,19,.101,w,26,.16,stone);
    d.block(f,w/2,5.64,.29,w,1.83,.55,0x17293e,'metal');
    for(const y of [4.70,6.57,31.74]) d.block(f,w/2,y,.33,w,.14,.56,cream);
    d.block(f,w/2,4.59,.49,w,.057,.085,0xffffff,'lamp');
    for(let j=0;j<=n;j++) {
      const u=T.MathUtils.clamp(j*pitch,.48,w-.48);
      d.block(f,u,19.38,.30,.65,25.52,.4,cream);
      d.block(f,u,31.49,.42,.73,1.76,.41,bronze,'metal');
      d.block(f,u,31.68,.67,.084,1.10,.10,0xffc172,'lamp');
      d.block(f,u,6.76,.50,.32,.3,.38,bronze,'metal');
      d.block(f,u,6.94,.53,.29,.073,.27,0xffc172,'lamp');
      if(j===n)break;
      const cx=(j+.5)*pitch, opening=pitch*.58;
      for(const y of [8.9,14.63,20.36,26.09]) {
        d.block(f,cx,y,.215,opening,2.98,.062,0x2d383a,'glass');
        d.block(f,cx,y,.292,.17,3.08,.15,cream);
        d.block(f,cx,y+.64,.272,opening,.084,.07,bronze,'metal');
        d.block(f,cx,y-1.49,.308,opening+.19,.123,.23,cream);
      }
      d.block(f,cx,2.33,.12,pitch,4.64,.16,0x223952,'metal');
      if(side===1 || j%3===1) d.sign(f,cx,2.47,.218,pitch-.93,3.96,'display');
      else{
        d.block(f,cx,2.46,.231,pitch-.88,3.83,.052,0x597481,'glass');
        for(const off of [-.31,0,.31])
          d.block(f,cx+off*pitch,2.46,.27,.071,3.88,.056,0x374656,'metal');
        d.block(f,cx,3.36,.275,pitch-.88,.065,.071,0x374656,'metal');
        d.block(f,cx,4.35,.294,pitch-.90,.044,.054,0xf4e8cf,'lamp');
      }
      if(side===1 || (side===0 && j===n-1)) {
        d.sign(f,cx,5.65,.589,pitch-.65,1.51,'司公羅惠');
      } else if(j%2===0) d.sign(f,cx,5.65,.589,pitch-.64,1.45,'大白兔');
    }
    if(side===1){
      const origin=f.point(w/2,29.1,.3);
      for(let i=-5;i<=5;i++) {
        const a=i*.206;
        d.rod(origin,f.point(w/2+Math.sin(a)*2.31,29.1+Math.cos(a)*2.17,.305),.056,0xc59b63);
      }
      d.block(f,w/2,28.95,.33,.59,.35,.25,0xbc9154,'metal');
    }
  }
}

// No. 300. Double-height, nearly frameless storefront with a white soffit,
// display islands and a narrow drum of steps. The interior is a window view.
// https://www.apple.com.cn/retail/nanjingeast/
function showroom(d,f,u,w) {
  const stone=0xdcd9ce,metal=0x909696,glass=0x46606d;
  const edge=u-w/2,top=9.68, n=10;
  d.block(f,u,5.1,.064,w,9.3,.105,stone);
  d.sign(f,u,5.06,.128,w-.1,9.21,'showroom');
  for(let i=0;i<=n;i++) {
    const x=edge+i*w/n;
    d.block(f,x,5.06,.224,.043,9.22,.18,glass,'glass');
    if(i%2===0) d.block(f,x,12.94,.19,.14,6.1,.27,metal,'metal');
  }
  for(const x of [edge,edge+w,u-w*.19,u+w*.20])
    d.block(f,x,5,.21,.36,9.39,.32,stone);
  for(const x of [u-1.43,u,u+1.43])d.block(f,x,2.44,.4,.06,3.89,.08,metal,'metal');
  d.block(f,u,4.41,.44,2.98,.102,.96,metal,'metal');
  d.block(f,u,top,.34,w+.4,.31,.87,stone);
  d.block(f,u,9.47,.59,w,.067,.136,0xffedcc,'lamp');
  for(let i=0;i<3;i++)
    d.block(f,u,.11+.155*i,.79-.265*i,w+.40-i*.08,.16,.272,0x939896);
  d.block(f,u,12.87,.072,w,6.07,.09,0x445764,'glass');
  d.sign(f,u,6.35,.44,5.56,1.30,'Apple');
}

// No. 340. The aluminium reveals and a staggered glazed shop line flank
// the southern LED screen. The campaign is an original abstract composition.
// https://www.thepaper.cn/newsDetail_forward_21573709
// https://fxbaogao.com/detail/5524564
function zxcourt(d) {
  const f=longWalls(1576980405,15)[0], w=f.length, metal=0xc1c2c2;
  const center=w*.52, screen=15.25, height=11.7, half=screen/2;
  doors(d,f,.20,w-.20,16,.35,4.2,metal,0x2f4148);
  d.block(f,w/2,11.13,.102,w,13.83,.175,0x697579,'glass');
  for(let j=0;j<=18;j++){
    const u=.12+(w-.24)*j/18;
    if(Math.abs(u-center)<half+.3)continue;
    d.block(f,u,11,.264,.144,13.9,.22,metal,'metal');
  }
  d.block(f,center,10.22,.27,screen+.34,height+.34,.19,0x232628,'metal');
  d.sign(f,center,10.22,.375,screen,height,'zxDisplay');
  d.block(f,center,17.29,.28,screen+.35,2.08,.23,0x201c22,'metal');
  d.sign(f,center,17.29,.409,10.7,1.88,'百联ZX');
  for (const y of [4.22,18.43])d.block(f,w/2,y,.32,w,.149,.52,metal,'metal');
  const t=longWalls(160821061,12)[0],mid=t.length*.62,span=t.length*.69;
  doors(d,t,mid-span*.5,mid+span*.5,10,.34,4.29,0x545654,0x323637);
  d.block(t,mid,6.12,.16,span,3.62,.24,0x24232a,'metal');
  d.sign(t,mid,6.12,.29,span*.85,3.24,'TAMASHII NATIONS STORE');
  for(const sign of [-1,1]){
    const a=t.point(mid+sign*span*.5,1.16,.36),b=t.point(mid+sign*(span*.5-1.66),8.02,.36);
    d.rod(a,b,.23,0x323339);
    a.z+=.16; b.z+=.16;
    d.rod(a,b,.053,0xdedfeb,'lamp');
  }
}

function shop(d,r,place) {
  const f=frame(r,r.walls[place.wall]), facade=f.length;
  if (facade<3.2) return;
  const w=Math.min(place.profile==='showroom'?33.8:11,facade-.42);
  const u=T.MathUtils.clamp(f.u(...place.anchor),w/2+.16,facade-w/2-.16);
  if (place.profile==='showroom') {
    showroom(d,f,u,w);
    return;
  }
  const medicine=place.profile==='pharmacy', posts=medicine?0x50382c:0x776958;
  const bays=medicine?4:3;
  for(let i=0;i<=bays;i++) {
    const x=u-w/2+i*w/bays;
    d.block(f,x,1.82,.20,.22,3.64,.29,posts);
    if(medicine)d.block(f,x,4.65,.27,.40,.30,.49,0x785b41);
  }
  for(let i=0;i<bays;i++) {
    const x=u-w/2+(i+.5)*w/bays;
    d.block(f,x,1.68,.10,w/bays-.24,2.98,.11,0x5f6765,'glass');
    d.block(f,x,2.71,.22,w/bays-.15,.085,.12,posts);
  }
  d.block(f,u,3.77,.20,w,.96,.27,posts);
  d.sign(f,u,3.79,.352,Math.min(w-.15,7.3),.84,place.name);
  if(medicine) {
    for(let i=0;i<3;i++)
      d.block(f,u,4.34+i*.14,.21+i*.08,w+.14+i*.17,.14,.39+i*.16,0x4e453d);
  }
}

export function addNanjingFrontages(scene, night=false) {
  const details=districtDetail();
  shimao(details);
  yuehui(details);
  centuryNorth(details);
  for(const r of nanjingFrontages) {
    if(r.specialModel)continue;
    for(const place of r.mappedPlaces??[])if(place.anchor) shop(details,r,place);
  }
  // No. 766, red lettering on the vertical white fascia east of First
  // Department Store, visible in the 2023 Nanjing Road archive.
  const food=longWalls(1196827504,14)[0];
  doors(details,food,.15,food.length-.15,9,.35,3.77,0x8e7b5b,0x43372d);
  details.block(food,food.length*.5,3.95,.29,food.length,.26,.76,0x8b2720,'metal');
  details.block(food,1.25,8.02,.38,1.98,7.73,.48,0x7c3430,'metal');
  details.sign(food,1.25,8.02,.635,1.76,7.56,'泰康食品');
  for (const y of [4.14,11.82])details.block(food,1.25,y,.65,1.89,.064,.055,0xffefd5,'lamp');
  huiluo(details);
  zxcourt(details);
  const result=details.finish();
  result.group.name='南京路 · 实测沿街面与世茂、悦荟';
  scene.add(result.group);
  result.setNight(night);
  return result;
}

function centuryNorth(d) {
  const spring=byId.get(1196661446), stone=0xc7b9a4, bronze=0x75644f;
  const chamfer=frame(spring,spring.walls[1]), main=frame(spring,spring.walls[3]);
  // The new slanted glazed frontage returns toward Zhejiang Road. Slim stone
  // uprights and vase-shaped balusters retain the old window spacing.
  for (const f of [chamfer,main]) {
    const bays=Math.max(3,Math.round(f.length/3.4));
    for(let i=0;i<=bays;i++) {
      const u=T.MathUtils.clamp(f.length*i/bays,.2,f.length-.2);
      d.block(f,u,12.45,.15,.36,15.7,.36,stone);
    }
    for(const y of [5.04,13.36,19.7]) d.block(f,f.length/2,y,.21,f.length,.35,.43,stone);
    for(let u=.6;u<f.length-.45;u+=.8) {
      const low=f.point(u,13.44,.33);
      d.rod(low,f.point(u,13.79,.33),.12,stone,'wall','taper');
      d.rod(f.point(u,13.79,.33),f.point(u,14.05,.33),.065,stone,'wall');
    }
    d.block(f,f.length/2,14.12,.35,f.length,.13,.18,stone);
  }
  d.sign(chamfer,chamfer.length/2,16.9,.40,chamfer.length-.61,4.45,'media');
  // The 630 shop occupies the street between 634–636 and the 626 entrance.
  const retail=main.length*.40;
  d.block(main,retail,3.75,.2,8.6,1.04,.32,bronze);
  d.sign(main,retail,3.78,.375,8.15,.83,'三阳南货店');
  const portal=main.length-3.25, radius=2.35;
  for(const depth of [.14,.87]) {
    for(let i=0;i<12;i++) {
      const a=i*Math.PI/12,b=(i+1)*Math.PI/12;
      d.rod(main.point(portal+radius*Math.cos(a),3.15+radius*Math.sin(a),depth),
        main.point(portal+radius*Math.cos(b),3.15+radius*Math.sin(b),depth),.083,0x9d9e92);
    }
    for(const side of [-1,1])
      d.block(main,portal+side*radius,1.6,depth,.16,3.2,.15,0x969b94,'metal');
  }
  for(let j=1;j<6;j++) {
    const a=j*Math.PI/6,x=portal+radius*Math.cos(a),y=3.15+radius*Math.sin(a);
    d.rod(main.point(x,y,.14),main.point(x,y,.87),.052,0xb3bbb1);
  }

  const medicine=byId.get(1196661447), f=frame(medicine,medicine.walls[1]);
  // The district documents number 616 immediately east of Chunshenjiang.
  // Use the western street face of this shell; its OSM retail POIs disagree
  // on the limit of the adjoining store, so its tenant names are not reused.
  const medWidth=f.length*.74, medCentre=medWidth*.5+.28;
  d.block(f,medCentre,12.4,.11,medWidth,17.9,.18,0x637b76,'glass');
  const mullions=8;
  for(let j=0;j<=mullions;j++)d.block(f,.30+j*medWidth/mullions,14.5,.245,.09,14,.14,0xbbbdb6,'metal');
  for(const y of [8.15,12.6,16.9,21.25])d.block(f,medCentre,y,.24,medWidth,.14,.15,0xaaa99d,'metal');
  d.sign(f,medCentre,7.5,.34,medWidth,4.30,'media');
  d.sign(f,medCentre,4.47,.37,6.4,.84,'第一医药');

  const hall=byId.get(1196661451), m=frame(hall,hall.walls[0]), wide=m.length-.8;
  // Height of the open street atrium is nearly 10 m. Reflective folds and the
  // balustraded fourth-floor loggia are on the road-facing side of the shell.
  d.block(m,m.length/2,4.98,.11,wide,9.74,.14,0x454c4c,'glass');
  for(let u=.5;u<m.length;u+=4.3)
    d.block(m,u,4.91,.23,.17,9.67,.20,0x9ba4a5,'metal');
  for(let u=.7;u<m.length-.5;u+=.92)
    d.rod(m.point(u,9.12,.20),m.point(u+.53,9.65,.81),.16,0xc3c7c9,'metal');
  d.block(m,m.length/2,15.66,.40,wide,.49,1.09,0xaaa69e,'metal');
  d.block(m,m.length/2,16.31,.84,wide,.81,.09,0x71928d,'glass');
  d.block(m,m.length/2,16.76,.84,wide,.09,.13,0xa9ab9f,'metal');
  const roof=28.1,pavilionWidth=13.4, centre=m.length*.54;
  d.block(m,centre,roof+.11,-5.5,pavilionWidth+2.8,.22,8.7,0x9c8266);
  d.block(m,centre,roof+1.96,-5.4,pavilionWidth,3.63,5.35,0x82968c,'glass');
  d.block(m,centre,roof+3.87,-5.4,pavilionWidth+.15,.21,5.46,0xb8b7ad,'metal');
  for(let j=0;j<=5;j++)d.block(m,centre-pavilionWidth/2+j*pavilionWidth/5,roof+2,-2.68,.086,3.76,.10,0x929c93,'metal');

  const grille=byId.get(1196661452), g=frame(grille,grille.walls[0]);
  // The reported 16 m transparent LED grille is meant to reveal the glass
  // behind it. Separate bars leave that glazing visible even at night.
  const grilleWidth=g.length*.66;
  d.block(g,grilleWidth/2+.3,11.6,.09,grilleWidth,16,.12,0x758585,'glass');
  for(let u=.3;u<=grilleWidth+.31;u+=.52)
    d.block(g,u,11.6,.24,.092,16,.14,0xadb5af,'metal');

  const corner=byId.get(1196661453), loop=corner.shell;
  const start=loop.reduce((best,p,i)=>Math.hypot(p[0]+1943.1,p[1]+1313.8)<
    Math.hypot(loop[best][0]+1943.1,loop[best][1]+1313.8)?i:best,0);
  const next=(i,step)=>(i+step+loop.length)%loop.length;
  const step=loop[next(start,1)][0]>loop[next(start,-1)][0]?1:-1;
  let covered=0,index=start;
  // The contractor gives an 18 x 7.3 m corner display. Follow each true
  // chamfer, with contiguous UVs, so it never cuts across the pavement.
  while(covered<18) {
    const j=next(index,step), segment=frame(corner,[...loop[index],...loop[j]],true);
    const n=Math.min(segment.length,18-covered);
    if(n<=.01)break;
    d.block(segment,n/2,12.56,.15,n,.32,.38,stone);
    d.block(segment,n/2,16.29,.18,n,7.38,.26,0x3f4044,'metal');
    d.sign(segment,n/2,16.29,.33,n,7.3,'media',covered/18,(covered+n)/18);
    for(const y of [4.6,8.6])d.block(segment,n/2,y,.17,n,.22,.36,stone);
    d.block(segment,.12,8.45,.22,.33,7.36,.34,stone);
    covered+=n;index=j;
  }
}
