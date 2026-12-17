import * as T from 'three';
import { Batch, linear, flat, meshInto } from './city-geometry.js';
import { mapAsset } from './course.js';
const base='assets/routes/pudong-airport/';

function cargoBuildings(rows) {
  const walls=new Batch(), roofs=new Batch(), siding=linear(0xb8b9b3), door=linear(0x7b8484), gutter=linear(0x909c9e);
  for(const [id,h,outer,holes] of rows){
    flat(roofs,outer,h,linear(id%3===0?0x9caaaf:id%3===1?0xc3c4be:0xa2acb0),holes);
    for(const ring of [outer,...holes])for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const pt=(t,y)=>[a[0]+t*(b[0]-a[0]),y,a[1]+t*(b[1]-a[1])];
      walls.quad(pt(0,-.3),pt(1,-.3),pt(1,h),pt(0,h),siding);
      const d=Math.hypot(b[0]-a[0],b[1]-a[1]), bays=Math.floor(d/15);
      if(bays<2||ring!==outer)continue;
      for(let n=0;n<bays;n++){
        const l=(n+.23)/bays,r=(n+.72)/bays;
        roofs.quad(pt(l,.55),pt(r,.55),pt(r,Math.min(5.3,h*.55)),pt(l,Math.min(5.3,h*.55)),door);
        roofs.quad(pt(l,h-2.4),pt(r,h-2.4),pt(r,h-1.5),pt(l,h-1.5),gutter);
      }
    }
  }
  const group=new T.Group();group.name='航空维修园区及货运库房';
  group.userData.walkSurface='paving';group.userData.flightStructure=true;
  const sidingMaterial=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  meshInto(group,walls,sidingMaterial);
  meshInto(group,roofs,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
  return group;
}
export async function createPvgGround({renderer}){
  const request=await fetch(mapAsset(base+'ground-layout.json'));
  if(!request.ok)throw Error('浦东机场地表轮廓读取失败');
  const layout=await request.json(), [l,t,r,b]=layout.bounds;
  const map=await new T.TextureLoader().loadAsync(mapAsset(base+'airport-ground.webp'));
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=Math.min(8,renderer?.capabilities.getMaxAnisotropy()??1);
  const site=new Batch();
  flat(site,layout.outline,-.399,[1,1,1]);
  for(let i=0,j=0;i<site.p.length;i+=3,j+=2){
    site.uv[j]=(site.p[i]-l)/(r-l);
    site.uv[j+1]=(b-site.p[i+2])/(b-t);
  }
  const root=new T.Group();
  const ground=meshInto(root,site,new T.MeshLambertMaterial({
    color:0xbfc1b3,map,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-.35,polygonOffsetUnits:-2,
  }));
  ground.name='浦东机场航片地表';ground.receiveShadow=true;ground.renderOrder=-2;
  root.add(cargoBuildings(layout.buildings));return root;
}
