import * as T from 'three';
import {Batch,linear,meshInto} from './city-geometry.js';
import {pt,edges} from './pujiang-detail.js';
import {indoor} from './playground-site.js';

const ivory=0xe1e2df,blue=0x153076,black=0x242938,slate=0x455064;
const {f,y,w,l}=indoor,h=l*.5,W=w*.5;

// The transparent vault is a curved shell carried on five principal
// transverse arches. The infill and perimeter supports meet at the
// same spring line. Open the north end next to the outdoor court.
const shell=(d,i,dr=0)=>{
  const t=i*Math.PI/20;
  return pt(f((W+dr)*Math.cos(t),d),y+5.114+(8.014+dr)*Math.sin(t));
};

function arcades({k,lamp},glass){
  const paint=linear(0x9fc3d5);
  const bar=(p,q,r,c,batch=k.solid,n=4)=>k.tube([p[0],p[2]],[q[0],q[2]],p[1],q[1],r,c,batch,n);
  for(let j=0;j<=24;j++){
    const d=(j/24-.5)*l,D=d+l/24;
    const main=j%6===0;
    for(let i=0;i<20;i++){
      const a=shell(d,i),b=shell(d,i+1);
      if(j<24){
        const c=shell(D,i+1),e=shell(D,i);
        glass.quad(a,b,c,e,paint,[[0,0],[0,1],[1,1],[1,0]]);
        if(i%2===0)bar(a,e,.05,slate);
      }
      if(main){
        const p=shell(d,i,-.36),q=shell(d,i+1,-.36);
        bar(a,b,.147,ivory,k.solid,6);
        bar(p,q,.156,ivory,k.solid,6);
        if(j===0||j===24){
          const sign=j===0?-1:1;
          for(const s of [-1,1]){
            const edge=d+s*.181*sign;
            k.solid.quad(shell(edge,i,.177),shell(edge,i+1,.177),
              shell(edge,i+1,-.437),shell(edge,i,-.437),linear(ivory));
          }
        }else k.solid.quad(a,b,q,p,linear(ivory));
        bar(shell(d,i,-.491),shell(d,i+1,-.491),.027,0xf2f7ff,lamp);
      }else bar(a,b,.043,j%2?black:slate);
    }
  }
  for(const t of [-1,1]){
    const A=f(t*W,-h),B=f(t*W,h);
    k.beam(A,B,y+5.043,.238,.22,ivory);
    for(let j=0;j<=24;j++){
      const d=(j/24-.5)*l;
      const p=f(t*W,d);
      if(j<24){
        const q=f(t*W,d+l/24);
        k.face(glass,p,q,y,5.114,0xa7c5d6);
        k.beam(p,q,y+.064,.117,.089,slate);
      }
      const main=j%6===0;
      k.tube(p,p,y,y+5.132,main?.183:.047,main?ivory:black,k.solid,4);
      if(main){
        const base=f(t*(W-.322),d);
        k.tube(base,base,y,y+5.341,.167,ivory,k.solid,5);
        k.tube(f(t*(W-.22),d),f(t*(W-1.681),d),y+5.107,y+8.813,.089,ivory);
      }
    }
  }
}

function endWindows({k,wall,guard,sportStart},glass){
  for(const side of [-1,1]){
    const d=side*h,inner=1.463,outer=4.171;
    for(let i=0;i<20;i++){
      const a=shell(d,i),b=shell(d,i+1);
      const p=[a[0],y+5.094,a[2]],q=[b[0],y+5.094,b[2]];
      glass.quad(p,q,b,a,linear(0x88b5cc));
    }
    const a=f(-W,d),b=f(W,d);
    k.beam(a,b,y+4.158,.371,.76,blue);
    k.beam(a,b,y+4.962,.211,.085,ivory);
    if(side===-1){
      const front=(s,v=0)=>f(s,d-.41-v);
      k.beam(front(-W),front(W),y+4.043,.53,1.05,ivory);
      k.beam(front(-W,.273),front(W,.273),y+4.073,.059,.129,0x8397a1);
      k.sign(front(2.817,.307),front(-2.817,.307),y+4.131,.867,sportStart);
      for(const t of [-1,1]){
        k.beam(f(t*4.481,d),front(t*4.481),y,.658,4.055,ivory);
        k.beam(f(t*10.35,d),front(t*10.35),y,.439,4.13,ivory);
      }
    }
    for(const t of [-1,1]){
      const dir=-side;
      k.sign(f((t*5.38-2.87)*dir,d-side*.214),f((t*5.38+2.87)*dir,d-side*.214),
        y+4.337,.391,sportStart);
    }
    for(let j=-7;j<=7;j++){
      const x=j*W/7.5,p=f(x,d);
      const ceiling=y+5.13+7.994*Math.sqrt(1-(x/W)**2);
      k.tube(p,p,y+(side<0&&Math.abs(x)<outer?3.196:0),ceiling,j%3?.045:.084,slate,k.solid,5);
    }
    for(let j=1;j<=4;j++){
      const v=j*1.792,width=W*Math.sqrt(1-(v/8.014)**2);
      k.beam(f(-width,d),f(width,d),y+5.1+v,.099,.091,black);
    }
    for(const t of [-1,1]){
      const left=f(t*(side<0?outer:0),d),right=f(t*W,d);
      k.face(glass,left,right,y,5.136,0x7f9cae);
      wall(left,right,y-.079,5.16);
      k.beam(left,right,y+.01,.171,.117,black);
    }
    if(side<0){
      k.face(guard,f(-outer,d),f(outer,d),y+3.109,1.171,ivory);
      k.beam(f(-outer,d),f(outer,d),y+3.104,.138,.18,slate);
      k.face(glass,f(-inner,d),f(inner,d),y,3.17,0x879fae);
      wall(f(-inner,d),f(inner,d),y,3.17);
      for(const t of [-1,1]){
        const p=f(t*outer,d);
        k.tube(p,p,y,y+4.561,.092,ivory);
        k.tube(f(t*inner,d),f(t*inner,d),y,y+3.29,.072,slate);
        const q=f(t*(outer+1.354),d-.093);
        k.face(guard,p,q,y,3.172,0x80959d);
        k.beam(p,q,y+1.31,.041,.087,ivory);
      }
    }
  }
}

function fixtures({k,wall,lamp,sportStart,artStart}){
  for(const t of [-1,1]){
    const u=t*(W-.261);
    wall(f(u,-h),f(u,h),y-.123,5.36);
    k.beam(f(u,-h),f(u,h),y+3.85,.599,.891,blue);
    k.tube(f(u-t*.284,-h),f(u-t*.284,h),y+4.652,y+4.652,.02,0x9dccff,lamp,5);
    for(let i=-5;i<=5;i++){
      const d=i*3.048,s=t*(W-.599);
      k.sign(f(s,d-1.191*t),f(s,d+1.191*t),y+4.067,.423,sportStart+(i%2?0:2));
      const p=f(u,d),q=f(u-t*.516,d);
      k.tube(p,p,y+4.739,y+5.176,.098,black);
      k.tube(p,q,y+5.1,y+4.92,.186,slate);
      k.tube(q,f(u-t*.56,d),y+4.92,y+4.893,.156,0xe4f1ff,lamp);
      if(t===-1&&Math.abs(i)<=3){
        k.face(k.solid,f(s+.024,d-1.523),f(s+.024,d+1.523),y+.128,3.69,0x1c2236);
        k.sign(f(s+.053,d-1.417),f(s+.053,d+1.417),y+.212,3.474,artStart+(i+3)%3);
      }
    }
    for(const d of [-11.674,11.674,-4.477,4.477]){
      const s=t*(W-1.208);
      const base=f.rect(s-.429,d-2.792,s+.429,d+2.792);
      k.block(base,y,.477,0x272d3c);
      k.beam(f(s+t*.364,d-2.772),f(s+t*.364,d+2.772),y+.457,.104,.456,0x22273a);
      for(let j=0;j<=7;j++)k.beam(f(s-.42,d-2.78+j*.79),f(s+.42,d-2.78+j*.79),
        y+.473,.018,.012,0x646775);
      edges(base,(a,b)=>wall(a,b,y-.033,.918));
    }
  }
  // A four-sided suspended centre display. The pattern is generated
  // locally. Nothing on the panel claims to show a live sports feed.
  k.block(f.rect(-2.89,-2.89,2.89,2.89),y+8.457,3.284,0x1c2536);
  k.floor(f.rect(-2.89,-2.89,2.89,2.89),y+8.456,0x262939,k.solid);
  const rim=f.rect(-2.907,-2.907,2.907,2.907);
  edges(rim,(a,b,i)=>{
    k.face(k.solid,a,b,y+8.656,2.907,blue);
    const d=[(b[1]-a[1])*.005,(a[0]-b[0])*.005];
    const p=n=>[a[0]+(b[0]-a[0])*n+d[0],a[1]+(b[1]-a[1])*n+d[1]];
    k.sign(p(.971),p(.029),y+8.866,2.44,artStart+3);
    k.tube(a,a,y+11.61,y+12.792,.043,black);
    k.tube(a,b,y+8.62,y+8.62,.028,0x93bcff,lamp);
  });
}
export function courtHall(ctx){
  const panes=new Batch();
  arcades(ctx,panes);endWindows(ctx,panes);fixtures(ctx);
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,color:0xe6f5ff,vertexColors:true,
    metalness:.24,roughness:.224,transparent:true,depthWrite:false,opacity:.268});
  const mesh=meshInto(ctx.k.group,panes,mat);
  mesh.name='五楼球馆 · 透明拱顶与端窗';mesh.renderOrder=2;
  mesh.userData.flightStructure=true;
  return model=>{
    const release=model.release,set=model.setNight;
    model.release=()=>{mat.dispose();release();};
    model.setNight=value=>{
      set(value);
      mat.opacity=value?.235:.26;
      mat.emissive.setHex(value?0x6575a4:0x252d30);
    };
  };
}
