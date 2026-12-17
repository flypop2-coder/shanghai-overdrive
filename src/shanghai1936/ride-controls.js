import {SteeringButtons,driveFrame,moveAnalogStick} from '../steering-buttons.js';
import {TiltSteering} from '../tilt-steering.js';
import {read,save} from '../ui.js';

const moves=new Set(['KeyW','KeyS','KeyA','KeyD','KeyR','KeyM','KeyK','KeyN','KeyQ','KeyE',
 'ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight']);
export function bindDrive({root,ui,listen,action,audio,touchDevice,blocked,quick,message}){
 const buttons=new Set(),pads=new Map(),steering=new SteeringButtons();
 const stick={id:null,x:0,forward:0},pad=ui.querySelector('.era-stick');
 const has=(...ids)=>ids.some(id=>buttons.has(id));
 const held=id=>{for(const value of pads.values())if(value===id)return true;return false;};
 const tilt=new TiltSteering(window,refresh);
 let active=touchDevice&&read('tilt-steering',true)!==false;
 function refresh(){
  action('tilt').hidden=!touchDevice;
  action('tilt').setAttribute('aria-pressed',String(!!active));
  action('calibrate').hidden=!active;
  action('calibrate').textContent=tilt.status==='ready'?'校准直行':tilt.status==='waiting'?'等待体感':'授权体感';
 }
 function enable(){
  if(active&&!document.hidden&&!tilt.active)tilt.start();
 }
 refresh();
 // iOS may reject a request after the asynchronous model load. The first
 // actual tap gives it a user gesture, with further retries only on request.
 listen(root,'pointerup',()=>{
  if(active&&tilt.status==='denied')tilt.start(true);
 },{once:true});
 listen(window,'blur',()=>{reset();tilt.stop();});
 listen(window,'focus',enable);
 listen(document,'visibilitychange',()=>{
  if(document.hidden){reset();tilt.stop();}
  else enable();
 });
 listen(action('tilt'),'click',()=>{
  active=!active;
  save('tilt-steering',active);
  if(active)tilt.start(true);else tilt.stop();
  refresh();
 });
 listen(action('calibrate'),'click',()=>{
  if(tilt.status==='ready'){tilt.calibrate();message('已校准直行');}
  else tilt.start(true);
 });
 function sync(e){
  const t=e.timeStamp>1e12?e.timeStamp-performance.timeOrigin:e.timeStamp;
  steering.set(has('KeyA','ArrowLeft')||held('left'),has('KeyD','ArrowRight')||held('right'),t);
 }
 function release(){
  stick.id=null;stick.x=stick.forward=0;
  pad.firstElementChild.style.removeProperty('transform');
 }
 function reset(){
  steering.clear();buttons.clear();pads.clear();release();
  for(const b of ui.querySelectorAll('.held'))b.classList.remove('held');
 }
 function motion(e){
  if(e.pointerId!==stick.id)return;
  const r=moveAnalogStick(stick,pad.getBoundingClientRect(),e.clientX,e.clientY);
  pad.firstElementChild.style.transform='translate('+r*stick.x+'px,'+(-r*stick.forward)+'px)';
 }
 listen(window,'keydown',e=>{
  if(e.metaKey||e.ctrlKey||e.altKey)return;
  e.stopPropagation();
  if(e.isComposing)return;
  if(e.code!=='Escape'&&e.target.matches?.('input,select'))return;
  if(quick(e))return;
  if(e.code==='Space'&&e.target.closest?.('.era-ops')&&buttons.size===0&&pads.size===0)return;
  if(blocked()||!moves.has(e.code))return;
  e.preventDefault();
  if(e.repeat)return;
  buttons.add(e.code);sync(e);audio.start();
 },true);
 listen(window,'keyup',e=>{if(buttons.delete(e.code)){e.stopPropagation();sync(e);}},true);
 // Match the modern pedals. A browser long press must not take ownership
 // of a held throttle or stick while the other hand orbits the camera.
 listen(ui,'touchstart',e=>{
  if(e.cancelable&&e.target.closest('[data-move],.era-stick'))e.preventDefault();
 },{passive:false});
 listen(ui,'pointerdown',e=>{
  const b=e.target.closest('[data-move],.era-stick');if(!b||blocked())return;
  if(b===pad&&stick.id!=null)return;
  e.preventDefault();audio.start();enable();b.setPointerCapture(e.pointerId);b.classList.add('held');
  if(b===pad){stick.id=e.pointerId;motion(e);return;}
  pads.set(e.pointerId,b.dataset.move);sync(e);
 });
 listen(pad,'pointermove',motion);
 for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(ui,event,e=>{
  const b=e.target.closest('[data-move],.era-stick');
  if(e.pointerId===stick.id)release();
  if(pads.delete(e.pointerId))sync(e);
  if(b&&(b===pad?stick.id==null:!held(b.dataset.move)))b.classList.remove('held');
 });
 return {enable,reset,dispose:()=>tilt.stop(),read(start,end,enabled,vehicle,onFoot){
  if(!enabled){reset();return {};}
  const input=driveFrame(has,held,steering,start,end,active?tilt.value:0,stick,vehicle);
  if(!onFoot)return input;
  if(!input.walkForward)input.walkForward=Number(held('gas'))-Number(held('reverse'));
  if(!input.walkX)input.walkX=Number(held('right'))-Number(held('left'));
  return input;
 }};
}
