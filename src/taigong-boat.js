import {BoxGeometry,Group,Mesh,MeshLambertMaterial} from 'three';
import {detailKit,pt,circle,edges,mix} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

// Approximation of a Shanghai double-ended Expo-class passenger ferry.
// Hull, collision and the two end gates share the same local +Z axis.
const navy=0x25394a,yellow=0xf9ae20,teal=0x237f87,white=0xf1ede0,dark=0x152129,steel=0x919799;
export const lower=1.36,upper=4.14;
const contour=[[0,4.8],[7,4.76],[10.4,4.48],[12.5,4.06],[13.4,3.7]];
const rim=contour.slice(1).reverse().map(([z,x])=>[x,-z]).concat(contour.map(([z,x])=>[x,z]));
const outline=rim.concat(rim.toReversed().map(([x,z])=>[-x,z]));
const rect=(a,b,c,d)=>[[a,b],[a,d],[c,d],[c,b]];
const step=z=>Math.max(0,Math.min(16,Math.ceil((z+3.2)/.35)));
const level=j=>lower+(upper-lower)*j/16;

export function cabinFloor(x,z,y){
  const w=Math.abs(x),l=Math.abs(z);
  if(w>4.11||l>12.94||w>3.36&&l>10.68)return null;
  if(x>2.03&&x<3.89&&z>=-3.2&&z<=2.4){
    if(x<2.31||x>3.68)return null;
    return level(step(z));
  }
  // Upper seating is arranged in rows beside the central aisle. Both
  // viewing balconies and the landings at both ends of the stair are clear.
  if(y>(lower+upper)/2){
    if(l<7.4&&w>3.73)return null;
    if(x<-1.04&&z> -6.3&&z<6.4)return null;
    if(x>1.03&&(z>4.34&&z<6.4||z< -4.61&&z> -6.3))return null;
  }else if(l<9.6&&w>3.16&&(x<0||z< -4.61||z>4.34))return null;
  return y>(lower+upper)/2?upper:lower;
}
function portLights(k){
  for(const side of [-1,1]){
    for(let n=-2;n<=2;n++)k.beam([side*1.41,n*3.65-.73],[side*1.41,n*3.65+.73],upper-.18,.13,.08,white);
    for(const y of [upper-.204,6.59]){
      for(const z of [-5.6,-2.8,0,2.8,5.6])
        k.floor(rect(1.32*side,z-.72,1.54*side,z+.72),y,0xffe3af,k.lights);
    }
    k.box([side*3.98,6.88],6.84,.21,.28,.29,navy);
    k.tube([side*3.98,6.88],[side*3.98,6.88],7.08,7.24,.122,side>0?0x56de9d:0xff5640,k.lights);
  }
}
function shell(k){
  const course=(d,h,e,H,col)=>{
    edges(outline,(a,b)=>{
      const P=(p,r,y)=>pt([p[0]*r,p[1]*r],y);
      k.solid.quad(P(a,d,h),P(b,d,h),P(b,e,H),P(a,e,H),linear(col));
    });
  };
  course(.86,-1.08,.975,.13,navy);
  course(.975,.13,1,1.07,yellow);
  course(1,1.07,1.008,1.27,dark);
  course(1.008,1.27,1,lower,steel);
  k.floor(outline,lower,0x909898,k.solid);
  for(const side of [-1,1]){
    for(let z=-9;z<9;z+=.53)k.beam([1.46*side,z],[1.46*side,z+.24],lower+.001,.084,.008,0xdca434);
    k.beam([1.6*side,-8.99],[1.6*side,9],lower+.001,.042,.008,white);
    for(const z of [-6,0,6])for(const sign of [-1,1])
      k.beam([side*.78+sign*.22,z-side*.4],[side*.78,z],lower+.002,.091,.007,0xf3e8c8);
  }
  course(.99,upper-.27,.99,upper-.09,white);
  course(.99,upper-.09,.99,upper,yellow);
  const decks=outline.map(([x,z])=>[x*.99,z*.99]);
  k.floor(decks,upper,0xb7794c,k.solid,[rect(2.04,-3.2,3.89,2.4)]);
  for(let j=-42;j<=42;j++){
    const z=j*.305,w=Math.abs(z)>10.46?3.67:4.37;
    if(z> -3.2&&z<2.4)k.beam([-w,z],[2.04,z],upper,.018,.006,0x784f38);
    else k.beam([-w,z],[w,z],upper,.018,.006,0x784f38);
  }
  for(const end of [-1,1]){
    for(const x of [-3.3,3.3]){
      k.tube([x,12.29*end],[x,12.29*end],lower,upper,.104,white);
      k.tube([x,12.29*end],[x,12.29*end],lower,lower+.7,.121,yellow);
    }
    for(const h of [upper+.28,upper+.52,upper+.77,upper+1.04])
      k.tube([-3.77,end*13.07],[3.77,end*13.07],h,h,h>5?.056:.021,steel);
    for(let j=-3;j<=3;j++)k.box([j*1.18,end*13.07],upper,.048,.06,1.05,steel);
    const life=circle([2.13,upper+.61],.355,20);
    edges(life,([x,y],[u,v],i)=>k.tube([x,end*12.92],[u,end*12.92],y,v,.081,i%5===0?white:0xe74621));
    k.beam([-2.86,end*10.8],[2.86,end*10.8],3.23,.11,.52,navy);
    k.sign([end*2.4,end*10.73],[-end*2.4,end*10.73],3.33,.29,2,0xffca71);
  }
  for(const side of [-1,1]){
    for(let i=1;i<rim.length;i++){
      const [X,Z]=rim[i-1],[x,z]=rim[i];
      const a=[side*X*.98,Z*.98],b=[side*x*.98,z*.98];
      k.beam(a,b,lower,.15,.58,yellow);
      for(let j=0;j<=3;j++){
        const u=mix(a,b,j/4);
        k.tube(u,u,lower+.56,upper-.21,.049,white);
        if(i<=2||i>=7)k.tube(u,u,upper,upper+1.08,.041,steel);
      }
      if(i<=2||i>=7){
        for(const h of [.17,.44,.71,1.06])k.tube(a,b,upper+h,upper+h,h===1.06?.054:.027,steel);
      }
      k.beam(a,b,lower+1.6,.074,.069,steel);
      k.beam(a,b,upper-.5,.172,.28,white);
      for(const x of [.23,.77]){
        const p=mix(a,b,x);
        k.beam([p[0],p[1]-.23],[p[0],p[1]+.23],upper-.84,.096,.18,0x1d3643);
      }
    }
    const x=side*4.22;
    for(let j=-5;j<=5;j++){
      const p=[x,j*1.44];
      k.tube(p,p,upper,6.75,.058,white);
      if(j<5){
        const q=[x,(j+1)*1.44];
        k.beam(p,q,upper,.16,.91,white);
        k.beam(p,q,upper+.72,.17,.21,teal);
        k.beam(p,q,upper+2.21,.15,.27,navy);
      }
    }
    k.beam([side*4.35,-7.5],[side*4.35,7.5],6.57,.22,.26,white);
    k.beam([side*4.36,-7.5],[side*4.36,7.5],6.78,.25,.11,yellow);
    k.beam([side*4.72,-3.26],[side*4.72,3.26],1.32,.22,.64,white);
    k.sign([side*4.86,side*2.32],[side*4.86,-side*2.32],1.42,.42,0,0x1f4983);
  }
  k.block([[-4.43,-7.72],[-4.43,7.62],[-3.77,8.21],[3.77,8.21],[4.43,7.62],
    [4.43,-7.72],[3.63,-8.03],[-3.63,-8.03]],6.67,.174,white);
  k.floor(rect(-4.39,-7.7,4.39,7.7),6.665,white,k.solid);
}
function saloon(k){
  for(let j=0;j<16;j++){
    const z=-3.2+j*.35;
    k.floor(rect(2.05,z,3.88,z+.35),level(j+1),0xa07a55,k.solid);
    k.face(k.solid,[2.05,z],[3.88,z],level(j),level(j+1)-level(j),0x554d45);
    k.beam([2.05,z],[3.88,z],level(j+1),.047,.014,yellow);
  }
  for(const x of [2.04,3.89]){
    k.tube([x,-3.2],[x,2.4],lower+1.1,upper+1.1,.045,steel);
    k.tube([x,-3.2],[x,2.4],lower,upper,.098,white);
    k.beam([x,-3.2],[x,2.4],upper,.069,.97,0xeee7cf);
    k.beam([x,-3.2],[x,2.4],upper+.97,.077,.047,0x7a4930);
    for(let j=0;j<=4;j++)k.box([x,-3.2+1.4*j],level(4*j),.059,.065,1.1,steel);
  }
  k.beam([2.04,-3.2],[3.89,-3.2],upper,.067,.97,white);
  for(const side of [-1,1]){
    for(let j=-9;j<=9;j++){
      const x=3.76*side,z=j*.94;
      if(side>0&&Math.abs(z)<4.92)continue;
      k.box([x,z],lower+.39,.67,.87,.135,teal);
      k.box([x+side*.285,z],lower+.47,.13,.87,.57,teal);
      k.box([x,z],lower,.112,.59,.39,steel);
    }
    for(let j=-5;j<=5;j++){
      if(side>0&&Math.abs(j)<5)continue;
      const z=j*1.14;
      for(let i=0;i<3;i++){
        const x=side*(1.56+i*.729);
        k.box([x,z],upper+.39,.694,.61,.133,0x14778a);
        k.box([x,z-.25],upper+.46,.69,.145,.592,0x2c7987);
        k.box([x,z],upper,.071,.32,.46,steel);
      }
    }
  }
  const cab=[[-2.54,1.91],[-2.54,5.83],[-1.92,6.37],[1.92,6.37],[2.54,5.83],[2.54,1.91]];
  k.block(cab,6.85,.73,white);
  k.block(cab,7.58,1.03,navy);
  k.beam([-1.76,6.5],[1.76,6.5],6.88,.12,.66,0x244680);
  k.sign([-1.46,6.576],[1.46,6.576],7.01,.41,1,0xffe39b);
  k.block(cab,8.61,.23,white);
  edges(cab,(a,b)=>{
    k.beam(a,b,8.64,.53,.18,white);
    for(const t of [0,.5])k.box(mix(a,b,t),7.58,.089,.083,1.03,steel);
  });
  for(let j=0;j<4;j++)k.box([j*1.62-2.46,-2.41],6.85,1.34,2.62,.52,0xc4c7c8);
  k.tube([0,2.4],[0,2.4],8.81,11.34,.058,white);
  k.tube([0,2.4],[0,2.4],11.3,11.55,.095,0xffe5b0,k.lights);
  for(const side of [-1,1]){
    const r=circle([side*2.22,1.02],.388,16);
    edges(r,([x,z],[a,b],i)=>k.tube([x,z],[a,b],6.98,6.98,.065,i%4===1?white:0xf04c1e));
    k.box([side*2.3,-5.96],6.904,1.66,1.27,.32,0xb5bdb6);
    k.tube([side*3.59,-7.92],[side*3.59,-7.92],upper,6.68,.075,steel);
    for(const z of [-6.25,6.25]){
      k.beam([side*.91,z],[side*3.87,z],6.39,.15,.19,0xbac1be);
      k.face(k.lights,[side*.98,z+.096],[side*3.79,z+.096],6.43,.075,0xffe6b5);
    }
  }
  k.beam([-1.14,2.4],[1.14,2.4],9.14,.32,.21,white);
  portLights(k);
}
// Evaluate the saloon light pools in the moving hull frame. This keeps all
// cabin lamps local to the ferry and avoids extra scene lights on mobile.
function cabinLamps(model){
  const evening={value:0};
  for(const label of ['檐口、屋顶与滨江栏杆','门窗、挑檐、灯柱与沿街小品']){
    const mat=model.group.getObjectByName(label).material;
    mat.onBeforeCompile=shader=>{
      shader.uniforms.ferryNight=evening;
      shader.vertexShader='varying vec3 ferryPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          ferryPosition=(instanceMatrix*vec4(position,1.)).xyz;
        #else
          ferryPosition=position;
        #endif`);
      shader.fragmentShader='varying vec3 ferryPosition;uniform float ferryNight;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(ferryNight>.5){
          vec3 p=abs(ferryPosition);
          float indoors=1.-smoothstep(6.1,mix(11.9,8.7,step(4.1,p.y)),p.z);
          float glow=(.41+.06*cos(2.25*p.z))*(1.-.46*smoothstep(1.8,4.6,p.x));
          float level=.056+glow*indoors*step(1.28,p.y)*(1.-smoothstep(6.54,6.74,p.y));
          level+=.11*exp(-abs(p.y-.61)*2.7)+.055*step(4.,p.y);
          totalEmissiveRadiance+=level*vec3(1.,.8,.58)*diffuseColor.rgb;
        }`);
    };
    mat.customProgramCacheKey=()=>'taigong-saloon';
  }
  const set=model.setNight;
  model.setNight=v=>{set(v);evening.value=Number(!!v);};
}
export function ferryModel(){
  const k=detailKit(['上海轮渡','泰公线','泰公线　公平路　⇄　泰同栈']);
  shell(k);saloon(k);
  const model=k.finish(false,false),{group}=model;
  cabinLamps(model);
  group.name='上海轮渡 · 泰公线';
  group.userData.vesselLength=26.8;
  group.userData.vesselType='taigong';
  group.traverse(o=>{delete o.userData.flightStructure;});
  const bar=new MeshLambertMaterial({color:yellow}),box=new BoxGeometry();
  const gates=[-1,1].map(sign=>{
    const gate=new Group();gate.position.set(0,lower,13.29*sign);
    for(const dy of [.29,.89]){
      const m=new Mesh(box,bar);m.scale.set(6.42,.085,.09);m.position.y=dy;gate.add(m);
    }
    group.add(gate);return gate;
  });
  const release=model.release;
  model.release=()=>{for(const g of gates)g.removeFromParent();bar.dispose();box.dispose();release();};
  model.openGate=end=>{gates[0].visible=end!==-1;gates[1].visible=end!==1;};
  return model;
}
