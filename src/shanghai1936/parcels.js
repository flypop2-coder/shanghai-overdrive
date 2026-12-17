import {association} from './aero-plan.js';
import {college,onCampus} from './fudan-plan.js';
import {quarter,reserved as weihaiCourt} from './weihai-plan.js';
import {district as joffreDistrict,theatreLot} from './joffre-plan.js';
import {baxian as baxianDistrict} from './baxian-plan.js';
import {district as museumDistrict} from './museum-plan.js';
import {jessfield,footprint,campusArea} from './jessfield-plan.js';
import {inHuxi,huxi} from './huxi-plan.js';
import {inWard,wayside} from './wayside-plan.js';
import {berths,industrial} from './pootung-plan.js';
import {bookStreet} from './foochow-plan.js';
import {kiangse} from './kiangse-plan.js';
import {registerHotel,keepHotelCorners} from './bund-hotels.js';
import {koukazaDistrict} from './koukaza-plan.js';
import {district as mercierDistrict} from './mercier-plan.js';
import {wenmiao} from './wenmiao-plan.js';
import {parkLayout} from './koukaza-park.js';
import {avenue} from './ferguson-plan.js';
import {westSurvey,enclosures} from './bubbling-plan.js';
import {nantao} from './nantao-plan.js';
import {hongkew} from './hongkew-plan.js';
import {riverProperties} from './creek-plan.js';
import {eastLots} from './east-plan.js';
import {shops} from './shop-plan.js';
import {departments} from './arcade-survey.js';
import {retailBlocks,sunSite,sunRing} from './nanking-plan.js';
import {raceDistrict} from './race-plan.js';
import {lungSites,keepField,makeLungGround,frame as lungFrame} from './lunghwa-plan.js';
import {inCompound,townLots,local} from './zikawei-plan.js';
import {placeStations,railwaySurvey} from './rail-plan.js';
import {civicLots,civicAddress,onCivicGround} from './civic-plan.js';
import {bankLots,bankAddress,riverDistrict} from './river-towns.js';
import {ferryBoxes} from './ferry-plan.js';
import {approaches} from './garden-plan.js';
import {shipyards,worksLot} from './yangtszepoo-plan.js';
import {addresses,envelope,frontage} from './places.js';
import {nearMarket,precinct,structures} from './market-plan.js';
import {grid,random,contains} from './network.js';
import {historicLots} from './era-landmarks.js';
import {bundIds,station} from './bund-addresses.js';
// The open edges, including the old racecourse enclosure, do not have
// opposite shopfronts. Point-in-polygon on the infield alone leaves a
// strip of houses between the rail and the kerb.
function openEdge(x,z,e,side) {
 if(e.name==='黄浦滩路'&&z<-1920)return true;
 if(e.name==='马霍路'&&z<-399&&z>-785&&e.v*side<0)return true;
 if(e.name==='跑马厅路'&&x<-2355&&x>-2910&&e.u*side<0)return true;
 if(e.name==='静安寺路'&&x<-2510&&x>-2916&&e.u*side>0)return true;
 if(e.name==='虞洽卿路'&&z<-637&&z>-1184&&e.v*side>0)return true;
 if(x>-902&&x<-690&&z>-459&&z<-265)return true;
 if(x<-2800&&x>-2891&&z<-599&&z>-813&&x> -2892+(z+693)*.42)return true;
 return false;
}

// Main facade centre projected on the corresponding historic road, with
// normal pointing towards the carriageway. Distances between cross streets
// in the address data differ slightly from the architectural envelopes.
const lots=[
 ['cathay','黄浦滩路',-1018,-1691,1,0,'华懋饭店'],
 ['palace','黄浦滩路',-1022,-1640,1,0,'汇中饭店'],
 ['yokohama','黄浦滩路',-1002,-1769,1,0,'横滨正金银行'],
 ['jardine','黄浦滩路',-996,-1828,1,0,'怡和洋行'],
 ['club','黄浦滩路',-882,-1102,1,0,'上海总会'],
 ['customs','黄浦滩路',-996,-1406,1,0,'江海关'],
 ['hsbc','黄浦滩路',-983,-1334,1,0,'汇丰银行'],
 ['broadway','北苏州路',-1044,-2247,0,1,'百老汇大厦'],
 ['park','静安寺路',-2756,-1036,0,1,'国际饭店'],
 ['grand','静安寺路',-2828,-929,0,1,'大光明大戏院'],
 ['daxin','南京路',-2470,-1192,0,1,'大新公司']
];
function parcel(x,z,angle,w,d,other) {
 const a=Math.cos(angle),b=-Math.sin(angle);
 return {x,z,angle,w,d,a,b,...other};
}
// A rectangular envelope alone would place the tip of the V-shaped
// Astrid Apartments across both streets. Apply the separating-axis test
// to the measured wedge and the actual road strip.
function wedgeOverlap(A,B,pad){
 const corners=q=>(q.wedge?q.polygon:[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]])
  .map(([x,z])=>[q.x+q.a*x-q.b*z,q.z+q.b*x+q.a*z]);
 const a=corners(A),b=corners(B);
 for(const p of [a,b])for(let i=0;i<p.length;i++){
  const [x,z]=p[i],[X,Z]=p[(i+1)%p.length],dx=X-x,dz=Z-z;
  const axis=([u,v])=>u*dz-v*dx,r=pad*.5*Math.hypot(dx,dz);
  const s=a.map(axis),t=b.map(axis);
  if(Math.min(...t)>=Math.max(...s)+r||Math.min(...s)>=Math.max(...t)+r)return false;
 }
 return true;
}
export function overlaps(A,B,pad=0){
 if(A.wedge||B.wedge)return wedgeOverlap(A,B,pad);
 const dx=B.x-A.x,dz=B.z-A.z,c=Math.abs(A.a*B.a+A.b*B.b),s=Math.abs(A.a*B.b-A.b*B.a);
 return Math.abs(dx*A.a+dz*A.b)*2<A.w+c*B.w+s*B.d+pad &&
   Math.abs(dx*A.b-dz*A.a)*2<A.d+s*B.w+c*B.d+pad &&
   Math.abs(dx*B.a+dz*B.b)*2<B.w+c*A.w+s*A.d+pad &&
   Math.abs(dx*B.b-dz*B.a)*2<B.d+s*A.w+c*A.d+pad;
}
export function setPlots(net){
 const slots=grid(76),barriers=grid(65),scenic=[],blocks=[];
 for(const e of net.edges){
  const b=parcel((e.x+e.X)*.5,(e.z+e.Z)*.5,Math.atan2(-e.v,e.u),e.len+.32,e.w+4.3,{e});
  barriers.add(b,e.x,e.z,e.X,e.Z,18);
 }
 function clear(A){
  const r=Math.hypot(A.w,A.d)*.5;
  const list=r<17?barriers.at(A.x,A.z):barriers.near(A.x,A.z,r);
  for(const B of list)if(overlaps(A,B))return false;
  for(const B of (r<17?slots.at(A.x,A.z):slots.near(A.x,A.z,r)))if(overlaps(A,B,.4))return false;
  return true;
 }
 function store(A){
  slots.add(A,A.x,A.z,A.x,A.z,Math.hypot(A.w,A.d)*.5+18);
  (A.id?scenic:blocks).push(A);
 }
 const ferguson=avenue(net,parcel,slots,clear,dry);
 for(const q of net.ferries.docks)for(const item of ferryBoxes(q)){
  slots.add(item,item.x,item.z,item.x,item.z,Math.hypot(item.w,item.d)*.5+18);
 }
 for(const item of structures)slots.add(item,item.x,item.z,item.x,item.z,Math.hypot(item.w,item.d)*.5+8);
 const corners=retailBlocks(net,slots),turf=raceDistrict(net,slots);
 const pootung=berths(net,parcel,slots,clear,dry);
 for(const q of Object.values(departments))store({...q});
 for(const [id,name,x,z,ux,uz,label] of lots){
  if(id==='daxin'){store({...sunSite,polygon:sunRing});continue;}
  const p=net.nearest(x,z,name),e=p.e;
  const side=e.v*ux-e.u*uz>=0?1:-1;
  const theta=id==='cathay'?1.54:Math.atan2(e.v*side,-e.u*side);
  const [w,d,h]=historicLots[id];
  let found;
  const scales=id==='jardine'?[.64,.60,.57,.47]:id==='yokohama'?[.81,.76,.7]:[1,.93,.85,.76,.70,.66,.60,.57,.47];
  fit:for(const scale of scales)
   for(const depth of [1,.82,.65,.5])
    for(const shift of [0,2,-2,5,-5,9,-9,13,-13,17,-17,22,-22]){
     const k=side*(e.w/2+(id==='cathay'?8:4)+d*depth/2);
     const a=parcel(p.x-e.v*k+e.u*shift,p.z+e.u*k+e.v*shift,theta,w*scale,d*depth,{id,name:label,h});
     if(clear(a)){found=a;break fit;}
    }
  if(found){
   const entry=bundIds.get(id);
   if(entry)Object.assign(found,{road:name,desc:entry[6]});
   registerHotel(found);
   store(found);
  }
 }
 const monuments=[];
 function dry(a){
  for(const i of [-1,0,1])for(const j of [-1,0,1]){
   const x=a.x+(i*a.a*a.w-j*a.b*a.d)/2,z=a.z+(i*a.b*a.w+j*a.a*a.d)/2;
   if(net.wet(x,z)||net.garden(x,z)||(nearMarket(x,z)&&contains(precinct,x,z)))return false;
  }
  return true;
 }
 for(const [id,road,x,z,ux,uz,name,desc] of addresses){
  if(id==='waterworks'||id==='turbine'){
   const site=worksLot(id,parcel,{road,name,desc,h:envelope[id][2]});
   slots.add(site,site.x,site.z,site.x,site.z,Math.hypot(site.w,site.d)/2+18);
   monuments.push(site);continue;
  }
  if(id==='municipal'){
   // Interpolate between the Hankow and Foochow Road kerbs. The old
   // shallow footprint left room for another row in front of the SE gate.
   const X=-1371.85,Z=-1278.68,site=parcel(X,Z,-2.84888,126,119.5,{id,road,name,h:envelope[id][2],desc});
   if(!clear(site)||!dry(site))throw Error('工部局地块与道路冲突');
   slots.add(site,X,Z,X,Z,108);monuments.push(site);continue;
  }
  if(id==='guotai'){
   const a=theatreLot(parcel,{id,road,name,desc,h:envelope[id][2]});
   if(!clear(a)||!dry(a))throw Error('国泰大戏院用地冲突');
   slots.add(a,a.x,a.z,a.x,a.z,61);monuments.push(a);continue;
  }
  if(id==='consulate'){
   const [w,d,h]=envelope[id];
   const [X,Z]=net.plan.poi.find(p=>p[2]==='英國領事館');
   const site=parcel(X,Z,1.43,w,d,{id,road,name,h,desc});
   if(!clear(site)||!dry(site))throw Error('领事署与道路冲突');
   slots.add(site,X,Z,X,Z,56);monuments.push(site);
   continue;
  }
  const bund=bundIds.has(id);
  const p=bund?station(net,-z):net.nearest(x,z,road),e=p.e;
  const side=e.v*ux-e.u*uz>=0?1:-1,angle=Math.atan2(e.v*side,-e.u*side);
  const [w,d,h]=envelope[id];
  fit:for(const f of [1,.94,.86,.78,.68,.58,.48,.4])
   for(const along of (bund?[0,1,-1,2,-2,3,-3,4,-4]:[0,3,-3,6,-6,9,-9,13,-13,17,-17,22,-22,28,-28,36,-36]))
    for(const g of (bund?[1,.86,.7,.6,.5]:[1,.86,.7,.56,.42])){
     const k=side*(e.w/2+4.2+d*g/2);
     const a=parcel(p.x-e.v*k+e.u*along,p.z+e.u*k+e.v*along,angle,w*f,d*g,{id,road,name,h,desc});
     if(!clear(a)||!dry(a))continue;
     slots.add(a,a.x,a.z,a.x,a.z,Math.hypot(a.w,a.d)*.5+18);
     if(id==='bourgogne'||id==='jianye'){
      a.alley=id==='bourgogne'?1.84:2.21;
      const near=d*g/2+3.2;
      net.forecourts.push({x:a.x-a.b*near,z:a.z+a.a*near,u:a.b,v:-a.a,
       len:d*g+2.3,width:a.alley});
     }
     monuments.push(a);break fit;
    }
 }
 // Pier addresses from the historic building index, projected onto the
 // corresponding bank. Reserve their frontage before the ordinary plots.
 const docks=[];
 for(const [x0,z0,name] of net.plan.poi){
  if(!/碼頭$/.test(name)||x0<-500||x0>1800||z0>-2400)continue;
  function bank(x){
   let z=z0-40;
   while(z<z0+220&&!net.wet(x,z))z++;
   return z;
  }
  const shore=bank(x0),angle=Math.atan2(bank(x0-23)-bank(x0+23),46);
  if(!net.wet(x0,shore))continue;
  for(const w of [130,96,63,36]){
   const depth=w*.43;
   const q=parcel(x0-Math.sin(angle)*(depth*.5+8),shore-Math.cos(angle)*(depth*.5+8),
    angle,w,depth,{reserved:true,wharf:true,h:18,name});
   if(!dry(q)||!clear(q))continue;
   slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(w,depth)*.5+18);
   docks.push(q);break;
  }
 }
 // The two Keechong warehouses flanked a single public passage.
 // https://m.thepaper.cn/newsDetail_forward_15708778
 const warehouses=[];
 for(const side of [-1,1]){
  const name=side<0?'其昌西栈':'其昌东栈';
  const q=parcel(1367+side*46,-2322,Math.PI,74,33,{name,wharf:true,reserved:true,h:12});
  if(!dry(q)||!clear(q))continue;
  slots.add(q,q.x,q.z,q.x,q.z,60);
  docks.push(q);warehouses.push(q);
 }
 const wen=wenmiao(net,slots,parcel);
 const mercier=mercierDistrict(net,slots,parcel);
 const koukaza=koukazaDistrict(net,parcel,slots,clear,dry);
 const creek=riverProperties(net,slots,scenic),hk=hongkew(net,parcel,slots);
 const tracks=railwaySurvey(net,parcel,barriers);
 tracks.stops=placeStations(net,parcel,slots,barriers,clear,dry);
 const sicca=townLots(net,parcel,slots,barriers,clear,dry);
 const lung=lungSites(net,parcel,slots,barriers,clear,dry);
 const civic=[];
 for(const [kind,name,road,x,z,angle,w,d,h,alias,desc] of civicLots){
  const site=parcel(x,z,angle,w,d,{civic:kind,name,road,h,alias,desc,reserved:true});
  if(!dry(site)||!clear(site))continue;
  slots.add(site,x,z,x,z,Math.hypot(w,d)*.5+18);
  const address=civicAddress(net,site),p=address.walk,{x:X,z:Z}=address.facade;
  const lane=parcel((p.x+X)/2,(p.z+Z)/2,Math.atan2(-p.v,p.u),p.len+1,p.width*2+2,{});
  barriers.add(lane,p.x,p.z,X,Z,18);
  civic.push(address);
 }
 const aero=association(net,civic.find(o=>o.civic==='aviation'),civic.find(o=>o.civic==='museum'));
 const futan=college(net,parcel,slots,clear,dry,civic.find(o=>o.civic==='fudan'));
 const ports=[];
 for(const [kind,name,road,x,z,angle,w,d,h,alias,desc] of bankLots){
  const site=parcel(x,z,angle,w,d,{kind,name,road,h,alias,desc,reserved:true,wharf:true});
  if(!dry(site)||!clear(site))continue;
  slots.add(site,x,z,x,z,Math.hypot(w,d)*.5+18);
  ports.push(bankAddress(net,site));
 }
 const quay=nantao(net,parcel,slots,barriers,clear,dry);
 const weihai=quarter(net,parcel,slots,clear,dry);
 const westEnd=westSurvey(net,parcel,slots,barriers,clear,dry,monuments);
 const city=random(1936),hongkewFill=random(1936_11),nantaoFill=random(1936_12),north=random(19350316),southwest=random(191006);
 const eastStreets=new Set(['横街','其昌栈大街','东昌路','烂泥渡路','陆家渡路','冰厂田路']);

 // Lay out complete blocks deterministically, even when a player arrives
 // through the other end or revisits after loading a distant neighbourhood.
 function zone(x,z,e,r){
  // Shopfronts and lane housing in the pre-1937 riverside towns.
  if(eastStreets.has(e.name)){
   const k=r();
   if(e.name==='东昌路')return k<.58?'shikumen':k<.83?'old':'shop';
   if(e.name==='冰厂田路')return k<.28?'factory':'shikumen';
   if(e.name==='横街'||e.name==='其昌栈大街')return k<.80?'old':'shop';
   return k<.63?'old':k<.88?'shop':'shikumen';
  }
  if(e.name==='南京路')return r()<.25?'bank':'shop';
  if(e.name==='黄浦滩路'||(z<-1000&&z>-2140&&x>-1580&&x<-988&&r()<.74))return 'bank';
  if(z>-615&&z<1040&&x>-1690&&x<-172)return r()<.77?'old':'shop';
  if(e.name==='北四川路'||e.name==='熙华德路'||e.name==='百老汇路')return r()<.82?'shop':'bank';
  if(x>700&&z<-2900){
   let wharf=dockRoad[0];
   for(const a of dockRoad)if(Math.abs(x-a.x)<Math.abs(x-wharf.x))wharf=a;
   if(z>wharf.z-85||e.name==='杨树浦路')return r()<.86?'factory':'shop';
   return e.track?'shop':r()<.58?'shikumen':'factory';
  }
  if(x>250 || x>-360&&z<-2400||x>-700&&z>-100&&z<2500)return r()<.67?'factory':'old';
  if(x<-3850&&z>-760)return r()<.74?'villa':'shikumen';
  if(e.track||e.w>=12 || z<-515&&z>-1920&&x>-2860)return r()<.62?'shop':'bank';
  return r()<.75?'shikumen':'shop';
 }
 weihai.infill();
 const joffre=joffreDistrict(net,slots,parcel,clear,dry,monuments.find(q=>q.id==='guotai'));
 const baxian=baxianDistrict(net,slots,parcel,clear,dry,monuments.find(q=>q.id==='greatworld'));
 const museum=museumDistrict(net,parcel,slots,creek);
 const mills=huxi(net,parcel,slots,clear,dry);
 const ward=wayside(net,parcel,slots,clear,dry);
 const foochow=bookStreet(net,parcel,slots);
 const trinity=kiangse(net,parcel,slots,barriers,monuments.find(o=>o.id==='municipal'));
 const works=shipyards(net,parcel,slots,barriers);
 const dockRoad=net.edges.filter(e=>e.name==='杨树浦路');
 const outer=e=>Math.min(e.z,e.Z)<-6100||e.name==='西渡通道';
 keepHotelCorners(slots,scenic);
 const east=eastLots(net);
 for(const q of shops.concat(east))slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+18);
 const ranked=[...net.edges].sort((a,b)=>outer(a)-outer(b)||(b.w+4*b.track)-(a.w+4*a.track)||a.id-b.id);
 for(const e of ranked){
  if(e.bridge||e.len<10)continue;
  if(industrial((e.x+e.X)/2,(e.z+e.Z)/2)&&e.name!=='东昌路')continue;
  const fringe=outer(e),oldTown=e.name==='徐镇路';
  const r=e.southAddition?nantaoFill:e.northAddition?hongkewFill:fringe?north:e.z>3200&&e.x< -5400?southwest:city;
  const span=Math.max(1,Math.ceil(e.len/(e.w>=12?22:18)));
  const step=e.len/span;
  for(const side of [-1,1]){
   const angle=Math.atan2(e.v*side,-e.u*side);
   for(let j=0;j<span;j++){
    const along=(j+.5)*step,rx=e.x+e.u*along,rz=e.z+e.v*along;
    if((e.name==='黄浦滩路'||e.name.startsWith('法兰西外滩')||e.name==='外马路')&&e.v*side<0)continue;
    const town=fringe&&riverDistrict(rx,rz);
    if(fringe){
     // Keep the water side of the quay open. The long approaches pass
     // through fields, not a continuous belt of Yangshupu factories.
     if(e.name==='吴淞外马路'&&side*e.u>0)continue;
     const landing=e.name==='高桥码头路'&&rx<6000||e.name==='光华栈道'&&rx<4180||
      e.name==='西渡通道'&&rz< -3300||e.name==='同济南路'&&rz< -16310&&rz> -16800;
     if(r()<(town?.092:landing?.32:.922))continue;
    }else if(!oldTown&&(rx<-6600||rx>1450||rz<-3700||rz>2600)&&net.district(rx,rz)<0&&r()<.46)continue;
    if(onCivicGround(rx,rz)||inCompound(rx,rz)||keepField(rx,rz))continue;
    const type=oldTown?'old':fringe?(town&&r()<.23?'shop':'old'):zone(rx,rz,e,r);
    let model=Math.floor(r()*10);
    const east=eastStreets.has(e.name);
    if(town&&type==='shop')model=model%2?3:8;
    if(east&&type==='shop')model=[0,3,5,8][model%4];
    const setback=(type==='villa'?5+r()*4:3.85+r()*.6);
    const wide=step-(type==='villa'?2.6:.44);
    const deep=(type==='bank'||type==='factory'?21:15)+r()*4;
    for(let f=0;f<3;f++){
     const w=wide*[1,.78,.55][f],d=deep*[1,.87,.66][f];
     if(w<6.5)continue;
     const k=(d*.5+e.w*.5+setback)*side;
     const x=rx-e.v*k,z=rz+e.u*k;
     if(net.wet(x,z)||net.garden(x,z)||openEdge(x,z,e,side)||joffre.blocked(x,z)||onCampus(x,z)||weihaiCourt(x,z))break;
     if(x>-1185&&x<-1000&&z<-1923&&z>-2078)break;
     if(industrial(x,z)||inWard(x,z)||inHuxi(x,z)||(campusArea(x,z)||footprint(x,z)&&net.garden(x,z)))break;
    const house=parcel(x,z,angle,w,d,{type,model});
     if(east||town)house.street=e.name;
     if(!clear(house)||!dry(house))continue;
     if(net.wet(x-e.v*side*d*.47,z+e.u*side*d*.47))continue;
     store(house);break;
    }
   }
  }
 }
 // The street survey shows several packed rows north of the market
 // mouth. Keep a passage through each row, and fit against the same
 // creek / road / approach tests as all other shop lots.
 const market=sicca.find(v=>v.sicca==='bazaar').siteCenter;
 function cottages(anchor,u,v,count,angle,w,d){
  for(let j=0;j<count;j++){
   const c=local(anchor,u+(w+.73)*j,v);
   const house=parcel(c.x,c.z,angle,w,d,{type:'old',model:(j+count)%10});
   if(clear(house)&&dry(house))store(house);
  }
 }
 for(let k=0;k<4;k++){
  const rear=local(market,36.2+17*k,0);
  cottages({...market,...rear,a:-market.b,b:market.a},-64+(k%2)*4,0,13,market.angle-Math.PI/2,11.1,13.7);
 }
 for(const k of [-1,1])for(let j=0;j<2;j++){
  cottages(market,-21,k<0?-15.7-16*j:42.1+16*j,5,market.angle+(k>0?Math.PI:0),10.48,13.8);
 }
 // Isolated farm clusters on the western approaches. Keep the whole
 // flying ground, rail approaches and previously laid-out sites clear.
 for(const [x,z,a,count] of [
  [-4050,5410,-.28,4],[-4070,5540,.43,5],[-4228,5510,.28,5],
  [-4455,5480,.47,4],[-4190,5680,.11,3],[-4110,5840,.22,4],
  [-4745,5780,.34,6],[-4500,5714,.2,4],[-5390,6240,.62,6],
  [-5290,6040,.14,4],[-5440,6750,.55,4],[-5577,6920,-.43,3],[-5852,7104,-.64,5]
 ])cottages(lungFrame(x,z,a),0,0,count,a,10.5,12.7);
 // Lay out interior rows behind the first shopfront, following the
 // alignment of the original frontage. No fabricated through roads.
 const frontages=blocks.slice(),seed=random(318);
 for(const q of frontages){
  if(q.w<10||q.type==='old'||q.z< -6100)continue;
  const region=net.district(q.x,q.z);
  if(region<0&&!q.street)continue;
  const quay=region===0&&q.x>0&&q.z<-2450&&q.z<-(q.x-3000)*.88-2850;
  const villa=q.type==='villa',mill=q.type==='factory'&&quay;
  if((villa&&seed()<.44)||q.type==='bank'&&seed()<.5)continue;
  const type=mill?'factory':villa?'villa':'shikumen';
  const w=q.w-(villa?3:.48),d=mill?28:villa?16:12.2;
  const distance=q.d/2+d/2+(mill?10:villa?13:5);
  const count=q.street?2:mill?7:villa?3:4;
  for(let i=0;i<count;i++){
   const offset=distance+i*(d+(mill?10:villa?14:5.4));
   const x=q.x+q.b*offset,z=q.z-q.a*offset;
   if(x>-1185&&x<-1000&&z<-1923&&z>-2078)break;
   const a=parcel(x,z,q.angle,w,d,{type,model:Math.floor(seed()*10),inner:true});
   if((campusArea(x,z)||footprint(x,z)&&net.garden(x,z))||inHuxi(x,z)||net.district(x,z)!==region||!clear(a)||!dry(a))break;
   store(a);
  }
 }
 net.gates=approaches(net,slots);
 westEnd.walls=enclosures(net,parcel,slots);
 net.forecourts.push(...net.gates);
 const walks=parkLayout(net);
 const jess=jessfield(net,parcel,slots);
 const sites=monuments.concat(scenic.filter(a=>a.road));
 const waterside=riverFrontages(net,blocks,warehouses);
 waterside.ports=ports;
 net.lung=makeLungGround(net,{slots});
 return {aero,futan,weihai,joffre,baxian,museum,creek,hk,quay,westEnd,ferguson,walks,koukaza,wen,mercier,works,trinity,foochow,pootung,ward,jess,huxi:mills,tracks,east,corners,turf,lung,sicca,civic,scenic,blocks,slots,monuments,docks,waterside,places:sites.map(q=>frontage(net,q))};
}

// Shanghai Surveying and Mapping Institute: six named lilong neighbourhoods
// on Tungchang Road. No house-number survey here: mark representative doors
// on fitted parcels, with the same setback used to draw the front wall.
// https://m.thepaper.cn/newsDetail_forward_14449596
function riverFrontages(net,blocks,warehouses){
 const stops=[],stalls=[];
 const homes=blocks.filter(q=>q.street==='东昌路'&&q.type==='shikumen'&&q.w>10);
 function add(site,label,name,front,desc){
  const hit=net.nearest(front.x,front.z,name);
  const side=Math.sign((front.z-hit.z)*hit.e.u-(front.x-hit.x)*hit.e.v);
  stops.push({...net.place(hit,side),label,name,facade:front,siteCenter:site,riverLot:site,desc});
 }
 for(const [i,name] of ['仁记里','东长里','昌兴里','东昌里','浦东里','市范里'].entries()){
  const target=[467,582,712,855,1070,1270][i];
  homes.sort((a,b)=>Math.abs(a.x-target)-Math.abs(b.x-target));
  const q=homes.shift();
  if(!q)continue;
  add(q,name,q.street,{x:q.x-q.b*q.d/2,z:q.z+q.a*q.d/2},
   (i?'三十年代前后东昌路两侧的旧式里弄。':'约在一九〇〇年前后兴建，属浦东早期旧式里弄。')+'弄名见于测绘院记录，门址与院落依街区推绘。');
 }
 for(const q of warehouses){
  add(q,q.name,'其昌栈大街',{x:q.x+Math.sign(1367-q.x)*q.w/2,z:q.z},
    '其昌栈大街通向渡口，江边通道东西两侧分列仓栈，横街有铺户与市集。仓界、货位及吊杆为推绘。');
 }
 for(const q of blocks){
  if(!q.street||q.type!=='old'||q.w<11||q.model%3===0)continue;
  stalls.push(q);
 }
 return {stops,stalls};
}
