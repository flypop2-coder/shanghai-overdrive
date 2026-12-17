// Measured against the site plan, floor plans and sections, plates 28–30.
// https://commons.wikimedia.org/wiki/File:NLC416-11jh007165-56914_中國航空協會新會所落成紀念冊.pdf
// Coordinates come from the facing street pairs and the museum frontage.
// Local +Z faces west. The nose lies south of the museum, north of 虬江.
const pi=Math.PI;
export const plane={x:2633.27,z:-9358.15,half:20.875,nose:14.665,r:6.21,
 wing:20.637,wingDepth:4.837,tail:11.174,back:-11.463,stage:6.827};
const A=plane;
export const aeroSite=['aviation','中国航空协会会所','府前左路',A.x,A.z,-pi/2,2*A.wing,2*A.half,14.85,
 '飞机楼 飞機樓 航空陈列馆 中国航空协会大楼 中國航空協會 航空展览 陈列馆 航空图书室 机首',
 '1936年5月5日落成。由府前左路向东，经旗杆和甬道进入圆厅。此处回看开幕展览，协会办公室与大礼堂请绕到东面的府南左路进入。'];
export const fore=(u,v)=>({x:A.x-v,z:A.z+u});
export function associationStreets(roads,book){
 // Preserve shared nodes and road indices, including the tram index table.
 for(const [i,r]of roads.entries()){
  const [name,, ,x,z]=r;
  if(name==='府东外路'&&x===2573&&z<=-9550&&r.at(-2)===2573)
   roads[i]=['府前左路',...r.slice(1)];
  if(name==='街巷'&&x===2705&&z>=-9653&&z< -9326&&r.at(-2)===2705)
   roads[i]=['府南左路',...r.slice(1)];
 }
 book['府前左路']=['','市立博物馆西侧 长海路'];
 book['府南左路']=['','航空协会东门'];
}
export function wingShape(u,v,pad=0){
 const a=Math.abs(u),b=Math.abs(v-A.nose),t=Math.max(0,b-A.wingDepth+1.315);
 return a<A.wing+pad&&b<A.wingDepth+pad&&Math.hypot(Math.max(0,a-A.wing+1.315),t)<1.315+pad;
}
export function planeRoof(u,v,pad=0){
 const a=Math.abs(u),b=Math.hypot(u,v-A.nose);
 if(b<=A.r+pad){
  if(b<1.79+pad)return 14.381;
  return 13.08+(b<3.45+pad?1.49:b<4.661+pad?1.045:.633);
 }
 if(wingShape(u,v,pad))return 10.527;
 if(v>=-A.half-pad&&a<3.801+pad&&v<=A.back+pad)return 8.376;
 if(v<=A.back+pad&&v>=-20.288-pad&&a<=A.tail+pad)return 4.63;
 if(v>=A.back-pad&&v<=A.nose+pad&&a<=halfBody(v)+pad)
  return v<A.stage?7.872+1.916*Math.max(0,(v-A.back)/18.29)+.943*Math.max(0,1-(a/halfBody(v))**2):a<=1.709+pad?12.447:9.788;
 return 0;
}
export function halfBody(v){return 3.555+1.221*Math.min(1,Math.max(0,(v-A.back)/18.29));}
export function planeSteps(u,v){
 const d=Math.abs(v)-A.half;
 if(d<-.1||d>1.201||Math.abs(u)>2.312)return 0;
 return d<.4?.435:d<.8?.29:.145;
}
export function courtRoom(x,z,best){
 if(x<2572||x>2706||z< -9481||z> -9325)return best;
 const u=z-A.z,v=A.x-x;
 if(planeRoof(u,v,.22)>0||Math.hypot(u+8.72,v-36.38)<.741)return -1;
 // The museum and the aircraft building were adjoining venues of
 // the 12–19 April building exhibition. Preserve the walk between them.
 if(Math.hypot(x-2613,Math.abs(z+9435)-24)<4.286)return -1;
 for(const d of [24.47,39.97,51.03])if(Math.hypot(2642-x-d,Math.abs(z+9435)-4.41)<.363)return -1;
 const room=Math.min(x-2576,2702-x,z+9480,-9328-z);
 return Math.max(best,room);
}
export function association(net,west,museum){
 if(!west||!museum)throw Error('江湾两处展馆入口不全');
 const q=west.siteCenter;
 const {x,z}=fore(0,-A.half);
 const hit=net.nearest(x,z,'府南左路'),sign=Math.sign((x-hit.x)*hit.e.v-(z-hit.z)*hit.e.u)||1;
 const east={...net.place(hit,sign),label:'航空协会大礼堂',road:hit.e.name,name:hit.e.name,
  siteCenter:q,facade:{x,z},alias:'中国航空协会办公室 机尾 会所大礼堂 航空协会东门 府南左路入口 飞机楼礼堂',
  desc:'东门通往会所，底层是办公室，二层为三百五十座礼堂。两翼陈列室另走府前左路西门。'};
 for(const o of [west,east]){
  const s=o===west?1:-1,angle=-s*pi/2;
  const door={...fore(0,s*(A.half+2.673)),heading:angle+pi,lookUp:.25,pitch:-.212};
  const front=fore(0,s*A.half);
  Object.assign(o,{id:s===1?'airGallery':'airOffice',exhibition:true,boulevard:true,angle,door,front,
   stroll:door,exit:{...door,heading:angle},approach:[fore(0,s===1?50:-60),fore(0,s*32)],
   mark:s===1?'展':'堂',title:o.label,event:s===1?'回看五月陈列、登圆厅':'访办公室、上楼入座'});
 }
 const gate={...fore(-76.85,14.91),heading:pi/2,lookUp:.155,pitch:-.235};
 Object.assign(museum,{id:'buildingFair',mark:'博',exhibition:true,angle:-pi/2,boulevard:true,
  door:gate,front:museum.facade,stroll:gate,exit:{...gate,heading:-pi/2},title:'上海市博物馆 · 中国建筑展',
  event:'回看四月建筑展、走旱桥、看市政模型',approach:[{x:2586,z:-9435},{x:2601,z:-9435}]});
 const views=[];
 function look(o,label,alias,eye,target,desc,tilt,fov){
  const a=fore(...eye),b=fore(...target),heading=Math.atan2(b.x-a.x,b.z-a.z);
  views.push({label,name:o.road,road:o.road,e:o.e,d:o.d,x:o.x,z:o.z,heading:o.heading,alias,desc,siteCenter:o.siteCenter,facade:b,
   boulevard:true,stroll:{...a,heading,streetView:{heading,tilt,fov}}});
 }
 look(west,'飞机楼正面','飞机楼前草坪 航空陈列馆正面',[-1.873,52.748],[0,15.3],
  '按1936年落成纪念册正面照片重建。圆厅两侧各有两排窗，草坪隔着中间的甬道相望。',.133,69);
 look(west,'飞机楼龙柱','航空协会正门',[-2.382,27.365],[0,20.84],'门洞两侧为龙柱，门额为展翼徽饰。浮雕按原照简化。',.245,62);
 look(east,'飞机楼侧影','航空协会北侧',[-34.761,-9.247],[0,2.6],
  '由北向南看展翼和逐渐下降的礼堂屋脊。机首西向，机尾另设会所大门。',.088,72);
 look(east,'飞机楼东门','会所东立面',[5.51,-46.887],[0,-16],
  '从府南左路看机尾，会所和陈列馆分门出入。',.099,65);
 look(museum,'市博物馆正面','博物馆双泉 旧上海市博物馆正门',[-77.415,51.07],[-76.85,2.01],
  '五道长窗、黄琉璃瓦、古铜门。门前两座喷泉按参观记推绘。',.211,70);
 look(museum,'市博物馆喷水池','博物馆南池',[-60.26,31.692],[-53.65,12.137],
  '走过南侧喷水池可沿府前左路向南，到航空协会材料部。',.099,67);
 look(museum,'建筑展览会步道','江湾两馆之间',[-59.21,47.47],[-4.766,40.04],
  '1936年4月12日至19日，两处新厦同时展出建筑与材料。向南走到下一处草坪，再左转到飞机楼西门。',.043,73);
 return {east,west,views,museum};
}
export function chartPlane(c){
 c.fillStyle='#bba882';c.fillRect(-2.85,-71.73,5.7,51.02);
 for(const s of [-1,1]){
  c.fillStyle='#9ca876';c.fillRect(3.862*s,24.1,16.788*s,26.534);
 }
 c.fillStyle='#8e8580';
 c.fillRect(-A.wing,A.nose-A.wingDepth,2*A.wing,2*A.wingDepth);
 c.beginPath();c.arc(0,A.nose,A.r,0,pi*2);c.fill();
 c.beginPath();c.moveTo(-4.776,10);c.lineTo(4.776,10);c.lineTo(3.555,A.back);c.lineTo(-3.555,A.back);c.fill();
 c.fillRect(-A.tail,-20.288,2*A.tail,20.288+A.back);
 c.fillStyle='#675b55';c.fillRect(-3.801,-A.half,7.602,9.41);
}
