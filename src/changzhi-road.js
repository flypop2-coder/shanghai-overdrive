import rows from '../tools/surveys/changzhi-axes.json' with {type:'json'};
import {surveyAxis} from './survey-axis.js';

// East Changzhi frontage of the cruise terminal. Stations follow each source
// way, in metres. Laterals are signed relative to that way, not the street
// midpoint. On the curved eastern block a constant-width offset would place
// the centre garden in a motor lane. Knots below were fitted to the public
// 2026 orthophoto. Hidden kerbs and tapers are interpolated.
//
// s, left kerb, right kerb, left margin, right margin, forward, opposing.
// Fractional counts grow an extra lane on the median side. Hold its unused
// portion in the margin until the lane is wide enough to take traffic.
const axes=new Map();
// Eastbound is split at a change of classification mid-block. Both
// ways share one cut plane so there is no paving wedge across a lane.
const change=surveyAxis(35422924,rows[35422924]).frame(0);
const previous=surveyAxis(1068447146,rows[1068447146]).frame(0);
function segment(way,table){
  const a=surveyAxis(way,rows[way],way===35422924?previous:null,way===1068447146?change:null);
  const lo=table[0][0],hi=Math.min(table.at(-1)[0],a.length);
  const stop=way===53672154;
  const breaks=[...new Set([...a.knots,...table.map(t=>t[0]),...(stop?platformCuts:[])])].filter(s=>s>=lo&&s<=hi).sort((a,b)=>a-b);
  const section=s=>{
    let i=0;
    while(i+2<table.length&&s>table[i+1][0])i++;
    const p=table[i],q=table[i+1],f=Math.max(0,Math.min(1,(s-p[0])/(q[0]-p[0])));
    const at=j=>p[j]+(q[j]-p[j])*f;
    const left=at(1);
    let right=at(2),rightMargin=at(4),cycle;
    if(stop&&s>243.9&&s<389.1){
      const island=Math.min(1,(s-243.9)/11.3,(389.1-s)/11.3);
      const swing=Math.min(1,(s-243.9)/21.4,(389.1-s)/21.4);
      // Shift the red track behind the boarding island. Motor centres
      // retain exactly their previous offsets as the shoulder narrows.
      const shift=(rightMargin-.325)*island;
      const center=right-.58+swing*2.394;
      cycle={offset:center,left:center-1.43,right:center+1.43,
        height:.08+.088*Math.min(1,swing*2.2),express:false};
      right-=shift;rightMargin-=shift;
    }
    let leftMargin=at(3);
    const count=at(5),opposing=p[6]??0;
    let forward=Math.floor(count+.00001);
    const fraction=count-forward;
    let laneWidths;
    if(fraction>.00001){
      const lane=(right-left-leftMargin-rightMargin)/(count+opposing);
      if(lane*fraction<2.52)leftMargin+=lane*fraction;
      else{
        forward++;
        laneWidths=Array(forward+opposing).fill(lane);
        laneWidths[opposing]=lane*fraction;
      }
    }
    return {left,right,leftMargin,rightMargin,forward,opposing,laneWidths,cycle,flags:0};
  };
  axes.set(way,{...a,lo,hi,breaks,section,within:s=>s>=lo-.001&&s<=hi+.001});
}

export const platformCuts=[243.9,247,251,255.2,259,265.3,367.7,374,377.8,382,386,389.1];

// Eastbound, west to east. The taper at the east end feeds the wider
// Xinjian Road approach. The two west arms meet on a common normal.
segment(168993867,[[134,-4.5,4.5,.3,.3,2],[179,-6.64,6.23,.31,2.11,3],[216,-6.82,6.45,.31,2.91,3]]);
segment(1068447146,[[0,-6.82,6.45,.31,2.91,3],[38,-6.69,6.44,.3,3.2,3],
  [88,-6.59,6.75,.3,3.27,3],[117.496,-6.47,7.02,.3,3.41,3]]);
segment(35422924,[[0,-6.47,7.02,.3,3.41,3],[61,-6.44,7.06,.3,3.41,3],[82,-6.05,7.13,.3,3.25,3],
  [103,-6.12,6.93,.3,3.24,3],[150,-7.82,5.62,.3,3.08,3],[179,-8.72,5.31,.31,3.14,3],
  [201,-9.4,4.94,.31,2.69,3.45],[229,-10.12,4.65,.31,2.03,4],[263,-10.72,4.25,.31,1.95,4],
  [279,-10.81,4.15,.31,1.87,4],[300,-8.72,4.71,.31,2.03,3],[318,-6.73,5.32,.31,2.12,3],
  [341,-6.2,5.85,.31,2.24,3],[386,-4.75,4.75,.3,1.9,2]]);

// Westbound, including the curbside east-to-west bus stop at 双狮汇.
segment(1533388566,[[512,-4.1,4.1,.3,1.9,2],[562,-5.32,7.32,.31,2.31,3],
  [594,-5.41,7.28,.31,2.34,3],[625,-4.53,7.97,.31,2.62,3]]);
segment(53672154,[[0,-4.53,7.97,.31,2.62,3],[19,-3.74,8.85,.31,2.62,3],
  [44,-3.77,8.67,.32,2.71,3],[89,-4.47,7.92,.31,2.68,3],[143,-5.77,6.81,.31,2.78,3],
  [157,-6.12,6.68,.32,2.92,3],[179,-7.03,6.41,.31,3.18,3],[201,-7.72,5.97,.31,3.1,3],
  [213.334,-7.65,5.84,.31,3.17,3],[233,-7.41,5.91,.31,3.23,3],[289,-6.47,6.59,.31,3.21,3],
  [294.2,-6.37,6.64,.31,3.2,3],[334.366,-7.63,5.88,.31,2.86,3],[369,-7.24,6.15,.31,2.92,3],
  [396,-6.97,6.43,.31,2.85,3],[412,-6.74,6.62,.31,2.89,3],[435,-6.38,6.45,.31,2.47,3],
  [481,-4.45,4.45,.3,1.9,2]]);

// Lüshun Road reverses digitisation at the edge of the plaza. The centre
// indications reproduce the two directions in a single observed state.
// No public daily switching timetable is assumed.
segment(1068447144,[[106,-6.55,6.55,1.9,1.9,2,1],[145,-8.21,7.65,1.94,1.92,2,1],[173,-8.49,8.37,1.78,1.99,2,1]]);
segment(71521593,[[0,-6.58,7.66,.34,.41,2,2],[41,-6.84,7.42,.42,.48,2,2],
  [90,-7.54,6.61,.41,.39,2,2],[126,-6.95,7.26,.39,.41,2,2],
  [158,-6.42,7.46,.4,.36,2,2],[178,-6.71,7.24,.4,.37,2,2]]);
segment(1068447145,[[0,-7.66,6.58,.41,.34,2,2],[27,-7.81,6.69,.51,.55,2,2]]);
segment(39688861,[[0,-7.81,6.69,3.92,3.37,1,1],[28,-8.73,5.92,4.07,2.87,1,1],
  [44,-8.72,5.74,4.09,2.79,1,1],[76.437,-3.5,3.5,.3,.3,1,1]]);
segment(39688890,[[0,-5.84,3.99,1.23,1.85,1,1],[34,-6.17,3.94,1.17,2.02,1,1],
  [61,-5.73,4.07,1.27,1.94,1,1],[97,-3.5,3.5,.3,.3,1,1]]);
// The surface carriageways are independent of the river crossing below.
segment(145007013,[[53,-3.65,3.65,.3,.3,2],[98,-5.94,4.43,.29,.37,3],
  [145,-6.24,4.81,.36,.59,3],[177,-5.78,4.59,.34,.62,3],[211,-3.65,3.65,.3,.3,2]]);
segment(177714722,[[204,-3.65,3.65,.3,.3,2],[256,-4.08,6.61,.28,.52,3],
  [308,-4.39,6.89,.35,.62,3],[334,-4.57,6.64,.31,.61,3]]);
segment(1533388567,[[0,-4.57,6.64,.31,.61,3],[17,-4.61,6.02,.3,.46,3],
  [68,-4.36,5.02,.34,.47,2.6],[110,-3.65,3.65,.3,.3,2]]);

// Office forecourt. The opening flares only on the north kerb of East
// Daming Road. The driver follows a one-way route on the far side
// of the island, with a recessed passenger set-down by the glass lobby.
export const officeDrive=1323408309,officeLoop=1323408310;
export const forecourtTitles=new Map([[officeDrive,'白玉兰广场 · 东大名路出入口'],[officeLoop,'白玉兰广场 · 办公楼落客区']]);
segment(officeDrive,[
  [0,-3.48,3.61,.27,.32,1,1],[5,-3.48,3.61,.27,.32,1,1],
  [10.28,-6.92,7.15,3.62,3.78,1,1],[14,-5.11,5.68,1.59,1.97,1,1],
  [20,-4.28,4.76,.71,1,1,1],[34,-4.12,4.72,.61,.96,1,1],
  [40.7,-4.23,4.85,.574,.98,1,1],[52,-4.27,4.77,.567,1.009,1,1]]);
segment(officeLoop,[
  [0,-3.972,4.767,.79,2.47,1],[10.7,-2.886,4.489,.816,2.421,1],
  [19.6,-2.886,5.768,.794,3.742,1],[44.3,-2.973,5.898,.863,3.765,1],
  [49.6,-3.019,4.57,.7,2.589,1],[53.7,-2.71,3.498,.539,1.487,1],
  [61.86,-2.78,3.57,.666,1.482,1],[71.18,-2.766,3.284,.844,1.226,1],
  [77.81,-2.933,2.753,.87,.68,1],[86.65,-3.051,3.15,.94,.98,1],
  [107,-3.124,3.444,1.064,1.156,1],[121.052,-3.73,3.879,1.47,1.48,1]]);

export const changzhiAxes=axes;
export const changzhiWay=way=>axes.get(way);

// At their common tip the two branches meet the driveway obliquely.
// Give both the asphalt and the footway cut the same round fillet.
const [tipX,tipZ]=axes.get(officeLoop).at(0);
export const officeMouth=Array.from({length:24},(_,i)=>{
  const angle=i*Math.PI/12;
  return [tipX+4.71*Math.cos(angle),tipZ+4.71*Math.sin(angle)];
});

export function changzhiSegment(way,xy,length){
  const a=axes.get(way);
  if(!a)return;
  const start=a.closest(xy[0],xy[1]).s;
  if(start>a.hi||start+length<a.lo)return;
  return {axis:a,start};
}

// Retain the existing tile joins outside this district. Split inside the
// fitted section even on straight blocks, where the widths can still vary.
export function changzhiEdges(a,edges){
  // This closed way is wholly within the same tile. The first and
  // last OSM nodes coincide and require distinct outward normals.
  if(a.way===officeLoop)return a.breaks.map(s=>{
    const {left,right}=a.section(s);
    return {p:a.at(s),left:a.at(s,right),right:a.at(s,left)};
  });
  const first=a.closest(...edges[0].p).s,last=a.closest(...edges.at(-1).p).s;
  const low=Math.min(first,last),high=Math.max(first,last);
  if(low>a.hi||high<a.lo)return edges;
  const knots=new Map();
  for(const edge of edges){
    const s=a.closest(...edge.p).s;
    knots.set(s,edge);
  }
  for(const s of a.breaks)if(s>low+.025&&s<high-.025&&!Array.from(knots.keys()).some(t=>Math.abs(t-s)<.025))
    knots.set(s,null);
  const sign=first>last?-1:1;
  return [...knots].sort(([s],[t])=>sign*(s-t)).map(([s,edge])=>{
    if(!a.within(s))return edge;
    const {left,right}=a.section(s);
    return {p:a.at(s),left:a.at(s,sign>0?right:left),right:a.at(s,sign>0?left:right)};
  });
}

// Sidewalk extents for dogs and other ambient pedestrians. In particular,
// the central flower strip is not a footpath. Keep clear of the full
// oblique mouth, not just the single node in the vehicle graph.
const sidewalks={
  168993867:[[134,195,0,4.8]],1068447146:[[21,117.5,0,5.55]],
  35422924:[[0,50,0,4.69],[99,177,0,4.72],[181,189,0,4.3],[212,267,0,4.44],[340,386,0,4.71]],
  53672154:[[21,193,0,4.85],[252,273,0,4.62],[310,383,0,4.44],[441,481,0,4.4]],
  1533388566:[[512,578,0,4.71]],39688861:[[46,66,3.61,4.31]],
  1068447144:[[106,144,4.2,4.41]],71521593:[[0,40,4.64,3.68],[57,85,4.63,3.73],
    [101,109,4.83,3.71],[127,150,4.52,3.31]],
  39688890:[[43,97,4.79,3.97]],145007013:[[53,141,0,4.36]],
  1533388567:[[40,110,0,4.59]],177714722:[[204,302,0,4.3]]
};
export function changzhiWalkWidth({axis:a,start},s,side){
  const t=s+start;
  if(!a.within(t))return;
  const row=sidewalks[a.way]?.find(([lo,hi])=>t>=lo&&t<=hi);
  const width=row?.[side<0?2:3]??0;
  if(side>0&&a.way===53672154&&t>=252&&t<=383)return 2.58;
  // The two existing corner buildings are set closer to the kerb
  // than their neighbours. Narrow the walking strip at the corner.
  if(side>0&&a.way===71521593)return Math.min(width,1.48+.21*Math.max(0,Math.abs(t-34.3)-1.6));
  if(side>0&&a.way===39688890)return Math.min(width,1.41+.32*Math.max(0,Math.abs(t-79.9)-1.76));
  return width;
}

// The separated track and boarding island are between the driver and
// the footway. Ambient walkers follow the continuous path behind them.
export function changzhiWalkEdge({axis:a,start},s,side,edge){
  if(side<0||a.way!==53672154)return edge;
  const cycle=a.section(start+s).cycle;
  return cycle?cycle.right+.16:edge;
}
