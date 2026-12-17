import {DoubleSide,MeshStandardMaterial} from 'three';
import {Batch,meshInto,linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';
import {hotelWell} from './magnolia-station.js';
import {stationFlight} from './magnolia-portals.js';
import {mallLevel as low} from './magnolia-site.js';

const {at:f,width:w,run,level:h,cut}=hotelWell;
const slate=0x26262c,metal=0x929699,light=0xffecbb;
const half=2.225,front=-2.177,end=run+1.781;

function steps({k,lamp,wall,paint}){
  // The three granite risers and the landing are separate from the
  // escalators. The public path through the podium leaves the toe open.
  const rise=(h-.152)/3;
  for(let j=0;j<3;j++){
    const a=front-(3-j)*.352,b=a+.354,y=.152+rise*(j+1);
    k.floor(f.rect(a,-1.932,b,1.932),y,0xa7a7a6);
    k.face(k.solid,f(a,-1.932),f(a,1.932),y-rise,rise,0x6b6c70);
    k.beam(f(a+.024,-1.932),f(a+.024,1.932),y,.037,.017,0x737575);
  }
  k.floor(f.rect(front,-half,.008,half),h,0x909194);
  for(const i of [-1,1]){
    const a=f(front-1.056,i*half),b=f(end,i*half);
    k.block(f.rect(front-1.056,i*1.924,end,i*(half+.187)),.11,h-.067,slate);
    k.tube(f(front,i*(half+.211)),f(end,i*(half+.211)),h-.306,h-.306,.031,light,lamp,6);
    wall(a,b,.098,2.873);
  }
  for(const i of [0,1,2]){
    const a=cut[i],b=cut[i+1];
    k.face(paint,a,b,-.994,h+.996,slate);
  }
  k.block(f.rect(run+1.625,-half,end+.124,half),.093,h-.082,slate);
  wall(f(end,-half),f(end,half),.082,2.718);
  k.face(paint,f(-.013,-w),f(-.013,w),low,h-low,0x9da09c);
  wall(f(-.013,-w),f(-.013,w),low,h-low-.03);
}

function cover({k,lamp}){
  const glass=new Batch(),n=14,m=16;
  const arc=(j,i,d=0)=>{
    const t=j/n,v=i*Math.PI/m;
    const x=front+(end-front)*t;
    const width=half+Math.sin(t*Math.PI)*.173;
    return pt(f(x,(width+d)*Math.cos(v)),h+.146+(3.589-1.754*t+d)*Math.sin(v));
  };
  const bar=(a,b,r,tone,batch=k.solid)=>k.tube([a[0],a[2]],[b[0],b[2]],a[1],b[1],r,tone,batch,5);
  for(let j=0;j<=n;j++)for(let i=0;i<m;i++){
    const a=arc(j,i),b=arc(j,i+1),tip=j===0||j===n;
    if(j<n){
      const c=arc(j+1,i+1),d=arc(j+1,i);
      glass.quad(a,b,c,d,linear(0xa8ced9));
      if((i+j)%2===0)bar(a,c,.051,0xc8c4b5);
      else bar(b,d,.051,0xc8c4b5);
      if(!(i%2))bar(a,d,.032,metal);
      if(j===n-1)glass.tri(c,d,pt(f(end,0),h),linear(0x9ebfc8));
    }
    if(tip||j%2===0)bar(a,b,tip?.113:.056,metal);
    if(j===0){
      const U=arc(0,i,-.152),V=arc(0,i+1,-.152);
      k.solid.quad(arc(0,i,.192),arc(0,i+1,.192),V,U,linear(0xbebfbc));
      bar(U,V,.031,light,lamp);
    }
    if(j===8)bar(arc(j,i,-.076),arc(j,i+1,-.076),.022,light,lamp);
  }
  const mtl=new MeshStandardMaterial({side:DoubleSide,transparent:true,depthWrite:false,
    color:0xd3e9eb,vertexColors:true,roughness:.198,metalness:.356});
  const shell=meshInto(k.group,glass,mtl);
  shell.name='酒店连通口 · 菱格拱形玻璃';shell.userData.flightStructure=true;
  return model=>{
    const release=model.release,set=model.setNight;
    model.setNight=night=>{
      set(night);mtl.opacity=night?.243:.327;mtl.emissive.setHex(night?0x574330:0x233037);
    };
    model.release=()=>{mtl.dispose();release();};
  };
}
export function hotelVault(ctx){
  const {k,paint,lamp,streetStart}=ctx;
  steps(ctx);stationFlight(ctx,hotelWell);
  k.face(paint,f(run+1.601,-w),f(run+1.601,w),-1.497,.714,0x2a2929);
  for(const t of [-1,1]){
    const offset=t*.952;
    k.sign(f(run+1.586,offset-.681),f(run+1.586,offset+.681),-1.363,.388,streetStart+19);
  }
  k.sign(f(run+1.624,w-.19),f(run+1.624,-w+.19),-1.363,.466,streetStart+17);
  for(const i of [-1,1]){
    const p=f(-.635,i*1.016);
    k.tube(f(-.849,i*.487),f(-.849,i*1.516),h+.022,h+.022,.023,light,lamp,6);
    k.tube(p,p,h+.008,h+.012,.101,metal,k.solid,8);
  }
  return cover(ctx);
}
