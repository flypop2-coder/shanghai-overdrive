export function runwayAt(runways,x,z) {
  for(const r of runways){
    const dx=r.b[0]-r.a[0], dz=r.b[1]-r.a[1], length2=dx*dx+dz*dz;
    const t=((x-r.a[0])*dx+(z-r.a[1])*dz)/length2;
    if(t>=0 && t<=1 && Math.hypot(x-r.a[0]-t*dx,z-r.a[1]-t*dz)<=r.width/2)return r;
  }
  return null;
}
const labels=[
  [28795,8236,'T1'],[29416,8067,'T2'],[29318,10039,'S1'],[29969,9852,'S2'],
  [29057,9176,'塔台'],[31907,9295,'东塔台'],[30435,11833,'T3 在建'],
];
const halfJet=[[.065,.085],[.065,.34],[.5,.59],[.5,.66],[.065,.54],[.055,.83],[.19,.94],[.19,.99],[0,.95]];
const jetOutline=[...halfJet,...halfJet.slice(0,-1).reverse().map(([u,v])=>[-u,v])];
function parkedJets(c,aircraft,scale,compact,box){
  if(!aircraft || scale<.12)return;
  c.save();
  c.lineJoin='round';c.lineWidth=1.25/scale;c.strokeStyle='#182627';
  for(const plane of aircraft){
    const {x,z,length,span,yaw}=plane;
    if(box && (x<box[0]-length||z<box[1]-length||x>box[2]+length||z>box[3]+length))continue;
    c.save();c.translate(x,z);c.rotate(-yaw);
    const l=Math.max(length,8/scale),w=Math.max(span,7/scale);
    c.translate(0,-.12*l);
    c.fillStyle=plane.relocated?'#d5ff67':'#ffe09b';
    c.beginPath();c.moveTo(0,0);
    for(const [u,v] of jetOutline)c.lineTo(w*u,l*v);
    c.closePath();c.stroke();c.fill();
    c.restore();
    if(!compact&&scale>.55){
      c.fillStyle='#d5ff67';
      c.beginPath();c.arc(plane.door.x,plane.door.z,2.7/scale,0,Math.PI*2);c.stroke();c.fill();
    }
  }
  c.restore();
}
export function drawPvgMap(c,data,scale,compact,box){
  c.save();
  c.lineCap='butt';c.strokeStyle='#8e9b9c';c.fillStyle='#d7e3df';
  c.textAlign='center';c.textBaseline='middle';
  c.font='600 '+12/scale+'px system-ui, sans-serif';
  for(const {a,b,ref,width} of data.runways){
    c.setLineDash([]);c.lineWidth=Math.max(1.2/scale,width);
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();
    if(scale<.03 || compact)continue;
    const [near,far]=ref.split('/');
    c.fillText(near,a[0],a[1]-12/scale);c.fillText(far,b[0],b[1]+12/scale);
  }
  parkedJets(c,data.aircraft,scale,compact,box);
  if(!compact && scale>=.20){
    // Stand labels remain on the airport chart even when a player borrows a jet.
    c.fillStyle='#d5c899';c.strokeStyle='#142124';c.lineWidth=2.7/scale;
    const planes=new Map(data.aircraft?.filter(p=>!p.relocated).map(p=>[p.ref,p]));
    for(const s of data.stands??[]){
      const [x,z]=s.point;
      const plane=planes.get(s.ref);
      if(!plane)c.fillRect(x-1.7/scale,z-1.7/scale,3.4/scale,3.4/scale);
      if(scale>=.48){
        const offset=plane?plane.length*.12+9/scale:0;
        const a=plane?x-Math.sin(plane.yaw)*offset:x,b=plane?z-Math.cos(plane.yaw)*offset:z-6/scale;
        c.strokeText(s.ref,a,b);c.fillText(s.ref,a,b);
      }
    }
    c.fillStyle='#d7e3df';
  }
  if(!compact && scale>=.07){
    c.strokeStyle='#233338';c.lineWidth=3/scale;
    for(const [x,z,text] of data.labels??labels){c.strokeText(text,x,z);c.fillText(text,x,z)}
  }
  c.restore();
}
