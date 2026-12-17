import * as T from 'three';
import {hall} from './hall.js';
import {finish} from './nanking-street.js';
import {frame,gridWindow} from './market.js';
import {globe,bench} from './garden-works.js';
import {archivolt} from './koukaza-tracery.js';
import {match} from './mercier-tennis.js';
import {resident,gait} from './citizens.js';
import {angle,point,local,paths,shops,grounds,courts,lawns,fences,cathayYaw,folds} from './mercier-plan.js';

const pi=Math.PI,both=[-1,1],ink=0x1c2b2e,glass=0x35444b,steel=0x555959,ash=0x918779,
 stone=0xc5b9a6,ivory=0xe6e0ce,plaster=0xdacea9,pearl=0xeee6d5,cream=0xdcd5c1,red=0x82332a,
 pine=0x27473e,brass=0xcf9851,slate=0x485055,wood=0x694534,brick=0x865039;
const at=(h,x,z,angle=0)=>frame(h,{x,z,angle,a:Math.cos(angle),b:-Math.sin(angle)});
function win(h,x,y,z,w,height,lit,mullions=1,trim=0x36454b){
 const b=h.box;
 b(x,y,z,w+.134,height+.156,.149,trim);
 b(x,y,z+.083,w,height,.052,lit?0xd7a569:y>31?0x617686:y>7?0x4d6371:0x42535b,lit?'glow':'paint');
 for(let i=1;i<=mullions;i++)b(x+w*(i/(mullions+1)-.5),y,z+.127,.061,height,.061,trim);
 b(x,y+.236*height,z+.13,w,.065,.084,trim);
 b(x,y-height/2-.113,z+.074,w+.329,.113,.347,stone);
}
function arcade(h,x,z,y,lit,upper){
 const base=y+1.113,r=1.251;
 archivolt(h,x,z,r,y+3.52,pearl,lit,base);
 for(const s of both){
  h.box(x+.403*s,y+2.32,z+.038,.074,2.44,.116,ink);
  h.box(x,y+3.569,z+.031,2.7,.147,.127,ink);
  if(upper)h.box(x,y+.767,z+.251,2.86,.101,.197,ash);
 }
 h.box(x,y+1.004,z,2.976,.167,.329,ivory);
 if(upper)for(let j=-4;j<=4;j++)h.cyl(x+j*.306,y+.454,z+.251,.069,.623,stone,'paint',6,.118);
}
function rail(h,x,y,z,w){
 h.box(x,y,z,w,.181,.318,stone);
 h.box(x,y+.921,z,w,.149,.312,ivory);
 const n=Math.ceil(w/2.68);
 for(let i=0;i<=n;i++)h.box(x+w*(i/n-.5),y+.439,z,.247,.91,.284,cream);
 for(let i=0;i<n;i++)for(let j=1;j<6;j++)h.cyl(x+w*((i+j/6)/n-.5),y+.478,z,.059,.77,ivory,'paint',6,.088);
}
function column(h,x,z,y,H,w){
 h.cyl(x,y+H/2,z,w,H,ivory,'paint',10,w*.87);
 for(const l of [.07,.28,H-.55,H-.33,H-.08])h.cyl(x,y+l,z,w*(l===H-.08?1.4:1.19),.178,pearl,'paint',10);
}
// Low wings and curved garden elevation in the photograph of the
// Cercle Sportif Français, before the hotel was added behind it.
function cercle(h,night){
 const b=h.box;
 b(-67.5,7.262,71,99,14.68,46,cream);
 b(-21.589,7.173,70.075,7.165,14.51,58.15,ivory);
 b(-64,6.71,95.779,92,13.632,3.702,cream);
 b(-64,13.755,96.264,92,.767,5.774,stone);
 for(const s of both){
  const X=-64+s*30.6;
  for(const y of [.174,1.031,6.21,6.656,13.118,13.452,14.205])
   b(X,y,98.535,30.91,.243,1.132,ivory);
  rail(h,X,14.262,98.739,30.427);
  for(let i=-2;i<=2;i++){
   const x=X+i*5.91;
   win(h,x,3.413,97.709,2.697,3.984,night&&i!==1,2);
   win(h,x,9.767,97.736,2.941,4.456,night,2);
   b(x,12.38,98.16,3.383,.247,1.137,pearl);
   b(x,7.366,98.438,3.711,.96,1.208,stone);
   for(const j of both){
    b(x+2.736*j,3.287,98.541,.472,6.205,1.115,pearl);
    column(h,x+2.73*j,98.628,6.776,6.34,.318);
   }
  }
  const x=-64+s*40.56;
  b(x,7.406,98.204,10.832,14.806,2.102,ivory);
  for(const y of [0,6.73])arcade(h,x,99.389,y,night,y>0);
  for(const j of both)column(h,x+j*2.611,99.421,6.571,6.73,.37);
  b(x,13.928,99.131,11.142,.342,1.635,stone);
  b(x,15.543,98.741,6.831,.648,.731,ivory);
 }
 for(let i=-3;i<=3;i++){
  const a=i*.151,x=-64+30*Math.sin(a),z=73.5+30*Math.cos(a);
  const g=at(h,x,z,a);
  g.box(0,6.711,-3.708,4.592,13.63,7.546,ivory);
  for(const y of [0,6.673])arcade(g,0,.173,y,night,y>0);
  for(const y of [.217,5.956,6.461,12.973,13.398])g.box(0,y,.191,4.771,.232,.724,stone);
  rail(g,0,13.646,.129,4.545);
  column(g,2.099,.266,6.682,6.126,.284);
  if(Math.abs(i)===3){
   g.cyl(0,14.559,-.657,2.038,1.87,stone,'paint',16);
   g.cyl(0,15.586,-.657,2.273,.239,ivory,'paint',16);
  }
 }
 for(let j=0;j<4;j++)b(-64,.085*j,105.274-.468*j,24-j*.946,.215,1.131,stone);
 const east=at(h,-18,73,pi/2);
 for(let i=-4;i<=4;i++){
  if(i)arcade(east,i*5.538,.138,0,night&&i%2===0,false);
  arcade(east,i*5.538,.138,6.6,night,true);
 }
 for(const y of [.31,5.631,6.175,12.207,13.41])east.box(0,y,.143,51,.244,.66,stone);
 east.box(0,2.458,.123,6.907,5.11,.33,wood);
 for(let i=-1;i<=1;i++)win(east,2.18*i,2.343,.365,1.911,4.125,night,2,wood);
 east.box(0,5.127,1.421,11.68,.287,3.34,pine);
 east.sign(0,5.468,3.139,10.191,.722,'CERCLE SPORTIF FRANÇAIS',ivory,pine);
 for(const s of both)column(east,s*4.977,2.449,-.02,4.98,.253);
 rail(east,0,14.202,.123,55);
 // The north and west fronts enclose the changing rooms and service side.
 for(const [x,z,n,yaw] of [[-69,48,17,pi],[-117,71,8,-pi/2]]){
  const g=at(h,x,z,yaw);
  for(let i=0;i<n;i++)for(const y of [3.42,9.63])win(g,(i-(n-1)/2)*5.441,y,.059,2.38,3.74,night&&i%3===0,2);
  for(const y of [.376,6.244,14.232])g.box(0,y,0,n*5.489,.271,.604,stone);
 }
}

// Cathay Mansions. Thirteen storeys of brick, stepped stone mullions,
// narrow rear courts and taller paired returns at the central bays.
function mansions(h,night){
 const f=at(h,49,31,cathayYaw),b=f.box;
 b(0,26.08,0,67.98,52.336,19.93,brick);
 b(0,53.783,0,19.849,6.23,19.676,brick);
 for(const s of both)b(16.5*s,25.14,-14.394,13,50.397,9.328,brick);
 for(const [x,z,count,yaw,front] of [[0,10,17,0,true],[0,-10,17,pi],[-34,0,5,-pi/2],[34,0,5,pi/2],[-16.5,-19.1,3,pi],[16.5,-19.1,3,pi]]){
  const g=at(f,x,z,yaw),w=count===3?4.28:3.975;
  for(let i=0;i<count;i++){
   const l=i-(count-1)*.5,X=l*w;
   if(!front&&count===17&&(Math.abs(l)>=3&&Math.abs(l)<=5))continue;
   const high=count===17&&Math.abs(l)<=2,H=high?56.87:count===3?50.34:52.4;
   const bay=front&&(Math.abs(l)===6||Math.abs(l)===2||l===0);
   const d=bay?.812:.042;
   g.box(X,H/2-.056,d/2-.137,w-.04,H,d+.265,l%3?brick:0x764637);
   g.box(X,2.649,d+.03,w,5.47,.26,ash);
   if(!l&&front){
    g.box(0,2.419,d+.19,3.76,4.904,.336,ink);
    for(const s of both)win(g,s*.863,2.33,d+.382,1.53,4.125,night,1,wood);
   }else win(g,X,2.795,d+.234,2.423,3.354,night&&(i%5===2),2);
   for(let j=1;j<=12;j++){
    const y=6.93+3.808*(j-1);
    const warm=night&&((j*37+i*29+Math.abs(z))%13<4);
    win(g,X,y,d+.014,bay?2.983:2.27,j===12?2.811:2.164,warm,2,bay?stone:steel);
    g.box(X,y+1.56,d+.07,bay?2.847:2.272,.273,.215,0x694537);
   }
   for(const sign of both){
    g.box(X+sign*(w/2-.198),H*.52,d+.105,.269,H*.941,.423,bay?stone:0x9d624b);
    if(high||bay)g.box(X+sign*1.539,H-2.245,d+.153,.168,4.728,.485,cream);
   }
   if(high)win(g,X,52.106,d+.248,1.758,2.572,night&&i%2,1);
   for(const y of [5.151,5.467,47.018,H-.327])g.box(X,y,d+.058,w,.179,.515,stone);
   g.box(X,49.405,d+.176,1.032,.756,.144,ash);
  }
 }
 b(0,5.481,11.916,10.783,.381,4.444,pine);
 f.sign(0,5.862,14.184,9.82,.769,'CATHAY MANSIONS',ivory,pine);
 for(const s of both){
  b(29.686*s,52.178,0,7.46,.433,19.998,stone);
  b(16.531*s,49,-13.889,13.212,.366,9.596,stone);
 }
}

function grosvenor(h,night){
 for(const [index,f]of folds.entries()){
  const g=at(h,f.u,f.v,f.yaw),b=g.box;
  const high=index===2,base=6.12,step=3.85;
  const count=Math.round(f.w/3.671),gap=f.w/count,top=base+(f.levels-1)*step;
  // End returns share the miter with the next wing.
  const r=f.ring,face=(i,y)=>[r[i][0],y,r[i][1]];
  for(let i=0;i<4;i++){
   const next=(i+1)%4;
   g.quad(face(i,-.15),face(next,-.15),face(next,top),face(i,top),0xcbb49f);
   g.quad(face(i,0),face(next,0),face(next,base),face(i,base),0xaa9485);
  }
  g.quad(...r.map((_,i)=>face(i,top)),slate);
  for(const s of both)if((s<0&&index===0)||(s>0&&index===4)){
   const end=at(g,s*f.w/2,-7.81,s*pi/2);
   for(let j=-1;j<=1;j++)for(let i=1;i<f.levels;i++)
    win(end,j*4,base+(i-.5)*step,.092,2.273,2.032,night&&(i+j)%4===2,1);
  }
  if(high){
   b(0,67.79,-7.749,16.63,7.706,15.221,cream);
   b(0,73.624,-7.88,10.041,4.12,14.801,stone);
   b(0,76.72,-7.887,7.317,2.42,10.115,steel);
   for(let i=-2;i<=2;i++)b(i*1.93,73.34,-.204,.763,3.297,.316,slate);
  }
  for(const back of [false,true]){
   const length=back?r[2][0]-r[3][0]:f.w,n=back?Math.round(length/4.13):count;
   const front=back?at(g,(r[2][0]+r[3][0])/2,-15.62,pi):g;
   const w=back?length/n:gap;
   for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*w,tall=high&&Math.abs(x)<8.21;
    const levels=tall?18:f.levels,H=base+(levels-1)*step;
    const crown=high&&Math.abs(x)<4.11;
    const pushed=back?.12:crown?.936:i%4===0?.39:.112;
    front.box(x,H/2,pushed/2-.034,w-.015,H,pushed+.056,back?0xbba591:0xdbc2ac);
    if(!high||back||Math.abs(x)>6)win(front,x,3.315,pushed+.052,2.42,3.664,night&&i%3===0,2,ink);
    for(let j=1;j<levels;j++){
     const y=base+(j-.51)*step;
     const lit=night&&Math.sin(18.192*i+1.214*j+18*index+13.428*Math.floor(i/2)+14.82*Math.floor(j/2))>.431;
     win(front,x,y,pushed+.087,w*(back?.528:crown?.625:.736),2.153,lit,2,steel);
     if(!back){
      front.box(x,y-1.461,pushed+.127,w-.267,.289,.123,0xb29a88);
      front.box(x,y+1.354,pushed+.116,w-.259,.099,.198,cream);
     }
    }
    const D=pushed+.222;
    front.box(x-w/2+.184,(H+base)/2,D,.39,H-base+.673,.381,stone);
    if(tall)for(const s of both)front.box(x+w*s*.43,(H+base)/2,D,.253,H-base+1.02,.671,ivory);
    front.box(x,H+.17,D,w,.273,.68,stone);
    if(crown&&!back)front.box(x,H-1.402,D+.031,.829,1.284,.153,0xb18352);
   }
  }
  if(!high){
   const span=f.w;
   for(let i=0;i<3;i++)b(0,top+.322+i*.211,-7.809,span+.12-i*.154,.248,15.74-i*.208,stone);
   for(let i=0;i<7;i++)b((i-3)*span/7,top+1.16,.071,.219,1.385,.417,cream);
   b(0,top+1.827,.056,span,.175,.37,stone);
  }else{
   for(const side of both){
    for(const x of [4.1,8.337,12.11]){
     b(x*side,32.21,.934,.442,57.44,1.027,0xb59575);
     b(x*side,38.42,1.537,.275,49.251,.315,pearl);
    }
   }
   b(0,2.666,.853,13.751,5.661,.468,ash);
   for(let j=-2;j<=2;j++)win(g,j*2.373,2.672,1.133,2.028,4.723,night,1,brass);
   b(0,5.186,2.437,17.683,.352,6.48,stone);
   g.sign(0,5.281,5.713,10.339,.622,'G R O S V E N O R    H O U S E',pearl,ink);
   for(const s of both)b(s*7.467,2.474,4.784,.731,5.277,.82,cream);
  }
 }
}


const stores=['PARFUMERIE','LINGERIE','TAILLEUR','MERCERIE','SALON DES MODES','CHAPEAUX',
 'LA MODE','BONNETERIE','COSMÉTIQUES','BOTTERIE','LUNETTERIE','FLEURISTE'];
function gardens(h,night){
 for(const [j,v]of shops.entries()){
  const g=at(h,11,v,-pi/2),w=j<3?28.742:34.973;
  const b=g.box;
  b(0,8.237,-9.302,w,16.694,17.391,cream);
  b(0,16.67,-9.206,w,.183,17.616,stone);
  // Octagonal stair bay with a tall, narrow slit of dark glass.
  b(0,8.988,.287,8.577,18.17,3.243,ivory);
  for(const s of both){
   b(s*5.379,8.126,.188,.386,16.513,3.665,stone,'paint',-.693*s);
   b(s*2.787,9.961,1.942,.93,15.628,.114,glass);
   for(let k=0;k<9;k++)b(s*2.787,2.56+k*1.736,2.018,.93,.053,.092,steel);
  }
  for(const y of [.318,4.709,5.059,16.615])b(0,y,1.922,8.791,.227,.389,ivory);
  b(0,2.26,1.954,3.661,4.38,.216,ink);
  for(const s of both)gridWindow(g,s*.833,2.203,2.121,1.457,3.647,night);
  const yard=at(g,0,-18.045,pi);
  for(let k=-2;k<=2;k++){
   const X=k*w/5;
   for(const y of [2.749,7.102,10.763,14.424])
    win(yard,X,y,.026,2.794,1.913,night&&(j+k+y)%4<1.2,2);
   yard.box(X,4.754,.062,w/5,.128,.398,stone);
   yard.box(X,15.948,.087,w/5,.136,.529,stone);
  }
  b(-w*.32,17.318,-12.526,3.476,1.332,4.548,stone);
  for(const s of both){
   const span=w/2-6.462,x=s*(w/2-span/2),idx=j*2+(s>0?1:0);
   const trim=[pine,0x41313c,ink,0x733326][idx%4];
   b(x,2.356,-.304,span,4.924,.672,trim);
   for(let k=0;k<3;k++){
    const X=x+(k-1)*span/3,lit=night||idx===4;
    b(X,2.04,.059,span/3-.284,3.152,.115,lit?0xd09b61:glass,lit?'glow':'paint');
    b(X,3.172,.183,span/3-.182,.064,.156,brass);
    if(k===1&&idx===4){
     b(X,1.953,.202,span/3-.471,3.52,.181,wood);
     win(g,X,2.17,.373,span/3-.823,2.163,lit,1,brass);
    }else{
     const color=[0x88382d,0x264342,0x433147,0x283849,0x996739][(k+idx)%5];
     g.cyl(X,1.02,.162,.067,1.027,brass);
     g.cyl(X,1.525,.247,.516,1.106,color,'paint',9,.181);
     g.ball(X,2.226,.241,.316,.429,.19,color);
     g.cyl(X,2.692,.235,.059,.265,brass);
    }
    for(let r=1;r<=2;r++)b(X+r*.161-.745,2.176,.481,.048,2.553,.056,0x9ba7a1);
   }
   g.sign(x,4.197,.224,span-.254,.719,stores[idx],ivory,trim);
   b(x,4.82,.417,span,.156,1.244,ivory);
   for(let i=0;i<3;i++){
    const y=7.1+i*3.661;
    win(g,x,y,-.521,span*.622,1.884,night&&((i+idx)%4===0),3);
   }
   const end=at(g,w/2*s,-9.2,s*pi/2);
   for(let k=0;k<3;k++)for(const y of [3,7.1,10.761,14.422])
    win(end,5*(k-1),y,.037,2.02,1.884,night&&k===2,1);
  }
 }
}

function gardensAndPaths(h){
 // The diagonal drives on the 1934 plate converge on a circular turn.
 // Round the ends individually so they still meet at oblique angles.
 for(const [w,...path] of paths){
  for(let j=0;j<path.length;j+=2)h.cyl(path[j],-.064-j*.00028,path[j+1],w*.5,.033,0xab9c87,'paint',20);
 }
 for(const [x,z,r] of [[82,235,6.38],[36,144.5,4.29],[69,128,2.74],[-64,113,3.5]]){
  h.cyl(x,-.057,z,r,.038,0x978a78,'paint',36);
  h.cyl(x,-.054,z,r-.28,.042,0xb0a189,'paint',36);
 }
 // Low borders and staggered groups of flowers leave the open lawns
 // visible from the apartment windows. Keep the entrance axis clear.
 function bed(x,z,len,yaw,pale){
  const g=at(h,x,z,yaw),count=Math.ceil(len/.63);
  g.box(0,.045,0,len,.228,1.297,0x937d62);
  g.box(0,.156,0,len-.1,.122,1.182,0x564230);
  for(let j=0;j<count;j++){
   const X=len*((j+.5)/count-.5),K=Math.sin(14.21*j+x);
   g.ball(X,.313,0,.443,.324+K*.084,.557,j%3===1?0x42572f:0x304522);
   for(let i=-1;i<=1;i++){
    g.ball(X+.137*i,.563+K*.084,.278*i,.117,.107,.127,
     (i+j+2)%5===0?0xeac16d:pale?0xe7d7be:0x9c3945,'paint',6);
   }
  }
 }
 for(const s of both){
  for(const z of [74,109])bed(52+s*10,z,14,pi/2,z===109);
  bed(52+s*7,119,7,0,false);
  bed(-64+s*12,119,15,0,true);
  bed(61,220+(s+1)*9,9,0,true);
 }
 for(const [x,z]of [[47,84],[57,84],[47,102],[57,102],[44,192],[52,194],[94,243],[102,249]]){
  h.cyl(x,.023,z,1.958,.183,ash,'paint',20);
  h.cyl(x,.119,z,1.817,.063,0x65452c,'paint',20);
  h.ball(x,.61,z,.88,.736,.88,0x304929);
  for(let j=0;j<16;j++){
   const a=j*pi/8,u=x+1.292*Math.cos(a),v=z+1.292*Math.sin(a);
   h.ball(u,.254,v,.391,.267,.397,0x455e2b);
   h.ball(u,.489,v,.233,.159,.2,j%2?0xe7cb9b:0xc0584c,'paint',6);
  }
 }
}
function landscape(h,night){
 gardensAndPaths(h);
 const b=h.box;
 for(const [u,v,w,d]of grounds)b(u,-.131,v,w,.106,d,0x4e6a39,'lawn');
 for(const [u,v,w,d]of lawns)b(u,-.07,v,w,.012,d,0x466735,'lawn');
 for(const [width,...a] of paths)for(let i=2;i<a.length;i+=2){
  const [x,z,X,Z]=a.slice(i-2,i+2);
  b((x+X)/2,-.059-i*.0002,(z+Z)/2,Math.hypot(x-X,z-Z),.019,width,0xab9c87,'paint',Math.atan2(z-Z,X-x));
 }
 // Footways remain behind the carriageway kerbs and meet the entry drives.
 for(const s of both)b(6.844*s,-.059,147,4.201,.089,272,0xa49c90);
 for(const q of fences){
  if(q.net)continue;
  const {u,v,w,d,h:H}=q;
  if(H===3.5){
   for(let k=0;k<=4;k++)b(u+w*(k/4-.5),H*.5,v,.081,H,.081,pine);
   for(let j=0;j<6;j++)b(u,.43+j*.598,v,w,.024,.021,steel);
   continue;
  }
  b(u,.224,v,w,.562,d,stone);
  b(u,H-.046,v,w+.094,.139,d+.094,cream);
  const n=Math.floor(Math.max(w,d)/.374);
  for(let j=1;j<n;j++)b(u+(w>d?w*(j/n-.5):0),.831,v+(d>w?d*(j/n-.5):0),.045,1.163,.046,pine);
  if(H>3){
   b(u,2.152,v,w,H,d,ivory);
   h.ball(u,4.706,v,.422,.463,.422,night?0xffe2ab:pearl,night?'glow':'paint');
  }
 }
 for(const [x,z,w,d,H] of [[-150,115.8,16,9,5.2],[-140,35,29,11,5.49],[-12,64,6,6,4.86]]){
  b(x,H/2-.29,z,w,H-.436,d,stone);
  b(x,H-.283,z,w+.719,.437,d+.887,slate);
  for(let i=0;i<Math.floor(w/3);i++)win(h,x+3*(i-(Math.floor(w/3)-1)/2),2.184,z+d/2+.057,1.588,2.338,night);
 }
 for(const [x,z]of courts){
  b(x,-.041,z,18.53,.033,33.6,0x9c5236,'court');
  for(const w of [-5.485,-4.115,0,4.115,5.485])b(x+w,-.021,z,.063,.012,w===0?12.8:23.77,ivory);
  for(const s of both){
   b(x,-.016,z+s*11.885,11.035,.012,.063,ivory);
   b(x,-.016,z+s*6.4,8.24,.012,.054,ivory);
   b(x+s*6.4,.501,z,.112,1.1,.124,pine);
  }
  for(let j=0;j<10;j++)b(x,.055+j*.103,z,12.716,.036,.028,j<9?ink:pearl);
  for(let j=-46;j<=46;j++)b(x+j*.137,.487,z,.023,.937,.023,ink);
 }
 for(const [u,v]of [[-24,115],[-61,115],[-67,115],[-128,115],[42,143],[74,132],[46,254],[105,224]]){
  globe(h,u,v,night);bench(h,u+2.136,v,0);
 }
 for(let k=0;k<9;k++)for(const s of both)globe(h,s*5.534,24+k*29,night);
 for(const [u,v] of [[-35,107],[-92,107],[57,62],[70,245],[89,246]]){
  b(u,.166,v,11.67,.497,1.49,stone);
  for(let j=0;j<24;j++){
   const x=u-5.36+j*.466;
   h.ball(x,.639,v,.521,.387,.615,0x334e2a);
   h.ball(x,.884,v+.386*Math.sin(2*j),.19,.144,.173,j%3===2?red:pearl);
  }
 }
}
function walkers(parent){
 const group=new T.Group();
 parent.add(group);
 const play=match(group);
 const routes=[[-15,108,-128,108],[-65.2,117,-65.2,230],[6.42,18,6.42,262],[7.67,39,7.67,268]];
 const list=[];
 for(const [i,[x,z,X,Z]]of routes.entries()){
  const len=Math.hypot(X-x,Z-z),count=i>1?8:4;
  for(let j=0;j<count;j++){
   const man=resident((i*5+j*7)%16);group.add(man);
   list.push({x,z,dx:X-x,dz:Z-z,man,len,t0:(j+.29)/count,speed:i%2?-1.02:1.16});
  }
 }
 return (x,z,time,traffic)=>{
  group.visible=traffic;
  if(!traffic)return;
  play(x,z,time);
  for(const p of list){
   const d=T.MathUtils.euclideanModulo(p.t0+p.speed*time/p.len,1);
   const X=p.x+p.dx*d,Z=p.z+p.dz*d,r=(x-X)**2+(z-Z)**2;
   const o=p.man;
   o.visible=r<85**2&&r>1;
   if(!o.visible)continue;
   o.position.set(X,-.02,Z);o.rotation.y=Math.atan2(p.dx*p.speed,p.dz*p.speed);
   gait(o,Math.abs(p.speed)*time*4.3/o.scale.y,Math.abs(p.speed));
  }
 };
}


function skyline(h){
 // Light silhouettes beyond the detailed street. Reuse the same five
 // joints as the full model, including the gap between the gardens.
 const n=at(h,49,31,cathayYaw);
 n.box(0,26,0,68,52.1,20,brick);
 n.box(0,54.32,0,19,5.21,19,brick);
 for(const s of both)n.box(s*16.5,24,-14,13,48,10,brick);
 for(const [i,f] of folds.entries()){
  const g=at(h,f.u,f.v,f.yaw),H=[52.39,56.24,63.94,56.24,52.39][i];
  const pt=(j,y)=>[f.ring[j][0],y,f.ring[j][1]];
  for(let j=0;j<4;j++){
   const k=(j+1)%4;
   g.quad(pt(j,0),pt(k,0),pt(k,H),pt(j,H),0xbfaa95);
  }
  g.quad(...f.ring.map((_,j)=>pt(j,H)),slate);
  if(i===2){
   g.box(0,67.7,-7.75,16.6,7.7,15.3,cream);
   g.box(0,74.74,-7.87,9.97,6.52,14.643,stone);
  }
 }
}
export function mercierStreet(scene,night,map){
 const parts=[];
 let move;
 function add(name,draw){
  const surfaces=new Map([['paint',new T.MeshLambertMaterial({side:T.DoubleSide})]]);
  for(const kind of ['lawn','court']){
   const copy=map?.clone();copy?.repeat.set(...(kind==='lawn'?[13,18]:[2,4]));
   surfaces.set(kind,new T.MeshLambertMaterial({map:copy||null}));
  }
  const h=hall(surfaces);
  if(typeof document==='undefined')h.sign=()=>{};
  draw(h,night);
  const o=finish(h,name);o.rotation.y=angle;o.position.set(-3867,0,366);
  scene.add(o);return o;
 }
 return (x,z,time,traffic=true)=>{
  const [u,v]=local(x,z),d=(u+1)**2+(v-139)**2;
  for(const [i,[name,draw,range]] of [
   ['华懋公寓',mansions,976],['峻岭公寓',grosvenor,976],['茂名公寓',gardens,662],
   ['法国总会',cercle,774],['迈尔西爱路花园',landscape,740]
  ].entries()){
   if(d<range**2&&!parts[i])parts[i]=add(name,draw);
   if(parts[i])parts[i].visible=d<range**2;
  }
  const far=d>=976**2&&d<(night?1370:1820)**2;
  if(far&&!parts[5])parts[5]=add('迈尔西爱路远景',skyline);
  if(parts[5])parts[5].visible=far;
  if(d<258**2&&traffic&&!move)move=walkers(parts[4]);
  if(move)move(u,v,time,traffic&&d<258**2);
 };
}
