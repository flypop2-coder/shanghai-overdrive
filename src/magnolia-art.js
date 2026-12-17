// Original window graphics for the banner strips and empty retail bays.
// Avoid freezing a particular tenant list or a dated event campaign.
const colors=[
  ['#663457','#dd3a58','#d7777a','#edd365','#ffe6c6','#253f49','#238775'],
  ['#e7ceb1','#347475','#cad287','#ac423b','#fff0bd','#345853','#6184b2'],
  ['#3a4374','#995555','#e3b749','#257980','#8fd7bf','#323145','#dfc76d'],
];
function windowMural(g,n){
  const c=colors[n];
  const panel=(x,y,w,h,i)=>{g.fillStyle=c[i];g.fillRect(x,y,w,h);};
  const circle=(x,y,r,i)=>{g.fillStyle=c[i];g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
  const blade=(x,y,w,h,r,i)=>{
    g.save();g.translate(x,y);g.rotate(r);
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(-w*.57,-h*.432,-w*.59,-h*.786,0,-h);
    g.bezierCurveTo(w*.47,-h*.684,w*.56,-h*.29,0,0);
    g.fillStyle=c[i];g.fill();g.restore();
  };
  panel(0,0,1024,256,0);
  panel(164,0,101,256,1);panel(704,0,94,256,6);
  for(let i=0;i<14;i++){
    const h=31+68*Math.sin(i*.921)**2;
    panel(i*78,256-h,79,h,i%3+1);
    for(let j=0;j<4;j++)panel(i*78+j*9+8,265-h,4,55,5);
  }
  circle(407,126,142,3);circle(441,142,115,6);
  circle(894,92,116,1);
  for(let i=0;i<6;i++)blade(882,227,99,150+Math.cos(i*6)*47,(i-2.5)*.51,[3,6,5,4,2,5][i]);
  for(let i=0;i<4;i++)blade(123,252,115,178+18*i,(i-1.85)*.613,[4,1,5,6][i]);
  for(const [x,r,h]of [[310,23,71],[543,42,131],[697,24,47],[755,14,92]]){
    panel(x-r,256-h,r*2,h,5);circle(x,256-h,r,5);
    panel(x-r*.58,256-h,r*1.16,h,0);circle(x,256-h,r*.58,0);
  }
  for(let i=0;i<7;i++)blade(583,130,57,82+17*Math.cos(i*3),i*.8976,i%2?2:4);
  circle(583,130,19,1);circle(583,130,10,5);
}
function streetFlag(g,n){
  const c=colors[n];
  const gradient=g.createLinearGradient(0,0,884,172);
  gradient.addColorStop(0,c[0]);gradient.addColorStop(1,c[1]);
  g.fillStyle=gradient;g.fillRect(0,0,1024,256);
  g.translate(512,98);g.scale(5,1);
  for(let i=0;i<10;i++){
    g.rotate(Math.PI/5);
    g.fillStyle=c[i%5+2];
    g.beginPath();g.ellipse(0,49,10.7,47,0,0,Math.PI*2);g.fill();
  }
  g.fillStyle='#fff';g.textAlign='center';
  g.font='bold 20px "PingFang SC", sans-serif';g.fillText('上海白玉兰广场',0,125);
}
export const artPanels=[...[0,1,2].map(i=>g=>windowMural(g,i)),...[0,2].map(i=>g=>streetFlag(g,i))];
