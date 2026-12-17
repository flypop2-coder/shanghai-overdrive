import {huangpuBanks, huangpuChannel} from './huangpu-channel.js';
import {createBankSampler} from './shore-index.js';
import {createVesselTender} from './vessel-tender.js';

let banks;
function nearestBank(p) {
  banks??=createBankSampler(huangpuBanks.map(path=>['huangpu',path]),510);
  return banks(p);
}

// The surveyed bank may lie just outside the simplified water polygon. Resolve
// its normal on both sides before placing a boat alongside it.
function quay(p,bank,water) {
  if(!bank || bank.distance>12 || p.y<water-.35 || p.y>water+9) return null;
  let nx=-bank.tz,nz=bank.tx;
  if(!huangpuChannel(bank.x+nx*6,bank.z+nz*6)){nx=-nx;nz=-nz;}
  if(!huangpuChannel(bank.x+nx*6,bank.z+nz*6)) return null;
  if((p.x-bank.x)*nx+(p.z-bank.z)*nz>2) return null;
  return {x:p.x,y:p.y,z:p.z,nx,nz,edgeX:bank.x,edgeZ:bank.z};
}

function waterPassage(shore,ship) {
  const ax=shore.edgeX+shore.nx*6, az=shore.edgeZ+shore.nz*6;
  const bx=ship.edgeX+ship.nx*5, bz=ship.edgeZ+ship.nz*5;
  // A tender approaching the far side across the hull cannot use this berth.
  if((ax-bx)*ship.nx+(az-bz)*ship.nz < -2) return false;
  const count=Math.ceil(Math.hypot(bx-ax,bz-az)/18);
  for(let i=0;i<=count;i++){
    const t=i/Math.max(1,count);
    if(!huangpuChannel(ax+t*(bx-ax),az+t*(bz-az))) return false;
  }
  return true;
}

export function createVesselPort(parent,driver,race,menu) {
  const title=menu.querySelector('summary'), panel=menu.querySelector('.ship-options');
  let trip=null,tender=null,home=null,traffic=null,level=0,allowed=false,signature='';
  const foot=driver?.foot;
  const aboard=()=>driver?.onFoot && foot.boat || race.player.flight?.landed && race.player.flight.boat;
  function availableShore(boat) {
    const berth=traffic.decks.boarding(boat),b=nearestBank(berth);
    if(home && Math.hypot(berth.x-home.x,berth.z-home.z)<950 && waterPassage(home,berth)) return home;
    if(!b) return null;
    const n=quay({x:b.x,z:b.z,y:level+1}, {...b,distance:0},level);
    if(!n) return null;
    for(const inset of [2.8,5,8]) {
      const x=b.x-inset*n.nx,z=b.z-inset*n.nz;
      for(const y of [level+1,0,1.5,3,4.5,6,7.5]){
        const g=driver.surfaces.sample(x,z,y);
        if(!g || g.boat) continue;
        const shore=quay({x,z,y:g.y},nearestBank({x,z}),level);
        if(shore && waterPassage(shore,berth))return shore;
      }
    }
    return null;
  }
  function nearby(shore) {
    return traffic.decks.boats.filter(b=>b.ready && b.frame).map(boat=>{
      const berth=traffic.decks.boarding(boat);
      return {boat,berth,distance:Math.hypot(berth.x-shore.x,berth.z-shore.z)};
    }).filter(v=>v.distance<1050 && waterPassage(shore,v.berth)).sort((a,b)=>a.distance-b.distance).slice(0,5);
  }
  function render(label,options) {
    menu.hidden=!label;
    if(!label) {menu.open=false;signature='';return;}
    if(title.textContent!==label) title.textContent=label;
    const key=JSON.stringify(options);
    if(key===signature) return;
    signature=key;panel.replaceChildren();
    for(const [action,label,disabled] of options){
      const b=document.createElement('button');
      b.type='button';b.dataset.portAction=action;b.textContent=label;b.disabled=!!disabled;
      panel.append(b);
    }
  }
  function refresh(fleet,tide,active) {
    traffic=fleet;level=tide;allowed=active;
    if(!active || !traffic || trip) return render(null,[]);
    const ferry=traffic.ferry?.menu();
    if(ferry)return render(ferry.label,ferry.options);
    const boat=aboard();
    if(boat){
      const payload=boat.payload,options=[];
      if(payload){
        const n=payload.cargoCount(),max=payload.capacity;
        options.push(['add','装一件货　'+n+' / '+max,n>=max],['remove','卸一件货',n<=0]);
      }
      if(driver?.onFoot) options.push(['leave','接驳上岸']);
      return render(boat.launch.name,options);
    }
    const shore=driver?.state==='walking' && quay(foot,nearestBank(foot),level);
    if(!shore) return render(null,[]);
    const list=nearby(shore);
    render(list.length?'乘船':null,list.map(({boat,distance})=>[String(boat.id),boat.launch.name+' · '+Math.round(distance/10)*10+' 米']));
  }
  function click(e) {
    const action=e.target.closest('[data-port-action]')?.dataset.portAction;
    if(!allowed || trip || action===undefined || !traffic) return;
    if(action.startsWith('ferry-')){
      traffic.ferry?.action(action);menu.open=false;refresh(traffic,level,true);
      return;
    }
    const boat=aboard();
    if(boat && (action==='add' || action==='remove')){
      const p=driver?.onFoot ? foot : race.player;
      const f=boat.frame,dx=p.x-f.x,dz=p.z-f.z;
      const actor={x:f.cos*dx-f.sin*dz,z:f.sin*dx+f.cos*dz,y:(p.flight?.y??p.y)-f.y};
      const added=boat.payload?.changeCargo(action==='add'?1:-1,actor);
      race.notice(added ? (added>0?'已装船':'已卸货')+' · '+boat.payload.cargoCount()+' 件' : '请移开货位或检查余量');
      refresh(traffic,level,true);
      return;
    }
    if(driver?.state!=='walking') return;
    let target,shore;
    if(action==='leave' && boat){target=boat;shore=availableShore(boat);}
    else if(!boat){
      shore=quay(foot,nearestBank(foot),level);
      if(shore) target=nearby(shore).find(v=>String(v.boat.id)===action)?.boat;
    }
    if(!target || !shore){race.notice('附近暂无可接驳的岸段');return;}
    const berth=traffic.decks.boarding(target);
    const distance=Math.hypot(berth.x-shore.x,berth.z-shore.z);
    home=shore;
    tender??=createVesselTender(parent);
    if(boat){
      // Walk to the gangway before leaving the deck. Do not pull a passenger
      // through a saloon or several holds when they call from the far end.
      if(Math.hypot(foot.x-berth.x,foot.z-berth.z)>2.7 || Math.abs(foot.y-berth.y)>.8){
        const dx=berth.x-foot.x,dz=berth.z-foot.z;
        const along=dx*boat.frame.sin+dz*boat.frame.cos,side=dx*boat.frame.cos-dz*boat.frame.sin;
        const where=Math.abs(along)>Math.abs(side) ? (along>0?'船首':'船尾') : (side>0?'右舷':'左舷');
        race.notice('登船口在'+where+'方向 · '+Math.round(Math.hypot(dx,dz))+' 米');
        return;
      }
    }
    trip={boat:target,shore,leaving:!!boat,elapsed:0,duration:Math.max(4,distance/14+2)};
    driver.inTender=true;driver.velocity.set(0,0,0);foot.speed=0;foot.boat=null;
    foot.route=null;foot.d=0;
    render(null,[]);race.notice(boat?'正在接驳上岸':'正在接驳登船');
  }
  menu.addEventListener('click',click);
  function reset(){
    trip=null;home=null;tender?.hide();if(driver) driver.inTender=false;
    render(null,[]);
  }
  return {
    refresh,reset,
    update(dt,tide) {
      if(!trip) return;
      const {boat,shore,leaving,duration}=trip,berth=traffic.decks.boarding(boat);
      trip.elapsed+=dt;
      const progress=Math.min(1,trip.elapsed/duration);
      Object.assign(foot,tender.move(leaving?berth:shore,leaving?shore:berth,progress,tide));
      if(progress<1) return;
      const end=leaving?shore:berth;
      Object.assign(foot,{x:end.x,y:end.y,z:end.z,boat:leaving?null:boat,surface:leaving?'paving':'deck'});
      if(leaving) home=null;
      trip=null;tender.hide();driver.inTender=false;
      race.notice(leaving?'已上岸':'已登上'+boat.launch.name);
    },
    dispose() {reset();tender?.dispose();menu.removeEventListener('click',click);},
  };
}
