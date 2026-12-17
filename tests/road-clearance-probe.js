import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';

// Index the actual triangles by 5 m cells. Instanced columns, guardrails and
// sign supports need both their instance transform and the parent transform.
export function columnIndex(groups,{instances=false,requireAsphalt=true,minHeight=.14}={}){
  const grid=new Map(),matrix=new Matrix4(),pt=new Vector3();
  for(const group of groups){
    group.updateMatrixWorld(true);
    group.traverse(mesh=>{
      if(!mesh.isMesh||(mesh.isInstancedMesh&&!instances))return;
      const {index,attributes:{position}}=mesh.geometry;
      for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
        if(mesh.isInstancedMesh){
          mesh.getMatrixAt(i,matrix);
          matrix.premultiply(mesh.matrixWorld);
        }else matrix.copy(mesh.matrixWorld);
        const p=new Float32Array((index?.count??position.count)*3);
        for(let k=0;k<p.length/3;k++)
          pt.fromBufferAttribute(position,index?index.getX(k):k).applyMatrix4(matrix).toArray(p,3*k);
        insert(p,mesh.userData.asphaltOwner,mesh.name||group.name);
      }
    });
  }
  function insert(p,owner,label){
    for(let j=0;j<p.length;j+=9){
      const x=p[j],z=p[j+2],X=p[j+3],Z=p[j+5],a=p[j+6],b=p[j+8];
      const endX=Math.floor(Math.max(x,X,a)/5),endZ=Math.floor(Math.max(z,Z,b)/5);
      for(let i=Math.floor(Math.min(x,X,a)/5);i<=endX;i++)
        for(let k=Math.floor(Math.min(z,Z,b)/5);k<=endZ;k++){
          const key=i*5000+k;
          if(!grid.has(key))grid.set(key,[]);
          grid.get(key).push([j,p,owner,label]);
        }
    }
  }
  return ({x,y,z},road,s)=>{
    let surface=false;
    for(const [k,a,id,name] of grid.get(Math.floor(x/5)*5000+Math.floor(z/5))??[]){
      const X=a[k],Z=a[k+2],u=a[k+3]-X,v=a[k+5]-Z,m=a[k+6]-X,n=a[k+8]-Z;
      const det=u*n-v*m;
      if(Math.abs(det)<1e-9)continue;
      const t=((x-X)*n-(z-Z)*m)/det,b=(u*(z-Z)-v*(x-X))/det;
      if(t<-.00001||b<-.00001||t+b>1.00001)continue;
      const h=a[k+1]*(1-t-b)+a[k+4]*t+a[k+7]*b-y;
      if(id===road.id&&Math.abs(h)<.08)surface=true;
      if(h>minHeight&&h<4.31)assert.fail('obstruction '+[road.id,s,x,z,name,h]);
    }
    if(requireAsphalt&&!road.local)assert.ok(surface,'tyre unsupported at '+[road.id,s,x,z]);
  };
}
