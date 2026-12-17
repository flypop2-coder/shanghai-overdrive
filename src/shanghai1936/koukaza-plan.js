import {angle,paris,uv,basins,parkName,nearWay} from './koukaza-park.js';
import {world} from './nanking-plan.js';
import {pose,random} from './network.js';

// The streetward projection and two end wings are part of the building,
// including when testing a walking path or a landing from the air.
export function buildingTop(q,u,v,r=0){
 if(q.key==='college'){
  const a=Math.abs(u);
  if(a>47+r)return 9.66;
  if(a<7+r)return 17.72-Math.min(8,Math.abs(v))*.566;
  if(Math.abs(a-31)<6.59+r)return 14.182-Math.abs(v)*.399;
  return 12.191-Math.abs(v)*.275;
 }
 if(q.key==='peter'){
  if(u>10.8-r&&v>14.2-r)return 32.236;
  const a=Math.hypot(u,v+3.26);
  if(a<10.88+r)return 23.531+Math.max(0,9.712-a)*.304;
  return Math.abs(u)<9.65+r?19.4-Math.abs(u)*.433:11.074;
 }
 if(q.key==='nicholas'){
  const a=Math.hypot(u-2.29,v+1.263);
  if(a<4.471+r)return 22.64-.488*a;
  if(a<7.19+r)return 16.291;
  return Math.abs(u+6.767)<3.121+r&&v>3.286-r?13.982:8.816;
 }
 return q.h;
}
function distance(q,x,z){
 const a=(x-q.x)*q.a+(z-q.z)*q.b,b=(z-q.z)*q.a-(x-q.x)*q.b;
 return Math.max(Math.abs(a)-q.w/2,Math.abs(b)-q.d/2);
}
function reach(net,q,road,u,v,alias,desc,info){
 const a=world(q,u,v);
 const hit=net.nearest(a.x,a.z,road),{e,d,x,z}=hit;
 const sign=Math.sign((a.x-x)*e.v-(a.z-z)*e.u);
 const c=pose(e,d,sign,e.w*.5-1.937),angle=Math.atan2(x-a.x,z-a.z);
 const ret={...c,e,d,sign,angle,label:q.name,alias,desc,name:road,road,front:a,facade:a,siteCenter:q,reach:hit.dist-e.w/2,koukaza:true,boulevard:true};
 if(info){
  const [id,title,event,mark]=info;
  const at=n=>({x:a.x+n*Math.sin(angle),z:a.z+n*Math.cos(angle)});
  Object.assign(ret,{id,title,event,mark,door:{...at(1.272),heading:angle+Math.PI},exit:{...at(2.131),heading:angle}});
  net.forecourts.push({...c,u:-Math.sin(angle),v:-Math.cos(angle),len:Math.hypot(c.x-a.x,c.z-a.z),width:1.872,koukaza:true});
 }
 return ret;
}
// Objects that rise out of the park have matching circular hit areas.
// Water comes from the same shoreline that feeds the street atlas.
export const stones=[[20,101,1.49,5.76],[87,204,5.073,7.143],
 [245,87.58,4.62,3.617],[46,185.5,5.54,5.143],[22,311,3.09,4.56],[110,315,3.09,4.56],[169,313,3.09,4.56],[18,260,4.852,3.77],[17,254,4.425,4.92],
 ...basins.map(([x,z,r])=>[x,z,r+.43,r>7?5.173:1.473])];
export function gardenTop(x,z,r=0){
 if(x< -3198-r||x> -2856+r||z<544-r||z>955+r)return 0;
 const [u,v]=uv(x,z);
 let h=0;
 for(const [a,b,radius,height] of stones)if((u-a)**2+(v-b)**2<(radius+r)**2)h=Math.max(h,height);
 return h;
}
export function koukazaDistrict(net,parcel,slots,clear,dry){
 const lots=[],places=[],trees=[];
 function add(q){
  if(!clear(q))throw Error('公园地块重合 '+q.name);
  lots.push(q);
  slots.add(q,q.x,q.z,q.x,q.z,Math.hypot(q.w,q.d)*.5+19);
  return q;
 }
 function landmark(x,z,w,d,h,yaw,key,name,park=false){
  return parcel(x,z,yaw,w,d,{h,key,name,park,koukaza:true,reserved:true});
 }
 const at=paris(120,1.4);
 const school=add(landmark(at.x,at.z,112.3,22.1,17.72,angle+Math.PI,'college','法童学校',true));
 places.push(reach(net,school,'环龙路',0,11.104,'法国学堂 法国学校 南昌路47号 科学会堂 Collège Municipal Français 法国总会旧址',
  '原为法国总会，二十年代改学校，三十年代两翼已扩建。可参观楼内的彩窗楼梯和教室。',
  ['college','环龙路 · 法童学校','彩窗与课堂','校']));
 // St Peter was demolished in the 1990s. Use the original full-height
 // square campanile, not the low roof and single arch of the replacement.
 const east=net.nearest(-2936,1207,'吕班路');
 const site=pose(east.e,east.d,-1,76.794);
 const chapel=add(landmark(site.x,site.z,37.12,53.82,32.236,Math.atan2(east.e.v,-east.e.u),'peter','圣伯多禄堂'));
 places.push(reach(net,chapel,'吕班路',0,26.926,'震旦大学圣堂 卢家湾圣堂 圣伯多禄加尼削堂 重庆南路270号 St Peter',
  '一九三四年落成的旧堂，正立面有大圆窗、三座门洞和高耸的方形钟楼。由吕班路穿过前院可以入堂。',
  ['peter','吕班路 · 圣伯多禄堂','玫瑰窗与唱经楼','钟']));
 const churchAt=net.nearest(-3311,778,'高乃依路');
 const e=churchAt.e;
 const center=pose(e,churchAt.d,-1,e.w/2+15.503);
 const church=add(landmark(center.x,center.z,29.601,18.216,22.64,Math.atan2(-e.v,e.u)+Math.PI,'nicholas','圣尼古拉堂'));
 places.push(reach(net,church,'高乃依路',-6.767,9.109,'圣尼古拉斯教堂 圣尼克莱堂 皋兰路16号 思南书局 诗歌店 Saint Nicholas',
  '一九三四年落成的俄侨教堂。拱廊与穹顶参考留存照片，室内按礼拜堂时期的用途推绘。',
  ['nicholas','高乃依路 · 圣尼古拉堂','圆顶与烛台','堂']));
 // Claim the open courts before both the avenue and citywide infill.
 // The chapel and the school stand well behind their street lines.
 for(const o of places){
  const q=o.siteCenter;
  const center=world(q,0,q.d*.5+o.reach*.5);
  const court=parcel(center.x,center.z,q.angle,q.w+.64,o.reach-.076,{reserved:true,courtOf:q.key});
  slots.add(court,center.x,center.z,center.x,center.z,Math.hypot(court.w,court.d)*.5+19);
 }
 // Keep the original plots at no.1 Rue Corneille unnamed. The date of
 // the house now standing on the corner is disputed (see house sources).
 function xNearChapel(q){
  const dx=q.x-chapel.x,dz=q.z-chapel.z,u=dx*chapel.a+dz*chapel.b,v=dz*chapel.a-dx*chapel.b;
  return Math.abs(u)<33&&v>16&&v<85;
 }
 function fit(e,d,s,w,depth,height,key,seed,gap,name=''){
  const a=pose(e,d,s,e.w*.5+gap+depth/2);
  const q=landmark(a.x,a.z,w,depth,height,Math.atan2(-s*e.v,s*e.u),key,name);
  q.seed=seed;q.road=e.name;q.gap=gap;
  if(!clear(q)||!dry(q))return;
  // Keep the chapel's approach open even when other sites are seeded
  // on the far side of the same subdivision.
  if(xNearChapel(q))return;
  for(const x of [-1,0,1])for(const z of [-1,0,1]){
   const p=world(q,x*w*.5,z*depth*.5);
   if(net.support(p.x,p.z)>-2.714)return;
  }
  if(key==='garden')for(let i=0;i<=8;i++){
   const a=world(q,w*(i/8-.5),depth/2+gap-2.935);
   if(net.support(a.x,a.z)>-2.438||net.garden(a.x,a.z)||net.wet(a.x,a.z))return;
  }
  for(const v of net.forecourts)if(v.koukaza){
   for(let j=0;j<=v.len;j+=1.4)if(distance(q,v.x+v.u*j,v.z+v.v*j)<2.7)return;
  }
  return add(q);
 }
 const sinan=net.edges.filter(e=>e.name==='马斯南路'&&e.z>=981&&e.Z>e.z&&e.Z<=1297);
 const houses=[];
 for(const e of sinan){
  for(let i=0;i<5;i++){
   const d=17.28+i*22.036;
   if(d>e.len-13)continue;
   for(const gap of [6.742,31.714]){
    if(houses.length>=23)break;
    const q=fit(e,d,1,16.39,17.54,12.372,'credit',i,gap);
    if(!q)continue;
    // The tally and floor mix are from Shanghai Museum's article,
    // pp.79–80. Today's street numbers are not used as period signage.
    const unit=51+2*houses.length;
    q.floorCount=unit===73||unit>=87?4:3;
    q.variant=unit>=75&&unit<=85;
    q.h=q.floorCount*3.478+2.771;
    const door=world(q,0,q.d*.5);
    if(gap<9)net.forecourts.push({...door,u:-q.b,v:q.a,len:gap+.72,width:1.19,koukaza:true});
    if(!houses.length){
     q.name='义品村';
     places.push(reach(net,q,e.name,0,q.d*.5,'义品邨 思南公馆 思南路 马思南路 花园里弄',
      '比商义品地产公司开发的花园住宅群。三层和四层两种高度，南侧阳台边有通往花园的外梯。'));
    }
    houses.push(q);
   }
  }
 }
 if(houses.length!==23)throw Error('义品村地块不足 '+houses.length);
 const roads=['环龙路','华龙路','高乃依路','莫利爱路','马斯南路','辣斐德路','白尔部路','陶尔斐斯路','吕班路','金神父路'];
 for(const e of net.edges){
  if(!roads.includes(e.name)||e.len<25||e.x< -3500||e.x> -2650||e.z<335||e.z>1325)continue;
  const count=Math.max(1,Math.round(e.len/27)),step=e.len/count;
  for(const s of [-1,1])for(let i=0;i<count;i++){
   const a=pose(e,step*(i+.5),s,0);
   if(a.x< -3500||a.x> -2650||a.z<335||a.z>1325)continue;
   const seed=Math.abs(Math.round(544*a.x-173*a.z+13*s));
   for(const scale of [1,.825,.679]){
    const q=fit(e,(i+.5)*step,s,Math.min(21,step-2.7)*scale,(seed%2?16:19)*scale,seed%4?11.832:9.35,'garden',seed,5.48+seed%4);
    if(q)break;
   }
  }
 }
 const park=net.plan.parks.find(p=>p[0]===parkName)[1];
 const rng=random(193601);
 function plant(u,v,size,border=1.01){
  const p=paris(u,v),{x,z}=p;
  if(net.garden(x,z)!==park||net.wet(x,z)||net.support(x,z)>-3.35||nearWay(x,z,border)||distance(school,x,z)<4.12||gardenTop(x,z,2))return;
  if(trees.some(([a,b])=>(a-x)**2+(b-z)**2<4.1**2))return;
  trees.push([x,z,size]);
 }
 for(let j=0;j<28;j++)for(const x of [187.891,201.331,212.32])plant(x,56+j*9.736,.722+.217*rng(),.26);
 for(let i=0;i<21;i++){
  const a=i*Math.PI/10.5;
  plant(43+30.534*Math.cos(a),78+40*Math.sin(a),.466+rng()*.251,.317);
 }
 for(let i=0;i<460;i++){
  const u=-4+225*rng(),v=8+316*rng();
  if(u>214&&v<169||u>73&&u<187&&v<221||Math.hypot((u-43)/26,(v-78)/36)<1.06)continue;
  if(u>92&&u<192&&v<286-.001*(u-154)**2)continue;
  plant(u,v,.184+.766*rng());
 }
 for(const [u,v] of [[225,83],[232,88],[258,95],[264,97],[260,112],[251,123],[244,137],[233,148],[222,139],[218,126]])plant(u,v,.521+rng()*.386);
 // Court trees are separate from the French Park's planting. Keep the
 // view to the principal doors open, including when driving past at dusk.
 const courtTrees=[];
 for(const q of [school,chapel,...houses]){
  const rows=q===school?[[12.821,18.305],[21.821,29.971],[29.275,19.152],[35.762,30.031]]:
   q===chapel?[[13.785,33.648],[17.23,44.161],[11.658,53.946],[17.176,58.613]]:[[5.557,11.652]];
  for(const [u,v]of rows)for(const s of [-1,1]){
   if(q.key==='credit'&&(q.gap>12||s===1))continue;
   const {x,z}=world(q,u*s,v);
   if(net.support(x,z)>-3.61||net.wet(x,z)||slots.at(x,z).some(b=>!b.courtOf&&distance(b,x,z)<1.564))continue;
   courtTrees.push([x,z,q===chapel?.709+rng()*.173:q===school?.423+rng()*.173:.289+rng()*.253]);
  }
 }
 function clearance(x,z,best){
  if(x< -3580||x> -2600||z<286||z>1385)return best;
  for(const q of slots.at(x,z))if(q.koukaza)best=Math.min(best,distance(q,x,z));
  if(net.garden(x,z)===park){
   const [u,v]=uv(x,z);
   for(const [a,b,r] of stones)best=Math.min(best,Math.hypot(u-a,v-b)-r);
   if(net.wet(x,z))return -1;
  }
  return best;
 }
 return net.koukaza={lots,places,clearance,trees,courtTrees,park};
}
