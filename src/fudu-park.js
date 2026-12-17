import {frame,edges,mix,circle} from './pujiang-detail.js';
import {quay as f,riverLoop,walkLoop,ferryFlight,aboveFerry,gardenY,landingY,
  fuduDeck,spiralLawn,walkAxis,terracePath} from './dongchang-layout.js';
import {join,samples,band,wall,red,concrete,steel,stone} from './dongchang-deck.js';

// The broad southern stair falls from the cycle side of the main span
// to the ferry concourse. The narrow stair beside the helix climbs in
// the opposite direction. Landings and tread faces use the same profile
// for the mesh and pedestrian contact.
export const ferryStairs=[[5.63,10.17,12],[11.51,16.01,12],[17.43,22.54,14]];
export const fuduStairs=[[7.81,12.55,10],[14.68,19.33,10],[22.31,26.78,9],[29.13,32.08,6]];
function stair(ctx,path,begin,end,spans,low,high,width,outer){
  const {k,bridge:{fence}}=ctx;
  const n=spans.reduce((sum,e)=>sum+e[2],0);
  const step=(high-low)/n;
  let last=begin,y=low;
  function landing(s,t,height){
    const a=path(s,-width),b=path(t,-width),c=path(t,width),d=path(s,width);
    band(k.deck,a,b,c,d,height,height,stone);
    band(k.solid,a,b,c,d,height-.435,height-.435,steel);
  }
  function rails(s,t,y,Y){
    for(const d of [-1,1])fence(path(s,width*d),path(t,width*d),y,Y,d,.475,
      outer||s>5.87||d<0);
  }
  for(const [s,t,count] of spans){
    join(samples(last,s,1.53),(a,b)=>{landing(a,b,y);rails(a,b,y,y);});
    const z=y;
    for(let i=0;i<count;i++){
      const a=s+(t-s)*i/count,b=s+(t-s)*(i+1)/count;
      const Y=z+step*(i+1);
      const l=path(a,-width),r=path(a,width);
      wall(k.solid,l,r,Y,Y,Math.min(-step,0)-.042,Math.max(-step,0)+.004,0x757977);
      // Light reflected just under the nosing, falling off away from
      // the handrail. Keep the vertical riser out of the walk triangles.
      const side=a-Math.sign(step)*.006,lip=Math.max(y,Y);
      for(const dir of [-1,1]){
        const sideAt=d=>path(side,(width-d)*dir);
        for(const [u,v,col]of [[.04,.37,0x796b55],[.37,.94,0x574f42],[.94,width,0x454038]])
          k.face(k.lights,sideAt(u),sideAt(v),lip-.057,.034,col);
      }
      landing(a,b,Y);
      const edge=step>0?a+.019:b-.081;
      band(k.deck,path(edge,-width),path(edge+.061,-width),path(edge+.061,width),path(edge,width),Y+.008,Y+.008,0x696b66);
      y=Y;
    }
    join(samples(s,t,1.4),(a,b)=>rails(a,b,z+(y-z)*(a-s)/(t-s),z+(y-z)*(b-s)/(t-s)));
    last=t;
  }
  join(samples(last,end,1.26),(a,b)=>{landing(a,b,high);rails(a,b,high,high);});
}
function platform({k,plants,bridge}){
  const y=gardenY;
  k.floor(fuduDeck,y-.069,0x797e77,k.deck);
  k.floor(fuduDeck,y-.039,0x73864f,k.foliage);
  k.floor(fuduDeck,y-.636,0x949899,k.solid);
  edges(fuduDeck,(a,b,i)=>{
    const f=frame(a,b),length=f.lengthM;
    if(i===0)return;
    k.face(k.solid,a,b,y-.693,.701,concrete);
    k.beam(f(.02),f(length-.02),y-.36,.102,.29,0xc6c6bc);
    for(let j=2;j<length;j+=7.57){
      const p=f(j,-.85);
      k.tube(p,p,.07,y-.61,.28,concrete,k.solid,8);
    }
  });
  // An undulating lawn and two pale crescent walks occupy the sloping
  // roof of the public car park. At the outer bend the red lane is
  // cantilevered almost nine metres beyond the line of the parking roof.
  for(const [path,w] of [[terracePath,3.87],[f.path([[23.34,25.87],[25.14,20.86],[29.15,17.46],
    [38.65,17.64],[43.93,19.3],[46.32,22.45],[49.13,28.83],[51.85,31.06],[54.05,31.71]]),2.05]]){
    const axis=walkAxis(path);
    const rows=samples(0,axis.end,.81,axis.knots);
    join(rows,(a,b)=>{
      band(k.deck,axis(a,-w/2),axis(b,-w/2),axis(b,w/2),axis(a,w/2),y+.012,y+.012,0xd8d4cc);
      for(const sign of [-1,1]){
        const d=sign*w/2;
        band(k.deck,axis(a,d),axis(b,d),axis(b,d+sign*.154),axis(a,d+sign*.154),y+.014,y+.014,0x9fa297);
      }
    });
  }
  const oval=(s,d,rx,rz)=>circle([s,d],1,27).map(([x,z])=>f(s+(x+.44*z)*rx,d+z*rz));
  k.block(oval(42.52,23.6,3.81,3.65),y-.051,.247,0xc5c4bc);
  k.floor(oval(42.52,23.6,3.84,3.68),y+.19,0xe1e1df,k.deck);
  for(const [s,d,l] of [[47.12,36.27,5.6],[51.33,24.11,5.73],[32.4,26.65,8.72]]){
    for(let i=0;i<3;i++){
      const a=f(s-i*.61,d+i*.17),b=f(s-i*.61+l*.54,d+i*.17+l*.84);
      k.beam(a,b,y,.491,.17+.128*i,0xc6c7c1);
    }
  }
  for(const [s,d] of [[27,41.6],[34,45.8],[55,17.6],[58,23.8]]){
    for(let i=0;i<7;i++)plants.leaf(f(s+i*.51,d+.56*Math.sin(i)),y+.21,.48,.31,0x627744);
  }
  const rows=samples(47.9,riverLoop.end,.98,riverLoop.knots);
  join(rows,(s,t,m)=>{
    const a=walkLoop(s,-1.65),b=walkLoop(t,-1.65),c=walkLoop(t,1.65),d=walkLoop(s,1.65);
    const height=y+.026;
    band(bridge.top,a,b,c,d,height,height,red);
    if(m<46||m>122)return;
    band(k.solid,a,b,c,d,height-.651,height-.651,steel);
    if(m>64&&m<112)bridge.fence(a,b,height,height,-1,.68,m>71&&m<107);
    bridge.fence(d,c,height,height,1,.68,m>48&&m<114);
  });
  k.floor(f.path([[-22.6,15.41],[11.74,12.96],[15.16,17.4],[14.86,39.18],
    [9.86,48.46],[-4.1,51.78],[-19.4,51.86],[-23.86,43.39]]),landingY-.016,0x627345,k.foliage);
  k.floor(spiralLawn,landingY,0x728951,k.foliage);
  k.ribbon(f.path([[4.48,23.6],[-6.61,24.72],[-8.96,29.41],[-9.55,37.49]]),1.43,landingY+.016,0xbcb9ae);
}

export function fuduPark(ctx){
  const {k,plants}=ctx;
  platform(ctx);
  stair(ctx,walkLoop,0,47.95,fuduStairs,landingY,gardenY,1.29,true);
  stair(ctx,ferryFlight,1.45,ferryFlight.end,ferryStairs,aboveFerry,landingY,2.06,false);
  k.floor(f.rect(181.81,10.22,190.67,14.29),landingY-.004,stone);
  for(const [s,d] of [[-6.03,29.1],[3.78,31.1],[-2.36,37]]){
    const p=f(s,d);
    for(let i=0;i<13;i++){
      const q=mix(p,f(s+Math.sin(i)*1.72,d+Math.cos(i)*2),.4+.03*i);
      plants.leaf(q,landingY+.3,.54,.51,0x4d6739);
    }
  }
}
