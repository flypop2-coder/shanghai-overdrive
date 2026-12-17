import * as T from 'three';
import {shell,plaque,landing,close} from './east-rooms.js';
import {bulb,pot,clock,counterLamp,desk,stop,brass,black,ivory,walnut,sides} from './fittings.js';

const green=0x20483b,mahogany=0x45271c,red=0x741b16,blue=0x2c4143,buff=0xc59765,pi=Math.PI;
const W=384,H=480;
const titles=['','门市与取件','人像摄影室','结婚摄影室','冲印工场'];
// In-game lens only. No webcam, screenshot or network access. The
// monochrome plate survives the move to another floor and a night switch.
function lens(h,group){
 const camera=new T.PerspectiveCamera(group?29.6:24.3,W/H,.071,25);
 camera.position.set(0,1.458,.447);camera.lookAt(0,group?1.144:1.362,-4.585);
 let waiting=false;
 h.beforeDraw=(renderer,scene,state,body)=>{
  if(!waiting)return;
  waiting=false;
  const previous=renderer.getRenderTarget(),visible=body.visible;
  const target=new T.WebGLRenderTarget(W,H,{format:T.RGBAFormat,type:T.UnsignedByteType});
  try{
   const pixels=new Uint8Array(W*H*4);
   body.visible=false;
   renderer.setRenderTarget(target);renderer.clear();
   renderer.render(scene,camera);renderer.readRenderTargetPixels(target,0,0,W,H,pixels);
   const image=new Uint8Array(W*H);
   for(let i=0;i<image.length;i++){
    const v=(pixels[4*i]*.239+pixels[4*i+1]*.663+pixels[4*i+2]*.098)/255;
    image[i]=Math.round(255*Math.pow(v,.562));
   }
   state.book.plate={image,group,developed:false};
  }finally{
   body.visible=visible;renderer.setRenderTarget(previous);target.dispose();
  }
 };
 return ()=>{waiting=true;};
}
export function print(h,x,y,z,width,mode,tilt=0){
 // Develop a positive from the exact same exposure. Pack one channel and
 // expand in the fragment shader. An unexposed sheet stays blank.
 const data=new T.DataTexture(new Uint8Array(W*H),W,H,T.RedFormat);
 data.magFilter=data.minFilter=T.LinearFilter;data.needsUpdate=true;
 const m=new T.ShaderMaterial({uniforms:{plate:{value:data},amount:{value:0},negative:{value:mode==='negative'?1:0}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform sampler2D plate;uniform float amount,negative;
  void main(){
   float l=texture2D(plate,v).r;
   float grain=fract(sin(dot(floor(v*vec2(384.,480.)),vec2(12.9898,78.233)))*43758.54);
   float t=smoothstep(.007,.96,l)*(1.-.26*dot(v-.5,v-.5))+.034*(grain-.5);
   vec3 paper=vec3(.96,.904,.787);
   vec3 sepia=mix(vec3(.07,.052,.039),paper,clamp(t,0.,1.));
   vec3 emulsion=mix(sepia,(1.-t)*vec3(.89,.936,.956),negative);
   gl_FragColor=vec4(mix(paper,emulsion,amount),1.);
  }`});
 const picture=new T.Mesh(new T.PlaneGeometry(width,width*H/W),m);
 picture.position.set(x,y,z);picture.rotation.x=tilt;h.root.add(picture);
 const release=h.release;h.release=()=>{release?.();data.dispose();};
 let used;
 h.animate((t,dt,{book})=>{
  const p=mode==='framed'?book.keepsake:book.plate;
  if(p&&p!==used){used=p;data.image.data=p.image;data.needsUpdate=true;}
  m.uniforms.amount.value=!p?0:mode==='negative'?1:!p.developed?0:(mode==='print'||mode==='framed')?1:
   T.MathUtils.smoothstep(t-p.time,0,2.413);
 });
}
function stair(h){
 const b=h.box;
 for(let k=0;k<7;k++){
  b(4.077,k*.148,8.198+k*.278,2.441,.207,.285,walnut,'wood');
  b(4.077,k*.148+.102,8.198+k*.278,1.87,.029,.287,red,'velvet');
  for(const s of sides)h.cyl(4.077+s*1.168,.546+k*.148,8.198+k*.278,.047,1.11,mahogany,'wood');
 }
 for(const s of sides)h.rod([4.077+s*1.168,1.119,8.12],[4.077+s*1.168,2.013,9.882],.076,walnut,'wood');
 h.solid(4.077,9,2.66,1.881);
 for(let i=1;i<=4;i++)plaque(h,4.058,3.655-.45*i,9.733,1.944,['','壹　門 市','貳　人 像','叁　婚 照','肆　沖 印'][i]);
}
function front(h){
 const b=h.box;
 desk(h,0,-2.154,6.861,1.455,1.024);
 plaque(h,0,3.227,-9.722,6.533,'館 相 照 開 王',green);
 counterLamp(h,-2.391,1.029,-2.109);
 b(1.526,1.071,-1.891,1.442,.076,.653,green,'velvet');
 for(let j=0;j<9;j++)b(-1.087,1.047+j*.018,-2.088,.492,.016,.711,ivory,'paint',Math.sin(j)*.199);
 for(const s of sides){
  h.actor(s===1?6:0,s*1.826,-3.611,0,'clerk');pot(h,s*4.751,0,-1.897,.441);
  for(let i=-1;i<=1;i++){
   const z=i*3.09+2.037;
   b(s*5.666,2.297,z,.166,1.913,1.462,mahogany,'wood');
   b(s*5.571,2.291,z,.054,1.748,1.295,buff);
   h.ball(s*5.473,2.635,z,.033,.324,.257,walnut);
   h.ball(s*5.467,2.039,z,.036,.318,.513,blue);
  }
 }
 for(let k=-7;k<=7;k++)for(let j=0;j<7;j++){
  const x=k*.624,y=.272+j*.368;
  b(x,y,-9.396,.588,.342,.752,j%2?walnut:mahogany,'wood');
  b(x,y,-8.991,.246,.106,.072,ivory);
  b(x,y-.09,-8.967,.109,.024,.077,brass,'metal');
 }
 clock(h,-4.057,3.539,-9.489,.622);
 b(0,1.538,-1.82,.846,1.026,.078,brass,'metal');
 b(0,1.538,-1.764,.791,.983,.04,ivory);
 print(h,0,1.538,-1.735,.698,'print');
 h.hint=book=>book.plate?.developed?'回到取件台看成片':'点楼层去二楼或三楼拍照，四楼冲印';
 close(h,'proof','取件台',0,-.502,'领取照片','已取件 · 可在汇中饭店二楼客房看这张照片',[0,1.541,-.443],[0,1.538,-1.757],48,{
  use:({book,message,inspect})=>{
   if(!book.plate?.developed){message(book.plate?'请先到四楼冲印':'二楼可拍人像，三楼可拍合影');return;}
   book.keepsake=book.plate;inspect();
  }
 });
}
function studio(h,group){
 const b=h.box;
 // A plate holder, bellows with individual folds, focusing rails and a
 // brass lens. The optical centre in front of the prop defines the shot.
 for(const k of sides){
  b(.436*k,1.142,1.548,.07,.079,1.529,brass,'metal');
  b(k*1.906,2.064,-5.91,.137,4.11,.121,walnut,'wood');
 }
 for(const s of [-1,0,1])h.rod([0,1.079,1.59],[.734*s,.026,1.161+1.261*(1-Math.abs(s))],.064,walnut,'wood',8,.034);
 h.cyl(0,1.092,1.59,.287,.188,black,'metal');
 for(let j=0;j<12;j++){
  const r=.474+j*.025+(j%2===0?.074:0);
  b(0,1.458,1.089+j*.068,r,.822*r,.072,j%2?black:0x492626,'velvet');
 }
 b(0,1.458,1.972,.943,.769,.166,walnut,'wood');
 b(0,1.458,2.063,.766,.664,.042,brass);
 b(0,1.458,2.086,.728,.619,.038,black);
 b(0,1.458,1.013,.653,.641,.098,walnut,'wood');
 h.rod([0,1.458,.978],[0,1.458,.531],.172,brass,'metal',24);
 h.rod([0,1.458,.546],[0,1.458,.506],.142,black,'paint',24);
 h.rod([0,1.458,.511],[0,1.458,.496],.111,0x143346,'metal',24);
 h.solid(0,1.55,1.594,1.867);
 plaque(h,0,3.873,-6.47,3.52,group?'室 影 合':'室 像 肖');
 b(0,1.852,-6.364,6.102,3.708,.105,group?0xc8906f:0x74918b,'velvet');
 b(0,.069,-4.871,6.448,.136,3.779,walnut,'wood');
 b(0,.149,-4.86,5.403,.036,3.601,red,'velvet');
 h.solid(0,-4.868,6.516,3.809);
 for(const s of sides){
  for(let i=0;i<11;i++){
   h.cyl(s*(1.857+i*.19),1.969,-5.998+.082*(i%2),.168,3.96,group?red:green,'velvet',10,.127);
  }
  const x=s*2.679;
  h.cyl(x,1.161,-2.008,.038,2.284,black,'metal');
  h.cyl(x,.077,-2.008,.476,.117,black);
  const a=[x,2.169,-1.994],d=[x-s*.365,2.163,-2.404];
  h.rod(a,d,.198,black,'metal',20,.569);
  h.rod(d,[d[0]-s*.043,2.16,-2.46],.516,ivory,'glow',20);
  h.lamp(d[0],2.384,d[2],0xffead5,15,6.59);h.solid(x,-2.104,.89,.889);
  if(group)pot(h,s*1.308,.16,-5.293,.282);
 }
 if(group){
  h.actor(0,-.423,-4.805,.157,'idle',.176);
  h.actor(2,.417,-4.747,-.169,'idle',.176);
  for(let j=-8;j<=8;j++){
   const x=j*.157,y=2.749-.388*x*x;
   h.ball(x,y,-5.769,.14,.13,.135,ivory);
   h.ball(x,y+.101,-5.756,.082,.09,.088,j%2?red:green);
  }
 }else h.actor(6,0,-4.569,.092,'idle',.176);
 pot(h,-4.836,0,-4.701,.562);
 for(let j=0;j<5;j++)b(-4.555,.62+j*.405,2.532,1.424,.396,1.028,walnut,'wood');
 const shoot=lens(h,group);
 close(h,'bellows','看座机',1.485,.487,'观察镜头','木制座机 · 皮腔与调焦轨',[1.121,1.922,-.29],[0,1.387,1.381],44);
 close(h,'expose','拍照',0,3.026,group?'拍合影':'拍人像','按 E 回到影棚，再去四楼冲印',[0,1.458,.445],[0,group?1.144:1.362,-4.585],group?33:26,{
  use:({inspect,audio,enabled,message})=>{
   if(enabled===false){message('请先开启测试面板里的“城市行人和车辆”，模特才能入镜');return;}
   shoot();audio.stamp();inspect();
  }
 });
}

function darkroom(h){
 const b=h.box;
 desk(h,0,-2.083,8.433,1.747,.861);
 for(let j=-1;j<=1;j++){
  const x=j*2.376;
  b(x,.919,-2.091,1.48,.077,1.374,black);
  for(const s of sides){
   b(x+.718*s,.974,-2.091,.041,.104,1.357,mahogany);
   b(x,.974,-2.091+.681*s,1.438,.104,.045,mahogany);
  }
  for(const d of [-1,0,1]){
   const X=x+d*.524,z=-3.213;
   h.cyl(X,1.072,z+.391,.115,.426,green,'mirror');
   h.cyl(X,1.347,z+.391,.062,.133,walnut);
  }
 }
 print(h,0,.965,-2.089,.942,'tray',-pi/2);
 b(-2.376,1.543,-2.343,1.171,1.35,.031,black);
 print(h,-2.376,1.548,-2.312,1.01,'negative');
 for(const s of sides){
  b(s*5.394,1.874,-4.169,.564,3.724,6.632,mahogany,'wood');
  for(let j=0;j<6;j++)b(s*4.986,.621+j*.484,-4.169,.573,.087,6.321,walnut,'wood');
  h.lamp(s*2.17,2.041,-1.441,0xe33114,13,5.88);
  h.ball(s*2.17,2.73,-1.441,.18,.223,.184,0xf64018,'glow');
  h.rod([s*2.17,2.935,-1.441],[s*2.17,3.947,-1.441],.023,black);
 }
 for(let i=-6;i<=6;i++){
  b(i*.631,2.353,-5.347,.569,.781,.031,i%2?buff:ivory,'paint',i*.061);
  b(i*.631,2.762,-5.347,.071,.183,.07,woodClip);
 }
 h.rod([-5,2.701,-5.344],[5,2.701,-5.344],.014,black);
 h.actor(3,3.545,-3.494,.074,'clerk');
 h.hint=book=>book.plate?'取出底片，靠近中间的显影盘':'先到二楼或三楼拍照';
 const check=({book,inspect,message})=>book.plate?inspect():message('还没有底片，先到二楼或三楼拍照');
 close(h,'negative','看底片',-2.327,-.521,'检查底片','底片 · 明暗反相',[-2.376,1.55,-.822],[-2.376,1.548,-2.31],51,{use:check});
 close(h,'develop','冲印',0,-.494,'冲印照片','相纸显影后，可到一楼取件',[0,2.108,-1.184],[0,.981,-2.081],52,{
  use:args=>{
   if(args.book.plate){args.book.plate.time=args.t;args.book.plate.developed=true;}
   check(args);
  }
 });
}
const woodClip=0x814f32;
// Floor programme: Sun Mengying, 上海滩的照相业, Shanghai Municipal
// Civil Affairs Bureau. The exposures are simulated, not archival prints.
export function photoRoom(h){
 const f=h.level||1;
 shell(h,5.987,10,4.096,f===4?0x563328:0xdbc498);
 h.title='王开照相馆 · '+titles[f];
 stair(h);
 if(f===1)front(h);
 else if(f===4)darkroom(h);
 else studio(h,f===3);
 for(const to of [1,2,3,4])if(f!==to){
  landing(h,'studio'+to,['','一楼取件','二楼人像','三楼婚照','四楼冲印'][to],(to-1)*1.51-.35,6.83,'去'+titles[to],to,2.763,6.288,[4.077,2.612,9.7]);
 }
}

