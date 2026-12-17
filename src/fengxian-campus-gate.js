import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { walkSurface } from './walk-surfaces.js';

const assets = 'assets/streets/fengxian/';
const up = new T.Vector3(0, 1, 0);
const wallCentre = [18382.9, 33347.4];
const libraryCentre = [18529.2, 33457.0];

// The long dimension of the entrance wall follows the plaza's planted edge.
const wallAzimuth = -Math.atan2(28.1, -7.2);
const libraryDoorAzimuth = Math.atan2(-.705, -.709);

function registerParts(parent, resources) {
  const groups = new Map();
  const box = new T.BoxGeometry();
  const bush = new T.IcosahedronGeometry(1, 0);
  resources.geometries.push(box, bush);
  const matrix = new T.Matrix4(), position = new T.Vector3(), size = new T.Vector3(), rotation = new T.Quaternion();
  function add(material, x, y, z, w, h, d, colour, yaw=0, rounded=false) {
    const geometry = rounded ? bush : box;
    const key = material.uuid + geometry.uuid;
    if (!groups.has(key)) groups.set(key, {geometry, material, transforms:[], colours:[]});
    const group = groups.get(key);
    matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(up,yaw),size.set(w,h,d));
    group.transforms.push(matrix.clone());
    group.colours.push(new T.Color(colour));
  }
  function finish(solidMaterial) {
    for (const {geometry,material,transforms,colours} of groups.values()) {
      let mesh;
      if (material === solidMaterial) {
        // The walk/landing sampler consumes non-instanced triangles. Merge the
        // actual wall, roof trim and gate pieces so their openings stay open.
        const pieces=transforms.map((transform,index)=>{
          const geom=geometry.clone().applyMatrix4(transform);
          const count=geom.getAttribute('position').count, tint=colours[index];
          const rgb=new T.Float32BufferAttribute(new Float32Array(count*3),3);
          for(let v=0;v<count;v++) rgb.setXYZ(v,tint.r,tint.g,tint.b);
          geom.setAttribute('color',rgb);
          return geom;
        });
        const merged=mergeGeometries(pieces);
        pieces.forEach(g=>g.dispose());
        mesh=new T.Mesh(merged,material);
        mesh.userData.flightStructure=true;
        walkSurface(mesh,'structure');
        resources.geometries.push(merged);
      } else {
        mesh = new T.InstancedMesh(geometry,material,transforms.length);
        transforms.forEach((transform,i)=>{mesh.setMatrixAt(i,transform);mesh.setColorAt(i,colours[i]);});
        mesh.computeBoundingSphere();
        resources.instances.push(mesh);
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
  return {add, finish};
}

function floor(group, contour, height, colour, material, resources, kind='paving') {
  const shape = new T.Shape(contour.map(([x,z]) => new T.Vector2(x,-z)));
  const geometry = new T.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI/2);
  const positions=geometry.getAttribute('position'), uv=geometry.getAttribute('uv');
  for(let i=0;i<positions.count;i++) uv.setXY(i,positions.getX(i)/4.2,positions.getZ(i)/4.2);
  const colours = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3);
  const tint = new T.Color(colour);
  for(let i=0;i<colours.count;i++) colours.setXYZ(i,tint.r,tint.g,tint.b);
  geometry.setAttribute('color',colours);
  const mesh = new T.Mesh(geometry,material);
  mesh.position.y = height;
  mesh.receiveShadow = true;
  walkSurface(mesh,kind);
  group.add(mesh);
  resources.geometries.push(geometry);
  return mesh;
}

function nameplate(group, file, w, h, x, y, z, yaw, resources) {
  // Mapless tests still exercise all of the structural geometry without a DOM.
  if (typeof document === 'undefined') return;
  const map = new T.TextureLoader().load(assets+file);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new T.MeshStandardMaterial({map, transparent:false, alphaTest:.32, roughness:.52, metalness:.13});
  const geometry = new T.PlaneGeometry(w,h);
  const mesh = new T.Mesh(geometry,material);
  mesh.position.set(x,y,z); mesh.rotation.y=yaw;
  group.add(mesh);
  resources.geometries.push(geometry);
  resources.materials.push(material);
  resources.letters.push(material);
  resources.maps.push(map);
}

function westGate(resources, mats) {
  const gate = new T.Group();
  gate.name = '上海电子信息职业技术学院 · 教学区西门';
  gate.position.set(wallCentre[0],0,wallCentre[1]);
  gate.rotation.y = wallAzimuth;
  const parts = registerParts(gate,resources);
  const slab = (x,y,z,w,h,d,c) => parts.add(mats.stone,x,y,z,w,h,d,c);
  // The two narrow piers continue above the lower inscription wall. The opening
  // between the 1.18 m top beam and the wall is deliberately transparent.
  slab(0,1.36,0,32.4,2.54,.74,0xcac9c6);
  slab(0,.12,0,32.65,.24,.91,0x99968e);
  slab(0,4.77,0,24.5,1.02,.88,0xd7d7d3);
  for(const x of [-11.68,11.68]) slab(x,3.55,0,1.14,2.15,.84,0xd0d1ce);
  for(let i=-13;i<=13;i++) slab(i*1.19,1.4,.375,.018,2.45,.014,0x898b8a);
  for(const y of [.95,1.79]) slab(0,y,.375,32.4,.018,.014,0x8b8e90);
  for(let i=-10;i<=10;i++) slab(i*1.16,4.77,.445,.016,1.0,.008,0xa4a6a4);
  slab(0,.15,.97,31.95,.23,1.17,0xc1bbb0);
  slab(0,.28,1.0,31.67,.06,.96,0x443a2a);
  for(let i=0;i<148;i++){
    const x=-15.62+31.24*(i%74)/73;
    const phase=Math.sin(i*9.17);
    parts.add(mats.plant,x,.35+.04*phase,.81+(i<74?0:.34),.29,.16+.04*phase,.23,
      i%6===0?0x4d5b32:i%3===0?0xa63a41:0x82333c, i*.6,true);
  }
  for(let i=0;i<7;i++) parts.add(mats.marker,-13.5+i*4.5,.36,1.43,.19,.12,.14,0xdab879);
  // Forecourt vertices digitised on the school side of Wahong Highway.
  const corners=[[18364.4,33335.1],[18377.0,33331.6],[18385.8,33332.5],
    [18383.7,33343.4],[18378.0,33362.7],[18373.9,33365.0],[18368.8,33364.8]];
  const co=Math.cos(wallAzimuth), si=Math.sin(wallAzimuth);
  floor(gate,corners.map(([x,z])=>[(x-wallCentre[0])*co-(z-wallCentre[1])*si,
    (x-wallCentre[0])*si+(z-wallCentre[1])*co]),.09,0xdfddda,mats.plaza,resources);
  nameplate(gate,'west-gate-name.webp',21.7,1.25,0,1.50,.405,0,resources);
  parts.finish(mats.stone);
  return gate;
}

function library(resources,mats) {
  const group = new T.Group();
  group.name='奉贤校区 · 图文信息中心';
  group.position.set(libraryCentre[0],0,libraryCentre[1]);
  const parts=registerParts(group,resources);
  const wall=(x,y,z,w,h,d,c,a=0)=>parts.add(mats.stone,x,y,z,w,h,d,c,a);
  const glass=(x,y,z,w,h,d,c,a=0)=>parts.add(mats.glass,x,y,z,w,h,d,c,a);
  const front=libraryDoorAzimuth;
  const frontPoint=(u,v)=>[Math.cos(front)*u+Math.sin(front)*v,-Math.sin(front)*u+Math.cos(front)*v];
  const facade=(u,y,v,w,h,d,c,material=mats.stone)=>{
    const [x,z]=frontPoint(u,v);parts.add(material,x,y,z,w,h,d,c,front);
  };
  const radius=28.55;
  const roofRing=[];
  // Each bay carries two visibly separate horizontal window groups, with
  // four narrow lights framed in pale aluminium inside each group.
  const count=32, step=2*Math.PI/count;
  const bayWidth=2*radius*Math.tan(step/2);
  for(let i=0;i<count;i++){
    const a=i*step+front, sin=Math.sin(a), cos=Math.cos(a);
    const x=radius*sin,z=radius*cos;
    roofRing.push([radius*Math.sin(a-step/2)/Math.cos(step/2),radius*Math.cos(a-step/2)/Math.cos(step/2)]);
    wall(x,4.46,z,bayWidth+.03,8.85,.35,0xb9bec5,a);
    wall(x,8.93,z,bayWidth+.12,.19,.62,0xe0e0d9,a);
    if(i<=1||i>=count-1)continue;
    for(const y of [2.38,6.4]){
      const w=bayWidth*.72;
      wall(x+.205*sin,y,z+.205*cos,w+.16,2.16,.09,0xdde2e2,a);
      glass(x+.267*sin,y,z+.267*cos,w,1.96,.035,0x49606b,a);
      for(const u of [-.25,0,.25]){
        const xx=x+u*w*cos+.295*sin,zz=z-u*w*sin+.295*cos;
        wall(xx,y,zz,.065,1.97,.045,0xc6d2d0,a);
      }
      wall(x+.30*sin,y+.40,z+.30*cos,w,.065,.04,0xc6d2d0,a);
    }
  }
  resources.walls.push({height:9.04,ring:roofRing.map(([x,z])=>[x+libraryCentre[0],z+libraryCentre[1]])});
  floor(group,roofRing,9.04,0x565759,mats.surface,resources,'roof');
  // North-east service wing and the projecting southern spine, traced from
  // their roof plans. A separate height for each prevents a single disc cap.
  function annex(points,height){
    resources.walls.push({height,ring:points});
    const contour=points.map(([x,z])=>[x-libraryCentre[0],z-libraryCentre[1]]);
    for(let i=0;i<contour.length;i++) {
      const [x,z]=contour[i],[xx,zz]=contour[(i+1)%contour.length],dx=xx-x,dz=zz-z;
      wall((x+xx)/2,height/2,(z+zz)/2,Math.hypot(dx,dz)+.04,height,.23,0xbcc2c7,-Math.atan2(dz,dx));
    }
    floor(group,contour,height,0x57595d,mats.surface,resources,'roof');
  }
  annex([[18539.4,33426.0],[18551.7,33425.5],[18553.0,33438.5],[18543.1,33441.6]],8.4);
  annex([[18512.9,33482.7],[18533.8,33481.7],[18534.1,33501.2],[18525.9,33502.5],
    [18527.2,33524.8],[18516.0,33526.0]],6.5);
  for(const [x,z,len] of [[-17.1,10.1,20.6],[2.5,-11.2,13.8],[3.5,17.4,17.5],[11.7,-20,12.8]]){
    wall(x,9.33,z,1.42,.68,len,0xced1cf,-.05);
    glass(x,9.70,z,.99,.07,len-.25,0xa2b5ba,-.05);
  }
  // The broad glass portal sits between stone cheeks, on the north-west plaza.
  facade(0,5.57,28.0,18.05,11.14,1.6,0xaaaead);
  facade(0,5.10,28.84,9.05,9.92,.12,0x718992,mats.glass);
  facade(0,8.98,28.92,8.94,2.75,.08,0xbacbd0,mats.glass);
  // The recessed doors sit below the projecting canopy. Muted glass strips
  // and rails give the real entrance its fine human scale when approached.
  facade(0,1.60,28.93,7.2,3.12,.10,0x394d54,mats.glass);
  for(const u of [-1.70,0,1.70]) facade(u,1.40,29.05,.091,2.68,.09,0xb2bbbc);
  for(const u of [-.26,.26]) facade(u,1.30,29.12,.075,.55,.08,0xc0c6c6);
  for(const [y,c] of [[1.12,0xc3b677],[1.28,0xb1c6ba],[1.38,0xb45043]])
    facade(0,y,29.10,7.18,.065,.038,c);
  for(const side of [-1,1]){
    for(let i=0;i<4;i++){
      const u=side*(4.75+i*1.1);
      facade(u,5.48,28.94,1.055,10.94,.22,[0xbfc1bb,0xa9aaa4,0xc7c7bf,0xb5b8b5][i]);
    }
  }
  for(const y of [2.4,5.0,7.5,10.0]) facade(0,y,29.055,17.4,.029,.015,0x7f817e);
  for(let i=-3;i<=3;i++) facade(i*1.12,4.97,29.04,.065,9.85,.09,0xc3d0d2);
  for(let i=-3;i<3;i++) facade((i+.5)*1.12,6.08,29.075,1.04,2.76,.04,i%2?0xd8ac3e:0xe6b949);
  // Yellow panes in the photographed vestibule carry dark line drawings.
  // These small geometric remakes evoke books, linked components and waves.
  for(let column=0;column<6;column++){
    for(let row=0;row<2;row++){
      const u=(column-2.5)*1.12, y=5.41+row*1.20;
      if((column+row)%3===0){
        for(const du of [-.19,0,.19]) facade(u+du,y,29.112,.032,.37,.019,0x776739);
        for(const dy of [-.175,.175]) facade(u,y+dy,29.112,.40,.034,.019,0x776739);
      }else if((column+row)%3===1){
        facade(u,y,29.112,.31,.032,.019,0x776739);
        for(const du of [-.18,.18]) facade(u+du,y,29.112,.083,.15,.019,0x776739);
      }else{
        for(let k=0;k<5;k++)facade(u+(k-2)*.085,y+Math.sin(k*1.3)*.10,29.112,.087,.042,.019,0x776739);
      }
    }
  }
  for(const y of [10.72,10.94,11.16]) facade(0,y,28.89,18.42,.10,.77,0x879294);
  for(const u of [-3.75,3.75]) facade(u,1.95,29.23,.16,3.55,.28,0x909b99);
  facade(0,3.72,29.62,10.6,.22,2.75,0x9ba8aa);
  facade(0,.16,30.05,12.65,.24,2.16,0xb5b0a9);
  const [sx,sz]=frontPoint(0,29.14);
  nameplate(group,'library-name.webp',8.55,1.4,sx,8.85,sz,front,resources);
  parts.finish(mats.stone);
  return group;
}

export function createFengxianCampusGate(night=false) {
  const materials={
    stone:new T.MeshLambertMaterial({vertexColors:true}), glass:new T.MeshStandardMaterial({roughness:.36,metalness:.22}),
    plant:new T.MeshLambertMaterial(),marker:new T.MeshLambertMaterial(),
    surface:new T.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide}),
    plaza:new T.MeshLambertMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide}),
  };
  const resources={materials:Object.values(materials),geometries:[],instances:[],letters:[],maps:[],walls:[]};
  if (typeof document!=='undefined') {
    const paving=new T.TextureLoader().load('assets/streets/granite-paving.webp');
    paving.wrapS=paving.wrapT=T.RepeatWrapping;
    paving.colorSpace=T.SRGBColorSpace;
    paving.anisotropy=4;
    materials.plaza.map=paving;
    resources.maps.push(paving);
  }
  const group=new T.Group();
  group.name='奉贤校区西门与图文信息中心';
  group.add(westGate(resources,materials),library(resources,materials));
  group.userData.walls=resources.walls;
  group.userData.setNight=value=>{
    materials.marker.emissive.setHex(value?0x9a7136:0x000000);
    materials.glass.emissive.setHex(value?0x0c100e:0x000000);
    resources.letters.forEach(m=>m.emissive.setHex(value?0x383124:0x000000));
  };
  group.userData.setNight(night);
  group.userData.dispose=()=>{
    resources.instances.forEach(o=>o.dispose());
    resources.geometries.forEach(g=>g.dispose());
    resources.maps.forEach(t=>t.dispose());
    resources.materials.forEach(m=>m.dispose());
  };
  return group;
}
