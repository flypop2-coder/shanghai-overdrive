import {maleDesigns} from './driver-male-studio.js';
import { driverHeight, shoeElevation, appearanceScan, APPEARANCE_OPTIONS, DEFAULT_APPEARANCE, applyFacePreset, normalizeAppearance, fitBuild, selectedBuild, studioProfiles } from './driver-appearance.js';
import { SHAPE_GROUPS } from './driver-sculpt-controls.js';

const sections = [['wardrobe','穿搭'],['shoes','鞋柜'],['helmet','头盔'],['face','捏脸'],['body','身材']];
const periodLabels={
  male:['藏青西装 · 礼帽','靛青长衫','烟灰条纹西装'],
  female:['松绿提花旗袍','白衫 · 百褶长裙','酒红长袖旗袍'],
};
const tones={original:'linear-gradient(115deg,#cf9c87 48%,#a46e5f 49%)',porcelain:'#d9b1a8',ivory:'#dfb89e',honey:'#bf906c',bronze:'#a46f51',deep:'#79503f'};
const shoeNotes={
  original:'随当前人物摄影扫描保留原鞋。',
  runner:'黑色网面、对比色侧带和白色中底。', whiteRunner:'暖白色网面、浅灰鞋带和同色中底。', roseRunner:'雾粉鞋面与黑色鞋带。',
  gyakusou:'Nike × UNDERCOVER · Alphafly 4 SP「Sequoia and Sail」参考款，2026 年 12 月上海发售。',
  euphoria:'adidas Originals · Hyperboost Euphoria 参考款，2026 年 7 月系列。',
  whisper:'Salomon · XT-Whisper GORE-TEX 参考款，2026 秋冬系列。',
  pearlSkate:'Vans · Old Skool 36 Pearlized「Black/Marshmallow」参考款，2026 秋季系列。',
  jordan41:'Jordan Brand · Air Jordan 41「Ruby」参考款，2026 年 8 月中国首发。',
  ballet:'PUMA · Speedcat Ballet Metallic 参考款，银色鞋面与交叉弹力带。',
  highHeel:'漆皮尖头短靴，鞋跟 8.5 厘米。站立时比平底鞋增高约 6.6 厘米。',
  raceBoot:'高帮麂皮、包踝束带和薄底。', loafer:'皮革便士乐福鞋，开槽鞋带饰片、围盖缝线和低跟。',
};
const sectionView=section=>section==='shoes'?'feet':section==='helmet'||section==='face'?'face':'body';
function choices(key, title) {
  const catalog = ['outfit','periodOutfit','helmet','shoes','faceProfile'].includes(key);
  const options = APPEARANCE_OPTIONS[key];
  const buttons = options.map(([id,label],i)=>{
    const card = catalog ? '<span class="appearance-swatch" aria-hidden="true" style="--sheet-x:'+(100*i/(key==='shoes'?11:options.length-1))+'%"></span>' :
      key==='skinTone' ? '<i class="appearance-tone" aria-hidden="true" style="background:'+tones[id]+'"></i>' : '';
    return '<button type="button" data-choice="'+key+'" value="'+id+'">'+card+'<span>'+label+'</span></button>';
  });
  return '<fieldset data-field="'+key+'"><legend>'+title+'</legend><div class="appearance-options">'+buttons.join('')+'</div></fieldset>';
}
function maleLooks(){
  const cards=maleDesigns.map(([key,m])=>{
    const offset=100*(m.center-199)/(2172-398);
    return '<button type="button" data-figure="'+key+'"><i aria-hidden="true" style="--head:'+offset+'%"></i><span>'+m.name+'</span><small>'+m.build+' · '+Math.round(driverHeight(m.shape)*100)+'</small></button>';
  });
  return '<fieldset class="shape-looks men-looks"><legend>原创男车手 · 脸型与身材一起应用</legend><div class="appearance-options">'+cards.join('')+'</div></fieldset>';
}
function builds(){
  const male=maleDesigns.map(([id,m])=>[id,m.build]),female=[['long','修长'],['athletic','挺拔']];
  const button=([id,title])=>'<button type="button" data-build="'+id+'">'+title+'</button>';
  return '<fieldset class="shape-looks"><legend>身材预设 · 保留当前脸型</legend>'+
    [['male',male],['female',female]].map(([gender,items])=>'<div class="appearance-options build-'+gender+'">'+button(['neutral','标准'])+items.map(button).join('')+'</div>').join('')+'</fieldset>';
}
function sculpt(area) {
  const groups = SHAPE_GROUPS.filter(([type]) => type === area);
  return '<div class="sculpt-regions" aria-label="调整部位">'+groups.map(([,label],i)=>
    '<button type="button" data-region="'+area+i+'">'+label+'</button>').join('')+'</div>'+
    groups.map(([,label,params],i)=>'<fieldset class="shape-controls" data-controls="'+area+i+'"><legend>'+label+'</legend>'+
      params.map(([key,title])=>'<label><span>'+title+'</span><input type="range" data-shape="'+key+'" data-area="'+area+'" '+(key==='stature'?'min="168" max="192"':'min="-100" max="100"')+' step="1"><output></output></label>').join('')+
      '<button type="button" class="appearance-region-reset" data-reset-region="'+area+i+'">重置'+label+'</button></fieldset>').join('');
}

export function mountAppearance(host, initial, onChange, initialSection) {
  let current = normalizeAppearance(initial), angle = 'front';
  let section = sections.some(([key])=>key===initialSection) ? initialSection : 'wardrobe';
  let view = sectionView(section);
  if(section==='shoes') angle='quarter';
  let preview, frame = 0, alive = true, period=false;
  const region = { face:'face0', body:'body0' };
  host.innerHTML = '<div class="setup-title"><h1>车手外观</h1><span>自动保存到本机</span></div>'+
    '<div class="appearance-layout"><section class="appearance-stage" aria-label="车手模型预览"><div class="appearance-canvas"></div>'+
    '<div class="appearance-camera" aria-label="预览距离"><button type="button" data-framing="body">全身</button><button type="button" data-framing="face">脸部</button><button type="button" data-framing="legs">腿部</button><button type="button" data-framing="feet">鞋履</button><button type="button" data-preview-zoom="out" aria-label="缩小车手" title="缩小车手">−</button><button type="button" data-preview-zoom="in" aria-label="放大车手" title="放大车手">＋</button></div>'+
    '<span class="appearance-fitting-note" hidden>捏脸预览已摘盔</span>'+
    '<div class="appearance-angles" aria-label="预览方向">'+[['front','正面'],['quarter','四分之三'],['side','左侧'],['right','右侧'],['back','背面']].map(([key,label])=>'<button type="button" data-angle="'+key+'">'+label+'</button>').join('')+'</div></section>'+
    '<section class="appearance-fields"><nav class="appearance-tabs" aria-label="外观编辑分类">'+sections.map(([id,label])=>'<button type="button" data-section="'+id+'">'+label+'</button>').join('')+'</nav>'+
    '<div class="appearance-era" role="group" aria-label="试穿年代"><button type="button" data-era-look="2026">2026 · 现代</button><button type="button" data-era-look="1936">1936 · 老上海</button></div>'+
    '<section class="appearance-panel" data-panel="wardrobe">'+choices('gender','车手')+choices('outfit','服装')+choices('hair','发型')+
      choices('periodOutfit','上海 · 1936')+'<p class="period-note">穿梭至 1936 年时自动换上这套衣服。两个年代共用捏脸和身材设置。</p></section>'+
    '<section class="appearance-panel" data-panel="shoes">'+choices('shoes','鞋款')+'<p class="appearance-shoe-note" aria-live="polite"></p><a class="appearance-source" href="assets/models/shoe-sources.html" target="_blank" rel="noopener">鞋款、发售资料与模型来源 ↗</a></section>'+
    '<section class="appearance-panel" data-panel="helmet">'+choices('helmet','头盔款式')+choices('visor','护目镜')+'</section>'+
    '<section class="appearance-panel" data-panel="face">'+maleLooks()+'<fieldset class="shape-looks women-looks"><legend>原创女车手 · 脸型与身材一起应用</legend><div class="appearance-options"><button type="button" data-figure="long">柔和长脸 · 修长</button><button type="button" data-figure="athletic">利落轮廓 · 挺拔</button></div></fieldset>'+choices('faceProfile','脸型参考')+'<a class="appearance-source" href="assets/models/driver-portrait-sources.html" target="_blank" rel="noopener">人物模型与面部参考来源 ↗</a>'+sculpt('face')+'</section>'+
    '<section class="appearance-panel" data-panel="body">'+builds()+choices('skinTone','肤色')+sculpt('body')+'</section>'+
    '<button type="button" class="appearance-reset" data-reset-appearance>恢复默认外观</button></section></div>';
  const all = q => host.querySelectorAll(q);
  const genderChoice=host.querySelector('[data-field="gender"]');
  function refresh() {
    if(section==='wardrobe' || section==='body' || section==='face'){
      const panel=host.querySelector('[data-panel="'+section+'"]');
      if(genderChoice.parentElement!==panel)panel.prepend(genderChoice);
    }
    host.dataset.driverGender = current.gender;
    const build=selectedBuild(current);
    for(const b of all('[data-build]'))b.setAttribute('aria-pressed',String(b.dataset.build===build));
    for(const b of all('[data-figure]'))b.setAttribute('aria-pressed',String(studioProfiles[b.dataset.figure]===current.faceProfile));
    for (const b of all('[data-section]')) b.setAttribute('aria-pressed',String(b.dataset.section === section));
    for (const el of all('[data-panel]')) el.hidden = el.dataset.panel !== section;
    for (const b of all('[data-choice]')) b.setAttribute('aria-pressed',String(current[b.dataset.choice] === b.value));
    for (const b of all('[data-framing]')) b.setAttribute('aria-pressed',String(b.dataset.framing === view));
    for (const b of all('[data-angle]')) b.setAttribute('aria-pressed',String(b.dataset.angle === angle));
    for (const b of all('[data-region]')) b.setAttribute('aria-pressed',String(Object.values(region).includes(b.dataset.region)));
    for (const el of all('[data-controls]')) el.hidden = !Object.values(region).includes(el.dataset.controls);
    host.querySelector('.appearance-era').hidden=section==='shoes'||section==='helmet';
    for(const b of all('[data-era-look]'))b.setAttribute('aria-pressed',String((b.dataset.eraLook==='1936')===period));
    host.querySelector('[data-field="hair"]').hidden = period || current.gender !== 'female';
    host.querySelector('[data-field="outfit"]').hidden = period;
    host.querySelector('[data-field="periodOutfit"]').hidden = !period;
    host.querySelector('.period-note').hidden = !period;
    if(period)all('[data-choice="periodOutfit"] span:last-child').forEach((s,i)=>{
      const label=periodLabels[current.gender][i];
      if(s.textContent!==label)s.textContent=label;
    });
    host.querySelector('[data-field="visor"]').disabled = current.helmet === 'none';
    const note=host.querySelector('.appearance-shoe-note');
    const worn=driverHeight(current)+shoeElevation(appearanceScan(current),current.shoes);
    const description=shoeNotes[current.shoes]+'　站立高度约 '+Number((worn*100).toFixed(1))+' cm';
    if(note.textContent!==description)note.textContent=description;
    for (const slider of all('[data-shape]')) {
      if(slider.dataset.shape==='stature'){
        slider.value=Math.round(driverHeight(current)*100);
        slider.nextElementSibling.value=slider.value;
        continue;
      }
      slider.value = Math.round(current[slider.dataset.shape] * 100);
      slider.nextElementSibling.value = (Number(slider.value)>0 ? '+' : '')+slider.value;
    }
    host.querySelector('.appearance-fitting-note').hidden = period || section !== 'face' || current.helmet === 'none';
  }
  function show() {
    frame = 0;
    preview?.setView(view === 'face' && section === 'helmet' ? 'helmet' : view);
    preview?.set(section === 'face' && current.helmet !== 'none' ? {...current,helmet:'none'} : current,period);
  }
  function draw() { refresh(); if (!frame) frame = requestAnimationFrame(show); }
  function update(next) { current = normalizeAppearance(next); onChange(current); draw(); }
  host.onclick = event => {
    const b = event.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if(d.figure||d.build){
      preview?.resetZoom();view=d.figure?'face':'body';
      if(d.figure && angle==='back'){angle='front';preview?.setAngle(angle);}
      update(fitBuild(current,d.figure||d.build,!!d.figure));
    } else if(d.eraLook){
      period=d.eraLook==='1936';
      if(section==='wardrobe') view='body';
      preview?.resetZoom();draw();
    } else if (d.choice === 'faceProfile') { view = 'face'; update(applyFacePreset(current,b.value)); }
    else if (d.choice) {
      if (d.choice==='shoes') view='feet';
      if (d.choice==='outfit'||d.choice==='periodOutfit') view='body';
      update({...current,[d.choice]:b.value});
    }
    else if (d.section) {
      section=d.section;
      view=section==='body'&&region.body==='body1'?'legs':sectionView(section);
      if(section==='face'&&angle==='back'){angle='front';preview?.setAngle(angle);}
      if(section==='shoes'||section==='helmet')period=false;
      if(section==='shoes'&&angle==='front'){angle='quarter';preview?.setAngle(angle);}
      draw();
    }
    else if (d.previewZoom) preview?.zoom(d.previewZoom==='in' ? .8 : 1.25);
    else if (d.framing) { preview?.resetZoom(); view = d.framing; draw(); }
    else if (d.angle) { angle = d.angle; preview?.setAngle(angle); refresh(); }
    else if (d.region) {
      region[section]=d.region;
      view=d.region==='body1'?'legs':section;
      if((d.region==='body2'||d.region==='face4')&&angle==='front'){angle='side';preview?.setAngle(angle);}
      draw();
    }
    else if (d.resetRegion) {
      const next = {...current};
      for (const slider of b.closest('fieldset').querySelectorAll('input')) next[slider.dataset.shape] = 0;
      update(next);
    } else if (b.hasAttribute('data-reset-appearance')) {
      preview?.resetZoom();
      period=false; view = 'body'; section = 'wardrobe'; angle = 'front'; preview?.setAngle(angle); update(DEFAULT_APPEARANCE);
    }
  };
  host.oninput = event => {
    const { shape, area } = event.target.dataset;
    if (!shape) return;
    if(area!=='body'||view!=='legs')view=area;
    const n=Number(event.target.value);
    update({...current,[shape]:shape==='stature'?(n-180)/12:n/100});
  };
  refresh();
  const stage = host.querySelector('.appearance-canvas');
  stage.textContent = '正在载入车手模型…';
  import('./driver-appearance-preview.js').then(({createAppearancePreview})=>{
    if (!alive) return;
    stage.replaceChildren();
    preview = createAppearancePreview(stage, () => {
      if (angle !== null) { angle = null; refresh(); }
    });
    if (angle) preview.setAngle(angle);
    show();
  }).catch(()=>{ if (alive) stage.textContent = '无法打开三维预览，请检查浏览器图形加速后重新进入。'; });
  return {
    zoom(factor) { preview?.zoom(factor); },
    resetZoom() { preview?.resetZoom(); },
    dispose() { alive=false; cancelAnimationFrame(frame); preview?.dispose(); host.onclick=host.oninput=null; host.replaceChildren(); },
  };
}
