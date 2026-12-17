import {DataTexture,LinearFilter,Vector4} from 'three';

// A moving, metre-aligned window on the period survey. Never sample the
// modern flood wall texture on the 1936 water. The atlas is refreshed only
// when a visible bank leaves the inner window, not as the waves advance.
const size=384,half=size/2,pad=23,step=64;
export function bankField(index){
 const bounds=new Vector4(0,0,1/size,0);
 let X=Infinity,Z=Infinity,texture,used=false;
 function update(x,z){
  if(Math.abs(x-X)<=step&&Math.abs(z-Z)<=step)return used?texture:null;
  X=Math.round(x/step)*step;Z=Math.round(z/step)*step;
  used=false;
  const left=X-half,top=Z-half;
  bounds.set(left,top,1/size,0);
  for(const box of index.near(X,Z,half+pad)){
   if(!box.shore)continue;
   const [x0,z0,x1,z1,nx,nz]=box.shore;
   const dx=x1-x0,dz=z1-z0,len2=dx*dx+dz*dz;
   if(len2<.0001)continue;
   const xMin=Math.max(0,Math.floor(Math.min(x0,x1)-left-pad)),xMax=Math.min(size,Math.ceil(Math.max(x0,x1)-left+pad));
   const zMin=Math.max(0,Math.floor(Math.min(z0,z1)-top-pad)),zMax=Math.min(size,Math.ceil(Math.max(z0,z1)-top+pad));
   if(xMin>=xMax||zMin>=zMax)continue;
   if(!texture){
    texture=new DataTexture(new Uint8Array(size*size*4),size,size);
    texture.name='1936 · 岸距与岸线法向';
    texture.minFilter=texture.magFilter=LinearFilter;
   }
   const data=texture.image.data;
   if(!used){data.fill(255);used=true;}
   // Same quarter-metre distance encoding as the modern shader. Normal
   // points into water, regardless of which way the survey loop was traced.
   const g=Math.round((nx+1)*127.5),b=Math.round((nz+1)*127.5);
   for(let j=zMin;j<zMax;j++){
    const v=j+.5+top-z0;
    for(let i=xMin,k=(j*size+i)*4;i<xMax;i++,k+=4){
     const u=i+.5+left-x0,t=Math.max(0,Math.min(1,(u*dx+v*dz)/len2));
     const a=u-dx*t,c=v-dz*t,d2=a*a+c*c;
     if(d2>=pad*pad)continue;
     const value=32+Math.round(4*Math.sqrt(d2));
     if(data[k]<=value)continue;
     data[k]=value;data[k+1]=g;data[k+2]=b;
    }
   }
  }
  if(!used)return null;
  bounds.w=1;texture.needsUpdate=true;
  return texture;
 }
 return {update,bounds,dispose(){texture?.dispose();}};
}
