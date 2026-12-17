import * as T from 'three';
import {airOffice} from './aero-office.js';
import {buildingFair} from './building-fair.js';
import {airGallery} from './aero-gallery.js';
import {pastryRoom} from './pastry-room.js';
import {oldWing,newWing,sincere,sunStudio} from './arcade-halls.js';
import {newWorldHall} from './new-world.js';
import {ridePlan,elevatorMenu,figures,floors} from './sun-lifts.js';
import {buildRoom as store} from './sun-store.js';
import {buildRoom as theatre} from './grand-room.js';
import {buildRoom as ballroom} from './cathay-room.js';
import {sienchow,chien,firstHall,eastHall,tsebin,collegeGym,collegeMess,yenHouse,peilin} from './fudan-rooms.js';
import {gardenWu,zhangHall,qiuHouse,chingVilla,yatesBank,pingAn,country} from './weihai-rooms.js';
import {guotai,tchaka,renaiss,auditorium,joffre64,mother} from './joffre-rooms.js';
import {nanking,golden} from './baxian-theatres.js';
import {baxMarket,baxYM} from './baxian-rooms.js';
import {ras,youth,industrial,gibb,capitol} from './museum-rooms.js';
import {scholar,low,unionHall,newScience} from './jessfield-rooms.js';
import {juxing,hongshou,pressWorks,union} from './huxi-rooms.js';
import {eastSea,broadStage,ohel,shenMarket} from './wayside-rooms.js';
import {bonded,paperMill,engineShop,shangwu} from './pootung-rooms.js';
import {chunghwa,worldBook,shenbao,tienchan,metropole} from './foochow-rooms.js';
import {trinity,cathedralSchool} from './kiangse-rooms.js';
import {pumping,meters,weaving} from './yangtszepoo-rooms.js';
import {cercle,mansions,grosvenor,modes} from './mercier-rooms.js';
import {newsroom,ritual,classics,specimens} from './wenmiao-rooms.js';
import {college,peter,nicholas} from './koukaza-rooms.js';
import {normandie,coiffeur} from './normandie.js';
import {paramount,burlington} from './paramount.js';
import {ching} from './jingan-temple.js';
import {guild} from './merchant-yard.js';
import {tung,dada} from './nantao-rooms.js';
import {bookshop,coffee,home} from './hongkew-rooms.js';
import {printRoom} from './shenyu.js';
import {assemblyRoom,sihangRoom} from './suzhou-rooms.js';
import {astorRoom,broadwayRoom} from './creek-rooms.js';
import {postal} from './postal.js';
import {greatworld} from './greatworld.js';
import {bourgogne} from './bourgogne.js';
import {airhaven} from './airhaven.js';
import {ignatius,bibliotheca} from './zikawei-rooms.js';
import {terminus} from './terminus.js';
import {library} from './library.js';
import {wanzai} from './wanzai.js';
import {silverRoom} from './east-rooms.js';
import {palaceRoom} from './palace-room.js';
import {photoRoom} from './studio.js';
import {cable} from './cable.js';
import {aurore} from './aurore.js';
import {hall,illustration} from './hall.js';
import {ensemble} from './ensemble.js';
import {disposeObjects} from './scenery.js';
import {projector} from './film.js';
import {wrap,clamp} from './network.js';

export const interiors={buildingFair,airGallery,airOffice,sienchow,chien,firstHall,eastHall,tsebin,collegeGym,collegeMess,yenHouse,peilin,gardenWu,zhangHall,qiuHouse,chingVilla,yatesBank,pingAn,country,guotai,tchaka,renaiss,auditorium,joffre64,mother,nanking,golden,baxMarket,baxYM,ras,youth,industrial,gibb,capitol,scholar,low,unionHall,newScience,juxing,hongshou,pressWorks,union,eastSea,broadStage,ohel,shenMarket,bonded,paperMill,engineShop,commercial:shangwu,chunghwa,worldBook,shenbao,tienchan,metropole,trinity,cathedralSchool,pumping,meters,weaving,cercle,mansions,grosvenor,modes,newsroom,ritual,classics,specimens,college,peter,nicholas,normandie,coiffeur,paramount,burlington,ching,tung,guild,dada,study:home,books:bookshop,cafe:coffee,press:printRoom,assembly:assemblyRoom,sihang:sihangRoom,astor:astorRoom,broadway:broadwayRoom,palace:palaceRoom,silver:silverRoom,photo:photoRoom,shendc:pastryRoom,wingon:oldWing,newwing:newWing,sincere,sunsun:sunStudio,daxin:store,grand:theatre,cathay:ballroom,postal,greatworld,bourgogne,aurore,cable,wanzai,library,terminus,ignatius,bibliotheca,airhaven,world:h=>newWorldHall(h,-1),worldsouth:h=>newWorldHall(h,1)};
// One ground overlay per interior. Soft contact at the wall returns and
// furniture bases without making every lamp cast a real-time shadow map.
function floorShade(h){
 const sized=h.venue.exhibition||h.storey||h.venue.creek||h.venue.hongkew||h.venue.nantao||h.venue.koukaza||h.venue.weihai||h.venue.joffre||h.venue.baxian||h.venue.museum||h.venue.jess||h.venue.wayside||h.venue.pootung||h.venue.foochow||h.venue.kiangse||h.venue.wen||h.venue.mercier||h.venue.ferguson||h.venue.westEnd,X=sized?h.width:10,Z=sized?h.depth:13;
 const map=illustration(X>26?960:480,X>26?1110:624,(c,w,height)=>{
  c.scale(w/(2*X),height/(2*Z));c.translate(X,Z);
  function shade(x,z,width,depth){
   for(let i=1;i<=12;i++){
    const margin=.82*(i/12)**2;
    c.fillStyle='rgba(25,10,4,.057)';
    c.fillRect(x-width/2-margin,z-depth/2-margin,width+margin*2,depth+margin*2);
   }
  }
  for(const o of h.solids)shade(o.x,o.z,o.w*.89,o.d*.88);
  if(h.floorOpening)c.clearRect(...h.floorOpening);
  for(const side of [-1,1]){shade(side*X,0,.12,2*Z);shade(0,Z*side,2*X,.12);}
 });
 const mesh=new T.Mesh(new T.PlaneGeometry(X*2,Z*2),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
 mesh.rotation.x=-Math.PI/2;mesh.position.y=.028;h.root.add(mesh);
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function walkable(h,x,z,r=.29){
 if(h.access&&!h.access(x,z,r))return false;
 return Math.abs(x)<(h.width??9.82)-r&&Math.abs(z)<(h.depth??12.86)-r&&
  !(h.nearby?.(x,z,r)??h.solids).some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r)&&
  !h.actors.some(a=>Math.abs(a.floor-(h.elevation?.(x,z)||0))<.4&&Math.hypot(x-a.x,z-a.z)<r+.24);
}

// A short, local walking route for touch users. Do not step diagonally
// through the corners of cases or the last row of the cinema.
export function aisle(h,p,goal){
 const stride=Math.ceil((h.depth??12.86)*2/.32)+3;
 const open=[{x:p.x,z:p.z,i:0,j:0}],seen=new Set([0]);
 for(let n=0;n<open.length;n++){
  const a=open[n];
  if(dist(a,goal)<.4){
   const list=[];
   for(let b=a;b.prev;b=b.prev)list.push(b);
   return list.reverse();
  }
  for(const [di,dj]of [[0,-1],[0,1],[1,0],[-1,0],[-1,-1],[-1,1],[1,-1],[1,1]]){
   const i=a.i+di,j=a.j+dj,key=i*stride+j;
   if(seen.has(key))continue;
   const x=p.x+i*.32,z=p.z+j*.32;
   if(!walkable(h,x,z)||(di&&dj&&(!walkable(h,x,a.z)||!walkable(h,a.x,z))))continue;
   seen.add(key);open.push({x,z,i,j,prev:a});
  }
 }
 return null;
}

export function room({venue,driver,environment,ui,audio,guests,book,message,night,resume,arrive,skyline}){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.045,119);
 const h=hall(),id=venue.id,sun=id==='daxin',level=resume?.level??1;
 h.level=level;h.storey=sun;h.venue=venue;h.book=book;
 const hotel=(id==='renaiss'||id==='country')&&level===1||id==='cercle'&&level===2||id==='paramount'&&level>1||id==='astor'||id==='cathay'||sun&&level===5,cinema=id==='grand'||id==='eastSea'||id==='capitol'||id==='guotai'||id==='nanking'&&level===2;
 let selector,bank,ride=resume?.ride;
 const body=driver.root,p={x:0,z:10.9,heading:Math.PI};
 const info=ui.querySelector('.era-room-info'),paper=ui.querySelector('.era-paper');
 const notify=ui.querySelector('.era-action small'),use=ui.querySelector('[data-old=use]');
 const view=ui.querySelector('[data-old=view]');
 let projection,third=false,pitch=cinema?.123:.085,zoom=1,phase=0,t=0,start=0,until=0,activity='',path,goal;
 h.screen=(...args)=>{projection=projector(h.root,...args);};
 h.night=night;
 interiors[id](h);
 if(h.spawn)Object.assign(p,h.spawn);
 if(h.entry!=null)p.z=h.entry;
 if(h.heading!=null)p.heading=h.heading;
 if(h.pitch!=null)pitch=h.pitch;
 let closeUp,facing;
 if(resume){
  Object.assign(p,resume.p);
  ({third,pitch,zoom,phase,t,start,activity}=resume);
  closeUp=h.actions.find(a=>a.id===activity&&a.camera);
 }
 const state={book,driver,p,night,playing:false,activity:'',elapsed:0};
 if(!venue.passage&&!h.outside&&id!=='library'&&id!=='terminus'&&id!=='ignatius'&&id!=='bibliotheca'&&id!=='airhaven')floorShade(h);
 const cast=ensemble(h,driver,hotel,guests);
 h.finish();
 scene.background=h.outside?null:new T.Color(h.sky??0x131a21);
 scene.environment=environment;scene.environmentIntensity=cinema?.13:.27;
 scene.add(h.root,body);
 const evening=night&&(venue.exhibition||venue.site||sun||venue.passage||venue.creek||venue.hongkew||venue.nantao||venue.koukaza||venue.futan||venue.weihai||venue.joffre||venue.baxian||venue.museum||venue.jess||venue.huxi||venue.wayside||venue.pootung||venue.foochow||venue.kiangse||venue.wen||venue.mercier||venue.ferguson||venue.westEnd);
 const ambient=new T.HemisphereLight(evening?0xdbcbb9:0xffefda,0xe5b698,cinema?1.31:evening?1.28:1.69);
 const beam=new T.DirectionalLight(0xffe4c0,cinema?.69:evening?.57:1.08);
 if(!night&&!cinema&&!h.outside){
  // Neutral daylight through the windows. Coloured lamps and materials
  // retain their own tones, as do rooms lit only for a performance.
  ambient.color.setHex(0xf0f5ff);ambient.groundColor.setHex(0xd4c6b7);
  ambient.intensity=1.94;beam.color.setHex(0xfffaf1);beam.intensity=1.21;
 }
 if(h.outside&&night&&id!=='palace'){
  ambient.color.set(0xb8c5dd);ambient.intensity=.69;beam.intensity=.22;
 }
 beam.position.set(-4,9,6);scene.add(ambient,beam);
 info.hidden=false;info.querySelector('b').textContent=h.title||(sun?'大新公司 · '+(level===1?'':figures[level]+' ')+floors[level]:venue.title);
 const list=info.querySelector('span');list.replaceChildren();
 const labels={buy1:'香水',buy2:'金笔',buy3:'呢帽',lift:'扶梯',film:'放映厅',ticket:'售票亭',dance:'舞池',tune:'乐队'};
 const cards=h.actions.map(a=>{
  if(a.short)labels[a.id]=a.short;
  const b=document.createElement('button');b.type='button';
  b.textContent=labels[a.id];b.dataset.walk=a.id;b.title='走到'+b.textContent;
  list.appendChild(b);return b;
 });
 const guide=id==='postal'?document.createElement('button'):null;
 if(guide){
  guide.type='button';guide.dataset.old='deliver';guide.textContent='引路去步高里';
  guide.title='回到街边，在地图上标出寄信到收信的路线';list.appendChild(guide);
 }
 function spot(){
  return h.actions.filter(a=>dist(a,p)<=a.radius).sort((a,b)=>dist(a,p)-dist(b,p))[0];
 }
 function hud(){
  const a=spot(),stop=bank?'取消选层':ride?'抵达'+figures[ride.to]:closeUp?'返回漫步':{film:'退出观影',dance:'结束共舞'}[activity];
  use.hidden=!stop&&!a;
  const label=stop||(a?(book.items.has(a.id)?'查看凭单':a.id==='ticket'&&book.ticket?'查看戏票':a.caption?.(book)??a.label):'');
  use.textContent=label?label+'　E':'';
  notify.textContent=bank?'点选楼层或按对应数字键':ride?(ride.id==='lift'?'自动扶梯':'升降机')+'　'+figures[level]+' → '+figures[ride.to]+'　'+floors[ride.to]:goal?'正走向'+labels[goal.id]:stop?closeUp?.note||'':a?a.detail:h.hint?.(book)||'点击左上角地点可自动步行';
  view.textContent=third?'跟随':'第一视角';view.hidden=!!activity;
  info.hidden=!!activity;ui.classList.toggle('observing',!!closeUp);
  if(guide)guide.hidden=book.mail!==3;
  for(const [i,b] of cards.entries())b.classList.toggle('at-stop',h.actions[i]===a);
  if(t>=until)paper.hidden=true;
 }
 function receipt(head,what,note){
  paper.hidden=false;paper.replaceChildren();until=t+4;
  for(const [tag,title]of [['small',head],['strong',what],['span',note]]){
   const el=document.createElement(tag);el.textContent=title;paper.appendChild(el);
  }
  audio.stamp();
 }
 function openBank(id){
  halt();bank=id;activity='elevator';
  selector=elevatorMenu(ui,level,id);hud();
 }
 function board(id,to){
  const plan=ridePlan(level,id,to);
  if(!plan)return;
  halt();ride=plan;activity=id;start=t;audio.stamp();hud();
 }
 function land(){
  const {landing,to}=ride;
  audio.stamp();
  arrive({p:{...landing},third,pitch:.026,zoom,phase,t,start:t,activity:'',level:to});
 }
 function halt(){
  selector?.remove();selector=bank=ride=null;
  activity='';path=goal=closeUp=facing=null;paper.hidden=true;
  driver.walk(0,0);hud();
 }
 function walkTo(key){
  if(bank&&key.startsWith('level-')){board(bank,Number(key.slice(6)));return;}
  if(activity)halt();
  if(sun&&h.actions.some(a=>a.bank&&a.id===key)){openBank(key);return;}
  key=h.route?.(key,book,message)??key;
  const target=h.actions.find(a=>a.id===key);
  if(!target)return;
  paper.hidden=true;facing=null;goal=target;path=aisle(h,p,goal);
  if(!path){goal=null;message('请靠近过道再试');}
  hud();
 }
 function interact(){
  if(ride){land();return;}
  if(activity){halt();return;}
  const a=spot();if(!a)return;
  paper.hidden=true;path=goal=null;
  function inspect(){
   closeUp=a;activity=a.id;start=t;paper.hidden=true;
  }
  if(a.transfer){
   audio.stamp();
   arrive({level:a.transfer.level,p:a.transfer.p,third,phase,pitch:.019,zoom,t,start:t,activity:''});
   return;
  }
  if(a.bank){openBank(a.id);return;}
  if(a.id==='lift'){board('lift');return;}
  if(a.use){
   a.use({book,receipt,message,walkTo,audio,t,inspect,enabled:state.enabled});
  }else if(a.camera){
   inspect();
  }else if(a.id==='ticket'){
   book.ticket=true;
   receipt('大 光 明 大 戲 院','申城一日','池座　·　沿中间过道入场');
  }else if(a.id.startsWith('buy')){
   book.items.add(a.id);
   receipt('大 新 公 司　·　購 物 憑 單',labels[a.id]+'　壹件','已留存纪念品　'+book.items.size+' / 3');
  }else if(a.id==='tune'){
   if(id==='paramount'){
    book.westTune=1-(book.westTune||0);message(book.westTune?'乐队正在演奏《月下愚园》':'乐队正在演奏《回廊夜步》');
   }else{book.tune=1-book.tune;message(book.tune?'乐队正在演奏《初夜华灯》':'乐队正在演奏《浦江摇摆》');}
  }else if(id==='eastSea'&&a.id==='film'&&!book.eastTicket){
   message('请先到东海戏院售票窗领票');walkTo('eastTicket');
  }else if(id==='capitol'&&a.id==='film'&&!book.capitolTicket){
   message('请先到光陆大戏院的票房领票');walkTo('capTicket');
  }else if(id==='grand'&&a.id==='film'&&!book.ticket){
   message('请先到售票亭领票');walkTo('ticket');
  }else{
   paper.hidden=true;activity=a.id;start=t;
   if(activity==='film')audio.stamp();
  }
  hud();
 }
 function walk(dt,acc,turn,fast){
  const speed=fast?3.6:path&&(sun||venue.exhibition||venue.creek||venue.nantao||venue.koukaza||venue.futan||venue.weihai||venue.joffre||venue.baxian||venue.museum||venue.jess||venue.huxi||venue.wayside||venue.pootung||venue.foochow||venue.kiangse||venue.wen||venue.mercier||venue.ferguson||venue.westEnd||venue.retail||venue.passage||id==='palace')?3.42:2.13;
  let stride=0;
  if(acc||turn){path=goal=facing=null;paper.hidden=true;}
  if(path){
   if(venue.passage){
    const next=p.z+Math.sign(goal.z-p.z)*3;
    pitch+=(Math.atan2(h.elevation(0,next)-h.elevation(0,p.z),3)-.09-pitch)*-Math.expm1(-dt*4.5);
   }
   if(id==='nanking'&&level===1&&path.length){
    const next=path[Math.min(path.length-1,6)];
    const tilt=Math.atan2(h.elevation(next.x,next.z)-h.elevation(p.x,p.z),2.24);
    pitch+=(tilt-.047-pitch)*-Math.expm1(-dt*4.5);
   }
   let d=dt*speed;
   while(d>0&&path.length){
    const next=path[0],s=dist(next,p);
    const r=Math.min(1,d/Math.max(.00001,s));
    p.heading+=wrap(Math.atan2(next.x-p.x,next.z-p.z)-p.heading)*-Math.expm1(-dt*10);
    p.x+=(next.x-p.x)*r;p.z+=(next.z-p.z)*r;
    if(r===1)path.shift();
    stride+=r*s;d-=r*s;
   }
   if(!path.length){
    if(goal.look)facing=goal.look;
    else{
     p.heading=goal.id==='ticket'?-Math.PI/2:Math.PI;
     pitch=goal.id.startsWith('buy')?-.16:goal.id==='lift'?.32:.09;
    }
    path=goal=null;
   }
  }else{
   p.heading+=turn*dt*1.95;
   const n=Math.max(1,Math.ceil(dt*speed/.09)),d=dt*acc*speed/n;
   for(let j=0;j<n;j++){
    const x=p.x+Math.sin(p.heading)*d,z=p.z+Math.cos(p.heading)*d;
    const old={x:p.x,z:p.z};
    if(walkable(h,x,p.z)&&(!h.admit||h.admit(x,p.z,book)))p.x=x;
    if(walkable(h,p.x,z)&&(!h.admit||h.admit(p.x,z,book)))p.z=z;
    stride+=dist(p,old)*Math.sign(d);
   }
  }
  if(facing){
   const x=facing[0]-p.x,z=facing[2]-p.z,k=-Math.expm1(-dt*8);
   p.heading+=wrap(Math.atan2(x,z)-p.heading)*k;
   pitch+=(Math.atan2(facing[1]-1.62-(h.elevation?.(p.x,p.z)||0),Math.hypot(x,z))-pitch)*k;
  }
  phase+=stride*4.28;
  body.position.set(p.x,.017+(h.elevation?.(p.x,p.z)||0),p.z);body.rotation.y=p.heading;
  driver.walk(phase,dt>0?stride/dt:0);
 }
 function position(elapsed){
  const dx=Math.sin(p.heading),dz=Math.cos(p.heading);
  body.visible=false;
  camera.fov=63;
  if(closeUp){
   const [eye,focus,fov=52]=closeUp.camera;
   camera.position.fromArray(eye);camera.lookAt(...focus);
   const tangent=Math.tan(fov*Math.PI/360);
   camera.fov=closeUp.boardHalfWidth?
    2*Math.atan(Math.max(tangent,closeUp.boardHalfWidth/Math.abs(eye[2]-focus[2])/camera.aspect))*180/Math.PI:
    Math.min(93,2*Math.atan(tangent*Math.max(1,1.42/camera.aspect))*180/Math.PI);
  }else if(activity==='film'){
   if(h.seat){
    camera.position.fromArray(h.seat[0]);camera.lookAt(...h.seat[1]);
    camera.fov=2*Math.atan(Math.max(.42,.59/camera.aspect))*180/Math.PI;
   }else{
    camera.position.set(0,4.29,-4.18);camera.lookAt(0,5.2,-11.96);
    camera.fov=2*Math.atan(Math.max(4.22,5.69/camera.aspect)/7.7)*180/Math.PI;
   }
  }else if(ride){
   const u=clamp(elapsed/ride.span,0,1);
   if(ride.id==='lift'){
    const {dir,rise}=ride,z=(dir<0?.55:-8.6)+dir*9.15*u;
    camera.position.set(dir*1.05,1.59+rise*u,z);
    camera.lookAt(dir*1.05,1.59+rise*u+rise*.35*(1-u),z+dir*4);
   }else{
    const west=ride.id==='pleasure';
    const distance=3.8-2.41*Math.sin(u*Math.PI/2);
    camera.position.set(west?-25+distance:0,1.53,west?6.5:-27+distance);
    camera.lookAt(west?-25:0,2.197,west?6.5:-27);
   }
  }else if(activity==='dance'){
   body.visible=true;
   camera.position.set(3.32*Math.sin(.41*elapsed),1.62,3.32*Math.cos(.41*elapsed));
   camera.lookAt(0,1.11,0);
  }else{
   let distance=0;
   if(third){
    for(let d=.15;d<=2.81*zoom;d+=.12){
     if(!walkable(h,p.x-dx*d,p.z-dz*d,.125))break;
     if(h.elevation&&Math.abs(h.elevation(p.x-dx*d,p.z-dz*d)-body.position.y)>.49)break;
     distance=d;
    }
    body.visible=distance>.84;
   }
   const eye=(body.visible?1.18+.22*distance:1.619)+body.position.y-.017;
   if(!body.visible)distance=-.086;
   camera.position.set(p.x-dx*distance,eye,p.z-dz*distance);
   camera.lookAt(p.x+dx*2,eye+Math.tan(pitch)*(2+distance)-(body.visible?.55:0),p.z+dz*2);
   if(!third)camera.fov=clamp(63*zoom,39,86);
  }
  camera.updateProjectionMatrix();
 }
 let lastHUD=-1;
 function frame(renderer,dt,ratio,acc,turn,fast,enabled,paused){
  t+=dt;
  const elapsed=t-start;
  if(ride&&elapsed>=ride.span){land();return;}
  if(activity==='film'&&elapsed>23)halt();
  if(!activity)walk(dt,acc,turn,fast);
  const playing=!!h.concert?.(book)||hotel||activity==='record'||activity==='opera'||activity==='organ'||activity==='strings'||(id==='wanzai'&&!!book.sizhu)||activity==='film'||activity==='juggle'||(id==='bourgogne'&&book.record);
  if(!paused&&id==='sunsun')audio.score(book.band?'wanzai':'bourgogne',0,playing);
  else if(!paused)audio.score(activity==='record'?'bourgogne':id==='capitol'||id==='guotai'||id==='nanking'?'grand':h.score||id,id==='paramount'?book.westTune||0:book.tune,playing);
  cast(t,activity==='dance',enabled,activity==='juggle',playing);
  projection?.(elapsed,playing);
  if(cinema||h.seat){ambient.intensity=playing?.39:1.31;beam.intensity=playing?.21:.69;}
  state.ride=ride;state.enabled=enabled||activity==='juggle';state.playing=playing;state.elapsed=elapsed;state.activity=activity;
  for(const fn of h.animations)fn(t,dt,state);
  camera.aspect=ratio;position(elapsed);
  if(t-lastHUD>.11){lastHUD=t;hud();}
  if(renderer){
   h.beforeDraw?.(renderer,scene,state,body);
   if(closeUp?.outlook)skyline(camera,null,dt,closeUp.outlook);
   else if(h.outside)skyline(camera,scene,dt,h.outlook);
   else renderer.render(scene,camera);
  }
 }
 hud();
 return {venue,frame,interact,walkTo,halt,
  saveView(){return {p:{...p},third,pitch,zoom,phase,t,start,level,ride,activity:bank?'':activity};},
  selectFloor(n){if(!bank)return false;board(bank,n);return true;},
  get active(){return !!activity;},
  get exitStore(){return h.exitStore?.(p);},
  get exitSide(){return venue.passage?(Math.sign(p.z)||venue.passage):null;},
  cycle(){third=!third;hud();},
  zoom(k){zoom=clamp(zoom*k,.58,1.55);},
  drag(dx,dy){if(!activity){path=goal=facing=null;p.heading+=dx*.006;pitch=clamp(pitch+dy*.005,-.94,1.16);}},
  dispose(){
   selector?.remove();ui.classList.remove('observing');
   h.release?.();body.removeFromParent();driver.walk(0,0);
   disposeObjects(scene);info.hidden=paper.hidden=use.hidden=true;view.hidden=false;
   list.replaceChildren();notify.textContent='';
  }
 };
}
