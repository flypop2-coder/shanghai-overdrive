import { soundSpeed } from './sound-propagation.js';

const armorTopKmh = Math.round(2*soundSpeed*3.6);

// Speeds and gearing are used by the arcade simulation. The concept and the
// two commuters use separate electric drive profiles with no gear changes.
function combustion(cylinders, idle, redline, gearSpeeds, turboCount, electric, shiftTime) {
  return { cylinders, idle, redline, gearSpeeds, turboCount, electric, shiftTime };
}
function electric(top, redline) {
  return { directDrive: true, cylinders: 0, idle: 0, redline, gearSpeeds: [top],
    turboCount: 0, electric: 1, shiftTime: 0 };
}

// Rotor indices follow the model pivots: FL, FR, RL, RR, upper then lower.
export const x2SpinDirections = [1, -1, -1, 1, -1, 1, 1, -1];
export const revisedCars = ['812', 'zx820rr', 'su7', 'visiongt', 'senna', 'zonda', 'chiron', 'gt3', 'iron-man'];
const revisions = typeof __VEHICLE_REVISIONS__ === 'undefined' ? {} : __VEHICLE_REVISIONS__;

export function vehicleAsset(id, kind) {
  const path = kind === 'card' ? 'assets/' + id + '-card.webp' : 'assets/models/' + id + '.' + kind;
  if (revisions[id]) return path + '?v=' + revisions[id];
  if (id === 'xpeng-x2' || id === 'xpeng-x2-occupants') return path + '?v=x2-cabin-2';
  if (['jesko', 'revuelto', 'f488'].includes(id) && kind !== 'card') return path + '?v=driver-seat-1';
  return path;
}

export const additions = [
  {
    id: 'yadea', make: 'YADEA', brand: '雅迪', title: 'G5', full: 'G5',
    engine: '轮毂电机', twoWheeler: true, color: '#e3ded4',
    length: 1.81, width: 0.7, top: 45, accelTo: 25, accel: 3.7, grip: 77,
    powertrain: electric(45, 515),
  },
  {
    id: 'ninebot', make: 'SEGWAY-NINEBOT', brand: '九号', title: 'C80', full: 'eMoped C80',
    engine: '轮毂电机', twoWheeler: true, color: '#edcb3e',
    length: 1.589, width: 0.72, top: 32, accelTo: 25, accel: 5.1, grip: 76,
    powertrain: electric(32, 450),
  },
  {
    id: 'zx820rr', make: 'ZXMOTO', brand: '张雪机车', title: '820RR', full: '820RR',
    engine: '直列三缸', twoWheeler: true, color: '#bf252a',
    length: 2.05, width: 0.745, top: 280, accel: 3.0, grip: 90,
    powertrain: combustion(3, 1500, 14000, [108, 148, 189, 226, 261, 295], 0, 0, 0.066),
  },
  {
    id: 'su7', make: 'XIAOMI', brand: '小米', title: 'SU7 MAX', full: 'SU7 Max',
    engine: '双电机四驱', color: '#37b9c7', length: 4.997, width: 1.963,
    top: 265, accel: 2.8, grip: 89, powertrain: electric(265, 21000),
  },
  {
    id: 'visiongt', make: 'XIAOMI', brand: '小米', title: 'VISION GT', full: 'Vision Gran Turismo',
    engine: '纯电概念跑车', color: '#beced0', length: 5.444, width: 2.654,
    top: 380, accel: 2.1, grip: 96, powertrain: electric(380, 27200),
  },
  {
    id: 'f488', make: 'FERRARI', brand: '法拉利', title: '488 GTB', full: '488 GTB',
    engine: 'V8 双涡轮增压', color: '#dc3930', length: 4.568, width: 1.952,
    top: 330, accel: 3.0, grip: 91,
    powertrain: combustion(8, 950, 8000, [79, 114, 149, 191, 238, 294, 342], 2, 0, 0.095),
  },
  {
    id: 'laferrari', make: 'FERRARI', brand: '法拉利', alias: '拉法', title: 'LAFERRARI', full: 'LaFerrari',
    engine: '自然吸气 V12 混合动力', color: '#d9252c', length: 4.702, width: 1.992,
    top: 350, accel: 2.9, grip: 94,
    powertrain: combustion(12, 720, 9250, [88, 130, 174, 222, 269, 315, 366], 0, 0.43, 0.088),
  },
  {
    id: 'senna', make: 'McLAREN', brand: '迈凯伦', alias: '塞纳', title: 'SENNA', full: 'Senna',
    engine: 'V8 双涡轮增压', color: '#ed781c', length: 4.744, width: 2.006,
    top: 335, accel: 2.8, grip: 97,
    powertrain: combustion(8, 1020, 8415, [85, 125, 167, 208, 258, 305, 352], 2, 0, 0.091),
  },
  {
    id: 'p918', make: 'PORSCHE', brand: '保时捷', title: '918 SPYDER', full: '918 Spyder',
    engine: '自然吸气 V8 插电混动', color: '#aab5b9', length: 4.644, width: 1.94,
    top: 345, accel: 2.6, grip: 95,
    exhaustOutlet: {rear:.8, height:.94}, // Approximate centre of the 918's top pipes.
    powertrain: combustion(8, 950, 9150, [85, 127, 166, 209, 257, 306, 365], 0, 0.82, 0.102),
  },
  {
    id: 'p1', make: 'McLAREN', brand: '迈凯伦', title: 'P1', full: 'P1',
    engine: 'V8 双涡轮混动', color: '#f69725', length: 4.588, width: 1.946,
    top: 350, accel: 2.8, grip: 94,
    powertrain: combustion(8, 960, 8500, [82, 121, 163, 211, 262, 312, 367], 2, 0.52, 0.118),
  },
  {
    id: 'veyron', make: 'BUGATTI', brand: '布加迪', alias: '威龙', title: 'VEYRON', full: 'Veyron Grand Sport Vitesse',
    engine: 'W16 四涡轮增压', color: '#3566a9', length: 4.464, width: 1.998,
    top: 410, accel: 2.6, grip: 88,
    powertrain: combustion(16, 840, 6600, [90, 151, 200, 256, 309, 370, 431], 4, 0, 0.145),
  },
  {
    id: 'chiron', make: 'BUGATTI', brand: '布加迪', title: 'CHIRON', full: 'Chiron',
    engine: '8.0 L W16 分段四涡轮增压', color: '#207cd3', length: 4.544, width: 2.038,
    top: 420, accel: 2.4, grip: 93,
    // Net acceleration (m/s²) by road speed (km/h), fitted to Bugatti's
    // published 0–100/200/300/400 times. The final 20 km/h is a game estimate.
    accelerationCurve: [[0, 12.4], [100, 10.778], [200, 4.959], [300, 3.118], [400, .496], [420, .36]],
    powertrain: combustion(16, 850, 6800, [91, 145, 194, 254, 307, 372, 444], 4, 0, .105),
  },
  {
    id: 'zonda', make: 'PAGANI', brand: '帕加尼', alias: '风之子', title: 'ZONDA REVOLUCIÓN', full: 'Zonda Revolución',
    engine: 'AMG 6.0 L 自然吸气 V12', color: '#454b52', length: 4.886, width: 2.014,
    top: 355, accel: 2.6, grip: 97,
    powertrain: combustion(12, 1100, 8200, [100, 144, 189, 242, 295, 363], 0, 0, 0.020),
  },
  {
    id: 'gt3', make: 'PORSCHE', brand: '保时捷', title: '911 GT3 RS', full: '911 GT3 RS (992)',
    engine: '4.0 L 自然吸气水平对置六缸', color: '#c5c6c9', length: 4.572, width: 1.900,
    top: 296, accel: 3.2, grip: 97,
    // At 9,000 rpm, using the factory PDK ratios, 4.27 final drive and 335/30 ZR21 rear tyres.
    powertrain: combustion(6, 800, 9000, [78, 123, 170, 218, 263, 304, 347], 0, 0, .085),
  },
  {
    id: 'xpeng-x2', make: 'XPENG AEROHT', brand: '小鹏汇天', title: '旅航者 X2', full: '旅航者 X2',
    engine: '双座电动垂直起降 · 四轴八桨', aircraft: true, color: '#e8e9e6',
    // The racing tune exceeds XPeng's published X2 limit (xiaopeng.com/news/company_news/4043.html).
    length: 5.172, width: 5.124, height: 1.362, publishedTop: 130, top: 150, accel: 5.5, grip: 85,
    powertrain: { ...electric(150, 2050), rotorcraft: true },
  },
  {
    id: 'iron-man', make: 'STARK INDUSTRIES', brand: '斯塔克工业', title: '钢铁侠', full: '钢铁侠 · IRON MAN',
    engine: '动力装甲 · 掌心与战靴推进器', aircraft: true, armor: true, color: '#ac2633',
    // Camouflaj's director described 250 mph flight in Iron Man VR. The
    // separate sprint limit is an arcade tune for crossing the Shanghai map.
    length: .4779, width: .814, height: 1.9001, cruise: 400, sprint: 1260, top: armorTopKmh, accel: 1.2, grip: 99,
    exhaustOutlet: {height:.67},
    powertrain: { ...electric(armorTopKmh, 1000), armoredFlight: true },
  },
];
