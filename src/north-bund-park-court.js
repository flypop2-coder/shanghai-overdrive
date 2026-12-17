import * as T from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {mapAsset} from './course.js';
import {walkGrade,terrainHeight} from './north-bund-park-layout.js';
import {walkSurface} from './walk-surfaces.js';

// Coordinates follow the blue and ochre outdoor court wrapping the foot of the
// east stair. The circular stone map uses public-domain Natural Earth coasts.
export function addNauticalCourt(root,solid,glow,textured) {
  const ground=new Batch(),wall=new Batch(),light=new Batch(),disc=new Batch();
  const z0=-2577,z1=-2549;
  function axis(z){const t=(z-z0)/(z1-z0);return -198.4+2.9*Math.sin(t*Math.PI*2-.65)+1.15*Math.sin(t*8);}
  const at=(z,u,dy)=>[axis(z)+u,walkGrade(axis(z)+u,z)+dy,z];
  for(let z=z0;z<z1;z+=.5){
    const bands=[[-5.5,-3.1,'#456e94'],[-3.1,-.6,'#a28b5a'],[-.6,3.6,'#426d91'],[3.6,4.8,'#bd9953']];
    for(const [a,b,tone] of bands)
      ground.quad(at(z,a,.058),at(z+.5,a,.058),at(z+.5,b,.058),at(z,b,.058),linear(tone));
  }
  const pavement=meshInto(root,ground,solid);pavement.name='探索征途 · 蓝黄耐磨地坪';walkSurface(pavement);
  const cx=-195.0,cz=-2561.4;
  for(let i=0;i<64;i++){
    const vertex=k=>{const a=k*Math.PI/32,x=cx+3.6*Math.cos(a),z=cz+3.6*Math.sin(a);return [x,walkGrade(x,z)+.086,z];};
    const uv=k=>[.5+.5*Math.cos(k*Math.PI/32),.5-.5*Math.sin(k*Math.PI/32)];
    disc.tri([cx,walkGrade(cx,cz)+.086,cz],vertex(i+1),vertex(i),[1,1,1],[.5,.5],uv(i+1),uv(i));
  }
  const chart=new T.MeshStandardMaterial({color:0xb6b8b3,roughness:.88,side:T.DoubleSide});
  if(textured){chart.map=new T.TextureLoader().load(mapAsset('assets/streets/north-bund-nautical-map.webp'));
    chart.map.colorSpace=T.SRGBColorSpace;chart.map.anisotropy=4;root.userData.parkChart=chart.map;}
  const globe=meshInto(root,disc,chart);globe.name='嵌石世界航海图';globe.receiveShadow=true;walkSurface(globe);
  const panel=t=>{const z=-2561+t*13.5,x=-189.1+1.7*Math.sin(t*Math.PI);return {x,z,y:Math.max(walkGrade(x,z),terrainHeight(x,z))};};
  const border=(p,h)=>[p.x,p.y+h,p.z];
  const stripe=t=>.53+.22*Math.sin(t*5.2);
  for(let i=0;i<48;i++){
    const t=i/48,tt=(i+1)/48,a=panel(t),b=panel(tt),h=1.75+.2*Math.sin(5*t),hh=1.75+.2*Math.sin(5*tt);
    const h0=[0,stripe(t),stripe(t)+.10,h,h+.29],h1=[0,stripe(tt),stripe(tt)+.10,hh,hh+.29];
    for(let j=0;j<4;j++)wall.quad(border(a,h0[j]),border(a,h0[j+1]),border(b,h1[j+1]),border(b,h1[j]),
      linear(['#53768a','#4697b2','#d9d9cb','#497f91'][j]));
    light.quad(border({...a,x:a.x-.012},h),border({...a,x:a.x-.012},h+.025),border({...b,x:b.x-.012},hh+.025),border({...b,x:b.x-.012},hh),linear('#c0dde5'));
    wall.quad(border(a,h+.29),border({...a,x:a.x+.22},h+.29),border({...b,x:b.x+.22},hh+.29),border(b,hh+.29),linear('#678692'));
  }
  const board=meshInto(root,wall,solid);board.name='航海文化互动景墙';walkSurface(board,'barrier');
  meshInto(root,light,glow);
  const glass=new T.MeshStandardMaterial({color:0xa6bfc4,metalness:.28,roughness:.19,transparent:true,opacity:.46,depthWrite:false});
  for(let i=0;i<7;i++){
    const p=panel((i+.6)/7.1),radius=i%3===1?.41:.29;
    const shell=new T.Mesh(new T.SphereGeometry(radius,14,10,Math.PI/2,Math.PI),glass);
    shell.scale.x=.66;shell.rotation.y=-Math.PI/2;shell.position.set(p.x-.018,p.y+1.16,p.z);root.add(shell);
    const hull=new T.Mesh(new T.SphereGeometry(radius*.6,7,4),solid.clone());
    hull.material.vertexColors=false;hull.material.color.setHex(i%2?0x926747:0x82939a);
    hull.scale.set(.22,.26,1);hull.position.set(p.x-.07,p.y+1.14,p.z);root.add(hull);
  }
}
