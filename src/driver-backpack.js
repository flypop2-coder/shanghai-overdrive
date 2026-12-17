import {BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, MeshStandardMaterial, Vector3} from 'three';

// Fit the harness to the dressed scan in bind space. The springy shell and
// both straps share the chest transform, so they do not lag during a turn.
export function createDriverBackpack(source, geometry, joints, appearance) {
  const chest=joints.Chest, scale=source.scale, offsetY=-source.geometry.boundingBox.min.y*scale;
  const shoulder=joints.LeftUpperArm.point.clone().add(joints.RightUpperArm.point).multiplyScalar(.5);
  const half=(joints.LeftUpperArm.point.x-joints.RightUpperArm.point.x)/2;
  const top=shoulder.y-chest.point.y+.035, bottom=top-.405;
  const pad=appearance.outfit==='puffer' ? .029 : appearance.outfit==='jacket' ? .014 : .008;
  const pos=geometry.attributes.position;
  function depth(x,y,front) {
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<pos.count;i++){
      const px=pos.getX(i)*scale-chest.point.x, py=pos.getY(i)*scale+offsetY-chest.point.y;
      if(Math.abs(px-x)>.035 || Math.abs(py-y)>.033)continue;
      const z=pos.getZ(i)*scale-chest.point.z;
      lo=Math.min(lo,z);hi=Math.max(hi,z);
    }
    return front ? (Number.isFinite(hi)?hi:.105)+pad : (Number.isFinite(lo)?lo:-.09)-pad;
  }
  const back=depth(0,top-.145,false);
  const vertices=[],colors=[],indices=[], color=new Color();
  function surface(rings,hex) {
    const n=rings[0].length, base=vertices.length/3;
    color.setHex(hex);
    for (const ring of rings) for(const [x,y,z] of ring){
      vertices.push(x,y,z);colors.push(color.r,color.g,color.b);
    }
    for(let j=0;j<rings.length-1;j++)for(let k=0;k<n;k++){
      const a=base+j*n+k,b=base+j*n+(k+1)%n;
      indices.push(a,a+n,b,b,a+n,b+n);
    }
    for(let i=1;i<n-1;i++){
      const end=base+(rings.length-1)*n;
      indices.push(base,base+i,base+i+1,end,end+i+1,end+i);
    }
  }
  const point=(x,y,z)=>new Vector3(x,y,z);
  function shell(width,depth,lower,upper,z,hex){
    const levels=[[0,.72,.65],[.07,.94,.91],[.23,1,1],[.69,.96,1],[.89,.84,.91],[.98,.64,.72],[1,.46,.51]];
    surface(levels.map(([y,sw,sd])=>Array.from({length:20},(_,i)=>{
      const a=i*Math.PI/10, c=Math.cos(a),s=Math.sin(a);
      return [width/2*sw*Math.sign(c)*Math.abs(c)**.75,lower+y*(upper-lower),
        z+depth/2*sd*Math.sign(s)*Math.abs(s)**.79];
    })),hex);
  }
  function strap(points,width,thickness,hex){
    const path=new CatmullRomCurve3(points), side=point(1,0,0), normal=new Vector3();
    surface(path.getPoints(22).map((p,i)=>{
      const tangent=path.getTangent(i/22);
      side.set(1,0,0).addScaledVector(tangent,-tangent.x);
      if(side.lengthSq()<.01)side.set(0,1,0).addScaledVector(tangent,-tangent.y);
      side.normalize();normal.crossVectors(side,tangent).normalize();
      return [[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>
        p.clone().addScaledVector(side,a*width/2).addScaledVector(normal,b*thickness/2).toArray());
    }),hex);
  }
  const width=Math.max(.235,Math.min(.286,half*1.57)), rear=back-.143;
  shell(width,.15,bottom,top-.044,back-.069,0x273545);
  shell(width*.87,.047,bottom+.023,bottom+.209,rear+.013,0x38495b);
  for(const s of [-1,1]){
    const x=s*half*.68, outside=s*half*.91;
    const shoulderY=top+pad;
    strap([point(x*.70,top-.099,back-.015),point(x,top-.042,depth(x,top-.043,false)),
      point(x,shoulderY,-.023),point(x,shoulderY,.032),
      point(x,top-.059,depth(x,top-.059,true)),point(x*.97,top-.16,depth(x*.97,top-.16,true)),
      point(outside,top-.23,depth(outside,top-.23,true)),point(outside*1.08,top-.265,.005),
      point(s*width*.47,bottom+.070,back-.031)],.034,.012,0x24313e);
  }
  strap([point(-.048,top-.058,back-.043),point(-.036,top-.015,back-.052),
    point(.036,top-.015,back-.052),point(.048,top-.058,back-.043)],.014,.011,0x17212c);
  strap([point(-.080,bottom+.175,rear-.003),point(-.03,bottom+.179,rear-.009),
    point(.03,bottom+.179,rear-.009),point(.080,bottom+.175,rear-.003)],.004,.004,0x9daeb4);
  strap([point(.072,bottom+.176,rear-.005),point(.068,bottom+.164,rear-.017),
    point(.063,bottom+.148,rear-.017)],.008,.004,0x9c795d);
  const meshGeometry=new BufferGeometry();
  meshGeometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
  meshGeometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  meshGeometry.setIndex(indices);meshGeometry.computeVertexNormals();
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.83,side:DoubleSide});
  const bag=new Mesh(meshGeometry,material);
  bag.name='都市运动双肩包';bag.castShadow=true;
  bag.quaternion.copy(chest.rest).invert();
  bag.scale.setScalar(1/scale);
  chest.bone.add(bag);
  return bag;
}
