import {detailKit,frame} from './pujiang-detail.js';
import {play} from './playground-site.js';
import {parkedCycles} from './shared-bicycles.js';

// The district places the delivery zone on the north plaza near Exit 2.
// Its size, graphic treatment, and parked vehicle mix are illustrative.
export function deliveryPanel(g){
  g.fillStyle='#165955';g.fillRect(0,0,1024,256);
  g.fillStyle='#fff';g.textAlign='left';g.textBaseline='middle';
  g.font='bold 168px Helvetica,Arial';g.fillText('P',33,135);
  g.fillRect(175,41,4,176);
  g.font='bold 67px "PingFang SC",system-ui,sans-serif';
  g.fillText('外卖小哥非机动车配送停放点',219,90,773);
  g.fillStyle='#c7e7db';g.font='bold 42px "PingFang SC",system-ui,sans-serif';
  g.fillText('白玉兰广场　北广场',224,184);
  g.fillStyle='#fff';g.fillRect(907,137,18,65);
  g.beginPath();g.moveTo(867,185);g.lineTo(916,232);g.lineTo(965,185);g.fill();
}

export function deliverySign({k,walls},index){
  const a=play(-44.031,-3.607),b=play(-43.93,-1.889),at=frame(a,b);
  const l=at.lengthM,steel=0x6a746e,post=at(l/2);
  k.tube(post,post,.15,2.271,.043,steel,k.solid,8);
  k.tube(post,post,.152,.333,.084,0x434a48,k.solid,8);
  k.beam(a,b,1.841,.1,.459,0x3f5651);
  k.sign(at(l,-.064),at(0,-.064),1.854,.431,index);
  k.sign(at(0,.064),at(l,.064),1.854,.431,index);
  walls.push({ring:play.rect(-44.043,-2.85,-43.874,-2.649),base:.15,height:2.152});
}

// Local X points towards the front tyre, Z across the handlebars.
function scooter(boxColor){
  const k=detailKit(),b=k.solid,rubber=0x222529,graphite=0x383d41,metal=0x989b99;
  const tube=([x,y,z=0],[u,h,w=0],r,color,n=5)=>k.tube([x,z],[u,w],y,h,r,color,b,n);
  const box=(x,w,d,y,h,color)=>k.block([[x-w,-d],[x+w,-d],[x+w,d],[x-w,d]],y,h,color);
  const paint=boxColor===0x258fcc?0xe6e7dc:0x343b40;
  for(const x of [-.517,.554]){
    const rim=(i,r)=>[x+Math.cos(i*Math.PI/9)*r,.248+Math.sin(i*Math.PI/9)*r];
    for(let i=0;i<18;i++){
      tube(rim(i,.207),rim(i+1,.207),.041,rubber,6);
      tube(rim(i,.161),rim(i+1,.161),.016,metal);
      if(i%3===1)tube([x,.248],rim(i,.167),.017,metal);
      if(i>=1&&i<=8)tube(rim(i,.279),rim(i+1,.279),.026,paint);
    }
    tube([x,.248,-.068],[x,.248,.068],x<0?.104:.069,graphite,8);
  }
  for(const side of [-1,1]){
    const z=side*.079;
    tube([-.518,.25,z],[-.151,.218,z],.034,graphite);
    tube([-.517,.25,z],[-.377,.612,z],.021,metal);
    tube([.554,.248,z],[.418,.714,z],.02,metal);
    tube([.376,1.032,z*2.66],[.328,1.032,z*4.18],.024,rubber);
    tube([.381,1.031,z*2.74],[.391,1.206,z*3.71],.009,metal);
    tube([.391,1.206,z*3.3],[.391,1.226,z*4.19],.045,graphite);
    tube([-.622,.435,z],[-.688,.798,z],.012,metal);
  }
  box(.018,.332,.154,.157,.104,graphite);
  box(.052,.231,.157,.193,.031,paint);
  box(-.227,.121,.14,.259,.364,paint);
  box(-.311,.227,.157,.557,.109,paint);
  box(-.297,.236,.15,.664,.077,rubber);
  tube([.298,.236],[.392,.826],.092,paint,8);
  tube([.389,.811],[.37,1.026],.038,graphite);
  tube([.386,1.025,-.272],[.386,1.025,.272],.021,metal);
  box(.392,.068,.128,.881,.119,paint);
  box(.461,.013,.094,.903,.081,0xf5ecd1);
  tube([-.182,.186],[-.267,.02,.158],.012,graphite);
  // Insulated rear box, lid, strap and reflectors.
  box(-.654,.249,.206,.766,.042,graphite);
  box(-.654,.216,.197,.806,.373,boxColor);
  box(-.654,.228,.208,1.155,.052,graphite);
  box(-.654,.221,.204,1.206,.028,boxColor);
  for(const y of [.866,1.052])box(-.654,.222,.2,y,.023,0xfaf2d6);
  box(-.876,.016,.044,1.041,.157,graphite);
  box(-.745,.02,.094,.712,.051,0xb12426);
  return b;
}

export function deliveryBikes(model,rows){
  return parkedCycles(model,rows,scooter,[0xe9a825,0x258fcc],'白玉兰北广场 · 配送车辆');
}
