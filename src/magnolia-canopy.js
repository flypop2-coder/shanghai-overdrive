import * as T from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {pt} from './pujiang-detail.js';
import {arcade as f} from './magnolia-arcade-site.js';

const ivory=0xd5d1c3,steel=0x86837e,grey=0xb2b5b0;
const n=23,half=10,span=half*2;

// Both ends of the roof pull back towards the centre, producing the
// saddle-shaped leading edge seen from the north plaza. Interpolate
// the centreline first to keep the ribs on the actual curve of the street.
function roof(j,i,h=0){
  const v=(i-half)/half,top=1-v*v;
  const s=19.87+(86.919-19.87)*j/n+
    (10.62*Math.pow(1-j/n,4)-5.163*Math.pow(j/n,3))*top;
  const q=f.half(s);
  const level=16.73+.16*Math.sin(.154*s)+.407*top*q;
  return pt(f(s,v*(q+.113)),level+h);
}
export function barrel(ctx){
  const {k,lamp}=ctx,glass=new Batch(),tint=linear(0xacc7cc);
  const p=(j,i,h=0)=>roof(j,i,h);
  const bar=(a,b,r,color,batch=k.solid)=>{
    k.tube([a[0],a[2]],[b[0],b[2]],a[1],b[1],r,color,batch,4);
  };
  for(let j=0;j<=n;j++){
    for(let i=0;i<span;i++){
      const a=p(j,i),b=p(j,i+1);
      if(j<n){
        const c=p(j+1,i+1),d=p(j+1,i);
        glass.quad(a,b,c,d,tint);
        if(i%2===0)bar(a,d,.036,grey);
        if((i+j)%2===0){
          bar(p(j,i,-.117),p(j+1,i+1,-.117),.067,ivory);
          bar(p(j,i+1,-.117),p(j+1,i,-.117),.063,grey);
        }
      }
      const strong=j===0||j===n;
      bar(a,b,strong?.224:.082,ivory);
      if(strong||j%4===0){
        k.solid.quad(a,b,p(j,i+1,-.402),p(j,i,-.402),linear(strong?steel:grey));
        bar(p(j,i,-.352),p(j,i+1,-.352),.103,ivory);
      }
      if(strong||j%2===0)bar(p(j,i,-.447),p(j,i+1,-.447),.022,0xffebbd,lamp);
    }
  }
  for(const i of [0,span]){
    for(let j=0;j<n;j++){
      const a=p(j,i),b=p(j+1,i);
      bar(a,b,.19,ivory);
      k.solid.quad(a,b,p(j+1,i,-.74),p(j,i,-.74),linear(steel));
      bar(p(j,i,-.748),p(j+1,i,-.748),.134,ivory);
      bar(p(j,i===0?.55:span-.55,-1.399),p(j+1,i===0?.55:span-.55,-1.399),.044,0xffdfa1,lamp);
      if(j!==0)bar(p(j,i,-.74),p(j,i,-2.178),.153,steel);
    }
  }
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    color:0xe3edf4,opacity:.443,metalness:.201,roughness:.169,vertexColors:true});
  const m=meshInto(k.group,glass,material);
  m.name='外街 · 交叉拱肋玻璃雨棚';m.userData.flightStructure=true;
  return model=>{
    const {setNight,release}=model;
    model.release=()=>{material.dispose();release();};
    model.setNight=value=>{
      setNight(value);material.opacity=value?.338:.492;
      material.emissive.setHex(value?0x64503d:0x324650);
    };
  };
}
