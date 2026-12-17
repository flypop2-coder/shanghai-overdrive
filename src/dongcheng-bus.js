import {CanvasTexture,DoubleSide,MeshBasicMaterial,SRGBColorSpace} from 'three';
import {Batch} from './city-geometry.js';
import {frame,pt} from './pujiang-detail.js';
import {platform} from './dongcheng-site.js';

// Route relation 16129808. The repeated terminal is part of the circuit.
// Use the municipal spelling 金洲街 for the platform before Dongcheng Road.
export const financialCityLine=['东昌路渡口','花园石桥路银城中路','陆家嘴环路名商路','陆家嘴环路丰和路',
  '陆家嘴环路东园路','金洲街银城中路','东城路陆家嘴环路','银城中路东园路','东园路银城中路',
  '陆家嘴环路丰和路','陆家嘴环路名商路','陆家嘴环路花园石桥路','东昌路渡口'];
export const halt=frame(platform,[779.91,-1668.01]);
function boardMap(){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=640;
  const g=canvas.getContext('2d'),red='#b42920',ink='#183f62',green='#137050';
  g.fillStyle='#f7f3e6';g.fillRect(0,0,1024,640);
  g.textAlign='center';g.textBaseline='middle';
  g.font='bold 32px "PingFang SC", sans-serif';
  const x=i=>56+i*76;
  for(let i=0;i<financialCityLine.length;i++){
    if(i!==12){
      g.fillStyle=i<6?'#7193a1':green;
      g.fillRect(x(i),60,76,9);
      g.beginPath();g.moveTo(x(i)+32,51);g.lineTo(x(i)+48,64);
      g.lineTo(x(i)+32,78);g.fill();
    }
    g.fillStyle=i===6?red:i<6?ink:green;
    g.beginPath();g.arc(x(i),64,21,0,2*Math.PI);g.fill();
    g.fillStyle='#ffffff';g.fillText(String(i+1),x(i),63);
    g.fillStyle=i===6?red:ink;
    g.save();g.font='bold 41px "PingFang SC", sans-serif';
    [...financialCityLine[i]].forEach((s,k)=>g.fillText(s,x(i),122+43*k));
    g.restore();
  }
  g.fillStyle=red;g.fillRect(x(6)-65,554,130,60);
  g.fillStyle='white';g.fillText('本站',x(6),584);
  g.fillStyle=ink;g.fillText('东昌路渡口  环线',212,582);
  g.fillStyle=green;g.fillText('下一站   银城中路东园路',813,582);
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}
export function lineBoard(model){
  const b=new Batch(),map=boardMap();
  const a=halt(1.63,-3.095),d=halt(3.61,-3.095);
  b.quad(pt(a,.741),pt(d,.741),pt(d,1.88),pt(a,1.88));
  const material=new MeshBasicMaterial({map,side:DoubleSide});
  const mesh=b.mesh(material);
  mesh.name='东城路陆家嘴环路 · 金融城1路站序';
  model.group.add(mesh);
  const prior=model.release;
  model.release=()=>{map?.dispose();material.dispose();prior()};
  return night=>material.color.setScalar(night?.82:.93);
}
