// World metres in the same frame as the other Shanghai venues.
export const hongqiaoBounds=[-16660,633,-14106,5671];
export const insideHongqiao=(x,z)=>x>=hongqiaoBounds[0]&&x<=hongqiaoBounds[2]&&z>=hongqiaoBounds[1]&&z<=hongqiaoBounds[3];
export const hongqiaoFieldEntry={id:'hongqiao-airfield',name:'上海虹桥国际机场 · 飞行区',bounds:hongqiaoBounds,
  radius:3200,replaceIds:[],role:'detail',kind:'hongqiao-airfield'};
export async function loadHongqiaoMap(){
  const {loadHongqiaoLayout}=await import('./hongqiao-airfield.js');
  return loadHongqiaoLayout();
}
export async function loadHongqiaoField(night,wanted,renderer){
  const {createHongqiaoAirfield}=await import('./hongqiao-airfield.js');
  if(!wanted())return null;
  const group=await createHongqiaoAirfield({night,renderer});
  if(!wanted()){group.userData.dispose();return null}
  return {group,update:group.userData.update,setNight:v=>group.userData.setNight?.(v),release:()=>group.userData.dispose()};
}
