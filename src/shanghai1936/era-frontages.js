// Original 1930s streetscape kit. The shop names are illustrative, not a
// street directory. Reference photographs (no image data embedded):
// Nanking Road signs, https://hpcbristol.net/visual/JC02-05
// Foochow Rd, https://www.virtualshanghai.net/Photos/Images?ID=25007
// Projecting shop signs, https://www.virtualshanghai.net/Photos/Images?ID=32741
// Joffre villa, https://www.virtualshanghai.net/Photos/Images?ID=1329
// Godown, https://www.virtualshanghai.net/Photos/Images?ID=34779
// Shikumen construction, https://www.shanghai.gov.cn/huangpu/index.html
import * as T from 'three';

const types=['shop','bank','shikumen','villa','old','factory'];
const shops=[
 ['鴻昌綢緞局','SILKS & SATINS'],['同和藥房','NATIONAL PHARMACY'],['永裕西服號','TAILOR & OUTFITTER'],
 ['聚興茶莊','TEA MERCHANTS'],['東亞照相館','PHOTO STUDIO'],['瑞華銀樓','GOLD & SILVER'],
 ['書籍文具','BOOKSELLERS'],['興隆南貨','PROVISIONS'],['海上鐘錶行','WATCHES & CLOCKS'],
 ['大陸飯店','RESTAURANT'],['光明眼鏡號','OPTICIANS'],['正大皮鞋店','BOOT MAKERS'],
 ['長春堂參號',''],['杏花酒樓',''],['裕記布莊','']
];
const signs=['#752823','#174743','#282728','#883529','#133139','#322428','#284137','#303339','#7b2c27'];
const names=['市廛','洋行','石庫門','花園洋房','老城廂','棧房'];
const materials=new Map();
export function releaseFrontages(){ materials.clear(); } // Owner frees maps with the scene.
function random(seed){
  let n=seed|0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}

// 60 tiles, 1920 × 864. Every surface, including trim, samples this one
// atlas. Day and night differ in window occupancy and shop illumination.
function paint(night){
  const sheet=document.createElement('canvas');
  sheet.width=1920;sheet.height=864;
  const c=sheet.getContext('2d',{alpha:false}),r=random(1929);
  const rect=(x,y,w,h,color)=>{ c.fillStyle=color;c.fillRect(x,y,w,h); };
  function wash(x,y,w,h,a,b){
    const g=c.createLinearGradient(x,y,x,y+h);g.addColorStop(0,a);g.addColorStop(1,b);
    rect(x,y,w,h,g);
  }
  function label(text,x,y,size,color,max,family='"Kaiti SC",STKaiti,"Noto Serif CJK TC",serif'){
    c.font='bold '+size+'px '+family;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
    c.fillText(text,x,y,max);
  }
  function wall(base,masonry){
    rect(0,0,192,144,base);
    if(masonry){
      const h=masonry===1?5:18;
      for(let j=0;j<144;j+=h){
        rect(0,j,192,.8,'#472c2654');
        for(let x=-h*1.5*((j/h)%2);x<192;x+=3*h){
          rect(x,j,1,h,'#c9ab8768');
          rect(x+1,j+1,h*3-1,h-1,r()<.48?'#241a1813':'#ffedd312');
        }
      }
    }
    for(let i=0;i<910;i++)rect(r()*192,r()*144,r()*1.7,r()*1.7,r()>.3?'#140e0b1c':'#ffefd72b');
    wash(0,0,192,31,'#1b0e1069','#21130d00');
    for(let i=0;i<12;i++){
      const x=5+r()*170;
      wash(x,0,1+5*r(),18+r()*89,'#3d332937','#68554700');
    }
    if(night)rect(0,0,192,144,'#11203962');
  }
  function door(x,y,w,h,arch,lit,cols,rows,frame,shop=false,trade=0){
    rect(x-4,y+h,w+8,3,'#ead3b7');wash(x-4,y+h+3,w+8,5,'#21161d94','#321e1700');
    c.save();
    if(arch){
      c.beginPath();c.moveTo(x,y+h);c.lineTo(x,y+w/2);c.arc(x+w/2,y+w/2,w/2,Math.PI,Math.PI*2);
      c.lineTo(x+w,y+h);c.closePath();c.lineWidth=8;c.strokeStyle='#decbab';c.stroke();c.clip();
    }
    const steel=cols>4;
    rect(x,y,w,h,'#332826');
    wash(x+3,y+3,w-6,h-6,...(lit?['#fff0bc','#cb833d']:night?['#35373d','#10151c']:['#414349','#19252c']));
    if(shop){
      wash(x+3,y+5,w-6,h-10,night?'#8a4d1282':'#16151db7',night?'#77330d83':'#191722bb');
      if(trade===8&&w>35){
        c.beginPath();c.arc(x+w/2,y+38,14,0,Math.PI*2);
        c.fillStyle='#c39c56';c.fill();
        c.beginPath();c.arc(x+w/2,y+38,12,0,Math.PI*2);
        c.fillStyle='#eee0b9';c.fill();
        rect(x+w/2,y+30,1,9,'#25201e');rect(x+w/2,y+38,6,1,'#25201e');
      }else if((trade===2||trade===0||trade===14)&&w>35){
        for(const offset of [14,31,46]){
          const u=x+offset;
          rect(u-1,y+9,2,39,'#917852');
          rect(u-3,y+20,6,6,'#d4a873');
          c.fillStyle=offset===31?'#764538':trade===2?'#25252a':'#c68759';
          c.beginPath();
          for(const [du,v] of [[-7,26],[0,23],[7,26],[4,36],[7,53],[-7,53],[-4,36]])c.lineTo(u+du,y+v);
          c.fill();
        }
      }else for(let i=0;i<2;i++){
        const top=y+h*(.58+i*.2);
        for(let a=x+6;a<x+w-8;a+=7){
          const s=3+r()*(trade===6?15:10);
          const tone=['#7e4330','#c39356','#ddbe7c','#516255'][Math.floor(r()*4)];
          if(trade===1||trade===9||trade===12||trade===13){
            rect(a,top-s,5,s,tone);rect(a+1,top-s-4,3,4,tone);rect(a,top-s+1,5,3,'#eac472');
          }else rect(a,top-s,6,s,tone);
        }
        rect(x+2,top,w-4,3,'#181216');
      }
      const light=c.createRadialGradient(x+w/2,y+14,1,x+w/2,y+14,24);
      light.addColorStop(0,night?'#ffdf99':'#eacf97');
      light.addColorStop(1,'#a5571900');rect(x+2,y+1,w-4,39,light);
      rect(x+w/2-4,y+11,8,3,'#ffebbd');
    }else if(r()<.7&&!steel){
      for(let j=0;j<2;j++){
        const s=4+r()*w*.27;
        for(let u=0;u<s;u+=3)rect(j?x+w-5-u:x+4+u,y+6,2,h-10,lit?'#87573655':'#c6baa745');
      }
    }
    if(!lit&&!night){
      wash(x+3,y+4,w-6,h*.50,'#adc7ce73','#a2c5cc06');
      const sheen=c.createLinearGradient(x,y,x+w*.75,y+h*.48);
      for(const [p,col] of [[0,'#a7c0d100'],[.58,'#c4dceb06'],[.59,'#adcdd228'],[1,'#d5e5f008']])
        sheen.addColorStop(p,col);
      rect(x+3,y+3,w-6,h-6,sheen);
    }
    for(let j=1;j<cols;j++)rect(x+j*w/cols-1,y,steel?1:2,h,frame);
    for(let j=1;j<rows;j++)rect(x,y+j*h/rows,w,steel?1:2,frame);
    wash(x,y,w,12,'#100b0a80','#160d0800');c.restore();
  }
  const gold=night?'#ffde8f':'#f5d597';
  const title=(k,x,y,s,w)=>label([...shops[k][0]].reverse().join(' '),x,y,s,gold,w);
  function store(k){
    const wood=signs[k%signs.length];
    wall('#92806a',2);
    rect(6,2,180,140,wood);
    rect(10,5,172,38,'#bd9560');rect(11,6,170,36,wood);
    title(k,96,shops[k][1]?19:25,shops[k][1]?22:27,154);
    label(shops[k][1],96,36,7,'#fff2d8',144,'Georgia,serif');
    rect(5,44,182,4,'#100d0a');rect(9,47,174,2,'#d0a56b');
    for(const x of [14,117])door(x,50,61,68,false,true,2,2,'#251b18',true,k);
    for(const x of [78,96]){
      rect(x,50,18,86,'#231d19');
      door(x,51,18,55,false,true,1,2,'#120d0e',true);
      rect(x+2,111,15,21,'#47312a');rect(x+2,109,3,4,'#ddb87c');
    }
    for(const x of [14,117]){
      rect(x,122,61,13,'#231c18');rect(x+2,123,57,10,wood);
      rect(x,123,61,1,'#bc9867');
    }
    rect(0,136,192,8,'#908779');rect(0,136,192,2,'#c5b49a');
    for(let x=2;x<190;x+=28)rect(x,136,1,8,'#4e4944');
  }
  function blades(k){
    for(let i=0;i<3;i++){
      const id=k*3+i,x=i*64,s=shops[id][0],color=signs[id%signs.length];
      rect(x,0,64,144,'#211510');rect(x+6,4,52,136,color);
      for(const xx of [x+9,x+53])for(let y=8;y<139;y+=6)rect(xx,y,2,2,gold);
      for(let j=0;j<s.length;j++)label(s[j],x+32,73+(j-(s.length-1)/2)*25,29,gold,36);
    }
  }
  const bases=['#caad92','#d6cbb5','#955342','#e6d4b2','#ddd0b7','#98624e'];
  function room(k,v,ground){
    const base=bases[k],lit=night&&(v===0||v===3);
    wall(base,[1,2,1,0,0,1][k]);
    if(ground&&k===2){
      // Granite architrave, twin lacquered leaves and ring pulls.
      rect(46,37,100,112,'#bfaf97');rect(55,44,82,101,'#241f1a');
      for(const x of [59,98]){
        rect(x,52,35,85,'#352d2a');rect(x+2,54,31,81,'#221e1c');
        c.strokeStyle='#b79b57';c.lineWidth=2;c.beginPath();c.arc(x<90?88:104,87,4,0,2*Math.PI);c.stroke();
      }
      rect(37,30,118,10,'#d5c6ac');rect(42,37,109,3,'#5f5248');
      rect(42,46,12,98,'#9f988c');rect(138,46,12,98,'#9f988c');
      rect(71,37,50,11,'#433121');
      for(const x of [14,159])for(let j=0;j<5;j++)rect(x+4*j,53,2,10,'#422925');
      rect(0,132,192,12,'#2319124a');
      label(v?'里慶新':'里興和',96,43,10,gold,44);return;
    }
    if(ground&&k===5){
      rect(22,19,148,130,'#473938');
      for(let j=0;j<20;j++)rect(26+j*7,25,5,119,'#63504a');
      rect(95,25,3,119,'#221915');rect(26,25,140,4,'#ba9a7a');
      for(const x of [26,103])for(let i=0;i<3;i++)rect(x,51+i*39,63,3,'#413732');
      return;
    }
    if(k===4){
      for(const x of [0,90,183])rect(x,0,9,144,'#4a3329');
      for(const y of [0,117])rect(0,y,192,8,'#47332a');
      for(let x=11;x<184;x+=43)door(x,23,39,91,false,lit,3,6,'#392c25');
      for(let x=0;x<192;x+=9)rect(x,92,3,35,'#42221b');
      rect(0,92,192,5,'#552e21');return;
    }
    if(k===1){
      if(ground){
        door(42,11,108,139,true,v===0&&night,6,6,'#362e25');
        rect(42,62,108,6,'#423125');
        if(v===1){
          rect(62,67,68,77,'#3e312a');
          for(const x of [65,97]){
            rect(x,70,30,42,'#684730');rect(x+2,72,26,38,'#b88547');
            for(let y=74;y<109;y+=9)rect(x+2,y,26,2,'#49372b');
            for(let u=x+5;u<x+28;u+=7)rect(u,72,1,38,'#49372b');
            rect(x,115,30,22,'#211e1e');rect(x+2,117,26,18,'#664236');
          }
          rect(87,102,2,16,gold);rect(103,102,2,16,gold);
        }
        for(let j=0;j<11;j++){
          c.save();c.translate(96,65);c.rotate((j-5)*Math.PI/10);
          rect(-1,-60,2,6,'#99876c');
          if(j===5)rect(-9,-64,18,14,'#c4ac8b');
          c.restore();
        }
      }
      else for(const x of [22,107])door(x,20,63,98,false,lit,3,4,'#3a3530');
      for(const x of [1,174]){
        rect(x,3,17,136,'#dbd2bd');rect(x+12,3,4,136,'#b0a389');
        rect(x-2,10,21,3,'#eee1c4');rect(x-1,15,19,3,'#9d907b');
      }
      rect(0,139,192,5,'#b6a994');return;
    }
    if(k===5){
      if(v===1||v===3){
        door(42,22,108,87,false,lit,9,5,'#282827');
      }else{
        for(const x of [29,109])door(x,18,54,85,true,lit,3,4,'#312722');
      }
      rect(0,127,192,5,'#ae8c79');
      rect(6,0,9,144,'#a96650');rect(15,0,4,144,'#4b342d');return;
    }
    if(k===3&&ground){
      for(const x of [12,148])door(x,32,32,74,true,lit,2,3,'#473b2f');
      door(65,14,62,132,true,false,3,5,'#332620');return;
    }
    for(const x of [30,111]){
      if(k===3)for(const xx of [x-15,x+52]){
        rect(xx,28,13,73,'#375249');
        for(let y=31;y<99;y+=5)rect(xx,y,13,1,'#182c23');
      }
      if(k===2){
        for(let j=0;j<9;j++)rect(x-5+j*7,18,6,10,'#d89471');
        rect(x-5,27,61,3,'#64382c');
      }
      door(x,28,51,74,k===0&&v%2===1,lit&&x===30,3,4,k===0?'#5a473a':'#393632');
    }
    if(k===2)rect(0,107,192,4,'#bf7c5f');
    if(k===0&&v===2){
      rect(25,76,61,15,'#8d4530');
      for(let j=0;j<86;j++)rect(24+r()*59,60+r()*21,4,5,r()<.5?'#496436':'#385631');
      for(let j=0;j<16;j++)rect(24+r()*59,58+r()*14,3,3,r()<.5?'#ffd19e':'#d87357');
    }
    if(k===0&&v>=2){
      rect(0,90,192,4,'#312b28');rect(0,115,192,6,'#251e1d');
      for(let x=2;x<190;x+=9)rect(x,90,2,26,'#27201f');
    }
  }
  for(let i=0;i<60;i++){
    c.save();c.translate(i%10*192,Math.floor(i/10)*144);c.beginPath();c.rect(0,0,192,144);c.clip();
    if(i<15)store(i);
    else if(i<20)blades(i-15);
    else if(i<44)room(Math.floor((i-20)/4),i%4,false);
    else if(i===50||i===51){
      rect(0,0,192,144,i===50?'#82755d':'#40352d');
      rect(3,6,186,132,i===50?'#dacaab':'#254436');
      const color=i===50?'#44372b':gold;
      label(i===50?'莊 錢 上 滬':'行 洋 泰 瑞',96,57,51,color,166);
      label(i===50?'NATIVE BANK':'TRADING CO.',96,110,21,color,150);
    }else if(i<54)room(Math.floor((i-44)/2)+1,i%2,true);
    else if(i<56){
      rect(0,0,192,144,i===54?'#534e47':'#a24d36');
      for(let j=0;j<144;j+=8){
        rect(0,j,192,1,'#180a066d');
        for(let x=2;x<192;x+=7){
          rect(x,j+1,2,7,'#130e0e50');rect(x+2,j+1,2,7,'#ffdba727');
        }
      }
    }else if(i===56){
      wall('#344531',0);
      for(let j=0;j<550;j++)rect(r()*192,r()*144,4,6,r()<.5?'#74825155':'#142b183b');
      for(let j=0;j<192;j+=14)rect(j,0,3,144,'#202922');
      for(const y of [7,126])rect(0,y,192,6,'#222822');
    }else if(i===57)rect(0,0,192,144,'white');
    else{
      wall('#a06650',1);
      label(i===58?'棧 貨 通 大':'廠 紗 棉 豐 裕',96,72,51,'#ecd6b5',178);
    }
    if(night&&i!==57){
      if(i<20||i===51)rect(0,0,192,144,'#ec853809');
      else if((i<44&&(i%4===0||i%4===3))||i===44)rect(0,0,192,144,'#1a223c27');
      else rect(0,0,192,144,'#141e3268');
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(sheet);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

// Ground datum = 0. Looking at the shop, +X points right and +Z points
// towards the road. UV gaps keep neighbouring atlas text out of mipmaps.
export function eraFrontage(kind,w,d,floors,seed,night=false,inner=false){
  const type=types.indexOf(kind);
  if(type<0)throw new RangeError('Unknown frontage '+kind);
  if(!materials.has(night)){
    const map=typeof document==='undefined'?null:paint(night);
    const Material=night?T.MeshBasicMaterial:T.MeshLambertMaterial;
    materials.set(night,new Material({vertexColors:true,map}));
  }
  const r=random(seed^0x6ad7fa3d),choose=list=>list[Math.floor(r()*list.length)];
  const [shop,bank,lane,villa,old,factory]=types.map(v=>v===kind);
  const units=Math.max(1,Math.round(w/[5.6,5.1,5.8,5.1,4.8,5.7][type]));
  const ground=[4.2,5.5,3.6,3.8,3.6,4.5][type],rise=[3.35,4,3.1,3.45,3.1,3.8][type];
  const h=ground+(floors-1)*rise,F=d/2,W=w/2,A=w/units;
  const front=F-(lane?2.42:villa?Math.min(4.6,d*.32):0);
  const chimney=factory&&r()<.4;
  const pitched=lane||villa||old||(shop&&r()<.36);
  const masonry=[0xad8870,0xcab998,0x995341,0xd9c7aa,0x774e36,0x93563e][type];
  const stone=[0xd0b99c,0xe5d6b9,0xbbad93,0xe6d6b8,0x865741,0xcdaf91][type];
  const dark=0x392e2a, metal=0x302c27,slate=0x595651;
  const white=0xffffff;
  const tint=choose([0xffeee4,0xf0e4cf,0xecf2f0,0xeff0e6,0xe0ddda,white]);
  const positions=[],uv=[],colors=[],indices=[];
  const light=new T.Color();
  function face(a,b,c,d,tex=57,color=white,shadow=1,section=-1){
    const start=positions.length/3;
    positions.push(...a,...b,...c);
    indices.push(start,start+1,start+2);
    const x=tex%10*192+(section<0?0:64*section),y=Math.floor(tex/10)*144;
    const u=(x+2)/1920,v=(x+(section<0?190:62))/1920,lo=1-(y+142)/864,hi=1-(y+2)/864;
    uv.push(u,lo,v,lo,d?v:(u+v)/2,hi);
    if(d){
      positions.push(...d);uv.push(u,hi);indices.push(start,start+2,start+3);
    }
    light.set(color).multiplyScalar(shadow*(night&&tex===57 ? .19:1));
    for(let i=0;i<(d?4:3);i++)colors.push(light.r,light.g,light.b);
  }
  function panel(x,y,z,width,height,t,color=tint,shadow=1){
    const a=x-width/2,b=x+width/2;
    face([a,y,z],[b,y,z],[b,y+height,z],[a,y+height,z],t,color,shadow);
  }
  function plane(x,y,z,width,depth,color){
    const a=x-width/2,b=x+width/2,u=z+depth/2,v=z-depth/2;
    face([a,y,u],[b,y,u],[b,y,v],[a,y,v],57,color);
  }
  function box(x,y,z,width,height,depth,color,back=false){
    const a=x-width/2,b=x+width/2,u=z+depth/2,v=z-depth/2,Y=y+height;
    panel(x,y,u,width,height,57,color);
    face([b,y,u],[b,y,v],[b,Y,v],[b,Y,u],57,color,.89);
    face([a,y,v],[a,y,u],[a,Y,u],[a,Y,v],57,color,.87);
    face([a,Y,u],[b,Y,u],[b,Y,v],[a,Y,v],57,color);
    face([a,y,v],[b,y,v],[b,y,u],[a,y,u],57,color,.52);
    if(back)face([b,y,v],[a,y,v],[a,Y,v],[b,Y,v],57,color,.78);
  }
  // Back and flank windows have less light than street-facing rooms.
  const room=()=>20+4*type+Math.floor(r()*4);
  const portal=()=>44+2*(type-1)+(r()<.5?1:0);
  const variation=Array.from({length:units},()=>shop?choose([tint,0xe0c3a8,0xbeb7a8,0xd7a18e,white]):choose([tint,tint,0xece5da,white]));
  const nDepth=Math.max(2,Math.round((front+F)/5.6));
  const shopsInRow=[], idPool=old?[3,7,9,12,13,14]:Array.from({length:12},(_,i)=>i);
  const laneGate=lane?portal():0;
  const bankGate=Math.floor(units*.5);
  for(let j=0;j<floors;j++){
    const y=j?ground+(j-1)*rise:0,Y=y+(j?rise:ground);
    for(let i=0;i<units;i++){
      const x=-W+i*A;
      let tex=room();
      if(!j){
        if(shop||old){
          if(!idPool.length)idPool.push(3,7,9,12,13,14);
          tex=idPool.splice(Math.floor(r()*idPool.length),1)[0];
          if(tex===shopsInRow[i-1]&&idPool.length)tex=idPool.shift();
          shopsInRow.push(tex);
        }else if(bank)tex=i===bankGate?45:44;
        else if(factory||(villa&&i===Math.floor(units*.45)))tex=portal();
      }
      panel(x+A/2,y,front,A,Y-y,tex,variation[i],j===floors-1 ? .96:1);
      face([x+A,y,-F],[x,y,-F],[x,Y,-F],[x+A,Y,-F],room(),tint,.76);
    }
    for(const sign of [-1,1])for(let i=0;i<nDepth;i++){
      const x=sign*W,step=(front+F)/nDepth;
      const z=sign>0?front-i*step:-F+i*step,Z=z-sign*step;
      face([x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],room(),tint,.84);
    }
  }
  // Rear rows share the masonry and window atlas, with no street fittings.
  if(!inner) streetDetails();
  function streetDetails(){
    const course=(y,H,depth,col=stone)=>box(0,y,front+depth*.47,w,H,depth,col);
    course(0,.15,.10,slate);
    course(ground-.08,.14,.23,old?dark:stone);
    course(h-.23,.23,.28,stone);
    if(!old)course(h-.36,.10,.17,bank?stone:dark);

    if(shop||old){
      const baseColors=[0x94382c,0x395849,0x7d412e,0x344548,0xb38854];
      for(let i=0;i<units;i++){
        const x=-W+(i+.5)*A,k=shopsInRow[i];
        const tone=baseColors[k%baseColors.length];
        const striped=!old&&r()<.7;
        const count=striped?9:1;
        const spread=(A-.52)/count;
        // Canvas valance under the fascia, with a thin shade on each display.
        const y=ground*.675;
        if(k===13||k===9||k===12){
          const lx=x-A*.36;
          box(lx,y-.09,F+.32,.06,.089,.48,dark);
          panel(lx,y-.29,F+.49,.037,.26,57,dark);
          const lantern=night?0xffb13d:0xdc503a;
          for(let a=0;a<6;a++){
            const point=(u,Y,R)=>[lx+Math.cos(u*Math.PI/3)*R,y-Y,F+.46+Math.sin(u*Math.PI/3)*R];
            face(point(a,.84,.12),point(a-1,.84,.12),point(a-1,.63,.21),point(a,.63,.21),57,lantern);
            face(point(a,.63,.21),point(a-1,.63,.21),point(a-1,.30,.12),point(a,.30,.12),57,lantern);
          }
          panel(lx,y-.99,F+.46,.053,.15,57,0xc78235);
        }
        if(r()>.14){
          for(let j=0;j<count;j++){
            const a=x-A*.5+.26+j*spread,b=a+spread;
            const color=j%2===1?0xecdab1:tone;
            face([a,y-.20,F+.66],[b,y-.20,F+.66],[b,y+.04,F],[a,y+.04,F],57,color);
            panel(a+spread/2,y-.33,F+.66,spread,.13,57,color,.85);
          }
        }
        box(x-A*.5+.07,0,F+.027,.14,ground-.09,.12,old?dark:stone);
        if(i===0||i%2===1||r()<.32){
          const z=F+.687,base=ground+.085+r()*.23;
          const a=x+A*.5-.27,b=a+.135,Y=Math.min(h-.37,base+2.4+r()*.65);
          const t=15+Math.floor(k/3);
          // Opposite sides have independent reading direction.
          face([b,base,z],[b,base,F+.04],[b,Y,F+.04],[b,Y,z],t,white,1,k%3);
          face([a,base,F+.04],[a,base,z],[a,Y,z],[a,Y,F+.04],t,white,1,k%3);
          panel((a+b)/2,base,z,b-a,Y-base,57,dark);
          box((a+b)/2,Y,F+.36,.17,.09,.67,metal);
        }
        if(!old&&!pitched){
          const top=.54+(i%2 ? .31:.04);
          box(x,h-.03,F-.13,A-.05,top,.33,masonry,true);
          box(x,h+top-.08,F-.13,A-.02,.085,.46,stone,true);
          panel(x,h+.08,F+.042,A*.72,top-.23,57,stone);
        }
      }
    }

    if(bank||factory){
      const frame=bank?stone:masonry;
      if(bank||!chimney){
        for(let i=0;i<=units;i++){
          const x=-W+.25+i*(w-.5)/units;
          box(x,.12,front+.1,.44,h-.46,.25,frame);
          box(x,h-.73,front+.14,.63,.29,.32,stone);
          box(x,ground-.62,front+.14,.61,.49,.30,stone);
          if(bank)for(const dx of [-.075,.075])panel(x+dx,ground+.40,F+.23,.04,h-ground-1.25,57,0xa7977c);
        }
      }
      if(bank){
        course(ground+.13,.28,.34);
        course(h,.18,.45);
        box(0,h+.18,F-.09,w,.62,.35,masonry,true);
        box(0,h+.18,F-.10,w*.37,1.02,.39,masonry,true);
        box(0,h+1.2,F-.11,w*.39,.17,.52,stone,true);
        if(seed%3!==0){
          const x=(bankGate+.5)*A-W;
          const span=Math.min(6.8,A*1.3);
          box(x,ground-.39,F+.32,span,1.26,.22,masonry,true);
          panel(x,ground-.32,F+.45,span-.12,1.13,50+(seed&1),white);
        }
        for(const s of [-1,1]){
          box(s*(W-.59),h,F-.13,1.06,1.01,.48,stone,true);
          box(s*(W-.59),h+.95,F-.13,1.14,.17,.53,masonry,true);
        }
      }else{
        box(0,h-.12,F-.12,w,.60,.28,masonry,true);
        panel(0,ground-.74,F+.35,Math.min(8,A*1.5),1.58,58+Math.floor(r()*2),white);
      }
    }

    if(lane||villa){
      // Houses behind the lane wall retain a small courtyard.
      plane(0,.022,(F+front)/2,w,F-front,villa?0x5b6741:0x544f49);
      for(let s of [-1,1])box(s*(W-.12),0,(F+front)/2,.21,2.2,F-front,masonry,true);
      if(lane){
        for(let i=0;i<units;i++){
          const x=-W+(i+.5)*A;
          panel(x,0,F,A,3.14,laneGate,tint);
          box(x,3.08,F-.025,A-.01,.12,.32,dark,true);
          const span=Math.min(1.38,A*.40);
          face([x-span,3.12,F+.06],[x+span,3.12,F+.06],[x,3.78,F+.06],null,57,stone);
          face([x-span*.74,3.21,F+.075],[x+span*.74,3.21,F+.075],[x,3.61,F+.075],null,57,masonry);
          box(x,2.40,F+.08,span*2,.18,.22,stone);
          for(const sign of [-1,1]){
            const xx=x+sign*.247*A;
            panel(xx,.03,F+.061,.216,2.37,57,stone);
            const X=xx-sign*.108,u=sign<0?F+.061:F-.005,v=sign<0?F-.005:F+.061;
            face([X,.03,u],[X,.03,v],[X,2.4,v],[X,2.4,u],57,masonry,.68);
          }
          if(i>0)box(x-A/2,0,(front+F)/2,.15,2.85,F-front,masonry,true);
        }
      }else{
        for(let i=0;i<units;i++){
          const x=-W+(i+.5)*A;
          if(i!==Math.floor(units*.45))panel(x,.09,F,A,1.49,56,tint);
          box(x-A*.5+.16,0,F-.1,.32,1.77,.34,stone,true);
          box(x-A*.5+.16,1.76,F-.1,.38,.15,.39,masonry,true);
        }
        box(W-.16,0,F-.10,.32,1.77,.34,stone,true);
        const cx=-W+(Math.floor(units*.45)+.5)*A;
        for(const s of [-1,1])box(cx+s*A*.42,0,front+.61,.34,ground,1.27,stone,true);
        box(cx,ground-.19,front+.73,A,.23,1.51,stone,true);
        box(cx,ground+.71,front+1.40,A,.06,.07,metal,true);
        plane(cx,.032,(front+F)*.5,A*.77,F-front,0xc2b198);
        for(let i=0;i<12;i++)panel(cx-A*.5+(i+.5)*A/12,ground,front+1.40,.043,.71,57,metal);
      }
    }
  }
  const roof= villa?55:54;
  let roofY=h;
  if(pitched){
    const mid=(front-F)*.5,half=(front+F)*.5;
    const pitch=Math.min(3.8,half*(villa ? .52:.32));
    const apex=h+pitch,span=villa?W*.58:W,edge=villa ? .41:.18;
    roofY=apex;
    // Hipped villa roof or parallel tiled lane roofs.
    const frontL=[-W,h,front+edge],frontR=[W,h,front+edge];
    const backL=[-W,h,-F],backR=[W,h,-F],L=[-span,apex,mid],R=[span,apex,mid];
    for(let i=0;i<units;i++){
      const u=-1+2*i/units,v=-1+2*(i+1)/units;
      face([W*u,h,front+edge],[W*v,h,front+edge],[span*v,apex,mid],[span*u,apex,mid],roof,tint);
      face([W*v,h,-F],[W*u,h,-F],[span*u,apex,mid],[span*v,apex,mid],roof,tint,.81);
    }
    for(const s of [-1,1]){
      const a=s===1?frontR:backL,b=s===1?backR:frontL;
      face(a,b,s===1?R:L,null,villa?roof:57,villa?tint:masonry);
    }
    box(0,apex-.04,mid,2*span,.14,.28,villa?0x9e523b:slate,true);
    if(villa&&(seed&1)){
      box(-W*.55,h,mid,1.03,pitch+1.32,.79,0x96513c,true);
      box(-W*.55,apex+1.22,mid,1.23,.23,.97,0xb59172,true);
    }
    if(!inner&&(lane||old)){
      for(let i=0;i<=units;i++){
        const x=-W+.069+i*(w-.138)/units;
        // Raised stepped dividing walls.
        if(i>0&&i<units&&i%2===1)continue;
        for(let j=0;j<3;j++){
          const a=mid+half*(1-j/3),b=mid-half*(1-j/3);
          const top=h+(j+1)*pitch/3+.12;
          const base=h+j*pitch/3;
          face([x+.07,base,a],[x+.07,base,b],[x+.07,top,b],[x+.07,top,a],57,stone);
          face([x-.07,base,b],[x-.07,base,a],[x-.07,top,a],[x-.07,top,b],57,stone);
          face([x-.07,base,a],[x+.07,base,a],[x+.07,top,a],[x-.07,top,a],57,stone);
          face([x+.07,base,b],[x-.07,base,b],[x-.07,top,b],[x+.07,top,b],57,stone);
          plane(x,top,mid,.16,a-b,old?slate:dark);
        }
      }
    }
  }else{
    plane(0,h,0,w,d,slate);
    if(bank||shop)box(-W*.36,h,-F*.24,w*.38,1.63,d*.32,masonry,true);
    if(factory){
      const L=-W*(chimney ? .22:.94),R=W*.94;
      for(let j=0;j<3;j++){
        const z=(1.42-j)*d*.29,b=z-d*.29,Y=h+1.38;
        face([L,h,z],[R,h,z],[R,Y,b],[L,Y,b],54,0xb4a995);
        face([R,h,b],[L,h,b],[L,Y,b],[R,Y,b],57,0x677276);
        face([R,h,z],[R,h,b],[R,Y,b],null,57,masonry);
        face([L,h,b],[L,h,z],[L,Y,b],null,57,masonry);
      }
    }
    if(chimney){
      const cx=-W*.51,cz=-F*.5,H=h+6+r()*6;
      const point=(i,y,s)=>[cx+Math.cos(i*Math.PI/4)*s,y,cz+Math.sin(i*Math.PI/4)*s];
      for(let i=0;i<8;i++){
        face(point(i,h,1.3),point(i-1,h,1.3),point(i-1,H,.63),point(i,H,.63),57,masonry);
        face(point(i,H-.48,.71),point(i-1,H-.48,.71),point(i-1,H+.1,.71),point(i,H+.1,.71),57,stone);
        face(point(i,H+.1,.71),point(i-1,H+.1,.71),[cx,H+.1,cz],null,57,dark);
      }
    }
  }
  const geo=new T.BufferGeometry(),root=new T.Group();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,materials.get(night));
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.userData.roofY=roofY;
  root.name=names[type];root.add(mesh);return root;
}
