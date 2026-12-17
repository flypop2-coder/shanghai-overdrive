import {bankAxis} from './fucheng-axis.js';
import {atStreetGrade} from './street-elevation.js';
import {southApron,northApron} from './dongchang-junctions.js';

// The survey is keyed by the pre-registration quarter-metre lamp
// positions in the central inventory. Keep the two arms of each splitter
// separate, including the three approaches around the bus turning space.
const positions=new Map();
function row(way,offset,heads){
  const a=bankAxis(way);
  for(const [x,z,station,dist]of heads){
    const s=station??a.closest(x,z).s;
    const u=dist??(typeof offset==='function'?offset(s):offset);
    const [X,Z]=a.at(s,u),{dx,dz}=a.frame(s),side=Math.sign(u);
    positions.set(x+','+z,{x:X,z:Z,y:atStreetGrade(X,Z),ux:dz*side,uz:-dx*side,width:a.half(s)*2});
  }
}
row(961322853,s=>southApron(s)+.87,[
  [344.5,-688.5,9.7,9.06],[365,-697.5,20.07],[385.25,-706.5,45.23],[405.5,-715.5,59.63,13.4]]);
row(961322851,s=>northApron(s)+.83,[[361.25,-727.5,39.6],[388.75,-739.25,24.28]]);
row(164957801,9.38,[[392.5,-754.25,179.48],[408.5,-747.5,201.76,17.66]]);
row(10639415,8.83,[[414.5,-763,26.81]]);
row(47283776,9.73,[[404,-729.75,24.64,15.53],[421.75,-710.75,36.68],
  [422.5,-720.75,51.21,10.42],[441,-692.5,62.84,9.31]]);
row(47283775,7.98,[[436.75,-719,22.4],[449.75,-698.25,10.05]]);
row(1255166880,8.62,[[426.25,-740.25,33.37],[469.5,-732,49.65],[497.25,-738.25],
  [524.75,-744.25],[552.5,-750.25],[580,-757.25],[607.5,-764.25],[635,-771],
  [662.25,-778,231.51,9.37],[668.25,-799.75,248.38,10.96]]);
row(12655537,8.88,[[427.75,-754.25,261.33,11.72],[454.25,-761,229.84],
  [481,-768],[507.5,-774.75],[534,-781.5],[560.5,-788.5],[587,-795.25],
  [613.5,-802,66.41],[640.25,-809,47.96]]);
row(961323188,4.77,[[659.75,-829,64.66]]);
row(1192417731,7.98,[[681.25,-831.75,25.1]]);
row(10211697,7.03,[[684.25,-783.5,-9.21,10.02],[707.25,-790,24.91]]);
row(1255166896,10.97,[[693.25,-824.25,175.52]]);
row(1255166895,17.94,[[689.75,-805.25,17.56]]);
export function dongchangLamp(p){
  if(p.x<340||p.x>709||p.z< -837||p.z> -681||p.underDeck||p.y>1)return;
  const pose=positions.get(p.x+','+p.z);
  if(pose)return {...p,...pose,tier:1,height:Math.max(9,p.height)};
}
