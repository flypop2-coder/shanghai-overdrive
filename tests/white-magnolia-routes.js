// Physical checkpoints in Shanghai metres. Each route is traversed in both
// directions, using the previous step to resolve stacked walkable floors.
import {
  magnolia as c,
  stageLevel as roof,
  discLevel,
  lobbyLevel as low,
  blueAt,
  greenAt as g,
  blueFoot,
  blueHead,
  blueRun,
  polar,
  lookout,
  projection,
  liftHall as hall,
  mallLevel as lg,
  transferLevel as change,
} from '../src/magnolia-site.js';
import {mix, frame} from '../src/pujiang-detail.js';
import {stageLifts as links} from '../src/magnolia-lift.js';
import {
  stationPlan as plan,
  stationStairs as stairs,
  platformAxis as f,
  streetWell as streetShaft,
  hotelWell as hotelShaft,
  lowerWell as atriumShaft,
} from '../src/magnolia-station.js';
import {cruiseJunctions as J} from '../src/changzhi-junctions.js';
import {changzhiWay as axis, changzhiWalkWidth} from '../src/changzhi-road.js';
import {lion as at} from '../src/changzhi-site.js';
import {lester as les, gardenAt as arc, lesterStop as ls} from '../src/lester-site.js';
import {gardenTrails as trails} from '../src/lester-garden.js';
import {
  westStreet as st,
  plazaStairs as flights,
  courtWalk as cw,
  courtBridge as cb,
  lowerLevel as basement,
} from '../src/magnolia-court-site.js';
import {axis as place} from '../src/river-culture-sites.js';
import {eastDamingPoint as edm, eastDamingSection as side, northBundRoad as roadED} from '../src/north-bund-road.js';
import {
  play as roofAt,
  airDoor,
  indoor,
  outdoor,
  skyStand,
  sportGround,
  sportRoof,
  gardenLevel as deckY,
  airLevel as air,
  terraceStair as terraceSteps,
  loungeLevel as upperDeck,
  stairTread,
  playAisle,
  courtPath,
  loungePath,
} from '../src/playground-site.js';
import {eastern as mallFace} from '../src/magnolia-fronts.js';
import {southRow as sr} from '../src/magnolia-apron.js';
import {
  arcade as arcadeAt,
  arcadeEdge as facadeAt,
  arcadeLevels as floorHeights,
  arcadeStairs as stairsAtMall,
  stairWay as atFlight,
  streetBridges as bridges,
  arcadeStairPath as stairPath,
  arcadePath as alongArcade,
} from '../src/magnolia-arcade-site.js';
import {screenCenter, galleryLoop, hotelPath, ringPath, courtPath as atriumToCourt} from '../src/magnolia-atrium-site.js';
import {hotel as hotelAt, hotelRoute, plinth} from '../src/w-drive.js';

import arcadeSurvey from '../tools/surveys/magnolia-arcade.json' with {type: 'json'};

export function magnoliaRoutes() {
  const paths = [];
  const path = (name, points, start = 0.18, end = start) => paths.push({name, points, start, end});
  const street = (name, points, start = 0.15, end = start) => path(name, points, start, end);

  // Observation deck, blue and green stairs and transfer lifts
  const seq = (a, b, n, fn) => Array.from({length: n + 1}, (_, i) => fn(a + ((b - a) * i) / n));
  for (const d of [-0.6, 0, 0.6]) {
    path('blue' + d, [polar(blueFoot, 11), ...seq(0, blueRun, 36, (s) => blueAt(s, d)), polar(blueHead, 12)], low, roof);
    const a = 16.715 + d * 0.65,
      b = 18.5 + d * 0.65;
    path(
      'green' + d,
      [g(12, -3), g(a, -3), g(a, 3), g(b, 3), g(b, -3), g(a, -3), g(a, 3), g(b, 3), g(b, -3), g(12, -3)],
      low,
      roof,
    );
    path('photo' + d, [lookout(9, d * 3), lookout(projection + 1.95, d * 3)], discLevel, roof);
    path(
      'circle' + d,
      seq(0, 360, 70, (t) => polar(t, 13.38 + d)),
      roof,
      roof,
    );
  }
  for (let t = 0; t < 360; t += 7.5) path('radial' + t, [c, polar(t, 14)], discLevel, roof);
  path('elevator-entrance', [hall(-5.35, 11.95), links[0].approach], lg, lg);
  path('elevator-out', [hall(5.35, 11.95), links[3].approach], lg, lg);
  path('transfer-up', [links[0].approach, links[1].approach], change, change);
  path('transfer-down', [links[2].approach, links[3].approach], change, change);
  path('transfer-change', [hall(-5.35, 0.2), hall(5.35, 0.2)], change, change);
  path('sky-in', [links[1].approach, polar(blueFoot, 11)], low, low);
  path('sky-out', [g(12, -3), links[2].approach], low, low);
  path('sky-both', [links[1].approach, links[2].approach], low, low);

  // Four entrances to the concourse and routes to the tower
  for (const [i, e] of stairs.entries()) {
    for (let d of [0, -e.width + 0.73, e.width - 0.73]) {
      const a = e.at;
      path(
        'gate' + (i + 1) + '_' + d,
        [...e.approach.slice(0, -1), a(-1.41, 0), a(-1.32, d), a(e.run + 1.68, d), e.foot],
        i === 0 ? 0 : 0.18,
        lg,
      );
    }
    path('link' + (i + 1), plan.links[i], lg, lg);
  }
  path('arcade', [f(-147, -16.5), f(54, -16.5)], lg, lg);
  for (const [i, line] of plan.retail.entries()) path('mall' + (i + 1), line, lg, lg);
  path('to-red', [plan.retail[0].at(-1), hall(-5.35, 18), links[0].approach], lg, lg);
  path('to-white', [plan.retail[1].at(-1), hall(5.35, 21), links[3].approach], lg, lg);

  // East Changzhi and Lüshun crossings, platform, cycleway and pavements
  for (const [i, j] of J.entries())
    for (const [k, [a, b, width]] of j.crossings.entries()) {
      const f = frame(a, b);
      for (const d of [0, 1.5, -1.5]) street('j' + i + '-' + k + '-' + d, [f(-3.24, d), f(f.lengthM + 3.24, d)]);
    }
  const pavement = (way, s, d = 2.18) => {
    let a = axis(way),
      w = changzhiWalkWidth({axis: a, start: 0}, s, 1);
    return a.at(s, (a.section(s).cycle?.right ?? a.section(s).right) + (d === 2.18 && w ? Math.min(d, w / 2) : d));
  };
  const stroll = (way, start, end, d = 2.18) =>
    seq(start, end, Math.ceil(Math.abs(end - start) / 1.94), (s) => pavement(way, s, d));
  for (const [way, a, b] of [
    [1068447146, 23, 115],
    [35422924, 2, 49],
    [35422924, 103, 266],
    [53672154, 23, 194],
    [53672154, 247, 385],
    [71521593, 6, 148],
    [39688890, 40, 93],
    [145007013, 62, 138],
    [1533388567, 38, 106],
    [177714722, 211, 305],
  ])
    street('stroll' + way + '-' + a, stroll(way, a, b));
  const [e1, e2, e3, e4] = stairs;
  const [w, z] = J[1].crossings[0],
    [east, north] = J[2].crossings[0];
  street('south34', [
    e3.face(0, -2),
    e3.face(0, -7.2),
    pavement(35422924, 53.39),
    z,
    w,
    pavement(53672154, 238.73),
    pavement(53672154, 248.27, 5),
    at(0.25, 7.95),
    at(0.25, -7.6),
  ]);
  street('mall-cross', [
    e2.face(-1.32, 0.35),
    e2.face(-1.32, -3.64),
    ...stroll(35422924, 194, 278),
    north,
    east,
    ...stroll(53672154, 13.61, 91),
    e1.at(-8, 0),
    e1.at(-1, 0),
  ],e2.level,e1.level);
  // Exit 1 landing to Xinjian, Tangshan and Shangqiu, and back along
  // East Changzhi. Keep a path between the two rows of trees at the bend.
  street('block-67', e1.at.path([
    [-1,0],[-7.1,0],[-7.1,-11.33],[-15.3,-12.08],[-33,-12.1],[-65.8,-11.19],[-75,-8.44],
    [-77.81,-1],[-76.4,5],[-70.3,21],[-67.3,31],[-63.9,48.5],[-61.94,59.4],[-59.88,65.4],
    [-60.7,69.9],[-59.28,77.2],[-56.2,84.3],[-52.8,92.33],[-51,96.53],[-50.4,101.98],
    [-50.68,106.46],[-46.42,110.84],[-41.36,114.3],[-34.59,120.07],[-31.23,126.22],
    [-25.26,145.6],[-22.43,158.52],[-19.1,162.33],[47.8,155.42],[120.73,153.4],
    [137.17,153.76],[132.62,119.28],[128.229,87.01],[123.96,58],[120.63,37.98],
    [118.86,23],[114,.2],[109.73,-12],[108,-14.26],[96,-15.15],[86,-15.49],[61,-14.54],
    [48,-14.22],[28,-13.01],[12,-12.68],[-7,-12.17],[-7,0],[-1,0],
  ]), e1.level);
  street('twin-plaza', [at(0, 5), at(0.15, 8.34), at(-18.88, 8.34), at(-18.88, -5.77), at(-80, -5.77), at(-117, -6.1)]);

  const wb = axis(53672154);
  for (const s of [276.46, 288.87, 303.61, 328.42]) {
    for (const u of [-0.93, 0.88])
      street('board' + s + '_' + u, [
        wb.at(s + u, wb.section(s + u).cycle.right + 1.31),
        wb.at(s + u, wb.section(s + u).right + 0.42),
      ]);
  }
  street(
    'cycletrack',
    seq(255, 377, 95, (s) => wb.at(s, wb.section(s).cycle.offset)),
  );

  // Lester Institute arcades and garden
  for (const [i, p] of trails.entries()) street('garden' + i, p);
  for (let w of [0.63, 1.47, 2.109])
    street(
      'ellipse' + w,
      seq(0, Math.PI * 2, 120, (t) => arc(t, w)),
      0.181,
      0.181,
    );
  for (let i = -3; i <= 3; i++) {
    const x = (i * 27.44) / 7;
    for (const offset of [-0.695, 0, 0.695])
      street('via' + i + '-' + offset, [les(x + offset, 19.525), les(x + offset, 9.862)], 0.176, 0.301);
  }
  for (const v of [10.165, 11.434, 12.331]) street('porch' + v, [les(-14.566, v), les(14.566, v)], 0.181, 0.181);
  for (const t of [-1, 1]) {
    street(
      'mouth' + t,
      [ls.center, ...seq(Math.PI * 0.5, Math.PI * 0.5 + t * Math.PI, 90, (y) => arc(y, 1.43)), les(0, 9.63)],
      0.181,
      0.301,
    );
    street('lawn' + t, [les(t * 4.66, 50.73), les(t * 3.22, 22.19), les(0, 18.07)], 0.181, 0.181);
  }
  street(
    'driveway',
    les.path([
      [-38.82, 31.04],
      [-10.9, 17.84],
      [12.94, 16.32],
      [34.62, 27.99],
      [39.95, 30.86],
    ]),
  );
  street('south1', [e1.at(-3.6, 0), e1.at(-5.82, 0), ...stroll(53672154, 93, 196), les(5.71, 61.783), ls.center],
    e1.level,ls.level);

  // Steps, bridge and two walking levels in the sunken courtyard
  path('sunken', cw, 0.12, basement);
  path('bridge', cb, lg, lg);
  path('fromS', [[...cw[0]], ...cb], 0.12, lg);
  for (let [i, e] of flights.entries())
    for (let d of [-e.half + 0.52, -2, 0, 2, e.half - 0.51]) {
      path('swa' + i + '-' + d, [e.at(-1.02, d), e.at(e.length + 0.97, d)], i === 0 ? 0.129 : lg, i === 0 ? lg : basement);
    }
  path(
    'sub2',
    st.path([
      [2.17, -15.59],
      [5.36, -21.49],
      [3.99, -26.93],
      [-6.37, -26.452],
      [-9.17, -21.94],
      [-8.52, -11.04],
      [-4.77, -4.41],
      [-1.113, 3.473],
      [6.71, 9.56],
      [10.26, 3.22],
      [9.13, -8.17],
      [4.685, -15.65],
      [2.17, -15.59],
    ]),
    basement,
    basement,
  );
  path(
    'sub1',
    st.path([
      [13.02, 5.197],
      [6.346, 6.881],
      [-2.212, 6.863],
      [-5.37, 1.41],
      [-8.36, -5.219],
      [-11.25, -14.52],
      [-10.794, -23.19],
      [-7.42, -29.852],
      [1.094, -30.21],
      [6.35, -28.644],
      [7.76, -22.237],
    ]),
    lg,
    lg,
  );

  // Office forecourt and East Daming Road
  const front = place(-236.325, -2776.225, 46.57, 13.71);
  const fore = st(7.82, 16.52),
    via = [[...fore], [-254.12, -2726.076], [-246.79, -2729.649], [-239.08, -2733.38], cw[0]];
  street('toCourt', via);
  street('goBelow', [...via, ...cw.slice(1)], 0.15, basement);
  street('toMall', [...via, ...cb], 0.15, lg);
  const midFront = [
    [-239.86, -2743.5],
    [-245.376, -2743.47],
    [-254.45, -2745.786],
    [-258.017, -2751.162],
    [-258.109, -2762.796],
    [-253.73, -2769.64],
    front(-12.33, 5.19),
    front(5.71, 3.96),
  ];
  street('toOffice', [cw[0], [-239.74, -2741.515], ...midFront]);
  street('toFace', [st(27.52, -16.64), [-257.861, -2763.23], ...midFront.slice(5)]);
  street('toDrive', [front(-10, 4.15), front(9.52, 4.25), front(11.62, 9.653)]);
  street('doorway', [front(-16, 3.09), front(16.24, 3.09)]);
  const edmAt = (s, x = 0) => {
    const {x: a, z: b} = edm(s, side(s).left + x);
    return [a, b];
  };
  const apron = [
    cw[0],
    [-236.88, -2735.11],
    [-232.04, -2735.684],
    [-220.161, -2735.62],
    [-216.683, -2727.419],
    [-213.39, -2718.527],
    edmAt(171.4, -4.1),
    edmAt(171.4),
    ...seq(0, 16, 6, (v) => edmAt(171.4 - v * 0.08, v)),
  ];
  street('edm-cross', apron);
  street('edm-west', [
    fore,
    [-254.31, -2726.98],
    [-257.098, -2716.11],
    [-244.44, -2710.994],
    [-224.72, -2719.692],
    [-208.158, -2717.302],
    edmAt(173.7, -6.11),
  ]);
  street('north-office', [
    ...midFront.slice(1),
    front(21.43, 3.14),
    [-205.874, -2768.228],
    [-198.79, -2762.411],
    [-190.582, -2757.111],
  ]);
  for (let [s, w, skew, i] of roadED.crossings) {
    const {left: l, right: r} = side(s);
    for (const d of [-1.62, 0, 1.62]) {
      const start = l - 4.47,
        end = r + 4.47;
      const pts = seq(start, end, 18, (u) => {
        const q = edm(s + d + skew * Math.min(r, Math.max(l, u)), u);
        return [q.x, q.z];
      });
      street('edm-' + s + '-' + d, pts, 0.154, 0.154);
    }
  }

  // Roof lift, both basketball courts and the club terrace
  const ai = outdoor.f,
    bi = indoor.f,
    terrace = [[...sportRoof], roofAt(7, 41.272), roofAt(-4.489, 41.733), roofAt(-10.382, 46.263), skyStand],
    lane = [
      [...skyStand],
      roofAt(-10.06, 68.432),
      roofAt(-8.29, 77.649),
      bi(-2.817, -19.426),
      bi(-2.817, -11.42),
      bi(0, -6.118),
    ];
  path('playFromLift', terrace, deckY, deckY);
  path('playHall', lane, deckY, deckY);
  for (let t of [-1.31, 0, 1.31]) {
    path(
      'playAir' + t,
      [airDoor(-6.024, t * 1.225), airDoor(0.553, t * 1.225), ai(-2.76, -15.451), ai(-2.524, 4.91)],
      deckY,
      air,
    );
    for (let s of [-1, 1]) {
      let u = s * (2.817 + t * 0.695);
      path('playHallIn' + s + '-' + t, [bi(u, -18.579), bi(u, 10.11)], deckY, deckY);
    }
  }
  for (let [q, top, name] of [
    [ai, air, 'sky'],
    [bi, deckY, 'hall'],
  ]) {
    for (let t of [-7.42, -5.55, -2.41, 2.41, 5.55, 7.42]) path(name + 'Touchline' + t, [q(t, -14), q(t, 14)], top, top);
    for (let t of [-13.6, -10.88, -7.667, -1.984, 3.616, 7, 11, 14.04])
      path(name + 'Baseline' + t, [q(-7.71, t), q(7.71, t)], top, top);
  }
  path(
    'playSide',
    [
      sportGround,
      roofAt(20.46, 42.09),
      roofAt(20.142, 16.995),
      roofAt(14.213, 9.01),
      roofAt(8.517, 1.09),
      roofAt(4.464, -2.498),
      e2.face(-1.43, -2.619),
    ],
    0.15,
    0.15,
  );

  path(
    'airConnect',
    [roofAt(11.27, 40.32), roofAt(-4.217, 40.62), airDoor(-6.356, 0), airDoor(0.419, 0), ai(-2.56, -16.22), ai(-2.76, 8.92)],
    deckY,
    air,
  );
  path('playBetween', [roofAt(-8.57, 82.722), roofAt(13.553, 82.722)], deckY, deckY);
  const meal = (terraceSteps.left + terraceSteps.right) / 2;
  for (let u of [-0.951, 0, 0.951])
    path(
      'clubUp' + u,
      [roofAt(meal + u, stairTread(0) - 0.881), roofAt(meal + u, terraceSteps.head + 1.016)],
      deckY,
      upperDeck,
    );
  const clubRoute = roofAt.path([
    [-14.793, 60.772],
    [-14.814, 68.702],
    [-15.9, 73.777],
    [-16.617, 76.512],
    [-16.895, 78.236],
    [-19.22, 80.544],
    [-21.116, 82.836],
    [-23.49, 83.673],
  ]);
  path('clubToSlide', clubRoute, upperDeck, upperDeck);
  path(
    'clubCoffee',
    roofAt.path([
      [-14.813, 61.15],
      [-18.24, 61.12],
      [-22.87, 61.197],
      [-25.432, 61.53],
      [-26.311, 63.603],
      [-26.721, 67.952],
      [-26.113, 70.397],
      [-22.051, 70.616],
      [-21.26, 72.771],
      [-22.45, 75.358],
    ]),
    upperDeck,
    upperDeck,
  );
  path(
    'clubGarden',
    roofAt.path([
      [-10.86, 60.048],
      [-11.094, 55.944],
      [-12.004, 52.862],
      [-12.312, 49.11],
      [-15.968, 48.002],
      [-18.67, 52.42],
      [-19.472, 58.651],
      [-22.86, 65.21],
      [-22.095, 68.501],
    ]),
    deckY,
    deckY,
  );
  path(
    'clubUnder',
    roofAt.path([
      [-14.481, 68.811],
      [-14.646, 63.519],
      [-14.818, 60.087],
    ]),
    deckY,
    deckY,
  );
  path(
    'clubToRiver',
    roofAt.path([
      [-10.154, 63.157],
      [-10.298, 76.334],
      [-12.423, 81.773],
      [-15.935, 82.341],
      [-19.286, 83.046],
      [-21.775, 83.83],
      [-26.533, 85.374],
      [-26.688, 91.658],
      [-26.462, 95.641],
      [-25.11, 102.453],
      [-23.993, 106.939],
      [-22.344, 110.637],
      [-21.977, 114.847],
    ]),
    deckY,
    deckY,
  );
  path(
    'underTube',
    roofAt.path([
      [-25.787, 100.038],
      [-22.65, 100.882],
      [-17.476, 100.555],
      [-16.821, 94.536],
      [-17.006, 86.633],
      [-15.814, 82.438],
      [-12.432, 82.49],
    ]),
    deckY,
    deckY,
  );
  path(
    'playInterior',
    roofAt.path([
      [-10.16, 68.219],
      [-11.21, 73.955],
      [-13.473, 75.119],
      [-16.981, 75.179],
      [-18.404, 76.17],
      [-25.241, 76.113],
      [-25.201, 79.433],
      [-25.248, 82.221],
      [-26.533, 85.374],
    ]),
    deckY,
    deckY,
  );
  path(
    'clubBar',
    roofAt.path([
      [-13.193, 75.113],
      [-17.364, 75.147],
      [-18.241, 73.893],
      [-18.49, 71.773],
      [-25.811, 71.664],
      [-26.267, 74.163],
      [-26.173, 76.773],
      [-21.049, 76.212],
      [-17.877, 75.814],
    ]),
    deckY,
    deckY,
  );
  path('mapCourt', courtPath, deckY, air);
  path('mapLounge', loungePath, deckY, upperDeck);
  path('mapAisle', playAisle, deckY, deckY);
  path(
    'sportMain',
    [
      roofAt(-10.808, 62.225),
      roofAt(-10.212, 77.893),
      roofAt(-7.61, 82.506),
      roofAt(9.744, 82.814),
      roofAt(9.722, 112.657),
      roofAt(7.396, 115.434),
    ],
    deckY,
    deckY,
  );
  path(
    'sportGarden',
    roofAt.path([
      [-10.078, 45.748],
      [-14.196, 44.078],
      [-19.773, 44.423],
      [-19.974, 39.496],
      [-23.989, 38.642],
      [-24.719, 45.902],
      [-25.063, 48.716],
      [-29.452, 48.371],
      [-29.498, 41.836],
      [-29.721, 35.987],
    ]),
    deckY,
    deckY,
  );

  // Main entrances on the east and south
  for (let d of [1.827, 2.339, 3.531]) {
    path(
      'southShops' + d,
      seq(7.439, 139.478, 140, (s) => mallFace(s, d)),
      0.16,
      0.16,
    );
    path('eastRetail' + d, [...seq(139.478, 217.251, 82, (s) => mallFace(s, d)), sportGround], 0.16, 0.16);
  }
  path(
    'eastSide',
    [
      sportGround,
      ...seq(224.46, 251, 31, (s) => mallFace(s, 3.751)),
      roofAt(13.261, 6.872),
      roofAt(10.08, 4.673),
      roofAt(7.101, -1.673),
      e2.face(-1.43, -2.619),
    ],
    0.16,
    0.16,
  );
  path(
    'apronWalk',
    sr.path([
      [-11.616, 6.81],
      [1.662, 6.06],
      [61.481, 6.614],
      [74.103, 3.979],
      [78.234, 3.339],
    ]),
    0.16,
    0.16,
  );
  path(
    'northToSouth',
    [
      sportGround,
      roofAt(20.221, 86.793),
      roofAt(19.53, 119.641),
      sr(79.069, 5.055),
      sr(61.38, 11.871),
      sr(28.185, 11.931),
      sr(12.371, 11.203),
      sr(-4.242, 6.566),
      sr(-6.422, 4.977),
      mallFace(54.417, 2.411),
      mallFace(49.826, 2.436),
      mallFace(44.37, 2.559),
      mallFace(33.771, 5.104),
      mallFace(17.3, 5.179),
    ],
    0.16,
    0.16,
  );

  // Three levels of the shopping street, footbridges and stair flights
  for (let d of [-1.38, 0, 1.38]) {
    const line = arcadeSurvey.rows.filter(([s]) => s <= 131.946).map(([s, p, l, r, w]) => mix(l, r, 0.5 + d / w));
    path('arc' + d, line, 0.15, 0.15);
  }
  for (const t of [1, 2]) {
    for (const side of [-1, 1])
      for (const u of [0.94, 1.987, 2.963])
        path(
          'deck' + t + '_' + side + '_' + u,
          alongArcade(22.891, 115.889, (x) => facadeAt(side)(x, u), 0.613),
          floorHeights[t],
          floorHeights[t],
        );
    for (const [a, b] of bridges) {
      for (const off of [0.682, 1.39, (b - a) / 2, b - a - 0.683]) {
        const v = a + off;
        path(
          'footbridge' + t + '_' + a + '_' + off,
          [facadeAt(-1)(v, 1.092), facadeAt(1)(v, 1.092)],
          floorHeights[t],
          floorHeights[t],
        );
      }
    }
  }
  const climbsD = [3.822, 4.264, 5.118, 5.563];
  const pairM = (u, v, w = 0) => [
    ...stairPath(0, u),
    atFlight(stairsAtMall[0].end + 1.205, 2.524),
    atFlight(stairsAtMall[1].start - 1.195, 2.524),
    ...stairPath(1, v),
    atFlight(stairsAtMall[1].end + 1.208, 2.225),
    atFlight(52.24, 1.186),
  ];
  for (let u of climbsD) for (let v of climbsD) path('join' + u + '-' + v, pairM(u, v), floorHeights[0], floorHeights[2]);
  for (let t of [0, 1]) for (let u of climbsD) path('fly' + t + '_' + u, stairPath(t, u), floorHeights[t], floorHeights[t + 1]);
  const tourM = [
    arcadeAt(-1),
    arcadeAt(11),
    arcadeAt(21.037, -1.587),
    ...pairM(4.042, 5.313),
    ...alongArcade(53.031, 58.195, (x) => atFlight(x, 2.14)),
    facadeAt(1)(58.195, 1.989),
    ...alongArcade(60.01, 93.138, (x) => facadeAt(1)(x, 1.967)),
    facadeAt(-1)(93.138, 1.974),
    ...alongArcade(95.443, 114.012, (x) => atFlight(x, 2.71)),
  ];
  path('tourM', tourM, 0.153, floorHeights[2]);

  // Through passage to the metro
  for (let d of [-1.103, 1.103]) {
    path(
      'skySub' + d,
      [streetShaft.at(-1.176, d), streetShaft.at(streetShaft.run + 3.143, d), streetShaft.foot, streetShaft.link[2]],
      streetShaft.level,
      lg,
    );
  }
  const innerSouth = [...streetShaft.link, st(-0.445, -31.277), st(-8.289, -28.811), st(-11.116, -13.84)];
  path('skySubBoth', innerSouth, lg, lg);
  path(
    'gateArcade',
    [...e3.approach.slice(0, -1), e3.at(-1.045, -1.497), e3.at(e3.run + 2.681, -1.497), e3.foot, ...innerSouth],
    0.198,
    lg,
  );
  for (let m of [-0.497, 0.227, 0.834]) {
    path(
      'eastNorth' + m,
      [
        e3.face(-2, -2),
        e3.face(5, -2.587),
        roofAt(-119.13, -2.537),
        roofAt(-108.3, -1.35),
        roofAt(-101.283, 0.813),
        roofAt(-90.181, 1.821),
        roofAt(-74.15, 4.13 + m),
        roofAt(-48.337, 4.31 + m),
        roofAt(-35.944, 0.816),
        roofAt(-35.793, -2.478),
        e2.face(-29.56, -2.124),
        e2.face(-18.236, -2.351),
        e2.face(-1.32, -2.55),
      ],
      0.151,
      0.151,
    );
    path(
      'plazaNorth' + m,
      [
        e3.face(-1.32, -2.415),
        e3.face(16.12, -2.413),
        e3.face(22.118, -1.647),
        roofAt(-113.38, 6.488 + m),
        roofAt(-88.06, 7.648 + m),
        roofAt(-69.896, 9.687 + m),
        roofAt(-53.714, 14.771 + m),
        roofAt(-57.144, 26.997 + m),
        roofAt(-70.328, 24.449 + m),
        roofAt(-80.665, 18.963 + m),
        arcadeAt(-1.301),
      ],
      0.15,
      0.15,
    );
  }
  path(
    'gate3towalk',
    [
      e3.face(-1.32, -2.5),
      e3.face(6.617, -2.598),
      roofAt(-112.321, -1.461),
      roofAt(-91.174, 5.443),
      arcadeAt(7.52, -1.124),
      ...tourM.slice(1),
    ],
    0.15,
    floorHeights[2],
  );

  // Hotel atrium, ring screen and basements
  for (let d of [-1.061, 0, 1.061]) {
    const team = (e, a) => [e.at(a, d), e.at(e.run + 2.831, d), e.foot];
    path('wDown' + d, team(hotelShaft, -5.826), 0.152, lg);
    path('ringDown' + d, team(atriumShaft, -1.243), lg, basement);
  }
  for (let scale of [1.066, 1.127, 1.413, 1.506]) {
    let arr = galleryLoop(scale);
    for (let y of [lg, basement]) path('rim' + scale + '_' + y, [...arr, arr[0]], y, y);
  }
  path('wBelow', hotelPath, lg, lg);
  path('ringToEast', [streetShaft.link[5], ...ringPath], lg, lg);
  path('ringToSouth', [...atriumToCourt, st(-4.241, -22.916), st(-3.441, -14.88)], basement, basement);
  for (let j = 0; j < 28; j++)
    path('ray' + j, [screenCenter, galleryLoop(1.107)[Math.floor((j * 76) / 28)]], basement, basement);

  // W hotel drop-off, stair bays and covered passage
  for (const d of [-0.305, 0, 0.305]) {
    const approach = hotelAt.path([
      [35.898 + d, 78.126],
      [36.135 + d, 73.191],
      [36.418 + d, 69.394],
      [38.016 + d, 64.829],
      [40.663 + d, 59.197],
      [43.843 + d, 55.912],
      [45.324 + d, 52.919],
      [45.331 + d, 50.141],
      [44.223 + d, 47.956],
      [42.892 + d, 45.884],
      [40.715 + d, 44.187],
      [38.282 + d, 42.87],
      [35.341 + d, 41.215],
      [32.175 + d, 39.997],
      [29.214 + d, 38.41],
      [27.91 + d, 38.286],
      [23.312 + d, 36.874],
      [21.45 + d, 39.662],
      [15.383 + d, 41.21],
      [10.51 + d, 40.239],
      [10.51 + d, -5.3],
    ]);
    const northeast = hotelAt.path([
      [12.42, -11.332 + d],
      [24.819, -14.743 + d],
      [42.823, -14.426 + d],
      [69, -14.581 + d],
      [87.038, -13.894 + d],
      [91.712, -13.444 + d],
    ]);
    const tour = hotelAt.path([
      [92 + d, -2],
      [91.317 + d, 4.467],
      [90.04 + d, 12.95],
      [87.836 + d, 22.48],
      [87.16 + d, 31.116],
    ]);
    const station = hotelAt.path([
      [125.576, -12.646 + d],
      [153.141, -11.751 + d],
      [168.19, -10.128 + d],
      [173.52, -9.214 + d],
    ]);
    path(
      'fromW' + d,
      [
        ...approach,
        ...northeast,
        ...tour,
        hotelShaft.at(-5.826, d * 3.48),
        hotelShaft.at(0, d * 3.48),
        hotelShaft.at(hotelShaft.run + 2.831, d * 3.48),
        hotelShaft.foot,
        ...hotelPath.slice(1),
      ],
      0.152,
      lg,
    );
    path('hotelStation' + d, [...approach, ...northeast, ...station, e3.face(0, -4.75)], 0.152, 0.152);
    path(
      'hotelSouth' + d,
      [
        ...hotelAt.path([
          [35.898 + d, 78.126],
          [34.769 + d, 88.252],
          [33.346 + d, 101.3],
          [32.914 + d, 109.126],
          [32.207 + d, 114.872],
          [31.481 + d, 117.68],
          [28.201 + d, 119.327],
          [19.13 + d, 119.517],
          [10.551 + d, 121.493],
          [10.951 + d, 136.512],
          [11.323 + d, 149.441],
        ]),
      ],
      0.152,
      0.152,
    );
  }
  path('plinth', [...plinth(1.354), plinth(1.354)[0]], 0.088, 0.088);
  path('service', hotelRoute, 0.08, 0.08);
  for (const v of [-3, -2, -1, 0, 1, 2, 3]) {
    const line = hotelAt.path([
      [92.42, 25.278],
      [98.368, 32.665],
      [103.529, 36.312],
      [109.04, 40.115],
      [110.97 + v, 45.646],
      [111.949 + v, 49.126],
      [113.58 + v, 53.197],
      [117.76 + v * 0.814, 58.141 - v * 0.53],
      [121.568 + v * 0.68, 62.482 - v * 0.79],
      [125.796 + v * 0.48, 65.642 - v * 0.886],
    ]);
    path('through' + v, [...line, arcadeAt(115.76 - v)], 0.15, 0.15);
  }
  for (const d of [-3.83, -3.571, -3.323, -3.141, 3.042, 3.284, 3.54, 3.776]) {
    const begin = hotelAt.path([
      [91.4, 12.25],
      [87.074, 22.624],
      [86.648, 30.654],
    ]);
    const end = hotelAt.path([
      [110.336, 45.791],
      [112.58, 52.021],
      [116.585, 58.986],
      [123.998, 64.392],
    ]);
    path(
      'wHall' + d,
      [...begin, hotelShaft.at(-6.811, d), hotelShaft.at(14.986, d), ...end, arcadeAt(114), arcadeAt(122), arcadeAt(130)],
      0.151,
      0.151,
    );
  }
  return paths;
}
