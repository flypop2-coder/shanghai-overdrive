import { additions, vehicleAsset } from './fleet.js';

export const cars = [
  {
    id: 'sf90',
    make: 'FERRARI',
    brand: '法拉利',
    title: 'SF90 XX',
    full: 'SF90 XX Stradale',
    engine: '双涡轮 V8 混合动力',
    color: '#e82727',
    length: 4.85,
    width: 2.014,
    top: 320,
    accel: 2.3,
    grip: 93,
  },
  {
    id: 'jesko',
    make: 'KOENIGSEGG',
    brand: '科尼赛克',
    title: 'JESKO',
    full: 'Jesko Attack',
    engine: 'V8 双涡轮增压',
    color: '#d2dacf',
    length: 4.626,
    width: 2.03,
    // Arcade target for the high-downforce Attack body. Koenigsegg does not
    // publish a verified maximum road speed for this variant.
    top: 460,
    accel: 2.6,
    accelerationCurve: [[0, 11.6], [100, 9.8], [200, 7.1], [300, 4.8], [400, 2.5], [460, .76]],
    grip: 88,
  },
  {
    id: '812',
    make: 'FERRARI',
    brand: '法拉利',
    title: '812 SUPERFAST',
    full: '812 Superfast',
    engine: 'V12 自然吸气',
    color: '#d43022',
    length: 4.657,
    width: 1.971,
    top: 335,
    accel: 2.9,
    grip: 91,
  },
  {
    id: 'revuelto',
    make: 'LAMBORGHINI',
    brand: '兰博基尼',
    title: 'REVUELTO',
    full: 'Revuelto',
    engine: '自然吸气 V12 混合动力',
    color: '#78c942',
    length: 4.947,
    width: 2.033,
    top: 350,
    accel: 2.5,
    grip: 94,
  },
  ...additions,
];

// Give all four grid slots a comparable pace, including the electric commuters.
export function raceGrid(player) {
  const rivals = cars.filter(c => c.id !== player.id && !c.aircraft);
  rivals.sort((a, b) => Math.abs(a.top - player.top) - Math.abs(b.top - player.top));
  return [player, ...rivals.slice(0, 3)];
}
const glyphs = {
  previous: '<path d="M5 5v14m14-14L8 12l11 7z"/>',
  nextTrack: '<path d="M19 5v14M5 5l11 7-11 7z"/>',
  playMusic: '<path d="m7 4 12 8-12 8z"/>',
  sliders: '<path d="M3 6h8m4 0h6M3 12h2m4 0h12M3 18h10m4 0h4"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="12" r="2"/><circle cx="15" cy="18" r="2"/>',
  door: '<path d="M4 19V9.5L11 4h8a1 1 0 0 1 1 1v14H4Z"/><path d="m7 10 5-4h5v4H7Zm8 4h2"/>',
  airliner:'<path d="M12 2c-1 0-1.7 1.5-1.7 3.5V9L2 14v2l8.3-2v4l-3 2v1.5l4.7-1 4.7 1V20l-3-2v-4l8.3 2v-2l-8.3-5V5.5C13.7 3.5 13 2 12 2Z"/>',
  flag: '<path d="M4 21V4m0 1c5-5 10 4 16-1v10c-6 5-11-4-16 1"/><path d="m7 4 1 4 4 1-1-4m-6 5 3-2 1 5m3-4 4 1-1-4m1 4 4-2" stroke-width="2.15"/>',
  car: '<path d="m3 13 2-2 2-5h10l2 5 2 2v5H3zM5 11h14M6 15h2m8 0h2M5 18v2m14-2v2"/>',
  trophy:
    '<path d="M7 3h10v5c0 4-2 6-5 7-3-1-5-3-5-7zM7 5H3v2c0 3 2 5 5 5m9-7h4v2c0 3-2 5-5 5m-4 3v4m-4 2h8m-6-2h4"/>',
  sound:
    '<path d="m11 4-6 5H2v6h3l6 5zM15 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/>',
  mute: '<path d="m11 4-6 5H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  gamepad:
    '<path d="M7 7h10c3 0 4 3 5 9 .6 4-2.6 5-5 1l-1-1H8l-1 1c-2.4 4-5.6 3-5-1 1-6 2-9 5-9Z"/><path d="M7 10v4m-2-2h4m7-1h.1m2.4 2.3h.1"/>',
  helmet:
    '<path d="M4 15a8 8 0 0 1 15-6l2 4-8 1 1 5-7 1-3-3zm2-4c3-2 8-2 12-1m-9 4 2-2"/>',
  pin: '<path d="M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Z"/><circle cx="12" cy="9" r="2"/>',
  route:
    '<circle cx="5" cy="6" r="2"/><circle cx="19" cy="18" r="2"/><path d="M8 6h8a3 3 0 1 1 0 6H8a3 3 0 1 0 0 6h8"/>',
  drivers:
    '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-14a3 3 0 0 1 0 6m2 3c2 .5 3 2 3 5"/>',
  moon: '<path d="M20 14A8.5 8.5 0 0 1 10 3a9 9 0 1 0 10 11Z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  locate: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 16h8"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3"/>',
  pause:
    '<path d="M7 4h3v16H7zm7 0h3v16h-3z" fill="currentColor" stroke-width="1"/>',
  bolt: '<path d="m14 2-10 12h7l-1 8 10-13h-7z" fill="currentColor" stroke-width="1"/>',
  orbit:
    '<path d="M20 9c2 3-1 7-7 9S1 18 3 14m17-4 1-4m-1 4-4-1"/><path d="m8 8 4-2 4 2v5l-4 2-4-2z"/>',
  camera:
    '<path d="M3 7h4l1.5-2h7L17 7h4v12H3z"/><circle cx="12" cy="12.8" r="3.3"/>',
  wheel:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="m3.3 10 6.5 1.3m10.9-1.3-6.5 1.3M12 14.4v6.4"/>',
  timer:
    '<circle cx="12" cy="14" r="7"/><path d="M9 2h6m-3 0v4m5 2 2-2m-7 8 3-3"/>',
};
export function icons(root = document) {
  root.querySelectorAll('i[data-i]').forEach((el) => {
    el.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (glyphs[el.dataset.i] || '') +
      '</svg>';
    el.setAttribute('aria-hidden', 'true');
  });
}
export function fmt(t, compact = false) {
  const ms = Math.max(0, Math.round(t * 1000)),
    m = Math.floor(ms / 60000),
    s = Math.floor((ms % 60000) / 1000);
  return (
    String(m).padStart(2, '0') +
    ':' +
    String(s).padStart(2, '0') +
    '.' +
    String(ms % 1000)
      .padStart(3, '0')
      .slice(0, compact ? 2 : 3)
  );
}
export const read = (key, def) => {
  try {
    return JSON.parse(localStorage.getItem('sh-overdrive-v1-' + key)) ?? def;
  } catch {
    return def;
  }
};
export const save = (key, v) => {
  try {
    localStorage.setItem('sh-overdrive-v1-' + key, JSON.stringify(v));
  } catch {}
};
export const el = (id) => document.getElementById(id);
export const cardHTML = (car, selected) =>
  '<button class="car-card ' +
  (selected ? 'selected' : '') +
  '" data-car="' +
  car.id +
  '" aria-pressed="' +
  selected +
  '" aria-label="选择' +
  car.brand +
  ' ' +
  car.full +
  '"><span class="card-copy"><span class="card-make"><span style="background:' +
  car.color +
  '"></span>' +
  car.make +
  '</span><h3>' +
  car.title +
  '</h3></span><span class="card-engine"><span class="engine-wide">' +
  car.brand +
  ' · ' +
  car.engine +
  '</span><span class="engine-small">' +
  car.brand +
  ' · ' +
  car.engine.split(' ')[0] +
  '</span></span><img loading="lazy" decoding="async" src="' + vehicleAsset(car.id, 'card') +
  '" alt=""><span class="tick"><i data-i="check"></i></span></button>';
