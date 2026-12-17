import { BoxGeometry, Color, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';

// Coordinates are relative to the waterline and bow (+Z) of each shipped hull.
// Box slots are on a one-high tier; adding a unit engages the four ISO corners.
const slots = {
  launch: ['case', [[-2.55,1.78,-19.1],[-3.03,1.82,-18.45]]],
  cruise: ['case', [[-3.6,1.535,-27.8],[-3.6,1.54,-26.8],[-4.37,1.535,-27.8],[-4.37,1.54,-26.8]]],
  yacht: ['case', [[-2.85,2.09,-12.6],[-2.89,2.09,-11.94]]],
  'cargo-bulk': ['pallet', [[-2.45,1.93,-11.8],[-2.45,1.93,-9.75],[2.45,1.93,-11.8],
    [2.45,1.93,-9.75],[-2.45,1.93,-4.5],[2.45,1.93,-4.5]]],
  'cargo-container': ['container', [[2.57,4.437,-14.15],[-2.57,4.437,-7.96],[2.57,4.437,10.61],
    [-2.57,4.437,10.61],[-2.57,4.437,16.8],[0,4.437,16.8]]],
  'cargo-cement': ['pallet', [[1.59,1.57,26.0],[-1.59,1.57,26.0]]],
  'cargo-pusher': ['pallet', [[-3.55,1.40,-14.6],[-1.94,1.40,-14.6],[-3.55,1.40,-13.1],
    [-1.94,1.40,-13.1],[1.75,1.40,-14.6],[1.75,1.40,-13.1]]],
};
const dimensions = {case:[.44,.76,.38],pallet:[1.20,1.05,1.00],container:[2.438,2.591,6.058]};

// [x, sole level, z, yaw in radians, pose]. Seated hips are above the
// upholstery; stand locations are clear of cargo, stairs and aircraft pads.
const pi=Math.PI;
const passengers = {
  launch:[[-2.85,2.20,15.5,-.96,0],[2.85,1.77,-19.75,1.55,0]],
  cruise:[[2.95,10.26,-7.19,0,1],[-3.86,10.26,-8.1,-pi/2,1],[-3.35,1.61,-9.33,0,1],
    [3.35,1.61,3.87,0,1],[3.32,9.64,-21.92,-pi/2,0],[-3.2,7.35,-23.5,pi,0]],
  yacht:[[-.87,7.49,1.10,pi,2],[.98,2.21,-15.67,pi/2,1],[-1.13,4.94,-12.59,-pi/2,1],
    [-1.90,2.3,-6.2,-pi/2,1],[-2.98,2.055,-17.55,.9,0]],
  'cargo-bulk':[[4.50,1.34,-11.4,pi/2,0],[-4.51,1.33,6.4,-pi/2,0]],
  'cargo-container':[[-4.48,1.91,-9,-pi/2,0],[4.48,1.93,-13,pi/2,0]],
  'cargo-cement':[[-4.46,1.47,-16.6,.75,0],[-1.62,6.74,-5,-pi/2,0]],
  'cargo-pusher':[[3.15,1.4,-13.4,-1.4,0],[-.5,1.4,-15.4,-pi,0]],
};

const seated={
  hipAboveOrigin:.60, headroom:2.2, floorHeight:0,
  feet:[[-.14,.005,-.48],[.14,.005,-.52]],
  grips:[[-.16,.68,-.28],[.15,.69,-.31]],
};
const atHelm={...seated,grips:[[-.13,.92,-.50],[.14,.94,-.51]]};
const outfits=[{gender:'male',outfit:'sport'},{gender:'female',outfit:'street'},
  {gender:'male',outfit:'street'},{gender:'female',outfit:'sport'}];
let box, material, meshes=0;
const frame=new Object3D(), tone=new Color();

function fittings(type,i) {
  const parts=[];
  const add=(x,y,z,w,h,d,color)=>parts.push([x,y,z,w,h,d,color]);
  if(type==='case'){
    const shell=[0x33555f,0x7c544f,0xb1a083,0x3c414b][i%4];
    add(0,.36,0,.44,.60,.32,shell);
    for(const side of [-1,1]){
      for(const end of [-1,1]) add(side*.168,.042,end*.11,.065,.082,.072,0x26292b);
      add(side*.091,.691,0,.016,.089,.021,0xa7acac);
      for(let j=-2;j<=2;j++) add(j*.072,.35,side*.165,.019,.50,.014,shell);
    }
    add(0,.732,0,.198,.031,.036,0x323a3d);
    add(0,.35,.174,.105,.091,.007,0xd4c0a0);
  } else if(type==='pallet'){
    for(const x of [-.47,0,.47]){
      add(x,.031,0,.16,.062,1,0x936e50);
      for(const z of [-.40,0,.40]) add(x,.091,z,.15,.062,.15,0xab8662);
    }
    for(let j=0;j<6;j++) add(0,.133,-.43+j*.172,1.20,.054,.145,0xb09269);
    for(let b=0;b<4;b++){
      const x=(b%2-.5)*.552,z=(Math.floor(b/2)-.5)*.454;
      for(let level=0;level<2;level++){
        const y=.37+level*.428;
        add(x,y,z,.544,.42,.443,(level+b+i)%3===0?0x98744e:0xb39062);
        add(x,y+.211,z,.045,.005,.443,0xc5aa80);
        add(x+.105,y+.09,z+Math.sign(z)*.222,.118,.081,.008,0xd9d4bd);
      }
    }
    for(const x of [-.38,.38]){
      add(x,1.012,0,.041,.014,.92,0x44605b);
      for(const z of [-.456,.456])add(x,.58,z,.041,.86,.012,0x44605b);
    }
  } else {
    const paint=[0x526e76,0x904f40,0x627260,0xa58d6c,0x817167,0x55585d][i%6];
    add(0,1.296,0,2.402,2.55,6.00,paint);
    for(const side of [-1,1]){
      for(let rib=0;rib<19;rib++) add(side*1.208,1.30,-2.72+.302*rib,.022,2.30,.094,paint);
      for(const end of [-1,1]){
        add(side*1.164,1.30,end*2.997,.095,2.55,.06,paint);
        for(const y of [.067,2.524])add(side*1.148,y,end*2.951,.139,.134,.156,0x5d605a);
      }
      add(side*.596,1.29,3.013,1.154,2.40,.028,paint);
      for(const x of [.27,.88]){
        add(side*x,1.30,3.035,.033,2.29,.032,0xb0ada0);
        add(side*x+.053,.95,3.043,.14,.045,.026,0x686b66);
      }
    }
    add(-.83,1.88,3.034,.24,.11,.014,0xc5bfac);
  }
  return parts;
}

export function createVesselPayload(boatGroup,kind,boatIndex=0) {
  const [type,positions]=slots[kind] ?? ['case',[]];
  const [w,h,d]=dimensions[type], capacity=positions.length;
  const items=positions.map(([x,y,z],i)=>({x,y,z,parts:fittings(type,i+boatIndex),loaded:false}));
  const manifest=[];
  const people=new Group();people.name='随船乘客与船员';people.visible=false;
  boatGroup.add(people);
  let cargo,loading,closed=false,retryAt=0;
  const occupants=[];

  function overlaps(item,x,y,z,radius,height){
    if(y>=item.y+h || y+height<=item.y) return false;
    const dx=Math.max(0,Math.abs(x-item.x)-w/2), dz=Math.max(0,Math.abs(z-item.z)-d/2);
    return dx*dx+dz*dz<=radius*radius;
  }
  function renderCargo(){
    if(!cargo && !manifest.length)return;
    if(!cargo){
      box??=new BoxGeometry(1,1,1);
      material??=new MeshStandardMaterial({roughness:.78,metalness:.11});
      cargo=new InstancedMesh(box,material,items.reduce((sum,it)=>sum+it.parts.length,0));
      cargo.name=type==='container'?'系固的二层集装箱':type==='case'?'乘客行李':'系固托盘货物';
      meshes++;boatGroup.add(cargo);
    }
    let n=0;
    for(const item of manifest){
      for(const [x,y,z,sx,sy,sz,color] of item.parts){
        frame.position.set(item.x+x,item.y+y,item.z+z);
        frame.scale.set(sx,sy,sz);
        frame.updateMatrix();
        cargo.setMatrixAt(n,frame.matrix);
        cargo.setColorAt(n++,tone.setHex(color));
      }
    }
    cargo.count=n;cargo.visible=n>0;
    cargo.instanceMatrix.needsUpdate=true;
    if(cargo.instanceColor)cargo.instanceColor.needsUpdate=true;
    cargo.computeBoundingSphere();
  }
  function changeCargo(delta,actorLocal){
    if(closed || !Number.isFinite(delta))return 0;
    const before=manifest.length, target=Math.max(0,Math.min(capacity,before+Math.trunc(delta)));
    if(target<before){
      for(const item of manifest.splice(target)) item.loaded=false;
    } else {
      for(const item of items){
        if(manifest.length===target)break;
        if(item.loaded || actorLocal&&overlaps(item,actorLocal.x,actorLocal.y,actorLocal.z,.32,1.82))continue;
        manifest.push(item);item.loaded=true;
      }
    }
    if(before!==manifest.length)renderCargo();
    return manifest.length-before;
  }
  async function loadPeople(){
    const {createBakedPerson}=await import('./driver-avatar.js');
    const poses=passengers[kind]??[];
    const results=await Promise.allSettled(poses.map(async ([x,y,z,yaw,pose],i)=>{
      const outfit=outfits[(kind.startsWith('cargo')? (i+boatIndex)%2*2 : i+boatIndex)%outfits.length];
      const actor=await createBakedPerson(pose===2?atHelm:pose===1?seated:{},outfit,Number(pose!==0));
      if(closed){actor.dispose();return;}
      const mesh=actor.root;
      mesh.name=pose===2?'游艇驾驶员':kind.startsWith('cargo')?'值班船员':'随船乘客';
      mesh.position.set(x,y,z);mesh.rotation.y=yaw;
      if(!pose)mesh.scale.setScalar(.94+.024*((i+boatIndex)%4));
      people.add(mesh);occupants.push(actor);
    }));
    if(!closed && results.some(result=>result.status==='rejected')){
      // Keep a successfully loaded partial group. Transient total failures retry later.
      if(!occupants.length)throw Error('船上人物暂未载入');
    }
  }
  changeCargo(capacity ? 1+boatIndex%Math.max(1,capacity-1):0);
  return {
    capacity, changeCargo, cargoCount:()=>manifest.length,
    cargoAt:(x,y,z,radius=.24,height=1.8)=>manifest.some(item=>overlaps(item,x,y,z,radius,height)),
    setNear(near){
      if(closed)return;
      people.visible=near;
      if(near && !loading && !occupants.length && typeof document!=='undefined' && performance.now()>=retryAt){
        loading=loadPeople().catch(()=>{retryAt=performance.now()+12000;}).finally(()=>{loading=null;});
      }
    },
    dispose(){
      if(closed)return;
      closed=true;people.removeFromParent();
      for(const actor of occupants)actor.dispose();
      if(cargo){
        cargo.removeFromParent();cargo.dispose();
        if(!--meshes){box.dispose();material.dispose();box=null;material=null;}
      }
    },
  };
}
