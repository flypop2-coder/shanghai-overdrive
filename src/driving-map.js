import {floorGuides} from './magnolia-map.js';
import {changzhiWalkView} from './changzhi-map.js';
import {passageLevel,passageView} from './passage-map.js';
import {pearlLocation} from './pearl-site.js';
import {riverLocation} from './pujiang-sites.js';
import { BlockMap } from './block-map.js';
import { gardenLocation } from './yuyuan-site.js';
import { inLianhuaCampus } from './lianhua-site.js';
import { campusArea } from './fengxian-site.js';
import { campusMapView } from './fengxian-map.js';
import {insideHongqiao,loadHongqiaoMap} from './hongqiao-venue.js';
import { airportLayout, insidePvg } from './pvg-venue.js';
import { runwayAt } from './pvg-map.js';
import {apronStop} from './airliner-stops.js';
import {
  StreetAtlas,
  limit,
  streetAt,
  worldAt,
  zoomAt,
} from './street-atlas.js';
import {
  drawStreetMap,
  routeGeometry,
  screenPoint,
  streetsNear,
  tripBounds,
} from './street-map-drawing.js';
import { pickTeleportRoad } from './map-teleport.js';

const distances = [
  1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000,
];
const midpoint = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const separation = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function createDrivingMap(course, racers, mini, caption,parkedAircraft) {
  let player = racers[0], markers = racers;
  const geometry = routeGeometry(course);
  let redraw = 0,
    expanded = null,
    closed = false,
    lastMini = -Infinity;
  const atlas = new StreetAtlas(schedule);
  const blocks = new BlockMap(schedule);
  const campusAtView = campusMapView(schedule);
  const airports=[
    {contains:insidePvg,load:airportLayout,name:'浦东机场',id:'PVG'},
    {contains:insideHongqiao,load:loadHongqiaoMap,name:'虹桥机场',id:'SHA'}
  ];
  function airportAtView(view) {
    const place=airports.find(a=>a.contains(view.x,view.z));
    if(place && !place.info && !place.pending && performance.now()>=(place.retry??0)){
      place.pending=place.load().then(data=>{place.info=data;schedule()})
        .catch(()=>{place.retry=performance.now()+8000}).finally(()=>{place.pending=null});
    }
    return place?.info && {...place.info,aircraft:parkedAircraft?.(place.info,place.id)};
  }
  function streetName(id, station) {
    return streetAt(atlas.names,id,station) ||
      (course.network && !course.network.roads.has(id) ? course.network.road(id)?.name(station) : '');
  }
  function roadName() {
    const airport=airports.find(a=>a.contains(player.x,player.z));
    const runway=airport?.info && runwayAt(airport.info.runways,player.x,player.z);
    if(runway)return airport.name+' '+runway.ref+' 跑道'+(player.flight && !player.flight.landed?'上空':'');
    if(player.airliner)return airport ? airport.name+(player.flight.landed?'机坪':'上空') : '上海上空';
    if(airport && player.flight && !player.flight.landed)return airport.name+'上空';
    if(airport && (player.parked && !player.route || player.flight && player.road &&
      Math.hypot(player.x-player.road.x,player.z-player.road.z)>35))return airport.name+'机坪';
    if (player.parked) {
      const garden=pearlLocation(player.x,player.z,player.y)||riverLocation(player.x,player.z,false,player.y)||gardenLocation(player.x,player.z);
      if(garden)return garden;
      const area=inLianhuaCampus(player.x,player.z) ? '上海戏剧学院 · 莲花路校区' : campusArea(player.x,player.z);
      if (area) return area;
      if (!player.route) return '上海街区';
    }
    const road = player.route ?? course.active ?? course;
    const street = streetName(road.id,player.d);
    if (player.parked) return street || road.name(player.d);
    if (player.flight && !player.flight.landed) {
      return street && Math.hypot(player.x-player.road.x,player.z-player.road.z)<35 ? street+'上空' : insidePvg(player.x,player.z)?'浦东机场上空':inLianhuaCampus(player.x,player.z)?'莲花路校区上空':campusArea(player.x,player.z)?'奉贤校区上空':'上海上空';
    }
    return street;
  }
  function schedule() {
    if (closed || redraw) return;
    redraw = requestAnimationFrame(() => {
      redraw = 0;
      if (expanded) expanded.paint();
      else paintMini();
    });
  }
  function paintMini() {
    const w = mini.clientWidth,
      h = mini.clientHeight;
    if (!w || !h) return;
    lastMini = performance.now();
    const indoor=passageLevel(player);
    const view = {
      x: player.x,
      z: player.z,
      scale: h / (indoor?(floorGuides[indoor]?.[2][4]??93):285 + Math.min(260, Math.abs(player.speed) * 3.4)),
    };
    drawStreetMap(
      mini,
      view,
      atlas.visible(view, w, h),
      course,
      geometry,
      markers,
      true, undefined, undefined, airportAtView(view), campusAtView(view,w,h),
    );
    const name = (indoor&&riverLocation(player.x,player.z,true,player.y)) || roadName() || (atlas.ready ? '路名暂缺' : '正在定位…');
    if (caption.textContent !== name) {
      caption.textContent = name;
      mini.parentElement.setAttribute(
        'aria-label',
        '展开行车地图，当前道路' + name,
      );
    }
  }
  function open(dialog, teleport) {
    if (expanded) return;
    const canvas = dialog.querySelector('canvas'),
      scaleBar = dialog.querySelector('.street-map-scale');
    const title = dialog.querySelector('[data-street-name]'),
      nearby = dialog.querySelector('[data-street-nearby]');
    const nearTitle = dialog.querySelector('[data-street-nearby-label]'),
      status = dialog.querySelector('[data-street-status]');
    const getAction = (name) =>
      dialog.querySelector('[data-street-action="' + name + '"]');
    const events = new AbortController(),
      points = new Map();
    const pin = dialog.querySelector('.teleport-pin');
    const placeSelect = dialog.querySelector('[data-teleport-place]');
    const confirm = getAction('teleport');
    function targetPoint(place){
      const stop=apronStop(place.id);
      if(stop && (racers[0].car?.armor || !racers[0].car?.aircraft && !racers[0].car?.twoWheeler))
        return {x:stop.center[0],z:stop.center[1]};
      return course.network.road(place.road).at(place.s);
    }
    let target, busy = false, pickMessage = '', landmarkLabels = [];
    dialog.classList.toggle('picking-teleport', !!teleport);
    dialog.querySelector('.teleport-actions').hidden = !teleport;
    dialog.querySelector('[data-street-caption]').textContent = teleport ? '传送落点' : '当前道路';
    canvas.setAttribute('aria-label', teleport ?
      '传送地图。点击道路或建筑名称选择落点，也可以用方向键移动地图，按回车选择中心位置。' :
      '周边街道，向上为北。可拖动、双指缩放或用方向键和加减号查看。');
    pin.hidden = true;
    if (teleport) {
      placeSelect.replaceChildren(new Option('定位到赛道或地标…', ''), ...course.network.catalog.map(
        info => new Option(info.name, info.id)));
      const landmarks = course.network.places.filter(p => p.district);
      for (const district of new Set(landmarks.map(p => p.district))) {
        const group = document.createElement('optgroup');
        group.label = district;
        group.append(...landmarks.filter(p => p.district === district).map(p => new Option(p.name,p.id)));
        placeSelect.append(group);
      }
    }
    let view,
      tiles = [],
      selected = '',
      nearbyNames = [],
      tapOrigin,
      autoFit = 'car';
    const listen = (el, event, fn, options = {}) =>
      el.addEventListener(event, fn, { ...options, signal: events.signal });
    function maxScale(){
      const guide=!teleport&&passageLevel(player);
      return guide&&floorGuides[guide]&&guide!=='concourse'?28:6;
    }
    function constrain() {
      if (!atlas.index) return;
      const [left, top, right, bottom] = atlas.index.bounds;
      view.x = limit(view.x, left, right);
      view.z = limit(view.z, top, bottom);
    }
    function fit() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      if (autoFit === 'car')
        view = {
          x: player.x,
          z: player.z,
          scale: limit(Math.min(w / 1020, h / 650), 0.52, 1.15),
        };
      const floor=!teleport&&passageLevel(player);
      if(floor&&autoFit==='car')view=passageView(floor,w,h);
      else if(!teleport&&autoFit==='car')view=changzhiWalkView(player,w,h)??view;
      if (autoFit === 'trip') {
        const [l, t, r, b] = tripBounds(course, geometry, player);
        view = {
          x: (l + r) / 2,
          z: (t + b) / 2,
          scale: limit(
            Math.min(
              (w - 110) / Math.max(60, r - l),
              (h - 76) / Math.max(60, b - t),
            ),
            0.003,
            3.5,
          ),
        };
      }
      constrain();
    }
    function paint() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      if (!view) fit();
      tiles = atlas.visible(view, w, h);
      const floor=!teleport&&passageLevel(player);
      const name = (floor&&riverLocation(player.x,player.z,false,player.y)) || roadName();
      landmarkLabels = drawStreetMap(
        canvas,
        view,
        tiles,
        course,
        geometry,
        markers,
        false,
        selected,
        name, airportAtView(view), campusAtView(view,w,h), blocks.visible(view,w,h),!teleport,
      );
      if (teleport) {
        title.textContent = target ? target.name || streetName(target.road,target.s) || course.network.road(target.road).name(target.s) : '选择道路';
        if (target) {
          const p = targetPoint(target);
          const [x, y] = screenPoint(view, w, h, p.x, p.z);
          pin.style.left = x + 'px';
          pin.style.top = y + 'px';
          pin.hidden = x < 0 || x > w || y < 0 || y > h;
        } else pin.hidden = true;
        confirm.disabled = !target || busy;
        placeSelect.disabled = busy;
        confirm.textContent = busy ? '载入街区…' : '传送到这里';
      } else title.textContent = name || (atlas.ready ? '路名暂缺' : '正在定位…');
      // Keep the list anchored to the vehicle when inspecting another district.
      if (
        Math.abs(view.x - player.x) * view.scale < w / 2 &&
        Math.abs(view.z - player.z) * view.scale < h / 2 &&
        view.scale >= 0.2 &&
        tiles.length
      ) {
        const streets = streetsNear(tiles, player.x, player.z, 750).filter(
          (item) => item.name !== name,
        );
        // List the nearest public streets before parking aisles and footways.
        streets.sort((a, b) => Number(a.rank >= 5) - Number(b.rank >= 5));
        if (streets.length || !atlas.loading.size)
          nearbyNames = streets.slice(0, 4).map((item) => item.name);
      }
      nearTitle.textContent = selected ? '点选道路' : '车辆附近';
      nearby.textContent =
        selected ||
        nearbyNames.join(' · ') ||
        (atlas.loading.size || !atlas.ready
          ? '正在读取街道…'
          : '暂无其他已命名道路');
      if(floor&&view.scale>=.58&&!selected){
        nearTitle.textContent=floorGuides[floor]?.[0]??'地下导览';
        nearby.textContent=floorGuides[floor]?.[1]??(floor===1?'B1 · 金茂大厦方向　橙色为楼梯':'B2 · 国金中心、上海中心、环球金融中心方向　橙色为楼梯');
      }
      if (teleport) {
        nearTitle.textContent = '落点';
        nearby.textContent = pickMessage || (target?.name ? course.network.road(target.road).name(target.s) : target ? '已定位到可行驶路面' : '点选地图上的道路，或选择赛道或地标');
      }
      const distance =
        distances
          .filter((d) => d * view.scale < Math.min(96, w * 0.24))
          .at(-1) ?? 1;
      scaleBar.style.width = distance * view.scale + 'px';
      scaleBar.textContent =
        distance >= 1000 ? distance / 1000 + ' 公里' : distance + ' 米';
      const error =
        atlas.ready &&
        (!atlas.index ||
          !atlas.names ||
          atlas.wanted.some((key) => atlas.failed.has(key)));
      status.hidden = !error;
      getAction('in').disabled = view.scale >= maxScale()-.001;
      getAction('out').disabled = view.scale <= 0.003001;
    }
    function change(factor, oldPoint, newPoint = oldPoint) {
      autoFit = null;
      zoomAt(
        view,
        canvas.clientWidth,
        canvas.clientHeight,
        oldPoint,
        newPoint,
        factor,maxScale(),
      );
      constrain();
      schedule();
    }
    function locate(mode) {
      autoFit = mode;
      selected = '';
      fit();
      schedule();
    }
    function selectAt(point) {
      if (busy) return;
      const [x, z] = worldAt(
        view,
        canvas.clientWidth,
        canvas.clientHeight,
        ...point,
      );
      if (teleport) {
        // At city scale a finger spans multiple blocks. A bounded search keeps
        // empty land/water from silently selecting a distant street.
        const place = landmarkLabels.find(({bounds:[l,t,r,b]}) =>
          point[0] >= l && point[0] <= r && point[1] >= t && point[1] <= b)?.place;
        target = place || pickTeleportRoad(course, x, z, limit(14 / view.scale, 18, 85));
        selected = target ? streetName(target.road,target.s) : '';
        pickMessage = target ? '' : '附近没有可行驶道路，请放大后重新选点';
        placeSelect.value = place?.id ?? '';
        paint();
        return;
      }
      selected = streetsNear(tiles, x, z, 14 / view.scale, view.scale < 0.48 ? 5 : 6)[0]?.name ?? '';
      schedule();
    }
    const position = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const center = () => [canvas.clientWidth / 2, canvas.clientHeight / 2];
    if (teleport) listen(placeSelect, 'change', () => {
      if (busy || !placeSelect.value) return;
      const place = course.network.places.find(p => p.id === placeSelect.value);
      const road = course.network.road(place?.road ?? placeSelect.value);
      target = {id:place?.id,road:road.id, s:place?.s ?? Math.min(45, road.length / 2), name:place?.name};
      const p = targetPoint(target);
      view = {x:p.x, z:p.z, scale:.85};
      autoFit = null;
      selected = streetName(road.id,target.s);
      pickMessage = '';
      paint();
    });
    listen(canvas, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const p = position(e);
      points.set(e.pointerId, p);
      tapOrigin = points.size === 1 ? p : null;
    });
    listen(canvas, 'pointermove', (e) => {
      const previous = points.get(e.pointerId);
      if (!previous || !view) return;
      const next = position(e);
      const other = [...points].find(([id]) => id !== e.pointerId)?.[1];
      points.set(e.pointerId, next);
      if (other) {
        const before = separation(previous, other);
        if (before > 2)
          change(
            separation(next, other) / before,
            midpoint(previous, other),
            midpoint(next, other),
          );
      } else {
        if (tapOrigin && separation(next, tapOrigin) > 5) tapOrigin = null;
        change(1, previous, next);
      }
    });
    listen(canvas, 'pointerup', (e) => {
      if (!points.has(e.pointerId)) return;
      if (
        tapOrigin &&
        points.size === 1 &&
        separation(position(e), tapOrigin) < 6
      )
        selectAt(position(e));
      tapOrigin = null;
      points.delete(e.pointerId);
    });
    for (const event of ['pointercancel', 'lostpointercapture'])
      listen(canvas, event, (e) => {
        points.delete(e.pointerId);
        tapOrigin = null;
      });
    listen(
      canvas,
      'wheel',
      (e) => {
        e.preventDefault();
        change(Math.exp(-limit(e.deltaY, -500, 500) * 0.0023), position(e));
      },
      { passive: false },
    );
    listen(dialog, 'click', async (e) => {
      const action = e.target.closest('[data-street-action]')?.dataset
        .streetAction;
      if (action === 'teleport' && teleport && target && !busy) {
        busy = true;
        pickMessage = '正在准备落点路面';
        paint();
        try {
          await teleport(target, events.signal);
          if (!events.signal.aborted && dialog.open) dialog.close('teleported');
        } catch (error) {
          if (events.signal.aborted) return;
          busy = false;
          pickMessage = error.message || '街区载入失败，请重试';
          paint();
        }
      } else if (action === 'in' || action === 'out')
        change(action === 'in' ? 1.65 : 1 / 1.65, center());
      else if (action === 'car' || action === 'trip') locate(action);
      else if (action === 'retry') {
        atlas.retry();
        schedule();
      } else if (action === 'close') dialog.close();
    });
    listen(dialog, 'keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target === placeSelect) return;
      if (teleport && e.target === canvas && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        selectAt(center());
        return;
      }
      if (e.code === 'KeyG') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) dialog.close();
        return;
      }
      if (e.key === '+' || e.key === '=' || e.key === '-') {
        e.preventDefault();
        change(e.key === '-' ? 1 / 1.55 : 1.55, center());
      }
      if (e.key === 'Home') {
        e.preventDefault();
        locate('car');
      }
      const delta = {
        ArrowLeft: [-70, 0],
        ArrowUp: [0, -70],
        ArrowRight: [70, 0],
        ArrowDown: [0, 70],
      }[e.key];
      if (delta) {
        e.preventDefault();
        change(1, delta, [0, 0]);
      }
    });
    const watcher = new ResizeObserver(() => {
      if (autoFit) fit();
      schedule();
    });
    watcher.observe(canvas);
    expanded = {
      paint,
      close() {
        events.abort();
        watcher.disconnect();
        points.clear();
      },
    };
    dialog.querySelector('[data-street-legend]').textContent = course.plan
      ? '导航路线'
      : '比赛路线';
    dialog.querySelector('[data-street-network-key]').hidden = !course.network;
    fit();
    paint();
  }
  function collapse() {
    blocks.suspend();
    expanded?.close();
    expanded = null;
    if (!closed) schedule();
  }
  return {
    open,
    collapse,
    follow(walker) {
      const next = walker ?? racers[0];
      if (next === player) return;
      player = next;
      markers = walker ? [walker, ...racers.slice(1)] : racers;
      schedule();
    },
    roadName,
    streetName,
    update() {
      if (!expanded && performance.now() - lastMini >= 95) paintMini();
    },
    dispose() {
      closed = true;
      collapse();
      cancelAnimationFrame(redraw);
      blocks.close();
      atlas.dispose();
    },
  };
}
