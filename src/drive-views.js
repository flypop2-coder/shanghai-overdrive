import {read,save} from './ui.js';

const modes=['chase','cockpit','manual'];
const preference=car=>car.armor?'armor-view':'race-view';
export const insideLabel=car=>car.armor?'头盔':car.aircraft?'座舱':car.twoWheeler?'骑手':'车内';
export const cycleView=mode=>modes[(modes.indexOf(mode)+1)%modes.length];

export function preferredView(car){
  const mode=read(preference(car),'chase');
  return modes.includes(mode)?mode:'chase';
}
export function saveView(car,mode){
  if(modes.includes(mode))save(preference(car),mode);
}

export function focusViewChoice(e,choices){
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return false;
  e.preventDefault();
  e.stopPropagation();
  const i=choices.indexOf(document.activeElement),count=choices.length;
  const next=e.key==='Home'?0:e.key==='End'?count-1:(i+(e.key==='ArrowDown'?1:-1)+count)%count;
  choices[next].focus({preventScroll:true});
  return true;
}
