import {signedMargin} from './nanking-plan.js';

// The 1935 completion view and 1945 high oblique view in the Shanghai
// Urban Construction Archives show a narrow axial spine and recessed
// window courts. 22 levels to the crown, including the lift housings.
const spine=5.59;
function wings(tip,aft,lobe,notch,face){
 const quarter=[[spine,face],[spine,face-1.938],[tip*.515,face-1.938],
  [tip*.824,aft-.218],[tip-3.26,aft],[tip,aft-3.26],
  [tip,lobe],[notch+2,4.745],[notch,4.745]];
 const right=[...quarter,...quarter.slice().reverse().map(([x,z])=>[x,-z])];
 return [...right,...right.slice().reverse().map(([x,z])=>[-x,z])];
}
function core(x,z){
 return [[-x,z],[x,z],[x,-z],[-x,-z]];
}
export const towers=[
 [1,5.52,core(34.173,24.892)],
 [9,35.881,wings(34.173,24.548,13.274,18.068,17.303)],
 [2,42.622,wings(30.837,23.114,13.274,18.068,17.303)],
 [2,49.362,wings(27.513,21.571,12.291,18.068,17.303)],
 [2,56.101,wings(23.614,19.511,11.761,18.068,17.303)],
 [1,59.468,core(18.003,15.363)],
 [1,62.842,core(15.383,13.823)],
 [1,66.212,core(12.485,11.92)],
 [2,72.951,core(8.134,10.291)],
 [1,76.7,core(6.997,9.108)]
];
export const spineHeight=72.951;
export function broadwayHeight(x,z,pad){
 if(Math.abs(x)<=spine+pad&&Math.abs(z)<=17.317+pad)return Math.abs(z)>9.108+pad?spineHeight:76.7;
 for(let i=towers.length-1;i>=0;i--){
  const [,height,shape]=towers[i];
  if(signedMargin(shape,x,z)<=pad)return height;
 }
 return 0;
}
