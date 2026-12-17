import { hostedMapAssetURL } from './map-tile-json.js';
import { showEditions } from './wukang-show-story.js';
import { divisions, routeIds, levelAt, campaignGrid } from './campaign.js';
import { fmt, icons } from './ui.js';

export const html = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function courseMap(info, satellite = true) {
  const [l, t, r, b] = info.bounds;
  const width = Math.max(r - l, 120),
    height = Math.max(b - t, 120);
  const unit = Math.max(width, height);
  const pad = unit * (satellite ? 0.13 : 0.09);
  const view = [l - pad, t - pad, width + 2 * pad, height + 2 * pad].join(' ');
  const [x, z, xx, zz] = info.extent;
  const points = info.outline.map((p) => p.join(',')).join(' ');
  const [start, end] = [info.outline[0], info.outline.at(-1)];
  const color = satellite ? '#e8ff56' : 'currentColor';
  const path = (stroke, px) =>
    '<polyline points="' +
    points +
    '" fill="none" stroke="' +
    stroke +
    '" vector-effect="non-scaling-stroke" stroke-width="' +
    px +
    '" stroke-linecap="round" stroke-linejoin="round"/>';
  const dot = (point, fill, radius) =>
    '<circle cx="' +
    point[0] +
    '" cy="' +
    point[1] +
    '" r="' +
    radius +
    '" fill="' +
    fill +
    '" stroke="#0e2022" stroke-width="' +
    unit * 0.005 +
    '"/>';
  return (
    '<svg viewBox="' +
    view +
    '" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
    (satellite
      ? '<image href="assets/routes/' +
        info.id +
        '/terrain.webp" x="' +
        x +
        '" y="' +
        z +
        '" width="' +
        (xx - x) +
        '" height="' +
        (zz - z) +
        '" preserveAspectRatio="none"/><rect x="' +
        x +
        '" y="' +
        z +
        '" width="' +
        (xx - x) +
        '" height="' +
        (zz - z) +
        '" fill="#072027" opacity=".37"/>' +
        path('#071719', 6)
      : '') +
    path(color, satellite ? 3.5 : 1.8) +
    (satellite
      ? dot(end, '#fffbef', unit * 0.016) + dot(start, '#e8ff56', unit * 0.019)
      : '') +
    '</svg>'
  );
}

export function stageTitle(level) {
  return divisions[level.tier] + ' · 第 ' + level.local + ' 关';
}
export function sourceLinks(info) {
  const links = [
    { title: '本赛道的路宽、街景模型与实景资料', url: 'assets/routes/map-survey.html#' + info.id },
    { title: '高架和外滩的分向车道、路宽与航片依据', url: 'assets/shanghai/sources.html#road-widths' },
    ...info.sources,
    { title: '路口、实拍建筑和沿街设施 · 资料与署名', url: 'assets/streets/sources.html' },
    {
      title: '本赛道的路缘和支路测绘数据',
      url: 'assets/routes/' + info.id + '/junctions.json',
    },
    {
      title: '本赛道的站台、商铺和路口记录',
      url: 'assets/routes/' + info.id + '/roadside.json',
    },
    { title: '本赛道的树冠和树高数据', url: 'assets/routes/' + info.id + '/canopy.json' },
    {
      title: '赛道路面扫描 · Poly Haven (CC0)',
      url:
        info.id === 'shanghai-circuit'
          ? 'https://polyhaven.com/a/asphalt_track'
          : 'https://polyhaven.com/a/asphalt_04',
    },
    { title: '沥青颗粒尺度与贴图制作资料', url: 'assets/routes/asphalt-source.zip' },
    {
      title: '街区及建筑轮廓 · OpenStreetMap (ODbL)',
      url: 'https://www.openstreetmap.org/copyright',
    },
    {
      title: '地表影像 · Copernicus Sentinel-2，2026 年 10 月 14 日、31 日',
      url: 'https://registry.opendata.aws/sentinel-2-l2a-cogs/',
    },
  ];
  if (info.id === 'pudong-airport')
    links.unshift({title:'浦东机场实景、跑道和客机模型来源',url:'assets/routes/pudong-airport/airport-sources.html'});
  if (info.id === 'yuyuan-changle-huashan') {
    links.push({title:'武康路、长乐路与襄阳北路 · 地图和实景',url:'assets/streets/hengfu/sources.html'});
  }
  if (['yuyuan-changle-huashan','yanan-central','xintiandi-jingan'].includes(info.id))
    links.push({title:'华山路上戏校区、延安高架与衡复沿街建筑 · 实景出处',url:'assets/streets/hengfu/frontage-sources.html'});
  if (info.id === 'shanghai-circuit') {
    const base = 'assets/routes/shanghai-circuit/';
    for (const [file, title] of [
      ['core', '主直道建筑、跨线廊桥与维修区'],
      ['infield', '各弯道看台、围场水榭与步桥'],
      ['perimeter', '地铁站、卡丁车场与园区外围'],
    ]) links.push({ title: title + ' · 建模依据', url: base + 'grand-prix-' + file + '.json' });
  }
  if (info.id === 'bund-lujiazui')
    links.push({ title: '外滩行人模型 · 原作与改编', url: 'assets/routes/bund-lujiazui/people/credits.html' });
  for (const credit of info.photoCredits || []) {
    if (credit.licenseUrl)
      links.push({ title: credit.author + ' · ' + credit.license, url: credit.licenseUrl });
  }
  if (info.id !== 'bund-lujiazui') {
    const base = 'assets/routes/' + info.id + '/';
    links.push(
      { title: '道路测绘数据（JSON）', url: base + 'track.json' },
      { title: '沿线地物与建筑轮廓（JSON）', url: base + 'city.json' },
      { title: '沿线地标模型（GLB）', url: base + 'site.glb' },
    );
    if (info.photoCredits?.length)
      links.push({ title: '摄影作者、原作与贴图加工记录', url: base + 'sources.json' });
  }
  return links
    .filter((s) => /^(https?:\/\/|assets\/)/.test(s.url))
    .map(
      (s) =>
        '<a target="_blank" rel="noopener" href="' +
        html(hostedMapAssetURL(s.url)) +
        '">' +
        html(s.title + (hostedMapAssetURL(s.url) !== s.url ? ' · gzip 压缩包' : '')) +
        '</a>',
    )
    .join('');
}
export function renderSelection(root, catalog, level, car, records, showSelected = false, edition = 'january') {
  const ordered = routeIds.map((id) => catalog.find((r) => r.id === id));
  const info = ordered[level.route],
    rounds = level.tier + 1;
  const history = new Map();
  for (const r of records)
    if (r.level) {
      const prev = history.get(r.level);
      history.set(r.level, {
        time: Math.min(prev?.time ?? Infinity, r.time),
        rank: Math.min(prev?.rank ?? 4, r.rank),
      });
    }
  const rivals = campaignGrid(car, level).slice(1);
  const oldTierScroll = root.querySelector('.division-list')?.scrollLeft ?? 0;
  const oldRouteScroll = root.querySelector('.course-list')?.scrollLeft ?? 0;
  const focus = document.activeElement;
  const oldFocus = ['tier', 'route', 'round'].find((key) =>
    focus?.hasAttribute('data-' + key),
  );
  const stat = history.get(level.number);
  const division = divisions
    .map(
      (title, i) =>
        '<button data-tier="' +
        i +
        '" aria-pressed="' +
        (!showSelected && i === level.tier) +
        '">' +
        html(title) +
        '<span>' +
        9 * (i + 1) +
        ' 关</span></button>',
    )
    .join('');
  const routes = ordered
    .map((item, i) => {
      const from = levelAt(level.tier, i).local;
      return (
        '<button data-route="' +
        i +
        '" aria-pressed="' +
        (i === level.route) +
        '"><span class="course-icon">' +
        courseMap(item, false) +
        '</span><span class="course-row-name">' +
        html(item.name) +
        '<small>' +
        (rounds === 1
          ? '第 ' + from + ' 关'
          : '第 ' + from + '–' + (from + rounds - 1) + ' 关') +
        '</small></span><span class="course-km">' +
        (item.length / 1000).toFixed(1) +
        '<small> km</small></span></button>'
      );
    })
    .join('');
  const heats = Array.from({ length: rounds }, (_, i) => {
    const e = levelAt(level.tier, level.route, i),
      result = history.get(e.number);
    return (
      '<button data-round="' +
      i +
      '" aria-pressed="' +
      (i === level.round) +
      '">第 ' +
      e.local +
      ' 关' +
      (result ? (result.rank === 1 ? ' ★' : ' ✓') : '') +
      '</button>'
    );
  }).join('');
  root.innerHTML =
    '<div class="career-heading"><h1>关卡选择</h1><button class="course-info city-career-map" data-city-map><i data-i="map"></i>上海地图</button><span class="career-count">' +
    history.size +
    ' <small>/ 252 关已完赛</small></span></div>' +
    '<nav class="division-list" aria-label="赛事组别">' +
    division +
    '<button data-show-tab aria-pressed="' + showSelected + '">武康路跑车 Show</button><button data-page="practice">训练场</button></nav>' +
    (showSelected ? '<article class="wukang-show-card"><div class="show-photo"></div>' +
    '<div class="show-brief"><p class="show-location">淮海西路 — 武康大楼</p><h2>武康路跑车 Show</h2>' +
    '<fieldset class="show-editions"><legend>2025 年车聚</legend>'+Object.entries(showEditions).map(([id,story])=>
      '<label><input type="radio" name="show-edition" value="'+id+'" '+(edition===id?'checked':'')+'><span>'+story.title+'</span></label>'
    ).join('')+'</fieldset><p data-show-brief>'+showEditions[edition].briefing+'</p>' +
    '<div class="show-departure"><small>出场座驾</small><strong>' + html(car.full) + '</strong></div>' +
    '<div class="show-actions"><button class="primary" data-launch-show><i data-i="wheel"></i>进入车聚</button>' +
    '<button class="course-info" data-show-credits>现场与模型资料</button></div></div></article>' :
    '<div class="career-columns"><nav class="course-list" aria-label="赛道">' +
    routes +
    '</nav>' +
    '<article class="course-detail"><div class="course-plate"><div class="course-map">' +
    courseMap(info) +
    '</div><span class="map-north">▲ N</span><span class="map-scale">' +
    (info.officialLength
      ? (info.officialLength / 1000).toFixed(3)
      : (info.length / 1000).toFixed(2)) +
    ' <small>km</small></span></div>' +
    '<div class="course-brief"><div class="course-detail-title"><div><p>' +
    html(stageTitle(level)) +
    '</p><h2>' +
    html(info.name) +
    '</h2></div><button class="course-info" data-map aria-label="查看赛道地图与资料"><i data-i="map"></i>地图资料</button></div>' +
    '<p class="course-stops"><b>起</b>' +
    html(info.start) +
    '<b>终</b>' +
    html(info.end) +
    '</p>' +
    '<div class="round-list" aria-label="选择关卡">' +
    heats +
    '</div>' +
    '<div class="course-enter"><div><span>对手直线目标</span><strong>' +
    Math.round(rivals[0].rival.speed) +
    '–' +
    Math.round(rivals[2].rival.speed) +
    ' <small>km/h</small></strong></div>' +
    '<button class="primary" data-launch-level><i data-i="flag"></i>进入比赛</button></div>' +
    '<div class="opponent-note">对阵 ' +
    rivals.map((c) => html(c.title)).join(' · ') +
    (stat ? '　本站最佳 ' + fmt(stat.time, true) : '') +
    '</div></div></article></div>');
  icons(root);
  root.querySelector('.division-list').scrollLeft = oldTierScroll;
  const courseList = root.querySelector('.course-list');
  if (courseList) courseList.scrollLeft = oldRouteScroll;
  if (oldFocus)
    root
      .querySelector('[data-' + oldFocus + '][aria-pressed="true"]')
      ?.focus({ preventScroll: true });
  // Scroll within the two horizontal pickers without moving the document.
  for (const selector of ['.division-list', '.course-list']) {
    const bar = root.querySelector(selector),
      active = bar?.querySelector('[aria-pressed="true"]');
    if (!active || bar.scrollWidth <= bar.clientWidth) continue;
    const offset = active.getBoundingClientRect().left - bar.getBoundingClientRect().left;
    if (offset < 0 || offset + active.offsetWidth > bar.clientWidth)
      bar.scrollLeft += offset - (bar.clientWidth - active.offsetWidth) / 2;
  }
}
