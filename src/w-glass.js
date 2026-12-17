import {DoubleSide,MeshStandardMaterial,ShapeUtils,Vector2} from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {edges,pt} from './pujiang-detail.js';
import {hotelKerb,letterAt as f,plinth} from './w-drive.js';

const bronze=0x876a49,steel=0x858a91;
const width=4.209,height=3.313,base=.619;
const stroke=[[-.5,1],[-.355,1],[-.211,.295],[-.049,.896],[.049,.896],[.211,.295],[.355,1],
  [.5,1],[.282,0],[.153,0],[0,.586],[-.153,0],[-.282,0]].map(([x,y])=>[x*width,base+y*height]);

function pedestal({k,lamp,wall}){
  const edge=plinth(1);
  k.block(plinth(.981),.094,.091,0xffca77,lamp);
  k.block(edge,.18,.099,0x292b30);
  const inset=plinth(.945);
  edges(edge,(a,b,j)=>{
    const next=(j+1)%edge.length;
    k.solid.quad(pt(a,.276),pt(b,.276),pt(inset[next],.331),pt(inset[j],.331),linear(0x505257));
    wall(a,b,.086,.563);
  });
  let last=inset,h=.331;
  for(const [size,H]of [[.795,.445],[.655,.535],[.472,base]]){
    const row=plinth(size);
    edges(last,(a,b,j)=>k.solid.quad(pt(a,h),pt(b,h),pt(row[(j+1)%row.length],H),pt(row[j],H),
      linear(j%11===1?0x404254:0x373945)));
    last=row;h=H;
  }
  k.floor(last,base,0x343748,k.solid);
  for(const s of [-1,1]){
    const p=f(s*.916,-.229),q=f(s*.916,.229);
    k.beam(p,q,base,.697,.026,steel);
    wall(f(s*.925,-.2),f(s*.925,.2),.465,2.932);
  }
}

// The front and rear panes share a single folded outline. Thin metal
// reveals cross the thickness of the glass at every outside corner.
function letter({k},glass){
  const faces=ShapeUtils.triangulateShape(stroke.map(q=>new Vector2(...q)),[]);
  const vert=(i,d)=>pt(f(stroke[i][0],d),stroke[i][1]);
  for(const side of [-1,1]){
    const v=i=>vert(i,side*.182);
    for(const [a,b,c]of faces)glass.tri(v(a),v(b),v(c));
    edges(stroke,([x,h],[X,H])=>{
      k.tube(f(x,.184*side),f(X,.184*side),h,H,.017,steel,k.solid,5);
      k.tube(f(x,-.193),f(x,.193),h,h,.021,bronze,k.solid,5);
    });
  }
  for(let i=0;i<stroke.length;i++){
    const j=(i+1)%stroke.length;
    glass.quad(vert(i,-.182),vert(j,-.182),vert(j,.182),vert(i,.182),linear(0x768da9));
  }
}

const glassLight=`
  vec2 cell=vec2(7.263*uvW.x,6.679*frontW.y)+vec2(.39,.077);
  vec2 d=fract(cell),a=abs(d-.5);
  float seam=1.-smoothstep(.446,.498,max(a.x,a.y));
  float split=step(d.x,d.y);
  float tint=fract(sin(dot(floor(cell),vec2(97.76,45.73))+split)*32737.63);
  vec2 reflection=reflect(normalize(frontW-cameraPosition),inverseTransformDirection(normal,viewMatrix)).xz;
  float ray=pow(abs(cos(dot(reflection,vec2(6.17,8.3))+.697*tint)),8.);
  float shine=.73+.499*tint+.181*ray;
  float fade=1.-smoothstep(.14,.91,fwidth(cell.x)+fwidth(cell.y));
  float frame=mix(.89,seam,fade);
  diffuseColor.rgb*=mix(vec3(.209,.3,.385),vec3(.817,.881,.976),frame)*shine;
  totalEmissiveRadiance+=diffuseColor.rgb*.27+glassTint*shine*frame*(.16+1.24*isNight);
`;

const paving=`
  vec2 grid=mat2(.87721,.48010,-.48010,.87721)*(frontW.xz+vec2(436.8,2767.7));
  vec2 tile=grid/vec2(.861,.483);
  float variation=fract(sin(dot(floor(tile),vec2(33.57,28.71)))*5514.);
  vec2 seam=abs(fract(tile+.5)-.5);
  float line=smoothstep(.002,.009+min(.24,fwidth(tile.x)*.29),min(seam.x,seam.y));
  diffuseColor.rgb*=(.88+.163*variation)*(.78+.22*line);
  vec2 v=mat2(.96,-.28,.28,.96)*(cameraPosition.xz-centreW);
  float delta=v.y-uvW.y;
  float t=uvW.y/(abs(delta)>.02?delta:.02);
  float h=(t*(cameraPosition.y-frontW.y)+frontW.y-.619)/3.313;
  float x=abs(uvW.x+t*(uvW.x-v.x))/4.209;
  float diag=min(abs(x-.216-h*.218),abs(x-.216+h*.232)+max(0.,h-.853));
  float reflection=exp(-diag*12.)*smoothstep(-.28,.15,h)*(1.-smoothstep(.87,1.28,h))*step(.0,t);
  float radius=length(uvW);
  float pool=exp(-radius*.32);
  float distanceToGlass=min(abs(grid.y-40.9+.296*(40.-grid.x)),
    abs(grid.x-37.8-.113*(74.-grid.y)));
  float wash=exp(-.212*distanceToGlass)*smoothstep(22.,36.,grid.x);
  vec3 tungsten=vec3(.99,.686,.381);
  totalEmissiveRadiance+=isNight*(.048*diffuseColor.rgb+glassTint*(.34*pool+.381*reflection)
    +tungsten*(.065*wash+.051*exp(-abs(radius-2.55))));
`;

// The projected letter in the stone changes with both the camera and
// the sign. Light colours and the cycle are an interpretation of the
// photographs, not a recording of the hotel's actual controller.
export function hotelGlass(ctx){
  const {k}=ctx,panes=new Batch(),lane=new Batch();
  pedestal(ctx);
  letter(ctx,panes);
  k.floor(hotelKerb,.088,0x66676b,lane);
  const centre={value:new Vector2(...f(0,0))},night={value:0},time={value:0};
  const layers=[];
  function add(batch,name,finish,roughness,metalness){
    const m=new MeshStandardMaterial({side:DoubleSide,vertexColors:true,roughness,metalness});
    const mesh=meshInto(k.group,batch,m);
    mesh.receiveShadow=true;mesh.name=name;
    if(batch===lane)mesh.userData.walkSurface='paving';
    else mesh.userData.flightStructure=true;
    layers.push(m);
    m.customProgramCacheKey=()=>batch===lane?'w-lane':'w-pane';
    m.onBeforeCompile=s=>{
      s.uniforms.centreW=centre;s.uniforms.isNight=night;s.uniforms.wPhase=time;
      s.vertexShader='varying vec3 frontW;\n'+s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nfrontW=position;');
      s.fragmentShader='varying vec3 frontW;uniform vec2 centreW;uniform float isNight;uniform float wPhase;\n'+
        s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        vec2 uvW=mat2(.96,-.28,.28,.96)*(frontW.xz-centreW);
        float phase=wPhase+.23*uvW.x;
        vec3 glassTint=mix(vec3(.385,.702,1.),vec3(.763,.148,.628),smoothstep(.23,.989,sin(phase)));
        glassTint=mix(glassTint,vec3(.137,.919,.964),smoothstep(.43,1.,-cos(phase)));
        `+finish);
    };
    mesh.onBeforeRender=()=>{time.value=performance.now()*.000147%(2*Math.PI);};
  }
  add(panes,'旅顺路 · 切面玻璃 W',glassLight,.183,.36);
  add(lane,'旅顺路 · 落客区石材铺装',paving,.642,.087);
  return model=>{
    const set=model.setNight,release=model.release;
    model.setNight=value=>{set(value);night.value=Number(!!value);};
    model.release=()=>{for(const m of layers)m.dispose();release();};
  };
}
