// Railway yards in the same east/south metre grid as the street atlas.
// Main office dimensions and room numbering: 京滬滬杭甬鐵路修復上海北站紀念刊,
// 1933, floor plan p.2 and forecourt plate 4 p.8. The x-axis follows
// the platforms towards Woosung. The block faces across the tracks,
// NOT along Boundary Road. Yard extremities and smaller depots inferred.
// https://zh.wikisource.org/zh-hans/申報/1933/09/11
// https://zh.wikisource.org/zh-hans/申報/1934/12/23
const pi=Math.PI;
export const railSites=[
 ['north','上海北站','界路',-2340,-2910,.588,60.5,24.7,12.4,
  '上海北火车站 上海北火車站 老北站 闸北 京沪铁路 沪宁铁路 天目东路 北火车站 上海站',
  '一九三三年修复后的北站。正厅有标准钟与问事处，西南角设书摊，南侧设六部公用电话。进站可查京沪、沪杭甬车次，走到月台看列车。'],
 ['south','上海南站','车站前路',-696,2155,.752,68,18,10.4,
  '南市 南火车站 南火車站 南车站路 半淞园 沪杭甬铁路 上南支线 上海南火车站',
  '南市半淞园一带的老南站，前门临车站前路。三座月台、跨线天桥与水塔依旧图和记载推绘。客车可经龙华前往新龙华。'],
 ['west','上海西站','开士威克路',-8255,315,1.96,58,17,8.5,
  '梵王渡站 梵皇渡站 長寧站 长宁站 沪杭铁路 极司非而路铁路桥 上海西火车站',
  '梵王渡站自一九三五年元旦改称上海西站。车站在苏州河南岸，沿线向北可见跨河铁路桥。位置据铁路与街道校准，站房推绘。'],
 ['tiantong','天通庵站','天通庵路',-2040,-4669,0,23,10,6.4,
  '淞沪铁路 天通庵路站 天通庵火车站 天通庵車站',
  '淞沪铁路沿线小站，向南通上海北站，往北经江湾去吴淞。站房、站棚和货物堆放依旧址和同年代车站推绘。']
];
export function railPoint(o,u,v){
 return {x:o.x+o.a*u-o.b*v,z:o.z+o.b*u+o.a*v};
}
function reserve(barriers,parcel,origin,u,v,w,d){
 const p=railPoint(origin,u,v);
 barriers.add(parcel(p.x,p.z,origin.angle,w,d,{}),p.x,p.z,p.x,p.z,Math.hypot(w,d)/2+16);
}

export function placeStations(net,parcel,slots,barriers,clear,dry){
 const stops=[];
 for(const [kind,label,road,x,z,angle,w,d,h,alias,desc] of railSites){
  const north=kind==='north';
  const base=parcel(x,z,angle,w,d,{railway:kind});
  const site=parcel(x,z,angle-(north?pi/2:0),w,d,{railway:kind,reserved:true,name:label,road,h});
  if(!clear(site)||!dry(site))throw Error('车站用地冲突 · '+label);
  slots.add(site,x,z,x,z,Math.hypot(w,d)/2+18);
  const front=railPoint(site,0,d/2);
  const target=north?{x:-2396,z:-2810}:front;
  const hit=net.nearest(target.x,target.z,road);
  const sign=Math.sign((front.x-hit.x)*hit.e.v-(front.z-hit.z)*hit.e.u)||1;
  const stop=net.place(hit,sign);
  const length=Math.hypot(hit.x-front.x,hit.z-front.z);
  const lane={x:hit.x,z:hit.z,u:(front.x-hit.x)/length,v:(front.z-hit.z)/length,len:length-.5,width:north?4.2:3.35};
  net.forecourts.push(lane);
  const result={...stop,railway:kind,base,siteCenter:site,name:road,road,label,desc,alias,facade:front,approach:lane};
  const yard=(...args)=>reserve(barriers,parcel,base,...args);
  if(north){
   // Allow walking round the station forecourt and across the ends
   // of the passenger platforms, but do not walk onto the running line.
   yard(-68,-26,308,124);
   yard(-9,43,96,20);
   const at=(u,v)=>railPoint(base,u,v);
   for(const [u,v,du,dv,len,width]of [[-43,53,0,-1,87,5],[-44,0,1,0,30,6],[-21,0,0,-1,41,6]]){
    net.forecourts.push({...at(u,v),u:base.a*du-base.b*dv,v:base.b*du+base.a*dv,len,width});
   }
   Object.assign(result,{id:'terminus',site,angle:site.angle,front,reach:length-hit.e.w*.5,
    door:{...at(-14.3,0),heading:site.angle+pi},exit:{...at(-20.56,0),heading:site.angle},
    title:'上海北站 · 候车大厅',event:'问事处与月台',mark:'站'});
  }else if(kind==='south'){
   yard(-58,-28,242,160);
  }else if(kind==='west'){
   yard(0,-14,134,58);
  }else yard(0,0,36,90);
  const {x:X,z:Z}=front;
  barriers.add(parcel((X+hit.x)/2,(Z+hit.z)/2,Math.atan2(-lane.v,lane.u),length+2,lane.width*2+3,{}),hit.x,hit.z,X,Z,17);
  stops.push(result);
 }
 return stops;
}
export function stationDoor(o,p){
 if(o.railway!=='north')return false;
 if(!p.foot&&Math.hypot(o.x-p.x,o.z-p.z)<7.2)return true;
 const dx=p.x-o.front.x,dz=p.z-o.front.z;
 return Math.abs(dx*o.site.a+dz*o.site.b)<5.2&&Math.abs(dz*o.site.a-dx*o.site.b)<8.6;
}

// Slice long straight rails into modest reservations and render cells.
// One centreline is used for both exclusion and sleepers. The old
// survey had kept buildings off only the northernmost 4 kilometres.
export function railwaySurvey(net,parcel,barriers){
 const sections=[],bridges=[];
 for(const path of net.plan.rail){
  let wetStart,abscissa=0;
  for(let i=2;i<path.length;i+=2){
   const [x,z,X,Z]=path.slice(i-2,i+2),len=Math.hypot(X-x,Z-z),u=(X-x)/len,v=(Z-z)/len;
   const angle=Math.atan2(-v,u),count=Math.ceil(len/185);
   for(let j=0;j<count;j++){
    const d=len*j/count,w=len/count,a=x+u*d,b=z+v*d,c=a+w*u,f=b+w*v;
    barriers.add(parcel((a+c)*.5,(b+f)*.5,angle,w+.92,7.4,{rail:true}),a,b,c,f,17);
    sections.push({x:a,z:b,angle,len:w,u,v,wake:abscissa+d});
   }
   for(let j=0;j<len;j++){
    const a=x+u*j,b=z+v*j;
    if(net.wet(a,b)){
     if(!wetStart)wetStart={x:a,z:b};
    }else if(wetStart){
     const {x:c,z:f}=wetStart,l=Math.hypot(a-c,b-f);
     if(l>4)bridges.push({x:(c+a)/2,z:(f+b)/2,angle:Math.atan2(f-b,a-c),len:l});
     wetStart=null;
    }
   }
   abscissa+=len;
  }
 }
 return {sections,bridges};
}

// Platform dimensions in station coordinates, shared with the rendered
// roof sections. Tian Tung An has a short shelter over a longer platform.
export const northPlatforms=[-53,-32,-11],southPlatforms=[-53,-32,-11.7];
export const shelter={x:14.49,z:-4,width:4,length:15};

// Keep the index alive independently of the high-detail depot meshes.
// Walkers can pass below the canopies and footbridge, aircraft can land above.
export function railwayClearance(stops,index){
 for(const {siteCenter:q,railway:kind} of stops){
  const add=(u,v,w,d,top,base=0,shape='box')=>{
   const {x,z}=railPoint(q,u,v);
   index.add({x,z,a:q.a,b:q.b,w:w/2,d:d/2,top,base,shape},x,z,x,z,Math.hypot(w,d)*.5+7);
  };
  const platform=(u,v,w,d,across=false)=>{
   const box=(w,d,t,b)=>across?add(v,u,d,w,t,b):add(u,v,w,d,t,b);
   box(w,d,.661);
   box(w+.67,d-2.9,4.826,4.46);
  };
  if(kind==='north'){
   add(0,0,60.5,24.7,8.34);add(0,0,20.71,25.02,12.274);
   add(0,15.13,12.97,5.96,3.96,3.65);
   add(-38,19,10,11,4.085);add(22,26,16.49,24.33,4.405);
   for(const u of northPlatforms)platform(u,128,7.7,165);
   for(const u of [-4,-39.5])add(u,106.4,3.1,114.7,4.19);
   add(-22.5,97.75,3.1,94.5,4.19);
   for(const u of [-56,-47,-38])for(let i=0;i<5;i++)add(u,-1-12*i,2.92,11.19,3.25);
  }else if(kind==='south'){
   add(0,0,29.77,18.58,8.255);
   for(const s of [-1,1]){
    add(26*s,0,16.77,18.58,5.535);
    add(16.536*s,0,4.7,12.33,3.89,3.63);
   }
   add(0,10.33,26.76,3.51,4.48,4.17);
   add(7,-35,4.2,61,7.645,7.115);
   for(const v of southPlatforms){
    platform(v,-101,7.21,195,true);platform(v,29,7.21,15,true);
    for(let i=0;i<36;i++)add(9.1+.31*i,v,.34,3.36,7.682-i*.193,7.478-i*.193);
   }
   for(const v of [-42,-26,-18])add(-65.5,v,76,3.12,4.19);
   add(-114.56,-42,19.8,3.1,4.19);
   add(37,-17,4.76,4.76,10.76,0,'round');add(37,-17,7.7,7.7,15.8,10.51,'round');
  }else{
   add(0,0,q.w,q.d,7.63,0,'gable');
   add(0,q.d/2+.95,q.w*.86,2.89,4.08,3.77);
   if(kind==='west')platform(-15.15,0,6.83,116,true);
   else{
    add(shelter.x,shelter.z,4.1,42,.661);
    add(shelter.x,shelter.z,shelter.width,shelter.length,4.826,4.46);
   }
  }
 }
 return (x,z,pad,y,headroom=false)=>{
  let result=headroom?Infinity:0;
  for(const o of index.at(x,z)){
   const dx=x-o.x,dz=z-o.z;
   const u=Math.abs(dx*o.a+dz*o.b),v=Math.abs(dz*o.a-dx*o.b);
   if(u>=o.w+pad||v>=o.d+pad||o.shape==='round'&&Math.hypot(u,v)>=o.w+pad)continue;
   if(headroom){
    if(o.base>y)result=Math.min(result,o.base);
   }else if(!o.base||y>=o.base){
    result=Math.max(result,o.shape==='gable'?o.top-2.29*Math.min(1,v/o.d):o.top);
   }
  }
  return result;
 };
}
