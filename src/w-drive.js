import {axis} from './river-culture-sites.js';
import {changzhiWay} from './changzhi-road.js';

// Origin is node 1584371232. First coordinate points into the hotel,
// second coordinate follows the first straight stretch of Lüshun Road.
export const hotel=axis(-436.8,-2767.7,82.4,-45.1);
const road=changzhiWay(71521593);
const mouth=(s,off=0)=>road.at(s,road.section(s).left-off);
const start=49.1,end=114.46;
const decimetres=p=>p.map(v=>Math.round(v*10));
const metres=p=>p.map(v=>v/10);

// Site-only identifiers. The public street file and every existing
// local-N address stay unchanged. The direction through the forecourt
// and the centre through the covered section are gameplay estimates.
export const hotelWay=-6601,hotelIn=-6602,hotelOut=-6603;
export const hotelName='上海外滩 W 酒店 · 旅顺路落客区';
const lane=[
  ...hotel.path([[9.6,49.1],[13.7,49.1],[16.6,48.76],[19.4,47.64],[24.9,44.9],[27.8,44.04],[30.4,43.76]]),
  ...Array.from({length:10},(_,i)=>{
    const theta=.211*i;
    return hotel(31.69+7.1*Math.sin(theta),50.86-7.1*Math.cos(theta));
  }),
  ...hotel.path([[36.44,58.84],[33.34,66.69],[32.22,70.12],[31.73,73.43],[29.02,104.61],
    [28.63,106.95],[27.91,109.02],[26.74,110.84],[25.12,112.37],[23.18,113.47],[20.93,114.1],
    [18.59,114.31],[12.65,114.32]])
];
const centre=[road.at(start),...lane,road.at(end)].map(decimetres);
export const hotelRoute=centre.map(metres);
export const hotelArrival=hotelRoute[19];
export const hotelKerb=[
  mouth(41.62,-.38),...hotel.path([[7.76,43.48],[8.7,44.73],[10.4,45.37],[13.88,45.42],
    [15.77,45.14],[17.98,44.26],[22.57,41.01],[25.17,39.62],[27.62,39.051],[31.38,39.227],
    [35.7,40.83],[39.714,42.681],[42.636,44.927],[44.278,47.49],[44.718,49.84],
    [44.341,52.733],[42.76,55.847],[40.348,59.101],[37.324,64.703],[35.945,68.647],[35.446,72.201],
    [32.461,109.793],[31.667,112.754],[29.843,115.014],[27.65,116.521],[24.82,117.38],
    [20.98,117.715],[13.813,117.88],[11.12,118.24],[9.239,119.27]]),
  mouth(121.94,-.38),mouth(107.22,-.38),...hotel.path([[8.95,108.56],[10.08,109.79],
    [11.83,110.44],[13.892,110.7],[16.81,110.56],[18.256,109.657],[19.37,108.407],
    [19.875,106.461],[19.841,57.927],[19.476,55.844],[18.334,54.343],[16.587,53.271],
    [14.88,52.951],[11.132,52.89],[9.29,53.517],[8.18,54.231]]),mouth(56.57,-.38)
];
// The dark central plinth is a tapered teardrop with its long axis
// oblique to the driveway. It is separate from the two raised planters.
export const letterAt=axis(...hotel(30.35,51.68),.96,.28);
export function plinth(scale){
  return Array.from({length:44},(_,i)=>{
    const a=Math.PI*i/22;
    return letterAt(scale*(4.307*Math.cos(a)-.356),scale*1.861*Math.sin(a)*(1-.261*Math.cos(a)));
  });
}
export const hotelPlanters=[
  hotel.rect(25.32,60.74,27.526,67.99),hotel.rect(25.14,72.418,27.19,84.357),
  hotel.path([[24.549,86.19],[26.613,86.19],[24.953,105.393],[22.899,105.393]])
];
export const hotelGardens=[
  [[12.63,61.26],[12.986,59.257],[14.1,57.87],[15.57,57.273],[17.21,57.512],[18.364,58.81],
    [18.749,60.781],[18.766,104.153],[18.372,105.974],[17.26,107.371],[15.44,107.703],
    [14.18,107.047],[13.325,105.671],[12.804,103.694]],
  [[12.5,15.76],[17.45,1.656],[24.55,1.1],[33.51,3.141],[33.9,9.61],[23.191,18.44],
    [21.418,25.721],[23.24,32.212],[22.66,35.241],[20.274,37.491],[17.41,38.64],
    [15.748,38.411],[13.371,37.41],[12.474,34.795]],
  [[13.484,125.49],[14.085,123.41],[15.91,121.571],[18.821,121.172],[25.222,121.051],
    [27.637,121.95],[29.146,124.6],[30.01,131.26],[32.219,137.329],[36.51,141.723],
    [41.291,144.265],[35.65,148.201],[23.943,147.173],[18.368,144.626],[14.931,140.81]]
].map(hotel.path);

export function hotelLocation(x,z,y){
  if(y<-.18||y>4.34)return '';
  const [u,v]=hotel.local(x,z);
  return u>8.4&&u<46&&v>32&&v<125?hotelName:'';
}

// Split the public road at the two vehicle crossings without rewriting
// indices or inserting unverified ways into the OSM extract or its audit.
export function withHotelApproach(data){
  const {edges,ways,nodes}=data;
  const section=(id,a,b)=>edges.findIndex(([p,q,w])=>
    ways[w][0]===id&&nodes[p][2]===a&&nodes[q][2]===b);
  const a=section(71521593,1584371232,1881511536);
  if(a<0||ways.some(w=>w[0]===hotelWay))return data;
  const b=section(71521593,1881511536,475862343);
  if(b<0)return data;
  const n=nodes.length;
  const interior={...data.interiorJunctions};
  for(const [index,node,s]of [[a,n,start],[b,n+1,end-road.knots[1]]])
    interior[index]=[...interior[index]??[],[node,s]].sort((x,y)=>x[1]-y[1]);
  const edge=[n,n+1,ways.length,56];
  for(let i=1;i<centre.length-1;i++)
    edge.push(centre[i][0]-centre[i-1][0],centre[i][1]-centre[i-1][1]);
  return {...data,names:[...data.names,hotelName],ways:[...ways,[hotelWay,data.names.length,1,1,0]],
    nodes:[...nodes,[...centre[0],hotelIn],[...centre.at(-1),hotelOut]],
    edges:[...edges,edge],interiorJunctions:interior};
}
