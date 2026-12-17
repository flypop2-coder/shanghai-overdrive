// All station distances are shared with the physics path. The headwall is
// the covered boundary. The perforated daylight screen is on the open side.
function transition(ctx,s,entering,screen){
  const {inside,width,station,road,shell,lamps,words,row,c,signal}=ctx;
  if(!inside(s))return;
  const dir=entering?1:-1,p=road.at(s),w=width(s)+.38;
  const face=s-dir*.024;
  const top=(screen?.94:1.11)-p.y;
  row(shell,s,-w,w,4.953,top,c.pale);
  row(shell,face,-w,w,top-.141,top,c.rail);
  const panel=screen?1.124:.821;
  for(let x=-w+panel;x<w;x+=panel)row(shell,face,x,x+.016,4.962,top-.147,c.divider);
  for(let h=top-.94;h>5;h-=.783)row(shell,face,-w,w,h,h+.018,c.divider);
  for(const side of [-1,1]){
    const u=side*(w-.189);
    shell.tri(station(s,u,4.5),station(s,u,4.97),station(s,u-side*.765,4.97),c.rib);
    row(lamps,face,u-side*.58,u-side*.38,4.996,5.076,c.orange);
  }
  if(!screen){
    const front=s-dir*.06;
    const h=Math.min(5.87,top-.4);
    const d=dir*Math.min(1.58,w*.574);
    words(front,28,-d,d,h,h+.352);
    words(front,29,-d,d,h-.233,h-.018);
  }
  if(entering){
    if(width(s)>3.05)for(const u of [-1.674,1.674])signal(s+.58,u,4.363);
    else signal(s+.58,0,4.363);
  }
}

function louvre(ctx,portal,direction){
  const {station,inside,shell,words,c,width,road,row}=ctx;
  const length=30.76,head=portal-direction*length;
  const x=(s,t,h)=>{
    const p=station(s,t);
    p[1]=Math.max(.786,p[1]+4.774)+h;
    return p;
  };
  const steps=17;
  for(let i=0;i<steps;i++){
    const a=head+direction*length*i/steps,b=head+direction*length*(i+1)/steps;
    if(!inside(Math.min(a,b)))continue;
    const lo=width(a)+.361,hi=width(b)+.361;
    const lip=x(a,-lo,0),upper=x(a,lo,0);
    const depth=i===0||i===9?.767:.28;
    const back=a+direction*depth;
    shell.quad(lip,upper,x(back,lo,0),x(back,-lo,0),c.metal);
    shell.quad(lip,upper,x(a,lo,.31),x(a,-lo,.31),c.stone);
    shell.quad(x(a,-lo,.31),x(a,lo,.31),x(back,lo,.31),x(back,-lo,.31),c.panel);
    for(const d of [-1,1]){
      const p=d*lo,q=d*hi;
      shell.quad(x(a,p,-.026),x(b,q,-.026),x(b,q,.383),x(a,p,.383),c.stone);
      shell.quad(x(a,p,.382),x(b,q,.382),x(b,q-d*.639,.382),x(a,p-d*.639,.382),c.pale);
      shell.quad(x(a,p-d*.639,-.028),x(b,q-d*.639,-.028),x(b,q-d*.639,.384),x(a,p-d*.639,.384),c.metal);
      if(i===0||i===9)row(shell,a,d*(lo-.447),d*lo,.069,x(a,0,.117)[1]-road.at(a).y,c.stone);
    }
  }
  if(!inside(head))return;
  // The outer face of each pair has one half of the bilingual title.
  const t=x(head,0,.31)[1]-road.at(head).y;
  const signX=head-direction*.036;
  const w=width(head),size=direction===1?.966:.59;
  row(shell,head,-w-.35,w+.35,t-.433,t+.102,c.pale);
  for(let i=-4;i<=4;i++){
    const d=i*w*.206;
    row(shell,head,d-.03,d+.032,t,t+size-.081,c.rail);
  }
  words(signX,direction===1?28:29,-direction*w*.9,direction*w*.9,t+.043,t+size);
}

function screens(ctx,s0,s1,side){
  const {inside,width,station,row,shell,glass,road,c}=ctx;
  const n=Math.ceil((s1-s0)/3.42),step=(s1-s0)/n;
  const x=(s,h,d=0)=>{
    const p=station(s,side*(width(s)+.254+d));
    p[1]=h;
    return p;
  };
  for(let i=0;i<n;i++){
    const a=s0+i*step,b=a+step;
    if(!inside(a))continue;
    const pane=(batch,h,H,col)=>batch.quad(x(a,h),x(b,h),x(b,H),x(a,H),col);
    pane(glass,1.137,2.091,c.glass);
    pane(shell,2.091,2.667,c.stone);
    for(const h of [1.143,2.083,2.609])pane(shell,h,h+.048,c.rail);
    const u=side*(width(a)+.258),base=road.at(a).y;
    row(shell,a,u-.048,u+.048,1.102-base,2.67-base,c.rail);
    shell.quad(x(a,1.1,-.042),x(a+.085,1.1,-.042),x(a+.085,2.68,-.042),x(a,2.68,-.042),c.rail);
  }
}

function gantry(ctx,s,style){
  const {inside,station,width,shell,lamps,signal,row,words,c}=ctx;
  if(!inside(s))return;
  const w=width(s),l=w+.41;
  const beam=(a,y,b,h,size,col)=>{
    const m=size*.5;
    const pt=(d,u,v)=>station(s+d,u,v);
    shell.quad(pt(-m,a,y-m),pt(-m,b,h-m),pt(-m,b,h+m),pt(-m,a,y+m),col);
    shell.quad(pt(m,a,y-m),pt(m,b,h-m),pt(m,b,h+m),pt(m,a,y+m),col);
    for(const d of [-m,m])shell.quad(pt(-m,a,y+d),pt(-m,b,h+d),pt(m,b,h+d),pt(m,a,y+d),col);
  };
  for(const sign of [-1,1]){
    const u=sign*l,d=.114;
    const p=(k,h)=>station(s+k,u-d,h);
    const q=(k,h)=>station(s+k,u+d,h);
    for(const z of [0,6.595])shell.quad(p(-d,z),p(d,z),q(d,z),q(-d,z),c.metal);
    for(const z of [-d,d])shell.quad(p(z,-.09),p(z,6.6),q(z,6.6),q(z,-.09),c.rail);
    for(const t of [-d,d])shell.quad(station(s-d,u+t,0),station(s-d,u+t,6.6),
      station(s+d,u+t,6.6),station(s+d,u+t,0),c.metal);
    for(let i=0;i<5;i++)row(shell,s-.12,u-.132,u+.132,.28+i*.184,.464+i*.184,i%2?c.black:c.orange);
  }
  for(const h of [5.22,6.48])beam(-l,h,l,h,.142,c.rail);
  const n=12;
  for(let i=0;i<n;i++)beam((i*2/n-1)*l,5.22+i%2*1.26,((i+1)*2/n-1)*l,6.48-i%2*1.26,.077,c.metal);
  if(style==='arrows'){
    for(const u of [-1.76,1.76])signal(s-.177,u,4.574);
    return;
  }
  if(style==='width'){
    row(shell,s-.094,-w-.15,w+.15,5.36,6.304,c.metal);
    words(s-.146,30,-w-.086,w+.086,5.416,6.247);
  }else{
    for(let i=0;i<2;i++){
      const a=(i-1)*w+.068,b=i*w-.068;
      row(shell,s-.094,a,b,5.068,6.536,c.metal);
      words(s-.129,i?31:4,a+.031,b-.031,5.108,6.483);
    }
    for(let k=0;k<24;k++){
      const u=w*(k/12-1);
      row(lamps,s-.031,u,u+w/12,4.481,4.58,k%2?c.orange:c.black);
    }
  }
}

export function renminPortals(ctx){
  const {road,enter,exit,tube,inside,shell,words,row,c}=ctx;
  const id=road.id;
  const east=id==='renmin-pudong',west=id==='renmin-puxi',primary=east||west;
  if(enter>.1)transition(ctx,enter,true,primary);
  if(exit<road.length-.1)transition(ctx,exit,false,primary);
  if(primary){
    louvre(ctx,enter,1);
    louvre(ctx,exit,-1);
    screens(ctx,enter-119,enter-30,1);
    screens(ctx,exit+30,exit+109,1);
    gantry(ctx,tube.start+12,west?'width':'entry');
    gantry(ctx,enter-66,'arrows');
  }else if(id==='renmin-henan-in'){
    gantry(ctx,66,'entry');
  }else if(id==='renmin-pucheng'){
    const fork=road.data.renmin.fork;
    for(const s of [fork-14,fork-55])if(inside(s)){
      for(let i=0;i<2;i++){
        const a=(i-1)*3.43+.064,b=i*3.43-.064;
        row(shell,s,a,b,4.388,4.94,c.metal);
        words(s-.027,i+25,a+.023,b-.023,4.411,4.921);
      }
    }
  }
}
