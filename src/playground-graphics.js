// Original basketball posters and centre display. Their on-screen aspect
// ratios differ, but all share the same small lettering texture atlas.
function poster(g,n,wide=false){
  const schemes=[
    ['#122449','#007dc0','#53cfdb','#ec642d','#fff1c9'],
    ['#161d3e','#ca314e','#eb8d33','#80b3c9','#fff5d0'],
    ['#142838','#30816f','#689ccc','#f0ae42','#d2e5c4'],
  ];
  const c=schemes[n],angle=Math.PI*2;
  g.fillStyle=c[0];g.fillRect(0,0,1024,256);
  g.translate(wide?759:487,128);g.scale(wide?1.71:4.89,1);
  g.save();g.rotate(-.4);
  for(let i=0;i<14;i++){
    g.fillStyle=c[(i+n)%3+1];
    g.fillRect(26*i-158,-188,7+(i*13%17),376);
  }
  g.restore();
  for(const r of [102,91,84]){
    g.strokeStyle=c[4];g.lineWidth=r===91?6:2;
    g.beginPath();g.arc(0,0,r,0,angle);g.stroke();
  }
  g.rotate(.26+.73*n);
  const R=74;
  g.beginPath();g.arc(0,0,R,0,angle);
  g.fillStyle=c[3];g.fill();g.clip();
  g.fillStyle='#ffffff42';g.beginPath();g.arc(10,-49,70,0,angle);g.fill();
  g.strokeStyle=c[0];g.lineWidth=4.5;g.beginPath();
  g.moveTo(-R,0);g.lineTo(R,0);g.moveTo(0,-R);g.lineTo(0,R);
  for(const t of [-1,1]){
    g.moveTo(-R,23*t);g.bezierCurveTo(-21,29*t,20,95*t,R,23*t);
  }
  g.stroke();
}
export const gamePanels=[...[0,1,2].map(n=>g=>poster(g,n)),g=>{
  g.save();poster(g,0,true);g.restore();
  g.textAlign='left';g.fillStyle='#faf3dc';
  g.font='italic bold 101px Helvetica, sans-serif';g.fillText('HOOP',44,78);
  g.font='italic bold 97px Helvetica, sans-serif';g.fillText('PARK',126,168);
  g.fillStyle='#f8a73a';g.fillRect(43,216,433,7);
}];
