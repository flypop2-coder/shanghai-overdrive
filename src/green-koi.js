import {Box3,DoubleSide,Float32BufferAttribute,MeshLambertMaterial,Sphere,Vector3} from 'three';
import {Batch,linear} from './city-geometry.js';
import {circle,edges} from './pujiang-detail.js';

// Each shoal stays in an inscribed disc. The lake itself is opaque. Only
// the crests of the backs and fins break the surface at -0.23 m.
export const shoals=[
  [520,-1607,4.65],[596,-1590,6.2],[540,-1669,4.25],[603,-1596,7.7],
  [530,-1611,9.8],[575,-1605,4.1],[544,-1604,7.6],[557,-1646,13.5],
];
export function koi(model){
  const batch=new Batch(),params=[],school=[];
  let seed=160772;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  for(const [x,z,maxR] of shoals)for(let i=0;i<16;i++){
    const start=batch.p.length/3,scale=.63+.56*rand();
    const a=rand()*6.283,r=maxR*(.24+.74*rand()),speed=(.19+.23*rand())/r;
    const tone=[0xe77727,0xe9debe,0xd94219,0xf7c65e,0xd7c2a1][i%5];
    const skin=linear(tone),tail=linear(i%3?0xf7c997:0xb84c1d);
    const disc=circle([0,0],1,8);
    let back;
    for(const [u,w,h] of [[-.25,.013,.023],[-.14,.052,.065],[.04,.083,.105],[.15,.064,.071],[.22,.016,.014]]){
      const rim=disc.map(([p,q])=>[u,p*h,q*w]);
      if(back)edges(rim,(b,c,j)=>{
        const patch=i%3&&j%4===1&&u>0||i%4===1&&u===.15;
        batch.quad(back[j],back[(j+1)%8],c,b,patch?linear(0xcc4921):skin);
      });
      back=rim;
    }
    for(const side of [-1,1]){
      batch.tri([-.235,0,0],[-.374,.082*side,0],[-.33,0,0],tail);
      batch.tri([.069,.023,side*.061],[-.063,.008,side*.154],[-.032,0,side*.056],tail);
    }
    batch.tri([.034,.097,0],[-.123,.128,0],[-.162,.044,0],tail);
    for(let j=start;j<batch.p.length/3;j++){
      params.push(r,a,speed,scale);school.push(x,z);
    }
  }
  const phase={value:0};
  const material=new MeshLambertMaterial({side:DoubleSide,transparent:true,opacity:.79,depthWrite:false,vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.pondTime=phase;
    shader.vertexShader='uniform float pondTime;attribute vec4 orbit;attribute vec2 shoal;\n'+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        float a=orbit.y+pondTime*orbit.z;
        vec2 ray=vec2(cos(a),sin(a)),tangent=vec2(-ray.y,ray.x);
        objectNormal.xz=normal.x*tangent+normal.z*ray;`)
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float beat=pondTime*(6.1+3.*orbit.z)+orbit.y;
        float tail=.12*smoothstep(.03,.34,-position.x)*sin(beat+position.x*4.7);
        transformed.xz=shoal+ray*orbit.x+(position.x*tangent+ray*(position.z+tail))*orbit.w;
        transformed.y=position.y*orbit.w-.251+.024*cos(a*4.2);`);
  };
  const fish=batch.mesh(material);
  fish.geometry.setAttribute('orbit',new Float32BufferAttribute(params,4));
  fish.geometry.setAttribute('shoal',new Float32BufferAttribute(school,2));
  fish.geometry.boundingSphere=new Sphere(new Vector3(561,0,-1626),72);
  fish.geometry.boundingBox=new Box3(new Vector3(511,-.6,-1675),new Vector3(612,.1,-1581));
  fish.name='中心绿地 · 湖面锦鲤';
  fish.userData.visualSceneryOnly=true;
  fish.userData.excludeFromRiverReflection=true;
  fish.onBeforeRender=()=>phase.value=performance.now()*.001;
  model.group.add(fish);
  const release=model.release;
  model.release=()=>{material.dispose();release();};
  model.update=({x,z,y=0})=>{fish.visible=Math.abs(y)<45&&Math.hypot(x-561,z+1626)<119;};
}
