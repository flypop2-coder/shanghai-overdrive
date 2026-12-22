import {dockHeights} from './fucheng-site.js';
import elevations from './lujiazui-elevations.json' with {type:'json'};
import {bankEastTop,bankTop,bankRetailTop,annexTop,bricsTop,taipingTop} from './x3-site.js';
import {energyBase,financeBase,energySkirt,financeSkirt} from './dongcheng-site.js';
import {northWing,southWing,hangId,hangTip,hangSkirt} from './yincheng-site.js';
import {aziaId,aziaTop,goldId,goldTop} from './dongyuan-site.js';
import {kempId,kempHeight,rampId} from './ring-north-site.js';
import {towerHeight,towerId,stationId,stageId} from './river-culture-sites.js';
import {floatingCourt} from './century-site.js';
import corridor from '../tools/surveys/century-corridor.json' with {type:'json'};
import {pudongStore} from './ifc-site.js';
import { nanjingBuildingRow } from './nanjing-building-survey.js';
import { squareBuildingRow } from './peoples-square-architecture.js';
import survey from './drivable-clearance.json' with {type:'json'};
import district from './district-clearance.json' with {type:'json'};
import subsurface from '../tools/surveys/subsurface-building-sites.json' with {type:'json'};

const key = (x,z) => Math.round(x*100)+','+Math.round(z*100);
// Only apply these corrections to the original footprints. Other survey
// corrections include split roofs and custom landmarks with separate rules.
const revisedTowers = new Map([
  1573409046,1573409047,1573409048,153273252,957643179,281580982,164971463,499430063,
].map(id => [id,elevations['w'+id]]));
const avenueTrees=new Map(corridor.moved.map(([x,z,a,b,w])=>[key(x,z),[a,b,w]]));
const affected = new Set(Object.keys(survey.shells).map(id=>Number(id.split('/')[0])));
const districtIds = new Set(Object.keys(district.shells).map(k=>Number(k.split('/')[0])));
const shapeKey = (id,ring) => id+'/'+key(...ring[0])+'/'+ring.length;

const ambiguous = new Set(Object.keys(district.shells).filter(k=>k.includes('#')).map(k=>k.split('#')[0]));
function districtPatch(id,ring,holes) {
  const base = shapeKey(id,ring);
  if (!ambiguous.has(base)) return district.shells[base];
  const outline = [ring,...holes].map(loop=>loop.map(p=>key(...p)).join(';')).join('|');
  return district.shells[base+'#'+outline];
}

export function hasStreetSoffit(id,ring,base,holes=[]) {
  return base>=2.7 && districtIds.has(id) && Boolean(districtPatch(id,ring,holes)?.[0]);
}

function registeredShopWalls(source, ring, shops) {
  const walls=[];
  for (let i=0;i<ring.length;i++) {
    const edge=[ring[i],ring[(i+1)%ring.length]];
    if (shops.some(index=>{
      const a=source[index], b=source[(index+1)%source.length];
      if (!a || !b) return false;
      const x=b[0]-a[0], z=b[1]-a[1], len=Math.hypot(x,z);
      if (len<.015) return false;
      return edge.every(p=>{
        const dx=p[0]-a[0], dz=p[1]-a[1], along=(dx*x+dz*z)/len;
        return along>=-.025 && along<=len+.025 && Math.abs(dx*z-dz*x)/len<.025;
      });
    })) walls.push(i);
  }
  return walls;
}

function districtBuilding(row,ringIndex,floorIndex) {
  const id=row[5];
  if (row[floorIndex]>=2.36 || !districtIds.has(id)) return [row];
  const outer=row[ringIndex], patch=districtPatch(id,outer,row[4]);
  if (!patch) return [row];
  const [covered,components]=patch;
  const reference=[...outer,...row[4].flat()];
  const [x,z]=outer[0];
  const ceiling=Math.max(2.75,Math.min(4.55,row[0]-.35));
  const fitted=components.map(loops=>{
    const [ring,...holes]=loops.map(loop=>loop.map(p=>Array.isArray(p)
      ? [x+p[0]/100,z+p[1]/100] : reference[p]));
    const r=row.slice();
    r[ringIndex]=ring; r[4]=holes;
    const tagIndex=ringIndex===1 ? 6 : 7, tags=row[tagIndex];
    if (tags?.shopWalls?.length) {
      r[tagIndex]={...tags,shopWalls:registeredShopWalls(outer,ring,tags.shopWalls)};
    }
    if (covered) r[0]=ceiling;
    return r;
  });
  if (covered) {
    // A mapped station, canopy or passage retains its full roof. Ground
    // masses beside the actual street continue to support that upper floor.
    const upper=row.slice();
    upper[floorIndex]=ceiling;
    upper[0]=Math.max(row[0],ceiling+.35);
    fitted.push(upper);
  }
  return fitted;
}

// The native and streamed city formats place footprint and base in opposite
// columns. Use the same outlines for rendering, acoustic walls and walk surfaces.
export function streetBuildingRows(rows,tile=false) {
  const ringIndex=tile ? 1 : 2, floorIndex=tile ? 2 : 1;
  return rows.flatMap(original=>{
    let row=squareBuildingRow(nanjingBuildingRow(original));
    const id=row[5];
    const revision=revisedTowers.get(id);
    if(revision){
      row=row.slice();
      row[0]=revision.h;
      if(revision.base!=null)row[floorIndex]=revision.base;
    }
    // The entire court is tagged as the underground store in both surveys.
    if(id===pudongStore)return [];
    if(dockHeights[id])row=[dockHeights[id],...row.slice(1)];
    if(id===135635393)row=[taipingTop,...row.slice(1)];
    if(id===375966620)row=[bricsTop,...row.slice(1)];
    if(id===446935274||id===525374011)row=[bankTop,...row.slice(1)];
    if(id===525374010)row=[bankEastTop+4.7,...row.slice(1)];
    if(id===964446750)row=[bankRetailTop,...row.slice(1)];
    if(id===964446742)row=[annexTop,...row.slice(1)];
    if(id===165166878)row=[85,...row.slice(1)];
    if(id===964446779)row=[4.64,...row.slice(1)];
    // These heights also apply during streaming, on distant flights and
    // when the detailed landmarks are outside the active neighbourhood.
    if(id===energyBase)row=[energySkirt,...row.slice(1)];
    if(id===financeBase)row=[financeSkirt,...row.slice(1)];
    // These two low volumes inherited the full height of the Hang Seng
    // tower. Keep them low even in the distant-flight and street formats.
    if(id===northWing||id===southWing)row=[hangSkirt,...row.slice(1)];
    if(id===hangId)row=[hangTip,...row.slice(1)];
    if(id===aziaId)row=[aziaTop,...row.slice(1)];
    if(id===goldId)row=[goldTop,...row.slice(1)];
    if(id===rampId)row=[3.75,...row.slice(1)];
    if(id===kempId)row=[kempHeight,...row.slice(1)];
    if(id===towerId)row=[towerHeight,...row.slice(1)];
    if(id===stageId)row=[23.85,...row.slice(1)];
    if(id===stationId)row=[7.13,...row.slice(1)];
    if(id===164959115||id===164959123)row=[6.19,...row.slice(1)];
    // Keep the surveyed court collision footprint under the two-storey eaves.
    if(id===floatingCourt)row=[12.34,...row.slice(1)];
    const site = subsurface.sites[id];
    if (site) {
      // These OSM outlines cover a whole underground structure. Individual
      // entrances, the airport halls and the separately mapped shop keep their IDs.
      return site.aboveGround.flatMap(({id,height,rings,roof})=>{
        const [ring,...holes]=rings;
        const tags={use:'office',roof:'flat',roofTint:roof};
        const building=tile ? [height,ring,0,0,holes,id,tags] : [height,0,ring,0,holes,id,0,tags];
        return districtBuilding(building,ringIndex,floorIndex);
      });
    }
    const minimum=survey.floors[id];
    if (minimum!=null && row[floorIndex]<minimum) {
      row=row.slice();
      row[floorIndex]=minimum;
    }
    const corrected=affected.has(id) && survey.shells[shapeKey(id,row[ringIndex])];
    if (!corrected) return districtBuilding(row,ringIndex,floorIndex);
    return corrected.flatMap(([ring,...holes])=>{
      const copy=row.slice();
      copy[ringIndex]=ring;
      copy[4]=holes;
      return districtBuilding(copy,ringIndex,floorIndex);
    });
  });
}

export function streetTrees(rows) {
  return rows.flatMap(row=>{
    const position=key(row[0],row[1]);
    const avenue=avenueTrees.get(position);
    if(avenue)return [[avenue[0],avenue[1],row[2],avenue[2],...row.slice(4)]];
    // A canopy maximum overhangs the footpath on the east of the
    // BRICS tower. Its trunk belongs on the planted side of the bend.
    if(position==='32550,-98210')return [[325.14,-988.37,...row.slice(2)]];
    if(position==='15750,-112630')return [[137.37,-1133.48,...row.slice(2)]];
    // Place the bole on the pavement east of the Pucheng exit. The
    // original low branch hung into the northbound vehicle envelope.
    if(position==='85050,-109130')return [[852.24,-1091.3,...row.slice(2)]];
    // Keep the lower limbs behind the eastbound kerb by Pudong South.
    if(position==='117810,-111230')return [[1177.93,-1111.87,row[2],Math.min(5.62,row[3]),row[4]]];
    if(position==='109970,-113190')return [[1099.17,-1130.39,...row.slice(2)]];
    const point=district.trees[position];
    if (point===null) return [];
    const adjusted=point ?? survey.trees[position];
    return [adjusted ? [...adjusted,...row.slice(2)] : row];
  });
}

export function fixtureOffset(road,kind,x,z) {
  const id=road+'/'+kind+'/'+key(x,z);
  return district.fixtures[id] ?? survey.fixtures?.[id];
}

export function streetBarriers(rows) {
  return rows.flatMap(row=>{
    const [kind,points] = row;
    const courseParts = survey.fences[shapeKey(kind,points)] ?? [points];
    return courseParts.flatMap(part=>{
      const local = row[3]===0 && district.fences?.[shapeKey(kind,part)];
      if (!local && part===points) return [row];
      return (local || [part]).map(line=>[kind,line,...row.slice(2)]);
    });
  });
}
