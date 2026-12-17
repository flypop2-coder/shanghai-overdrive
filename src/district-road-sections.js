import {centuryAxis} from './century-axes.js';
import {huayuanArms} from './huayuan-junction.js';
import xiangyang from '../tools/surveys/huashan-frontages.json' with {type:'json'};
import hengfu from '../tools/surveys/hengfu-streets.json' with { type: 'json' };
import survey from '../tools/surveys/district-road-sections.json' with { type: 'json' };

// All offsets and lane counts use the original OSM way direction. A bidirectional
// shared single-lane street has one paved lane usable in either direction.
const profiles = survey.profiles.map(([dm,forward,opposing,left,right,center,flags]) => ({
  width:dm/10, forward, opposing, leftMargin:left/10, rightMargin:right/10,
  center, shared:Boolean(flags & 1), markings:Boolean(flags & 2),
}));

export function districtStreetSection(way, cycleMargins) {
  // Westbound People's Road. The earlier four-lane estimate also
  // counted the independently modelled Henan South Road exit.
  if(way===71310752)return {width:7.3,forward:2,opposing:0,leftMargin:.3,rightMargin:.3,center:0,shared:false,markings:true};
  // Beyond the tunnel gore the pair of frontage lanes joins the pair
  // from the tunnel at the stop bar before Pucheng Road.
  if(way===1123874583)return {width:13.6,forward:4,opposing:0,leftMargin:.3,rightMargin:.3,center:0,shared:false,markings:true};
  const historic = hengfu.sections[way];
  if (historic) return historic;
  const index = survey.ways[way];
  const section = profiles[index];
  if (!section) return null;
  const flare=huayuanArms[way];
  if(flare?.approach)return {...section,approach:flare.approach,flareWidth:flare.width};
  const approach=survey.turnApproaches?.[way];
  if (approach) return {...section,approach};
  const band=survey.rangeMargins?.[way];
  if (band) return {...section,rangeMargins:band};
  if (cycleMargins) {
    const basis = survey.basis[survey.profiles[index][7]];
    if (basis !== 'observed' && basis !== 'course')
      return {...section, leftMargin:cycleMargins[0]/10, rightMargin:cycleMargins[1]/10};
  }
  return section;
}

// Two surveyed sections on a single approach can have the same motor lanes
// and very different paved shoulders. Interpolate the two observed margins
// independently of the road width, including where the approach narrows.
export function marginsAtWidth(section,width) {
  const [maximum,left,right]=section.rangeMargins;
  const t=Math.max(0,Math.min(1,(width-section.width)/(maximum/10-section.width)));
  return [section.leftMargin+t*(left/10-section.leftMargin),section.rightMargin+t*(right/10-section.rightMargin)];
}

// Two municipal maintenance sections share the same OSM way as the narrower
// southern blocks. Only the carriageway north of Middle Fuxing Road is 9.2 m.
export function xiangyangSectionWidth(way, z, fallback) {
  if (way !== xiangyang.way || z < xiangyang.north[2]-.3 || z > xiangyang.south[2]+.3) return fallback;
  return xiangyang.pavementWidth;
}

// Municipal width changes follow the block boundary on the same mapped way.
// The axis is monotone over the original survey, so a clipped or reversed
// fragment can sample its width without its neighbour being loaded.
export function streetWidthAt(way, [x,z], fallback) {
  const range = survey.widthRanges?.[way];
  const flare=huayuanArms[way];
  if(flare?.approach)return fallback+(flare.width-fallback)*approachFraction(flare.approach,x,z);
  if (!range) return xiangyangSectionWidth(way,z,fallback);
  const [axis, knots] = range, at = (axis === 0 ? x : z) * 10;
  let i = 1;
  while (i < knots.length && knots[i][0] < at) i++;
  if (i === knots.length) return knots[i-1][1]/10;
  const [a,w] = knots[i-1], [b,v] = knots[i];
  const t = Math.min(1,Math.max(0,(at-a)/(b-a || 1)));
  return (w+(v-w)*t)/10;
}

// The turn pockets are ordinary lane paint with fixed operating directions.
export function approachFraction(approach,x,z) {
  const [axis,start,end]=approach, value=(axis===0 ? x : z)*10;
  return Math.max(0,Math.min(1,(value-start)/(end-start)));
}

export function surveyedRoadPoints(way,points) {
  const surveyed=centuryAxis(way,points);
  if(surveyed)points=surveyed;
  const range = survey.widthRanges?.[way];
  const approach=huayuanArms[way]?.approach ?? survey.turnApproaches?.[way];
  if (!range && !approach && way !== xiangyang.way) return surveyed;
  const axis = range?.[0] ?? approach?.[0] ?? 1;
  const cuts = range ? range[1].slice(1,-1).map(row=>row[0]/10) :
    approach ? [approach[1]/10,approach[2]/10].sort((a,b)=>a-b) : [xiangyang.south[2],xiangyang.south[2]+4];
  const expanded=[points[0]];
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i];
    // Add the end of the transition before joining normals. Otherwise a very
    // long source segment can spread the taper across an entire block.
    const stops=a[axis]>b[axis] ? [...cuts].reverse() : cuts;
    for (const cut of stops) {
      const t=(cut-a[axis])/(b[axis]-a[axis]);
      if(t>0 && t<1) expanded.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
    expanded.push(b);
  }
  return expanded;
}
