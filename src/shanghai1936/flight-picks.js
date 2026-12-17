import {vehicleAsset} from '../fleet.js';

// Always use the garage catalog. The shortcuts and the long selector cannot
// disagree on which craft or suit is available.
export function flightPicks(select,cars,choose){
 const strip=document.createElement('fieldset');
 strip.className='era-flight-picks';
 strip.setAttribute('aria-label','飞行载具');
 const picks=cars.filter(c=>c.aircraft).map(c=>{
  const b=document.createElement('button');
  b.type='button';b.dataset.air=c.id;
  const icon=document.createElement('img'),name=document.createElement('span');
  icon.src=vehicleAsset(c.id,'card');icon.alt='';icon.draggable=false;
  name.textContent=c.title;
  b.append(icon,name);
  b.title=c.armor?'步行、跑步与飞行':'垂直起降与悬停';
  b.addEventListener('click',e=>{
   e.stopPropagation();
   select.value=c.id;
   choose(c);
  });
  strip.appendChild(b);
  return b;
 });
 select.after(strip);
 return (current,disabled=false)=>{
  strip.disabled=disabled;
  for(const b of picks)b.setAttribute('aria-pressed',String(b.dataset.air===current));
 };
}
