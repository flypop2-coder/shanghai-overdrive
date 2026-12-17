import {BufferAttribute,Color,Vector3} from 'three';
import {finishFace} from './portrait-finish.js';

// Muted city layers, washes of denim and a few bright accents. Upper/lower
// colours are independent of the skin, socks, leather goods and shoes.
export const streetLooks=[
  [0x323338,0x60748c],[0xb78c91,0x41465a],[0xb0b2a0,0x343b3e],
  [0x42516b,0xb6ac98],[0xe6ddcf,0x485871],[0x81384a,0x39383d],
  [0x363733,0x262934],[0x70634e,0x8c9ba8],[0xd6cec0,0x3e526c],
  [0x414f47,0x9b8a74],[0xb5bdce,0x4d4142],[0x9e4d34,0x343943],
];
const cuts=[
  [.06,-.02,.04],[-.04,.075,.025],[.022,.025,.105],
  [.083,.088,.17],[-.036,-.07,-.075],[.014,.05,-.02],
  [.09,.026,.09],[-.02,.09,.12],[.048,-.016,-.017],
  [-.065,.015,-.048],[.03,.066,.002],[.06,.01,.065],
];
// Eye height, nasal tip and half the distance between the pupils in metres.
// These six atlases use different head origins and have no separate skin map.
const faces={
  'harbor-denim':[1.662,.171,.0314], 'blue-shirt':[1.643,.169,.0314],
  'olive-jacket':[1.679,.173,.0317], 'gallery-skirt':[1.600,.163,.031],
  'plum-dress':[1.562,.159,.0307], 'city-trench':[1.588,.162,.031],
};
const undertones=[0xd89f82,0xe8b194,0xc58c71,0xe5ae8a,0xdcb49a,0xb87c62];

function streetFace(shader,id,index) {
  const [height,tip,spacing]=faces[id],i=(index*7+Object.keys(faces).indexOf(id)*3)%12;
  const tint=new Color(undertones[i%undertones.length]).multiplyScalar(1/.91);
  tint.g/=.65;tint.b/=.48;
  shader.uniforms.streetEye={value:new Vector3(height,tip,spacing)};
  shader.uniforms.streetSkin={value:tint};
  shader.uniforms.features={value:new Vector3(Math.cos(1.67*i),Math.sin(2.76*i),Math.cos(3.74*i))};
  shader.vertexShader='uniform vec3 streetEye, features;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>',`
    #include <morphtarget_vertex>
    if(position.y>streetEye.x-.147){
      float u=abs(position.x),v=position.y-streetEye.x;
      float front=smoothstep(streetEye.y-.116,streetEye.y-.047,position.z);
      float jaw=1.-smoothstep(.006,.062,abs(v+.086));
      float cheek=1.-smoothstep(.003,.058,abs(v+.029));
      float eye=1.-smoothstep(.005,.028,length(vec2(u-streetEye.z,v)));
      float mouth=(1.-smoothstep(.003,.028,abs(v+.071)))*smoothstep(.008,.025,u)*(1.-smoothstep(.025,.041,u));
      transformed.x+=position.x*front*(.116*jaw*features.x+.068*cheek*features.y+.092*eye*features.z);
      transformed.y+=front*(.005*jaw*features.y+.002*mouth*(features.z+.34)+.0016*eye*features.x);
      transformed.z+=front*(.0045*jaw*features.z+.005*cheek*features.y-.003*eye*features.z);
    }`);
  shader.fragmentShader='uniform vec3 streetEye, streetSkin;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    vec3 p=clothBind.xyz-vec3(0.,streetEye.x,streetEye.y);
    float warmth=(natural.r-natural.b)/max(.025,natural.r);
    float notCloth=1.-max(upper,lower);
    float skin=notCloth*smoothstep(.065,.29,warmth)*smoothstep(.034,.135,lum);
    diffuseColor.rgb*=mix(vec3(1.),streetSkin,skin*.84);
    float face=smoothstep(-.085,-.050,p.z)*(1.-smoothstep(.8,1.12,length(p.xy/vec2(.083,.111))));
    float nearDetail=1.-smoothstep(5.,17.,vViewPosition.z);
    if(face*nearDetail>.002){
      vec2 coord=vec2(abs(p.x),p.y);
      vec2 socket=coord-vec2(streetEye.z,0.);
      float underBrow=1.-smoothstep(.005,.025,length(socket*vec2(.79,1.25)));
      float cheeks=1.-smoothstep(.003,.027,length(coord-vec2(.044,-.027)));
      float chin=1.-smoothstep(.0,.010,length((coord-vec2(0.,-.081))*vec2(.48,1.)));
      vec3 light=vec3(.022,-.105,-.074)*cheeks-underBrow*vec3(.23,.265,.24)-.19*chin;
      float blend=face*nearDetail;
      diffuseColor.rgb*=1.+light*blend*skin;
      vec2 iris=socket/.0051;
      float opening=(1.-smoothstep(.68,1.01,length(iris*vec2(.43,1.23))))*(1.-smoothstep(-.013,-.005,p.z));
      vec3 dark=mix(vec3(.005,.004,.003),vec3(.068,.033,.014),smoothstep(.36,.71,length(iris)));
      float limbus=1.-smoothstep(.85,1.12,length(iris));
      diffuseColor.rgb=mix(diffuseColor.rgb,dark,.93*limbus*opening*blend);
      vec2 lightPosition=vec2(-.28*sign(p.x),.24);
      diffuseColor.rgb+=.49*blend*opening*(1.-smoothstep(.056,.22,length(iris-lightPosition)));
    }`);
}

// World-space widths vary by skeleton. All LODs of the same scan share
// attributes, including the clothing mask. Never infer skin from brightness.
export function prepareStreetMesh(node,file){
  const g=node.geometry, id=file.replace(/\.glb$/,'');
  const {uv,_garment}=g.attributes;
  if(_garment)g.setAttribute('_showCloth',_garment);
  else {
    const mask=new Uint8Array(uv.count);
    for(let i=0;i<mask.length;i++)if(uv.getY(i)>.5){
      const u=uv.getX(i);
      mask[i]=u<.375?1:u<.75&&id!=='plum-dress'?2:0;
    }
    g.setAttribute('_showCloth',new BufferAttribute(mask,1));
  }
  const bones=node.skeleton.bones,bind=node.skeleton.boneInverses;
  const get=name=>new Vector3().setFromMatrixPosition(bind[bones.findIndex(b=>b.name===name)].clone().invert());
  const hips=get('Hips'),neck=get('Neck');
  node.material.userData.street={id,hip:hips.y,back:hips.z,neck:neck.y};
}

export function dressStreetShader(shader,material,index,festival){
  const {id,hip,back,neck}=material.userData.street;
  const [top,pants]=streetLooks[index],coat=/jacket|denim|trench/.test(id);
  const neutral=!festival&&index===0;
  shader.uniforms.streetTop={value:new Color(top)};
  shader.uniforms.streetBottom={value:new Color(pants)};
  shader.uniforms.streetCut={value:new Vector3(...cuts[index])};
  shader.uniforms.streetFrame={value:new Vector3(hip,1/(neck-hip),back)};
  // Suppress only the covered upper-leg skin. A deep stride can carry a
  // thigh through the looser skirt, especially after index decimation.
  shader.uniforms.streetHem={value:({'gallery-skirt':.575,'plum-dress':.517,'plaid-skirt':.568})[id]??0};
  shader.uniforms.streetFinish={value:new Vector3(coat?1:0,neutral?0:1,festival?(index===0?1:index===2?2:0):0)};
  shader.vertexShader=`attribute float _showCloth;
    uniform vec3 streetCut,streetFrame,streetFinish;
    varying vec4 clothBind;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    clothBind=vec4(position,_showCloth);
    float height=(position.y-streetFrame.x)*streetFrame.y;
    float rib=smoothstep(.16,.79,height)*(1.-smoothstep(.78,1.04,height));
    float belt=smoothstep(-.64,.02,height)*(1.-smoothstep(.09,.65,height));
    float spread=streetCut.x*rib+streetCut.y*belt;
    vec2 axis=position.xz-vec2(0.,streetFrame.z);
    float edge=1.-smoothstep(.19,.32,abs(axis.x));
    float materialZone=smoothstep(.38,.84,_showCloth);
    float drape=materialZone*streetFinish.x*(1.-smoothstep(.16,.27,abs(axis.x)));
    float waistEase=.035*drape*smoothstep(-.24,.1,height)*(1.-smoothstep(.48,.86,height));
    transformed.x+=axis.x*(spread*edge+waistEase);
    transformed.z+=axis.y*(streetCut.z*edge*(belt*.89+rib*.67)+waistEase);
    // Alter hem widths only on long denim. Protect soles, hands and sleeves.
    float fall=smoothstep(.105,.25,position.y)*(1.-smoothstep(.48,.76,position.y));
    float pleat=fall*streetFinish.x*smoothstep(1.55,1.9,_showCloth);
    transformed.x+=(position.x-sign(position.x)*.094)*pleat*(.058+streetCut.y*.58);
    transformed.z+=axis.y*pleat*.06;`);
  shader.fragmentShader=`varying vec4 clothBind; uniform vec3 streetTop,streetBottom,streetFinish,streetFrame;
    uniform float streetHem;
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float upper=1.-smoothstep(.18,.48,abs(clothBind.w-1.));
    float lower=1.-smoothstep(.18,.48,abs(clothBind.w-2.));
    if(streetHem>0. && clothBind.w<.15 && abs(clothBind.x)<.199 &&
       clothBind.y>streetHem && clothBind.y<streetFrame.x-.036) discard;
    float cloth=max(upper,lower)*streetFinish.y;
    vec3 natural=diffuseColor.rgb;
    float lum=dot(natural,vec3(.2126,.7152,.0722));
    // Re-dye without flattening seams, worn patches or pleats. In dark
    // jackets some fill is needed to show the weave at grazing angles.
    vec3 dye=mix(streetTop,streetBottom,lower);
    float lightness=sqrt(lum);
    float folds=lightness*(1.78-.43*lightness)+.083*smoothstep(.003,.04,lum);
    vec3 coloured=mix(natural,dye*folds,upper*.75+lower*.69);
    vec3 fabricPos=clothBind.xyz;
    float grain=dot(fabricPos,vec3(1650.,-2140.,1430.));
    float weave=cos(grain)*clamp(1.-fwidth(grain)*.3,0.,1.);
    coloured*=1.+.064*weave;
    if(streetFinish.z>1.5){
      vec2 lattice=abs(fract(fabricPos.xy*vec2(14.,13.))-.5);
      float line=1.-smoothstep(.018,.075,min(lattice.x,lattice.y));
      coloured*=1.-.23*line*upper;
    }else if(streetFinish.z>.5){
      vec2 motif=mix((fabricPos.xy-vec2(-.087,1.283))/vec2(.028,.045),
        (fabricPos.xy-vec2(-.125,.705))/vec2(.032,.054),lower);
      float width=.18+.19*pow(clamp(abs(motif.y),0.,1.),3.);
      float shape=min(max(abs(motif.x)-width,abs(motif.y)-1.),max(abs(motif.y-.22)-(.13+.18*pow(clamp(abs(motif.x),0.,1.),3.)),abs(motif.x)-.93));
      float aa=max(fwidth(shape),.045);
      coloured=mix(coloured,vec3(.63,.67,.71),(1.-smoothstep(-aa,aa,abs(shape)-.095))*smoothstep(.015,.065,fabricPos.z));
    }
    diffuseColor.rgb=mix(natural,coloured,cloth);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.89-.17*streetFinish.x*upper,cloth);`)
    .replace('#include <opaque_fragment>',`outgoingLight+=diffuseColor.rgb*(.086-.028*cloth);
      #include <opaque_fragment>`);
  if(faces[id])streetFace(shader,id,index);
  else finishFace(shader,id==='plaid-skirt'?'cropped-trousers':id);
}
export function streetKey(m){
  const id=m.userData.street.id;
  return 'street-2026-'+(/^(tied-knit|plaid-skirt|cropped-trousers)$/.test(id)?'iris':/^male-/.test(id)?'scan':'atlas');
}
