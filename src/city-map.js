import {riverStop} from './pujiang-sites.js';
import {apronStop} from './airliner-stops.js';
import { campusMapView, drawCampusMap, labelCampus } from './fengxian-map.js';
import { icons } from './ui.js';
import { html } from './stage-select.js';
import { cityJSON } from './city-network.js';

export const km = (m) =>
  m < 1000 ? Math.round(m) + ' 米' : (m / 1000).toFixed(1) + ' 公里';
let imagePromise;
function overview() {
  if (!imagePromise)
    imagePromise = cityJSON('ground.json')
      .then(
        (data) =>
          new Promise((resolve, reject) => {
            const image = new Image();
            image.onload = () => resolve({ image, extent: data.extent });
            image.onerror = reject;
            image.src = 'assets/city-world/' + data.image;
          }),
      )
      .catch((e) => {
        imagePromise = null;
        throw e;
      });
  return imagePromise;
}
function line(c, points, transform) {
  for (let i = 0; i < points.length; i++) {
    const p = transform(points[i]);
    i ? c.lineTo(...p) : c.moveTo(...p);
  }
}
const wrapAngle = (r) => Math.atan2(Math.sin(r), Math.cos(r));
export function cityGuidance(course, player, nav, streetName) {
  if (nav.reachable === false) return '当前道路暂无通往' + nav.place.name + '的路线';
  if (nav.gap) return '距导航道路' + km(nav.gap);
  if (nav.rejoining && nav.left < 16) return '在路口驶回比赛路线';
  if (nav.arrived) return '已到达' + nav.place.name;
  const { first } = nav;
  if (!first) return nav.place.name;
  const road = course.network.road(first.road),
    sign = Math.sign(first.to - first.from);
  let distance = Math.abs(
    first.to - (first.road === course.active.id ? player.d : first.from),
  );
  const heading = road.at(first.road === course.active.id ? player.d : first.from).heading + (sign < 0 ? Math.PI : 0);
  if (Math.abs(wrapAngle(heading - player.heading)) > 2.25) return '前方调头';
  const legs=course.plan?.legs ?? [first,nav.next];
  let previous=first,approach=road,dir=sign;
  for(let i=1;i<legs.length;i++){
    const next=legs[i];
    if(!next)break;
    const exit=course.network.road(next.road),nextDir=Math.sign(next.to-next.from);
    const a=approach.at(previous.to-dir*5).heading+(dir<0?Math.PI:0);
    const b=exit.at(next.from+nextDir*5).heading+(nextDir<0?Math.PI:0);
    const delta=wrapAngle(b-a);
    const before=streetName?.(previous.road,previous.to-dir*3)||approach.name(previous.to);
    const after=streetName?.(next.road,next.from+nextDir*3)||exit.name(next.from);
    // The graph splits the same street at gates and minor branches. Report
    // the next real manoeuvre, rather than every straight-through graph edge.
    if(Math.abs(delta)<.34&&before&&before===after){
      distance+=Math.abs(next.to-next.from);
      previous=next;approach=exit;dir=nextDir;
      continue;
    }
    const verb=Math.abs(delta)<.34?'直行进入':Math.abs(delta)>2.6?'调头进入':delta>0?'右转进入':'左转进入';
    return km(distance)+'后'+verb+(after||course.network.names.get(next.road)||nav.place.name);
  }
  return '沿路前往'+nav.place.name;
}

export function cityPlanner(root, network, source, target, onDrive, editing = !!source?.inCity) {
  const fixed = !!source?.live;
  let from =
    source ?? network.places.find((p) => p.id === 'bund-lujiazui/start');
  let to = target ?? network.places.find((p) => p.id === 'north-suzhou/start');
  if (!target && from.road === to.road && Math.abs(from.s - to.s) < 20)
    to = network.places.find((p) => p.road !== from.road);
  let path,
    routeLines,
    photo,
    closed = false;
  const places=target?.id && !network.places.some(p=>p.id===target.id)
    ? [...network.places,target] : network.places;
  const districts = [...new Set(places.map(p => p.district).filter(Boolean))];
  const options = [...districts.map(name => ({id:name, name})), ...network.catalog]
    .map(
      (info) =>
        '<optgroup label="' +
        html(info.name) +
        '">' +
        places
          .filter((p) => (p.district ?? p.road) === info.id)
          .map(
            (p) => '<option value="' + p.id + '">' + html(p.name) + '</option>',
          )
          .join('') +
        '</optgroup>',
    )
    .join('');
  root.innerHTML =
    '<div class="city-layout"><div class="city-plate"><canvas class="city-atlas" aria-label="可拖动和缩放的上海公路地图"></canvas>' +
    '<div class="city-map-tools"><button data-city-fit="all">全市</button><button data-city-fit="trip">行程</button>' +
    '<button data-city-zoom="1" aria-label="放大地图">＋</button><button data-city-zoom="-1" aria-label="缩小地图">−</button></div>' +
    '<div class="city-key"><span>赛道</span><span>连接道路</span><span>导航</span></div><span class="city-north">▲ N</span><span class="city-scale"></span><div class="city-credits"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a> · <a href="assets/routes/map-survey.html" target="_blank" rel="noopener">Copernicus Sentinel 2026</a></div></div>' +
    '<div class="city-itinerary"><div class="city-choice"><label>出发地</label>' +
    (fixed
      ? '<strong>' + html(from.name) + '</strong>'
      : '<select aria-label="出发地" data-city-from>' + options + '</select>') +
    '</div>' +
    '<div class="city-choice"><label>目的地</label><select aria-label="目的地" data-city-to>' +
    options +
    '</select></div>' +
    '<div class="city-distance"><span>行驶里程</span><strong></strong></div><p class="city-via"></p>' +
    '<button type="button" class="primary city-launch"><i data-i="wheel"></i>' +
    (editing ? '更新导航' : '开始自由驾驶') +
    '</button></div></div>';
  icons(root);
  const canvas = root.querySelector('canvas'),
    ctx = canvas.getContext('2d');
  const fromEl = root.querySelector('[data-city-from]'),
    toEl = root.querySelector('[data-city-to]');
  const launch = root.querySelector('.city-launch'),
    scaleLabel = root.querySelector('.city-scale');
  if (fromEl) fromEl.value = from.id;
  toEl.value = to.id;
  const roads = [...network.roads.values()].map((road) => ({
    base: network.catalog.some((c) => c.id === road.id),
    points: network.line(
      { road: road.id, from: 0, to: road.length },
      Math.max(15, road.length / 650),
    ),
  }));
  const all = roads.flatMap((r) => r.points);
  const mapLabels = [
    ...places.filter(p => p.plot),
    ...network.catalog.map(info => {
      const road = network.road(info.id);
      const p = road.point(road.length * (info.closed ? 0.33 : 0.5));
      return {name:info.name, plot:[p.x, p.z]};
    }),
  ];
  const campusAtView = campusMapView(paint);
  let width = 1,
    height = 1,
    view,
    mode = target?.district || source?.district ? 'trip' : 'all';
  function fit(points) {
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const p of points) {
      l = Math.min(l, p[0]);
      r = Math.max(r, p[0]);
      t = Math.min(t, p[1]);
      b = Math.max(b, p[1]);
    }
    view = {
      x: (l + r) / 2,
      z: (t + b) / 2,
      scale: Math.min(
        (width - 58) / Math.max(130, r - l),
        (height - 68) / Math.max(120, b - t),
      ),
    };
  }
  function pos([x, z]) {
    return [
      width / 2 + (x - view.x) * view.scale,
      height / 2 + (z - view.z) * view.scale,
    ];
  }
  function paint() {
    if (closed || !view) return;
    ctx.fillStyle = '#27322e';
    ctx.fillRect(0, 0, width, height);
    if (photo) {
      const [l, t, r, b] = photo.extent,
        [x, z] = pos([l, t]);
      ctx.drawImage(
        photo.image,
        x,
        z,
        (r - l) * view.scale,
        (b - t) * view.scale,
      );
      ctx.fillStyle = 'rgba(11,20,22,.57)';
      ctx.fillRect(0, 0, width, height);
    }
    const campus=campusAtView(view,width,height);
    if (campus) {
      ctx.save();ctx.translate(width/2,height/2);ctx.scale(view.scale,view.scale);
      ctx.translate(-view.x,-view.z);drawCampusMap(ctx,campus);ctx.restore();
    }
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const base of [false, true]) {
      ctx.beginPath();
      for (const road of roads)
        if (road.base === base) line(ctx, road.points, pos);
      ctx.strokeStyle = base ? '#e3e6d8' : '#66bcc1';
      ctx.lineWidth = base ? 1.95 : 1.65;
      ctx.stroke();
    }
    ctx.beginPath();
    for (const pts of routeLines) line(ctx, pts, pos);
    ctx.strokeStyle = '#20311e';
    ctx.lineWidth = 5.6;
    ctx.stroke();
    ctx.strokeStyle = '#daf64e';
    ctx.lineWidth = 3.2;
    ctx.stroke();
    const occupied = [];
    for (const a of [to, from]) {
      const p = Number.isFinite(a.x) && Number.isFinite(a.z) ? a : network.road(a.road).point(a.s),
        [x, z] = pos([p.x, p.z]);
      ctx.beginPath();
      ctx.arc(x, z, 5, 0, 2 * Math.PI);
      ctx.fillStyle = a === from ? '#dafa55' : '#70d9df';
      ctx.fill();
      ctx.strokeStyle = '#17241d';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (a !== from && mode === 'all') continue;
      ctx.font = 'bold 12px sans-serif';
      const txt = a === from ? (fixed ? '当前位置' : '起点') : '终点';
      const oy = a === from ? -13 : 18;
      ctx.strokeStyle = '#14201d';
      ctx.lineWidth = 3;
      ctx.strokeText(txt, x + 8, z + oy);
      ctx.fillStyle = '#f9f8ed';
      ctx.fillText(txt, x + 8, z + oy);
      occupied.push([x - 10, z + oy - 14, x + 45, z + oy + 2]);
    }
    ctx.font = '12px sans-serif';
    for (const {name:label, plot, district} of mapLabels) {
      if (district && view.scale < 0.085) continue;
      const [x, z] = pos(plot);
      if (x < 5 || x > width - 12 || z < 15 || z > height - 23) continue;
      const w = ctx.measureText(label).width;
      for (const dy of [-8, 15, -24, 30]) {
        const a = [x + 5, z + dy - 12, x + 9 + w, z + dy + 2];
        if (
          a[2] > width ||
          occupied.some(
            (b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1],
          )
        )
          continue;
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#202a25';
        ctx.strokeText(label, x + 6, z + dy);
        ctx.fillStyle = district ? '#ffdaa6' : '#eef1df';
        ctx.fillText(label, x + 6, z + dy);
        if (district) {
          ctx.beginPath();
          ctx.arc(x, z, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        occupied.push(a);
        break;
      }
    }
    labelCampus(ctx,campus,view,width,height,occupied);
    const distance =
      [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
        .filter((m) => m * view.scale < 90)
        .at(-1) ?? 10;
    scaleLabel.textContent = km(distance);
    scaleLabel.style.width = Math.max(8, distance * view.scale) + 'px';
  }
  function reset() {
    fit(mode === 'trip' && routeLines.length ? routeLines.flat() : all);
    paint();
  }
  function plan(focus = false) {
    try {
      path = network.path(from, to);
    } catch {
      path = null;
      routeLines = [];
      root.querySelector('.city-distance strong').textContent = '—';
      root.querySelector('.city-via').textContent = '从当前位置暂时找不到可行驶的路线';
      launch.disabled = true;
      if (width > 1) reset();
      return;
    }
    routeLines = path.legs.map((leg) =>
      network.line(leg, Math.max(8, path.length / 1700)),
    );
    root.querySelector('.city-distance strong').textContent = km(path.length);
    const via = path.legs
      .map((l) => network.names.get(l.road) ?? network.road(l.road).name(l.from))
      .filter((x, i, a) => !i || x !== a[i - 1]);
    const hotelStart=from.id==='peace-hotel' && !fixed;
    const plazaStart=from.id==='wukang-plaza' && !fixed;
    const shoreStart=!fixed&&riverStop(from.id);
    const apron=!fixed&&apronStop(from.id);
    const gardenStart=from.id==='yuyuan-bridge' && !fixed;
    if(!editing) launch.lastChild.textContent=apron?'从 '+apron.ref+' 机位出发':shoreStart?shoreStart.launch:gardenStart?'从九曲桥出发':plazaStart?'从源点广场出发':hotelStart?'从饭店门前出发':'开始自由驾驶';
    root.querySelector('.city-via').textContent =apron?
      '选择钢铁侠或可下车的座驾，靠近客机点「上机驾驶」或按 F。停稳后可下机。':shoreStart?
      '选择可下车的跑车，'+shoreStart.via+'。座驾停在'+shoreStart.street+'。':gardenStart?
      '选可下车的跑车，从九曲桥步行到湖心亭。座驾停在沉香阁路。' : plazaStart?
      '选择可下车的跑车，从广场步行看武康大楼。座驾停在天平路。' : hotelStart?
      '选择可下车的跑车，步行从南京东路正门进入。座驾停在外滩一侧。' :
      path.length < 10 ? '出发地与目的地相同' : via.join(' → ');
    launch.disabled = path.length < 10 && !fixed;
    if (focus) mode = 'trip';
    if (width > 1) reset();
  }
  function resize() {
    const box = canvas.getBoundingClientRect();
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    reset();
  }
  plan();
  resize();
  const watch = new ResizeObserver(resize);
  watch.observe(canvas);
  overview().then(
    (data) => {
      photo = data;
      paint();
    },
    () => {},
  );
  function zoom(factor, x = width / 2, z = height / 2) {
    const before = view.scale;
    view.scale = Math.min(3, Math.max(0.001, view.scale * factor));
    view.x += (x - width / 2) * (1 / before - 1 / view.scale);
    view.z += (z - height / 2) * (1 / before - 1 / view.scale);
    paint();
  }
  const touch = new Map();
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    touch.set(e.pointerId, [e.clientX, e.clientY]);
  };
  canvas.onpointermove = (e) => {
    const last = touch.get(e.pointerId);
    if (!last) return;
    const next = [e.clientX, e.clientY],
      other = [...touch].find(([id]) => id !== e.pointerId)?.[1];
    touch.set(e.pointerId, next);
    if (other) {
      const box = canvas.getBoundingClientRect(),
        a = Math.hypot(last[0] - other[0], last[1] - other[1]),
        b = Math.hypot(next[0] - other[0], next[1] - other[1]);
      if (a > 2)
        zoom(
          b / a,
          (next[0] + other[0]) / 2 - box.left,
          (next[1] + other[1]) / 2 - box.top,
        );
    } else {
      view.x -= (next[0] - last[0]) / view.scale;
      view.z -= (next[1] - last[1]) / view.scale;
      paint();
    }
  };
  canvas.onpointerup = canvas.onpointercancel = (e) =>
    touch.delete(e.pointerId);
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0017), e.offsetX, e.offsetY);
  };
  root.querySelectorAll('[data-city-fit]').forEach((b) => {
    b.onclick = () => {
      mode = b.dataset.cityFit;
      reset();
    };
  });
  root.querySelectorAll('[data-city-zoom]').forEach((b) => {
    b.onclick = () => zoom(b.dataset.cityZoom === '1' ? 1.7 : 1 / 1.7);
  });
  if (fromEl)
    fromEl.onchange = () => {
      from = places.find((p) => p.id === fromEl.value);
      plan(true);
    };
  toEl.onchange = () => {
    to = places.find((p) => p.id === toEl.value);
    plan(true);
  };
  launch.onclick = () => { if (path && !launch.disabled) onDrive({ network, start: from, destination: to }); };
  return () => {
    closed = true;
    watch.disconnect();
  };
}
