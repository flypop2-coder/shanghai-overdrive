import {WHITE,linear} from './city-geometry.js';
import {laneWhite,centerYellow} from './road-paint.js';
import {paintLaneArrow} from './bund-road-markings.js';
import {bankAxis,coachBay,huayuanStation as h} from './fucheng-axis.js';
import {dongchangLine} from './dongchang-junctions.js';
import {joinedEdges} from './street-plan.js';

const white=linear(laneWhite),yellow=linear(centerYellow);
// Full-way metres, travel direction, centre of movement and arrows.
// At Shibu the through arrows terminate in the junction on either end.
const arrows={
  10639405:[[34.8,-1,-1.91,['through;left;right']]],
  10211620:[[61.6,1,1.475,['left','left','right']],[84.1,1,1.475,['left','left','right']]],
  1211164737:[[h+212.1,1,2.85,['through;left']]],
  1126658976:[[29.8,-1,-3.18,['straight','right']],[59,-1,-3.18,['straight','right']],
    [150,1,3.16,['left','left']],[176.2,1,3.16,['left','left']]],
  168949178:[[122.7,1,0,['left','left','right','right']]],
  961322853:[[57,1,0,['through;left','through;right']]],
  961322851:[[40.7,1,0,['left','right']]],
  164957801:[[179.42,1,0,['left','straight','through;right']]],
  47283775:[[17.32,1,0,['through;left','through;right']]],
  12655537:[[241.8,1,0,['through;left','through;right']],[215,1,0,['through;left','through;right']]],
  1255166880:[[226.2,1,0,['left','straight']],[205.4,1,0,['left','straight']]],
  961323188:[[62.7,1,0,['left','right']]],
  1255166896:[[172.4,1,0,['through;right']]],
};
const yieldLines={
  10639405:[[135.4,1]],1211164731:[[223.43,1]],
  1211164737:[[10.76,-1],[94.79,1],[125.11,-1],[h-21.16,1],[h+21.07,-1],[h+226.22,1]],
  168949178:[[135.52,1,true]],10211620:[[94.05,1]],1126658976:[[19.88,-1]],
};
const diamonds={
  10639405:[[114.59,1]],
  1211164737:[[29.82,-1],[72.4,1],[144.6,-1],[h-42,1],[h+43,-1]],
};

export function paintFucheng(way,owns,paint,asphalt,y){
  if(!arrows[way]&&!yieldLines[way])return;
  const row=bankAxis(way);
  const point=(s,d,rise=.024)=>{
    const [x,z]=row.at(s,d);
    return [x,y+rise,z];
  };
  function strip(x,z,u,v,width,col=white){
    const k=width*.5/Math.hypot(u-x,v-z),a=(v-z)*k,b=(x-u)*k;
    paint.quad(point(x+a,z+b),point(x-a,z-b),point(u-a,v-b),point(u+a,v+b),col);
  }
  function line(points,width,col){
    const rows=joinedEdges(points,width);
    const lift=([x,z])=>[x,y+.025,z];
    for(let i=1;i<rows.length;i++){
      const a=rows[i-1],b=rows[i];
      paint.quad(lift(a.left),lift(a.right),lift(b.right),lift(b.left),col);
    }
  }
  if(way===1255166880&&owns(106))line(dongchangLine,.18,yellow);
  if(way===961322853&&owns(42)){
    // Two staggered waiting groups on the terminal apron. The broad
    // centre of the paved area is used by turning buses.
    line([[338.6,-704.36],[352.58,-711.24],[370.08,-720.11],[384.2,-727.67]],.165,yellow);
    for(let s=21;s<53;s+=3.82)strip(s,-5.41,s+1.72,-5.41,.136);
    for(let s=19.41;s<50;s+=3.36)strip(s,5.07,s+1.61,5.07,.129);
    strip(51,5.08,61,7.92,.138);
    strip(19.3,7.99,48.2,9.02,.131,yellow);
  }
  if(way===961322851&&owns(33)){
    for(let s=19;s<48;s+=4.33)strip(s,-4.62,s+1.93,-4.62,.134);
    strip(22.8,4.75,50.5,4.75,.131,yellow);
  }
  // The edge parking lane belongs to the pavement, outside the two
  // continuously moving lanes. Keep breaks at the terminal crossings.
  if(way===12655537||way===1255166880){
    const west=way===12655537,start=west?44.73:31.1,end=west?239.3:225.1;
    if(owns(112)){
      const follow=d=>[start,...row.knots.filter(s=>s>start&&s<end),end].map(s=>row.at(s,d));
      line(follow(3.86),.139,white);
      line(follow(7.16),.13,yellow);
      for(let s=start+19;s<end-17;s+=6.73){
        strip(s,4.18,s,6.68,.103);
        strip(s-.46,4.18,s+.46,4.18,.093);
        strip(s-.46,6.68,s+.46,6.68,.093);
      }
    }
  }
  for(const [s,sign,offset,lanes] of arrows[way]??[]){
    if(!owns(s))continue;
    const pitch=way===10211620?2.95:(2*row.half(s)-.6)/lanes.length*(offset===0?1:.5);
    for(const [i,turn] of lanes.entries()){
      const d=offset+sign*pitch*(i+.5-lanes.length/2);
      paintLaneArrow(paint,(v,t)=>point(s+sign*t,d+sign*v,.027),turn);
    }
  }
  for(const [s,sign,oneWay] of yieldLines[way]??[]){
    if(!owns(s))continue;
    const outer=row.half(s)-.26,lo=oneWay?-outer:way===10211620?-2.79:.14;
    for(let d=lo;d<outer;d+=.89)
      for(const gap of [0,.34])strip(s-gap,d*sign,s-gap,Math.min(outer,d+.56)*sign,.13);
  }
  for(const [s,sign] of diamonds[way]??[]){
    if(!owns(s))continue;
    const d=sign*row.half(s)*.56;
    for(const a of [-1,1])for(const b of [-1,1])strip(s+a*1.51,d,s,d+b*.68,.149);
  }
  if(way===10211620){
    for(const [s,end,d] of [[17.82,36,-2.95],[68,94.13,2.95],[68,94.13,0]])
      if(owns(s))strip(s,d,end,d,.165);
  }
  if(way!==1126658976||!owns(105))return;
  // Stopping vehicles pull into a separate bay along the promenade.
  // The route graph stays on the four through lanes.
  for(const [s,t] of [[64,78],[78,173],[173,185]]){
    asphalt.quad(point(s,6.35,-.006),point(s,6.4+coachBay(s),-.006),
      point(t,6.4+coachBay(t),-.006),point(t,6.35,-.006),WHITE);
    strip(s,6.18+coachBay(s),t,6.18+coachBay(t),.125,yellow);
  }
  for(let s=65;s<184;s+=3)strip(s,6.13,s+1.38,6.13,.138);
  for(let i=0;i<=6;i++){
    const s=79+i*15.47;
    strip(s,6.57,s,9.23,.105);
    strip(s-.57,6.57,s+.57,6.57,.105);
  }
  for(let d=1;d<11;d+=1.91){
    strip(67+d,6.51,67+d+.85,6.51+.21*d,.14);
    strip(182-d,6.51,182-d-.85,6.51+.213*d,.14);
  }
}
