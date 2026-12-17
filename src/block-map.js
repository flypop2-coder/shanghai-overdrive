import {willow,willowTrees} from './willow-site.js';
import {centralMedian,frontageIsland,forkFootprint} from './century-fork.js';
import {dockLabels,fuchengPaths} from './fucheng-site.js';
import {changzhiMap,replacedChangzhi,coarseLawn} from './changzhi-map.js';
import {starHull} from './star-of-pu.js';
import {bankWays,bankApproach,fuduAccess,spiralLawn,fuduDeck,terracePath,
  southernRun,walkLoop,riverLoop,track,trackSection} from './dongchang-layout.js';
import {dividedBeds,fuchengTrees} from './fucheng-streetscape.js';
import {avenueWalks,yinchengBeds} from './dongchang-walks.js';
import {internalApproaches,x3Labels,ninthExits,ninthWalk,throughWalk} from './x3-site.js';
import {pocketPaths,southFootpaths} from './x3-walks.js';
import {x3Trees} from './x3-trees.js';
import {gardenBeds,roadsideBeds} from './x3-lawns.js';
import {mallLabels,mallWays,ifcPlot,turningCentre,turningLoop,southRoof,southPaths,southBeds,gardenWalk,oldLawn} from './ifc-precinct.js';
import ifcTrees from '../tools/surveys/ifc-crowns.json' with {type:'json'};
import {approachTrees} from './approach-trees.js';
import {passageCourts,passageWays} from './financial-passage.js';
import {podiumPaths,plazaLabels,outline,plots} from './tower-sites.js';
import passageTrees from '../tools/surveys/passage-groves.json' with {type:'json'};
import towerTrees from '../tools/surveys/tower-groves.json' with {type:'json'};
import dongchengTrees from '../tools/surveys/dongcheng-crowns.json' with {type:'json'};
import {energyId,dongchengLabels,walkLines} from './dongcheng-site.js';
import eastTrees from '../tools/surveys/yincheng-crowns.json' with {type:'json'};
import {oneId,eastLabels,eastPaths} from './yincheng-site.js';
import dongyuanTrees from '../tools/surveys/dongyuan-crowns.json' with {type:'json'};
import {aziaId,innerLabels,innerPaths} from './dongyuan-site.js';
import {ringLabels,ringTrees,walks,pavement,stationApproach,foxId} from './ring-north-site.js';
import wangTrees from '../tools/surveys/wangjiang-crowns.json' with {type:'json'};
import {aiaFoot,galleryWings,theatreFoot,ridePath,jogPath,bankPath,stationWalk,theatreWalk,gongpingFoot,gongpingRoad,riverTrees,gongpingTrees,towerId,stageId,stationId} from './river-culture-sites.js';
import {sailPath,approaches,bridgeRuns,cycleAccess,quayWalk,gongping,taitong} from './taigong-site.js';
import ferryTrees from '../tools/surveys/taigong-crowns.json' with {type:'json'};
import {green as central,quay,terminalBody,eastArm,northArm,matrixOutline} from './park-sites.js';
import {centuryDeck,stationExits} from './century-site.js';
import {parkSurvey} from './north-bund-park-site.js';
import {stoneTrail,stroll,riverTrail,seeds,gateAccess} from './dishui-site.js';
import grove from '../tools/surveys/dishui-crowns.json' with {type:'json'};
import {courtRim,front,plazaCenter,plazaAt,courtRadius,stairRadius,stairHalf,arcAt} from './ifc-site.js';
import {parkPaths,parkTrees} from './zhiyang-site.js';
import {withPearlTrees,pearlWalks,pearlWay,islandCenter} from './pearl-site.js';
import {portBridge,portPath,towerPath,terraceStairs,runLine,tower} from './pujiang-sites.js';
import { cityJSON, loadCityTile } from './city-network.js';
import { blockSurvey, extraBlock, blockNames } from './modern-blocks.js';
import { intersects, trace, viewBounds } from './street-atlas.js';
import { gardenBridges, pondXZ, teaHouseId } from './yuyuan-site.js';
import { streetBuildingRows } from './drivable-clearance.js';

function contour(path,ring){
  trace(path,ring);
  path.closePath();
}
function area(ring){
  let a=0;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)a+=ring[j][0]*ring[i][1]-ring[i][0]*ring[j][1];
  return a/2;
}
function addPolygon(path,ring,holes){
  // Nonzero winding unites overlapping building parts, while inner rings
  // still cut out real courtyards. Source windings vary across datasets.
  contour(path,area(ring)>0?ring:ring.slice().reverse());
  for(const hole of holes)contour(path,area(hole)<0?hole:hole.slice().reverse());
}

export function planBlock(data,tileX,tileZ){
  const buildings=new Path2D(),green=new Path2D(),paths=new Path2D(),trees=new Path2D(),features=[];
  let ferry,works,pond;
  const cruise=tileX===-1&&tileZ===-3;
  for(const [ring,holes] of data.g)if(!cruise||!coarseLawn(ring))addPolygon(green,ring,holes);
  if(cruise){
    works=new Path2D();
    const newTrees=changzhiMap({features,block:p=>addPolygon(buildings,p,[]),site:p=>addPolygon(works,p,[]),
      trail:p=>trace(paths,p),green:p=>addPolygon(green,p,[])});
    for(const [x,z,,w]of newTrees){
      trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
    }
  }
  // The waterfront planting continues across four tiles. Do not tie
  // visibility of the trees to the passenger hall in the southern tile.
  for(const [x,z,,w] of fuchengTrees){
    if(Math.floor(x/1024)!==tileX||Math.floor(z/1024)!==tileZ)continue;
    trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
  }
  for(const {ring}of dividedBeds){
    const [x,z]=ring[0];
    if(Math.floor(x/1024)===tileX&&Math.floor(z/1024)===tileZ)addPolygon(green,ring,[]);
  }
  for(const [h,outer,,,holes,id] of streetBuildingRows(data.b,true)){
    if(replacedChangzhi.has(id))continue;
    if(id===10639412){
      addPolygon(buildings,starHull,[]);
      for(const {line} of avenueWalks)trace(paths,line);
      for(const {ring} of yinchengBeds)addPolygon(green,ring,[]);
      for(const id of fuchengPaths){
        if(![495006336,964420077,964420084,964420085,964420086,964420082].includes(id))
          trace(paths,bankWays[id]);
      }
      const curve=(path,a,b)=>Array.from({length:Math.ceil(b-a)+1},(_,i)=>path(Math.min(b,a+i)));
      for(const line of [bankApproach,fuduAccess,terracePath,
        curve(walkLoop,0,riverLoop.end),curve(southernRun,0,southernRun.end),
        curve(s=>track(s,trackSection(s).runner+1.4),44,269)])trace(paths,line);
      for(const ring of [spiralLawn,fuduDeck])addPolygon(green,ring,[]);
      for(const [name,x,z] of dockLabels)features.push({name,x,z,weight:2190,local:true});
    }
    if(id===135635393){
      for(const {path}of internalApproaches)trace(paths,path);
      for(const line of [ninthWalk,throughWalk,...pocketPaths,...southFootpaths])trace(paths,line);
      for(const bed of [...gardenBeds,...roadsideBeds])addPolygon(green,bed,[]);
      for(const e of ninthExits)addPolygon(buildings,e.outline,[]);
      for(const [name,x,z] of x3Labels)features.push({name,x,z,weight:2340,local:true});
      for(const [x,z,,w] of x3Trees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
    }
    if(id===526005642){
      for(const way of mallWays)trace(paths,ifcPlot[way]);
      for(const line of [turningLoop,gardenWalk,...southPaths])trace(paths,line);
      for(const ring of [...southBeds,oldLawn])addPolygon(green,ring,[]);
      green.moveTo(turningCentre[0]+6.35,turningCentre[1]);
      green.arc(...turningCentre,6.35,0,Math.PI*2);
      addPolygon(buildings,southRoof,[]);
      for(const [x,z,,w] of ifcTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [name,x,z] of mallLabels)features.push({name,x,z,weight:2340,local:true});
    }
    if(id===961656406){
      for(const {outline,stairs} of passageCourts){
        trace(paths,[...outline,outline[0]]);
        trace(paths,stairs.slice(0,8));
        features.push({name:'地下通道',x:stairs[0][0],z:stairs[0][1],weight:941,local:true});
      }
      for(const id of passageWays)trace(paths,plots[id]);
      for(const [x,z,,w] of passageTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      continue;
    }
    if(id===957451688){
      addPolygon(green,outline(id),[]);
      addPolygon(buildings,[[667,-1048],[734,-1069],[747,-1065],[745,-1057],[673,-1032]],[]);
      for(const line of podiumPaths)trace(paths,line);
      for(const [x,z,,w] of towerTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [name,[x,z]]of plazaLabels)features.push({name,x,z,weight:2440,local:true});
      continue;
    }
    if(id===energyId){
      for(const path of walkLines)trace(paths,path);
      for(const [x,z,,w] of dongchengTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [name,[x,z]] of dongchengLabels)features.push({name,x,z,weight:2280,local:true});
    }
    if(id===oneId){
      for(const path of eastPaths)trace(paths,path);
      for(const [x,z,,w] of eastTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [name,[x,z]] of eastLabels)features.push({name,x,z,weight:2330,local:true});
    }
    if(id===aziaId){
      for(const path of innerPaths)trace(paths,path);
      for(const [x,z,,w] of dongyuanTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [name,[x,z]] of innerLabels)features.push({name,x,z,weight:2350,local:true});
    }
    if(id===foxId){
      for(const line of [pavement,stationApproach,...walks])trace(paths,line);
      for(const [x,z,,w] of ringTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [,name,[x,z]] of ringLabels)features.push({name,x,z,weight:1870,local:true});
    }
    if(id===towerId){
      for(const ring of [aiaFoot,...galleryWings])addPolygon(buildings,ring,[]);
      features.push({name:'友邦金融中心',x:456,z:-3134,weight:2230,local:true});
      continue;
    }
    if(id===stageId){
      addPolygon(buildings,theatreFoot,[]);
      trace(paths,theatreWalk);trace(paths,gongpingFoot);
      trace(paths,gongpingRoad.path([[10,-6.1],[236,-6.1]]));
      for(const [x,z,,w] of riverTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      features.push({name:'友邦大剧院',x:466,z:-3065,weight:1960,local:true});
      continue;
    }
    if(id===stationId){
      for(const [x,z,,w] of wangTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      features.push({name:'望江驿5号',x:358,z:-2179,weight:1320,local:true});
      for(const line of [jogPath,ridePath,stationWalk,bankPath])trace(paths,line);
    }
    if(id===165168090){
      ferry=new Path2D();
      trace(ferry,[gongping.gate,...sailPath,taitong.gate]);
      features.push({name:'泰公线',x:438,z:-2443,weight:2610,local:true});
      for(const line of [...approaches,...bridgeRuns,cycleAccess,quayWalk])trace(paths,line);
      for(const [x,z,,w] of [...ferryTrees,...gongpingTrees]){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const f of [gongping,taitong]){
        const d=f.outer,s=f.sign;
        addPolygon(buildings,[f(-11,d),f(11,d),f(11,d-s*7.2),f(-11,d-s*7.2)],[]);
        if(f===gongping)addPolygon(buildings,[f(-23,-23),f(23,-23),f(23,-10),f(-23,-10)],[]);
      }
      for(const [name,x,z,weight] of [['公平路渡口',672,-2806,1700],['泰同栈渡口',495,-2247,1650],['汇之桥',547,-2241,710]])
        features.push({name,x,z,weight,local:true});
    }
    if(id===166544770||id===656626143){
      const lake=id===166544770;
      const lines=lake?Object.values(central.paths).map(row=>row[1]):[quay.runner,...quay.links,eastArm,northArm];
      for(const line of lines)trace(paths,line);
      for(const [x,z,,w] of (lake?central:quay).trees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      const marks=lake?[['陆家嘴中心绿地',533,-1650,1840],['湖畔白篷',482,-1616,920],
        ['犇腾',614,-1629,435],['回翔绿洲',565,-1539,675],['吴昌硕纪念馆',619,-1428,1140]]:
        [['魔都矩阵',-173,-2544,1390],['国客中心2号楼',-25,-2617,800]];
      for(const [name,x,z,weight] of marks)features.push({name,x,z,weight,local:true});
      if(!lake){
        for(const ring of [terminalBody,matrixOutline])addPolygon(buildings,ring,[]);
        continue;
      }
    }
    if(id===803292747)trace(paths,runLine);
    if(id===446933519){
      for(const line of [portBridge,portPath,towerPath,terraceStairs])trace(paths,line);
      buildings.moveTo(tower[0]+1.77,tower[1]);
      buildings.arc(...tower,1.77,0,Math.PI*2);
      const mark=(name,x,z,weight)=>features.push({name,x,z,weight,local:true});
      mark('国客中心海事塔',...tower,840);
      mark('虹口港步行桥',-492,-2431,460);
      mark('世界会客厅',-623,-2319,4200);
    }
    const ring=id===teaHouseId?[[-7.3,3.9],[-4.43,2.54],[3.58,2.54],[6.5,3.9],[6.5,8],
      [2.75,9.96],[2.75,16.42],[-3.6,16.42],[-3.6,9.96],[-7.3,8]].map(p=>pondXZ(...p)):outer;
    if(h<=0 || ring.length<3)continue;
    addPolygon(buildings,ring,holes);
    const weight=Math.abs(area(ring));
    if(weight<12)continue;
    const [x,z]=ring.reduce(([a,b],[u,v])=>[a+u,b+v],[0,0]);
    features.push({x:x/ring.length,z:z/ring.length,id,weight});
  }
  for(const [x,z,,w] of withPearlTrees(data.t??[],tileX,tileZ)){
    const r=Math.min(4,(w||4)/2);
    trees.moveTo(x+r,z);trees.arc(x,z,r,0,Math.PI*2);
  }
  if(tileX===0)for(const [x,z,,w] of approachTrees){
    if(Math.floor(z/1024)!==tileZ)continue;
    trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
  }
  let markedRing=false;
  for(const [,,line,,,way] of data.r){
    if(way===166128038){
      trace(paths,courtRim);
      for(const r of [courtRadius,23,29,stairRadius])trace(paths,arcAt(r,front-stairHalf,front+stairHalf,20));
      for(const side of [-1,1])trace(paths,[courtRadius,stairRadius].map(r=>plazaAt(r,front+side*stairHalf)));
      const [x,z]=plazaCenter;
      buildings.moveTo(x+5,z);buildings.arc(x,z,5,0,2*Math.PI);
      features.push({name:'Apple 浦东',x,z,weight:850,local:true});
    }
    if(way===966476599&&line.some(p=>p[0]>60)){
      for(const path of [stoneTrail,stroll,riverTrail,gateAccess])trace(paths,path);
      for(const [x,z,,w] of grove){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      for(const [x,z,a,b,,theta] of seeds){
        buildings.moveTo(x+a*Math.cos(theta),z+a*Math.sin(theta));
        buildings.ellipse(x,z,a,b,theta,0,Math.PI*2);
      }
      features.push({name:'滴水园',x:71,z:-2677,weight:990,local:true},
        {name:'音乐之门',x:46,z:-2734,weight:1370,local:true});
    }
    if(way===474081073){
      for(const path of parkPaths)trace(paths,path);
      for(const [x,z,,w] of parkTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      features.push({name:'置阳滨江绿地',x:502,z:-2783,weight:1920,local:true},
        {name:'西港池浮桥',x:820,z:-2846,weight:820,local:true});
    }
    if(way===165592613){
      pond=new Path2D();
      contour(pond,willow.pond);
      contour(green,forkFootprint(centralMedian));
      contour(green,forkFootprint(frontageIsland));
      for(const line of [willow.bridge,...willow.links])trace(paths,line);
      for(const [x,z,,w]of willowTrees){
        trees.moveTo(x+w/2,z);trees.arc(x,z,w/2,0,Math.PI*2);
      }
      features.push({name:'世纪大道柳园',x:706,z:-1336,weight:2250,local:true});
    }
    if(way===104439072){
      contour(paths,centuryDeck);
      for(const [name,x,z,weight] of [['东方浮庭',160,-1611,1580],['世纪天桥',303,-1501,1870],['陆家嘴站',221,-1535,1230]])
        features.push({name,x,z,weight,local:true});
      for(const [n,x,z] of stationExits)features.push({name:n+'号口',x,z,weight:104,local:true});
    }
    if(way===761660742){
      for(const path of Object.values(parkSurvey.paths))trace(paths,path);
      trace(paths,parkSurvey.bridge);
      buildings.moveTo(-243.67,-2520.5);buildings.arc(-246.8,-2520.5,3.13,0,Math.PI*2);
      features.push({name:'彩虹桥',x:-244.9,z:-2549.6,weight:1540,local:true},
        {name:'云影园',x:-246.8,z:-2520.5,weight:860,local:true});
    }
    if(way===pearlWay&&!markedRing&&line.some(p=>p[0]>20)){
      markedRing=true;
      const [x,z]=islandCenter;
      green.moveTo(x+24.92,z);green.arc(x,z,24.92,0,Math.PI*2);
      features.push({name:'明珠环',x,z,weight:1450,local:true});
    }
    if(pearlWalks.has(way))trace(paths,line);
    if(gardenBridges.has(way)||[1117743235,1117743238,966464276].includes(way))trace(paths,line);
  }
  return {buildings,green,paths,trees,features,ferry,works,pond};
}

// Only fetch the close-up layer while the full map is open. A building may
// straddle tile boundaries, so use the actual envelope of each owning tile.
export class BlockMap {
  constructor(changed){
    this.changed=changed;
    this.cache=new Map();
    this.pending=new Set();
    this.failed=new Map();
    this.wanted=[];
  }
  visible(view,w,h){
    if(view.scale<.48 || this.closed){this.wanted=[];return null;}
    if(!this.index){
      if(!this.loading && !(this.retryAt>Date.now())){
        this.loading=Promise.all([cityJSON('tiles/index.json'),blockSurvey()]).then(([index,blocks])=>{
          if(this.closed)return;
          this.index=index;this.blocks=blocks;
          this.changed();
        }).catch(()=>{this.retryAt=Date.now()+10000;}).finally(()=>{this.loading=null;});
        blockNames().then(names=>{if(!this.closed){this.names=names;this.changed();}}).catch(()=>{});
      }
      return null;
    }
    const bounds=viewBounds(view,w,h);
    this.wanted=[];
    for(const [x,z,l,t,r,b] of this.blocks.bounds){
      if(!intersects(bounds,[l,t,r,b]))continue;
      this.wanted.push({x,z,key:x+'_'+z,d:Math.hypot(view.x-(l+r)/2,view.z-(t+b)/2)});
    }
    this.wanted.sort((a,b)=>a.d-b.d);
    this.wanted.length=Math.min(this.wanted.length,42);
    const tiles=[];
    for(const {key} of this.wanted){
      const tile=this.cache.get(key);
      if(tile){this.cache.delete(key);this.cache.set(key,tile);tiles.push(tile);}
    }
    this.pump();
    return {tiles,names:this.names};
  }
  pump(){
    if(this.closed)return;
    for(const {x,z,key} of this.wanted){
      if(this.pending.size>=3)break;
      if(this.pending.has(key)||this.cache.has(key)||this.failed.get(key)>Date.now())continue;
      this.pending.add(key);
      const source=this.blocks.byKey.has(key)?extraBlock(x,z,true):loadCityTile(this.index,x,z);
      source.then(data=>{
        if(this.closed||!this.wanted.some(tile=>tile.key===key))return;
        this.cache.set(key,planBlock(data,x,z));
        if(this.cache.size>48)this.cache.delete(this.cache.keys().next().value);
      }).catch(()=>this.failed.set(key,Date.now()+10000)).finally(()=>{
        this.pending.delete(key);
        if(!this.closed){this.pump();this.changed();}
      });
    }
  }
  suspend(){this.wanted=[];}
  close(){this.closed=true;this.suspend();this.cache.clear();this.names=null;}
}

export function drawBlocks(c,blocks,scale,tiles){
  c.fillStyle='#24473f';
  for(const t of blocks?.tiles??[])c.fill(t.green);
  c.fillStyle='#245364';
  for(const tile of tiles)c.fill(tile.water,'evenodd');
  for(const t of blocks?.tiles??[])if(t.pond)c.fill(t.pond);
  if(!blocks)return;
  c.save();

  if(scale>=1.45){
    c.fillStyle='#346052';
    for(const t of blocks.tiles)c.fill(t.trees);
  }
  c.fillStyle='#34474e';c.strokeStyle='#4f666c';
  c.lineWidth=.72/scale;
  for(const t of blocks.tiles){
    c.fill(t.buildings);
    if(scale>=.82)c.stroke(t.buildings);
  }
  for(const t of blocks.tiles)if(t.works){
    c.fillStyle='#504940';c.strokeStyle='#b8996c';
    c.lineWidth=1.13/scale;
    c.setLineDash([4/scale,3/scale]);
    c.fill(t.works);c.stroke(t.works);
  }
  c.restore();
}
export function gardenWalks(c,blocks,scale){
  if(!blocks)return;
  c.save();
  c.strokeStyle='#ceaf83';c.lineWidth=Math.max(2.1/scale,2.12);
  for(const tile of blocks.tiles)c.stroke(tile.paths);
  for(const tile of blocks.tiles)if(tile.ferry){
    c.strokeStyle='#92e0eb';c.lineWidth=1.9/scale;
    c.setLineDash([6/scale,5/scale]);c.stroke(tile.ferry);
    c.setLineDash([]);
    for(const {gate} of [gongping,taitong]){
      c.beginPath();c.arc(...gate,3.2/scale,0,2*Math.PI);
      c.fillStyle='#163b4b';c.fill();c.stroke();
    }
  }
  c.restore();
}

export function labelBlocks(c,blocks,view,w,h,occupied){
  if(!blocks?.names)return;
  const candidates=[],used=new Set();
  for(const tile of blocks.tiles)for(const f of tile.features){
    const x=w/2+(f.x-view.x)*view.scale,y=h/2+(f.z-view.z)*view.scale;
    if(x<0||x>w||y<0||y>h)continue;
    const name=f.name??blocks.names[f.id];
    if(!name || name.length>24 || f.weight*view.scale**2<235)continue;
    candidates.push({name,x,y,area:f.weight,priority:f.local||f.id===teaHouseId||f.id===803292747});
  }
  c.save();
  c.textAlign='center';c.textBaseline='middle';
  c.font='500 12px system-ui,sans-serif';c.lineWidth=3;
  c.strokeStyle='#1c3036';c.fillStyle='#b2cacc';
  for(const {name,x,y,priority} of candidates.sort((a,b)=>Number(b.priority)-Number(a.priority)||b.area-a.area)){
    if(used.has(name))continue;
    const width=c.measureText(name).width/2+6;
    // Allow a second baseline along the rear hall if the bridge label
    // crosses the small frontage of the tea house.
    for(const dy of priority?[0,14,22]:[0]){
      const box=[x-width,y+dy-10,x+width,y+dy+10];
      if(box[0]<3||box[2]>w-3||box[1]<4||box[3]>h-4||occupied.some(other=>intersects(box,other)))continue;
      c.strokeText(name,x,y+dy);c.fillText(name,x,y+dy);
      occupied.push(box);used.add(name);
      break;
    }
    if(used.size>=Math.ceil(w*h/10500))break;
  }
  c.restore();
}
