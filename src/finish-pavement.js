import {Group,MeshLambertMaterial,SRGBColorSpace,TextureLoader} from 'three';
import cityGround from '../dist/assets/city-world/ground.json' with {type:'json'};
import {Batch,linear,meshInto} from './city-geometry.js';

// Between the finite race apron and streamed city tiles, keep the surveyed
// road drawable. The backup sits under the permanent road and its markings.
export function finishPavement(course,asphalt,nativeExtent,travel) {
  const root=new Group(), marks=new MeshLambertMaterial({vertexColors:true});
  const paint=linear(0xb1afa6), deck=linear(0x817f78);
  root.name='终点后的行车道';
  const end=course.length+course.finishPath.length;
  function point(p,offset,dy){return [p.x-p.tz*offset,p.y+dy,p.z+p.tx*offset];}
  for(let start=course.length;start<end;start+=180){
    const ground=new Batch(),lines=new Batch(),group=new Group(),limit=Math.min(end,start+180);
    for(let s=start;s<limit-.001;s+=3){
      const next=Math.min(s+3,limit),a=course.at(s),b=course.at(next);
      const [al,ar]=course.roadEdges(s),[bl,br]=course.roadEdges(next);
      function ribbon(batch,l,r,ll,rr,h,color){
        batch.quad(point(a,l,h),point(a,r,h),point(b,rr,h),point(b,ll,h),color);
      }
      ribbon(ground,al,ar,bl,br,-.016);
      for(const side of [-1,1]){
        const ea=(side<0?al:ar)-side*.28,eb=(side<0?bl:br)-side*.28;
        ribbon(lines,ea-.075,ea+.075,eb-.075,eb+.075,-.012,paint);
        if(a.y>2 && b.y>2){
          const x=side<0?al:ar,z=side<0?bl:br;
          lines.quad(point(a,x,-.016),point(b,z,-.016),point(b,z,-.85),point(a,x,-.85),deck);
        }
      }
      const lanes=Math.max(1,Math.round((ar-al)/3.5));
      if(Math.floor((s-course.length+.01)/3)%3===0) for(let i=1;i<lanes;i++){
        const u=al+(ar-al)*i/lanes,v=bl+(br-bl)*i/lanes;
        ribbon(lines,u-.064,u+.064,v-.064,v+.064,-.012,paint);
      }
    }
    meshInto(group,ground,asphalt);meshInto(group,lines,marks);
    group.userData.station=start;root.add(group);
  }
  // A very fast airborne suit can leave the native event's terrain rectangle.
  // Use the city's existing satellite atlas beyond that rectangle only.
  let background, terrainMap, terrainMaterial;
  if(nativeExtent?.length===4){
    const p=course.at(course.length+Math.min(course.finishPath.length,travel));
    const [l,t,r,b]=nativeExtent;
    if(p.x<l+320 || p.z<t+320 || p.x>r-320 || p.z>b-320){
      const [left,top,right,bottom]=cityGround.extent,surface=new Batch();
      for(const [x0,z0,x1,z1] of [[left,top,right,t],[left,b,right,bottom],[left,t,l,b],[r,t,right,b]]){
        if(x0>=x1 || z0>=z1)continue;
        const corners=[[x0,-.65,z0],[x0,-.65,z1],[x1,-.65,z1],[x1,-.65,z0]];
        const uv=corners.map(([x,,z])=>[(x-left)/(right-left),1-(z-top)/(bottom-top)]);
        surface.quad(...corners,undefined,uv);
      }
      terrainMap=new TextureLoader().load('assets/city-world/'+cityGround.image);
      terrainMap.colorSpace=SRGBColorSpace;
      terrainMaterial=new MeshLambertMaterial({map:terrainMap});
      background=meshInto(root,surface,terrainMaterial);
    }
  }
  return {root,update(station){
    for(const g of root.children) if(g!==background) g.visible=g.userData.station<station+620 && g.userData.station>station-500;
  },dispose(){root.removeFromParent();root.traverse(o=>o.geometry?.dispose());marks.dispose();terrainMap?.dispose();terrainMaterial?.dispose();}};
}
