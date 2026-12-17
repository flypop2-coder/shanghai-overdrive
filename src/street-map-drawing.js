import {drawPassageMap,passageLevel} from './passage-map.js';
import { drawBlocks, gardenWalks, labelBlocks } from './block-map.js';
import { drawCampusMap, labelCampus } from './fengxian-map.js';
import { drawPvgMap } from './pvg-map.js';
import {
  emptyBounds,
  extendBounds,
  intersects,
  limit,
  trace,
  viewBounds,
} from './street-atlas.js';

const roadInk = [
  '#c2b99b',
  '#acb1a6',
  '#96a5a4',
  '#819496',
  '#647d82',
  '#52696d',
  '#47646a',
];
const roadWidth = [5.2, 4.5, 3.7, 3.1, 2.1, 1.35, 1];
const mapGround = '#1b2b30';
const markerColor = '#e2fa5b';
export const screenPoint = (view, w, h, x, z) => [
  (x - view.x) * view.scale + w / 2,
  (z - view.z) * view.scale + h / 2,
];

function roadPart(road, from, to) {
  const line = [],
    bounds = emptyBounds(),
    path = new Path2D();
  const steps = Math.max(1, Math.ceil((to - from) / 13));
  for (let i = 0; i <= steps; i++) {
    const { x, z } = road.point(from + ((to - from) * i) / steps);
    line.push([x, z]);
    extendBounds(bounds, x, z);
  }
  trace(path, line);
  return { road, from, to, line, path, bounds };
}

export function routeGeometry(course) {
  const tracks = new Map(),
    roads = course.network?.roads.values() ?? [course];
  for (const road of roads) {
    const parts = [];
    for (let s = 0; s < road.length; s += 280)
      parts.push(roadPart(road, s, Math.min(road.length, s + 280)));
    tracks.set(road.id, parts);
  }
  return tracks;
}
export function tripLegs(course) {
  if (course.plan) return course.plan.legs;
  const road = course.eventRoad ?? course;
  return [{ road: road.id, from: 0, to: road.length }];
}
function legGeometry(course,geometry,leg) {
  const parts = geometry.get(leg.road);
  if (parts) return parts;
  const road = course.network?.road(leg.road);
  return road ? [roadPart(road,Math.min(leg.from,leg.to),Math.max(leg.from,leg.to))] : [];
}
export function tripBounds(course, geometry, player) {
  const bounds = [player.x, player.z, player.x, player.z];
  for (const leg of tripLegs(course)) {
    for (const part of legGeometry(course,geometry,leg)) {
      const from = Math.max(part.from, Math.min(leg.from, leg.to)),
        to = Math.min(part.to, Math.max(leg.from, leg.to));
      if (from >= to) continue;
      const box =
        from === part.from && to === part.to
          ? part.bounds
          : roadPart(part.road, from, to).bounds;
      extendBounds(bounds, box[0], box[1]);
      extendBounds(bounds, box[2], box[3]);
    }
  }
  return bounds;
}

function baseMap(c, tiles, scale, compact) {
  const weight =
    limit(Math.sqrt(scale / 0.55), 0.55, 1.55) * (compact ? 0.83 : 1);
  const groups = tiles
    .flatMap((tile) => tile.groups)
    .sort((a, b) => a.deck - b.deck || b.rank - a.rank);
  for (const { rank, deck, path } of groups) {
    if (rank === 6 && (compact || scale < 0.48)) continue;
    const width = roadWidth[rank] * weight;
    if (deck < 0) c.setLineDash([5 / scale, 3 / scale]);
    if (rank <= 2 || deck > 0) {
      c.lineWidth = (width + (compact ? 1.0 : 1.7)) / scale;
      c.strokeStyle = '#15262c';
      c.stroke(path);
    }
    c.lineWidth = width / scale;
    c.strokeStyle = roadInk[rank];
    c.stroke(path);
    if (deck < 0) c.setLineDash([]);
  }
}

function routeLayer(c, geometry, course, box, scale, compact) {
  const roaming = !!course.network;
  if (roaming) {
    c.strokeStyle = '#69a7af';
    c.lineWidth = (compact ? 1.5 : 2.2) / scale;
    for (const parts of geometry.values())
      for (const part of parts)
        if (intersects(box, part.bounds)) c.stroke(part.path);
  }
  const route = new Path2D();
  for (const leg of tripLegs(course)) {
    const lo = Math.min(leg.from, leg.to),
      hi = Math.max(leg.from, leg.to);
    for (const part of legGeometry(course,geometry,leg)) {
      if (!intersects(box, part.bounds) || part.from >= hi || part.to <= lo)
        continue;
      if (lo <= part.from && part.to <= hi) route.addPath(part.path);
      else
        trace(
          route,
          roadPart(part.road, Math.max(lo, part.from), Math.min(hi, part.to))
            .line,
        );
    }
  }
  c.strokeStyle = '#344425';
  c.lineWidth = (compact ? 4.6 : 7) / scale;
  c.stroke(route);
  c.strokeStyle = markerColor;
  c.lineWidth = (compact ? 2.2 : 3.8) / scale;
  c.stroke(route);
}

function closestPoint(line, x, z, inset = 0) {
  let distance = Infinity,
    result = null;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1],
      [bx, bz] = line[i],
      dx = bx - ax,
      dz = bz - az;
    const norm = dx * dx + dz * dz;
    if (!norm) continue;
    const t = limit(((x - ax) * dx + (z - az) * dz) / norm, inset, 1 - inset);
    const px = ax + t * dx,
      pz = az + t * dz,
      d = (x - px) ** 2 + (z - pz) ** 2;
    if (d < distance) {
      distance = d;
      result = { x: px, z: pz, dx, dz, d };
    }
  }
  return result;
}

export function streetsNear(tiles, x, z, radius, maxRank = 6) {
  const area = [x - radius, z - radius, x + radius, z + radius],
    names = new Map();
  for (const tile of tiles)
    for (const road of tile.roads) {
      if (!road.name || road.rank > maxRank || !intersects(area, road.bounds))
        continue;
      const hit = closestPoint(road.line, x, z);
      if (
        hit &&
        hit.d <= radius * radius &&
        hit.d < (names.get(road.name)?.d ?? Infinity)
      )
        names.set(road.name, { ...hit, name: road.name, rank: road.rank });
    }
  return [...names.values()].sort((a, b) => a.d - b.d || a.rank - b.rank);
}

function labelStreets(
  c,
  tiles,
  view,
  w,
  h,
  box,
  player,
  compact,
  selected,
  current,
  places,
  campus,
  blocks,
) {
  const landmarkLabels = [];
  if (compact && w < 145) return landmarkLabels;
  const available = [],
    used = new Set(),
    marker = screenPoint(view, w, h, player.x, player.z);
  const occupied = [
    [marker[0] - 16, marker[1] - 18, marker[0] + 16, marker[1] + 18],
  ];
  if (player.parked) {
    const [x,y]=screenPoint(view,w,h,player.parked.x,player.parked.z);
    occupied.push([x-12,y-12,x+12,y+12]);
  }
  if (!compact)
    occupied.push([0, 0, 48, 55], [0, h - 36, 170, h], [w - 72, h - 165, w, h]);
  if (!compact && view.scale >= 0.2 && places) {
    c.save();
    c.font = '600 13px system-ui, sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.strokeStyle = '#192b30';
    c.lineWidth = 3.4;
    c.fillStyle = '#ffdaa6';
    for (const place of places) {
      const {name, plot} = place;
      if (!plot) continue;
      const [x, y] = screenPoint(view, w, h, ...plot);
      const r = [x - 6, y - 10, x + 10 + c.measureText(name).width, y + 10];
      if (r[0] < 4 || r[1] < 4 || r[2] > w - 4 || r[3] > h - 4 ||
          occupied.some(other => intersects(r, other))) continue;
      c.beginPath();
      c.arc(x, y, 3, 0, Math.PI * 2);
      c.stroke();
      c.fill();
      c.strokeText(name, x + 8, y);
      c.fillText(name, x + 8, y);
      occupied.push(r);
      landmarkLabels.push({place, bounds:r});
    }
    c.restore();
  }
  const maxRank = compact
    ? 2
    : view.scale < 0.04
      ? 1
      : view.scale < 0.15
        ? 3
        : view.scale < 0.7
          ? 4
          : 6;
  for (const t of tiles)
    for (const road of t.roads) {
      if (
        !road.name ||
        !intersects(box, road.bounds) ||
        road.rank > maxRank ||
        road.length * view.scale < (compact ? 32 : 23)
      )
        continue;
      const place = closestPoint(road.line, view.x, view.z, 0.26);
      if (!place) continue;
      const anchors = [place];
      const priority =
        road.name === selected ? 2 : road.name === current ? 1 : 0;
      if (priority && !compact) {
        // A street under the vehicle needs a second label position away from the arrow.
        const offset = 85 / (view.scale * Math.hypot(place.dx, place.dz));
        for (const direction of [-1, 1])
          anchors.push(
            closestPoint(
              road.line,
              place.x + direction * offset * place.dx,
              place.z + direction * offset * place.dz,
              0.08,
            ),
          );
      }
      for (const anchor of anchors) {
        const [x, y] = screenPoint(view, w, h, anchor.x, anchor.z);
        if (x < 12 || y < 8 || x > w - 12 || y > h - 8) continue;
        const distance = Math.hypot((x - w / 2) / w, (y - h / 2) / h);
        available.push({
          road,
          x,
          y,
          angle: Math.atan2(anchor.dz, anchor.dx),
          score:
            road.rank * 0.13 +
            distance +
            0.45 / (1 + (road.length * view.scale) / 80) -
            priority,
        });
      }
    }
  available.sort((a, b) => a.score - b.score);
  const count = compact ? 2 : Math.min(38, Math.ceil((w * h) / 5200));
  for (const { road, x, y, angle: raw } of available) {
    if (used.has(road.name)) continue;
    const size = compact ? 9 : road.rank < 3 ? 14 : 13;
    c.font =
      (road.rank < 3 ? '600 ' : '500 ') + size + 'px system-ui, sans-serif';
    const length = c.measureText(road.name).width;
    let angle = raw;
    if (angle > Math.PI / 2) angle -= Math.PI;
    if (angle < -Math.PI / 2) angle += Math.PI;
    const cos = Math.abs(Math.cos(angle)),
      sin = Math.abs(Math.sin(angle));
    const rx = (cos * length + sin * size) / 2 + 3,
      ry = (sin * length + cos * size) / 2 + 3;
    const r = [x - rx, y - ry, x + rx, y + ry];
    if (
      r[0] < 4 ||
      r[1] < 3 ||
      r[2] > w - 4 ||
      r[3] > h - 3 ||
      occupied.some((other) => intersects(r, other))
    )
      continue;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineWidth = 3.6;
    c.strokeStyle = '#192b30';
    c.strokeText(road.name, 0, 0);
    c.fillStyle =
      road.name === selected
        ? '#9ce8ef'
        : road.name === current
          ? '#edfda6'
          : road.rank < 3
            ? '#edf1e7'
            : '#d0dddb';
    c.fillText(road.name, 0, 0);
    c.restore();
    occupied.push(r);
    used.add(road.name);
    if (used.size >= count) break;
  }
  if (!compact) {
    labelCampus(c,campus,view,w,h,occupied);
    labelBlocks(c,blocks,view,w,h,occupied);
  }
  return landmarkLabels;
}

function drawMarker(c, x, y, heading, compact) {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  if (!compact) c.scale(1.35, 1.35);
  c.beginPath();
  c.arc(0, 0, 9, 0, Math.PI * 2);
  c.fillStyle = '#1d3036';
  c.fill();
  c.lineWidth = 1.25;
  c.strokeStyle = '#d9f2eb';
  c.stroke();
  c.beginPath();
  c.moveTo(0, -7);
  c.lineTo(4.8, 4.7);
  c.lineTo(0, 2.7);
  c.lineTo(-4.8, 4.7);
  c.closePath();
  c.fillStyle = markerColor;
  c.fill();
  c.restore();
}

export function drawStreetMap(
  canvas,
  view,
  tiles,
  course,
  geometry,
  racers,
  compact,
  selected,
  current,
  airport,
  campus,
  blocks,
  showPassage=true,
) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1),
    pw = Math.round(w * ratio),
    ph = Math.round(h * ratio);
  if (canvas.width !== pw || canvas.height !== ph) {
    canvas.width = pw;
    canvas.height = ph;
  }
  const c = canvas.getContext('2d'),
    [player] = racers;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.fillStyle = mapGround;
  c.fillRect(0, 0, w, h);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const box = viewBounds(view, w, h);
  c.save();
  c.translate(w / 2, h / 2);
  c.scale(view.scale, view.scale);
  c.translate(-view.x, -view.z);
  drawBlocks(c,blocks,view.scale,tiles);
  drawCampusMap(c,campus);
  baseMap(c, tiles, view.scale, compact);
  gardenWalks(c,blocks,view.scale);
  if(airport && intersects(box,airport.bounds))drawPvgMap(c,airport,view.scale,compact,box);
  routeLayer(c, geometry, course, box, view.scale, compact);
  if (selected) {
    c.strokeStyle = '#7ddbe7';
    c.lineWidth = 4 / view.scale;
    c.beginPath();
    for (const t of tiles)
      for (const street of t.roads)
        if (street.name === selected && intersects(box, street.bounds))
          trace(c, street.line);
    c.stroke();
  }
  c.restore();
  const landmarkLabels = labelStreets(c, tiles, view, w, h, box, player, compact, selected, current, course.network?.places, campus, blocks);
  if(showPassage&&!selected)drawPassageMap(c,view,w,h,compact,passageLevel(player),player);
  for (const rival of racers.slice(1)) {
    const [x, y] = screenPoint(view, w, h, rival.x, rival.z);
    c.beginPath();
    c.arc(x, y, compact ? 2.6 : 4.1, 0, Math.PI * 2);
    c.fillStyle = '#f29d82';
    c.fill();
    c.strokeStyle = '#332b2b';
    c.lineWidth = 1.25;
    c.stroke();
  }
  if (player.parked) {
    const [x, y] = screenPoint(view, w, h, player.parked.x, player.parked.z);
    const size = compact ? 12 : 17;
    c.fillStyle = '#294c66';
    c.fillRect(x-size/2, y-size/2, size, size);
    c.fillStyle = '#f3f7fb';
    c.font = 'bold ' + size + 'px system-ui';
    c.textAlign = 'center';
    c.fillText('P', x, y+size*.32);
  }
  const [x, y] = screenPoint(view, w, h, player.x, player.z);
  drawMarker(c, x, y, player.heading, compact);
  return landmarkLabels;
}
