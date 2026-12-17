import {CanvasTexture,DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,
  MeshStandardMaterial,RepeatWrapping,RGBAFormat,SRGBColorSpace,UnsignedByteType} from 'three';

function timberMap(){
  // Four-by-1.5 m run of boards. Grain follows board length, including
  // through a turn. A few offset centres warp the pores around small knots.
  const width=512,height=256,data=new Uint8Array(width*height*4);
  let seed=174861;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const knots=Array.from({length:12},()=>[width*rand(),height*rand(),2.5+rand()*3.6]);
  for(let y=0;y<height;y++){
    const light=rand()*12;
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4;
      let v=y+1.79*Math.sin(.02455*x+y*.033)+.78*Math.sin(x*.0859+y*.49);
      let mark=0;
      for(const [u,t,r] of knots){
        const dx=Math.min(Math.abs(u-x),width-Math.abs(u-x)),dy=y-t;
        if(dx>54||Math.abs(dy)>14)continue;
        const d2=(dx*dx*.138+dy*dy)/(r*r);
        v+=dy*2.35*Math.exp(-d2*.47);
        mark+=Math.exp(-d2*2.7)*43;
      }
      const base=215+light+11*Math.sin(v*.49)+9*Math.sin(v*2.73)+9*Math.cos(v*1.397)+12*rand()-mark;
      data[i]=Math.max(0,Math.min(255,base+4));
      data[i+1]=Math.max(0,Math.min(255,base));
      data[i+2]=Math.max(0,Math.min(255,base-7));
      data[i+3]=255;
    }
  }
  const map=new DataTexture(data,width,height,RGBAFormat,UnsignedByteType);
  map.colorSpace=SRGBColorSpace;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  return map;
}

export function installTimber(model,boards){
  const grain=timberMap();
  const mat=new MeshStandardMaterial({vertexColors:true,map:grain,side:DoubleSide,
    roughness:.638,metalness:.025,bumpMap:grain,bumpScale:.0017});
  const mesh=boards.mesh(mat);
  mesh.name='柳园 · 顺纹木桥与临水平台';
  mesh.receiveShadow=true;mesh.userData.walkSurface='paving';
  model.group.add(mesh);
  const release=model.release;
  model.release=()=>{grain.dispose();mat.dispose();release();};
  return v=>{
    mat.emissive.setHex(v?0x28160d:0);
    mat.envMapIntensity=v?.17:.885;
  };
}

// A leaf spray is not a horizontal hedge. Each thin twig curves down,
// breaking up the outline of the tree with hundreds of narrow blades.
export function willowSprayMap(){
  if(typeof document==='undefined')return null;
  const el=document.createElement('canvas');el.width=256;el.height=512;
  const ctx=el.getContext('2d');
  let seed=52513;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let n=0;n<11;n++){
    const a=126+(rand()-.5)*104,drift=(rand()-.5)*102;
    const l=312+rand()*185,phase=6.28*rand();
    const at=t=>[a+drift*(1-Math.exp(-5*t))+11*Math.sin(phase+t*6),8+l*t];
    const gray=()=>{const c=143+Math.floor(111*rand());return 'rgb('+c+','+c+','+(c-9)+')';};
    ctx.strokeStyle='#938d63';ctx.lineWidth=1.3;ctx.beginPath();
    for(let i=0;i<=25;i++)ctx.lineTo(...at(i/25));
    ctx.stroke();
    for(let i=0;i<45;i++){
      const t=(i+.61*rand())/45,[x,y]=at(t);
      const offset=(i%2?-1:1)*(6+23*rand()),h=24+31*rand();
      ctx.fillStyle=gray();ctx.beginPath();ctx.moveTo(x,y);
      ctx.bezierCurveTo(x+offset*.85-5,y+4,x+offset-3,y+h*.47,x+offset,y+h);
      ctx.bezierCurveTo(x+offset+4,y+h*.57,x+offset*.85+5,y+4,x,y);
      ctx.fill();
    }
  }
  const tex=new CanvasTexture(el);
  tex.colorSpace=SRGBColorSpace;
  tex.anisotropy=2;
  return tex;
}
