import {ferryStop,bankName} from './huxi-launch.js';
import {terrace} from './jessfield-green.js';
import {bridgeWalk} from './jessfield-plan.js';
import {tower,struckQuarter} from './huxi-plan.js';
import {createHuangpuTide} from '../huangpu-tide.js';
import {oldResidences,historicalLighting} from './ferguson-street.js';
import * as T from 'three';
import {mapTileJSON,fetchRoadSurvey} from '../map-tile-json.js';
import {horizon} from './daylight.js';
import {acquireDaySky,releaseDaySky} from '../race-atmosphere.js';
import {scanTrunk} from '../street-canopy.js';
import {rendererAt,createCar,releaseCar} from '../models.js';
import {applyVehiclePose} from '../vehicle-pose.js';
import {flightPicks} from './flight-picks.js';
import {createRaceCamera,setRiderView} from '../race-camera.js';
import {stepSteeringFrame} from '../steering-buttons.js';
import {cars} from '../ui.js';
import {insideLabel,cycleView,preferredView,saveView,focusViewChoice} from '../drive-views.js';
import {bindDrive} from './ride-controls.js';
import {getDriverCabin} from '../car-doors.js';
import {createRaceLoop,nextRaceFrame} from '../race-loop.js';
import {upperFloor} from './peking-pier.js';
import {riverPassage,limitFerryCamera} from './ferry-ride.js';
import {waterfront} from './ferry-works.js';
import {quarterName} from './wenmiao-plan.js';
import {nearMarket,marketLevel,onPond} from './market-plan.js';
import {civicStep} from './civic-plan.js';
import {bandFloor} from './garden-plan.js';
import {panel} from './panel.js';
import {newspaper} from './club-press.js';
import {atlas,walkStreet,headingOf,clamp,wrap,precincts} from './network.js';
import {setPlots} from './parcels.js';
import {makeScene,disposeObjects} from './scenery.js';
import {eraVehicle} from './era-vehicles.js';
import {createPeriodDriver} from './period-driver.js';
import {neighbourhood} from './residents.js';
import {eraAudio} from './sound.js';
import {mapControls} from './chart.js';
import {nearDoor,openDoors,atPorch} from './venues.js';
import {plank} from './hongkew-plan.js';
import {streetside} from './entrances.js';
import {room} from './room.js';
import {sunSite,heights} from './nanking-plan.js';
import {fitVehicle,createTravel,advanceTravel,periodSpace,walkingLaunch,saloon,saloonChassis} from './arrival.js';
import {hoofTrack} from './gallop.js';
import {turfBed,nearClub} from './race-plan.js';
import {followRace,canWatch} from './racecourse.js';
import {inLung} from './lunghwa-plan.js';
import {zikaweiDistrict} from './zikawei-plan.js';
import {commercialDistrict,skywalks} from './arcades.js';

export async function visit(root,{sound,close,night,traffic,vehicle,from,appearance,modernStart=false,touchDevice=false,orbitCache=new Map()}){
 const response=await fetch('assets/shanghai/shanghai-1936.json.gz?v=11');
 if(!response.ok)throw Error('上海市街图 '+response.status);
 const loader=new T.TextureLoader(),base='assets/streets/';
 const [mapData,leaf,wood,driver]=await Promise.all([
  mapTileJSON(response,true),loader.loadAsync(base+'canopy-layers.webp'),
  fetchRoadSurvey(base+'tree-trunk.json'),
  createPeriodDriver(appearance),
 ]);
 const net=atlas(mapData);
 leaf.colorSpace=T.SRGBColorSpace;leaf.anisotropy=4;
 const trunk=scanTrunk(wood);
 const plots=setPlots(net),residences=oldResidences(plots);
 const venues=openDoors(net,plots);
 plots.district=commercialDistrict(net,plots);
 plots.district.stops.unshift(...plots.places);
 const space=periodSpace(net,plots);
 const book={ticket:false,items:new Set(),tune:0};
 await nextRaceFrame();
 root.innerHTML=panel;
 const find=s=>root.querySelector(s),action=k=>find('[data-old="'+k+'"]');
 const ui=find('.era-ui'),menu=find('.era-menu'),map=find('.era-atlas'),surface=find('.era-world');
 const {renderer,environment,resize}=rendererAt(surface),canvas=renderer.domElement;
 const saved={exposure:renderer.toneMappingExposure,shadows:renderer.shadowMap.enabled,
  auto:renderer.shadowMap.autoUpdate,type:renderer.shadowMap.type,ratio:renderer.getPixelRatio()};
 let camera=new T.PerspectiveCamera(57,1,.14,1500),daySky,view,race;
 const viewMenu=find('.era-view-menu');
 const choices=[...viewMenu.querySelectorAll('button')],fleet=find('.era-fleet');
 for(const c of cars)fleet.add(new Option(c.brand+' · '+c.full,c.id));
 fleet.value=vehicle.id;
 const highlight=flightPicks(fleet,cars,next=>{
  if(modern&&next===vehicle)display('');else swap();
 });
 const activeRide=()=>modern?vehicle:saloon;
 const note=find('.era-change-note'),rideTitle=find('.era-current-ride span'),rideTip=find('.era-current-ride small');
 const ear={position:new T.Vector3(),right:new T.Vector3(),forward:new T.Vector3(),up:new T.Vector3()};
 const controls=new AbortController(),signal=controls.signal;
 const listen=(el,n,fn,opt={})=>el.addEventListener(n,fn,{...opt,signal});
 const drag=new Map();
 const p={x:0,z:0,speed:0,steer:0,heading:0,foot:false,alt:0},parked={...p};
 let interior,rider;
 const aerial=()=>modern&&vehicle.aircraft&&!p.foot;
 const suit=()=>aerial()&&vehicle.armor;
 const inAir=()=>aerial()&&!race.player.flight.landed;
 const onStreet=()=>p.foot||p.alt<=(plank(p.x,p.z)??net.lung.surface(p.x,p.z)?.floor??net.deckAt(p.x,p.z)?.y??net.pier(p.x,p.z)?.floor??(nearMarket(p.x,p.z)?marketLevel(p.x,p.z):0))+.12;
 const keys=find('.era-keys'),press=newspaper(root);
 let framed=false,excursion=false,watching=false,turfStart=0;
 // Keep a drivable location while the player wears flight gear away
 // from the roadway. A car can return there, never into the auditorium.
 let curbside=null;
 const returnToCurb=()=>suit()&&curbside&&!inAir()&&net.support(p.x,p.z)<0;
 const atClub=()=>nearClub(p.x,p.z)&&(p.foot||suit()&&!inAir());
 const clubFloor=()=>atClub()?turfBed(p.x,p.z,p.foot?p.y:p.alt):null;
 const inCafe=()=>clubFloor()?.cafe;
 const watchable=()=>traffic&&atClub()&&canWatch(p,suit());
 const returnTrip=()=>excursion&&p.foot&&Math.hypot(p.x-parked.x,p.z-parked.z)>4.5;
 const sedan=eraVehicle('sedan',0,true),walker=driver.root,party=new T.Group();
 const carRoot=new T.Group();carRoot.userData.car=saloonChassis(sedan);
 sedan.rotation.y=Math.PI;carRoot.add(sedan);
 const foot={parked:true,onFoot:true,t:1,cameraMix:1,avatar:driver,foot:p,initialWalkHeading:0};
 const seated=driver.seated();
 sedan.add(seated);
 let modernCabin;
 const beam=new T.SpotLight(0xffdc9c,100,36,.57,.62,1.34);
 party.add(beam,beam.target);
 const houses=await residences;
 party.add(carRoot,walker,...houses);
 const audio=eraAudio(sound),hooves=hoofTrack();
 let tilt=0,alley=false,auto=false;
 const tide=createHuangpuTide();
 let clock=0,phase=0,street,life,readMap,mode='',viewMode='chase',orbit=0,pitch=0,zoom=1,
  loop,garageCar,modern=false,ended=false,dirty=true,busy=false,stamp=-1,lastCaption=0,lastLamp=0;
 const caption=find('.era-caption');
 const message=(text,seconds=3)=>{caption.textContent=text;lastCaption=clock+seconds;};
 const crossing=riverPassage(net,p,foot,audio,message),launchBoat=net.huxi.boat;
 const voyage=find('.era-voyage'),port=voyage.querySelector('select');
 let boarding,docks;
 listen(port,'change',()=>{
  const q=crossing.berth()?.q;
  if(q&&q===boarding)crossing.choose(q,net.ferries.lines[q.index].stops[Number(port.value)]);
  port.blur();hud();
 });
 const attr=(id,on)=>action(id).setAttribute('aria-pressed',String(on));
 const input=bindDrive({root,ui,listen,action,audio,touchDevice,blocked:()=>mode||busy,quick,message});
 function showViews(open,focus=false){
  viewMenu.hidden=!open;
  action('view').setAttribute('aria-expanded',String(open));
  if(focus)(open?viewMenu.querySelector('[aria-pressed=true]'):action('view')).focus({preventScroll:true});
 }
 function reset(){
  input.reset();drag.clear();showViews(false);
 }
 function setupRide(){
  const o=modern?garageCar:carRoot,id=modern?vehicle.id:'period';
  view?.rememberOrbit(orbitCache);
  view?.dispose();
  view=createRaceCamera(o,id,canvas,space);
  view.restoreOrbit(orbitCache);
  camera=view.camera;camera.far=horizon;
  camera.aspect=surface.clientWidth/Math.max(1,surface.clientHeight);
  camera.updateProjectionMatrix();
  changeView(preferredView(activeRide()));
  if(mode)view.pause();
 }
 let rise=0,releaseRise=false,streetView=null;
 function startPose(){
  rise=0;releaseRise=false;streetView=null;
  const car=modern?vehicle:saloon;
  auto=false;attr('auto',false);action('auto').disabled=!!(p.foot||car.aircraft);
  race=createTravel(space,car,(modern?garageCar:carRoot).userData.car,p.foot?parked:p);
  if(modern)sound.prime([car.id]);
  view.reset();
 }
 function populate(){
  party.removeFromParent();life?.dispose();street?.dispose();
  historicalLighting(houses,night);
  street=makeScene(net,plots,night,{trunk,leaf},tide);
  docks=waterfront(street.scene,net,night,plots.waterside);
  streetside(street.scene,venues,night);
  skywalks(street.scene,plots.district.spans,night);
  if(!night){
   daySky??=acquireDaySky(renderer);
   street.scene.background=daySky;street.scene.backgroundIntensity=.71;
  }
  street.scene.environment=night?environment:daySky;
  street.scene.environmentIntensity=night?.29:.99;
  street.scene.add(party);life=neighbourhood(street.scene,net,plots.waterside.stalls);
  renderer.shadowMap.enabled=!night;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.toneMappingExposure=night?1.16:1.17;
  attr('night',night);attr('people',traffic);
  dirty=true;lastLamp=-1;
 }
 function coordinates(dt){
  const r=race.player,car=p.foot?parked:p;
  carRoot.visible=!modern;
  const cockpit=viewMode==='cockpit'&&!p.foot;
  seated.visible=!p.foot&&!cockpit&&(!modern||!!modernCabin);
  if(garageCar)garageCar.visible=modern;
  if(rider)rider.root.visible=modern&&!p.foot;
  if(modern)garageCar.userData.car.setCockpitGlazing?.(cockpit&&!vehicle.twoWheeler);
  applyVehiclePose(modern?garageCar:carRoot,r,dt,race.flightSpace.walkSurfaces?.sole);
  beam.visible=night&&!p.foot&&!suit();
  if(beam.visible){
   const dx=Math.sin(car.heading),dz=Math.cos(car.heading);
   const level=r.flight?car.alt:r.road.y;
   beam.position.set(car.x+dx*1.97,.89+level,car.z+dz*1.97);
   beam.target.position.set(car.x+dx*17,level,car.z+dz*17);
   beam.color.setHex(modern?0xfff6ee:0xffda93);
  }
  walker.visible=p.foot;
  if(p.foot&&p.upstairs&&!crossing.stairs)p.y=upperFloor;
  else if(p.foot&&!crossing.ride&&!crossing.stairs&&!launchBoat.active){
   const curb=net.support(p.x,p.z);
   const floor=curb>=0?0:curb>=-4?-.036:net.garden(p.x,p.z)?-.085:-.059;
   p.y=terrace(p.x,p.z)??bridgeWalk(p.x,p.z)??net.pootung?.decking(p.x,p.z)??plank(p.x,p.z)??turfBed(p.x,p.z,p.y)?.floor??net.lung?.surface(p.x,p.z)?.floor??net.deckAt(p.x,p.z)?.y??net.pier(p.x,p.z)?.floor??(civicStep(p.x,p.z)||bandFloor(p.x,p.z)||(nearMarket(p.x,p.z)&&curb< -3.65?marketLevel(p.x,p.z):floor));
  }else if(!p.foot)p.y=0;
  walker.position.set(p.x,p.y+.005,p.z);walker.rotation.y=p.heading;
  if(p.foot)driver.walk(phase,p.speed);
 }
 function changeView(next,remember=false,focus=false){
  framed=false;tilt=0;alley=false;orbit=0;pitch=0;zoom=1;
  if(streetView)releaseRise=true;
  viewMode=next;
  view.setMode(next);
  const rig=modern&&garageCar.userData.car;
  if(rig)setRiderView(rig,rider,next);
  choices[1].textContent=insideLabel(activeRide());
  for(const b of choices)b.setAttribute('aria-pressed',String(next===b.dataset.view));
  if(remember){
   saveView(activeRide(),next);
   if(next==='manual'&&!p.foot)message(touchDevice?'拖动环绕　双指缩放':'拖动环绕　滚轮缩放',2.1);
  }
  action('view').textContent='视角';
  action('view').setAttribute('aria-label','切换视角，当前'+choices.find(b=>b.dataset.view===next).textContent);
  showViews(false,focus);
 }
 const destinationEye=new T.Vector3(),destinationFocus=new T.Vector3(),walkRotation=new T.Quaternion();
 function cameraAt(dt){
  if(watching){followRace(camera,clock-turfStart);return;}
  view.update(race,dt,p.foot?foot:null);
  if(p.foot){
   // At a scenic stop the camera may start across the parked car.
   // Lift above its roof until the line of sight to the walker clears.
   const eye=camera.position,body=modern?garageCar:carRoot;
   const dx=eye.x-p.x,dz=eye.z-p.z,d2=dx*dx+dz*dz;
   const ax=parked.x-p.x,az=parked.z-p.z,k=(ax*dx+az*dz)/(d2||1);
   if(k>0&&k<1.35){
    const radius=(modern?vehicle.width:saloon.width)*.5;
    const clear=Math.max(0,Math.sqrt(d2)*(1-k)+radius);
    const lift=clamp(1.6-Math.hypot(ax-k*dx,az-k*dz)/(radius+.1),0,1)*
     clamp(clear/(radius*1.5),0,1)*clamp(k*4,0,1);
    const height=body.position.y+(body.userData.car.dimensions?.y||1.82);
    if(lift>0&&eye.y<height+2.3){
     eye.y+=(height+2.3-eye.y)*lift;
     camera.lookAt(p.x,p.y+1.04,p.z);
    }
   }
   // A walking arrival may frame a tall façade. Yield to the first
   // movement or orbit without modifying the shared manual camera.
   if(rise){
    if(p.speed>.02)releaseRise=true;
    if(releaseRise)rise*=Math.exp(-7*dt);
    if(rise<.0001)rise=0;
    camera.rotateX(rise);
   }
   // These opposite-pavement views start at eye height. Keep using
   // the shared walking orbit underneath and yield on the first input.
   if(streetView){
    if(p.speed>.02)releaseRise=true;
    if(releaseRise)streetView.blend*=Math.exp(-9*dt);
    const {blend,tilt,heading,fov}=streetView;
    destinationEye.set(p.x,p.y+1.643,p.z);
    destinationFocus.set(p.x+Math.sin(heading),p.y+1.643+Math.tan(tilt),p.z+Math.cos(heading));
    walkRotation.copy(camera.quaternion);
    eye.lerp(destinationEye,blend);
    camera.lookAt(destinationFocus);
    camera.quaternion.slerp(walkRotation,1-blend);
    camera.fov+=(Math.min(85,fov+Math.max(0,1.35-camera.aspect)*22)-camera.fov)*blend;
    camera.updateProjectionMatrix();
    if(blend<.002)streetView=null;
   }
   limitFerryCamera(camera,p,crossing.ride,net.pier(p.x,p.z));
   walker.visible=Math.hypot(eye.x-p.x,eye.z-p.z)>.77||eye.y>p.y+2.31;
   return;
  }
  // Preserve the map's stationary arrival shot. As soon as driving or
  // manual orbit begins, the race camera has full control.
  if(!framed||viewMode!=='chase')return;
  const a=p.heading+orbit,dx=Math.sin(a),dz=Math.cos(a);
  const radius=(aerial()?6.1:7.86)*zoom,dist=radius*Math.cos(.135+pitch);
  const y=race.player.road.y;
  destinationEye.set(p.x-dx*dist,y+1.48+radius*Math.sin(.135+pitch),p.z-dz*dist);
  destinationFocus.set(p.x+dx*.9,y+2.45+tilt*dist,p.z+dz*.9);
  camera.position.copy(destinationEye);camera.lookAt(destinationFocus);
  space.clip(camera,{x:p.x,y:y+1.44,z:p.z},destinationFocus);
 }
 function hud(){
  if(clock>lastCaption)caption.textContent='';
  if(interior)return;
  const air=aerial(),armor=suit(),f=air&&race.player.flight;
  const parkedHere=!air||f.landed&&onStreet();
  const speed=armor?Math.hypot(p.speed,f.vy):Math.abs(p.speed);
  const venue=parkedHere&&nearDoor(venues,p,armor);
  const flightState=air&&(f.message||(!f.landed?(f.supersonicDrive?'超音速':f.sprinting?'冲刺':f.vy>.45?'爬升':f.vy<-.45?'下降':p.speed<.5?'悬停':f.forwardSpeed<0?'后飞':'前飞'):armor?(f.groundSpeed?f.runMix>.5?'跑步':'步行':'待命'):'已着陆'));
  find('.era-street').textContent=air?flightState+' · '+Math.round(f.height)+' 米':(p.foot&&(venue?.exhibition||venue?.futan||venue?.weihai||venue?.joffre||venue?.baxian||venue?.museum||venue?.jess||venue?.huxi||venue?.wayside||venue?.pootung||venue?.foochow||venue?.kiangse||venue?.works||venue?.mercier||venue?.wen?venue.label:quarterName(p.x,p.z)||net.lung.surface(p.x,p.z)?.label))||net.nearest(p.x,p.z).e.name;
  find('.era-zone').textContent=zikaweiDistrict(p.x,p.z)?'徐家汇':inLung(p.x,p.z)?'龙华':precincts[net.district(p.x,p.z)]||(nearMarket(p.x,p.z)?'老城厢':'');
  if(p.foot&&onPond(p.x,p.z))find('.era-street').textContent='九曲桥';
  if(p.foot&&venue?.onBridge)find('.era-street').textContent='湖心亭 · 宛在轩';
  find('.era-dial b').textContent=Math.round(speed*3.6);
  action('seat').hidden=!!armor;
  action('auto').disabled=!!(air||p.foot);
  action('seat').textContent=returnTrip()?'返回座驾':p.foot?'上车':'下车';
  action('horn').textContent=p.foot?'跑步':air?'地图':'鸣笛';
  find('[data-move=reverse]').textContent=p.foot||armor&&f.landed?'后退':air?'后飞':'倒车';
  find('[data-move=gas]').textContent=p.foot||armor&&f.landed?'前进':air?'前飞':'油门';
  find('.era-flight').hidden=!air;
  find('.era-pedals').hidden=air||p.foot;
  find('[data-move=free-rev]').textContent=modern&&vehicle.powertrain?.directDrive?'空挡':'轰油门';
  find('.era-extra').hidden=!armor;
  find('.era-stick').hidden=!(armor||p.foot);
  ui.classList.toggle('sticks',!!(armor||p.foot));
  ui.classList.toggle('in-flight',!!air);
  if(armor){
   find('[data-move=armor-fast]').textContent=f.landed?'跑步':'冲刺';
   find('[data-move=armor-mach]').hidden=f.landed;
  }
  keys.textContent=armor?'W S 前后　A D 转向　Shift 跑步 / 冲刺　K 超音速　E 上升　Q 下降　空格 悬停　G 地图':
   air?'E 起飞 / 上升　Q 下降 / 着陆　W S 前后飞　A D 转向　空格 悬停　G 地图':
   p.foot?'W A S D 移动　Shift 跑步　拖动环视　F 上车　E 入内　G 地图':
   'W 油门　S 制动 / 倒车　R 倒车　空格 漂移　M 轰油门　Shift 氮气　F 下车　G 地图';
  action('use').hidden=!venue;
  if(venue)action('use').textContent=speed>1.4&&!p.foot&&!armor?'停车后入内':'进入'+venue.label+(air?'　F':'　E');
  if(atClub()){
   const area=clubFloor();
   if(area?.label)find('.era-street').textContent=area.label;
   if(area?.cafe){
    action('use').hidden=false;action('use').textContent='翻阅《申报》'+(armor?'　F':'　E');
   }else if(watchable()){
    action('use').hidden=false;
    action('use').textContent=(watching?'返回看台':'跟随赛马')+(armor?'　F':'　E');
   }
  }
  const pier=crossing.berth(),ride=crossing.ride;
  const service=pier&&net.ferries.lines[pier.q.index];
  voyage.hidden=!(service?.long&&!crossing.approach);
  if(!voyage.hidden){
   if(boarding!==pier.q){
    boarding=pier.q;
    port.replaceChildren();
    for(const q of service.stops){
     if(q===boarding)continue;
     const km=Math.abs(service.distances[q.side]-service.distances[boarding.side])/1000;
     port.add(new Option(q.label+'　'+km.toFixed(1)+' 公里',String(q.side)));
    }
   }
   const selected=String(crossing.targetFor(boarding).side);
   if(port.value!==selected)port.value=selected;
  }
  if(ride||pier){
   action('use').hidden=false;
   const call=crossing.calling();
   find('.era-zone').textContent=ride?'黄浦江 · '+ride.ship.line.name:pier.q.label;
   find('.era-street').textContent=ride?(call?'停靠 '+call.label:'下一站 '+ride.ship.line.stops[ride.ship.to].label):service.name;
   keys.textContent='W A S D 移动　拖动环视　E '+(ride?'快进靠岸':'登船')+(call?'　F 下船':'')+'　G 地图';
   if(ride){
    action('seat').hidden=!call;
    if(call)action('seat').textContent='本站下船';
    const stop=ride.ship.line.stops[ride.to];
    action('use').textContent=ride.fast?'正在靠岸':ride.ship.line.long?'快进至'+stop.label+'　E':'快进靠岸　E';
    find('.era-dial b').textContent=Math.round((ride.ship.progress-ride.start)/(ride.end-ride.start)*100);
    find('.era-dial span').textContent='航程 %';
   }else action('use').textContent=crossing.approach?'停止引路　E':'乘船往'+crossing.targetFor(pier.q).label+'　E';
  }
  if(pier?.q.hall&&pier.v>17&&!crossing.approach)action('seat').textContent='上楼 · 水上饭店　F';
  if(p.upstairs||crossing.stairs){
   action('seat').hidden=true;
   action('use').hidden=!!crossing.stairs;
   action('use').textContent='返回候船处　E';
   find('.era-zone').textContent='北京路双层浮码头';
   find('.era-street').textContent=crossing.stairs?'楼梯':net.pier(p.x,p.z)?.q.index===0?'水上饭店':'楼上候船厅';
   keys.textContent='W A S D 移动　拖动环视　E 下楼　G 地图';
  }
  if(!ride)find('.era-dial span').textContent='公里 / 时';
  action('swap').disabled=fleet.disabled=!!(busy||(!parkedHere&&!returnToCurb())||ride||crossing.approach||p.upstairs||crossing.stairs);
  const embark=ferryStop(p);
  if(launchBoat.active||embark!==-1){
   find('.era-zone').textContent='苏州河 · 小沙渡';
   action('use').hidden=false;
   if(launchBoat.active){
    action('seat').hidden=true;fleet.disabled=action('swap').disabled=true;
    find('.era-street').textContent=launchBoat.calling?'渡船驶来':'开往'+launchBoat.target;
    find('.era-dial b').textContent=launchBoat.calling?'—':launchBoat.progress;
    find('.era-dial span').textContent='航程 %';
    action('use').textContent=launchBoat.fast?'正在靠岸':'快进靠岸　E';
   }else{
    find('.era-street').textContent=bankName[embark];
    action('use').textContent='乘船往'+bankName[1-embark]+'　E';
   }
  }
  fleetLabel();
  readMap.paint();
 }
 const subject=new T.Vector4();
 let lastDial=0;
 function render(dt=0,resetLife=false){
  const previousDial=lastDial;lastDial=clock;
  if(interior){
   interior.frame(renderer,0,camera.aspect,0,0,false,traffic,!!mode);
   dirty=false;return;
  }
  coordinates(dt);cameraAt(dt);
  const level=p.foot?p.y:aerial()?p.alt:race.player.road.y;
  const body=activeRide();
  const radius=p.foot||suit()?1.03:Math.min(2.66,Math.hypot(body.width,body.length)*.48);
  subject.set(p.x,level+((p.foot||suit())?.96:.82),p.z,radius);
  street.update(p.x,p.z,clock,p.alt,renderer,camera,traffic,clock-turfStart,watching,
   watching||!p.foot&&viewMode==='cockpit'?null:subject);
  if(!mode&&struckQuarter(previousDial,clock)){
   const a=camera.position;
   const q=plots.jess.byKey.get('scholar');
   const distance=Math.min(Math.hypot(a.x-tower.x,a.y-11.632,a.z-tower.z),
    Math.hypot(a.x-q.x+q.b*27.65,a.y-13.074,a.z-q.z-q.a*27.65));
   audio.quarter(distance,!p.foot&&viewMode==='cockpit');
  }
  if(traffic&&!mode&&!night&&Math.abs(p.x+7751)<76&&Math.abs(p.z-30)<76){
   const a=camera.position,d=Math.hypot(a.x+7751,a.z-30,a.y-2);
   if(d<72)audio.score('jess',0,true,Math.min(1,13/(1+d))*(1-d/72)**2*(viewMode==='cockpit'?.36:1));
  }
  if(traffic&&!mode&&nearClub(p.x,p.z))hooves(camera,clock-turfStart,audio);
  docks(p,clock,crossing.ships,traffic);
  life.update(p,p.foot?parked:p,clock,dt,traffic,audio,resetLife,phase,crossing.ships);
  life.clearCamera(camera.position);
  if(clock-stamp>.15||dirty){hud();stamp=clock;}
  if(!night&&(dirty||clock-lastLamp>.08)){renderer.shadowMap.needsUpdate=true;lastLamp=clock;}
  renderer.render(street.scene,camera);dirty=false;
 }
 function size(){
  resize(1.5);
  camera.aspect=surface.clientWidth/Math.max(1,surface.clientHeight);camera.updateProjectionMatrix();
  dirty=true;if(mode==='atlas')readMap.paint(true);
 }
 function display(next,focus){
  if(watching){watching=false;view.reset();}
  reset();mode=next;
  menu.hidden=mode!=='menu'&&mode!=='rides';map.hidden=mode!=='atlas';ui.hidden=!!mode;
  if(!menu.hidden){
   menu.classList.toggle('pick-only',mode==='rides');
   find('#old-options').textContent=mode==='rides'?'选择座驾':'上海 · 测试面板';
   menu.firstElementChild.scrollTop=0;
   const c=activeRide();
   rideTitle.textContent='当前座驾　'+c.full;
   rideTip.textContent=c.armor?'Shift 奔跑 / 冲刺 · E 起飞 · K 超音速':c.aircraft?'E 上升 · Q 下降 · 空格悬停':'';
   note.textContent=busy?'正在调车…':interior?'请先回到街上':returnToCurb()?'换车后将回到附近的停车处':inAir()||!onStreet()?'请先降落到道路上':
    fleet.disabled?'请先回到岸上':'';
   fleetLabel();
  }
  press.show(mode==='press');
  if(!map.hidden)readMap.locate(focus);
  const paused=!!(mode||interior);
  if(paused){view?.pause();sound.idle();}
  else view?.resume();
  audio.update(0,0,0,paused||modern);
  if(!mode)root.focus({preventScroll:true});
  else if(mode!=='press')(map.hidden?menu:map).querySelector('[data-old=back]')?.focus({preventScroll:true});
  dirty=true;
 }
 function buildInterior(venue,resume){
  function arrive(next){
   interior.dispose();buildInterior(venue,next);
  }
  // Terraces, the studios and the two galleries all look onto the live
  // street. Only hide the shells replaced by this particular interior.
  const high=new T.PerspectiveCamera(),turn=new T.Quaternion(),origin=new T.Vector3();
  const hidden=[];
  let located=false,omit;
  function skyline(local,roof,dt,outlook){
   if(!located){
    const site=outlook||{...sunSite,y:heights[9],omit:[sunSite.name]};
    turn.setFromAxisAngle(new T.Vector3(0,1,0),site.angle);
    origin.set(site.x,site.y-.085,site.z);
    omit=site.omit;
   }
   high.copy(local);high.position.applyQuaternion(turn).add(origin);
   high.quaternion.premultiply(turn);
   // Render only the distant street with the longer near plane. The
   // separate terrace pass retains centimetre-scale clipping at the rail.
   high.near=Math.max(local.near,Math.min(2.1,(origin.y-9)*.04));
   high.far=horizon;high.updateProjectionMatrix();
   const {x,y,z}=high.position;
   street.update(x,z,clock,y,renderer,high,traffic,clock-turfStart,false,null);
   // A night switch may recreate lazy shop meshes on the first update.
   if(!located){
    street.scene.traverse(o=>{if(omit.includes(o.name))hidden.push({o,visible:o.visible});});
    located=true;
   }
   life.update(p,parked,clock,dt,traffic,null,false,phase,crossing.ships);
   const clear=renderer.autoClear,density=street.scene.fog.density;
   for(const item of hidden){item.visible=item.o.visible;item.o.visible=false;}
   try{
    if(outlook?.panorama)street.scene.fog.density=Math.min(density,night?.00165:.00102);
    renderer.render(street.scene,high);
    if(roof){renderer.autoClear=false;renderer.clearDepth();renderer.render(roof,local);}
   }finally{
    street.scene.fog.density=density;
    for(const {o,visible}of hidden)o.visible=visible;
    renderer.autoClear=clear;
   }
  }
  interior=room({venue,driver,environment,ui,audio,guests:traffic,book,message,night,resume,arrive,skyline});
  renderer.shadowMap.enabled=false;renderer.toneMappingExposure=1.1;
 }
 function enter(v){
  if(!v||inAir()||!onStreet()||busy)return;
  if(!p.foot&&!suit()&&Math.abs(p.speed)>1.4){message('请停车后再入内');return;}
  if(!p.foot){
   p.speed=p.steer=p.vx=p.vz=0;Object.assign(parked,p);startPose();
  }
  const porch=atPorch(v,p,suit());
  if(suit()&&!curbside){
   const a=net.support(p.x,p.z)>0?p:v;
   curbside={x:a.x,z:a.z,heading:a.heading};
  }
  Object.assign(p,porch?v.lane:v.door,{speed:0,steer:0,foot:true});
  reset();running=false;readMap.guide(null);message('',0);
  buildInterior(v);
  ui.classList.add('indoors');ui.classList.remove('sticks','in-flight');
  for(const selector of ['.era-flight','.era-extra','.era-stick','.era-pedals'])find(selector).hidden=true;
  action('seat').hidden=false;fleet.disabled=action('auto').disabled=true;action('view').setAttribute('aria-label','室内视角');
  keys.textContent='W S　前后　 A D　转向　 E　互动　 F　离开　 G　地图';
  action('seat').textContent='回到街上';action('horn').textContent='地图';action('swap').disabled=true;fleetLabel();
  find('[data-move=reverse]').textContent='后退';find('[data-move=gas]').textContent='前进';
  display('');render();
 }
 function leave(){
  if(!interior)return;
  const v=venues.find(v=>v.passage&&v.passage===interior.exitSide||v.id===interior.exitStore)||interior.venue;
  interior.dispose();interior=null;party.add(walker);
  ui.classList.remove('indoors');renderer.shadowMap.enabled=!night;
  renderer.toneMappingExposure=night?1.16:1.17;
  const porch=v.lane&&Math.hypot(p.x-v.lane.x,p.z-v.lane.z)<.1;
  Object.assign(p,porch?v.lane:v.exit,{vx:0,vz:0,speed:0,steer:0,foot:true});
  if(modern&&vehicle.armor){
   p.foot=false;p.alt=v.onBridge?marketLevel(p.x,p.z):0;startPose();
  }else{
   foot.initialWalkHeading=headingOf(p.heading);
   if(v.railway)foot.initialOrbitY=.47;
  }
  reset();changeView(viewMode);view.resume();view.reset();dirty=true;hud();
  message(v.label+'　·　已回到街上');
 }
 function land(target,departure=false){
  launchBoat.reset();crossing.reset();leave();readMap.guide(null);sound.idle();
  const {x,z,heading}=target;
  // A ticket requests the selected vehicle. The explicit walking pins
  // on the paper map can still take us past the kerb on foot.
  if(!nearClub(p.x,p.z)&&nearClub(x,z)||departure)turfStart=clock;
  excursion=!!target.stroll&&!aerial()&&!(departure&&modern);
  Object.assign(p,{x,z,heading,foot:false,speed:0,steer:0,alt:0});
  if(aerial())Object.assign(p,fitVehicle(net,p,vehicle));
  Object.assign(parked,p);
  startPose();changeView(viewMode);display('');
  const centre={'城隍庙':[-719,-280],'外滩信号台':[-806,-1032],
   '福开森路南口':[-5958,2191],'外白渡桥':[-1001,-2170],'跑马厅':[-2760,-974]}[target.label];
  if(centre){
   framed=true;
   orbit=wrap(Math.atan2(centre[0]-x,centre[1]-z)-heading);
   if(target.label==='福开森路南口'){zoom=1.44;pitch=.098;tilt=.195;}
   if(target.label==='城隍庙'){pitch=.256;zoom=1.32;tilt=.33;}
  }
  const towards=target.corner?target.facade:target.door||target.facade;
  if(towards){
   framed=true;orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading)*(target.facade?.59:.79);
   pitch=target.facade?.065:.14;zoom=target.facade?1.48:1.12;
   if(target.harbour){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    // Compose above the parked car, below the sign and roofline.
    zoom=target.harbour.w>80?1.74:1.31;pitch=.188;tilt=-.033;
   }
   if(target.riverLot){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    pitch=.05;zoom=target.riverLot.wharf?1.34:.70;tilt=.13;
   }
   if(target.garden||target.gate){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    pitch=target.garden?.145:.064;zoom=target.garden?1.28:1;
   }
   if(target.boulevard){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    zoom=target.wenStreet?.948:1.14;pitch=.085;tilt=target.tilt??0;
    if(target.koukaza){
     const frames={college:[1,1.672,.134,.117],nicholas:[.87,2.005,.057,.311],
      peter:[.99,1.422,.103,.192],credit:[.719,1.531,.068,.19]};
     const [fraction,distance,lift,aim]=frames[target.siteCenter.key];
     orbit*=fraction;pitch=lift;zoom=distance;tilt=aim;
    }
    if(target.ferguson){
     const key=target.siteCenter.key;
     const corner=key==='midan'||key==='guofumen';
     orbit*=key==='mansion'?.495:corner?1.237:.912;
     zoom=key==='mansion'?1.906:target.reach>9?1.419:1.675;
     pitch=key==='mansion'?.061:.098;
     tilt=key==='mansion'?.388:corner?.278:key==='jardin'?.101:.218;
    }
    if(target.westEnd){
     const key=target.siteCenter.key;
     const frame=({paramount:[.862,2.927,.116,.548],ching:[1,1.589,.249,.337],
      brigade:[1,1.41,.131,.412],depot:[.938,1.384,.118,.092],burlington:[1,1.573,.084,.139],
      plaza:[1,1.208,.082,.309]})[key]??[1,1.449,.07,.112];
     orbit*=frame[0];zoom=frame[1];pitch=frame[2];tilt=frame[3];
    }
    if(target.nantao){
     const key=target.siteCenter.key;
     // Narrow lanes and projecting arcade roofs limit the arrival shot.
     zoom=({tung:.84,watch:1.78,guild:1.361,mission:1.44,eastfilm:1.51,water:1.51})[key]??1.81;
     pitch=key==='guild'?.093:key==='tung'?.035:.072;
     tilt=({tung:.351,watch:.43,guild:.173,mission:.291})[key]??target.tilt;
    }
    if(target.hongkew){
     const q=target.siteCenter;
     if(q.key==='hongde'){orbit*=.69;zoom=2.391;pitch=.111;tilt=.413;}
     else if(q.key==='uchiyama'||q.key==='gongfei'){orbit*=.916;zoom=1.449;tilt=.228;}
     else if(q.key==='dalu')tilt=.145;
    }
   }else if(target.creek){
    const {key}=target.siteCenter;
    const [fraction,distance,lift,aim]={
     embank:[.57,2.413,.133,.37],tianhou:[1,1.27,.067,.142],assembly:[.94,1.33,.046,.21],
     shenyu:[.69,1.515,.067,.134],packing:[.66,1.556,.053,.21],industrial:[.67,1.81,.076,.248],
     sihang:[.635,2.204,.108,.337],continental:[.672,2.181,.101,.331],gas:[.7,2.07,.113,.241],
     broadway:[.71,2.863,.184,.491],rowing:[.79,1.341,.078,.117],russian:[.86,.98,.041,.186],
     church:[.55,2.264,.118,.344],astor:[.445,1.86,.096,.33],capitol:[.79,1.944,.078,.274]
    }[key];
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading)*fraction;
    zoom=distance;pitch=lift;tilt=aim;
   }else if(target.id==='palace'){
    orbit=wrap(target.angle+Math.PI-heading)*.736;
    zoom=1.884;pitch=.091;tilt=.299;
   }else if(target.retail){
    const span=target.id==='newwing';
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading)*(span?.155:.662);
    zoom=span?1.207:1.528;pitch=.052;tilt=span?.228:.213;
   }else if(target.corner){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    zoom=target.corner==='cross'?1.13:1.43;pitch=.036;tilt=target.corner==='cross'?.15:.23;
   }else if(target.turf){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    zoom=2.04;pitch=.101;tilt=target.turf==='clock'?.265:.191;
   }else if(target.railway){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    zoom=target.railway==='west'?1.79:1.48;pitch=.108;tilt=.107;
   }else if(target.lung){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    const tower=target.lung==='pagoda';
    zoom=tower?2.64:target.lung==='garden'?2.15:1.68;pitch=.089;tilt=tower?.307:.088;
   }else if(target.sicca){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    const church=target.sicca==='ignatius';
    zoom=church?3.12:target.sicca==='college'?2.32:1.63;pitch=.064;tilt=church?.486:target.sicca==='sicca'?.053:.145;
    if(target.sicca==='bazaar'){orbit=.077;zoom=1.01;pitch=.134;tilt=.038;}
   }else if(target.civic){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading);
    zoom=1.86;pitch=.136;tilt=.112;
    if(target.civic==='gym'||target.civic==='station')orbit=wrap(orbit+.34);
    if(target.civic==='aviation')orbit=wrap(orbit-.21);
   }else if(target.id==='cable'){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading)+.27;
    zoom=2.31;pitch=.026;tilt=.49;
   }
   else if(target.site){
    orbit=wrap(Math.atan2(towards.x-x,towards.z-z)-heading)*.975;
    alley=!!target.site.alley;
    if(alley)orbit=wrap(target.site.angle+Math.PI-heading);
    pitch=.025;zoom=target.site.id==='guotai'?1.31:1.75;
    tilt=target.number?clamp(Math.tan(.5*Math.atan2(target.site.h,
     12+Math.hypot(towards.x-x,towards.z-z)))+.02,.13,.49):clamp(target.site.h*.008,.08,.24);
   }
  }
  curbside=null;
  const launch=target.stroll&&suit()&&walkingLaunch(space,target.stroll);
  if(launch){
   curbside={x:p.x,z:p.z,heading:p.heading};
   Object.assign(p,launch);
   framed=false;startPose();message(target.label+'　·　'+(touchDevice?'摇杆移动':'W A S D 移动'),2.8);
  }else if(excursion){
   Object.assign(p,target.stroll,{foot:true,vx:0,vz:0,alt:0});
   framed=false;running=false;
   rise=target.stroll.lookUp||0;
   if(target.stroll.streetView)streetView={...target.stroll.streetView,blend:1};
   foot.initialWalkHeading=headingOf(p.heading);
   foot.initialOrbitY=target.boulevard?target.stroll.pitch:target.retail?.117:target.turf?target.stroll.pitch:target.lung==='monastery'?.39:target.lung==='airstrip'?.42:target.lung==='float'?.55:target.lung==='hangar'?.57:target.lung?.36:target.civic==='arena'?.41:target.civic==='turf'?.08:target.restaurant?.57:target.ferry?.11:target.onBridge?.82:target.label==='得意楼'?1.046:target.label==='九曲桥'?.245:-.14;
   view.reset();
   message(target.label+'　·　车辆停在'+target.name,3.1);
  }else{
   if(modern||viewMode!=='chase')framed=false;
   message((target.label||target.e.name)+'　·　靠左行驶',2.8);
  }
  render(0,true);
 }
 let running=false;
 function door(){
  if(launchBoat.active)return;
  if(crossing.ride){if(crossing.stepOff())hud();return;}
  if(crossing.stairs||crossing.restaurant()){hud();return;}
  if(inAir()||!onStreet()){message('请先降落到道路上');return;}
  if(suit()){message('靠近场馆后按 F 进入');return;}
  if(p.foot){
   const v=nearDoor(venues,p);
   if(Math.hypot(p.x-parked.x,p.z-parked.z)>4.5&&(!v||v!==nearDoor(venues,parked))&&!returnTrip()){message('请先回到车旁，小地图上深绿色方块是车辆。');return;}
   crossing.reset();Object.assign(p,parked);running=excursion=false;
  }else{
   if(Math.abs(p.speed)>1.4){message('请先停车');return;}
   p.speed=p.steer=p.vx=p.vz=0;Object.assign(parked,p);
   for(const side of (alley&&framed?[-1,1]:[1,-1])){
    const dist=framed&&Math.sin(orbit)*side>.8?2.39:1.56;
    const x=p.x+Math.cos(p.heading)*dist*side,z=p.z-Math.sin(p.heading)*dist*side;
    if(net.support(x,z,true)<.2||net.deckAt(x,z)?.side>5.4)continue;
    p.x=x;p.z=z;p.foot=true;break;
   }
  }
  if(p.foot){
   if(framed)p.heading+=orbit;
   foot.initialWalkHeading=headingOf(p.heading);
   startPose();
  }
  reset();framed=false;view.reset();dirty=true;hud();
  message(p.foot?'步行 · 靠近车辆可上车':'已上车');
 }
 function fleetLabel(){
  highlight(modern?vehicle.id:null,busy||fleet.disabled);
  if(busy)return;
  action('swap').textContent=modern&&fleet.value===vehicle.id?'换回老式轿车':'带入所选座驾';
 }
 async function swap(){
  if(busy||interior||inAir()||(!onStreet()&&!returnToCurb())||launchBoat.active||crossing.ride||crossing.approach||p.upstairs||crossing.stairs)return;
  const next=cars.find(c=>c.id===fleet.value);
  if(!next)return;
  const bring=!modern||vehicle!==next;
  const point=p.foot?parked:returnToCurb()?curbside:p;
  const equip=bring&&next.armor&&p.foot;
  const fit=equip?walkingLaunch(space,p):fitVehicle(net,point,bring?next:saloon);
  if(equip&&!fit){note.textContent='这里没有足够的落脚空间，请移到平坦处再穿戴。';return;}
  if(!fit){
   note.textContent=net.support(point.x,point.z)<0?'请先回到车道':'这辆座驾需要更宽的路段，请先在地图选一条主路。';return;
  }
  busy=true;action('swap').disabled=fleet.disabled=true;fleetLabel();
  try{
   note.textContent='';
   if(bring&&(!garageCar||next!==vehicle)){
    action('swap').textContent='正在调车…';
    const o=await createCar(next.id);
    let seat;
    try{
     if(!ended&&!next.armor&&(next.twoWheeler||next.aircraft)){
      const {mountedDriver}=await import('../race-drivers.js');
      seat=await mountedDriver(o,next,appearance);
     }
    }catch(err){releaseCar(o);throw err;}
    if(ended){seat?.dispose();releaseCar(o);return;}
    seated.removeFromParent();
    rider?.dispose();rider=seat;
    if(garageCar){party.remove(garageCar);releaseCar(garageCar);}
    vehicle=next;garageCar=o;party.add(o);
    modernCabin=next.aircraft||next.twoWheeler?null:getDriverCabin(o,vehicle.id);
   }
   modern=bring;excursion=false;sound.idle();
   curbside=equip?{x:point.x,z:point.z,heading:point.heading}:null;
   Object.assign(p,{heading:point.heading,alt:0},fit);
   p.foot=false;p.speed=p.steer=p.vx=p.vz=0;
   if(modern&&modernCabin){
    const {seat,ceiling}=modernCabin;
    const scale=Math.min(1,(ceiling-seat[1]-.018)/.88);
    seated.position.set(seat[0],seat[1]-.67*scale,seat[2]);
    seated.scale.setScalar(scale);seated.rotation.y=Math.PI;garageCar.add(seated);
   }else{
    sedan.add(seated);
    seated.position.set(-.33,0,-.244);seated.scale.setScalar(1);seated.rotation.y=0;
   }
   running=false;
   setupRide();startPose();display('');
   message(modern?'已带入 '+vehicle.full:'已换回老式轿车');
  }catch(e){console.error(e);note.textContent='载入失败，请重试或选择其他座驾。';message('调车失败，打开座驾可重试',6);}
  finally{busy=false;action('swap').disabled=fleet.disabled=false;fleetLabel();}
 }
 function advance(start,end,flags){
  if(ended)return false;
  if(mode){if(dirty&&flags.render)render();return;}
  const dt=Math.max(0,Math.min(.095,(end-start)*.001));clock+=dt;
  const keys=input.read(start,end,flags.controlsEnabled,activeRide(),p.foot);
  if(interior){
   if(clock>lastCaption)caption.textContent='';
   interior.frame(flags.render?renderer:null,dt,camera.aspect,keys.walkForward||0,-(keys.walkX||0),keys.run,traffic,false);
   return;
  }
  if(framed&&(auto||keys.gas||keys.reverse||keys.brakeReverse||keys.ascend||keys.supersonic||keys.boost||keys.walkForward||keys.left||keys.right||Math.abs(p.speed)>.3)){
   framed=false;view.reset();
  }
  if(watching&&(!watchable()||keys.walkForward||keys.walkX||keys.ascend||keys.supersonic||keys.gas||keys.reverse)){watching=false;view.reset();dirty=true;}
  const onFerry=crossing.step(dt,p.foot&&running?{...keys,run:true}:keys,view.walkHeading(),clock);
  if(p.foot){
   if(launchBoat.active){
    const shore=launchBoat.step(p,dt,clock);
    if(shore){message('已抵达'+shore,2.5);dirty=true;}
   }else if(!onFerry)walkStreet(net,p,dt,{...keys,run:running||keys.run},view.walkHeading());
   phase+=p.speed*dt*(p.speed>3?2.5:4.6);
  }
  stepSteeringFrame(keys,dt,(step,frame)=>{
   const trafficBodies=traffic?life.vehicles:null;
   if(p.foot){
    race.step(step,{},false,true);
    if(!race.player.flight&&trafficBodies)race.streetContacts(trafficBodies,null,step,true);
   }else advanceTravel(race,p,step,frame,trafficBodies,auto);
  },race.contactStep());
  if(flags.render)render(dt);
  else life.update(p,p.foot?parked:p,clock,dt,traffic,null,false,phase,crossing.ships);
  if(flags.render||flags.latest){
   if(modern){
    if(audio.enabled){
     ear.right.set(1,0,0).applyQuaternion(camera.quaternion);
     ear.forward.set(0,0,-1).applyQuaternion(camera.quaternion);
     ear.up.set(0,1,0).applyQuaternion(camera.quaternion);
     ear.position.copy(camera.position);ear.mode=p.foot?'on-foot':viewMode;
     ear.cabin=!p.foot&&viewMode==='cockpit'&&!vehicle.twoWheeler&&!vehicle.armor;
     ear.cabinSeal=ear.cabin?.96:0;ear.onFootMix=p.foot?1:0;ear.simulationStep=dt;
     sound.drive(race,ear,end/1000);
    }
   }else audio.update(p.foot?0:p.speed,p.foot?0:race.player.engine.load,p.foot?Math.hypot(p.x-parked.x,p.z-parked.z):0,false);
  }
 }
 function cleanup(){
  view?.rememberOrbit(orbitCache);
  ended=true;loop?.dispose();controls.abort();input.dispose();view?.dispose();audio.dispose();sound.idle();
  interior?.dispose();rider?.dispose();
  seated.removeFromParent();
  if(garageCar){party.remove(garageCar);releaseCar(garageCar);}
  seated.getObjectByName('body').geometry.dispose();
  driver.dispose();
  party.removeFromParent();disposeObjects(party);
  life?.dispose();street?.dispose();
  if(daySky)releaseDaySky(renderer);
  trunk.geom.dispose();leaf.dispose();
  renderer.shadowMap.enabled=saved.shadows;
  renderer.shadowMap.autoUpdate=saved.auto;renderer.shadowMap.type=saved.type;
  renderer.toneMappingExposure=saved.exposure;renderer.setPixelRatio(saved.ratio);
  renderer.shadowMap.needsUpdate=true;
  canvas.remove();
 }
 function handle(id,focus=false){
  if(ended||!id)return;
  if(watching){watching=false;view.reset();dirty=true;hud();if(id==='use')return;}
  if(id==='exit'){cleanup();close();return;}
  audio.start();
  if(id==='menu'||id==='atlas'||id==='rides'&&!interior)display(mode===id?'':id);
  else if(id==='back'||id==='fold')display('');
  else if(id==='leaf')press.turn();
  else if(id==='press-place')display('atlas',readMap.destination(press.place()));
  else if(id==='use'){
   if(interior)interior.interact();
   else if(inCafe())display('press');
   else if(watchable()){watching=true;dirty=true;hud();}
   else if(launchBoat.use(p)){
    if(!launchBoat.fast){
     streetView=null;foot.initialWalkHeading=headingOf(p.heading);foot.initialOrbitY=.275;view.reset();
     running=false;message(launchBoat.calling?'正在招船':'小沙渡 · 开往'+launchBoat.target);
    }
    hud();
   }
   else if(crossing.use(clock)){excursion=false;running=false;hud();}
   else enter(nearDoor(venues,p,suit()));
  }
  else if(id==='view')interior?interior.cycle():showViews(viewMenu.hidden,focus);
  else if(id==='seat')interior?leave():door();
  else if(id==='horn'){
   if(interior||aerial())display('atlas');
   else if(p.foot){running=!running;message(running?'跑步':'步行');}else audio.horn();
  }else if(id==='deliver'&&interior?.venue.id==='postal'&&book.mail===3){
   leave();readMap.guide(venues.find(v=>v.id==='bourgogne'));display('');
   message('前往亚尔培路的步高里　·　到天井收信');
  }else if(id==='night'){
   night=!night;populate();
   if(interior){
    const {venue}=interior,resume=interior.saveView();
    interior.dispose();buildInterior(venue,resume);
   }
   display('');render(0,true);
  }
  else if(id==='people'){traffic=!traffic;attr('people',traffic);dirty=true;}
  else if(id==='auto'){auto=!auto;attr('auto',auto);}
  else if(id==='swap')swap();
  else if(id==='sound'){attr('sound',audio.toggle());if(!audio.enabled)sound.idle();}
  else if(id==='restart')land(net.visits[0]);
 }
 function quick(e){
  if(!viewMenu.hidden&&focusViewChoice(e,choices))return true;
  if(e.code==='Escape'){
   e.preventDefault();
   if(!e.repeat){
    if(!viewMenu.hidden)showViews(false,true);
    else if(!mode&&interior?.active)interior.halt();
    else display(mode?'':'menu');
   }
   return true;
  }
  if(mode==='press'){
   if(!['ArrowLeft','ArrowRight','KeyE','KeyF','KeyG'].includes(e.code))return false;
   e.preventDefault();
   if(!e.repeat){
    if(e.code.startsWith('Arrow'))press.page(e.code==='ArrowRight');
    else handle(e.code==='KeyG'?'press-place':'fold');
   }
   return true;
  }
  if(!mode&&!e.repeat&&/^Digit[0-9]$/.test(e.code)&&interior?.selectFloor(+e.code[5])){
   e.preventDefault();return true;
  }
  const useDoor=aerial()&&e.code==='KeyF'&&!inAir()&&(nearDoor(venues,p,suit())||watchable()||inCafe());
  const id=({KeyT:'menu',KeyG:'atlas',KeyV:interior?null:'rides',KeyF:useDoor?'use':'seat',KeyH:'horn',KeyC:'view',KeyE:aerial()?null:'use'})[e.code];
  if(!id||mode&&!['atlas','menu','rides'].includes(id))return false;
  e.preventDefault();
  if(!e.repeat&&!busy){
   if(id==='view'&&!interior)changeView(cycleView(viewMode),true);
   else handle(id);
  }
  return true;
 }
 try{
  readMap=mapControls(net,plots,root,p,parked,land,signal,venues,enter,()=>{leave();display('');},crossing);
  attr('sound',sound.enabled);
  listen(fleet,'change',()=>{note.textContent='';fleetLabel();});
  listen(find('.era-view'),'focusout',e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))showViews(false);});
  listen(root,'click',e=>{
   e.stopPropagation();
   const destination=e.target.closest('[data-walk]')?.dataset.walk;
   if(destination){audio.start();interior?.walkTo(destination);return;}
   const selection=e.target.closest('[data-view]')?.dataset.view;
   if(selection){changeView(selection,true,e.detail===0);return;}
   const id=e.target.closest('[data-old]')?.dataset.old;
   if(!busy||id==='exit')handle(id,e.detail===0);
  });
  listen(root,'pointerdown',e=>{if(!e.target.closest('.era-view'))showViews(false);},true);
  listen(window,'resize',size);listen(window,'blur',reset);
  // On the street the race camera owns the canvas, including pointer capture
  // and pinch-to-wheel switching. Interior first-person look is independent.
  for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(surface,name,e=>drag.delete(e.pointerId),true);
  listen(surface,'wheel',()=>{releaseRise=true;},{passive:true});
  listen(surface,'pointerdown',e=>{
   releaseRise=true;
   audio.start();
   if(!interior)return;
   e.preventDefault();e.stopPropagation();surface.setPointerCapture(e.pointerId);
   drag.set(e.pointerId,[e.clientX,e.clientY]);
  },true);
  listen(surface,'pointermove',e=>{
   const f=drag.get(e.pointerId);
   if(!interior||!f)return;
   const g=[...drag.values()].find(q=>q!==f);
   if(g)interior.zoom(Math.hypot(g[0]-f[0],g[1]-f[1])/Math.max(1,Math.hypot(g[0]-e.clientX,g[1]-e.clientY)));
   else interior.drag(e.clientX-f[0],e.clientY-f[1]);
   f[0]=e.clientX;f[1]=e.clientY;
  },true);
  listen(surface,'wheel',e=>{
   if(!interior)return;
   e.preventDefault();e.stopPropagation();interior.zoom(Math.exp(e.deltaY*.0013));
  },{capture:true,passive:false});
  const initial=readMap.destination(from)||net.visits[2];
  Object.assign(p,{x:initial.x,z:initial.z,heading:initial.heading});
  setupRide();size();populate();
  if(modernStart){
   const waiting=document.createElement('div');
   waiting.className='era-wait era-arrival';
   waiting.setAttribute('role','status');
   waiting.innerHTML='<b>上海　1936</b><p></p><button data-old="exit">返回现代</button>';
   waiting.querySelector('p').textContent='正在调来 '+vehicle.brand+' '+vehicle.full+'…';
   ui.inert=true;root.appendChild(waiting);
   try{await swap();}finally{waiting.remove();ui.inert=false;}
  }
  if(ended)return;
  land(initial,true);audio.start();input.enable();loop=createRaceLoop(advance);loop.start();
  if(modernStart&&!modern)message('未能载入所选座驾，已改用老式轿车。可在测试面板重试。',6);
 }catch(e){cleanup();throw e;}
}
