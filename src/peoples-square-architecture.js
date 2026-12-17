// People's Avenue. Local axes are parallel and normal to the actual street.
// Replaces just the generic shells; the neighbouring Shanghai Museum retains
// its own registered survey and materials. Measurements in metres.
// Sources: https://m.thepaper.cn/newsDetail_forward_13476005 (Grand Theatre)
// https://ghzyj.sh.gov.cn/zsdw/20191102/0032-357216.html + www.supec.org.cn
// https://zh.wikipedia.org/wiki/人民大厦_(上海) (72.5 m, wing layout)
// Secondary dimensions are photographic estimates within the OSM footprints.
const theatre=39763758, planning=39763847, mansion=1317361385, portico=1317361384;
const sites=new Map([
  [theatre,[-2735.4,-540.3,40]], [planning,[-2393.7,-778.4,43.3]],
  [mansion,[-2612.9,-634.8,72.5]], [portico,[-2612.9,-634.8,20]],
]);
export function squareBuildingRow(row) {
  const record=sites.get(row[5]);
  if(!record || record[2]===row[0])return row;
  const result=row.slice();
  result[0]=record[2];
  return result;
}

const ivory=[.71,.70,.64], stone=[.50,.501,.47], trim=[.332,.35,.347];
const joint=[.074,.079,.074], shade=[.21,.216,.219], silver=[.63,.666,.67];
const roof=[.414,.445,.43], brass=[.48,.27,.074], mica=[.57,.588,.57];
const blue=[.28,.53,.73], pale=[.68,.858,.905], smoke=[.26,.38,.46];

export function squareBuilding(id,solid,windows) {
  const site=sites.get(id);
  if (!site || !windows?.wall) return false;
  const [x0,z0]=site;
  function at(x,d,y) { return [x0+.8*x-.6*d,y,z0-.6*x-.8*d]; }
  const profile={seed:id%65536,use:6};
  let bay=0;
  function pane(a,b,c,d,n,m,tint=pale) {
    windows.wall(a,b,c,d,tint,[[0,0],[n/8,0],[n/8,m/8],[0,m/8]],
      profile,bay,bay+n,0,m);
    bay+=n;
  }
  function front(x,X,d,y,Y,col) {
    solid.quad(at(x,d,y),at(X,d,y),at(X,d,Y),at(x,d,Y),col);
  }
  function box(x,X,d,D,y,Y,col,cap=col) {
    const a=at(x,d,y), b=at(X,d,y), c=at(X,D,y), f=at(x,D,y);
    const A=at(x,d,Y), B=at(X,d,Y), C=at(X,D,Y), F=at(x,D,Y);
    solid.quad(a,b,B,A,col);solid.quad(b,c,C,B,col);
    solid.quad(c,f,F,C,col);solid.quad(f,a,A,F,col);
    solid.quad(A,B,C,F,cap);
    if(y>0)solid.quad(a,f,c,b,shade);
  }
  function curtain(x,X,d,D,y,Y,n,m,tint,depthBays) {
    const a=at(x,d,y), b=at(X,d,y), c=at(X,D,y), f=at(x,D,y);
    const A=at(x,d,Y), B=at(X,d,Y), C=at(X,D,Y), F=at(x,D,Y);
    const k=depthBays ?? Math.max(2,Math.round(n*(D-d)/(X-x)));
    pane(a,b,B,A,n,m,tint);pane(b,c,C,B,k,m,tint);
    pane(c,f,F,C,n,m,tint);pane(f,a,A,F,k,m,tint);
    solid.quad(A,B,C,F,roof);
  }
  // Independent metal chords. Each has its own normal on all four faces.
  function beam(a,b,width,col) {
    const [x,y,z]=a, u=b[0]-x,v=b[1]-y,w=b[2]-z;
    const len=Math.hypot(u,v,w), h=Math.hypot(u,w);
    const dx=h ? .5*width*w/h : width*.5, dz=h ? -.5*width*u/h : 0;
    const ax=v*dz/len,ay=(w*dx-u*dz)/len,az=-v*dx/len;
    const ring=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>
      [p[0]+i*dx+j*ax,p[1]+j*ay,p[2]+i*dz+j*az]);
    const l=ring(a),r=ring(b);
    for(let i=0;i<4;i++)solid.quad(l[i],l[(i+1)%4],r[(i+1)%4],r[i],col);
  }
  function steps(x,X,d,D,n,top) {
    for(let i=0;i<n;i++){
      const a=d+(D-d)*i/n,b=d+(D-d)*(i+1)/n, h=top*(i+1)/n;
      front(x,X,a,i ? top*i/n : -.17,h,shade);
      solid.quad(at(x,a,h),at(X,a,h),at(X,b,h),at(x,b,h),stone);
    }
    for(const a of [x,X]){
      const u=a===x?a-.48:a+.48;
      solid.quad(at(a,d,.32),at(a,D,top+.32),at(u,D,top+.32),at(u,d,.32),ivory);
      solid.quad(at(u,d,-.16),at(u,D,-.16),at(u,D,top+.32),at(u,d,.32),stone);
    }
  }
  if(id===theatre){
    // Raised east and west terraces frame the ceremonial stair.
    box(1.3,94.5,4.7,99,-.36,4.8,stone);
    steps(29,72.5,-8.1,4.7,26,4.8);
    curtain(2.3,93.3,5.5,97,4.82,25.6,42,6,pale);
    box(3,92.6,6,96.5,25.65,26.76,ivory);
    box(13.7,82,19,95,26.81,31.7,stone);
    curtain(5.1,90.8,10,93,31.78,39.08,38,2,smoke);
    box(4.7,91.2,9.65,93.3,39.1,39.68,ivory,roof);
    for(const x of [7,18,29,40,51,62,73,84])
      box(x,x+.27,9.5,10,31.75,39.09,ivory);
    for(const x of [5.85,89.8]){
      for(const d of [31,52,73]){
        curtain(x-1.32,x+1.32,d-2.5,d+2.5,26.77,31.76,2,2,blue);
      }
    }
    for(const x of [14,75]){
      for(const d of [3.83,98.34]){
        curtain(x,x+6.1,d,d+(d>90 ? 1.47 : 1.62),4.81,29.7,3,8,smoke);
        for(const dx of [0,3.05,6.10]) box(x+dx-.12,x+dx+.12,d-.17,d,4.81,30,ivory);
        for(let i=0;i<=7;i++) front(x,x+6.1,d-.08,4.8+i*3.46,4.97+i*3.46,silver);
      }
    }
    for(const h of [9,13.23,17.53,21.68,25.43]){
      front(2.3,93.3,5.32,h,h+.23,silver);
      for(const x of [2.16,93.44])
        solid.quad(at(x,5.48,h),at(x,97,h),at(x,97,h+.23),at(x,5.48,h+.23),silver);
    }
    // Twin flaring eaves with a gently rising edge. Reverse curvature of
    // the central opening is picked out by the exhibition salon behind it.
    const curve=(i,d,offset=0)=>at(1.26+93.32*i/32,d,29.9+9.56*((i-16)/16)**2+offset);
    for(let i=0;i<32;i++){
      const a=i+1;
      solid.quad(curve(i,4),curve(a,4),curve(a,98.6),curve(i,98.6),ivory);
      solid.quad(curve(i,4,.54),curve(i,98.6,.54),curve(a,98.6,.54),curve(a,4,.54),silver);
      for(const d of [4,98.6])
        solid.quad(curve(i,d),curve(a,d),curve(a,d,.54),curve(i,d,.54),ivory);
    }
    for(const i of [0,32])
      solid.quad(curve(i,4),curve(i,4,.54),curve(i,98.6,.54),curve(i,98.6),silver);
    box(29,72,2.8,5.25,10.28,10.72,ivory);
    for(let i=0;i<=11;i++)box(30+i*3.7,30.2+i*3.7,4.64,4.98,4.81,10.28,trim);
    // Flank stone cladding at the backstage box.
    for(const x of [2.12,93.48]){
      solid.quad(at(x,62,4.84),at(x,96.98,4.84),at(x,96.98,25.39),at(x,62,25.39),stone);
      const u=x+(x<50 ? -.06 : .06);
      for(let j=0;j<6;j++)solid.quad(at(u,64+5*j,11),at(u,66.8+5*j,11),at(u,66.8+5*j,19),at(u,64+5*j,19),shade);
    }
    return true;
  }
  if(id===planning){
    box(.45,57.55,3.64,59,-.31,1.21,stone);
    box(.45,20.51,.35,3.63,-.31,1.21,stone);
    box(37.49,57.55,.35,3.63,-.31,1.21,stone);
    steps(21,37,.18,3.6,7,1.21);
    // Split limestone wings: deeply inset blue stepped core, two glazed
    // spiral stairs behind white tension-rod cages.
    curtain(1.1,56.9,5.4,58,1.23,26.97,30,6,blue);
    for(const [x,X] of [[.65,11.4],[46.6,57.35],[17.5,23],[35,40.5]]){
      box(x,X,3.55,5.33,1.23,26.94,ivory);
      for(let y=10;y<25;y+=6){
        const cols=X-x>7 ? 2 : 1;
        for(let i=0;i<cols;i++){
          const u=x+(X-x)*i/cols+.6;
          front(u,u+(X-x)/cols-1.2,3.47,y,y+4.5,mica);
        }
      }
      for(const h of [9.05,15.05,21.05,26.75])front(x,X,3.39,h,h+.15,trim);
    }
    for(const x of [11.68,40.77]){
      const X=x+5.55;
      curtain(x,X,1.15,5.24,1.24,34.72,3,8,smoke);
      for(const u of [x,X])box(u-.14,u+.14,.75,1.04,1.22,35.53,ivory);
      box(x-.3,X+.3,.64,5.34,34.75,35.45,ivory);
      for(let j=0;j<11;j++){
        const y=1.28+j*3.02;
        front(x,X,1.04,y,y+.22,ivory);
        beam(at(j%2?x:X,.91,y+.11),at(j%2?X:x,.91,y+3.11),.19,silver);
      }
    }
    // Projecting glazed bow above the portal.
    const bow=(i,h)=>at(23+i*1.2,5.31-1.13*(1-((i-5)/5)**2),h);
    for(let i=0;i<10;i++){
      pane(bow(i,9),bow(i+1,9),bow(i+1,26.9),bow(i,26.9),1,3,blue);
      for(const h of [9,15,21,26.7])beam(bow(i,h),bow(i+1,h),.24,silver);
    }
    curtain(6,52,6,53,27.02,35.4,23,2,pale);
    box(5.9,52.1,5.9,53.1,35.44,35.72,stone);
    for(const x of [19.4,37.97])box(x,x+.64,.48,5.32,1.25,9.05,ivory);
    box(19.4,38.61,.48,4.01,9.08,9.73,ivory);
    for(let i=0;i<8;i++)front(19.9+i*2.28,21.8+i*2.28,.42,9.26,9.51,brass);
    // Four catenary magnolia petals under an open orthogonal lattice.
    for(const x of [14.7,43.3])for(const d of [14.8,44.2]){
      const tip=(i,j)=>at(x+13.7*i/3,d+13.7*j/3,35.84+6.94*(i*i+j*j)/18);
      for(let i=-3;i<3;i++)for(let j=-3;j<3;j++){
        solid.quad(tip(i,j),tip(i+1,j),tip(i+1,j+1),tip(i,j+1),ivory);
      }
    }
    for(let i=0;i<=20;i++){
      const x=.48+i*57.04/20,d=.48+i*58.54/20;
      const t=(i===0 || i===20) ? .31 : .16;
      box(x-t/2,x+t/2,.19,59.3,43.-t,43.,ivory);
      box(.21,57.8,d-t/2,d+t/2,43.01,43.3,ivory);
    }
    return true;
  }
  if(id===mansion){
    // Main mass behind the portico. Symmetrical central risalit, two low
    // returns, tall slotted upper floors, and the long side galleries.
    box(1.5,173,2.75,46.9,-.33,3.7,stone);
    for(const [x,X] of [[1.5,37.5],[136.4,172.8]]){
      curtain(x,X,3.35,65.9,3.72,13.35,10,3,smoke);
      for(const h of [6.9,10.1,13.24])front(x,X,3.18,h,h+.39,mica);
      box(x-.15,X+.15,3.05,66.1,13.55,14.27,ivory,roof);
      for(let i=0;i<=10;i++){
        const q=x+(X-x)*i/10;
        box(q-.15,q+.15,2.85,3.25,3.72,13.52,ivory);
      }
      box(x+5.1,X-5.1,44,58,14.31,16.1,stone,roof);
    }
    box(37.6,136.3,3.92,46.8,3.75,14.18,ivory,roof);
    const wings=[[29.2,57.7,9.8,67.95,6],[58,116.6,6.9,72.5,12],[116.9,145.4,9.8,67.95,6]];
    for(const [x,X,d,Y,n] of wings){
      const back=45.85, topY=Y-1.5;
      curtain(x,X,d,back,14.35,topY,n,14,smoke,9);
      box(x-.18,X+.18,d-.44,back+.25,topY+.02,Y,ivory,roof);
      // Deep reveals between vertical stone piers; the upper four rows
      // are continuous vertical slots at the crown.
      for(const depth of [d-.16,back+.16]){
        const lip=depth<20 ? -.34 : .34;
        for(let i=0;i<=n;i++){
          const u=x+(X-x)*i/n, w=i===0 || i===n ? .48 : .69;
          front(u-w,u+w,depth+lip,14.36,topY,ivory);
          for(const v of [u-w,u+w])solid.quad(
            at(v,depth+lip,14.36),at(v,depth-lip*.35,14.36),
            at(v,depth-lip*.35,topY),at(v,depth+lip,topY),stone);
        }
        for(let i=0;i<=10;i++){
          const y=14.37+(topY-14.37)*i/14;
          front(x,X,depth,y,y+1.23,mica);
        }
      }
      for(const u of [x-.09,X+.09]){
        for(let i=0;i<=9;i++){
          const v=d+(back-d)*i/9;
          solid.quad(at(u,v-.52,14.36),at(u,v+.52,14.36),
            at(u,v+.52,topY),at(u,v-.52,topY),stone);
        }
      }
    }
    return true;
  }
  if(id===portico){
    box(62.1,112,-11.33,.54,-.29,1.13,stone);
    curtain(62.4,111.65,-4.34,.51,1.14,11.37,16,2,smoke);
    const oval=(i,y,d=0)=>{
      const t=i/20;
      return at(62.15+t*49.68,-10.34-2.62*Math.sin(Math.PI*t)+d,y);
    };
    for(let i=0;i<20;i++){
      const n=i+1;
      solid.quad(oval(i,11.4),oval(n,11.4),oval(n,20),oval(i,20),i%2?mica:[.54,.555,.534]);
      for(const y of [11.4,20])
        solid.quad(oval(i,y),oval(n,y),at(62.15+n*2.484,.5,y),at(62.15+i*2.484,.5,y),y===20?roof:shade);
    }
    for (const i of [0,20]){
      const u=62.15+i*2.484;
      solid.quad(oval(i,11.4),at(u,.5,11.4),at(u,.5,20),oval(i,20),stone);
    }
    front(62.15,111.83,.5,11.4,20,stone);
    for(const j of [0,1,2,3,4,6,7,8,9,10]){
      const x=62.85+4.82*j,z=-9.75-1.32*Math.sin(Math.PI*j/10);
      box(x-.56,x+.56,z-.60,z+.6,1.17,11.39,mica);
      box(x-.65,x+.65,z-.67,z+.67,1.13,1.54,shade);
    }
    return true;
  }
  return false;
}
