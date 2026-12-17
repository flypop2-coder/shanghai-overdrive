import sampled from '../tools/surveys/zhiyang-crowns.json' with {type:'json'};
import layout from '../tools/surveys/zhiyang.json' with {type:'json'};

// Smaller crowns visible between the marina and the foreshore in the city
// orthophoto. Heights and spreads here are visual estimates, outside CHMv2.
const grove=[
  [759,-2827],[768,-2827],[775,-2822],[780,-2834],[789,-2835],[788,-2819],[795,-2826],
  [865,-2833],[871,-2836],[878,-2837],[884,-2837],[890,-2838],[898,-2838],[904,-2839],[911,-2841],
  [870,-2823],[877,-2823],[884,-2824],[891,-2824],[898,-2825],[905,-2825],[911,-2826],[917,-2827],
  [926,-2826],[936,-2827],[942,-2830],[944,-2837],[951,-2836],[956,-2831],[943,-2848],
].map(([x,z],i)=>[x,z,4.1+(i*3%8)*.29,4.25+(i*7%9)*.18]);
export const parkTrees=[...sampled,...grove];
export const zhiyang=layout;
export const zhiyangStart={
  id:'zhiyang-greenway',district:'虹口 · 北外滩',name:'北外滩 · 置阳滨江绿地（步行出发）',
  center:[463.63,-2810.42],level:.15,heading:Math.atan2(61.3,7.2),street:'海平路',
  launch:'从置阳绿地出发',via:'向东过公平路到西港池，向南到亲水平台看陆家嘴',
  arrival:{way:177714728,point:layout.haiping[0]},
};
export const parkPaths=[layout.track,layout.haiping,layout.platform,layout.westWalk,layout.garden,...layout.links];

export function parkLocation(x,z){
  if(x<337||x>1024||z< -2867||z> -2701)return '';
  if(x<=675){
    const track=layout.track;
    const i=Math.max(1,track.findIndex(p=>p[0]>=x));
    const [a,b]=track[i-1],[u,v]=track[i];
    if(z<b+(v-b)*(x-a)/(u-a)-9)return '';
    const edge=x<400?-2704-.35*(x-337):-2725.4-.203*(x-400);
    if(z>edge+1)return '';
    return z>edge-15?'北外滩 · 置阳亲水平台':'北外滩 · 置阳绿地';
  }
  if(x>799&&x<845&&Math.abs(z+2844+.093*(x-801))<4)return '北外滩 · 西港池浮桥';
  if(x>742&&z>=-2848-.095*(x-842)&&z< -2791-.072*(x-742))return '北外滩 · 国航中心';
  return '';
}
