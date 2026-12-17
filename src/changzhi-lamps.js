import {changzhiAxes,forecourtTitles} from './changzhi-road.js';

// Retain the registered luminaires and their spacing. Relocate the poles
// from the old road edge onto the new footway. The exceptions clear curb
// ramps, the bus boarding area, driveways and the four junction interiors.
// Each tuple is original station, replacement station, optional side.
const departures={
  1068447144:[[157.6,138]],
  168993867:[[201.7,190.2]],
  1068447146:[[14.6,22.86],[44.1,40.62]],
  35422924:[[71.7,45.89],[100.3,103],[186.3,188],[215.1,216.56],[272.5,267.15],
    [301.2,340.46],[329.7,349.71]],
  53672154:[[14.4,23.45],[244,258.97],[272.8,269.56],[301.4,309.72],[387.6,374.16],[416.4,436.12]],
  39688861:[[38.1,46.37],[63.7,59.38]],
  39688890:[[10.5,42.66,1],[41.7,47.82]],
  1068447145:[[13.3,2,-1]],
  71521593:[[44.3,38.42],[103.4,105.74],[162.5,147.81]],
  145007013:[[153.1,137.91],[184.7,211,-1]],
  177714722:[[319.4,301.64]],
  1533388566:[[581.6,576.5]],
  1323408309:[[12.9,17.52],[39,35.88]],
  1323408310:[[12.3,24.41],[36.2,51.51],[60.4,62.75],[84.8,82.64],[108.8,105.96]],
};
export function changzhiLamp(p){
  if(p.x< -563||p.x>40||p.z> -2558||p.z< -3150||p.underDeck||p.y>1.1)return p;
  for(const [way,a] of changzhiAxes){
    const q=a.closest(p.x,p.z);
    const privateDrive=forecourtTitles.has(way);
    if(q.dist>8||q.dist<(privateDrive?2.26:3.8)||!a.within(q.s)||Math.abs(q.d)>p.width*.5+1.22)continue;
    if(privateDrive&&p.width>4.1)continue;
    const f=a.frame(q.s);
    if(Math.abs(f.dx*p.ux+f.dz*p.uz)>.152||Math.abs(q.dist-Math.abs(q.d))>.05)continue;
    const [,s=q.s,sign=Math.sign(q.d)]=departures[way]?.find(([u])=>Math.abs(u-q.s)<.6)??[];
    const section=a.section(s);
    const [x,z]=a.at(s,(sign<0?section.left:section.right)+.83*sign);
    const {dx,dz}=a.frame(s);
    return {...p,x,z,ux:sign*dz,uz:-sign*dx,y:.12,width:section.right-section.left};
  }
  return p;
}
