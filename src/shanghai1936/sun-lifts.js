import {heights} from './nanking-plan.js';
export const floors=[
 '南货与廉价部','底层营业厅','钟表与瓷器','绸缎与服装','全国漫画展','宴会厅与舞池','游艺戏台','银幕与放映室','曲艺茶座','屋顶花园'
];
export const figures=['地室','一楼','二楼','三楼','四楼','五楼','六楼','七楼','八楼','九楼'];
export const banks={passenger:[0,1,2,3,4],pleasure:[1,5,6,7,8,9]};
export const landings={passenger:{x:0,z:-24.3,heading:0},pleasure:{x:-22,z:6.5,heading:Math.PI/2}};
// Press lists separate public and amusement lifts. Do not let the latter
// open onto the office or shopping floors, even via a keyboard shortcut.
export function ridePlan(level,id,to){
 if(id==='lift'){
  if(level!==1&&level!==2)return;
  const end=level+1,dir=level===1?-1:1,rise=heights[end]-heights[level];
  return {id,to:end,dir,rise,span:Math.hypot(9.15,rise)/.4572,
   landing:{x:dir*1.05,z:dir<0?-10.37:2.29,heading:dir<0?Math.PI:0}};
 }
 if(!banks[id]?.includes(level)||!banks[id].includes(to)||level===to)return;
 return {id,to,span:1.12+Math.abs(heights[to]-heights[level])*.046,landing:landings[id]};
}
export function elevatorMenu(ui,level,bank){
 const panel=document.createElement('section');
 panel.className='era-elevator';
 panel.setAttribute('aria-label','大新公司选层');
 const title=document.createElement('b');
 title.textContent=bank==='passenger'?'大新公司  ·  商场客梯':'大新游乐场  ·  专梯';
 panel.append(title);
 for(const n of banks[bank].slice().reverse()){
  const b=document.createElement('button');b.type='button';
  b.dataset.walk='level-'+n;
  const number=document.createElement('b'),room=document.createElement('span');
  number.textContent=n;room.textContent=figures[n]+'　'+floors[n];
  b.append(number,room);
  if(n===level){b.disabled=true;b.append('所在层');}
  panel.appendChild(b);
 }
 ui.append(panel);return panel;
}
