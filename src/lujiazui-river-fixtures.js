import * as T from 'three';

// The media addresses belong to the building. A course, a streamed city tile
// and the view from the opposite bank see the same installation and programme.
export const fixtureIds = {
  aurora: 1,
  citi: 2,
  riverHotel: 3,
  grandHotel: 4,
  mirae: 5,
  customs: 6,
  ifc: 7,
};

const mediaFronts = new WeakMap();
export function mediaFront(ring, bearing, halfAngle, side) {
  let fronts = mediaFronts.get(ring);
  if (!fronts) mediaFronts.set(ring, (fronts = new Map()));
  const key = bearing + '/' + halfAngle;
  if (fronts.has(key)) return fronts.get(key);
  const angle = bearing * Math.PI / 180;
  const bx = Math.sin(angle), bz = -Math.cos(angle);
  const cutoff = Math.cos(halfAngle * Math.PI / 180);
  const edges = ring.map(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    const length = Math.hypot(u - x, v - z);
    return { length, front: length > .01 && side * ((z - v) * bx + (u - x) * bz) >= length * cutoff };
  });
  const coords = Array(ring.length).fill(null);
  // Unwrap each continuous river-facing run, including arcs crossing vertex 0.
  for (let i = 0; i < edges.length; i++) {
    if (!edges[i].front || edges[(i + edges.length - 1) % edges.length].front) continue;
    let j = i, width = 0;
    const run = [];
    do {
      run.push(j);
      width += edges[j].length;
      j = (j + 1) % edges.length;
    } while (j !== i && edges[j].front);
    // Increasing u goes right for an observer standing across the river.
    const direction = Math.sign(bz * (ring[j][0] - ring[i][0]) - bx * (ring[j][1] - ring[i][1])) || 1;
    let offset = -width / 2;
    for (const k of run) {
      coords[k] = [direction * offset, direction * (offset + edges[k].length)];
      offset += edges[k].length;
    }
  }
  fronts.set(key, coords);
  return coords;
}

// Original programme lettering and the two rooftop wordmarks share a
// mipmapped atlas. There is no font download, animation upload or screen mesh.
let titles;
export function riverTitles() {
  if (titles || typeof document === 'undefined') return titles ?? null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 512, 256);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.globalCompositeOperation = 'lighter';
  const title = (text, x, y, font, width, ink = '#f00') => {
    ctx.fillStyle = ink;
    ctx.font = font;
    ctx.fillText(text, x, y, width);
  };
  const chinese = '700 100px "PingFang SC","Microsoft YaHei",sans-serif';
  title('上海', 128, 114, chinese, 205);
  title('S H A N G H A I', 128, 175, '600 19px Arial,sans-serif', 177);
  title('浦江', 128, 114, chinese, 205, '#0f0');
  title('H U A N G P U', 128, 175, '600 19px Arial,sans-serif', 177, '#0f0');
  title('申城', 128, 114, chinese, 205, '#00f');
  title('S H A N G H A I', 128, 175, '600 19px Arial,sans-serif', 177, '#00f');
  title('浦', 320, 75, chinese, 100, '#00f');
  title('江', 320, 176, chinese, 100, '#00f');
  title('I', 320, 37, 'bold 64px Arial,sans-serif', 64);
  ctx.fillStyle = '#0f0';
  ctx.beginPath();
  ctx.moveTo(320, 134);
  ctx.bezierCurveTo(307, 120, 277, 103, 281, 86);
  ctx.bezierCurveTo(285, 64, 313, 67, 320, 82);
  ctx.bezierCurveTo(332, 63, 360, 66, 360, 91);
  ctx.bezierCurveTo(359, 106, 334, 125, 320, 134);
  ctx.fill();
  title('S', 320, 164, 'bold 57px Arial,sans-serif', 89);
  title('H', 320, 221, 'bold 57px Arial,sans-serif', 89);
  title('citi', 448, 68, 'bold 80px Arial,sans-serif', 114);
  ctx.strokeStyle = '#0f0';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(430, 38);
  ctx.quadraticCurveTo(458, 12, 486, 38);
  ctx.stroke();
  title('MIRAE ASSET', 448, 184, 'bold 20px Arial,sans-serif', 119);
  titles = new T.CanvasTexture(canvas);
  titles.name = '浦江 · 媒体幕墙字模';
  return titles;
}

export const fixtureFunctions = `
  uniform sampler2D riverTitlesMap;
  float wallRect(vec2 uv) {
    vec2 aa = clamp(fwidth(uv)*.60,.0008,.12);
    vec2 edges = smoothstep(-aa,aa,min(uv,1.-uv));
    return edges.x*edges.y;
  }
  vec3 lettering(vec2 uv, vec4 rect) {
    return texture2D(riverTitlesMap, mix(rect.xy, rect.zw, clamp(uv,0.,1.))).rgb;
  }
  // A row of ledge-mounted projectors. Each reflected pool widens and weakens
  // as it travels up the masonry between the windows.
  float upLight(float across, float height, float spacing, float ledge, float reach) {
    float h = (height-ledge)/reach;
    float spread = .055+.26*clamp(h,0.,1.);
    float lateral = abs(fract(across/spacing+.5)-.5)/spread;
    return exp(-lateral*lateral)*smoothstep(-.03,.05,h)*(1.-smoothstep(.05,1.12,h));
  }
  vec3 riverScreen(vec2 uv, float citi, float floorCoord) {
    float tick = showAngle();
    float wave = .5+.5*sin(uv.x*4.-uv.y*5.+tick*2.);
    vec3 theme = riverColour(.17+.55*wave);
    float ripple = abs(fract(uv.y*1.5-.14*sin(uv.x*5.+tick)-tick*.16)-.5);
    float art = mediaArtwork(uv,1.-smoothstep(.025,.11,ripple));
    vec3 program = theme*(.09+.30*wave+.94*art);
    float gold=smoothstep(18.,23.,lujiazuiShowTime)*(1.-smoothstep(42.,47.,lujiazuiShowTime));
    float red=smoothstep(42.,47.,lujiazuiShowTime)*(1.-smoothstep(65.,71.,lujiazuiShowTime));
    if (citi>.5) {
      vec3 marks = lettering(uv,vec4(.501,.002,.748,.998));
      vec3 type = mix(vec3(.06,1.5,2.6),vec3(.42,1.7,.35),1.-smoothstep(.17,.73,uv.y));
      type = mix(vec3(1.15,.13,1.95),type,smoothstep(.10,.29,uv.y));
      vec3 message = marks.r*type + marks.g*vec3(3.35,.045,.075);
      program = program*.62 + mix(message,marks.b*vec3(3.1,2.3,1.08),gold);
    } else {
      vec3 marks = lettering(uv,vec4(.001,.002,.499,.998));
      float type=marks.r*(1.-gold-red)+marks.g*gold+marks.b*red;
      program += type*vec3(2.85,2.69,2.37);
    }
    float slats = joint(floorCoord, mix(.115,.27,citi), fwidth(floorCoord));
    float led = showDots(uv*mix(vec2(250.,285.),vec2(182.,550.),citi));
    return program*(1.-mix(.23,.57,citi)*slats)*(.90+.96*led);
  }
`;

export const fixtureLighting = `
  float feature=mod(wallDetail.w,8.), fixture=floor(wallDetail.w/16.);
  float show=mod(floor(wallDetail.w/8.),2.);
  float h=wallMeters.z, rel=h/wallLayout.y;
  float crest = smoothstep(.42,.94,riverWave(riverShowPosition));
  vec3 theme = riverColour(.28+.61*crest);
  float masonry = 1.-.88*glazing;
  if (feature==1.) {
    // On IFC, widely spaced illuminated floor edges turn the actual corners.
    float period = fixture==${fixtureIds.ifc}. ? 3. : 2.;
    float course=coord.y/period, footprint=fw.y/period;
    float trim=joint(course,.10,footprint)*.37 + joint(course,.042,footprint)*2.12;
    vec3 ink=wallAccent;
    if (show>.5) ink=mix(ink,theme,.17+.25*crest);
    if (fixture==${fixtureIds.ifc}.) ink=mix(ink,vec3(1.,.71,.45),.43);
    float variation=.84+.16*sin(floor(course+.5)*1.9+seed);
    outgoingLight+=ink*trim*variation*smoothstep(.055,.11,rel);
    if (fixture==${fixtureIds.ifc}.) {
      // The newer programmable verticals remain secondary to the continuous belts.
      float column=joint(coord.x/5.,.038,fw.x/5.);
      outgoingLight+=theme*column*(.025+.37*crest)*smoothstep(.32,.75,rel);
      outgoingLight+=ink*.38*smoothstep(.92,.954,rel);
    }
  } else if (feature==2. && (fixture==${fixtureIds.aurora}. || fixture==${fixtureIds.citi}.)) {
    // Aurora's curved 57 x 63 m display begins at the upper office floors.
    // Citi's separate 43.2 x 139.6 m west screen stops below its media crown.
    float citi=fixture==${fixtureIds.citi}. ? 1. : 0.;
    vec2 uv=vec2(wallFinish.w/mix(57.,43.2,citi)+.5,
      (h-mix(wallLayout.y*.50,20.4,citi))/mix(63.,139.6,citi));
    float screen=wallRect(uv);
    if (screen>.001) outgoingLight=mix(outgoingLight,riverScreen(uv,citi,coord.y)+outgoingLight*.12,screen);
    if (fixture==${fixtureIds.aurora}.) {
      float ledge=exp(-abs(rel-.105)*100.);
      outgoingLight+=wallAccent*(ledge*.82+.22*upLight(coord.x,h,9.,17.,39.))*masonry;
    }
  } else if (feature==2.) {
    float idle=smoothstep(.20,.27,rel)*(1.-smoothstep(.84,.90,rel));
    outgoingLight=mix(outgoingLight,outgoingLight*.80+wallAccent*.013,idle);
  } else if (feature==3.) {
    float crown=smoothstep(.86,.966,rel);
    vec3 c=show>.5 ? mix(wallAccent,theme,.24+.34*crest) : wallAccent;
    outgoingLight+=crown*c*(.16+.84*apron+.16*ribs);
    if (fixture==${fixtureIds.grandHotel}.) {
      // The Grand Tower has two sloping roof planes; the warm lip sits just
      // below the glass crown, with a quieter shaft beneath it.
      outgoingLight+=vec3(.95,.75,.46)*exp(-abs(rel-.928)*97.)*1.42;
    }
  } else if (feature==4.) {
    float hotel = fixture==${fixtureIds.riverHotel}. ? 1. : 0.;
    float shoulder = mix(.80,.86,hotel)*wallLayout.y;
    float wash = upLight(coord.x,h,mix(5.5,4.,hotel),8.,38.) +
      .72*upLight(coord.x,h,mix(5.5,3.,hotel),shoulder,24.);
    vec3 warm = wallAccent*vec3(1.15,.9,.65);
    float mount=1.;
    if (fixture==${fixtureIds.riverHotel}. || fixture==${fixtureIds.customs}.) {
      float corner=1.-smoothstep(.015,.22,min(wallFinish.w,1.-wallFinish.w));
      mount=.43+.83*corner;
      float shaft=smoothstep(.11,.26,rel)*(1.-smoothstep(.76,.90,rel));
      outgoingLight*=1.-.28*(1.-corner)*masonry*shaft;
      float ledge=exp(-abs(h-shoulder)*.73)+.62*exp(-abs(rel-.972)*132.);
      outgoingLight += warm*(ledge*.85+(.09+.17*corner)*joint(coord.x/4.,.14,fw.x/4.)*masonry);
    }
    outgoingLight += warm*masonry*mount*(.064+.78*wash+.15*smoothstep(.74,.93,rel));
  } else if (feature==5.) {
    float fin=joint(coord.x/4.,.078,fw.x/4.);
    outgoingLight+=wallAccent*fin*.25;
    if (show>.5) outgoingLight+=theme*fin*(.32+.78*crest)*smoothstep(.61,.94,rel);
  } else if (feature==6.) {
    outgoingLight+=wallAccent*.032;
  }
  if (fixture==${fixtureIds.citi}. && wallFinish.w>-200.) {
    float crown=smoothstep(160.,161.5,h);
    float edge=exp(-abs(h-161.)*.48);
    vec2 logoUV=vec2(wallFinish.w/19.+.5,(h-164.)/11.);
    vec2 logo=lettering(logoUV,vec4(.751,.502,.999,.998)).rg*wallRect(logoUV);
    outgoingLight += crown*theme*(.18+.30*crest) + theme*edge*1.04;
    outgoingLight += logo.r*vec3(3.4,3.35,3.2)+logo.g*vec3(3.1,.04,.055);
  } else if (fixture==${fixtureIds.mirae}.) {
    float crown=smoothstep(.924,.942,rel)*(1.-smoothstep(.985,1.,rel));
    vec3 band=mix(vec3(1.55,.13,.27),theme,.44+.27*crest);
    float rim=exp(-abs(rel-.979)*211.)+.65*exp(-abs(rel-.938)*190.);
    outgoingLight+=band*(crown*(.25+.22*apron)+.52*rim);
    if(wallFinish.w>-200.) {
      vec2 uv=vec2(wallFinish.w/37.+.5,(h-wallLayout.y*.937)/7.7);
      outgoingLight+=lettering(uv,vec4(.751,.145,.999,.414)).r*wallRect(uv)*vec3(2.4,2.46,2.55);
    }
  }
`;
