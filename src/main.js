import {hostedMapAssetURL,fetchRoadSurvey} from './map-tile-json.js';
import { bindBackpack } from './backpack-panel.js';
import { showEditions } from './wukang-show-story.js';
import { cars, icons, fmt, read, save, el, cardHTML } from './ui.js';
import { vehicleAsset } from './fleet.js';
import { getCourse, getCity, getCatalog, mapSVG, mapAsset } from './course.js';
import { CityDriveCourse, getNetwork } from './city-network.js';
import { MotorSound, soundLibrary } from './audio.js';
import { createBgm } from './bgm.js';
import { TiltSteering } from './tilt-steering.js';
import {insideLabel,cycleView,preferredView,saveView,focusViewChoice} from './drive-views.js';
import { SteeringButtons, driveFrame, moveAnalogStick } from './steering-buttons.js';

import { practiceSetup } from './practice.js';
import { mountPractice } from './practice-page.js';
import { bindMenuZoom } from './menu-zoom.js';
import { mountAppearance } from './appearance-page.js';
import { restoreDriverAppearance } from './driver-appearance.js';
import { levelAt, levelByNumber, routeIds, totalLevels } from './campaign.js';
import { renderSelection, stageTitle, courseMap, sourceLinks, html } from './stage-select.js';

const launchParams = new URLSearchParams(location.search);
let showEdition = launchParams.get('month') === '2' ? 'february' : 'january';
let showSelected = launchParams.get('event') === 'wukang-show';
const linkedRoute = routeIds.indexOf(launchParams.get('course'));
let chosen = linkedRoute < 0 ? levelByNumber(read('level', 1)) : levelAt(0, linkedRoute), catalog;
let activeEvent = chosen;
const training = practiceSetup(read('practice',{}));
let appearance = restoreDriverAppearance(read('driver-appearance',{}));
let appearanceView;
async function showPractice() {
  const host = el('practice');
  if (!catalog) {
    host.innerHTML='<p role="status">正在读取九条赛道…</p>';
    try { catalog=await getCatalog(); }
    catch { host.innerHTML='<p>赛道目录读取失败。</p><button class="secondary" data-page="practice">重试</button>'; return; }
  }
  if(page !== 'practice') return;
  mountPractice(host,catalog,training,activeCar(),v=>save('practice',v));
  icons(host);
}
const currentMap = event => catalog?.find(info => info.id === event.routeId);
async function showSelection() {
  const root = el('stages');
  if (!catalog) {
    root.innerHTML = '<p role="status">正在读取赛道地图…</p>';
    try { catalog = await getCatalog(); }
    catch { root.innerHTML = '<p>赛道目录读取失败。</p><button class="secondary" data-start>重新载入</button>'; return; }
  }
  if (page === 'stages') renderSelection(root, catalog, chosen, activeCar(), records, showSelected, showEdition);
}
document.addEventListener('change',e=>{
  if(e.target.name!=='show-edition'||!Object.hasOwn(showEditions,e.target.value))return;
  showEdition=e.target.value;
  el('stages').querySelector('[data-show-brief]').textContent=showEditions[showEdition].briefing;
});
function selectEvent(event) {
  showSelected = false;
  chosen = event;
  save('level',chosen.number);
  showSelection();
}

const ids = cars.map((c) => c.id);
const linkedVehicle = launchParams.get('vehicle');
let selected = ids.includes(linkedVehicle) ? linkedVehicle : read('car','gt3');
if (!ids.includes(selected)) selected = 'gt3';
let auto = read('auto', true) !== false,
  sound = new MotorSound(read('sound', true) !== false);
let garageRotation = read('garage-rotation', false) === true;
let records = read('records', []);
if (!Array.isArray(records)) records = [];
records = records.filter(
  (r) =>
    ids.includes(r?.id) &&
    Number.isFinite(r.time) &&
    r.time > 0 &&
    Number.isInteger(r.rank) &&
    r.rank >= 1 &&
    r.rank <= 4,
);
const useAutomaticGas = () => activeTrip?.show ? !!activeTrip.auto : auto;
let activeTrip = null, cityDialogCleanup = null, cityResumeOnClose = false;
let page = 'entry',
  homeBay = null,
  detailView = null,
  bayHintTimer,
  version = 0,
  controller = null,
  racePhase = '',
  cancelled = false;
const keys = new Set(),
  touch = new Map(),
  steeringButtons = new SteeringButtons(),
  dialog = el('dialog'),
  testDialog = el('test-panel'),
  bagDialog = el('backpack-panel'),
  streetDialog = el('street-map-dialog'),
  overlay = el('race-overlay');
const bgm = createBgm(sound, () => { clearInputs(); showViewMenu(false); });
const resetMenuZoom=bindMenuZoom(el('shell'), () => page==='appearance' ? appearanceView : page==='lobby' ? homeBay : page==='garage' ? detailView : null);
let streetMapVisit = null, testVisit = null, bagVisit = null;
const activeCar = () => cars.find((c) => c.id === selected);
const touchDevice = navigator.maxTouchPoints > 0 || 'ontouchstart' in window || matchMedia('(any-pointer: coarse)').matches;
if (touchDevice && /MiuiBrowser/i.test(navigator.userAgent))
  el('race-screen').classList.add('mi-browser');
// A touch long-press can request a native browser menu even when the
// pointerdown is handled. Leave mouse and keyboard context menus available.
let lastInputWasTouch = false;
document.addEventListener('contextmenu', e => {
  if (!e.target.closest?.('button')) return;
  if (e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents ||
      (!e.pointerType && lastInputWasTouch)) e.preventDefault();
}, { capture: true });
const walkStick = el('walk-stick');
const stick = { id: null, x: 0, forward: 0 };
function releaseStick() {
  stick.id = null;
  stick.x = stick.forward = 0;
  walkStick.style.removeProperty('--stick-x');
  walkStick.style.removeProperty('--stick-y');
}
function moveStick(e) {
  if (e.pointerId !== stick.id) return;
  const radius = moveAnalogStick(stick, walkStick.getBoundingClientRect(), e.clientX, e.clientY);
  walkStick.style.setProperty('--stick-x', stick.x * radius + 'px');
  walkStick.style.setProperty('--stick-y', -stick.forward * radius + 'px');
}
walkStick.addEventListener('pointerdown', e => {
  if (stick.id !== null) return;
  e.preventDefault();
  stick.id = e.pointerId;
  walkStick.setPointerCapture(e.pointerId);
  moveStick(e);
});
walkStick.addEventListener('pointermove', moveStick);
for (const name of ['pointerup','pointercancel','lostpointercapture']) {
  walkStick.addEventListener(name, e => { if (stick.id === e.pointerId) releaseStick(); });
}
function useDoor(latchOnly) {
  if (!controller?.useDoor(latchOnly)) return;
  clearInputs();
  showViewMenu(false);
}
el('driver-action').addEventListener('click', () => useDoor(false));
function lineUp(){
  if(!controller?.lineUp?.())return;
  clearInputs();
  showViewMenu(false);
}
el('airliner-runway').addEventListener('click',lineUp);
el('door-toggle').addEventListener('click', () => useDoor(true));
const tilt = new TiltSteering(window, refreshTiltControls);
const tiltCenter = el('tilt-center');
let tiltEnabled = read('tilt-steering', true) !== false;
let retryTilt = false;
let calibrationTimer;
const viewSwitch = el('camera-switch'),
  viewToggle = el('camera-toggle'),
  viewMenu = el('camera-menu');
const viewChoices = [...viewMenu.querySelectorAll('[data-view]')];
const savedView = () => preferredView(activeCar());
// Keep each vehicle's last manual angle through both ways of travelling,
// including leaving via the garage instead of resuming a paused race.
const orbitCache = new Map();
let viewMode = savedView();
function refreshViewChoice() {
  for (const choice of viewChoices) {
    const active = choice.dataset.view === viewMode;
    choice.setAttribute('aria-pressed', String(active));
    if (active)
      viewToggle.setAttribute(
        'aria-label',
        '切换视角，当前' + choice.textContent.trim(),
      );
  }
}
function showViewMenu(open, focus = false) {
  viewMenu.hidden = !open;
  viewToggle.setAttribute('aria-expanded', String(open));
  if (focus)
    (open ? viewMenu.querySelector('[aria-pressed="true"]') : viewToggle).focus(
      { preventScroll: true },
    );
}
viewToggle.addEventListener('click', (e) => {
  if (racePhase !== 'racing' && racePhase !== 'countdown') return;
  showViewMenu(viewMenu.hidden, e.detail === 0);
});
function selectDriveView(mode, focus) {
  viewMode = mode;
  controller?.setView(viewMode);
  saveView(activeCar(),viewMode);
  refreshViewChoice();
  showViewMenu(false, focus);
}
viewMenu.addEventListener('click', (e) => {
  const choice = e.target.closest('[data-view]');
  if (choice) selectDriveView(choice.dataset.view, e.detail === 0);
});
document.addEventListener(
  'pointerdown',
  (e) => {
    lastInputWasTouch = e.pointerType === 'touch';
    if (!viewMenu.hidden && !viewSwitch.contains(e.target)) showViewMenu(false);
  },
  { capture: true },
);
viewSwitch.addEventListener('focusout', (e) => {
  if (
    !viewMenu.hidden &&
    e.relatedTarget &&
    !viewSwitch.contains(e.relatedTarget)
  )
    showViewMenu(false);
});
viewSwitch.addEventListener('keydown', (e) => {
  if (!viewMenu.hidden) focusViewChoice(e,viewChoices);
});
const button = (action, text, icon, style = 'secondary') =>
  '<button class="' +
  style +
  '" ' +
  action +
  '>' +
  (icon ? '<i data-i="' + icon + '"></i>' : '') +
  text +
  '</button>';
function tiltOption() {
  if (!touchDevice) return '';
  return '<label class="option-row"><span>倾斜转向</span><input type="checkbox" data-tilt ' +
    (tiltEnabled ? 'checked' : '') +
    '></label><small class="tilt-note" data-tilt-note></small>' +
    (tilt.restriction ? '<a class="tilt-note" href="' + html(secureDriveUrl()) +
      '" target="_blank" rel="noopener">在独立页面打开游戏并启用体感</a>' : '');
}
function secureDriveUrl() {
  const url = new URL('https://shanghai-overdrive-night-run.tongweiqi51.chatgpt.site/');
  url.search = location.search;
  url.searchParams.set('vehicle',selected);
  return url.href;
}
function refreshTiltControls() {
  clearTimeout(calibrationTimer);
  const status = tiltEnabled ? (tilt.restriction ?? tilt.status) : 'off';
  const label = {
    idle: '启用体感',
    off: '开启体感',
    insecure: '体感需 HTTPS',
    blocked: '体感受限',
    waiting: '感应中…',
    ready: '校准直行',
    denied: '授权体感',
    unavailable: '重试体感',
  }[status];
  const note = status === 'insecure' ? '此地址使用普通 HTTP。请打开下面的 HTTPS 游戏页面。' :
    status === 'blocked' ? '当前页面限制了传感器访问。请在独立浏览器页面中使用体感。' : status === 'denied'
    ? '动作感应权限未开启，可用方向键或在浏览器中允许访问。'
    : status === 'unavailable'
      ? '浏览器未提供姿态数据，可用方向键转向。'
      : '以起步时的握姿为直行，压低哪一侧就向哪边转。换握姿后可点「校准直行」。';
  tiltCenter.hidden = !touchDevice;
  tiltCenter.disabled = status === 'waiting';
  tiltCenter.dataset.state = status;
  tiltCenter.querySelector('span').textContent = label;
  tiltCenter.title = status === 'ready' ? '将当前握姿校准为直行' : note;
  document.querySelectorAll('[data-tilt-note]').forEach((n) => {
    n.textContent = note;
    n.hidden = !tiltEnabled;
  });
}
function startTilt(retry = false) {
  if (!touchDevice || !tiltEnabled || document.hidden) return;
  const permission = tilt.start(retry || retryTilt);
  retryTilt = false;
  return permission;
}
tiltCenter.addEventListener('click', () => {
  if (racePhase !== 'racing' && racePhase !== 'countdown') return;
  if (tilt.restriction) { pause(); return; }
  if (!tiltEnabled) {
    tiltEnabled = true;
    save('tilt-steering',true);
  }
  if (tilt.status !== 'ready') {
    startTilt(true);
    return;
  }
  tilt.calibrate();
  tiltCenter.querySelector('span').textContent = '已校准';
  clearTimeout(calibrationTimer);
  calibrationTimer = setTimeout(refreshTiltControls, 1100);
});
const steerCodes = new Set(['KeyA','KeyD','ArrowLeft','ArrowRight']);
function syncSteeringButtons(event) {
  const held = [...touch.values()];
  const time = event.timeStamp > 1e12 ? event.timeStamp - performance.timeOrigin : event.timeStamp;
  steeringButtons.set(keys.has('KeyA') || keys.has('ArrowLeft') || held.includes('left'),
    keys.has('KeyD') || keys.has('ArrowRight') || held.includes('right'), time);
}
function controls(start, end) {
  const has = (...codes) => codes.some((c) => keys.has(c)),
    held = (a) => [...touch.values()].includes(a);
  return driveFrame(has,held,steeringButtons,start,end,tilt.value,stick,activeCar());
}
function clearInputs() {
  keys.clear();
  touch.clear();
  steeringButtons.clear();
  releaseStick();
  document.querySelectorAll('.held').forEach((e) => e.classList.remove('held'));
}
function refreshSound() {
  bgm.setMuted(!sound.enabled);
  document.querySelectorAll('[data-sound]').forEach((btn) => {
    const title = sound.enabled ? '关闭声音' : '开启声音';
    btn.setAttribute('aria-label', title);
    btn.setAttribute('aria-pressed', String(sound.enabled));
    btn.title = title;
    btn.innerHTML =
      '<i data-i="' + (sound.enabled ? 'sound' : 'mute') + '"></i>';
    icons(btn);
  });
}
function refreshAudition() {
  const playing = sound.preview?.id === selected;
  const label = playing ? '停止试听' : activeCar().armor ? '试听装甲' : activeCar().aircraft ? '试听旋翼' : '试听声浪';
  document.querySelectorAll('[data-audition]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(playing));
    btn.setAttribute(
      'aria-label',
      label + ' ' + activeCar().full,
    );
    btn.querySelector('span').textContent = label;
  });
}
let toastTimer;
function audition() {
  if (sound.preview) {
    sound.stopPreview();
    return;
  }
  sound.audition(selected, (reason) => {
    refreshAudition();
    if (reason === 'unavailable') {
      el('toast').textContent = '声浪暂未载入，请再点一次试听。';
      el('toast').hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        el('toast').hidden = true;
      }, 2500);
    }
  }, (engine, dt, flight) => (homeBay ?? detailView)?.updateRotors(engine, dt, flight));
  refreshAudition();
}
function cardList() {
  return cars.map((c) => cardHTML(c, c.id === selected)).join('');
}
function refreshHomeCar() {
  const car = activeCar();
  el('home-make').textContent =
    car.make + ' / ' + car.brand + (car.alias ? ' ' + car.alias : '');
  el('home-model-name').textContent = car.full;
  el('home-model-name').classList.toggle('long-model-name', car.full.length > 18);
  el('home-engine').textContent = car.engine;
  el('home-speed').textContent = (car.armor ? '二马赫 ' : car.publishedTop ? '游戏极速 ' : '') + car.top + ' KM/H';
  el('home-index').textContent = String(ids.indexOf(selected) + 1).padStart(2, '0');
  el('home-total').textContent = String(cars.length).padStart(2, '0');
  el('lobby').style.setProperty('--paint-color', car.color);
  el('bay-car').setAttribute('aria-label', car.brand + ' ' + car.full);
  el('bay-car').setAttribute('aria-busy', 'true');
  clearTimeout(bayHintTimer);
  el('bay-status').hidden = true;
  el('bay-status').querySelector('button').hidden = true;
  bayHintTimer = setTimeout(() => {
    el('bay-message').textContent = '正在载入 ' + car.full + '…';
    el('bay-status').hidden = false;
  }, 320);
  homeBay?.select(selected);
  refreshAudition();
}
function revealGarage() {
  const entry = el('entry');
  if (!entry.classList.contains('opening-garage')) return;
  entry.hidden = true;
  entry.classList.remove('opening-garage');
  el('shell').inert = false;
  el('entry-action').textContent = '进入游戏';
  entry.querySelector('[data-enter]').disabled = false;
  el('lobby').focus({ preventScroll: true });
}
function showRotationSetting() {
  const button = el('home-rotation');
  button.setAttribute('aria-pressed', String(garageRotation));
  button.textContent = garageRotation ? '暂停旋转' : '开启旋转';
}
function homeError(text) {
  clearTimeout(bayHintTimer);
  revealGarage();
  el('bay-car').setAttribute('aria-busy', 'false');
  el('bay-message').textContent = text;
  el('bay-status').querySelector('button').hidden = false;
  el('bay-status').hidden = false;
}
async function openHome() {
  const current = version;
  let roomFailure;
  refreshHomeCar();
  showRotationSetting();
  try {
    const { createHomeBay } = await import('./home-bay.js');
    if (current !== version || page !== 'lobby') return;
    homeBay = createHomeBay(el('bay-model'), {
      autoRotate: garageRotation,
      onMusicPose: bgm.spatial,
      onSpace: revealGarage,
      onReady(id) {
        if (current !== version || selected !== id) return;
        clearTimeout(bayHintTimer);
        el('bay-car').setAttribute('aria-busy', 'false');
        el('home-view-tools').hidden = false;
        if (roomFailure) homeError(roomFailure);
        else el('bay-status').hidden = true;
      },
      onError(id, reason) {
        if (current !== version || (id && selected !== id)) return;
        if (!id) roomFailure = reason;
        homeError(reason);
      },
    });
    homeBay.select(selected);
  } catch {
    if (current === version) homeError('无法打开三维车库，请检查浏览器的图形加速。');
  }
}
function closeShowrooms() {
  if (homeBay) bgm.home();
  clearTimeout(bayHintTimer);
  homeBay?.dispose();
  homeBay = null;
  detailView?.dispose();
  detailView = null;
  el('home-view-tools').hidden = true;
}
async function garage() {
  const current = ++version,
    car = activeCar(),
    node = el('garage');
  if (detailView) {
    detailView.dispose();
    detailView = null;
  }
  node.innerHTML =
    '<div class="title-actions"><div><p class="eyebrow">SHOWROOM</p><h2 class="page-title">' + (car.armor ? '装甲详情' : '车辆详情') + '</h2></div>' +
    button('data-credits', '素材来源', 'layers') +
    '</div><div class="showroom"><div class="model-stage" id="model-stage"><div id="viewer-state" class="viewer-state">' +
    (car.armor ? '正在载入动力装甲…' : '正在载入整车模型…') + '</div><span class="viewer-hint"><i data-i="orbit"></i>拖动环视 · 滚轮或双指缩放</span></div><div class="model-spec"><div><p class="spec-make">' +
    car.brand + (car.alias ? ' ' + car.alias : '') +
    ' / ' +
    car.make +
    '</p><h3>' +
    car.full +
    '</h3><p class="spec-engine">' +
    car.engine + ' · ' + soundLibrary[car.id].rpmNote +
    (car.armor ? '<br>常规飞行　' + car.cruise + ' km/h' :
      car.aircraft ? '<br>展开长 × 宽 × 高　' + [car.length, car.width, car.height].join(' × ') + ' 米' : '') +
    (car.publishedTop ? '<br>原厂公布极速　' + car.publishedTop + ' km/h' : '') +
    '</p></div><div class="spec-meters"><div class="measure"><span>游戏极速</span><b>' +
    car.top +
    ' KM/H</b></div><div class="meter"><i style="width:' +
    (car.armor ? 100 : 100 * car.top / Math.max(...cars.filter(c=>!c.armor).map(c => c.top))) +
    '%"></i></div><div class="measure"><span>' + (car.aircraft ? '悬停至 ' : '0–') + (car.accelTo ?? 100) + ' KM/H</span><b>' +
    car.accel.toFixed(1) +
    ' S</b></div><div class="meter"><i style="width:' +
    (112 - car.accel * 10) +
    '%"></i></div><div class="measure"><span>操控评分</span><b>' +
    car.grip +
    ' / 100</b></div><div class="meter"><i style="width:' +
    car.grip +
    '%"></i></div></div>' +
    '<div class="engine-links"><button class="audition" data-audition aria-pressed="false"><i data-i="sound"></i><span>试听声浪</span></button>' +
    (soundLibrary[car.id].referenceUrl ? '<a href="' + soundLibrary[car.id].referenceUrl +
      '" target="_blank" rel="noopener">' + (soundLibrary[car.id].referenceLabel || '原车录音') + '</a>' : '') + '</div>' +
    button('data-start', '驾驶出赛', 'flag', 'primary') +
    '</div></div><div class="garage-opts"><div class="section-heading"><span class="slashes"></span><h2>选择座驾</h2><span class="small-en">VEHICLE SELECT</span></div></div><div class="car-cards">' +
    cardList() +
    '</div>';
  icons(node);
  refreshAudition();
  try {
    const { showroom } = await import('./models.js');
    if (version !== current || page !== 'garage') return;
    detailView = showroom(el('model-stage'), car.id, (text) => {
      if (version === current) {
        el('viewer-state').textContent = text;
        el('viewer-state').hidden = !text;
      }
    });
  } catch {
    if (version === current)
      el('viewer-state').textContent =
        '当前浏览器未能打开 WebGL 2，请使用支持 3D 加速的浏览器。';
  }
}
function history() {
  const cleared = new Set(records.filter(r => r.level).map(r => r.level)).size,
    num = (t, v) =>
      '<div class="record-stat"><span>' + t + '</span><b>' + v + '</b></div>';
  const rows = records
    .slice(0, 48)
    .map((r) => {
      const car = cars.find((c) => c.id === r.id);
      const date = new Date(r.date);
      return (
        '<div class="result-row"><strong>第 ' +
        r.rank +
        ' 名</strong><span>' +
        car.full + '<small class="record-event">' + (r.level ? stageTitle(levelByNumber(r.level))+' · '+html(r.courseName || '') : '外滩 · 陆家嘴') + '</small>' +
        '</span><time>' +
        fmt(r.time, true) +
        '</time><span>' +
        (!Number.isNaN(+date) ? date.toLocaleDateString('zh-CN') : '—') +
        '</span></div>'
      );
    })
    .join('');
  el('records').innerHTML =
    '<div><p class="eyebrow">RACE RECORDS</p><h2 class="page-title">比赛记录</h2></div><div class="record-grid">' +
    num('完赛场次', records.length) +
    num('冠军次数', records.filter((r) => r.rank === 1).length) +
    num('已完赛关卡', cleared + ' / 252') +
    '</div><div class="results-list"><div class="results-head"><span>名次</span><span>出赛车辆</span><span>完赛时间</span><span>比赛日期</span></div>' +
    (rows ||
      '<div class="empty"><i data-i="trophy"></i><h3>还没有完赛记录</h3><p>完成任一关卡即可在这里查看名次与用时。</p>' +
        button('data-start', '参加首场比赛', 'flag', 'primary') +
        '</div>') +
    '</div>';
  icons(el('records'));
}
function goPage(name) {
  resetMenuZoom();
  const fromEntry = page === 'entry' && name === 'lobby';
  sound.stopPreview();
  version++;
  closeShowrooms();
  appearanceView?.dispose();
  appearanceView=null;
  page = name;
  if (fromEntry) {
    // Keep the entry separate until the first actual WebGL room frame is on the canvas.
    el('entry').classList.add('opening-garage');
    el('entry-action').textContent = '正在打开车库…';
    el('entry').querySelector('[data-enter]').disabled = true;
  } else {
    el('entry').hidden = true;
    el('entry').classList.remove('opening-garage');
  }
  el('shell').inert = fromEntry;
  el('shell').hidden = false;
  el('shell').dataset.page = name;
  ['lobby', 'garage', 'records', 'stages', 'appearance', 'practice'].forEach((n) => (el(n).hidden = n !== name));
  document.querySelectorAll('.nav-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.page === name);
    if (b.dataset.page === name) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (name === 'appearance') appearanceView=mountAppearance(el('appearance'),appearance,value=>{
    appearance=value;
    save('driver-appearance',value);
  },launchParams.get('panel'));
  if (name === 'practice') showPractice();
  if (name === 'stages') showSelection();
  if (name === 'garage') garage();
  if (name === 'records') history();
  if (name === 'lobby') openHome();
  window.scrollTo(0, 0);
}
function selectCar(id) {
  if (!ids.includes(id) || selected === id) return;
  sound.stopPreview();
  selected = id;
  save('car', id);
  if (page === 'lobby') refreshHomeCar();
  if (page === 'garage') {
    garage();
    el('model-stage')?.scrollIntoView({ block: 'nearest' });
  }
}
function cycleCar(step) {
  selectCar(ids[(ids.indexOf(selected) + step + ids.length) % ids.length]);
}

function openDialog(kicker, title, html) {
  sound.stopPreview();
  el('dialog-kicker').textContent = kicker;
  el('dialog-title').textContent = title;
  el('dialog-body').innerHTML = html;
  icons(dialog);
  if (!dialog.open) dialog.showModal();
  el('close-dialog').focus({ preventScroll: true });
}
const renderBackpack=bindBackpack(bagDialog,(action,id)=>{
  if (!bagVisit || bagVisit!==controller) return null;
  return controller.changeKit(action,id);
},()=>{bagDialog.close();finishBagVisit();});
function openBackpack() {
  if (racePhase!=='racing' || bagVisit || testDialog.open || streetDialog.open || dialog.open || !controller?.canUseKit()) return;
  bagVisit=controller;
  pause();
  renderBackpack(controller.kitState());
  el('race-screen').classList.add('testing-drive');
  bagDialog.showModal();
  bagDialog.querySelector('[data-kit-close]').focus({preventScroll:true});
}
function finishBagVisit(){
  if (bagDialog.open || !bagVisit) return;
  const session=bagVisit;
  bagVisit=null;
  el('race-screen').classList.remove('testing-drive');
  if (session===controller && racePhase==='paused') resume();
}
bagDialog.addEventListener('close',finishBagVisit);
function refreshTestPanel() {
  const options = controller.testState();
  for (const input of testDialog.querySelectorAll('[data-test-option]')) {
    input.checked = options[input.dataset.testOption];
    input.disabled = (!options.cityNpcs && input.closest('.npc-settings') && input.dataset.testOption!=='cityNpcs') ||
      input.dataset.testOption === 'visionPilot' && (!options.su7 || !options.canDrive) || ['autopilot', 'fastAutopilot'].includes(input.dataset.testOption) && !options.canDrive;
  }
  el('test-pilot-hint').textContent = options.canDrive ? '沿比赛或导航路线行驶，按驾驶键可接管' : '回到驾驶座并关门后可启用';
  el('test-fast-pilot-hint').textContent = options.canDrive ? '长直道自动用氮气，缓弯保速，遇慢车择机超越' : '回到驾驶座并关门后可启用';
  el('su7-test-hint').textContent = !options.su7 ? '仅小米 SU7 可用' : !options.canDrive ? '回到驾驶座并关门后可启用' : '从车顶画面识别道路、障碍物和信号灯。点击地图下方画面可查看与录像';
  el('test-time').textContent = options.night ? '当前为夜晚' : '当前为白天';
  el('test-pick').hidden = !options.mapTeleport;
  const patrol=options.patrol;
  testDialog.querySelector('.traffic-density').disabled=!options.cityNpcs;
  for(const radio of testDialog.querySelectorAll('[name=traffic-density]'))radio.checked=radio.value===options.density;
  el('patrol-summary').textContent='新增行人 '+patrol.pedestrians+' · 骑手 '+options.riders+' · 牵犬 '+options.dogs+' 组 · 乘用车 '+options.passengers+' · 交警 '+patrol.officers+' · 本次罚单 '+patrol.tickets+' 张（'+patrol.totalFines+' 积分） · '+patrol.dispatch;
  el('patrol-ticket').textContent=patrol.lastTicket || '';
  el('patrol-ticket').hidden=!patrol.lastTicket;
  el('patrol-dispatch').disabled=!options.cityNpcs || !options.policeResponse;
}
function openTestPanel(trigger) {
  if (!controller || testVisit || streetMapVisit || dialog.open ||
      !['racing','countdown','paused'].includes(racePhase)) return;
  const wasDriving = racePhase !== 'paused';
  if (wasDriving) pause();
  testVisit = {session:controller, trigger, wasDriving};
  el('race-screen').classList.add('testing-drive');
  el('test-toggle').setAttribute('aria-expanded','true');
  refreshTestPanel();
  testDialog.querySelector('.test-done').textContent = wasDriving ? '返回驾驶' : '返回暂停菜单';
  testDialog.showModal();
  testDialog.querySelector('[data-test-close]').focus({preventScroll:true});
}
{
  const file=el('su7-replay-file'),video=el('su7-replay-video'),output=el('su7-replay-output');
  let url=null,disconnect=null,version=0;
  function clear(){
    version++;disconnect?.();disconnect=null;
    video.pause();video.removeAttribute('src');video.load();video.hidden=true;
    if(url)URL.revokeObjectURL(url);url=null;file.value='';
    output.textContent='选择视频可查看方向、油门和制动。';
  }
  file.addEventListener('change',async ()=>{
    const selected=file.files[0];if(!selected)return;
    const stamp=++version;disconnect?.();disconnect=null;video.pause();
    if(url)URL.revokeObjectURL(url);
    url=URL.createObjectURL(selected);video.src=url;video.hidden=false;
    const {driveFromVideo}=await import('./su7-video-controller.mjs');
    if(stamp!==version)return;
    disconnect=driveFromVideo(video,{speedMps:()=>Math.max(0,el('su7-replay-speed').valueAsNumber)/3.6,
      onControl(cmd){
        if(cmd.reason==='video-inactive'){output.textContent=video.ended?'录像已结束':'录像已暂停';return;}
        const turn=Math.abs(cmd.steering)<.015?'回正':(cmd.steering<0?'左':'右')+Math.round(Math.abs(cmd.steering)*100)+'%';
        output.textContent='方向 '+turn+'　油门 '+Math.round(cmd.throttle*100)+'%　制动 '+Math.round(cmd.brake*100)+'%';
      }});
    try{await video.play();}catch{if(stamp===version)output.textContent=video.error?'当前浏览器无法解码此视频':'点击视频播放键开始分析';}
  });
  video.addEventListener('error',()=>{if(url)output.textContent='当前浏览器无法解码此视频';});
  el('su7-replay').addEventListener('toggle',e=>{if(!e.currentTarget.open && url)clear();});
  testDialog.addEventListener('close',()=>{if(url)clear();el('su7-replay').open=false;});
}
testDialog.addEventListener('change', e => {
  if(testVisit && e.target.name==='traffic-density' && e.target.checked){
    controller.setTestOption('density',e.target.value);refreshTestPanel();return;
  }
  if (!testVisit || !e.target.matches('[data-test-option]')) return;
  const key = e.target.dataset.testOption;
  controller.setTestOption(key, e.target.checked);
  refreshTestPanel();
  if (key === 'mapTeleport' && e.target.checked) openDrivingMap(el('test-pick'));
});
testDialog.addEventListener('click', e => {
  if (e.target.closest('[data-test-close]')) {testDialog.close();finishTestVisit();}
  else if (e.target.closest('#patrol-dispatch') && testVisit?.session===controller) {
    controller.testDispatch(); refreshTestPanel();
  }
  else if (e.target.closest('#test-pick')) openDrivingMap(el('test-pick'));
  else if (e.target === testDialog) {
    const r = testDialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) testDialog.close();
  }
});
testDialog.addEventListener('keydown', e => {
  if (e.code === 'KeyT' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
    e.preventDefault(); e.stopPropagation(); testDialog.close(); finishTestVisit();
  }
});
function finishTestVisit() {
  if (testDialog.open || !testVisit) return;
  const visit = testVisit;
  testVisit = null;
  el('race-screen').classList.remove('testing-drive');
  el('test-toggle').setAttribute('aria-expanded','false');
  if (!visit || visit.session !== controller) return;
  if (visit.wasDriving && racePhase === 'paused') resume();
  if (!streetDialog.open) visit.trigger?.focus({preventScroll:true});
}
testDialog.addEventListener('close',finishTestVisit);
let travelling=false;
async function travel1936(direct=false,choose=false) {
  if(travelling || (!direct && testVisit?.session!==controller))return;
  const trip=direct?null:controller;
  trip?.rememberOrbit(orbitCache);
  const options=trip?.testState();
  travelling=true;
  clearInputs();
  const ticket=document.createElement('dialog');
  ticket.id='shanghai-1936';
  ticket.setAttribute('aria-label','时空穿梭 · 1936 年上海');
  ticket.innerHTML='<div class="era-wait" role="status">正在铺设 1936 年上海街道…</div>';
  document.body.appendChild(ticket);
  ticket.addEventListener('cancel',e=>e.preventDefault());
  ticket.showModal();
  let departed=!choose;
  const close=()=>{
    if(!travelling)return;
    ticket.close();ticket.remove();travelling=false;
    tiltEnabled=read('tilt-steering',true)!==false;
    refreshTiltControls();
    if(trip && trip===controller){
      viewMode=savedView();
      trip.setView(viewMode);
      refreshViewChoice();
      trip.restorePresent(orbitCache);
      testDialog.close();finishTestVisit();
    }else if(direct&&departed){
      const url=new URL(location.href);url.searchParams.delete('era');
      window.history.replaceState(null,'',url);
      goPage('lobby');
    }
  };
  try{
    let vehicle=activeCar(),from=launchParams.get('district');
    let modern=direct?linkedVehicle===vehicle.id:!!trip;
    if(choose){
      const {itinerary}=await import('./shanghai1936/ticket.js');
      const pick=await itinerary(ticket,cars,vehicle);
      if(!pick){close();return;}
      ({vehicle,modern,from}=pick);
      departed=true;
      version++;
      sound.stopPreview();
      closeShowrooms();
      ticket.innerHTML='<div class="era-wait" role="status">正在前往 1936 年上海 · '+from+'…</div>';
    }
    if(!direct||choose)sound.unlock();
    const {visit}=await import('./shanghai1936/visit.js');
    await visit(ticket,{sound,close,appearance,night:options?.night??(launchParams.get('time')==='night'),
      traffic:options?.cityNpcs!==false,vehicle,modernStart:modern,from,touchDevice,orbitCache});
  }catch(error){
    console.error('1936 年上海载入失败',error);
    ticket.innerHTML='<div class="era-wait"><p>历史地图载入失败，请检查连接后再试。</p><button>返回现代</button></div>';
    ticket.querySelector('button').onclick=close;
  }
}
el('travel-1936').addEventListener('click',()=>travel1936());
el('home-1936').addEventListener('click',()=>travel1936(true,true));
function openDrivingMap(trigger) {
  if (!controller || streetMapVisit || dialog.open ||
      !['racing', 'countdown', 'paused', 'result'].includes(racePhase)) return;
  const wasDriving = racePhase === 'racing' || racePhase === 'countdown';
  streetMapVisit = { session: controller, wasDriving, trigger };
  if (wasDriving) pause();
  el('race-screen').classList.add('reading-street-map');
  const mini = el('mini-map').parentElement;
  mini.setAttribute('aria-expanded', 'true');
  streetDialog.returnValue = '';
  streetDialog.showModal();
  const session = controller;
  const teleport = racePhase !== 'result' && session.testState().mapTeleport;
  controller.drivingMap.open(streetDialog, teleport ? (target, signal) => session.teleportTo(target, signal) : null);
  streetDialog.querySelector('[data-street-action="close"]').focus({preventScroll:true});
}
streetDialog.addEventListener('close', () => {
  const visit = streetMapVisit;
  streetMapVisit = null;
  el('race-screen').classList.remove('reading-street-map');
  el('mini-map').parentElement.setAttribute('aria-expanded', 'false');
  visit?.session.drivingMap.collapse();
  if (!visit || visit.session !== controller) return;
  if (testDialog.open && streetDialog.returnValue === 'teleported') {
    testDialog.close();
    return;
  }
  if (visit.wasDriving && racePhase === 'paused') resume();
  if (!dialog.open) visit.trigger?.focus({preventScroll:true});
});
streetDialog.addEventListener('click', e => {
  if (e.target !== streetDialog) return;
  const r = streetDialog.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    streetDialog.close();
});
function help() {
  const row = (a, b) =>
      '<div class="how-row"><span>' + a + '</span><span>' + b + '</span></div>',
    key = (t) => '<kbd>' + t + '</kbd>';
  if (activeCar().armor) {
    openDialog('ARMOR CONTROLS','钢铁侠操作',
      row('前进 / 后退',key('W')+key('S')+' 或上下推动摇杆') +
      row('左右转向',key('A')+key('D')+' 或左右推动摇杆') +
      row('地面奔跑 / 空中冲刺',key('Shift')+' 或按住「跑步」「冲刺」') +
      row('空中超音速推进',key('K')+' 或按住「超音速」，松开减速') +
      row('起飞 / 上升',key('E')+' 或「上升」') + row('下降 / 着陆',key('Q')+' 或「下降」') +
      row('空中减速悬停',key('空格')+' 或「悬停」') + row('展开地图',key('G')) +
      row('靠近客机 / 停稳下机',key('F')+' 或「上机驾驶」「下机」') +
      row('移至跑道 / 倒推',key('L')+key('R')) +
      row('客机加油门 / 刹车',key('W')+key('S')) +
      row('客机抬头 / 压头',key('E')+key('Q')) +
      '<p class="dialog-note">地图出发地可选浦东机场 803 机位或虹桥机场 314 机位。落地或低空悬停在客机旁即可登机。上跑道后，按屏幕提示加速、抬头起飞。</p>');
    return;
  }
  if (activeCar().aircraft) {
    openDialog('FLIGHT CONTROLS','飞行操作',
      row('起飞 / 爬升', key('E')+' 或「上升」') +
      row('下降 / 着陆', key('Q')+' 或「下降」') +
      row('前飞 / 后退', key('W')+key('S')) + row('左右转向', key('A')+key('D')+' 或倾斜手机') +
      row('减速至悬停',key('空格')+' 或按住「悬停」') + row('展开地图',key('G')) +
      tiltOption()+'<p class="dialog-note">倒计时结束后按住上升起飞。松开前飞或后退，机身会逐渐回平，沿原方向惯性滑行。松开升降键可保持高度。回到陆地上方，按住下降即可着陆。</p>');
    refreshTiltControls();
    return;
  }
  openDialog(
    'DRIVING CONTROLS',
    '驾驶操作',
    row('向左 / 向右转向', key('A') + key('D') + ' 或 ' + key('←') + key('→')) +
      row('油门', key('W') + ' 或 ' + key('↑')) +
      row('音乐上一首 / 下一首', key('O')+' / '+key('P')) +
      row('空挡轰油门', '按住 ' + key('M') + ' 或「轰油门」') +
      row('刹车，按住至停稳后倒车', key('S') + ' 或 ' + key('↓')) +
      row('手刹漂移', '转向 ＋ ' + key('空格')) +
      row('倒车备用键', key('R')) +
      row('按住释放氮气', key('SHIFT') + ' 或 ' + key('N')) +
      (activeCar().twoWheeler ? '' :
        row('停车下车 / 在驾驶门旁上车', key('F') + ' 或屏幕车门按钮') +
        row('机场登机 / 停稳下机',key('F')+' 或「上机驾驶」「下机」') +
        row('移至跑道 / 倒推',key('L')+key('R')) +
        row('单独开门 / 关门', key('E') + ' 或「开门」「关门」') +
        row('步行 / 跑步', key('WASD') + ' 移动，按住 ' + key('SHIFT') + ' 跑步；手机用摇杆和「跑步」') +
        row('步行视角', '拖动场景环视，滚轮或双指缩放')) +
      row('展开 / 收起行车地图', key('G')) +
      row('暂停 / 继续', key('ESC')) +
      '<label class="option-row"><span>自动油门</span><input type="checkbox" data-auto ' +
      (useAutomaticGas() ? 'checked' : '') +
      '></label>' + tiltOption() +
      '<p class="dialog-note">汽车入弯时，松开油门按 S 减速，转向时按空格可漂移。手机可轻点「刹车」减速，大幅转向并按住「刹车」可漂移。保持油门可持续漂移。</p>',
  );
  refreshTiltControls();
}
let plannerVersion = 0;
async function openCityMap(here = false, freeDrive = false, resumeAfterMap = false, linkedTrip = null) {
  const visit = ++plannerVersion;
  const session = controller;
  const origin = here ? controller?.cityPosition() : null;
  if (here && !origin) return;
  const updateNavigation = !!origin && !freeDrive;
  const moving = racePhase === 'racing' || racePhase === 'countdown';
  if (here && moving) pause();
  cityResumeOnClose = here && (moving || resumeAfterMap || cityResumeOnClose);
  cityDialogCleanup?.();
  cityDialogCleanup = null;
  openDialog('SHANGHAI', '上海地图', '<p class="dialog-note">正在载入全市路网…</p>');
  dialog.classList.add('city-map-dialog');
  try {
    const [network,{cityPlanner}] = await Promise.all([getNetwork(),import('./city-map.js')]);
    if (visit !== plannerVersion || !dialog.open || !dialog.classList.contains('city-map-dialog')) return;
    const startId = linkedTrip?.get('from') ?? (page === 'stages' ? chosen.routeId+'/start' : null);
    const source = origin ?? network.places.find(p => p.id === startId);
    const destination = origin?.destination ?? network.places.find(p => p.id === linkedTrip?.get('to'));
    cityDialogCleanup = cityPlanner(el('dialog-body'),network,source,destination,trip=>{
      if (visit !== plannerVersion || here && controller !== session) return;
      if (updateNavigation) {
        session.setDestination(trip.destination);
        if (activeTrip) activeTrip.destination=trip.destination;
      }
      cityResumeOnClose=false;
      dialog.close();
      if (updateNavigation) resume();
      else start(trip);
    },updateNavigation);
  } catch(e) {
    if (visit !== plannerVersion || !dialog.open || !dialog.classList.contains('city-map-dialog')) return;
    el('dialog-body').innerHTML =
      '<p>上海路网暂时未能载入。</p>'+button(freeDrive?'data-free-here':here?'data-city-here':'data-city-map','重新加载','map');
    console.error('Shanghai map load failed',e);
  }
}
dialog.addEventListener('close',()=>{
  if (dialog.open || !dialog.classList.contains('city-map-dialog')) return;
  ++plannerVersion;
  cityDialogCleanup?.();cityDialogCleanup=null;dialog.classList.remove('city-map-dialog');
  if(cityResumeOnClose && racePhase==='paused') resume();
  cityResumeOnClose=false;
});
async function showMap() {
  openDialog(
    'ROUTE MAP',
    '赛道地图',
    '<p class="dialog-note">正在展开上海街道图…</p>',
  );
  const body = el('dialog-body');
  try {
    if (page === 'stages' && catalog) {
      const info = currentMap(chosen);
      body.innerHTML = '<div class="map-view route-map">'+courseMap(info)+'</div><div class="route-facts"><h3>'+html(info.name)+'</h3><p>'+html(info.description)+'</p><p>'+
        (info.officialLength ? '官方单圈 '+(info.officialLength/1000).toFixed(3)+' 公里，地图中心线 '+(info.length/1000).toFixed(3)+' 公里' : (info.length/1000).toFixed(2)+' 公里')+' · '+(info.closed ? '闭合赛道' : '点对点赛道')+'</p><p>'+html(info.accuracy)+'</p>'+
        (info.landmarks.length ? '<p>'+info.landmarks.map(html).join(' · ')+'</p>' : '')+
        '<details><summary>道路、地标与影像来源</summary><p>© OpenStreetMap contributors · ODbL 1.0<br>Contains modified Copernicus Sentinel data 2026.</p>'+sourceLinks(info)+'</details></div>';
      return;
    }
    const [course, city] = await Promise.all([getCourse(), getCity()]);
    if (!dialog.open || el('dialog-kicker').textContent !== 'ROUTE MAP') return;
    body.innerHTML =
      '<div class="map-view">' +
      mapSVG(course, city) +
      '<span class="compass">▲ N</span><a class="map-credit" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></div><div class="stages"><span class="stage-detail"><i></i>外滩起点</span><span class="stage-detail"><i></i>南浦大桥</span><span class="stage-detail"><i></i>陆家嘴终点</span></div><p class="dialog-note">全长 ' +
      (course.length / 1000).toFixed(1) +
      ' 公里。从黄浦区中山东一路出发，沿江经过中山南路，经南浦大桥跨越黄浦江，最后沿陆家嘴环路驶入花园石桥路。外滩起点在和平饭店北楼旁，向南依次经过江海关钟楼和原汇丰银行穹顶。<br><a href="assets/shanghai/sources.html" target="_blank" rel="noopener">沿线建筑与街景资料</a></p>';
  } catch {
    body.innerHTML =
      '<p>地图暂时未能载入。</p>' + button('data-map', '重新加载', 'map');
  }
}
async function credits() {
  openDialog(
    'ASSET CREDITS',
    '模型、声浪与地图',
    '<p class="dialog-note">正在读取素材来源…</p>',
  );
  try {
    const assets = await Promise.all(
      cars.map((c) =>
        fetch(vehicleAsset(c.id, 'json')).then((r) => r.json()),
      ),
    );
    if (!dialog.open || el('dialog-kicker').textContent !== 'ASSET CREDITS')
      return;
    el('dialog-body').innerHTML =
      assets
        .map(
          (m) =>
            '<div class="source-row"><b>' +
            m.vehicle +
            '</b><p>' +
            m.author +
            ' · ' +
            m.license +
            ' · ' +
            m.triangles.toLocaleString('zh-CN') +
            ' 个三角面</p>' +
            (m.id === 'sf90' ? '<p>源模型另署名 CSR2、GM25。</p>' : '') +
            '<a href="' +
            m.source +
            '" target="_blank" rel="noopener">' + (m.modelOrigin === 'original' ? '厂家造型参考' : '模型来源') + '</a>' +
            (m.licenseUrl ? '<a href="' + m.licenseUrl +
            '" target="_blank" rel="noopener">授权</a>' : '') +
            (m.additionalSources || []).filter(s => s.author && s.source).map(s =>
              '<a href="' + s.source + '" target="_blank" rel="noopener">' +
              s.author + (s.license ? ' · ' + s.license : '') + '</a>').join('') +
            '<a href="' + hostedMapAssetURL(vehicleAsset(m.id, 'glb')) +
            '" data-model-download download="' + m.id + '.glb">' + (m.armor ? '下载装甲模型' : '下载游戏车模') + '</a><a href="' + vehicleAsset(m.id, 'json') +
            '" target="_blank" rel="noopener">制作与署名</a>' +
            (m.cabinSeats ? '<a href="' + vehicleAsset(m.id + '-occupants', 'json') +
              '" target="_blank" rel="noopener">座舱人物 · 摄影扫描与署名</a>' : '') +
            '<p>声浪 · ' +
            soundLibrary[m.id].credit +
            '</p>' + (soundLibrary[m.id].referenceUrl ? '<a href="' +
            soundLibrary[m.id].referenceUrl +
            '" target="_blank" rel="noopener">' + (soundLibrary[m.id].referenceLabel || '原车录音') + '</a>' : '') +
            (soundLibrary[m.id].technicalSource ? '<a href="' + soundLibrary[m.id].technicalSource +
              '" target="_blank" rel="noopener">' + (m.armor ? '飞行参考' : '原厂资料') + '</a>' : '') +
            (soundLibrary[m.id].recordingUrl &&
            soundLibrary[m.id].recordingUrl !== soundLibrary[m.id].referenceUrl
              ? '<a href="' +
                soundLibrary[m.id].recordingUrl +
                '" target="_blank" rel="noopener">现场采录</a>'
              : '') +
            (soundLibrary[m.id].extraLinks || []).map(link => '<a href="' + link.url +
              '" target="_blank" rel="noopener">' + link.title + '</a>').join('') +
            (soundLibrary[m.id].licenseUrl
              ? '<a href="' +
                soundLibrary[m.id].licenseUrl +
                '" target="_blank" rel="noopener">录音授权</a>'
              : '') +
            '</div>',
        )
        .join('') +
      '<div class="source-row"><b>上海街头交通与牵犬行人</b><a href="assets/city-passenger/credits.json" target="_blank" rel="noopener">奔驰、宝马与奥迪车模</a><a href="assets/city-cyclist/credits.json" target="_blank" rel="noopener">公路自行车与骑手</a><a href="assets/city-dogs/credits.json" target="_blank" rel="noopener">泰迪与边境牧羊犬</a></div>' +
      '<div class="source-row"><b>黄浦江货船鸣笛</b><p>货船的实录汽笛随船体在江面移动。</p><a href="assets/audio/cargo-horn.json" target="_blank" rel="noopener">录音来源、作者与授权</a></div>' +
      '<div class="source-row"><b>虹桥国际机场</b><p>跑滑道与机位采用 X-Plane Scenery Gateway 的虹桥机场场景（UA835，107152），建筑轮廓来自 OpenStreetMap。机坪涂装与停靠机型为游戏配置。</p><a href="assets/shanghai/hongqiao/airfield-source.zip" download>下载地面场景来源及许可</a> · <a href="' + hostedMapAssetURL('assets/shanghai/hongqiao/hongqiao-terminals.json') + '" download>下载建筑重建依据</a></div>' +
      '<div class="source-row"><b>上海九条赛道</b><p>© OpenStreetMap contributors · ODbL 1.0。Contains modified Copernicus Sentinel data 2026。各赛道的「地图资料」列有道路、工程、摄影与建筑模型来源。</p><a href="assets/routes/catalog.json" target="_blank" rel="noopener">赛道目录与署名</a></div>' +
      '<div class="source-row"><b>首页窗景 · 北外滩眺望陆家嘴</b><p>首页和高阳路滨江使用同一座北外滩车库。透过玻璃可以看到上海赛道中的黄浦江和陆家嘴楼群。</p><a href="' + hostedMapAssetURL('assets/city-world/landmarks/catalog.json') + '" target="_blank" rel="noopener">上海赛道地标目录</a><a href="' + hostedMapAssetURL('assets/models/north-bund-garage.glb') + '" data-model-download download="north-bund-garage.glb">车库基础模型</a></div>' +
      '<p class="dialog-note">游戏版保留整车和座舱，并为车轮建立了转动轴，针对实时渲染调整了材质。外滩和陆家嘴按 OpenStreetMap 楼座重建，外滩临江立面使用实拍照片。道路、河流和其余街区取自 OpenStreetMap，经 OpenFreeMap、OpenMapTiles 与 OSRM 处理。赛道宽度、坡度和车辆性能按街机玩法调校。车辆夜间反射使用 Greg Zaal 在外滩拍摄的环境光。<br><a href="https://polyhaven.com/a/shanghai_bund" target="_blank" rel="noopener">Shanghai Bund HDRI · CC0</a> · <a href="assets/shanghai/sources.html" target="_blank" rel="noopener">外滩照片、陆家嘴建筑模型与测绘来源</a> · <a href="assets/routes/bund-lujiazui/people/credits.html#driver" target="_blank" rel="noopener">驾驶员扫描模型与动作来源</a> · <a href="assets/streets/hengfu/show-cars/training-credits.json" target="_blank" rel="noopener">训练场补充车模署名</a> · <a href="assets/streets/sources.html" target="_blank" rel="noopener">沿街建筑、树木、路口与站牌资料</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL 1.0</a> · <a href="' + hostedMapAssetURL('assets/city.json') + '" download>城市数据</a> · <a href="' + hostedMapAssetURL('assets/track.json') + '" download>赛道数据</a> · <a href="assets/artwork.json" target="_blank" rel="noopener">封面制作记录</a></p>';
  } catch {
    el('dialog-body').textContent = '模型资料暂时未能载入。';
  }
}
// Safari and static hosts may return a gzip payload without Content-Encoding.
// The download button still hands the user an ordinary standalone GLB.
el('dialog-body').addEventListener('click',async event=>{
  const link=event.target.closest?.('a[data-model-download]');
  if(!link || !new URL(link.href).pathname.endsWith('.gz'))return;
  event.preventDefault();
  try{
    const {decodeModelBuffer}=await import('./game-model-loader.js');
    const response=await fetch(link.href);
    if(!response.ok)throw Error('模型下载失败');
    const blob=new Blob([await decodeModelBuffer(await response.arrayBuffer())],{type:'model/gltf-binary'});
    const url=URL.createObjectURL(blob),save=document.createElement('a');
    save.href=url;save.download=link.download;save.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch{
    const fallback=document.createElement('a');fallback.href=link.href;fallback.download=link.download+'.gz';fallback.click();
  }
});
function overlayCard(kicker, title, content, actions) {
  overlay.className = 'race-overlay';
  overlay.hidden = false;
  overlay.innerHTML =
    '<div class="overlay-card"><p class="eyebrow">' +
    kicker +
    '</p><h2>' +
    title +
    '</h2>' +
    content +
    '<div class="overlay-actions">' +
    actions +
    '</div></div>';
  icons(overlay);
}
function raceExit() {
  return activeEvent.practice ? ['practice','返回训练场'] : activeTrip && !activeTrip.show ? ['lobby','返回车库'] : ['stages','返回关卡选择'];
}
function leaveRace(name = raceExit()[0]) {
  if (streetDialog.open) streetDialog.close();
  if (testDialog.open) testDialog.close();
  if (bagDialog.open) bagDialog.close();
  activeTrip = null;
  el('race-screen').classList.remove('city-driving','has-navigation','finish-showcase');
  version++;
  cancelled = true;
  clearInputs();
  tilt.stop();
  showViewMenu(false);
  controller?.dispose();
  controller = null;
  racePhase = '';
  sound.idle();
  bgm.home();
  el('race-screen').hidden = true;
  el('shell').hidden = false;
  el('world').replaceChildren();
  overlay.hidden = true;
  goPage(name);
}
function pause() {
  if (!controller || !controller.pause()) return;
  showViewMenu(false);
  racePhase = 'paused';
  clearInputs();
  tilt.stop();
  overlayCard(
    'PAUSED',
    activeTrip?.show ? '武康路跑车 Show' : activeTrip ? '自由驾驶暂停' : activeEvent.practice ? '训练暂停' : '比赛暂停',
    '<label class="option-row"><span>自动油门</span><input type="checkbox" data-auto ' +
      (useAutomaticGas() ? 'checked' : '') +
      '></label><label class="option-row"><span>比赛音效</span><input type="checkbox" data-audio-option ' +
      (sound.enabled ? 'checked' : '') +
      '></label>' + tiltOption(),
    button('data-resume', activeTrip ? '继续驾驶' : '继续比赛', 'flag', 'primary') +
      button('data-test-panel', '测试面板', 'sliders') +
      button('data-street-map', '查看周边地图', 'map') +
      button('data-city-here','更改导航目的地','map') +
      (activeTrip ? '' : button('data-free-here','从这里自由驾驶','wheel')) +
      button('data-retry', '重新开始', 'route') +
      button('data-leave', raceExit()[1], 'route'),
  );
  refreshTiltControls();
  overlay.querySelector('[data-resume]').focus({ preventScroll: true });
}
function resume() {
  if (!controller || racePhase !== 'paused') return;
  clearInputs();
  sound.unlock();
  startTilt();
  controller.resume();
}
function crossedFinish(result) {
  bgm.close();
  racePhase = 'showcase';
  showViewMenu(false);
  clearInputs();
  tilt.stop();
  el('race-screen').classList.add('finish-showcase');
  overlay.hidden = true;
  result.courseName = currentMap(activeEvent).name;
  if (activeEvent.practice) return;
  result.level = activeEvent.number;
  records.unshift(result);
  save('records', records);
}
function finish(result) {
  racePhase = 'result';
  el('race-screen').classList.remove('finish-showcase');
  if(activeEvent.practice) {
    const size=activeEvent.practice.count+1;
    const standings=size===1 ? '' : '<details class="practice-standings"><summary>冲线时排名</summary><ol>'+
      result.field.map(row=>'<li'+(row.player?' class="own"':'')+'><b>'+html(row.name)+'</b><span>'+html(row.car)+
        '</span><time>'+(row.time!=null?fmt(row.time):'距终点 '+row.remaining+' m')+'</time></li>').join('')+'</ol></details>';
    overlayCard('训练场',size===1?'单人训练完成':'第 '+result.rank+' / '+size+' 名',
      '<div class="result-time">'+fmt(result.time)+'</div><p>'+html(result.courseName)+' · '+html(activeCar().full)+'<br>漂移 '+result.drift+' 米</p>'+standings,
      button('data-retry','再练一次','flag','primary')+button('data-leave','调整训练阵容','sliders'));
    return;
  }
  const best = !records.some(r => r !== result && r.level === result.level && r.time <= result.time);
  overlayCard(
    'RACE FINISHED',
    '第 ' + result.rank + ' 名完赛',
    '<div class="result-time">' +
      fmt(result.time) +
      '</div><p>' +
      stageTitle(activeEvent)+' · '+html(result.courseName)+'<br>'+activeCar().full +
      ' · 漂移 ' +
      result.drift +
      ' 米</p>' +
      (best
        ? '<p style="color:var(--lime)">个人最佳成绩</p>'
        : ''),
    (activeEvent.number < totalLevels ? button('data-next-level', '下一关', 'flag', 'primary') : '') +
      button('data-retry', '再跑一次', 'route') +
      button('data-free-here', '从终点继续自由驾驶', 'map') +
      button('data-results', '查看比赛记录', 'trophy') +
      button('data-leave', raceExit()[1], 'route'),
  );
}
function countdown(n) {
  if (n <= 0) return;
  racePhase = 'countdown';
  overlay.hidden = false;
  overlay.className = 'race-overlay counting';
  overlay.innerHTML = '<div class="countdown">' + Math.max(1, n) + '</div>';
}
function racing() {
  racePhase = 'racing';
  overlay.hidden = true;
}
async function start(trip = null, practice = null) {
  if (racePhase === 'loading') return;
  if (streetDialog.open) streetDialog.close();
  if (testDialog.open) testDialog.close();
  if (bagDialog.open) bagDialog.close();
  activeTrip = trip;
  el('race-screen').classList.toggle('city-driving',!!trip);
  el('race-screen').classList.remove('has-navigation','on-foot','airliner','on-apron','finish-showcase');
  delete el('race-screen').dataset.driver;
  el('driver-action').hidden = true;
  el('door-toggle').hidden = true;
  activeEvent = practice ? {practice,routeId:practice.routeId} : chosen;
  const event = activeEvent;
  showViewMenu(false);
  if (controller) {
    controller.dispose();
    controller = null;
  }
  closeShowrooms();
  if (dialog.open) dialog.close();
  sound.stopPreview();
  sound.unlock();
  sound.prime([selected]);
  clearInputs();
  cancelled = false;
  const current = ++version;
  racePhase = 'loading';
  viewMode = savedView();
  viewMenu.querySelector('[data-view="cockpit"] span').textContent =
    insideLabel(activeCar());
  refreshViewChoice();
  startTilt();
  refreshTiltControls();
  el('shell').hidden = true;
  el('race-screen').hidden = false;
  el('race-screen').classList.toggle('manual-throttle', !useAutomaticGas());
  el('race-screen').classList.toggle('aircraft', !!activeCar().aircraft);
  el('race-screen').classList.toggle('armor', !!activeCar().armor);
  el('race-screen').classList.toggle('armor-ground', !!activeCar().armor);
  walkStick.setAttribute('aria-label', activeCar().armor ? '摇杆控制装甲前后移动和转向' : '拖动摇杆控制步行方向');
  el('race-screen').classList.remove('rev-parked');
  const revButton = el('touch-controls').querySelector('[data-drive="free-rev"]');
  const electric = activeCar().powertrain?.directDrive;
  revButton.textContent = electric ? '空挡' : '轰油门';
  revButton.title = electric ? '按住切入空挡滑行' : '按住空挡轰油门，停车后按油门起步';
  el('race-notice').textContent = '';
  overlayCard(
    trip ? '自由驾驶' : practice ? '训练场 · '+(practice.count+1)+' 辆' : stageTitle(event),
    trip?.show ? '武康路跑车 Show' : trip ? html(trip.destination.name) : html(currentMap(event).name),
    '<p id="load-text">正在载入上海赛道…</p><span class="loading-spinner"></span>',
    button('data-leave', raceExit()[1], 'route'),
  );
  try {
    const [{ loadRace }, network, city] = await Promise.all([
      import('./race.js'),
      trip?.network ?? getNetwork(),
      trip ? null : getCity(event.routeId),
    ]);
    if (version !== current) return;
    if (trip?.show) {
      if (!trip.layout) {
        trip.layout=await fetchRoadSurvey(mapAsset('assets/streets/hengfu/show-layout.json'));
      }
      if (version!==current) return;
      const spawn=trip.layout.spawn;
      trip.start ??= {...spawn,heading:network.road(spawn.road).at(spawn.s).heading};
      trip.destination ??= trip.layout.destination ?? network.places.find(p => p.id === 'hengfu-wukang-mansion');
    }
    const course = trip ? new CityDriveCourse(network,trip.start,trip.destination) : network.roads.get(event.routeId);
    const isCurrent = () => !cancelled && current === version;
    const session = await loadRace({
      course,
      showLayout: trip?.layout,
      showEdition: trip?.edition,
      nightDrive: Boolean(trip && launchParams.get('time') === 'night'),
      network,
      city,
      car: activeCar(),
      appearance,
      event,
      info: trip ? null : currentMap(event),
      keys: controls,
      auto: useAutomaticGas,
      viewMode, orbitCache,
      sound,
      bgm,
      isCurrent,
      callbacks: {
        loading: (t) => {
          if (isCurrent() && el('load-text')) el('load-text').textContent = t;
        },
        count: countdown,
        go: racing,
        crossed: crossedFinish,
        finish,
      },
    });
    if (!isCurrent()) {
      session?.dispose();
      return;
    }
    controller = session;
    session.start();
  } catch (e) {
    if (current !== version) return;
    racePhase = 'error';
    tilt.stop();
    overlayCard(
      'LOADING',
      '赛道载入失败',
      '<p>' +
        (/WebGL|context/i.test(e?.message || '')
          ? '浏览器未能建立 WebGL 2 图形环境，请开启硬件加速后重试。'
          : '请检查游戏资源是否可读取，再试一次。') +
        '</p>',
      button('data-retry', '重新载入', 'route', 'primary') +
        button('data-leave', raceExit()[1], 'route'),
    );
    console.error('Race load failed', e);
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-enter')) {
    goPage('lobby');
    return;
  }
  if (b.hasAttribute('data-bay-retry')) return goPage('lobby');
  if (b.dataset.homeZoom)
    return homeBay?.zoom(b.dataset.homeZoom === 'in' ? 0.8 : 1.25);
  if (b.hasAttribute('data-home-reset')) return homeBay?.reset();
  if (b.id === 'home-rotation' && homeBay) {
    garageRotation = !garageRotation;
    homeBay.setAutoRotate(garageRotation);
    showRotationSetting();
    save('garage-rotation', garageRotation);
    return;
  }
  if (b.dataset.cycle && page === 'lobby')
    return cycleCar(Number(b.dataset.cycle));
  if (b.dataset.page) return goPage(b.dataset.page);
  if (b.dataset.car) return selectCar(b.dataset.car);
  if (b.hasAttribute('data-sound')) {
    sound.set(!sound.enabled);
    save('sound', sound.enabled);
    refreshSound();
    return;
  }
  if (b.hasAttribute('data-audition')) return audition();
  if (b.hasAttribute('data-help')) return help();
  if (b.hasAttribute('data-backpack')) return openBackpack();
  if (b.dataset.walkAction && racePhase==='racing' && (b.dataset.walkAction!=='fire' || e.detail===0)) return controller?.walkAction(b.dataset.walkAction);
  if (b.hasAttribute('data-test-panel')) return openTestPanel(b);
  if (b.hasAttribute('data-street-map')) return openDrivingMap(b);
  if (b.dataset.streetAction === 'navigate' && streetMapVisit) {
    const wasDriving = streetMapVisit.wasDriving;
    streetMapVisit.wasDriving = false;
    streetDialog.close();
    return openCityMap(true,racePhase === 'result',wasDriving);
  }
  if (b.hasAttribute('data-city-map')) return openCityMap();
  if (b.hasAttribute('data-city-here')) return openCityMap(true,racePhase === 'result');
  if (b.hasAttribute('data-free-here')) return openCityMap(true,true);
  if (b.hasAttribute('data-map')) return showMap();
  if (b.hasAttribute('data-credits')) return credits();
  if (b.hasAttribute('data-start')) return goPage('stages');
  if (b.hasAttribute('data-show-tab')) {
    showSelected = true;
    showSelection().then(() => el('stages').querySelector('[data-show-tab]')?.focus({preventScroll:true}));
    return;
  }
  if (b.hasAttribute('data-show-credits')) {
    openDialog('WUKANG ROAD','车聚模型与资料','<div class="source-row"><a href="assets/streets/hengfu/show-people.html" target="_blank" rel="noopener">2025 年现场参考、人物与道具</a></div><div class="source-row"><a href="assets/streets/hengfu/show-cars/credits.json" target="_blank" rel="noopener">十款跑车的模型原件与作者</a></div><div class="source-row"><a href="assets/streets/hengfu/sources.html" target="_blank" rel="noopener">武康路街景与道路测绘</a></div>');
    return;
  }
  if (b.hasAttribute('data-launch-show')) return start({show:true,edition:showEdition});
  if (b.hasAttribute('data-tier')) return selectEvent(levelAt(Number(b.dataset.tier),chosen.route));
  if (b.hasAttribute('data-route')) return selectEvent(levelAt(chosen.tier,Number(b.dataset.route)));
  if (b.hasAttribute('data-round')) return selectEvent(levelAt(chosen.tier,chosen.route,Number(b.dataset.round)));
  if (b.hasAttribute('data-next-level') && activeEvent.number < totalLevels) {
    chosen = levelByNumber(activeEvent.number+1);
    save('level',chosen.number);
    return start();
  }
  if (b.hasAttribute('data-launch-practice')) return start(null,practiceSetup(training));
  if (b.hasAttribute('data-launch-level')) return start();
  if (b.hasAttribute('data-retry')) return start(activeTrip,activeEvent.practice);
  if (b.hasAttribute('data-pause')) return pause();
  if (b.hasAttribute('data-resume')) return resume();
  if (b.hasAttribute('data-leave')) return leaveRace();
  if (b.hasAttribute('data-results')) return leaveRace('records');
  if (b.id === 'close-dialog') dialog.close();
});
dialog.addEventListener('click', (e) => {
  if (e.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    dialog.close();
});
document.addEventListener('change', (e) => {
  if (e.target.matches('[data-tilt]')) {
    tiltEnabled = e.target.checked;
    retryTilt = tiltEnabled;
    save('tilt-steering', tiltEnabled);
    if (tiltEnabled && ['racing','countdown','paused'].includes(racePhase)) startTilt(true);
    else tilt.stop();
    refreshTiltControls();
  }
  if (e.target.matches('[data-auto]')) {
    if (activeTrip?.show) activeTrip.auto=e.target.checked;
    else { auto=e.target.checked; save('auto',auto); }
    el('race-screen').classList.toggle('manual-throttle', !useAutomaticGas());
  }
  if (e.target.matches('[data-audio-option]')) {
    sound.set(e.target.checked);
    save('sound', sound.enabled);
    refreshSound();
  }
});
document.addEventListener('keydown', (e) => {
  lastInputWasTouch = false;
  if(travelling)return;
  if (bagDialog.open || dialog.open || streetDialog.open || testDialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (bgm.key(e) || racePhase === 'showcase') return;
  if (!racePhase) {
    if (page === 'entry' && e.code === 'Enter') {
      e.preventDefault();
      if (!e.repeat) el('entry').querySelector('[data-enter]').click();
      return;
    }
    if (
      page === 'lobby' &&
      (e.code === 'ArrowLeft' || e.code === 'ArrowRight')
    ) {
      e.preventDefault();
      if (!e.repeat) cycleCar(e.code === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (
      e.code === 'Enter' &&
      !e.repeat &&
      page === 'lobby' &&
      (!e.target.closest('button,a,input') || e.target.closest('[data-start]'))
    ) {
      e.preventDefault();
      goPage('stages');
    }
    return;
  }
  if (racePhase==='racing' && controller?.canUseKit() && ['KeyB','KeyJ','KeyK'].includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) {
      if (e.code==='KeyB') openBackpack();
      else {
        if (e.code==='KeyK') keys.add(e.code);
        controller.walkAction(e.code==='KeyJ'?'punch':'fire');
      }
    }
    return;
  }
  if (e.code === 'KeyC' && (racePhase === 'racing' || racePhase === 'countdown')) {
    e.preventDefault();
    if (!e.repeat) selectDriveView(cycleView(viewMode), false);
    return;
  }
  if (e.code === 'KeyT') {
    e.preventDefault();
    if (!e.repeat) openTestPanel(document.activeElement);
    return;
  }
  if (e.code === 'KeyG') {
    e.preventDefault();
    if (!e.repeat) openDrivingMap(document.activeElement);
    return;
  }
  if(e.code==='KeyL' && racePhase==='racing' && !el('airliner-runway').hidden){
    e.preventDefault();
    if(!e.repeat)lineUp();
    return;
  }
  const driverKey = e.code === 'KeyF' || e.code === 'KeyE' && !activeCar().aircraft && !el('race-screen').classList.contains('airliner');
  if (driverKey && (racePhase === 'racing' || racePhase === 'countdown')) {
    e.preventDefault();
    if (!e.repeat) useDoor(e.code === 'KeyE');
    return;
  }
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) {
      if (!viewMenu.hidden) return showViewMenu(false, true);
      if (racePhase === 'paused') resume();
      else pause();
    }
    return;
  }
  // Space activates a focused camera control while navigating its menu, and
  // remains the handbrake if a player is already holding driving controls.
  if (e.code === 'Space' && (viewSwitch.contains(e.target) || e.target.closest('[data-street-map], [data-test-panel], [data-bgm-open], #su7-monitor')) &&
      (!viewMenu.hidden || (keys.size === 0 && touch.size === 0))) return;
  if (
    [
      'KeyA',
      'KeyD',
      'KeyW',
      'KeyE',
      'KeyQ',
      'KeyM',
      'KeyS',
      'KeyR',
      'KeyN',
      ...(activeCar().armor ? ['KeyK'] : []),
      'Space',
      'ShiftLeft',
      'ShiftRight',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ].includes(e.code) &&
    ['racing', 'countdown'].includes(racePhase)
  ) {
    e.preventDefault();
    keys.add(e.code);
    if (steerCodes.has(e.code)) syncSteeringButtons(e);
  }
});
document.addEventListener('keyup', (e) => {
  if (keys.delete(e.code) && steerCodes.has(e.code)) syncSteeringButtons(e);
});
const fireControl=document.querySelector('[data-walk-action="fire"]');
fireControl.addEventListener('pointerdown',e=>{
  if (e.button!==0 || racePhase!=='racing' || !controller?.canUseKit()) return;
  fireControl.setPointerCapture(e.pointerId);
  touch.set(e.pointerId,'street-fire');
  controller.walkAction('fire');
});
for(const event of ['pointerup','pointercancel','lostpointercapture']) {
  fireControl.addEventListener(event,e=>touch.delete(e.pointerId));
}
const touchControls = el('touch-controls');
// These controls consume pointer events directly and need no synthesized tap.
// Claim the touch before an Android WebView starts its native long-press timer.
touchControls.addEventListener('touchstart', e => {
  if (e.target.closest('[data-drive], #walk-stick') && e.cancelable) e.preventDefault();
}, { passive: false });
touchControls.addEventListener('pointerdown', (e) => {
  if (racePhase !== 'racing' && racePhase !== 'countdown') return;
  const b = e.target.closest('[data-drive]');
  if (!b) return;
  e.preventDefault();
  b.setPointerCapture(e.pointerId);
  touch.set(e.pointerId, b.dataset.drive);
  if (b.dataset.drive === 'left' || b.dataset.drive === 'right') syncSteeringButtons(e);
  b.classList.add('held');
});
const release = (e) => {
  const b = e.target.closest('[data-drive]');
  const action = touch.get(e.pointerId);
  touch.delete(e.pointerId);
  if (action === 'left' || action === 'right') syncSteeringButtons(e);
  if (b && ![...touch.values()].includes(b.dataset.drive))
    b.classList.remove('held');
};
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) =>
  touchControls.addEventListener(n, release),
);
function releaseInactiveInputs() {
  sound.stopPreview();
  clearInputs();
  tilt.stop();
}
function restoreTilt() {
  if (['loading','countdown','racing'].includes(racePhase)) startTilt();
}
window.addEventListener('blur',releaseInactiveInputs);
window.addEventListener('focus',restoreTilt);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) releaseInactiveInputs();
  else if(document.hasFocus()) restoreTilt();
});
icons();
if(launchParams.get('era')==='1936'){
  travel1936(true);
}else if (['appearance','practice','lobby'].includes(launchParams.get('mode'))) {
  goPage(launchParams.get('mode'));
} else if (launchParams.has('city')) {
  goPage('stages');
  openCityMap(false, false, false, launchParams);
} else if (linkedRoute >= 0 || showSelected) {
  goPage('stages');
} else {
  // Prepare the room and selected vehicle while the entry screen is visible.
  import('./home-bay.js')
    .then(({ preloadHomeBay }) => preloadHomeBay(selected))
    .catch(() => {});
}
refreshViewChoice();
refreshSound();
getCourse()
  .then((c) =>
    document
      .querySelectorAll('[data-distance]')
      .forEach((n) => (n.textContent = (c.length / 1000).toFixed(1))),
  )
  .catch(() => {
    document
      .querySelectorAll('[data-distance]')
      .forEach((n) => (n.textContent = '12.2'));
  });

if (launchParams.has('bgm')) {
  const radioButton = document.querySelector(page === 'entry' ? '.bgm-entry' : '.topbar [data-bgm-open]');
  bgm.open(radioButton, launchParams.get('bgm'), launchParams.get('bgmSave') === '1');
}
