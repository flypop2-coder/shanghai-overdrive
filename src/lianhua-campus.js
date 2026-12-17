import * as T from 'three';
import {makeCanopies} from './street-canopy.js';
import crowns from './lianhua-crowns.json' with {type:'json'};
import {Batch, flat, linear, meshInto} from './city-geometry.js';
import {insideRing} from './acoustic-reflections.js';

// Facades are reconstructed from the academy's campus gallery. Project-specific
// roof details below are traced at 0.5 m/pixel in the same grid as the survey.
const colours=Object.fromEntries(Object.entries({
  ivory:0xdcd9cb, white:0xf0eee5, stone:0xb9b0a1, grey:0x787976, grout:0xb8b4a7,
  clay:0xc7774a, seam:0x9f5735, red:0xb94533, plaster:0xd1c5ac, dark:0x323d41,
  glass:0x475c5d, smoke:0x353f3e, frame:0x828a84, sill:0xc4c5bb, roof:0x575b56,
  felt:0x70716a, paving:0xbab2a5, paver:0x948378, pitch:0x52764e, field:0x687858,
  lawn:0x536a42, hedge:0x526431, burgundy:0x67473e, pine:0x40563e, leaves:0x63784b,
  track:0x5b6782, soil:0x756247, furrow:0x9a8268, stripe:0xe3ddca, bronze:0x9a7f49, board:0xaaa494,
  linen:0x90978d, granite:0xaa8074, checker:0xd7c5a2, mosaic:0x956e65, mosaicStone:0xd1c6af,
  wood:0x916345, iron:0x414343, parasol:0x8f343b, tile:0x555953
}).map(([name,col])=>[name,linear(col)]));

const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
const signed=points=>points.reduce((a,p,i)=>a+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0);
const circle=(p,r,n=32)=>Array.from({length:n},(_,i)=>[p[0]+r*Math.cos(Math.PI*2*i/n),p[1]+r*Math.sin(Math.PI*2*i/n)]);
const v=(p,y)=>[p[0],y,p[1]];

function shell(b,poly,h,col,base=0,roof='roof') {
  for(let i=0;i<poly.length;i++) {
    const a=poly[i],q=poly[(i+1)%poly.length];
    b.solid.quad(v(a,base),v(q,base),v(q,h),v(a,h),colours[col]);
  }
  flat(b.roof,poly,h,colours[roof]);
}
function stripe(batch,a,q,y,w,c) {
  const len=dist(a,q); if(len<.001)return;
  const dx=(q[1]-a[1])*w/(2*len),dz=(a[0]-q[0])*w/(2*len);
  batch.quad([a[0]+dx,y,a[1]+dz],[q[0]+dx,y,q[1]+dz],[q[0]-dx,y,q[1]-dz],[a[0]-dx,y,a[1]-dz],colours[c]);
}
function frame(a,q,normal=1) {
  const len=dist(a,q),ux=(q[0]-a[0])/len,uz=(q[1]-a[1])/len,nx=uz*normal,nz=-ux*normal;
  const pt=(u,d)=>[a[0]+ux*u+nx*d,a[1]+uz*u+nz*d];
  const rect=(x0,x1,d0,d1)=>[pt(x0,d0),pt(x1,d0),pt(x1,d1),pt(x0,d1)];
  const face=(batch,x0,x1,y0,y1,d,c)=>batch.quad(v(pt(x0,d),y0),v(pt(x1,d),y0),v(pt(x1,d),y1),v(pt(x0,d),y1),colours[c]);
  return {len,pt,rect,face};
}
// A room shares one light across its glazing. Adjacent rooms can share an
// evening use; a mullion or change of viewing distance never switches a lamp.
const eveningBays={
  teaching:['..tt.....','......tt.','.........','.tt......'],
  residence:['.q....qq.','...q.....','.....qq..','q.......q'],
  office:['...q.....','.........','......q..','.........'],
  library:['...ttt...','.........','..tt.....','.........']
};
function roomLight(kind,floor,bay,offset=0) {
  const layout=eveningBays[kind];
  if(!layout)return 'glass';
  const row=layout[(floor+offset)%layout.length];
  const lamp=row[(bay+offset)%row.length];
  return lamp==='t'?'lit':lamp==='q'?'shaded':'glass';
}
function panes(b,f,x0,x1,y0,y1,off,light='glass',wide=false,drapes=false) {
  if(x1-x0<.25)return;
  f.face(b[light],x0,x1,y0,y1,off,'glass');
  const n=Math.max(1,Math.round((x1-x0)/(wide?1.4:1.05))),step=(x1-x0)/n;
  if(drapes){
    const hem=(x1-x0)*.15;
    for(const [edge,dir] of [[x0,1],[x1,-1]]){
      const top=edge+dir*hem*1.55,foot=edge+dir*hem;
      b.trim.quad(v(f.pt(edge,off+.012),y0),v(f.pt(foot,off+.012),y0),
        v(f.pt(top,off+.012),y1),v(f.pt(edge,off+.012),y1),colours.linen);
    }
  }
  for(let i=1;i<n;i++) {
    const a=x0+step*i;
    f.face(b.trim,a-.035,a+.035,y0,y1,off+.035,'dark');
  }
  f.face(b.trim,x0,x1,y1-(y1-y0)*.28-.025,y1-(y1-y0)*.28+.025,off+.035,'dark');
}

function upright(b,p,r,h,c,y=0,n=12) {shell(b,circle(p,r,n),h,c,y,c);}
function polygonBuilding(b,ring,h,levels,kind,holes=[],offset=0){
  const sg=Math.sign(signed(ring))||1;
  for(const [j,side] of [ring,...holes].entries())for(let i=0;i<side.length;i++) {
    const a=side[i],q=side[(i+1)%side.length],len=dist(a,q);
    if(len<.2)continue;
    const f=frame(a,q,j===0?sg:-Math.sign(signed(side)));
    f.face(b.solid,0,len,0,h,0,kind==='training'?'plaster':'ivory');
    f.face(b.trim,0,len,0,.40,.035,'stone');
    if(len<3.2)continue;
    const n=Math.max(1,Math.round(len/(kind==='library'?5.4:3.8))),bay=len/n,step=h/levels;
    for(let floor=0;floor<levels;floor++) {
      const bottom=floor*step;
      if(kind==='office' && floor===levels-1)f.face(b.solid,0,len,bottom,h,.014,'clay');
      f.face(b.trim,0,len,bottom+step-.16,bottom+step,.09,'sill');
      for(let k=0;k<n;k++){
        const light=j===0 && !(kind==='library' && floor===levels-1)?roomLight(kind,floor,k,i+offset):'glass';
        const reveal=kind==='library'?.105:.15;
        panes(b,f,(k+reveal)*bay,(k+1-reveal)*bay,bottom+step*.28,bottom+step*.84,.07,light);
        f.face(b.trim,(k+.13)*bay,(k+.87)*bay,bottom+step*.28-.10,bottom+step*.28,.12,'sill');
      }
    }
  }
  flat(b.roof,ring,h,colours.roof,holes);
}

function terracottaBuilding(b,ring,h,levels,front,holes=[]) {
  const sg=Math.sign(signed(ring));
  for(const [j,side] of [ring,...holes].entries())for(let i=0;i<side.length;i++){
    const a=side[i],q=side[(i+1)%side.length]; if(dist(a,q)<.1)continue;
    const f=frame(a,q,j===0?sg:-Math.sign(signed(side))),w=f.len;
    const outside=f.pt(0,1),nx=outside[0]-a[0],nz=outside[1]-a[1];
    const main=j===0 && front[0]*nx+front[1]*nz>.72 && w>18;
    const storey=h/levels;
    f.face(b.solid,0,w,0,h,0,main?'clay':'ivory');
    if(w<2.4)continue;
    const n=Math.max(1,Math.round(w/4.4)),step=w/n;
    const mid=w*.49;
    for(let floor=0;floor<levels;floor++){
      const y=floor*storey;
      const ribbon=main && (floor===0||floor===levels-1);
      for(let k=0;k<n;k++){
        const left=k*step;
        const light=j===0?roomLight('teaching',floor,k,i):'glass';
        if(ribbon){
          panes(b,f,left+.10,left+step-.10,y+.15,y+storey-.23,.07,light,true,floor===0);
          f.face(b.trim,left+.02,left+.32,y+.12,y+storey-.20,.19,'red');
        }else{
          const l=left+step*.105,r=left+step*.895,low=y+storey*.25,high=y+storey*.79;
          if(main && left<mid && left>mid-step*3){
            for(let p=0;p<3;p++)panes(b,f,l+p*step*.29,l+(p*.29+.15)*step,low,high,.06,light);
          }else panes(b,f,l,r,low,high,.06,light,false,main);
        }
      }
      if(main && !ribbon){
        for(const dy of [.08,.24,.50,.80,.96])f.face(b.trim,0,w,y+storey*dy,y+storey*dy+.023,.021,'seam');
        for(let u=1.6;u<w;u+=1.6)f.face(b.trim,u,u+.019,y,y+storey,.022,'seam');
      }
      if(!main)f.face(b.trim,0,w,y+storey-.18,y+storey,.11,'white');
    }
    const deck=f.rect(0,w,-.25,.75);
    shell(b,deck,h+.15,'white',h-.02,'white');
    if(main){
      for(let k=0;k<=n*3;k++)f.face(b.trim,k*w/(n*3)-.027,k*w/(n*3)+.027,h+.15,h+.62,.1,'grey');
      f.face(b.trim,0,w,h+.58,h+.64,.1,'grey');
      if(w>36){
        shell(b,f.rect(mid-1.7,mid+1.7,-.05,.56),h+1.25,'dark',.14,'glass');
        for(let floor=0;floor<levels;floor++){
          panes(b,f,mid-1.58,mid+1.58,.24+floor*storey,.12+(floor+1)*storey,.58,'shaded',true);
          f.face(b.trim,mid-1.65,mid+1.65,.12+(floor+1)*storey,.22+(floor+1)*storey,.62,'frame');
        }
        // The glazed crown and entrance canopy are outside occupied floors.
        panes(b,f,mid-1.58,mid+1.58,h+.28,h+1.18,.59,'glass',true);
        const canopy=f.rect(mid-2.3,mid+2.3,.60,2.70);
        const corners=canopy.map((p,i)=>v(p,i<2?3.37:3.08));
        b.glass.quad(...corners,colours.smoke);
        for(const u of [mid-2.21,mid,mid+2.21]){
          b.trim.quad(v(f.pt(u-.04,.60),3.39),v(f.pt(u+.04,.60),3.39),
            v(f.pt(u+.04,2.70),3.10),v(f.pt(u-.04,2.70),3.10),colours.dark);
        }
      }
    }
  }
  flat(b.roof,ring,h+.05,colours.felt,holes);
}

function whiteHall(b,pixel) {
  const part=(points,h,wing=false)=>{
    const ring=points.map(pixel);shell(b,ring,h,'white',0,'felt');
    const orientation=Math.sign(signed(ring));
    for(let i=0;i<ring.length;i++){
      const f=frame(ring[i],ring[(i+1)%ring.length],orientation);
      // Pale tile expansion joints and a thin coping articulate the large
      // opaque end walls. Glazing is concentrated along the wings' long faces.
      for(let y=3.5;y<h-.2;y+=3.45)f.face(b.trim,0,f.len,y,y+.035,.018,'stone');
      f.face(b.trim,0,f.len,h-.19,h,.08,'ivory');
      if(wing && f.len>13){
        const bays=Math.max(2,Math.floor(f.len/4.7)),step=f.len/bays;
        for(let k=0;k<bays;k++)for(let y=3.7;y<h-1.9;y+=3.45)
          panes(b,f,step*(k+.23),step*(k+.76),y,y+1.7,.06);
      }
    }
  };
  const f=frame(pixel([591,451]),pixel([606,514]));
  const glazebay=(face,left,right,bottom,top,offset,columns,light='glass')=>{
    face.face(b[light],left,right,bottom,top,offset,'smoke');
    const step=(right-left)/columns;
    for(let j=0;j<columns;j++){
      const u=left+j*step;
      face.face(b.trim,u-.045,u+.045,bottom,top,offset+.08,'frame');
    }
    face.face(b.trim,left,right,top-(top-bottom)*.27-.055,top-(top-bottom)*.27+.055,offset+.08,'sill');
  };
  // The eastern end of the north wing opens onto a double-height colonnade.
  // Its upper, recessed volume ends west of the pavilion's freestanding posts.
  part([[483,441],[564,417],[575,457],[493,479]],11.8,true);
  part([[489,475],[514,469],[531,540],[510,548]],13.5,true);
  part([[507,515],[551,502],[568,543],[527,554]],12.7);
  part([[575,519],[609,509],[617,538],[582,547]],10.3,true);

  // The tower and concave bands are photographed looking west from the plaza.
  // Clad both curved faces. The visible side changes halfway around the atrium.
  const tower=f.rect(28.0,40.4,-23.3,-13.7);
  shell(b,tower,22.1,'white',0,'felt');
  const flank=frame(tower[1],tower[2],Math.sign(signed(tower)));
  for(let j=0;j<5;j++){
    const y=6.8+j*3.0;
    glazebay(f,29.2,30.72,y,y+1.51,-13.64,2);
    glazebay(flank,2.6,4.20,y,y+1.45,.06,2);
  }
  f.face(b.trim,28,40.4,21.85,22.12,-13.61,'sill');
  const curve=[];
  for(let i=0;i<=22;i++){
    const t=i/22,u=1-t;
    curve.push(pixel([u*u*522+2*u*t*531+t*t*597,u*u*482+2*u*t*534+t*t*495]));
  }
  const reverse=curve.map(p=>[p[0]-.85,p[1]+2.45]).reverse();
  const band=[...curve,...reverse];
  shell(b,band,16.7,'white',0,'felt');
  const sign=Math.sign(signed(band));
  for(let i=0;i<band.length;i++){
    const seg=frame(band[i],band[(i+1)%band.length],sign);
    if(seg.len<.5)continue;
    for(const y of [7.45,12.05]){
      const light=y===12.05 && i>=11 && i<=15?'lit':'glass';
      glazebay(seg,.015,seg.len-.01,y,y+2.88,.10,Math.max(1,Math.round(seg.len/1.16)),light);
      seg.face(b.trim,0,seg.len,y-.22,y-.05,.16,'sill');
    }
    seg.face(b.trim,0,seg.len,16.48,16.72,.14,'ivory');
  }

  // Main portico: a tiled upper fascia, shaded soffit and recessed glass doors.
  // The open clear height preserves the visible gaps between the white columns.
  const fascia=f.rect(.8,31.8,-8.0,.6);
  shell(b,fascia,8.0,'ivory',4.18,'white');
  flat(b.trim,fascia,4.19,colours.stone);
  f.face(b.trim,.8,31.8,7.78,8.03,.69,'white');
  for(let u=2.6;u<31.8;u+=5.6)f.face(b.trim,u,u+.055,4.20,7.78,.65,'grout');
  f.face(b.solid,.86,31.7,.25,4.20,-4.8,'stone');
  for(let bay=0;bay<5;bay++){
    const l=.94+bay*6.12;
    glazebay(f,l+.14,l+5.89,.39,4.10,-4.66,4,bay>=1&&bay<=3?'foyer':'glass');
    for(let door=0;door<2;door++)f.face(b.trim,l+2.89+door*.18,l+2.93+door*.18,1.04,1.54,-4.51,'sill');
  }
  for(const u of [1.15,8.63,16.10,23.57,31.40])upright(b,f.pt(u,.10),.36,4.23,'white',.03,12);
  for(let j=0;j<3;j++)shell(b,f.rect(.8,31.8,.52+j*.39,.91+j*.39),.41-j*.13,'stone',.018,'stone');

  // Northern pavilion in both academy photographs: two exposed floor edges,
  // rectangular posts, a recessed wall and a continuous low balcony guard.
  const pavilion=f.rect(-20.0,.68,-12.4,2.4);
  for(const y of [4.68,9.15]){
    shell(b,pavilion,y+.40,'white',y,'ivory');
    flat(b.trim,pavilion,y+.01,colours.grout);
  }
  for (const u of [-19.65,-13.0,-6.34,.25]){
    for(const d of [1.9,-9.9])shell(b,f.rect(u-.24,u+.24,d-.25,d+.25),9.28,'white',.03,'white');
  }
  f.face(b.solid,-19.95,.68,.0,9.15,-10.9,'ivory');
  for(const y of [.5,5.36]){
    glazebay(f,-18.7,-12.5,y,y+2.9,-10.78,5);
    glazebay(f,-8.5,-1.8,y,y+2.9,-10.78,5);
  }
  for(const u of [-19.7,-16.5,-13.3,-10.1,-6.9,-3.7,-.5])
    f.face(b.trim,u-.045,u+.045,5.07,5.97,1.85,'sill');
  f.face(b.trim,-19.7,.36,5.87,5.97,1.85,'sill');

}

function lettering(group,f,x0,x1,y0,y1,d,lines,vertical=false) {
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=vertical?120:1200;canvas.height=vertical?560:244;
  const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=vertical?'#302c26':'#d4ba85';
  ctx.shadowColor=vertical?'transparent':'#42392c';ctx.shadowBlur=2;ctx.shadowOffsetY=2;
  if(vertical) {
    ctx.font='600 45px "Kaiti SC","Songti SC",serif';
    [...lines[0]].forEach((s,i)=>ctx.fillText(s,60,32+i*496/(lines[0].length-1)));
  } else {
    for(const [j,line] of lines.entries()){
      ctx.font=(j?'600 40px':'600 103px')+' "Kaiti SC","Songti SC",serif';
      const spacing=j?80:135;
      [...line].forEach((s,i)=>ctx.fillText(s,600+(i-(line.length-1)/2)*spacing,j?199:89));
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  const mat=new T.MeshLambertMaterial({map:tex,transparent:true,alphaTest:.18,depthWrite:false,side:T.DoubleSide});
  const quad=new Batch();quad.quad(v(f.pt(x0,d),y0),v(f.pt(x1,d),y0),v(f.pt(x1,d),y1),v(f.pt(x0,d),y1));
  const layer=meshInto(group,quad,mat);layer.name='莲花路校门 · 铭牌';
}
function gate(group,b,g,local){
  const p=local(g.point),[nx,nz]=g.facing;
  const f=frame(p,[p[0]+nz,p[1]-nx],-1),w=g.width/2;
  const body=(l,r,near,far,h,c,base=0)=>shell(b,f.rect(l,r,near,far),h,c,base,c);
  // The two free-standing round columns support the right end of the tiled lintel.
  body(-w-5.2,-w,-1.55,1.35,5.5,'ivory');
  for(const u of [w+.56,w+1.98])upright(b,f.pt(u,.44),.52,5.60,'ivory');
  body(-w-5.2,w+3.05,-1.7,1.55,7.50,'ivory',5.45);
  body(-w-5.22,w+3.08,-1.76,1.61,7.60,'stone',7.48);
  body(w+2.58,w+8.5,-1.18,-.35,2.68,'ivory');
  for(const u of [-w-4.05,-w-2.02]){
    body(u-.68,u+.68,1.36,1.43,4.99,'bronze',.62);
    body(u-.63,u+.63,1.43,1.45,4.95,'stone',.67);
  }
  // Thin joints preserve the fine tile scale visible at street distance.
  for(let y=.23;y<7.50;y+=.23){
    const lintel=y>5.45;
    f.face(b.trim,-w-5.2,lintel?w+3.05:-w,y,y+.013,lintel?1.56:1.36,'grout');
  }
  for(let u=-w-5.1;u<w+3;u+=.25){
    f.face(b.trim,u,u+.01,5.46,7.50,1.558,'grout');
    if(u< -w)f.face(b.trim,u,u+.01,0,5.44,1.355,'grout');
  }
  lettering(group,f,-w-.15,w+2.63,5.49,7.42,1.58,['上海戏剧学院','莲花路校区']);
  lettering(group,f,-w-4.71,-w-3.39,.72,4.86,1.46,['上海戏剧学院附属戏曲学校'],true);
  lettering(group,f,-w-2.66,-w-1.38,.72,4.86,1.46,['上海戏剧学院'],true);
  // Folded stainless sliding gate at the pillar leaves the approach clear.
  for(let j=0;j<8;j++){
    const u=w-.76+j*.125;
    body(u-.035,u+.035,-.13,.18,1.46,'grey',.18);
    f.face(b.trim,u+.01,u+.085,.22,1.37,.2,'sill');
  }
}

function gardenGateway(b,f,x,width,h){
  for(const u of [x,x+width-.36])shell(b,f.rect(u,u+.36,-.26,.26),h,'white',.04,'white');
  shell(b,f.rect(x,x+width,-.26,.26),h+.31,'white',h-.12,'white');
  for(let i=0;i<12;i++){
    const slice=j=>{
      const t=j/12,u=x-.23+t*(width+.46);
      const up=.24*Math.pow(Math.abs(2*t-1),5);
      return [v(f.pt(u,-.52),h+.30+up),v(f.pt(u,0),h+.58+up),v(f.pt(u,.52),h+.30+up)];
    };
    const a=slice(i),q=slice(i+1);
    for(let k=0;k<2;k++)b.trim.quad(a[k],q[k],q[k+1],a[k+1],colours.tile);
  }
}

const fountainJets=[[0,0,4.2],...circle([0,0],1.38,8).map(p=>[...p,3.0]),...circle([0,0],2.35,12).map(p=>[...p,1.75])];
function courtFountain(p){
  const positions=[],spray=[];
  for(const [x,z,height] of fountainJets){
    for(let j=0;j<51;j++){
      positions.push(x,.10,z);
      const angle=j*2.4+x+z;
      spray.push((j+.5)/51,height,.13*Math.cos(angle),.13*Math.sin(angle));
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('spray',new T.Float32BufferAttribute(spray,4));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,2.1,0),3.7);
  const clock={value:0};
  const material=new T.PointsMaterial({color:0xd3d9d5,size:.073,transparent:true,opacity:.57,depthWrite:false});
  material.onBeforeCompile=shader=>{
    shader.uniforms.jetTime=clock;
    shader.vertexShader='uniform float jetTime; attribute vec4 spray;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;
      float t=fract(spray.x+jetTime/sqrt(8.0*spray.y/9.81));
      transformed.y+=4.0*spray.y*t*(1.0-t);
      transformed.xz+=t*t*(.26*position.xz+spray.zw*3.0);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_particle_fragment>',`
      vec2 d=2.0*gl_PointCoord-1.0;
      diffuseColor.a*=1.0-smoothstep(.18,1.,dot(d,d));`);
  };
  const jets=new T.Points(geometry,material);
  jets.name='旗杆庭院 · 旱喷泉';jets.position.set(p[0],0,p[1]);
  jets.onBeforeRender=()=>{clock.value=(performance.now()/1000);};
  return jets;
}

function ornament(b,pixel,feature) {
  if(feature==='east-court'){
    const p=pixel([777,476]);
    // Each tread has an open centre. A solid top on the outer drum used to
    // cover the chequered court, all the inner treads and the fountain outlets.
    const rings=[[9.15,.55],[8.75,.43],[8.35,.31],[7.95,.19],[7.55,.08]];
    for(let j=0;j<rings.length-1;j++){
      const [r,y]=rings[j],[inner,lower]=rings[j+1],outer=circle(p,r,64),edge=circle(p,inner,64);
      for(let i=0;i<64;i++){
        const k=(i+1)%64;
        b.paving.quad(v(edge[i],y),v(edge[k],y),v(outer[k],y),v(outer[i],y),colours.stone);
        b.paving.quad(v(edge[i],lower),v(edge[k],lower),v(edge[k],y),v(edge[i],y),colours.granite);
        if(j===0)b.paving.quad(v(outer[i],.06),v(outer[k],.06),v(outer[k],y),v(outer[i],y),colours.granite);
      }
    }
    flat(b.paving,circle(p,7.55,64),.080,colours.paver);
    for(let z=-7;z<7;z+=.70)for(let x=-7;x<7;x+=.70){
      if((Math.round(x/.7)+Math.round(z/.7))%2 || Math.hypot(x,z)>6.85)continue;
      flat(b.mark,[[p[0]+x,p[1]+z],[p[0]+x+.67,p[1]+z],[p[0]+x+.67,p[1]+z+.67],[p[0]+x,p[1]+z+.67]],.089,colours.checker);
    }
    for(const [x,z] of fountainJets){
      const outlet=[p[0]+x,p[1]+z];
      flat(b.mark,circle(outlet,.112,8),.094,colours.frame);
      flat(b.mark,circle(outlet,.042,8),.098,colours.dark);
    }
    const pole=[p[0]+6.5,p[1]-6.6];
    upright(b,pole,.14,12.4,'sill');upright(b,pole,.35,.32,'paver');
    // Five golden stars on the small plaza flag. The cloth has a slight fold.
    const flag=(u,y)=>[pole[0]-u,12.15-y,pole[1]+.13*Math.sin(u*2.6)];
    for(let j=0;j<7;j++)b.trim.quad(flag(j*.4,0),flag((j+1)*.4,0),flag((j+1)*.4,1.8),flag(j*.4,1.8),linear(0xb7312d));
    for(const [x,y,r] of [[.48,.44,.27],[.89,.16,.09],[1.04,.32,.09],[1.04,.57,.09],[.89,.75,.09]]){
      const pts=Array.from({length:10},(_,i)=>flag(x+Math.cos(i*Math.PI/5-Math.PI/2)*r*(i%2?.4:1),y+Math.sin(i*Math.PI/5-Math.PI/2)*r*(i%2?.4:1)));
      for(let i=0;i<10;i++){
        const a=flag(x,y),c=pts[i].slice(),d=pts[(i+1)%10].slice();
        a[2]+=.021;c[2]+=.021;d[2]+=.021;
        b.trim.tri(a,c,d,linear(0xd4b35a));
      }
    }
    // Paired stone frames and the hedge beside the flag court.
    const f=frame(pixel([758,456]),pixel([792,446]));
    for(const x of [-1.1,14.4]){
      gardenGateway(b,f,x,2.05,2.12);
      gardenGateway(b,f,x+2.05,2.9,2.80);
    }
  }
}

// The western enclosure has different grass and earth plots. This 5 m grid
// records ten coverage classes sampled from the April 2025 orthophoto.
const westCover=[
  '566679887777774004653223','766888667776663224212333','798777676642431120002333',
  '666569841011020110000333','666652000000000000000033','777620024444002003530023',
  '888300255533000001441132','677000132200000001200022','783000020000000000001012',
  '840000030000000000000003','400000000000000000000002','100000000000000003000001',
  '200003332000000005000000','400014688300000003000000','872000498200000000000000',
  '981000173100000000000001','000000221741100000011234','000001710134000002136764',
  '031000300057000466566310','275100133366567789765000'
];
function sampledSportsGround(batch,ring,y,pixel,west) {
  const [x0,z0]=pixel([0,0]);
  function colour(p){
    const x=(p[0]-x0)*2,z=(p[1]-z0)*2;
    if(!west){
      // Worn ground lies off-centre towards the northern turn, elongated
      // down the pitch. The rim of the infield stays green.
      const u=(x-433)-.22*(z-502),w=z-502;
      const bare=Math.exp(-((u/11)**2+(w/27)**2))* .93;
      return colours.field.map((v,i)=>v+(colours.furrow[i]-v)*bare);
    }
    const gx=Math.max(0,Math.min(22.99,(x-170)/10)),gz=Math.max(0,Math.min(18.99,(z-470)/10));
    const ix=Math.floor(gx),iz=Math.floor(gz),tx=gx-ix,tz=gz-iz;
    const sample=(x,z)=>Number(westCover[z][x])/9;
    const north=sample(ix,iz)*(1-tx)+sample(ix+1,iz)*tx;
    const south=sample(ix,iz+1)*(1-tx)+sample(ix+1,iz+1)*tx;
    const plant=Math.min(1,(north*(1-tz)+south*tz)*1.45);
    const variation=.96+.045*Math.sin(1.3*x+.6*z);
    return colours.soil.map((v,i)=>(v+(colours.pitch[i]-v)*plant)*variation);
  }
  function shade(a,q,c){
    const edges=[dist(a,q),dist(q,c),dist(c,a)];
    const longest=Math.max(...edges);
    if(longest>5.0){
      const index=edges.indexOf(longest),points=[a,q,c];
      const from=points[index],to=points[(index+1)%3],other=points[(index+2)%3],mid=mix(from,to,.5);
      shade(from,mid,other);shade(mid,to,other);return;
    }
    batch.tri(v(a,y),v(q,y),v(c,y));
    batch.c.splice(batch.c.length-9,9,...colour(a),...colour(q),...colour(c));
  }
  const points=ring.map(p=>new T.Vector2(...p));
  for(const [i,j,k] of T.ShapeUtils.triangulateShape(points,[]))shade(ring[k],ring[j],ring[i]);
}
function westDirtPaths(batch,pixel){
  const paths=[
    [[219,518],[228,559],[231,577],.85],[[229,580],[260,571],[301,558],[314,553],1.18],
    [[250,582],[247,562],[249,545],[258,536],.55],[[251,579],[258,602],[259,616],.62],
    [[268,536],[303,528],[326,522],.41],[[300,530],[306,552],[318,584],.52],
    [[345,568],[351,586],[354,604],[357,621],.62],[[276,598],[312,587],[349,578],.42]
  ];
  for(const path of paths)for(let j=1;j<path.length-1;j++)
    stripe(batch,pixel(path[j-1]),pixel(path[j]),.052,path.at(-1),'furrow');
}
function roundedLoop(ring){
  // Keep the measured straights. Round survey chords at the two track ends.
  for(let pass=0;pass<2;pass++)ring=ring.flatMap((p,i)=>{
    const q=ring[(i+1)%ring.length];return [mix(p,q,.18),mix(p,q,.82)];
  });
  return ring;
}

function paintTrack(b,outer,inner){
  // The visible track is an oblong loop, whose turns and orientation come from
  // the traced boundaries. Interpolate measured radii instead of imposing a standard oval.
  const center=inner.reduce((s,p)=>[s[0]+p[0]/inner.length,s[1]+p[1]/inner.length],[0,0]);
  function boundary(ring,a){
    const x=Math.cos(a),z=Math.sin(a);
    let hit=Infinity;
    for(let i=0;i<ring.length;i++){
      const p=ring[i],q=ring[(i+1)%ring.length],dx=q[0]-p[0],dz=q[1]-p[1],den=x*dz-z*dx;
      if(Math.abs(den)<1e-7)continue;
      const px=p[0]-center[0],pz=p[1]-center[1],d=(px*dz-pz*dx)/den,t=(px*z-pz*x)/den;
      if(t>=0&&t<=1&&d>0)hit=Math.min(hit,d);
    }
    return Number.isFinite(hit)?[center[0]+x*hit,center[1]+z*hit]:center;
  }
  const rays=Array.from({length:96},(_,i)=>{const a=2*Math.PI*i/96;return [boundary(inner,a),boundary(outer,a)];});
  for(let k=0;k<=5;k++)for(let i=0;i<rays.length;i++){
    const a=rays[i],q=rays[(i+1)%rays.length],t=.035+.93*k/5;
    stripe(b.mark,mix(a[0],a[1],t),mix(q[0],q[1],t),.075,.072,'stripe');
  }
}

function terracePaving(b,ring) {
  // Clipped, concentric paving rosettes on the hall's forecourt.
  flat(b.mark,ring,.069,colours.mosaic);
  const minX=Math.min(...ring.map(p=>p[0])),minZ=Math.min(...ring.map(p=>p[1]));
  const maxX=Math.max(...ring.map(p=>p[0])),maxZ=Math.max(...ring.map(p=>p[1]));
  const contains=(x,z)=>{
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],q=ring[j];
      if((a[1]>z)!==(q[1]>z)&&x<(q[0]-a[0])*(z-a[1])/(q[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  };
  for(let x=minX+1.3;x<maxX;x+=2.75)for(let z=minZ+1.3;z<maxZ;z+=2.75){
    if(![[1.3,0],[-1.3,0],[0,1.3],[0,-1.3]].every(([dx,dz])=>contains(x+dx,z+dz)))continue;
    for(const [r,c] of [[1.31,'mosaicStone'],[1.04,'mosaicStone'],[.76,'mosaicStone'],[.46,'mosaicStone']]) {
      const outer=circle([x,z],r,20),inner=circle([x,z],r-.12,20);
      for(let i=0;i<20;i++){
        const j=(i+1)%20;
        b.mark.quad(v(outer[i],.071),v(outer[j],.071),v(inner[j],.071),v(inner[i],.071),colours[c]);
      }
    }
  }
}

function terraceFurniture(b,pixel){
  // The academy's 97053 photograph shows planters edging the mosaic and
  // dark square tables with folded burgundy parasols. Keep the drive clear.
  const f=frame(pixel([620,451]),pixel([675,433]));
  const prop={solid:b.trim,roof:b.trim};
  const box=(x,z,w,d,bottom,top,color)=>shell(prop,f.rect(x-w/2,x+w/2,z-d/2,z+d/2),top,color,bottom,color);
  function planter(x,z){
    box(x,z,1.35,.65,.08,.76,'wood');
    for(let level=.18;level<.73;level+=.14)box(x,z,1.38,.68,level,level+.035,'board');
    box(x,z,1.20,.51,.76,.80,'soil');
    for(const u of [-.34,0,.36])upright(prop,f.pt(x+u,z),.25,1.04+.06*Math.cos(u*7),'hedge',.79,7);
  }
  for(const u of [3,7.2,11.4,15.6,19.8,24])planter(u,2.6);
  for(const [u,d] of [[8,-4.5],[18,-4.9],[24,-2.6]]){
    box(u,d,1.12,1.12,.78,.85,'iron');
    for(const x of [-.43,.43])for(const z of [-.43,.43])box(u+x,d+z,.055,.055,.08,.79,'iron');
    for(const side of [-1,1]){
      const cx=u+side*.96;
      box(cx,d,.44,.48,.48,.53,'iron');
      for(const x of [-.17,.17])for(const z of [-.19,.19])box(cx+x,d+z,.04,.04,.08,.49,'iron');
      box(cx+side*.19,d,.055,.48,.53,.95,'iron');
    }
    const pole=f.pt(u,d);
    upright(prop,pole,.036,2.74,'iron',.84,6);
    const skirt=circle(pole,.21,10),neck=circle(pole,.10,10);
    for(let k=0;k<skirt.length;k++){
      const next=(k+1)%skirt.length;
      b.trim.quad(v(skirt[k],1.36),v(skirt[next],1.36),v(neck[next],2.48),v(neck[k],2.48),colours.parasol);
      b.trim.tri(v(neck[k],2.48),v(neck[next],2.48),v(pole,2.75),colours.parasol);
    }
  }
}

function bankStage(b,ring){
  const [a,q,r,s]=ring;
  const woodwork={solid:b.deck,roof:b.deck};
  shell(woodwork,ring,.58,'wood',.06,'wood');
  const count=Math.ceil(dist(a,q)/.145);
  for(let i=0;i<count;i++){
    const t=(i+.04)/count,end=(i+.96)/count;
    const board=[mix(a,q,t),mix(a,q,end),mix(s,r,end),mix(s,r,t)];
    const tint=.32+.12*Math.sin(i*3.4);
    const stain=colours.wood.map((c,k)=>c+(colours.burgundy[k]-c)*tint);
    flat(b.deck,board,.60,stain);
  }
  // Access at the short end leaves the sightline across the water open.
  const f=frame(s,a,Math.sign(signed(ring)));
  for(let i=0;i<3;i++)shell(woodwork,f.rect(.48,2.05,i*.32,(i+1)*.32),.465-i*.135,'wood',.055,'wood');
}

function bankParking(b,pixel){
  // Two staggered runs of angled bays are visible beside the small white roof.
  for(const [a,q,n] of [[[439,685],[498,671],7],[[514,667],[558,656],5]]){
    const f=frame(pixel(a),pixel(q)),pitch=f.len/n;
    stripe(b.mark,f.pt(0,0),f.pt(f.len,0),.084,.084,'stripe');
    for(let i=0;i<=n;i++)stripe(b.mark,f.pt(i*pitch,0),f.pt(i*pitch-1.5,3.8),.084,.084,'stripe');
  }
}

function bankWalk(b,edge){
  const prop={solid:b.trim,roof:b.trim};
  for(let i=1;i<edge.length;i++){
    const f=frame(edge[i-1],edge[i]),segments=Math.ceil(f.len/2.1);
    flat(b.paving,f.rect(0,f.len,.08,2.03),.085,colours.paving);
    f.face(b.trim,0,f.len,-.48,.10,.08,'stone');
    f.face(b.trim,0,f.len,.97,1.04,.30,'iron');
    f.face(b.trim,0,f.len,.26,.30,.30,'iron');
    for(let j=0;j<segments;j++){
      const x=j*f.len/segments,q=(j+1)*f.len/segments;
      shell(prop,f.rect(x,x+.064,.25,.33),1.06,'iron',.09,'iron');
      for(let k=1;k<5;k++){
        const u=x+(q-x)*k/5;
        b.trim.quad(v(f.pt(u,.30),.29),v(f.pt(u+.026,.30),.29),
          v(f.pt(u+.25,.30),.98),v(f.pt(u+.224,.30),.98),colours.iron);
      }
    }
  }
}

export function createLianhuaCampus(data,night=false,materials={}) {
  const group=new T.Group(),[left,top,right,bottom]=data.bounds;
  group.name='上海戏剧学院 · 莲花路校区';
  group.position.set((left+right)/2,0,(top+bottom)/2);
  const local=([x,z])=>[x-group.position.x,z-group.position.z];
  const pixel=([x,z])=>local([-9890+x/2,9330+z/2]);
  const keys=['solid','trim','glass','lit','shaded','foyer','roof','grass','paving','drive','sports','deck','mark'];
  const b=Object.fromEntries(keys.map(k=>[k,new Batch()]));
  const walls=[];
  for(const [index,row] of data.buildings.entries()){
    const ring=row.ring.map(local),kind=row.profile,holes=(row.holes??[]).map(h=>h.map(local));
    const levels=row.levels??1;
    let h=row.heightM??levels*(kind==='residence'?3.05:kind==='service'?4.1:3.65);
    if(kind==='white-hall'){
      whiteHall(b,pixel);
      h=20.8;
    }else if(kind==='terracotta'){
      h=19.2;
      terracottaBuilding(b,ring,h,levels,row.entryFacing,holes);
    }else{
      polygonBuilding(b,ring,h,levels,kind,holes,index);
      if(kind==='residence'){
        // The northern row has hipped dark roofs and small white gable ends.
        const [a,q]=ring.reduce((best,a,i)=>dist(a,ring[(i+1)%ring.length])>dist(...best)?[a,ring[(i+1)%ring.length]]:best,[ring[0],ring[1]]);
        const f=frame(a,q,Math.sign(signed(ring)));
        const footprintWidth=Math.abs(signed(ring))/(2*f.len);
        const ridgeA=f.pt(f.len*.13,-footprintWidth*.50),ridgeB=f.pt(f.len*.87,-footprintWidth*.50);
        if(footprintWidth>2){
          for(let i=0;i<ring.length;i++){
            const p=ring[i],next=ring[(i+1)%ring.length],r=dist(p,ridgeA)<dist(p,ridgeB)?ridgeA:ridgeB,s=dist(next,ridgeA)<dist(next,ridgeB)?ridgeA:ridgeB;
            b.roof.tri(v(p,h),v(next,h),v(s,h+1.15),colours.roof);
            if(s!==r)b.roof.tri(v(p,h),v(s,h+1.15),v(r,h+1.15),colours.roof);
          }
        }
      }
    }
    walls.push({ring:row.ring,holes:holes.map(h=>h.map(([x,z])=>[x+group.position.x,z+group.position.z])),height:h});
  }
  flat(b.paving,data.boundary.map(local),-.12,colours.paving);
  let outer,inner;
  for(const item of [...data.surfaces,...data.frontage.surfaces]){
    const ring=item.ring.map(local),holes=(item.holes??[]).map(h=>h.map(local));
    switch(item.kind){
      case 'track':outer=roundedLoop(ring);break;
      case 'infield':inner=roundedLoop(ring);sampledSportsGround(b.grass,inner,.064,pixel,false);break;
      case 'lawn':flat(b.grass,ring,.018,colours.lawn,holes);break;
      case 'sports-yard':sampledSportsGround(b.sports,ring,.037,pixel,true);westDirtPaths(b.sports,pixel);break;
      case 'stage':bankStage(b,ring);break;
      case 'parking':flat(b.drive,ring,.057,colours.grey);bankParking(b,pixel);break;
      case 'plaza':
        flat(b.paving,ring,.056,colours.paving,holes);
        if(item.id==='hall-plaza'){terracePaving(b,ring);terraceFurniture(b,pixel);}
        ornament(b,pixel,item.id);
        break;
    }
  }
  if(outer&&inner){
    flat(b.sports,outer,.045,colours.track,[inner]);
    paintTrack(b,outer,inner);
  }
  for(const path of data.paths){
    const pts=path.points.map(local),drive=path.kind==='drive';
    for(let k=1;k<pts.length;k++)stripe(drive?b.drive:b.paving,pts[k-1],pts[k],.065,path.width,drive?'grey':'paving');
  }
  for(const g of data.gates)gate(group,b,g,local);
  if(data.frontage.bankEdge)bankWalk(b,data.frontage.bankEdge.map(local));

  const stone=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({vertexColors:true,metalness:.22,roughness:.38,side:T.DoubleSide});
  const lit=glass.clone(),shaded=glass.clone(),foyer=glass.clone(),mark=stone.clone();
  lit.emissive.setHex(0xe0d6bd);shaded.emissive.setHex(0xbdac97);foyer.emissive.setHex(0xf4d5a2);
  mark.polygonOffset=true;mark.polygonOffsetFactor=-1;mark.polygonOffsetUnits=-1;
  const use={glass,lit,shaded,foyer,mark,grass:materials.grass,paving:materials.paving,drive:materials.road};
  for(const key of keys){
    const batch=b[key];
    // Shared outdoor materials repeat their stone or aggregate in world metres.
    if((key==='grass'||key==='drive'||key==='paving') && use[key]){
      batch.uv=[];
      for(let i=0;i<batch.p.length;i+=3)batch.uv.push(batch.p[i]/3,-batch.p[i+2]/3);
    }
    const mesh=meshInto(group,batch,use[key]??stone);if(!mesh)continue;
    mesh.name='莲花路校区 · '+key;
    if(key==='roof'||key==='solid'){mesh.userData.flightStructure=true;mesh.castShadow=true;}
    if(key==='roof')mesh.userData.walkSurface='roof';
    if(key==='deck')mesh.userData.walkSurface='deck';
    if(key==='grass')mesh.userData.walkSurface='grass';
    if(key==='paving'||key==='drive'||key==='sports')mesh.userData.walkSurface='paving';
    mesh.receiveShadow=true;
  }
  if(materials.crown && materials.trunk && materials.bark){
    const clear=data.surfaces.filter(s=>['stage','parking'].includes(s.kind) || s.id==='east-court').map(s=>s.ring.map(local));
    const trees=[...crowns,...data.frontage.crowns].map(([px,pz,r])=>{
      const [x,z]=pixel([px,pz]);
      return [x,z,r*1.26+Math.abs(Math.sin(px*pz))*.7,r*1.63];
    }).filter(([x,z])=>!clear.some(ring=>insideRing(ring,x,z)));
    const planted=makeCanopies(trees,materials.crown,materials.trunk,materials.bark);
    planted.name='校内可识别树冠群';group.add(planted);
  }
  group.userData.walls=walls;
  const jets=courtFountain(pixel([777,476]));group.add(jets);
  group.userData.setNight=value=>{
    lit.emissiveIntensity=value?.32:0;
    shaded.emissiveIntensity=value?.16:0;
    foyer.emissiveIntensity=value?.52:0;
    jets.visible=!value;
  };
  group.userData.setNight(night);
  group.userData.dispose=()=>{
    jets.geometry.dispose();jets.material.dispose();
    for(const m of group.children){
      if(m.isMesh)m.geometry.dispose();
      if(m.name==='莲花路校门 · 铭牌'){m.material.map?.dispose();m.material.dispose();}
      if(m.name==='校内可识别树冠群')for(const instances of m.children)instances.dispose();
    }
    stone.dispose();glass.dispose();lit.dispose();shaded.dispose();foyer.dispose();mark.dispose();
  };
  return group;
}
