import * as T from 'three';

// Original etched panoramas evoke the historical panels. The reliefs and
// labels share one small atlas. No interiors photographed onto doors.
export function arcadeArt() {
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;
  const g=canvas.getContext('2d');
  let seed=1929;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let view=0;view<2;view++){
    g.save();g.translate(view*512,0);g.beginPath();g.rect(0,0,512,416);g.clip();
    const b=g.createLinearGradient(0,0,0,416);
    b.addColorStop(0,'#b49970');b.addColorStop(.48,'#ebd7b0');b.addColorStop(1,'#b79970');
    g.fillStyle=b;g.fillRect(0,0,512,416);
    function line(x,y,u,v,shade='#826145'){
      g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=shade;g.stroke();
    }
    for(let j=0;j<460;j++){
      const x=random()*512,y=20+random()*378;
      line(x,y,x+2+random()*39,y,random()>.5?'#fff0cb66':'#96755233');
    }
    for(let i=0;i<2;i++)for(let x=-20;x<512;){
      const width=Math.round(27+random()*54), ground=258+21*i;
      const tower=i && x<256 && x+width>256;
      const h=tower?165:34+Math.round(random()*78+i*17),y=ground-h;
      g.globalAlpha=i?.97:.36;g.fillStyle=i?'#d5bb8d':'#b29169';g.fillRect(x,y,width,h);
      g.strokeStyle='#927252';g.strokeRect(x,y,width,h);
      for(let z=y+4;z<ground-5;z+=13){
        line(x,z,x+width,z);line(x,z+1,x+width,z+1,'#ffeabe');
        for(let t=x+4;t<x+width-6;t+=8){
          g.fillStyle='#917456';g.fillRect(t,z+3,4,7);g.fillStyle='#ffeac1';g.fillRect(t+1,z+4,3,6);
        }
      }
      if(tower){
        const mid=x+width/2;
        g.fillStyle='#95724f';g.beginPath();g.moveTo(x,y);g.lineTo(mid,y-69);g.lineTo(x+width,y);g.fill();
        for(let j=3;j<width;j+=5)line(x+j,y,mid,y-68,'#d1b68c');
      }
      x+=width+2;
    }
    for(let j=0;j<6;j++)line(0,282+j*2,512,282+j*2,'#957453');
    for(let i=0;i<6;i++){
      const x=random()*425,y=306+random()*81;
      g.fillStyle='#836246';g.beginPath();g.moveTo(x,y);g.lineTo(x+62,y);g.lineTo(x+52,y+7);g.lineTo(x+10,y+7);g.fill();
      line(x+24,y,x+24,y-65);line(x+24,y-57,x+57,y);line(x+24,y-58,x+5,y);
      g.fillStyle='#e9ce9c';g.fillRect(x+14,y-9,32,8);g.strokeRect(x+14,y-9,32,8);
    }
    for(let j=0;j<1600;j++){
      g.fillStyle=random()<.5?'#63442325':'#fff8df39';g.fillRect(random()*512,random()*416,2,2);
    }
    g.restore();
  }
  const labels=['和平饭店    PEACE HOTEL','茉莉酒廊    JASMINE LOUNGE','老年爵士吧    THE JAZZ BAR','礼宾部    CONCIERGE','外滩    THE BUND','南京东路    NANJING RD.','滇池路    DIANCHI RD.','接待处    RECEPTION','和平饭店    1929','华懋饭店    CATHAY HOTEL'];
  for(const [i,str] of labels.entries()){
    const x=i%2*512,y=420+Math.floor(i/2)*120;
    g.fillStyle='#261910';g.fillRect(x,y,512,120);
    g.strokeStyle='#cba569';g.lineWidth=2;g.strokeRect(x+6,y+6,500,108);g.strokeRect(x+11,y+11,490,98);
    g.textAlign='center';g.textBaseline='middle';g.fillStyle='#ffe192';g.font='bold 36px Georgia,"PingFang SC",sans-serif';
    g.fillText(str,x+256,y+61,470);
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const material=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,toneMapped:false});
  material.addEventListener('dispose',()=>tex.dispose());
  return material;
}

export function artworkUV(label) {
  const x=(Math.abs(label)%2)*.5, y=label<0 ? 0 : (420+120*Math.floor(label/2))/1024;
  const t=1-y-.002,b=t-(label<0?412:116)/1024;
  // Wall paths run counter-clockwise, so u increases toward the viewer's left.
  return [[x+.498,b],[x+.002,b],[x+.002,t],[x+.498,t]];
}

