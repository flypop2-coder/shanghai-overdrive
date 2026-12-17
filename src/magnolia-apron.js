import {axis} from './river-culture-sites.js';
import {eastern} from './magnolia-fronts.js';
import {eastDamingPoint as at,eastDamingSection} from './north-bund-road.js';
import {circle,edges,len,mix} from './pujiang-detail.js';

// The service apron follows the long straight face on East Daming.
// The two short lead-ins have their own surveyed kerb breaks. Neither
// is used as a public through route or a way into the general street graph.
const a=eastern(61),b=eastern(138);
export const southRow=axis(...a,b[0]-a[0],b[1]-a[1]);
const s=southRow,metal=0x8f9290,ink=0x3c4144;
function lip(station,d=0){
  const p=at(station,eastDamingSection(station).left-d);
  return [p.x,p.z];
}
export const streetBeds=[
  s.path([[-8.61,17.49],[-4.38,16.41],[8.77,16.38],[9.761,17.44],[9.48,19.421],
    [8.63,19.96],[-6.865,19.321],[-8.459,18.636]]),
  s.path([[20.531,17.668],[21.663,17.269],[40.872,18.236],[51.87,19.829],[58.325,19.629],
    [63.552,17.292],[66.047,17.089],[66.386,18.156],[64.721,22.739],[53.289,22.127],
    [22.387,20.456],[20.386,19.432]]),
  s.path([[78.341,22.924],[79.711,18.712],[84.291,13.558],[89.247,9.998],
    [90.875,9.593],[91.995,10.352],[90.534,22.821],[89.311,24.183],[79.046,23.727]]),
];
export const apronTrees=[
  [-5.329,18.076,4.598],[1.743,18.073,5.312],[7.526,18.414,3.914],
  [24.694,18.871,5.257],[35.209,19.314,5.473],[43.609,20.005,4.846],
  [49.326,20.576,4.175],[55.238,21.013,4.026],[63.57,19.751,4.369],
  [80.436,21.778,4.487],[85.041,18.442,4.756],[88.361,13.817,4.99],
].map(([x,d,h])=>[...s(x,d),h,h*.838]);

// The apron does not connect the north and south streets as a public
// motor road. Bollards are kept off the adjoining east-side walking line.
function servicePaving(ctx){
  const {k}=ctx;
  const drive=s.path([[-10.541,9.886],[-9.19,8.659],[8.771,8.642],[21.57,7.917],[61.804,8.206],
    [70.464,6.203],[79.224,4.163],[84.737,9.771],[79.191,17.22],[77.173,23.193]]);
  drive.push(lip(316.781),lip(303.438));
  drive.push(...s.path([[66.091,16.88],[64.212,15.961],[61.253,16.271],[50.236,17.576],
    [35.995,16.313],[26.763,15.975],[21.441,15.532],[-5.892,14.874],[-10.274,13.104]]));
  k.floor(drive,.166,0x929395,k.deck);
  k.floor([lip(330.735),lip(337.338),s(98.361,9.551),s(92.789,9.512)],.165,0x9a9b98,k.deck);
  for(const x of [303.48,316.76,330.739,337.32]){
    k.beam(lip(x,.36),lip(x,6.49),.17,.159,.021,0xd9d9d6);
  }
  for(let n=0;n<7;n++){
    const u=304.233+n*1.833;
    k.beam(lip(u,4.191),lip(u+.834,4.191),.171,.292,.018,0xc6c2ac);
  }
  k.beam(lip(309.711,.39),lip(309.711,9.47),.174,.111,.041,0xe2b955);
  for(const [a,b]of [[.48,10.512],[11.226,17.17],[34.524,54.321]]){
    for(let x=a;x<b-2;x+=2.68){
      const d=14.632+(x-6.463)*.037;
      k.beam(s(x,d),s(x+2.452,d+.09),.173,.095,.016,0xcbc8b7);
    }
  }
  // Small paved bays between the planters. Short rubber wheel stops
  // deliberately fall below walking step height.
  for(let i=0;i<4;i++){
    const v=11.143+2.379*i;
    k.beam(s(v,15.59),s(v,20.46),.17,.091,.017,0xd9d7c6);
    if(i===3)continue;
    k.beam(s(v+.432,19.57),s(v+1.947,19.57),.171,.148,.137,ink);
    for(let j=0;j<3;j++)k.beam(s(v+.547+.513*j,19.57),s(v+.804+.513*j,19.57),.307,.126,.014,0xe6b227);
  }
  for(const n of [0,1])for(let i=0;i<7;i++){
    const p=s(-9.387+n*.687,7.474+.761*i);
    k.tube(p,p,.142,.933,.064,metal);
    k.tube(p,p,.677,.765,.067,0xecebc9,k.lights);
    k.block(circle(p,.076,6),.925,.019,ink);
  }
}
export function apronBeds({k,walls,plants},beds){
  for(const [index,edge]of beds.entries()){
    const h=.529+(index%2)*.079;
    k.block(edge,.137,h-.137,0x80827c);
    k.floor(edge,h+.008,0x50663a,k.foliage);
    walls.push({ring:edge,base:.062,height:h+.44});
    edges(edge,(p,q,j)=>{
      const n=Math.ceil(len(p,q)/.747);
      k.beam(p,q,h-.109,.161,.116,0xc2bcb0);
      k.tube(p,q,h-.16,h-.16,.023,0xffd799,k.lights,4);
      for(let i=0;i<n;i++){
        const a=mix(p,q,(i+.5)/n);
        plants.leaf(a,h+.243,.392,.346,[0x3f612c,0x647c36,0x6a8739,0x75833d][(i+j)%4]);
        if(plants.rand()>.55)plants.bloom(a,h+.593,.117,i%2?0xffe7b6:0xd96869);
      }
    });
  }
}
export function shopApron(ctx){
  servicePaving(ctx);apronBeds(ctx,streetBeds);
}
