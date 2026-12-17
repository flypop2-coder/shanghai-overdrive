export const showEditions = {
  january: {
    title:'元旦巡游',
    briefing:'在淮海西路与车友会合，沿淮海中路到武康大楼，看第一列跑车驶过街口。',
    start:'车友已在淮海西路集结 · 前往武康大楼看巡游',
    corner:'武康大楼 · 在路边稍候，下一列车就要经过',
    finish:'元旦巡游 · 车队已过街，你可以继续沿街看车',
  },
  february: {
    title:'新春街拍',
    briefing:'从淮海西路的展车出发，到武康大楼对面下车。跟着人群找一个能拍到船头的角度。',
    start:'新春街拍 · 前往武康大楼对面的人行道',
    corner:'新春街拍 · 下车到斑马线南端，面向大楼船头取景',
    finish:'取景完成 · 武康大楼与新春街景已入镜',
  },
};

export function showStory(edition, destination) {
  const copy=showEditions[edition], {x,z,lookAt:[noseX,noseZ]}=destination;
  let age=0,atCorner=false,done=false,linger=0,until=10,caption=copy.start;
  return {
    get caption(){return age<until?caption:'';},
    step(dt,person,onFoot,moving,view){
      age+=dt;
      if(done)return;
      const distance=Math.hypot(person.x-x,person.z-z);
      if(distance>72){linger=0;return;}
      if(!atCorner){atCorner=true;caption=copy.corner;until=age+14;}
      if(edition==='january'){
        if(distance<45&&Math.abs(person.speed??0)<2.5&&moving.some(car=>
          car.speed>2&&Math.hypot(car.x-x,car.z-z)<27))linger+=dt;
      }else{
        // On foot the camera can turn independently of the player. Check the
        // actual viewing ray against the tip of the facade across the street.
        const dx=noseX-person.x,dz=noseZ-person.z;
        const inFrame=view&&(view.x*dx+view.z*dz)>.70*Math.max(.01,Math.hypot(dx,dz)*Math.hypot(view.x,view.z));
        linger=onFoot&&person.surface==='paving'&&distance<10&&inFrame?linger+dt:0;
      }
      if(linger>=1){done=true;caption=copy.finish;until=age+8;}
    },
  };
}
