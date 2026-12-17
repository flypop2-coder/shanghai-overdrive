import { CanvasTexture, SRGBColorSpace, RepeatWrapping } from 'three';

// Hand-drawn repeat patterns. No third-party imagery in the runtime atlas.
function surface(w,h,draw,repeat=false){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const tex=new CanvasTexture(canvas);
  tex.colorSpace=SRGBColorSpace;
  tex.anisotropy=4;
  if(repeat)tex.wrapS=tex.wrapT=RepeatWrapping;
  return tex;
}

export function roofTiles(){
  return surface(256,256,g=>{
    for(let i=0;i<8;i++){
      const x=i*32;
      const strip=g.createLinearGradient(x,0,x+32,0);
      for(const [t,c] of [[0,'#282b2e'],[.09,'#60676c'],[.19,'#989b9b'],[.32,'#636970'],
        [.39,'#36393d'],[.54,'#50565c'],[.87,'#72777b'],[1,'#444952']])strip.addColorStop(t,c);
      g.fillStyle=strip;g.fillRect(x,0,32,256);
      for(let j=0;j<8;j++){
        g.fillStyle='rgba(0,0,0,'+(.13+.11*Math.sin(i*72+j*92))+')';g.fillRect(x,j*32,32,32);
        g.fillStyle='#22272b';g.fillRect(x,j*32,32,2);
        g.fillStyle='#838381';g.fillRect(x,j*32+2,32,1);
      }
    }
  },true);
}

export function timberGlass(){
  return surface(256,256,g=>{
    g.fillStyle='#482320';g.fillRect(0,0,256,256);
    for(let i=0;i<4;i++){
      const x=i*64;
      const glass=g.createLinearGradient(0,0,0,187);
      for(const [t,c] of [[0,'#1d1f24'],[.36,'#475151'],[.6,'#373c3e'],[1,'#1d2122']])glass.addColorStop(t,c);
      g.fillStyle=glass;g.fillRect(x+4,6,56,176);
      g.fillStyle='#3d1c19';
      for(let j=0;j<4;j++)g.fillRect(x+3,5+j*44,58,5);
      g.fillRect(x+30,9,4,173);
      g.fillStyle='#dbc8aa';g.fillRect(x+3,192,58,58);
      g.lineWidth=5;g.strokeStyle='#682622';
      for(let j=0;j<2;j++)for(let k=0;k<2;k++){
        const X=x+4+j*28,Y=193+k*28;
        g.beginPath();g.moveTo(X+1,Y);g.lineTo(X+1,Y+22);g.lineTo(X+21,Y+22);
        g.lineTo(X+21,Y+8);g.lineTo(X+11,Y+8);g.lineTo(X+11,Y+15);g.stroke();
      }
      g.fillStyle='#926253';g.fillRect(x+2,4,1,181);g.fillRect(x+2,185,60,2);
    }
  },true);
}

export function plaqueAtlas(){
  const labels=['亭心湖','樓茶一上海','園豫','三穗堂','南翔饅頭店','綠波廊','點春堂','九曲橋'];
  const map=surface(1024,1024,g=>{
    labels.forEach((label,i)=>{
      const x=i%2*512,y=Math.floor(i/2)*144;
      g.fillStyle='#211d19';g.fillRect(x,y,512,144);
      g.strokeStyle='#a98250';g.lineWidth=3;g.strokeRect(x+8,y+8,496,128);
      g.strokeStyle='#735137';g.lineWidth=2;g.strokeRect(x+14,y+14,484,116);
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f4ce80';
      g.font='bold '+(label.length>4?87:101)+'px "STKaiti","Kaiti SC","Songti SC",serif';
      Array.from(label).forEach((ch,k)=>g.fillText(ch,x+33+(k+.5)*446/label.length,y+75));
      g.fillStyle='#a63722';g.fillRect(x+25,y+94,14,18);
    });
    g.fillStyle='#b5aa91';g.fillRect(0,144,512,144);
    g.strokeStyle='#6b604e';g.lineWidth=4;g.strokeRect(7,151,498,130);
    g.font='bold 115px "STKaiti","Kaiti SC","Songti SC",serif';
    for(const [i,ch] of ['園','豫'].entries()){
      g.fillStyle='#e1d5b7';g.fillText(ch,158+i*196,220);
      g.fillStyle='#655f50';g.fillText(ch,155+i*196,217);
    }
    g.fillStyle='#006b59';g.fillRect(530,600,240,160);
    g.strokeStyle='#e2e9d8';g.strokeRect(536,606,228,148);
    g.fillStyle='#fbffea';g.font='bold 91px system-ui';g.fillText('279',650,663);
    g.font='bold 27px system-ui';g.fillText('豫园老街',650,729);
    g.fillStyle='#cbaf67';g.fillRect(782,600,240,160);
    g.strokeStyle='#59432b';g.strokeRect(789,607,226,146);
    g.fillStyle='#362618';g.font='bold 108px system-ui';g.fillText('257',902,679);
    g.translate(225,800);
    g.fillStyle='#aba49d';g.fillRect(-222,-222,444,444);
    g.lineWidth=8;g.strokeStyle='#635f5a';g.strokeRect(-206,-206,412,412);
    g.strokeRect(-192,-192,384,384);
    for(let k=0;k<4;k++){
      g.rotate(Math.PI/2);
      for(let j=0;j<3;j++){
        g.beginPath();g.arc(142+j*7,134-j*15,25-j*5,0,Math.PI*1.7);g.stroke();
      }
    }
    for(let j=0;j<2;j++)for(let k=0;k<12;k++){
      g.rotate(Math.PI/6);
      g.beginPath();g.ellipse(0,72-28*j,23-j*5,69-29*j,0,0,Math.PI*2);
      g.fillStyle=j?'#aaa59f':'#928b85';g.fill();g.stroke();
    }
    g.fillStyle='#706964';g.beginPath();g.arc(0,0,21,0,Math.PI*2);g.fill();
  });
  const uv=i=>{
    const [x,y,w,h]=i===10?[783,601,238,158]:i===9?[531,601,238,158]:i===8?[5,580,440,440]:[(i%2)*512+2,Math.floor(i/2)*144+2,508,140];
    return [[x,y+h],[x+w,y+h],[x+w,y],[x,y]].map(([u,v])=>[u/1024,1-v/1024]);
  };
  return {map,uv};
}

export function stonePaving(){
  return surface(512,512,g=>{
    g.fillStyle='#77746c';g.fillRect(0,0,512,512);
    for(let y=0;y<8;y++)for(let x=-1;x<4;x++){
      const shade=Math.round(199+Math.sin(x*45+y*62)*7);
      g.fillStyle='rgb('+shade+','+(shade-4)+','+(shade-10)+')';
      g.fillRect(x*128+64*(y%2),y*64,126,62);
    }
    let seed=428;
    for(let i=0;i<31000;i++){
      seed=(seed*16807)%2147483647;
      g.fillStyle=i%2?'#8f8c8552':'#fffef252';
      g.fillRect(seed%512,(seed>>11)%512,1.25,1.25);
    }
  },true);
}
