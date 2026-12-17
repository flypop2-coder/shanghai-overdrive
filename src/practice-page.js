import { practiceCars, practiceDrivers, maxOpponents } from './practice.js';
import { courseMap, html } from './stage-select.js';

const options = (items,selected) => items.map(([value,label])=>
  '<option value="'+html(value)+'"'+(value===selected?' selected':'')+'>'+html(label)+'</option>').join('');
const carOptions = practiceCars.map(c=>[c.id,c.brand+' '+c.full]);
const driverOptions = practiceDrivers.map(d=>[d.id,d.name+' · '+d.level]);
const countOptions = Array.from({length:maxOpponents+1},(_,n)=>[n,n===0?'0 位 · 单人训练':n+' 位']);
const pct = v => Math.round(v*100)+'%';

export function mountPractice(host, catalog, setup, player, saveSetup) {
  host.innerHTML='<div class="setup-title"><h1>训练场</h1><button class="primary" data-launch-practice><i data-i="flag"></i>开始训练</button></div>'+
    '<div class="practice-grid"><section class="setup-course"><div class="practice-map" data-practice-map></div>'+
    '<div class="practice-course-fields"><label>训练赛道<select data-config="routeId">'+options(catalog.map(r=>[r.id,r.name]),setup.routeId)+'</select></label>'+
    '<label>对手数量<select data-config="count">'+options(countOptions,setup.count)+'</select></label></div>'+
    '<p class="practice-player"><span>我的座驾</span><strong>'+html(player.brand+' '+player.full)+'</strong></p></section>'+
    '<section class="practice-field"><div class="setup-section-head"><h2>对手阵容</h2><span data-field-size></span></div>'+
    '<div class="practice-scroll" data-opponent-list></div></section></div>';
  const card = host.querySelector('[data-practice-map]');
  const list = host.querySelector('[data-opponent-list]');
  function drawRoute() {
    const info=catalog.find(r=>r.id===setup.routeId);
    card.innerHTML=courseMap(info)+'<div><strong>'+html(info.name)+'</strong><span>'+(info.length/1000).toFixed(2)+' km</span></div>';
  }
  function speedNote(slot) {
    const car=practiceCars.find(c=>c.id===slot.car), driver=practiceDrivers.find(d=>d.id===slot.driver);
    return '直线目标 '+Math.round(car.top*driver.speed)+' km/h · 起步力度 '+pct(driver.launch);
  }
  function drawList() {
    host.querySelector('[data-field-size]').textContent='含玩家 '+(setup.count+1)+' / 22 辆';
    list.innerHTML=setup.slots.slice(0,setup.count).map((slot,i)=>
      '<div class="practice-opponent" data-slot="'+i+'"><b class="grid-number">'+String(i+1).padStart(2,'0')+'</b>'+
      '<label>对手座驾<select data-config="car" aria-label="第 '+(i+1)+' 位对手的座驾">'+options(carOptions,slot.car)+'</select></label>'+
      '<label>车手<select data-config="driver" aria-label="第 '+(i+1)+' 位对手的车手">'+options(driverOptions,slot.driver)+'</select></label>'+
      '<small>'+speedNote(slot)+'</small></div>').join('') || '<p class="solo-note">单人训练，赛道上只有你的座驾。</p>';
  }
  host.onchange=e=>{
    const key=e.target.dataset.config;
    if (!key) return;
    if (key==='count') { setup.count=Number(e.target.value); drawList(); }
    else if (key==='routeId') { setup.routeId=e.target.value; drawRoute(); }
    else {
      const row=e.target.closest('[data-slot]'), slot=setup.slots[Number(row.dataset.slot)];
      slot[key]=e.target.value;
      row.querySelector('small').textContent=speedNote(slot);
    }
    saveSetup(setup);
  };
  drawRoute();
  drawList();
}
