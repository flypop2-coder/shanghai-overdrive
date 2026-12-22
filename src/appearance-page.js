import { referenceDrivers } from './driver-profiles.js';
import {maleDesigns} from './driver-male-studio.js';
import { driverHeight, shoeElevation, appearanceScan, APPEARANCE_OPTIONS, DEFAULT_APPEARANCE, applyDriverPreset, applyReferenceBuild, normalizeAppearance, fitBuild, selectedBuild, studioProfiles } from './driver-appearance.js';
import { SHAPE_GROUPS } from './driver-sculpt-controls.js';

const sections = [['drivers','车手'],['wardrobe','穿搭'],['shoes','鞋履'],['helmet','头盔'],['face','捏脸'],['body','身材']];
const collections=[
  ['all','全部'],['leather','皮革',['blackLeather','redLeather','leatherPants','leather']],
  ['skirts','裙装与丝袜',['mini','jk','stockings','tights']],
  ['sports','运动',['sport','racing','yoga']],['casual','日常',['street','tee','denim','chrome','puffer','jacket','crop']],
];
const outfitNotes={
  mini:'高腰短裙 · 细褶下摆',jk:'水手领 · 格纹百褶裙',stockings:'半腿薄袜 · 高腰短裤',
  tights:'透肤黑丝 · 高腰短裤',blackLeather:'合身黑皮衣 · 黑皮裤',redLeather:'微宽松红皮衣 · 黑皮裤',
  leatherPants:'米白短袖 · 黑皮裤',leather:'修身剪裁 · 斜拉链',
};
const labelFor=(key,id)=>APPEARANCE_OPTIONS[key].find(row=>row[0]===id)?.[1];
function driverCards(){
  const cards=APPEARANCE_OPTIONS.faceProfile.map(([id,name],i)=>{
    const d=referenceDrivers[id];
    return `<button type="button" data-choice="faceProfile" value="${id}">
      <span class="appearance-swatch" aria-hidden="true" style="--sheet-x:${i*20}%"></span>
      <span class="driver-name">${name}</span><small>${d.build} · ${d.height} cm</small></button>`;
  });
  return `<fieldset data-field="faceProfile"><legend>角色参考</legend>
    <div class="appearance-options">${cards.join('')}</div></fieldset>`;
}
function wardrobe(){
  const filters=collections.map(([id,label])=>`<button type="button" data-collection="${id}">${label}</button>`).join('');
  return `<div class="appearance-era" role="group" aria-label="试穿年代"><button type="button" data-era-look="2026">现代 · 2026</button><button type="button" data-era-look="1936">老上海 · 1936</button></div>
    <div class="modern-closet"><div class="outfit-filter" role="group" aria-label="服装分类">${filters}</div>
    <div class="outfit-description"></div>
    <div class="skirt-layers">${choices('skirtTop','上衣')}${choices('hosiery','袜装')}</div>
    ${choices('outfit','服装')}</div>
    ${choices('periodOutfit','上海 · 1936')}<p class="period-note">前往 1936 年时自动换上这套服装。两套造型共用脸型与身材。</p>`;
}
const periodLabels={
  male:['藏青西装 · 礼帽','靛青长衫','烟灰条纹西装'],
  female:['松绿提花旗袍','白衫 · 百褶长裙','酒红长袖旗袍'],
};
const tones={original:'linear-gradient(115deg,#cf9c87 48%,#a46e5f 49%)',porcelain:'#d9b1a8',ivory:'#dfb89e',honey:'#bf906c',bronze:'#a46f51',deep:'#79503f'};
const shoeNotes={
  original:'保留角色的原配鞋款。',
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
  const catalog = ['outfit','periodOutfit','helmet','shoes'].includes(key);
  const options = APPEARANCE_OPTIONS[key];
  const buttons = options.map(([id,label],i)=>{
    const card = catalog ? '<span class="appearance-swatch" aria-hidden="true" style="--sheet-x:'+(100*i/(key==='shoes'?11:options.length-1))+'%"></span>' :
      key==='skinTone' ? '<i class="appearance-tone" aria-hidden="true" style="background:'+tones[id]+'"></i>' : '';
    return '<button type="button" data-choice="'+key+'" value="'+id+'">'+card+'<span>'+label+'</span></button>';
  });
  if(key==='outfit'){
    const order=['sport','mini','tights','leatherPants','blackLeather','redLeather','racing','street','jk','stockings','leather','jacket','tee','crop','denim','yoga','chrome','puffer'];
    const rank=i=>order.indexOf(options[i][0]);
    const indices=options.map((_,i)=>i).sort((a,b)=>rank(a)-rank(b));
    return '<fieldset data-field="outfit"><legend>'+title+'</legend><div class="appearance-options">'+indices.map(i=>buttons[i]).join('')+'</div></fieldset>';
  }
  return '<fieldset data-field="'+key+'"><legend>'+title+'</legend><div class="appearance-options">'+buttons.join('')+'</div></fieldset>';
}
function maleLooks(){
  const cards=maleDesigns.map(([key,m])=>{
    const offset=100*(m.center-199)/(2172-398);
    return '<button type="button" data-figure="'+key+'"><i aria-hidden="true" style="--head:'+offset+'%"></i><span>'+m.name+'</span><small>'+m.build+' · '+Math.round(driverHeight(m.shape)*100)+'</small></button>';
  });
  return '<fieldset class="shape-looks men-looks"><legend>原创男车手</legend><div class="appearance-options">'+cards.join('')+'</div></fieldset>';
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
      params.map(([key,title])=>'<label><span>'+title+'</span><input type="range" data-shape="'+key+'" data-area="'+area+'" '+(key==='stature'?'min="159" max="192"':'min="-100" max="100"')+' step="1"><output></output></label>').join('')+
      '<button type="button" class="appearance-region-reset" data-reset-region="'+area+i+'">重置'+label+'</button></fieldset>').join('');
}

export function mountAppearance(host, initial, onChange, initialSection) {
  let current = normalizeAppearance(initial), angle = 'front';
  let section = sections.some(([key])=>key===initialSection) ? initialSection : 'drivers';
  let view = sectionView(section), vertical='tilt';
  if(section==='shoes') angle='quarter';
  let preview, frame = 0, alive = true, period=false;
  const region = { face:'face0', body:'body0' };
  let keepBuild=false,collection='all',editing;
  const undo=[],redo=[];
  const buttons=(items,key)=>items.map(([id,name])=>`<button type="button" data-${key}="${id}">${name}</button>`).join('');
  host.innerHTML = `<div class="setup-title"><h1>车手外观</h1><div class="appearance-identity"></div>
      <div class="appearance-history"><span>本机自动保存</span>
      <button type="button" data-history="undo">撤销</button><button type="button" data-history="redo">重做</button></div></div>
    <div class="appearance-layout">
      <section class="appearance-stage" aria-label="车手模型预览">
        <div class="appearance-canvas"></div>
        <div class="appearance-camera" aria-label="预览部位">${buttons([['body','全身'],['face','脸部'],['waist','腰胯'],['legs','腿部'],['feet','鞋履']],'framing')}</div>
        <div class="appearance-zoom" role="group" aria-label="上下拖动方式与缩放">
          <span class="appearance-drag-help" aria-hidden="true">上下拖动</span>
          <button type="button" data-vertical="tilt" title="上下拖动调整俯仰角度">俯仰</button>
          <button type="button" data-vertical="height" title="上下拖动改变观察高度">高度</button>
          <button type="button" data-preview-zoom="in" aria-label="放大车手">＋</button><button type="button" data-preview-zoom="out" aria-label="缩小车手">−</button>
          <button type="button" data-camera-reset title="恢复正面取景">复位</button>
        </div>
        <span class="appearance-fitting-note" hidden>预览已摘盔</span>
        <div class="appearance-angles" aria-label="预览方向">${buttons([['front','正面'],['quarter','斜侧'],['side','左侧'],['right','右侧'],['back','背面']],'angle')}</div>
      </section>
      <section class="appearance-fields">
        <nav class="appearance-tabs" aria-label="外观编辑分类">${buttons(sections,'section')}</nav>
        <div class="appearance-scroll">
          <section class="appearance-panel" data-panel="drivers">
            <div class="driver-mode"><h2>角色参考</h2><div role="group" aria-label="应用范围">${buttons([['all','整套应用'],['face','只换脸']],'preset')}</div></div>
            ${driverCards()}<a class="appearance-source" href="assets/models/driver-portrait-sources.html" target="_blank" rel="noopener">模型与面部参考来源 ↗</a>
            <details class="studio-library"><summary>原创车手</summary>${maleLooks()}
              <fieldset class="shape-looks women-looks"><legend>原创女车手</legend><div class="appearance-options">${buttons([['long','柔和长脸 · 修长'],['athletic','利落轮廓 · 挺拔']],'figure')}</div></fieldset>
            </details>
          </section>
          <section class="appearance-panel" data-panel="wardrobe">${choices('gender','车手')}${wardrobe()}</section>
          <section class="appearance-panel" data-panel="shoes"><div class="shoe-height"></div>${choices('shoes','鞋款')}<p class="appearance-shoe-note" aria-live="polite"></p><a class="appearance-source" href="assets/models/shoe-sources.html" target="_blank" rel="noopener">鞋款资料与模型来源 ↗</a></section>
          <section class="appearance-panel" data-panel="helmet">${choices('helmet','头盔款式')}${choices('visor','护目镜')}</section>
          <section class="appearance-panel" data-panel="face">${choices('hair','发型')}${sculpt('face')}</section>
          <section class="appearance-panel" data-panel="body"><button type="button" data-reference-build></button>${builds()}${choices('skinTone','肤色')}${sculpt('body')}</section>
          <button type="button" class="appearance-reset" data-reset-appearance>恢复默认外观</button>
        </div>
      </section>
    </div>`;
  const all = q => host.querySelectorAll(q);
  const scroll=host.querySelector('.appearance-scroll');
  const era=host.querySelector('.appearance-era');
  const gender=host.querySelector('[data-field="gender"]');
  const hairstyles=host.querySelector('[data-field="hair"]');
  const cards=host.querySelector('[data-field="faceProfile"]');
  function refresh() {
    if(['wardrobe','face','body'].includes(section)){
      const panel=host.querySelector('[data-panel="'+section+'"]');
      if(era.parentElement!==panel){
        if(section==='wardrobe')gender.after(era);
        else panel.prepend(era);
      }
    }
    if(section==='drivers'&&cards.nextElementSibling!==hairstyles)cards.after(hairstyles);
    if(section==='face'&&era.nextElementSibling!==hairstyles)era.after(hairstyles);
    const name=current.faceProfile==='scan'&&current.gender==='female'?'原始女车手':
      referenceDrivers[current.faceProfile]?.name??maleDesigns.find(([id])=>id===current.faceProfile)?.[1].name??
      (current.faceProfile==='studioLong'?'柔和长脸':'利落轮廓');
    const identity=host.querySelector('.appearance-identity');
    const wornName=period?periodLabels[current.gender][APPEARANCE_OPTIONS.periodOutfit.findIndex(([id])=>id===current.periodOutfit)]:labelFor('outfit',current.outfit);
    const preset=referenceDrivers[current.faceProfile],restore=host.querySelector('[data-reference-build]');
    restore.hidden=!preset||preset.gender!==current.gender;
    if(!restore.hidden)restore.textContent='恢复'+preset.name+'的身材';
    const text=name+'　'+Math.round(driverHeight(current)*100)+' cm · '+wornName;
    if(identity.textContent!==text)identity.textContent=text;
    host.querySelector('[data-history=undo]').disabled=!undo.length;
    host.querySelector('[data-history=redo]').disabled=!redo.length;

    host.dataset.driverGender = current.gender;
    for(const b of all('[data-preset]'))b.setAttribute('aria-pressed',String((b.dataset.preset==='face')===keepBuild));
    for(const b of all('[data-collection]'))b.setAttribute('aria-pressed',String(b.dataset.collection===collection));
    const filter=collections.find(([id])=>id===collection)?.[2];
    for(const b of all('[data-choice=outfit]'))b.hidden=!!filter&&!filter.includes(b.value);
    const skirt=['mini','jk'].includes(current.outfit);
    host.querySelector('.skirt-layers').hidden=!skirt;
    const noteText=outfitNotes[current.outfit]??wornName;
    const info=host.querySelector('.outfit-description');
    if(info.textContent!==noteText)info.textContent=noteText;
    const build=selectedBuild(current);
    for(const b of all('[data-build]'))b.setAttribute('aria-pressed',String(b.dataset.build===build));
    for(const b of all('[data-figure]'))b.setAttribute('aria-pressed',String(studioProfiles[b.dataset.figure]===current.faceProfile));
    for (const b of all('[data-section]')) b.setAttribute('aria-pressed',String(b.dataset.section === section));
    for (const el of all('[data-panel]')) el.hidden = el.dataset.panel !== section;
    for (const b of all('[data-choice]')) b.setAttribute('aria-pressed',String(current[b.dataset.choice] === b.value && !(b.dataset.choice==='faceProfile'&&b.value==='scan'&&current.gender==='female')));
    for (const b of all('[data-framing]')) b.setAttribute('aria-pressed',String(b.dataset.framing === view));
    for (const b of all('[data-vertical]')) b.setAttribute('aria-pressed',String(b.dataset.vertical === vertical));
    for (const b of all('[data-angle]')) b.setAttribute('aria-pressed',String(b.dataset.angle === angle));
    for (const b of all('[data-region]')) b.setAttribute('aria-pressed',String(Object.values(region).includes(b.dataset.region)));
    for (const el of all('[data-controls]')) el.hidden = !Object.values(region).includes(el.dataset.controls);

    for(const b of all('[data-era-look]'))b.setAttribute('aria-pressed',String((b.dataset.eraLook==='1936')===period));
    hairstyles.hidden = period || current.gender !== 'female';
    host.querySelector('.modern-closet').hidden=period;
    host.querySelector('[data-field="periodOutfit"]').hidden = !period;
    host.querySelector('.period-note').hidden = !period;
    if(period)all('[data-choice="periodOutfit"] span:last-child').forEach((s,i)=>{
      const label=periodLabels[current.gender][i];
      if(s.textContent!==label)s.textContent=label;
    });
    host.querySelector('[data-field="visor"]').disabled = current.helmet === 'none';
    const note=host.querySelector('.appearance-shoe-note');
    const worn=driverHeight(current)+shoeElevation(appearanceScan(current),current.shoes);
    const standing=host.querySelector('.shoe-height');
    const height='设定身高 '+Math.round(driverHeight(current)*100)+' cm　穿鞋站高 '+Number((worn*100).toFixed(1))+' cm';
    if(standing.textContent!==height)standing.textContent=height;
    const description=shoeNotes[current.shoes];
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
    host.querySelector('.appearance-fitting-note').hidden = period || !['face','drivers'].includes(section) || current.helmet === 'none';
  }
  function show() {
    frame = 0;
    preview?.setView(view === 'face' && section === 'helmet' ? 'helmet' : view);
    preview?.set(['face','drivers'].includes(section) && current.helmet !== 'none' ? {...current,helmet:'none'} : current,period);
  }
  function draw() { refresh(); if (!frame) frame = requestAnimationFrame(show); }
  function apply(next,slider){
    current=next;onChange(current);
    if(slider&&slider!=='stature'){
      const range=host.querySelector('[data-shape="'+slider+'"]');
      range.nextElementSibling.value=(Number(range.value)>0?'+':'')+range.value;
      const build=selectedBuild(current);
      for(const b of all('[data-build]'))b.setAttribute('aria-pressed',String(b.dataset.build===build));
      for(const b of all('[data-framing]'))b.setAttribute('aria-pressed',String(b.dataset.framing===view));
      if(!frame)frame=requestAnimationFrame(show);
    }else draw();
  }
  function update(next,slider) {
    const value=normalizeAppearance(next);
    if(JSON.stringify(value)===JSON.stringify(current)){draw();return;}
    if(!slider||slider!==editing){
      undo.push(current);
      if(undo.length>36)undo.shift();
    }
    editing=slider;
    redo.length=0;
    apply(value,slider);
  }
  host.onchange=()=>{editing=null;};
  host.onclick = event => {
    const b = event.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if(b.hasAttribute('data-reference-build')){
      view='body';preview?.resetZoom();
      update(applyReferenceBuild(current));
    } else if(d.history){
      const [from,to]=d.history==='undo'?[undo,redo]:[redo,undo];
      if(from.length){to.push(current);editing=null;apply(from.pop());}
    } else if(d.collection){collection=d.collection;refresh();}
    else if(d.preset){keepBuild=d.preset==='face';refresh();}
    else if(d.figure||d.build){
      preview?.resetZoom();view='body';
      if(d.figure && angle==='back'){angle='front';preview?.setAngle(angle);}
      update(fitBuild(current,d.figure||d.build,!!d.figure));
    } else if(d.eraLook){
      period=d.eraLook==='1936';
      if(section==='wardrobe') view='body';
      preview?.resetZoom();draw();
    } else if (d.choice === 'faceProfile') {
      view=keepBuild?'face':'body';
      preview?.resetZoom();
      if(angle==='back'){angle='front';preview?.setAngle(angle);}
      update(applyDriverPreset(current,b.value,keepBuild));
    }
    else if (d.choice) {
      if(d.choice==='hair')view='face';
      if(d.choice==='shoes'&&!['body','legs'].includes(view))view='feet';
      if(d.choice==='periodOutfit'||(d.choice==='outfit'&&!['waist','legs'].includes(view)))view='body';
      update({...current,[d.choice]:b.value});
    }
    else if (d.section) {
      section=d.section;scroll.scrollTop=0;
      view=section==='body'&&region.body==='body1'?'legs':sectionView(section);
      if(section==='face'&&angle==='back'){angle='front';preview?.setAngle(angle);}
      if(['drivers','shoes','helmet'].includes(section))period=false;
      if(section==='shoes'&&angle==='front'){angle='quarter';preview?.setAngle(angle);}
      draw();
    }
    else if (d.vertical) { vertical=d.vertical; preview?.setVertical(vertical); refresh(); }
    else if (b.hasAttribute('data-camera-reset')) { angle='front'; preview?.resetZoom();preview?.setAngle(angle);refresh(); }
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
      period=false; collection='all';scroll.scrollTop=0;view = 'body'; section = 'drivers'; angle = 'front'; preview?.setAngle(angle); update(DEFAULT_APPEARANCE);
    }
  };
  host.oninput = event => {
    const { shape, area } = event.target.dataset;
    if (!shape) return;
    if(area==='face')view='face';
    else if(['abdomenTone','gluteTone'].includes(shape))view='waist';
    else if(shape==='thighTone')view='legs';
    else if(view!=='waist'&&view!=='legs')view='body';
    const n=Number(event.target.value);
    update({...current,[shape]:shape==='stature'?(n-180)/12:n/100},shape);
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
    preview.setVertical(vertical);
    if (angle) preview.setAngle(angle);
    show();
  }).catch(()=>{ if (alive) stage.textContent = '无法打开三维预览，请检查浏览器图形加速后重新进入。'; });
  return {
    zoom(factor) { preview?.zoom(factor); },
    resetZoom() { preview?.resetZoom(); },
    dispose() { alive=false; cancelAnimationFrame(frame); preview?.dispose(); host.onclick=host.oninput=host.onchange=null; host.replaceChildren(); },
  };
}
