/**
 * SU7 roof-camera controller. ES module, metres, seconds and radians internally.
 *
 * const pilot = createSu7VideoController(); // one instance per video stream
 * const cmd = pilot.processFrame({image: video, timestamp: video.currentTime, speedMps: 8});
 * // cmd.steering: -1 left .. +1 right; throttle and brake: 0 .. 1.
 * // For the next physics tick: pilot.controls({timestamp, speedMps}).
 *
 * image can be an HTMLVideoElement, Canvas, ImageBitmap, VideoFrame or
 * {width,height,data} with top-down RGBA pixels. A rectified rightImage is
 * optional. Supply the speedometer reading for the frame and calibrated
 * vertical field of view, camera height and pitch for a different camera.
 * An optional route cue is 'left', 'right', 'keep-left', 'keep-right' or 'follow'. Detection coordinates
 * refer to the 384 × 216 analysis image. Reset on a seek or a camera cut.
 *
 * For continuous playback (the caller supplies measured speed in m/s):
 * const disconnect = driveFromVideo(video, {speedMps: t => speedAt(t),
 *   onControl: ({steering, throttle, brake}) => sendToSimulator(steering, throttle, brake)});
 * disconnect(); // releases the decoder callback and sends the braking state
 * A single video uses the monocular pipeline. A synchronized, rectified
 * stereo pair enables triangulation. Decision scores are estimates.
 */
export const roofOptics=Object.freeze({width:384,height:216,fov:55,pitch:6,heightMetres:1.435,baseline:.32});
const w=384,h=216,cx=(w-1)*.5,cy=(h-1)*.5;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const median=a=>a.sort((x,y)=>x-y)[a.length>>1];

function calibration(settings,aspect){
  const pitch=settings.pitch*Math.PI/180,sin=Math.sin(pitch),cos=Math.cos(pitch);
  const fy=h/(2*Math.tan(settings.fov*Math.PI/360)),fx=fy*(w/h)/aspect;
  const heightMetres=settings.heightMetres;
  function project(x,d,elevation=0){
    const drop=heightMetres-elevation,z=cos*d+sin*drop;
    return {x:cx+fx*x/z,y:cy+fy*(drop*cos-d*sin)/z};
  }
  function ground(x,y){
    const v=(y-cy)/fy,down=sin+v*cos;
    if(down<=.001)return {x:Infinity,d:Infinity};
    const z=heightMetres/down;
    return {x:(x-cx)*z/fx,d:z*(cos-v*sin)};
  }
  return {...settings,fx,fy,sin,cos,horizon:cy-fy*Math.tan(pitch),project,ground};
}
const standard=calibration(roofOptics,w/h);
export const projectRoad=standard.project;
function pathX(path,d){
  if(!path.length)return 0;
  let a=path[0];
  if(d<=a.d)return a.x;
  for(let i=1;i<path.length;i++){
    const b=path[i];
    if(d<=b.d)return a.x+(b.x-a.x)*(d-a.d)/(b.d-a.d);
    a=b;
  }
  return a.x;
}

function normalizeImage(){
  let surface,ctx,columns,previousWidth=0;
  const scratch=new Uint8ClampedArray(w*h*4);
  return source=>{
    const sw=source?.videoWidth??source?.displayWidth??source?.width;
    const sh=source?.videoHeight??source?.displayHeight??source?.height;
    if(!Number.isInteger(sw)||!Number.isInteger(sh)||sw<16||sh<9)return null;
    if(source.data){
      const pixels=source.data;
      if(pixels.BYTES_PER_ELEMENT!==1 || pixels.length!==sw*sh*4)return null;
      if(sw===w && sh===h)return {pixels,aspect:sw/sh};
      if(previousWidth!==sw){columns=Int32Array.from({length:w},(_,x)=>4*Math.min(sw-1,Math.floor((x+.5)*sw/w)));previousWidth=sw;}
      for(let y=0,k=0;y<h;y++){
        const row=4*sw*Math.min(sh-1,Math.floor((y+.5)*sh/h));
        for(const x of columns){const i=row+x;scratch[k++]=pixels[i];scratch[k++]=pixels[i+1];scratch[k++]=pixels[i+2];scratch[k++]=255;}
      }
      return {pixels:scratch,aspect:sw/sh};
    }
    if(source.readyState!==undefined && source.readyState<2)return null;
    try{
      if(!ctx){
        surface=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
        surface.width=w;surface.height=h;ctx=surface.getContext('2d',{willReadFrequently:true,alpha:false});
      }
      ctx.drawImage(source,0,0,w,h);
      return {pixels:ctx.getImageData(0,0,w,h).data,aspect:sw/sh};
    }catch{return null;}
  };
}

function grayscale(pixels,out){
  for(let i=0,k=0;i<out.length;i++,k+=4)out[i]=(77*pixels[k]+150*pixels[k+1]+29*pixels[k+2])>>>8;
}
function exposure(gray){
  let lo=255,hi=0,n=0,changes=0;
  for(let y=53;y<159;y+=3)for(let x=16;x<w-16;x+=5){
    const i=y*w+x,v=gray[i];lo=Math.min(lo,v);hi=Math.max(hi,v);
    if(Math.abs(v-gray[i+3])>3)changes++;n++;
  }
  return hi-lo>12 && changes>n*.006;
}

function headingEstimator(projectRoad){
  const slices=[];
  for(let d=4.25;d<=22;d+=.55){
    const indices=new Int32Array(181*3), edges=new Float32Array(181);
    for(let k=0;k<181;k++)for(let off=-1;off<=1;off++){
      const p=projectRoad((k-90)*.1+off*.22,d);
      indices[3*k+off+1]=p.x>1 && p.x<w-2 ? Math.round(p.y)*w+Math.round(p.x) : -1;
    }
    slices.push({d,indices,edges});
  }
  const candidates=[];
  for(let a=-12;a<=12;a++){
    const slope=a*.03;
    const lines=Array.from({length:51},(_,k)=>Int16Array.from(slices,({d})=>
      Math.round(((k-25)*.2+d*slope)*10)+90));
    candidates.push({slope,lines});
  }
  const support=new Float32Array(51);
  return gray=>{
    for(const {indices,edges} of slices)for(let k=0;k<181;k++){
      const start=k*3,left=gray[indices[start]],center=gray[indices[start+1]],right=gray[indices[start+2]];
      edges[k]=left===undefined || right===undefined ? 0 :
        clamp(Math.max(center-(left+right)*.5-3,.7*Math.abs(left-right)-5)/25,0,1);
    }
    let best=0,heading=0;
    for(const candidate of candidates){
      let strongest=0;
      for(let k=0;k<51;k++){
        const line=candidate.lines[k];let sum=0;
        for(let i=0;i<slices.length;i++)sum+=slices[i].edges[line[i]]??0;
        support[k]=sum/slices.length;
        if(support[k]>support[strongest])strongest=k;
      }
      let second=0;
      for(let k=0;k<51;k++)if(Math.abs(k-strongest)>4)second=Math.max(second,support[k]);
      const score=support[strongest]+.7*second;
      if(score>best){best=score;heading=candidate.slope;}
    }
    return {heading,strength:clamp((best-.65)/.7,0,1)};
  };
}

// Locate paint ridges and colour transitions on horizontal slices of the road
// in metres. Combining both borders and linking successive slices avoids
// steering into the next lane every time a dashed marking disappears.
const stations=[4.45,5.25,6.2,7.8,10,12.8,16.4,21,27,35,46];
function transverseMark(marks,d){
  return !!marks && ((marks.crosswalk && d>marks.crosswalk.distance-1.6 && d<Math.max(marks.crosswalk.farDistance,marks.crosswalk.distance+3.8)+1.4) ||
    (marks.stopLine && Math.abs(d-marks.stopLine.distance)<.85));
}
function laneProfile(rgb,gray,previous,vanishing,optics,marks) {
  const {project:projectRoad,cos,sin,heightMetres,fx:focal}=optics;
  const samples=[];
  for(const d of stations.slice(0,3)) for(let i=-5;i<=5;i++){
    const p=projectRoad(i*.23,d);
    samples.push(Math.round(p.y)*w+Math.round(p.x));
  }
  const road=[0,1,2].map(c=>median(samples.map(i=>rgb[4*i+c])));
  const base=.30*road[0]+.59*road[1]+.11*road[2];
  const roadDiff=i=>{
    const r=rgb[4*i]-road[0],g=rgb[4*i+1]-road[1],b=rgb[4*i+2]-road[2];
    return .65*Math.abs(gray[i]-base)+.65*Math.abs(r-g)+.65*Math.abs(b-g);
  };
  const tolerance=13+.27*base, slices=[];
  const step=.16, half=72;
  let contrast=0;
  for(let row=0;row<stations.length;row++){
    const d=stations[row], p=projectRoad(0,d), scale=focal/(cos*d+sin*heightMetres);
    const y=clamp(Math.round(p.y),1,h-2);
    const at=x=>y*w+clamp(Math.round(cx+x*scale),1,w-2);
    const limit=(w/2-4)/scale, extent=Math.min(12,limit);
    const edges=[];
    for(let side=-extent+.40;side<extent-.40 && !transverseMark(marks,d);side+=.12){
      const center=at(side),lo=at(side-.34),hi=at(side+.34);
      const ridge=gray[center]-Math.max(gray[lo],gray[hi]);
      // A longitudinal marking continues into neighbouring scanlines. A zebra
      // stripe often ends abruptly in the forward direction on both sides.
      const along=clamp(Math.round(2.5*scale/28),1,5);
      const verticalDrop=gray[center]-Math.min(gray[center-along*w],gray[center+along*w]);
      const paint=clamp((ridge-4)/(10+base*.16),0,1)*(verticalDrop>ridge*.80+8 ? .25 : 1);
      const l=roadDiff(lo),r=roadDiff(hi);
      const edge=clamp((Math.max(l,r)-tolerance)/tolerance,0,1)*clamp(1-Math.min(l,r)/tolerance,0,1);
      const score=Math.max(paint,edge*.80);
      contrast=Math.max(contrast,Math.abs(gray[lo]-gray[hi]),ridge);
      if(score>.17) edges.push({x:side,score});
    }
    const values=new Float32Array(half*2+1), paintScores=new Float32Array(values.length);
    const surfaceScores=new Float32Array(values.length);
    values.fill(-1.2);
    for(let k=0;k<values.length;k++){
      const x=(k-half)*step;
      if(Math.abs(x)+.95>extent)continue;
      let left=0,right=0;
      for(const line of edges){
        const offset=line.x-x,dist=Math.abs(offset);
        if(dist<1.08 || dist>2.30)continue;
        const fit=line.score*clamp(1-Math.abs(dist-1.70)/.68,0,1);
        if(offset<0)left=Math.max(left,fit);else right=Math.max(right,fit);
      }
      let paved=0;
      for(const dx of [-.85,-.4,0,.4,.85]) paved+=clamp(1-roadDiff(at(x+dx))/(tolerance*1.7),0,1)/5;
      paintScores[k]=Math.min(1,.75*Math.max(left,right)+.50*Math.min(left,right));
      surfaceScores[k]=paved;
      values[k]=paintScores[k]+.92*paved;
    }
    slices.push({d,values,paintScores,surfaceScores});
  }
  // Score entire continuous lane hypotheses. At junctions a stripe may be
  // transverse or missing: it must agree with the other depths to win.
  // Follow the nearest plausible boundaries outwards to disambiguate adjacent
  // parallel lanes on a multi-lane street, then fit a smooth arc to all rows.
  let localCenter=0,localHeading=0,lastD=0;
  for(const slice of slices){
    const delta=slice.d-lastD,prediction=localCenter+localHeading*delta;
    let best=-Infinity,center=localCenter;
    for(let k=0;k<slice.values.length;k++){
      const x=(k-half)*step;
      const value=slice.values[k]-.59*Math.abs(x-prediction)-.13*Math.abs(x-localCenter);
      if(value>best){best=value;center=x;}
    }
    localHeading=clamp(.45*localHeading+.55*(center-localCenter)/delta,-.5,.5);
    const k=Math.round(center/step)+half;
    if(slice.paintScores[k]<.25)localHeading*=.4;
    localCenter=center;lastD=slice.d;slice.local=center;
  }
  let bestScore=-Infinity,bestOffset=0,bestHeading=0,bestCurve=0;
  for(let shift=-6;shift<=6;shift++)for(let angle=-8;angle<=8;angle++)for(let bend=-7;bend<=7;bend++){
    const offset=shift*.25, heading=angle*.055, curve=bend*.012;
    let score=-.24*Math.abs(offset)-1.8*Math.abs(heading)-15*Math.abs(curve);
    score-=26*vanishing.strength*Math.abs(heading+curve*11-vanishing.heading);
    for(let i=0;i<slices.length;i++){
      const {d,values}=slices[i];
      const x=offset+heading*d+.5*curve*d*d;
      const k=Math.round(x/step)+half;
      const weight=i<6?1:.75;
      score+=weight*((values[k]??-1.2)-.42*Math.min(3,Math.abs(x-slices[i].local)));
      if(previous)score-=weight*.12*Math.min(2,Math.abs(x-previous[i].x));
    }
    if(score>bestScore){bestScore=score;bestOffset=offset;bestHeading=heading;bestCurve=curve;}
  }
  const path=[];let support=0,totalPaint=0;
  for(const {d,paintScores,surfaceScores} of slices){
    const x=bestOffset+bestHeading*d+.5*bestCurve*d*d;
    const k=Math.round(x/step)+half;
    path.push({x,d});support+=surfaceScores[k]??0;totalPaint+=paintScores[k]??0;
  }
  const paint=totalPaint/path.length;
  const confidence=clamp((.60*support/path.length+.40*paint)*clamp(contrast/12,0,1),0,1);
  return {path,confidence,paint,road,contrast,offset:bestOffset,heading:bestHeading,curve:bestCurve};
}

function stereoCost(a,b,i,j,offsets){
  let sum=0;
  for(const o of offsets)sum+=Math.abs(a[i+o]-b[j+o]);
  return sum;
}

// Sparse rectified block matching. Triangulated points above the road plane
// vote into lateral/longitudinal cells. Repeated stripes must also pass a
// reverse correspondence and a uniqueness check.
export function createStereoOccupancy(optics){
  const {width:w,height:h,baseline,heightMetres}=optics;
  const focal=optics.fx??h/(2*Math.tan(optics.fov*Math.PI/360)),fy=optics.fy??focal;
  const cx=(w-1)/2,cy=(h-1)/2,angle=optics.pitch*Math.PI/180;
  const sin=Math.sin(angle),cos=Math.cos(angle);
  const offsets=[-2*w-2,-2*w,-2*w+2,-w-1,-w+1,-2,0,2,w-1,w+1,2*w-2,2*w,2*w+2];
  const costs=new Float32Array(31);
  const cols=24, bins=new Uint16Array(cols*28), lowerSupport=new Uint8Array(bins.length);
  return (left,right,path)=>{
    bins.fill(0);lowerSupport.fill(0);
    for(let y=Math.round(cy-fy*Math.tan(angle)-14);y<h*.75;y+=3){
      for(let x=34;x<w-32;x+=4){
        const i=y*w+x;
        let lo=255,hi=0;
        for(const o of offsets){lo=Math.min(lo,left[i+o]);hi=Math.max(hi,left[i+o]);}
        if(hi-lo<9)continue;
        let best=Infinity,which=0;
        for(let d=0;d<=30;d++){
          costs[d]=stereoCost(left,right,i,i-d,offsets);
          if(costs[d]<best){best=costs[d];which=d;}
        }
        if(which<2 || which===30 || best>offsets.length*13)continue;
        let rival=Infinity;
        for(let d=0;d<=30;d++)if(Math.abs(d-which)>1)rival=Math.min(rival,costs[d]);
        if(rival<best*1.24+9)continue;
        const subpixel=(costs[which-1]-costs[which+1])/(2*Math.max(1,costs[which-1]+costs[which+1]-2*best));
        const z=focal*baseline/(which+Math.max(-.5,Math.min(.5,subpixel)));
        const yRay=(y-cy)/fy;
        const distance=z*(cos-yRay*sin), lateral=(x-cx)*z/focal;
        const elevation=heightMetres-z*(sin+yRay*cos);
        if(distance<2.3||distance>33||Math.abs(lateral)>5.8||elevation<.28+.007*distance||elevation>3.25)continue;
        let consistent=true;
        for(let d=0;d<=30;d++){
          if(Math.abs(d-which)>1 && stereoCost(right,left,i-which,i-which+d,offsets)+6<best){consistent=false;break;}
        }
        if(consistent){
          const bin=Math.floor(distance/1.25)*cols+Math.floor((lateral+6)*2);
          bins[bin]++;
          if(elevation<.95)lowerSupport[bin]=1;
        }
      }
    }
    let gap=Infinity;
    const occupied=[],cells=[];
    for(let row=1;row<27;row++)for(let col=1;col<cols-1;col++){
      const i=row*cols+col,n=bins[i];if(!n)continue;
      const votes=n+bins[i-1]+bins[i+1]+bins[i-cols]+bins[i+cols];
      if(votes<4 || (n<2 && votes<7))continue;
      // Repetitive facades can produce a floating cluster of false stereo
      // matches. A road obstacle must also have support closer to the pavement.
      let grounded=false;
      for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++)
        grounded ||= !!lowerSupport[i+v*cols+u];
      if(!grounded)continue;
      const x=(col+.5)*.5-6,d=(row+.5)*1.25;
      const cell={x,d};cells.push(cell);
      if(!path.length)continue;
      const j=path.findIndex(p=>p.d>=d);
      const next=path[j<0?path.length-1:j], prev=path[Math.max(0,j-1)];
      const center=j>0?prev.x+(next.x-prev.x)*(d-prev.d)/(next.d-prev.d):next.x;
      // The camera sits over the front seats. Near the bumper the swept
      // footprint is straight; further ahead it follows the planned arc.
      const blend=Math.max(0,Math.min(1,(d-2)/6));
      const swept=center*blend*blend*(3-2*blend);
      if(Math.abs(x-swept)<1.36){gap=Math.min(gap,d);occupied.push(cell);}
    }
    return {gap,occupied,cells};
  };
}


const roadDepths=[4.4,5.4,6.6,8,9.8,12,14.6,17.7,21.5,26,32,39,48,58];
const roadBrightness=(r,g,b)=>.30*r+.59*g+.11*b;
function colourDistance(rgb,i,reference){
  const r=rgb[4*i]-reference[0],g=rgb[4*i+1]-reference[1],b=rgb[4*i+2]-reference[2];
  return Math.abs(roadBrightness(r,g,b))+.85*Math.abs(r-g)+.6*Math.abs(b-g);
}

// A kerb is a continuous step between two surface materials. Short bright
// ridges with the same asphalt on both sides are paint. Track the steps in
// ground metres to retain a bend when the lane paint vanishes.
function curbTraces(rgb,gray,optics,road,marks) {
  const {project}=optics,lines=[];
  for(let row=0;row<roadDepths.length;row++){
    const d=roadDepths[row],yp=clamp(Math.round(project(0,d).y),2,h-3);
    const scale=project(1,d).x-cx,spread=Math.max(1,Math.round(.45*scale));
    const jump=Math.max(1,Math.round(.18*scale)),pad=2*spread+2,candidates=[];
    for(let x=pad;x<w-pad;x+=jump){
      const i=yp*w+x;
      const left=i-spread,right=i+spread,ll=i-2*spread,rr=i+2*spread;
      const l=(gray[left]+gray[ll])*.5,r=(gray[right]+gray[rr])*.5;
      const ridge=gray[i]-Math.max(l,r);
      const change=Math.abs(l-r)+.52*Math.abs((rgb[4*left]-rgb[4*left+1])-(rgb[4*right]-rgb[4*right+1]));
      if(change<9 || ridge>change*1.25+9)continue;
      const ld=colourDistance(rgb,left,road)*.55+colourDistance(rgb,ll,road)*.45;
      const rd=colourDistance(rgb,right,road)*.55+colourDistance(rgb,rr,road)*.45;
      const inside=ld<rd?-1:1;
      if(Math.min(ld,rd)>47 || Math.abs(ld-rd)<5)continue;
      const strength=clamp((change-7)/24,0,1)*clamp(1-Math.min(ld,rd)/62,.12,1);
      if(strength<.17)continue;
      const lateral=(x-cx)/scale;
      if(transverseMark(marks,d) && Math.abs(lateral)<8)continue;
      const prev=candidates.at(-1);
      if(prev && prev.inside===inside && lateral-prev.x<.70){
        if(strength>prev.strength)Object.assign(prev,{x:lateral,strength});
      }else candidates.push({x:lateral,d,inside,strength});
    }
    const used=new Set();
    for(const q of candidates.sort((a,b)=>b.strength-a.strength)){
      let best,rank=Infinity;
      for(const line of lines){
        const last=line.points.at(-1),delta=d-last.d;
        if(used.has(line)||line.inside!==q.inside||row-line.row>2)continue;
        const error=Math.abs(q.x-last.x-line.slope*delta);
        if(error>.38+delta*.43)continue;
        const cost=error/Math.max(.65,delta)+.085*(row-line.row-1)-.028*Math.min(6,line.points.length);
        if(cost<rank){rank=cost;best=line;}
      }
      if(!best){best={inside:q.inside,slope:0,points:[],row};lines.push(best);}
      else{
        const last=best.points.at(-1),grade=(q.x-last.x)/(d-last.d);
        best.slope=best.points.length===1 ? grade : .42*best.slope+.58*grade;
      }
      best.points.push({x:q.x,d:q.d,strength:q.strength});best.row=row;used.add(best);
    }
  }
  for(const line of lines){
    const pts=line.points,first=pts[0],last=pts.at(-1);
    line.score=0;
    if(pts.length<3 || last.d-first.d<3.3 || first.d>24)continue;
    const early=pts.slice(0,Math.min(4,pts.length)),end=early.at(-1);
    const slope=clamp((end.x-first.x)/(end.d-first.d),-.85,.85);
    let e=0;
    for(const q of early)e+=Math.min(2,Math.abs(q.x-first.x-slope*(q.d-first.d)));
    const offset=first.x-first.d*slope,inside=line.inside;
    // The asphalt side should face the car at the start of this observation.
    if(inside*offset>1.5 || Math.abs(offset)>25)continue;
    const avg=pts.reduce((sum,q)=>sum+q.strength,0)/pts.length;
    line.offset=offset;line.nearSlope=slope;
    line.score=avg*Math.exp(-e/early.length)*clamp((last.d-first.d)/11,.3,1)*
      clamp(pts.length/7,.4,1)*clamp(1-(first.d-4.4)/23,.25,1);
  }
  const sides=[1,-1].map(inside=>lines.filter(line=>line.inside===inside&&line.score>.085)
    .sort((a,b)=>b.score/(1+.055*Math.abs(b.offset))-a.score/(1+.055*Math.abs(a.offset)))[0]);
  return sides.filter(Boolean).map(line=>({side:line.inside>0?'left':'right',offset:line.offset,
    slope:line.nearSlope,confidence:line.score,points:line.points}));
}
// Fit longitudinal paint in the road plane. Test both flanks of each stripe,
// then require the same narrow ridge at several depths. Transverse stop bars,
// zebra stripes and lettering consequently supply little steering evidence.
// Parallel yellow paint on the roadway separates opposing traffic. It has
// two narrow ridges with an asphalt gap; chroma alone also matches buildings
// and taxi bodies and is insufficient.
function yellowDivider(rgb,optics,marks){
  const rows=[];
  for(const d of [4.15,4.85,5.65,6.65,7.85,9.3,11.2,13.5,16.5,20.2,25]){
    if(transverseMark(marks,d))continue;
    const k=Math.round(optics.project(0,d).y)*w,scale=optics.project(1,d).x-cx;
    const ridges=[];let start=-1;
    for(let x=3;x<w-2;x++){
      const p=4*(k+x),r=rgb[p],g=rgb[p+1],b=rgb[p+2];
      const colored=r>g*.99 && g>b*1.23+4 && r-b>24 && g>42;
      if(colored){if(start<0)start=x;continue;}
      if(start<0)continue;
      const width=(x-start)/scale;
      if(width>=.035 && width<.39)ridges.push({x:(.5*(start+x-1)-cx)/scale,width});
      start=-1;
    }
    const pairs=[];
    for(let i=1;i<ridges.length;i++){
      const l=ridges[i-1],r=ridges[i],gap=r.x-l.x;
      if(gap<.16||gap>.62||Math.abs(l.width-r.width)>.16)continue;
      pairs.push((r.x+l.x)*.5);
    }
    rows.push({d,pairs});
  }
  let best=null;
  for(let i=0;i<rows.length-2;i++)for(const a of rows[i].pairs){
    if(rows[i].d>12 || Math.abs(a)>12)continue;
    for(let j=i+2;j<rows.length;j++)for(const b of rows[j].pairs){
      const s=(b-a)/(rows[j].d-rows[i].d);
      if(Math.abs(s)>.83)continue;
      const offset=a-s*rows[i].d;
      const hits=[];
      for(const row of rows){
        const project=offset+s*row.d;
        let pick;
        for(const x of row.pairs)if(Math.abs(x-project)<.10+.011*row.d&&(pick==null||Math.abs(x-project)<Math.abs(pick-project)))pick=x;
        if(pick!=null)hits.push({d:row.d,x:pick});
      }
      if(hits.length<3 || hits.at(-1).d-hits[0].d<2.6)continue;
      const score=hits.length+.16*Math.min(14,hits.at(-1).d-hits[0].d)-.14*Math.abs(offset);
      if(!best || score>best.score)best={score,slope:s,offset,hits};
    }
  }
  return best;
}

function findLaneBorders(rgb,gray,optics,occlusions,marks){
  const rows=[];
  for(const d of [4.1,4.8,5.6,6.5,7.6,8.9,10.5,12.4,14.7,17.4,20.5,24.5,29,35,43]){
    if(transverseMark(marks,d)){rows.push({d,candidates:[]});continue;}
    const p=optics.project(0,d),scale=optics.project(1,d).x-cx,y=Math.round(p.y);
    const candidates=[],reach=Math.max(2,Math.round(scale*.23)),i0=y*w;
    for(let x=reach+3;x<w-reach-3;x++){
      if(occlusions.some(o=>x>o.box[0]-2&&x<o.box[2]+2&&y>o.box[1]-2&&y<o.box[3]+2))continue;
      const i=i0+x,k=4*i,v=gray[i],r=rgb[k],g=rgb[k+1],b=rgb[k+2];
      const yellow=r>1.32*b && g>1.1*b && r-g<.47*r && g>31;
      if(!yellow && Math.max(r,g,b)-Math.min(r,g,b)>Math.max(20,v*.23))continue;
      const left=gray[i-reach],right=gray[i+reach],ridge=v-Math.max(left,right);
      if(ridge<Math.max(8,.125*Math.max(left,right)) || v<gray[i-1]-1 || v<gray[i+1]-1)continue;
      const lateral=(x-cx)/scale;
      const strength=clamp((ridge-4)/24,.1,1)*(yellow?1:.95);
      const prev=candidates.at(-1);
      if(prev&&lateral-prev.x<.33){
        if(strength>prev.q)Object.assign(prev,{x:lateral,q:strength,yellow});continue;
      }
      candidates.push({x:lateral,q:strength,yellow});
    }
    rows.push({d,candidates});
  }
  const choices=[];
  for(const a of rows[1].candidates.concat(rows[2].candidates)){
    if(Math.abs(a.x)>7.5)continue;
    // Seed through a whole interval; refit by weighted least squares after
    // collecting inliers, allowing for gaps in a dashed marking.
    for(const j of [5,7,9])for(const b of rows[j].candidates){
      const seed=rows[1].candidates.includes(a)?rows[1].d:rows[2].d;
      const slope=(b.x-a.x)/(rows[j].d-seed);
      if(Math.abs(slope)>.62)continue;
      let offset=a.x-slope*seed,sw=0,sd=0,sx=0,sdd=0,sdx=0,n=0,near=0,yellow=0,end=0;
      const matched=[];
      for(const {d,candidates} of rows){
        const expect=offset+slope*d,tol=.14+.008*d+.00022*d*d;
        let best=null,diff=tol;
        for(const c of candidates){const e=Math.abs(c.x-expect);if(e<diff){best=c;diff=e;}}
        if(!best)continue;
        const weight=best.q*(1-.55*diff/tol)/(1+d*.018);
        sw+=weight;sd+=weight*d;sx+=weight*best.x;sdd+=weight*d*d;sdx+=weight*d*best.x;
        n++;if(d<=10.5)near++;if(best.yellow)yellow++;end=d;matched.push({x:best.x,d});
      }
      if(n<4||near<2||end<10.4||sw<1.6)continue;
      const fitted=(sw*sdx-sd*sx)/Math.max(.01,sw*sdd-sd*sd);
      offset=(sx-fitted*sd)/sw;
      const score=sw*clamp((end-4)/13,.45,1)*clamp(n/7,.65,1);
      if(Math.abs(offset)<.87||Math.abs(offset)>8)continue;
      const nearPaint=matched.filter(p=>p.d<=17.5);
      const solid=nearPaint.length>=7 && nearPaint.slice(1).every((p,i)=>p.d-nearPaint[i].d<3.4);
      choices.push({offset,slope:fitted,score,end,points:matched,yellow:yellow>=n*.6,solid});
    }
  }
  choices.sort((a,b)=>b.score-a.score);
  const borders=[];
  for(const a of choices){
    if(borders.some(b=>Math.abs(b.offset-a.offset)<.72&&Math.abs(b.slope-a.slope)<.19))continue;
    borders.push(a);if(borders.length>=7)break;
  }
  const weight=b=>b.score/(1+.65*Math.max(0,Math.abs(b.offset)-1.9));
  let bestPair=null,rank=0;
  for(const l of borders.filter(b=>b.offset<0))for(const r of borders.filter(b=>b.offset>0)){
    const width=r.offset-l.offset;
    if(width<2.65||width>4.45||Math.abs(l.slope-r.slope)>.12)continue;
    const q=(weight(l)+weight(r))*.73;
    if(q>rank){bestPair=[l,r];rank=q;}
  }
  const single=borders.filter(b=>Math.abs(b.offset)<3.5 && !(b.yellow&&b.offset>0)).sort((a,b)=>weight(b)-weight(a))[0];
  if(!bestPair && !single)return null;
  const edges=bestPair??[single],weightSum=edges.reduce((s,b)=>s+weight(b),0);
  const slope=edges.reduce((s,b)=>s+b.slope*weight(b),0)/weightSum;
  const offset=bestPair?(bestPair[0].offset+bestPair[1].offset)*.5:single.offset-Math.sign(single.offset)*1.72;
  const confidence=clamp((weightSum-(bestPair?1.6:1.20))/(bestPair?4.5:3.7),0,.98);
  return {offset,slope,confidence,borders:edges,sight:Math.max(...edges.map(b=>b.end))};
}

function boundaryX(line,d) {
  const first=line.points[0],last=line.points.at(-1);
  if(d<first.d)return first.x+line.slope*(d-first.d);
  if(d>last.d){
    const prev=line.points.at(-2),s=(last.x-prev.x)/(last.d-prev.d);
    return last.x+clamp(s,-.9,.9)*Math.min(8,d-last.d);
  }
  return pathX(line.points,d);
}
function roadPath(paint,curbs,previous,markings){
  const path=[],offsets=[];
  const reliable=curbs.filter(c=>{
    const side=c.side==='left'?-1:1;
    return c.confidence>.16 && c.offset*side>1.10 && c.points[0].x*side>.85 && Math.abs(c.slope)<.65;
  });
  if(reliable.length===2 && [4.5,8,12].some(d=>boundaryX(reliable[1],d)-boundaryX(reliable[0],d)<2.8)){
    reliable.splice(reliable[0].confidence<reliable[1].confidence?0:1,1);
  }
  for(const c of reliable){
    const side=c.side==='left'?-1:1,offset=Math.abs(c.offset);
    // Estimate the nearest plausible lane position from its observed boundary.
    // On a very wide street a remote edge mainly supplies the road direction.
    const width=3.45,slot=clamp(Math.round((offset-width*.5)/width),0,5);
    offsets.push(offset>10?c.offset:side*width*(slot+.5));
  }
  const curbSupport=reliable.reduce((sum,l)=>Math.max(sum,l.confidence),0);
  const mix=clamp((paint.paint-.13)/.39,.02,1);
  for(const point of paint.path){
    const d=point.d;
    let x=0,weight=0;
    for(let i=0;i<reliable.length;i++){
      const line=reliable[i],score=line.confidence/(1+Math.abs(line.offset)*.09);
      x+=(boundaryX(line,d)-offsets[i])*score;weight+=score;
    }
    let center=point.x;
    if(weight){
      const cw=clamp((1-mix)*curbSupport*2.0,0,.87);
      center=(1-cw)*center+cw*x/weight;
      for(const edge of reliable){
        const ex=boundaryX(edge,d);
        if(edge.side==='left')center=Math.max(center,Math.min(ex+1.35,point.x+3));
        else center=Math.min(center,Math.max(ex-1.35,point.x-3));
      }
    }
    if(markings){
      const z=Math.min(d,markings.sight);
      const line=markings.offset+markings.slope*z;
      const weight=markings.confidence*clamp(1-(d-markings.sight)/16,.08,1);
      center=center*(1-weight)+weight*line;
    }
    if(previous && !markings && paint.paint<.14 && curbSupport<.16)center=.28*center+.72*pathX(previous,d);
    path.push({x:center,d});
  }
  return {path,curbs,paint:paint.paint,road:paint.road,
    borders:markings?.borders??[],confidence:clamp(Math.max(paint.paint,curbSupport*1.4,markings?.confidence??0),0,1),
    sight:Math.max(0,...reliable.map(r=>r.points.at(-1).d),paint.paint>.20?35:0)};
}

// Find vertical silhouettes meeting the road. Stereo, when present, is
// independent support. The monocular pass uses the contact row, apparent
// dimensions, texture persistence and a free patch beneath the object.
// Local asphalt classifier. The trees were fit to RGB colour and texture
// patches from daytime and nighttime footage. Their inputs have no image
// coordinates, location, route IDs or graphics-engine buffers.
const surfaceModel={"base":0.69315,"trees":[[[3,-0.5,1,8],[3,-4.5,2,5],[5,-136.5,3,4],[-0.06364],[-0.55142],[7,2.5,6,7],[0.08547],[-0.35391],[4,-12.5,9,12],[10,18.5,10,11],[-0.57482],[0.07294],[8,2.5,13,14],[0.21234],[-0.12812]],[[3,-2.5,1,8],[3,-4.5,2,5],[5,-131.5,3,4],[-0.07577],[-0.38847],[8,0.5,6,7],[0.00089],[-0.33066],[0,146.5,9,12],[7,15.5,10,11],[0.18554],[-0.0951],[7,111.5,13,14],[-0.39478],[0.06638]],[[3,-0.5,1,8],[2,54.5,2,5],[2,48.5,3,4],[-0.41129],[0.194],[5,-0.5,6,7],[-0.31705],[-0.11988],[4,-10.5,9,12],[8,6.5,10,11],[-0.34814],[-0.02125],[8,2.5,13,14],[0.16962],[-0.08197]],[[5,-0.5,1,8],[2,55.5,2,5],[2,48.5,3,4],[-0.34182],[0.15911],[5,-135.5,6,7],[0.07812],[-0.27335],[4,-12.5,9,12],[8,11.5,10,11],[-0.31888],[-0.01814],[0,76.5,13,14],[-0.159],[0.13209]],[[3,-0.5,1,8],[2,54.5,2,5],[2,50.5,3,4],[-0.26423],[0.17736],[5,-8.5,6,7],[-0.24522],[-0.13482],[0,152.5,9,12],[7,50.5,10,11],[0.1265],[-0.13075],[7,105.5,13,14],[-0.29754],[0.08792]],[[9,3.5,1,8],[4,-10.5,2,5],[4,-15.5,3,4],[-0.29232],[-0.18276],[6,45.5,6,7],[-0.32463],[0.12554],[2,46.5,9,12],[3,-0.5,10,11],[-0.25638],[-0.38396],[5,-0.5,13,14],[-0.15466],[-0.04504]],[[3,-0.5,1,8],[2,53.5,2,5],[2,47.5,3,4],[-0.24663],[0.13755],[1,87.5,6,7],[-0.21961],[-0.13178],[2,139.5,9,12],[0,76.5,10,11],[-0.1321],[0.10626],[2,242.5,13,14],[-0.15493],[-0.55972]],[[9,3.5,1,8],[4,-10.5,2,5],[5,41.5,3,4],[-0.21571],[-0.28846],[4,4.5,6,7],[0.10752],[-0.24538],[10,99.5,9,12],[7,53.5,10,11],[-0.03953],[-0.13966],[5,-0.5,13,14],[-0.17509],[0.27848]],[[1,44.5,1,8],[3,-4.5,2,5],[4,10.5,3,4],[-0.22233],[0.14082],[2,48.5,6,7],[-0.25312],[-0.42732],[4,-12.5,9,12],[5,112.5,10,11],[-0.22159],[0.25432],[8,1.5,13,14],[0.08287],[-0.0548]],[[5,-0.5,1,8],[2,54.5,2,5],[2,47.5,3,4],[-0.21237],[0.11108],[10,6.5,6,7],[-0.18932],[-0.0764],[2,242.5,9,12],[0,77.5,10,11],[-0.10422],[0.06584],[4,-10.5,13,14],[-0.29894],[-0.45439]],[[2,135.5,1,8],[0,77.5,2,5],[2,69.5,3,4],[-0.01968],[-0.29758],[5,35.5,6,7],[0.06774],[-0.18484],[9,49.5,9,12],[2,244.5,10,11],[-0.18984],[-0.36185],[5,1.0,13,14],[-0.18941],[0.14488]],[[9,3.5,1,8],[1,153.5,2,5],[6,45.5,3,4],[-0.20661],[0.07325],[4,-12.5,6,7],[-0.22546],[-0.32165],[10,98.5,9,12],[7,49.5,10,11],[-0.01791],[-0.10154],[7,134.5,13,14],[0.26261],[-0.0644]],[[4,-15.5,1,8],[5,95.0,2,5],[10,67.5,3,4],[-0.23042],[0.18672],[4,-38.5,6,7],[0.36914],[-0.20095],[11,7.5,9,12],[4,4.5,10,11],[0.0559],[-0.17035],[7,48.5,13,14],[-0.00767],[-0.10136]],[[1,44.5,1,8],[3,-4.5,2,5],[9,45.5,3,4],[-0.19102],[0.22626],[10,49.5,6,7],[-0.20094],[0.09214],[4,-10.5,9,12],[10,21.5,10,11],[-0.17573],[0.07304],[4,4.5,13,14],[0.0361],[-0.1135]],[[0,77.5,1,8],[6,73.5,2,5],[5,6.5,3,4],[-0.04987],[0.12969],[3,1.5,6,7],[-0.18181],[-0.65152],[2,93.5,9,12],[7,103.5,10,11],[0.07059],[0.1717],[7,1.5,13,14],[-0.37334],[-0.0236]],[[9,3.5,1,8],[4,-8.5,2,5],[5,24.5,3,4],[-0.25617],[-0.08121],[1,157.0,6,7],[0.05892],[-0.28148],[10,35.5,9,12],[7,48.5,10,11],[-0.01641],[-0.09407],[5,6.5,13,14],[-0.02816],[0.12326]],[[1,44.5,1,8],[4,9.5,2,5],[2,48.5,3,4],[-0.1758],[-0.31324],[8,2.5,6,7],[0.81592],[-0.03195],[4,-15.5,9,12],[10,31.5,10,11],[-0.20435],[0.11723],[11,6.5,13,14],[0.03929],[-0.03753]],[[6,43.5,1,8],[3,-4.5,2,5],[4,9.5,3,4],[-0.18467],[0.11115],[5,10.5,6,7],[-0.17288],[0.10503],[1,48.5,9,12],[5,5.5,10,11],[0.13099],[-0.31306],[3,-0.5,13,14],[-0.09032],[0.02088]],[[5,14.5,1,8],[4,-3.5,2,5],[7,115.5,3,4],[-0.19012],[0.22142],[2,92.5,6,7],[0.03745],[-0.07915],[5,18.5,9,12],[7,63.5,10,11],[0.12593],[-0.13879],[10,25.5,13,14],[-0.04239],[0.15251]],[[1,45.5,1,8],[2,48.5,2,5],[4,11.5,3,4],[-0.12956],[0.64901],[8,0.5,6,7],[-0.49826],[-0.06158],[4,-7.5,9,12],[10,16.5,10,11],[-0.08618],[0.0701],[11,6.5,13,14],[0.04114],[-0.03392]],[[0,76.5,1,8],[0,75.5,2,5],[5,6.5,3,4],[-0.04637],[0.11665],[3,1.5,6,7],[-0.08553],[-0.43685],[1,94.5,9,12],[7,103.5,10,11],[0.05223],[0.16006],[3,2.5,13,14],[-0.11507],[0.03478]],[[5,-136.5,1,8],[9,2.5,2,5],[0,50.5,3,4],[0.56202],[0.70411],[9,14.0,6,7],[0.29146],[-0.08726],[3,7.5,9,12],[1,90.5,10,11],[-0.0247],[0.02925],[4,-7.5,13,14],[-0.10437],[-0.25395]],[[7,48.5,1,8],[4,4.5,2,5],[9,20.5,3,4],[0.01865],[0.18616],[5,-58.5,6,7],[0.27465],[-0.18658],[6,193.5,9,12],[10,53.5,10,11],[-0.07418],[0.06684],[5,1.5,13,14],[-0.15882],[0.23333]],[[2,242.5,1,8],[4,-15.5,2,5],[5,99.5,3,4],[-0.18499],[0.21375],[0,191.5,6,7],[0.00281],[0.17535],[4,-10.5,9,10],[-0.22015],[3,-1.5,11,12],[-0.22844],[-0.25404]],[[7,9.5,1,8],[4,4.5,2,5],[1,153.5,3,4],[0.04235],[-0.22355],[5,-58.5,6,7],[0.39831],[-0.21813],[10,60.5,9,12],[7,67.5,10,11],[-0.01393],[-0.06504],[7,70.5,13,14],[0.51545],[0.06264]],[[2,46.5,1,6],[4,9.5,2,5],[5,22.0,3,4],[-0.1352],[0.14917],[0.39483],[6,47.5,7,10],[7,43.5,8,9],[0.09792],[0.191],[4,0.5,11,12],[0.01006],[-0.07254]],[[4,-3.5,1,8],[3,2.5,2,5],[7,105.5,3,4],[-0.14911],[0.15876],[7,67.5,6,7],[0.03236],[-0.13045],[1,90.5,9,12],[2,57.5,10,11],[0.03452],[-0.067],[11,6.5,13,14],[0.10562],[-0.06457]],[[6,93.5,1,8],[1,90.5,2,5],[2,68.5,3,4],[0.0266],[-0.05715],[7,100.5,6,7],[0.07954],[0.17089],[6,101.5,9,12],[5,14.5,10,11],[-0.32942],[-0.00711],[3,1.5,13,14],[-0.08098],[0.04719]],[[7,0.5,1,8],[3,1.5,2,5],[1,99.5,3,4],[0.02966],[-0.26861],[5,14.0,6,7],[-0.40675],[0.05404],[4,-6.5,9,12],[7,138.5,10,11],[-0.03517],[-0.32432],[1,44.5,13,14],[-0.12301],[0.0286]],[[7,134.5,1,8],[7,116.5,2,5],[7,69.5,3,4],[0.00714],[-0.08937],[5,-0.5,6,7],[-0.08267],[0.16297],[5,7.5,9,12],[9,29.5,10,11],[0.10843],[-0.12779],[2,201.5,13,14],[-0.30338],[0.05733]],[[5,27.5,1,8],[5,14.5,2,5],[5,11.5,3,4],[-0.00639],[-0.25056],[7,62.5,6,7],[0.05895],[-0.11938],[4,-7.5,9,12],[2,84.5,10,11],[0.16213],[-0.09981],[1,111.5,13,14],[-0.29198],[-0.02833]],[[5,-131.5,1,6],[2,125.5,2,5],[4,2.5,3,4],[0.65],[0.31288],[-0.04546],[10,38.5,7,10],[0,152.5,8,9],[0.00052],[-0.1027],[7,74.5,11,12],[0.15419],[0.01711]],[[7,0.5,1,8],[3,1.5,2,5],[1,99.5,3,4],[0.02139],[-0.25952],[5,14.0,6,7],[-0.31298],[0.01768],[4,-6.5,9,12],[10,16.5,10,11],[-0.05095],[0.06582],[2,45.5,13,14],[-0.11814],[0.0234]],[[7,134.5,1,8],[7,116.5,2,5],[7,69.5,3,4],[0.00577],[-0.0737],[5,1.5,6,7],[-0.02334],[0.16148],[5,12.5,9,12],[0,55.5,10,11],[-0.22047],[-0.04778],[11,107.0,13,14],[-0.29117],[-0.1298]],[[0,41.5,1,8],[10,34.5,2,5],[8,0.5,3,4],[-0.21111],[-0.08175],[4,2.5,6,7],[-0.00599],[0.45702],[0,47.5,9,12],[7,71.5,10,11],[0.09345],[-0.12386],[4,0.5,13,14],[0.00832],[-0.0707]],[[5,35.5,1,8],[6,104.5,2,5],[1,99.5,3,4],[0.00583],[-0.17874],[3,1.5,6,7],[-0.04489],[0.07204],[4,-11.5,9,12],[2,96.5,10,11],[0.24012],[-0.17238],[3,12.5,13,14],[-0.17485],[-0.31566]]]};
function surfaceProbability(pixels,x,y,features){
  const i=y*w+x,k=i*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
  features[0]=r;features[1]=g;features[2]=b;features[3]=r-g;features[4]=b-g;features[5]=3*r-2*g-b;
  const average=j=>(2*pixels[4*j]+5*pixels[4*j+1]+pixels[4*j+2])>>3;
  const v=average(i),a=average(i-2),c=average(i+2),e=average(i-w*2),f=average(i+w*2);
  const u=average(i-w*3-5),t=average(i+w*3+5),s=average(i+w*2-7),z=average(i-w*2+7);
  features[6]=v;features[7]=Math.max(a,c,e,f,u,t,s,z)-Math.min(a,c,e,f,u,t,s,z);
  features[8]=(Math.abs(a-v)+Math.abs(c-v)+Math.abs(e-v)+Math.abs(f-v))>>2;
  features[9]=(Math.abs(u-v)+Math.abs(t-v)+Math.abs(s-v)+Math.abs(z-v))>>2;
  features[10]=Math.abs(a-c);features[11]=Math.abs(e-f);
  let odds=surfaceModel.base;
  for(const nodes of surfaceModel.trees){
    let q=nodes[0];while(q.length!==1)q=nodes[features[q[0]]<=q[1]?q[2]:q[3]];
    odds+=q[0];
  }
  return 1/(1+Math.exp(-odds));
}
function visibleRoadSpace(rgb,optics,lane,marks,turn){
  const feat=new Float32Array(12),space=[],step=.35,rows=roadDepths;
  let previous=null,slope=0,splitRows=0,forkTarget=null;
  const fork=turn==='keep-left'?-1:turn==='keep-right'?1:0;
  for(const d of rows){
    const marked=transverseMark(marks,d);
    const p=optics.project(0,d),scale=optics.project(1,d).x-cx,y=Math.round(p.y);
    if(y<5||y>h*.76)continue;
    const limit=Math.min(18,(cx-8)/scale),extent=Math.floor(limit/step),prob=[];
    for(let i=-extent;i<=extent;i++)prob.push(surfaceProbability(rgb,Math.round(cx+i*step*scale),y,feat));
    if(marked){
      // Restore the asphalt between successive zebra bars without erasing
      // the outer kerbs. Discarding the entire depth slice erases all the
      // road evidence precisely when a pedestrian waits at its edge.
      const original=prob.slice();
      for(let j=2;j<prob.length-2;j++){
        if(original[j]>=.55)continue;
        const x=Math.round(cx+(j-extent)*step*scale),i=4*(y*w+x);
        const hi=Math.max(rgb[i],rgb[i+1],rgb[i+2]),lo=Math.min(rgb[i],rgb[i+1],rgb[i+2]);
        if(hi-lo>Math.max(30,hi*.23))continue;
        const a=Math.max(original[j-1],original[j-2]),b=Math.max(original[j+1],original[j+2]);
        if(a>.63&&b>.63)prob[j]=Math.min(a,b);
        else if(marks.stopLine && Math.abs(marks.stopLine.distance-d)<.85){
          const lateral=(j-extent)*step;
          const samples=[d-.8,d+.8].map(z=>{
            const q=optics.project(lateral,z),u=Math.round(q.x),v=Math.round(q.y);
            return u>=8&&u<w-8&&v>4&&v<h-4?surfaceProbability(rgb,u,v,feat):0;
          });
          if(Math.min(...samples)>.68)prob[j]=Math.min(...samples);
        }
      }
    }
    const runs=[];
    let begin=-1,last=-1,sum=0,samples=0;
    for(let j=0;j<=prob.length+4;j++){
      const pavement=j<prob.length && (prob[j]>.51 || j>0 && prob[j]>.30 && prob[j-1]>.68);
      if(pavement){
        if(begin<0){begin=j;sum=0;samples=0;}last=j;sum+=prob[j];samples++;
      }
      if(begin<0 || j-last<4 && j<prob.length)continue;
      const lo=(begin-extent)*step,hi=(last-extent)*step;
      if(hi-lo>2.05 && samples/(last-begin+1)>.52)runs.push({lo,hi,support:sum/samples});
      begin=-1;
    }
    const expected=clamp(previous?previous.x+slope*(d-previous.d):0,-18,18),optical=pathX(lane.path,d);
    const branches=fork && d>=9 ? runs.filter(r=>r.hi-r.lo>=2.7 && Math.abs((r.lo+r.hi)*.5-expected)<2.5+.65*d) : [];
    const split=branches.length>=2 && branches.at(-1).lo-branches[0].hi>.7;
    splitRows=split?splitRows+1:0;
    const chosen=splitRows>=2 ? branches[fork<0?0:branches.length-1] : null;
    if(chosen && d>=12 && d<=45){
      const x=clamp((chosen.lo+chosen.hi)*.5,chosen.lo+1.25,chosen.hi-1.25);
      if(!forkTarget || Math.abs(x/d)<.78)forkTarget={x,d};
    }
    let best,bestRank=-Infinity;
    for(const run of runs){
      const width=run.hi-run.lo,margin=Math.min(1.90,width*.48);
      const innerL=run.lo+margin,innerR=run.hi-margin;
      const carry=clamp(expected,innerL,innerR);
      if(previous && d-previous.d<6 && Math.abs(carry-expected)>1.4+.72*(d-previous.d))continue;
      const score=run.support+(run===chosen?3.8:0)+.085*Math.min(8,width)-.42*Math.abs(carry-expected)
        -.12*Math.abs(optical-clamp(optical,innerL,innerR));
      if(score>bestRank){bestRank=score;best={...run,d,x:carry,left:innerL,right:innerR};}
    }
    if(!best)continue;
    if(previous)slope=.6*slope+.4*clamp((best.x-previous.x)/(d-previous.d),-.88,.88);
    previous=best;space.push(best);
  }
  // An adequate connected foreground prevents an isolated patch of a lower
  // deck or a few gray building pixels from overriding a visible lane.
  const near=space.filter(q=>q.d<=15);
  if(near.length<3 || near[0].d>8 || near.at(-1).d<8)return null;
  const start=near[0],last=near.at(-1);
  const linear=(last.x-start.x)/(last.d-start.d);
  const constrained=near.filter(q=>Math.abs(clamp(pathX(lane.path,q.d),q.left,q.right)-pathX(lane.path,q.d))>.85).length;
  let reliable=space;
  for(let i=1;i<space.length;i++)if(space[i].d-space[i-1].d>Math.max(4,space[i-1].d*.48)){reliable=space.slice(0,i);break;}
  // Compare the front tyres' straight swept corridor with several nearby
  // cross-sections. Longitudinal paint and a remote sidewalk cannot veto a
  // whole, continuous near-side encroachment.
  const front=reliable.filter(q=>q.d<=12 && q.d>=4.4);
  const leftward=front.map(q=>Math.max(0,-q.right)),rightward=front.map(q=>Math.max(0,q.left));
  const nearCorrection=front.length>=3 ? median(rightward)-median(leftward) : 0;
  return {sections:reliable,nearCorrection,forkTarget,confidence:near.reduce((v,q)=>v+q.support,0)/near.length,
    recovery:constrained>=3,slope:linear};
}
function constrainToRoad(path,free){
  if(!free)return path;
  const sections=free.sections;
  return path.map(q=>{
    const a=sections.find(s=>s.d>=q.d);
    if(!a){
      if(!free.recovery)return q;
      const last=sections.at(-1),e=Math.min(12,q.d-last.d);
      return {d:q.d,x:clamp(q.x,last.left+e*free.slope,last.right+e*free.slope)};
    }
    const i=sections.indexOf(a),b=sections[Math.max(0,i-1)];
    const u=i===0?0:clamp((q.d-b.d)/(a.d-b.d),0,1);
    const lo=b.left+(a.left-b.left)*u,hi=b.right+(a.right-b.right)*u;
    return {d:q.d,x:clamp(q.x,lo,hi)};
  });
}


function monocularObjects(rgb,gray,optics,road){
  const {horizon,ground,project}=optics,results=[],groups=[];
  const roadAt=i=>colourDistance(rgb,i,road);
  for(let x=8;x<w-8;x+=3){
    const candidates=[];
    for(let y=Math.min(160,Math.round(project(0,3.8).y));y>horizon+2;y-=2){
      const foot=ground(x,y),d=foot.d;
      if(d<3||d>67)continue;
      const scale=optics.fy/Math.max(2,d),reach=clamp(Math.round(scale*.65),3,34);
      const inside=(y-2)*w+x,below=(y+3)*w+x;
      if(roadAt(below)>44 || Math.abs(gray[inside]-gray[below])+Math.abs(roadAt(inside)-roadAt(below))<24)continue;
      let high=0,texture=0,min=255,max=0;
      for(let k=2;k<=reach+2;k+=2){
        const i=(y-k)*w+x,v=gray[i];min=Math.min(min,v);max=Math.max(max,v);
        if(roadAt(i)>24 && Math.abs(v-gray[below])>7)high++;
        texture+=Math.abs(gray[i-2]-gray[i+2]);
      }
      if(high<Math.max(2,reach*.32) || (texture<reach*1.2 && max-min<11 && roadAt(inside)<37))continue;
      candidates.push(y);y-=reach;
    }
    for(const y of candidates){
      let group,delta=Infinity;
      for(const g of groups){
        if(x-g.lastX>6 || g.lastX===x)continue;
        const dy=Math.abs(y-g.lastY);
        if(dy<=Math.max(3,(y-horizon)*.11)&&dy<delta){group=g;delta=dy;}
      }
      if(!group){group={x0:x,ys:[],lastX:x,lastY:y};groups.push(group);}
      group.lastX=x;group.lastY=y;group.ys.push(y);
    }
  }
  for(const g of groups){
    if(g.ys.length<3)continue;
    const y=median(g.ys),left=g.x0-1,right=g.lastX+1,width=right-left,foot=ground((left+right)/2,y);
    const actualWidth=width*foot.d/optics.fx;
    if(actualWidth<.24 || actualWidth>3.3 || Math.abs(foot.x)>12)continue;
    const expected=clamp(Math.round(1.35*optics.fy/foot.d),4,64);
    let evidence=0;
    for(const side of [left,right])for(let k=2;k<expected;k+=2){
      const i=(y-k)*w+side;
      evidence+=Math.min(1,Math.abs(gray[i-3]-gray[i+3])/22);
    }
    const conf=clamp(.30+evidence/Math.max(4,expected)*.72,0,.87);
    if(conf<.45)continue;
    results.push({kind:'obstacle',box:[left,y-expected,right,y],x:foot.x,d:foot.d,
      width:actualWidth,confidence:conf,source:'silhouette'});
  }
  return results;
}
function stereoObjects(cells,optics){
  const groups=[];
  for(const cell of cells){
    let g=groups.find(o=>Math.abs(o.d-cell.d)<1.9+.024*cell.d && cell.x>=o.left-.8 && cell.x<=o.right+.8);
    if(!g){g={d:cell.d,left:cell.x,right:cell.x,count:0};groups.push(g);}
    g.left=Math.min(g.left,cell.x);g.right=Math.max(g.right,cell.x);
    g.d=Math.min(g.d,cell.d);g.count++;
  }
  return groups.map(g=>{
    const x=(g.left+g.right)*.5,width=g.right-g.left+.5;
    const lo=optics.project(g.left-.25,g.d,1.1),hi=optics.project(g.right+.25,g.d);
    return {kind:'obstacle',source:'stereo',x,d:g.d,width,confidence:clamp(.47+.065*g.count,0,.94),box:[lo.x,lo.y,hi.x,hi.y]};
  });
}
/**
 * Two compact boosted classifiers trained on labeled RGB views from the
 * game's roof camera. Each tree tests differences of rectangular averages
 * in luminance, color and oriented-gradient channels. Only RGB and the
 * optional camera horizon are used at inference time.
 */
const rgbActorEnsembles = {"features":[[0,5,0,6,1,-1,-1,-1,-1],[0,5,3,6,7,0,0,8,8],[0,0,5,4,7,0,1,4,3],[0,0,2,5,6,2,0,7,4],[0,5,5,6,8,-1,-1,-1,-1],[0,4,6,8,8,0,0,8,8],[0,2,0,4,4,4,0,6,4],[0,2,0,7,1,2,7,7,8],[0,0,4,3,8,0,6,3,8],[0,5,5,8,7,-1,-1,-1,-1],[0,6,6,7,7,0,0,8,8],[0,2,0,4,2,4,0,6,2],[0,1,0,3,4,1,4,3,8],[0,3,4,8,8,5,0,6,1],[0,5,0,6,3,-1,-1,-1,-1],[0,4,4,8,6,4,2,8,4],[0,5,6,6,8,6,4,8,6],[0,4,5,5,6,-1,-1,-1,-1],[0,4,0,8,1,0,0,8,8],[0,6,6,7,7,1,6,2,7],[0,2,2,4,4,2,4,4,6],[0,5,2,6,4,0,6,1,8],[0,0,0,3,4,-1,-1,-1,-1],[0,2,3,6,4,2,4,6,5],[0,5,5,6,8,5,0,6,3],[0,4,5,5,7,-1,-1,-1,-1],[0,4,2,5,6,0,0,8,8],[0,0,5,2,7,6,5,8,7],[0,5,1,7,5,5,3,7,7],[0,1,6,2,7,4,2,6,3],[0,2,3,3,5,-1,-1,-1,-1],[0,1,2,5,3,0,0,8,8],[0,6,3,8,7,0,5,2,6],[0,6,2,8,6,-1,-1,-1,-1],[0,1,1,2,3,0,0,8,8],[0,3,6,4,7,4,6,5,7],[0,2,5,4,8,2,0,4,3],[0,2,1,7,3,-1,-1,-1,-1],[0,0,5,5,6,3,5,8,6],[0,1,1,2,4,1,4,2,7],[0,4,2,6,5,4,0,8,2],[0,0,0,1,3,-1,-1,-1,-1],[0,2,6,6,8,0,0,8,8],[0,5,1,6,2,2,1,3,2],[0,0,1,1,5,0,3,1,7],[0,4,1,6,3,5,6,8,8],[0,3,3,5,7,0,0,8,8],[0,5,2,8,4,0,2,3,4],[0,0,0,5,4,0,4,5,8],[0,3,4,8,8,1,2,4,4],[0,5,5,6,6,-1,-1,-1,-1],[0,4,3,5,5,0,0,8,8],[0,1,6,6,8,2,6,7,8],[0,2,4,7,8,2,0,7,4],[0,1,4,4,8,-1,-1,-1,-1],[0,4,5,6,8,0,0,8,8],[0,5,0,7,2,1,0,3,2],[0,4,6,5,8,4,0,5,2],[0,5,3,6,4,0,0,8,8],[0,0,1,5,5,3,1,8,5],[0,3,2,5,3,3,5,5,6],[0,3,0,7,4,6,3,7,7],[0,2,6,7,7,-1,-1,-1,-1],[0,3,5,4,7,0,0,8,8],[0,3,2,4,4,4,2,5,4],[1,2,6,5,8,4,1,8,2],[1,2,0,7,4,-1,-1,-1,-1],[1,3,3,8,6,0,0,8,8],[1,4,1,6,5,2,1,4,5],[1,2,6,7,7,0,5,4,6],[1,3,0,5,2,-1,-1,-1,-1],[1,1,3,2,7,0,0,8,8],[1,6,6,7,8,1,6,2,8],[1,6,6,7,8,6,0,7,2],[1,5,4,6,8,6,5,7,8],[1,6,5,7,7,-1,-1,-1,-1],[1,1,3,2,4,0,0,8,8],[1,3,4,4,5,3,3,4,4],[1,3,2,7,4,6,4,7,7],[1,5,2,6,3,-1,-1,-1,-1],[1,3,1,7,5,3,3,7,7],[1,0,5,2,6,3,5,6,7],[1,0,4,3,5,-1,-1,-1,-1],[1,3,3,6,5,0,0,8,8],[1,4,0,5,2,3,0,4,2],[1,4,5,7,6,4,2,7,3],[1,1,3,2,4,0,5,3,6],[1,4,1,5,2,-1,-1,-1,-1],[1,1,0,5,1,0,0,8,8],[1,1,2,3,4,2,5,4,6],[1,0,6,1,7,-1,-1,-1,-1],[1,6,5,8,7,0,0,8,8],[1,6,0,8,4,0,0,2,4],[1,5,5,8,6,5,2,8,3],[1,1,1,4,5,3,2,7,3],[1,1,4,4,5,-1,-1,-1,-1],[1,4,3,5,6,0,0,8,8],[1,5,2,6,3,2,2,3,3],[1,2,1,7,4,2,4,7,7],[1,3,3,5,4,1,5,2,7],[1,0,4,5,7,-1,-1,-1,-1],[1,3,4,6,6,0,0,8,8],[1,1,5,4,8,1,0,4,3],[1,1,0,2,3,5,4,8,7],[1,2,3,4,4,-1,-1,-1,-1],[1,5,5,7,7,1,5,3,7],[1,2,2,3,3,2,5,3,6],[1,4,3,8,5,3,4,7,7],[1,4,6,6,7,-1,-1,-1,-1],[1,2,4,3,8,0,0,8,8],[1,0,2,4,5,4,2,8,5],[1,5,6,7,8,5,0,7,2],[1,5,6,8,7,1,0,6,2],[1,2,1,7,3,-1,-1,-1,-1],[1,6,1,8,5,0,0,8,8],[1,0,3,1,5,2,1,6,2],[1,0,4,1,5,-1,-1,-1,-1],[1,1,6,3,7,0,0,8,8],[1,3,4,6,6,2,4,5,6],[1,1,6,2,8,4,4,5,7],[1,1,6,5,7,-1,-1,-1,-1],[1,0,0,4,2,4,0,8,2],[1,3,2,7,4,3,4,7,6],[1,0,0,4,3,0,0,5,2],[1,5,1,8,2,-1,-1,-1,-1],[1,6,5,8,7,6,1,8,3],[1,6,2,7,3,2,4,5,8],[1,6,5,8,8,-1,-1,-1,-1],[1,4,5,5,6,0,0,8,8],[2,0,1,3,3,5,1,8,3],[2,5,4,6,7,-1,-1,-1,-1],[2,3,0,4,3,0,0,8,8],[2,5,1,7,2,1,1,3,2],[2,1,2,4,3,2,0,5,4],[2,4,2,6,5,-1,-1,-1,-1],[2,3,2,8,3,4,6,5,8],[2,4,6,7,7,-1,-1,-1,-1],[2,2,4,3,7,0,0,8,8],[2,6,0,8,2,6,6,8,8],[2,2,5,6,8,2,4,7,5],[2,2,4,5,6,-1,-1,-1,-1],[2,6,5,8,8,0,5,2,8],[2,5,3,7,6,-1,-1,-1,-1],[2,3,1,7,4,1,1,5,4],[2,6,2,8,5,0,2,3,5],[2,4,6,6,7,-1,-1,-1,-1],[2,3,2,7,6,0,0,8,8],[2,5,4,6,8,3,4,8,7],[2,3,3,6,4,-1,-1,-1,-1],[2,0,6,2,8,0,0,8,8],[2,6,5,8,7,6,1,8,3],[2,5,1,8,2,6,6,8,7],[2,6,3,7,5,-1,-1,-1,-1],[2,5,5,8,8,0,0,8,8],[2,6,4,8,5,0,4,2,5],[2,0,2,3,5,0,3,3,6],[2,0,6,1,7,-1,-1,-1,-1],[2,5,0,6,1,0,0,8,8],[2,6,3,8,6,1,0,5,3],[2,2,1,5,4,-1,-1,-1,-1],[2,3,2,5,5,0,0,8,8],[2,5,0,8,1,1,3,5,7],[2,2,1,6,2,-1,-1,-1,-1],[2,0,3,2,7,0,1,2,5],[2,3,4,5,6,-1,-1,-1,-1],[2,4,5,7,8,4,0,7,3],[2,3,6,8,8,-1,-1,-1,-1],[2,0,0,1,3,0,0,8,8],[2,1,4,5,7,3,4,7,7],[2,3,0,6,2,-1,-1,-1,-1],[2,2,2,3,5,0,0,8,8],[2,1,0,5,2,1,6,5,8],[2,6,4,7,6,6,5,7,7],[2,6,1,7,5,-1,-1,-1,-1],[2,4,3,8,7,0,0,8,8],[2,1,1,4,3,4,1,7,3],[2,0,4,5,5,6,5,8,6],[3,5,3,8,6,0,0,8,8],[3,6,4,8,8,-1,-1,-1,-1],[3,2,5,7,8,0,0,8,8],[3,5,1,8,3,-1,-1,-1,-1],[3,0,2,3,6,0,0,8,8],[3,0,4,1,6,4,1,5,4],[3,4,6,6,8,-1,-1,-1,-1],[3,5,6,8,7,0,0,8,8],[3,3,4,5,5,3,3,5,4],[3,3,1,8,2,3,0,7,3],[3,2,6,6,8,-1,-1,-1,-1],[3,6,2,8,5,0,0,8,8],[3,3,6,5,8,1,3,4,7],[3,4,1,8,5,-1,-1,-1,-1],[3,3,5,6,6,6,0,7,2],[3,2,0,6,2,-1,-1,-1,-1],[3,6,4,8,6,0,4,2,6],[3,1,4,5,6,1,2,5,4],[3,4,3,5,4,4,3,6,5],[3,0,0,2,4,-1,-1,-1,-1],[3,1,0,5,1,1,7,5,8],[3,0,4,1,8,3,4,8,5],[3,2,6,4,8,-1,-1,-1,-1],[3,0,3,2,6,0,0,8,8],[3,3,6,4,7,-1,-1,-1,-1],[3,3,0,5,3,0,0,8,8],[3,6,6,7,7,6,3,8,6],[3,4,5,5,7,-1,-1,-1,-1],[3,1,5,6,8,0,0,8,8],[3,6,0,7,3,1,0,2,3],[3,6,5,7,6,6,2,7,3],[3,4,0,8,2,0,0,4,3],[3,2,0,6,4,-1,-1,-1,-1],[3,3,5,5,7,0,0,8,8],[3,0,3,4,7,4,3,8,7],[3,1,1,4,3,1,5,4,7],[3,6,4,7,8,4,1,5,5],[3,2,5,5,8,-1,-1,-1,-1],[3,0,0,3,2,0,0,8,8],[3,2,0,3,1,-1,-1,-1,-1],[3,4,3,7,6,0,0,8,8],[3,2,2,7,5,2,2,5,3],[3,2,2,3,5,-1,-1,-1,-1],[3,4,1,7,3,0,0,8,8],[3,0,3,4,6,0,2,4,5],[3,3,0,4,2,-1,-1,-1,-1],[4,4,2,8,3,4,5,8,6],[4,5,5,7,8,0,3,5,5],[4,1,2,5,6,-1,-1,-1,-1],[4,2,5,7,7,1,5,6,7],[4,6,2,8,5,6,3,8,6],[4,6,6,8,8,3,3,8,5],[4,0,1,1,5,-1,-1,-1,-1],[4,6,6,7,7,0,0,8,8],[4,5,5,7,8,5,0,7,3],[4,3,1,4,2,-1,-1,-1,-1],[4,0,5,5,7,0,0,8,8],[4,2,0,6,4,2,4,4,6],[4,5,3,7,7,-1,-1,-1,-1],[4,2,5,3,7,0,0,8,8],[4,0,5,5,8,-1,-1,-1,-1],[4,2,6,3,7,5,6,6,7],[4,2,1,5,5,2,3,5,7],[4,6,2,7,4,-1,-1,-1,-1],[4,0,0,5,2,0,0,8,8],[4,0,3,1,7,4,4,6,7],[4,2,6,5,8,-1,-1,-1,-1],[4,6,6,8,7,0,0,8,8],[4,2,2,7,4,1,2,6,4],[4,3,0,5,4,3,4,5,8],[4,6,4,7,8,-1,-1,-1,-1],[4,6,2,8,5,0,0,8,8],[4,0,5,3,6,0,2,3,3],[4,1,1,2,5,-1,-1,-1,-1],[4,3,0,5,4,0,0,8,8],[4,5,4,7,8,5,0,7,4],[4,3,0,7,1,5,4,7,5],[4,5,2,6,3,-1,-1,-1,-1],[4,3,3,5,4,0,0,8,8],[4,6,4,8,8,-1,-1,-1,-1],[4,5,0,6,3,0,0,8,8],[4,5,0,6,3,2,0,5,2],[4,2,0,3,2,-1,-1,-1,-1],[4,5,1,8,3,0,0,8,8],[4,3,1,4,3,3,5,4,7],[4,3,3,5,4,4,5,6,6],[4,3,4,7,5,-1,-1,-1,-1],[4,3,4,4,8,0,0,8,8],[4,5,4,7,5,5,3,7,4],[4,4,5,7,7,-1,-1,-1,-1],[4,2,2,3,3,0,0,8,8],[4,4,0,6,2,4,6,6,8],[4,6,0,7,4,-1,-1,-1,-1],[4,4,0,7,3,0,0,8,8],[4,4,5,7,6,1,5,4,6],[4,5,2,8,4,5,4,8,6],[4,2,2,6,6,-1,-1,-1,-1],[5,6,3,7,7,0,0,8,8],[5,2,1,4,2,4,1,6,2],[5,6,0,8,2,5,3,8,6],[5,0,0,4,3,0,0,8,8],[5,0,0,3,4,5,0,8,4],[5,0,1,1,2,-1,-1,-1,-1],[5,3,6,8,8,-1,-1,-1,-1],[5,0,6,4,7,4,6,8,7],[5,6,5,8,8,2,6,7,7],[5,2,1,6,4,0,0,8,8],[5,1,3,5,7,6,5,8,8],[5,6,5,7,8,-1,-1,-1,-1],[5,1,6,6,8,0,0,8,8],[5,6,5,7,7,1,5,2,7],[5,4,1,5,4,2,1,6,3],[5,5,5,8,6,-1,-1,-1,-1],[5,0,1,2,5,6,1,8,5],[5,1,6,5,8,-1,-1,-1,-1],[5,4,1,7,5,0,0,8,8],[5,6,4,7,8,1,4,2,8],[5,2,4,4,7,2,1,4,4],[5,2,1,5,3,-1,-1,-1,-1],[5,2,1,3,4,5,1,6,4],[5,6,6,8,7,0,0,8,8],[5,3,6,7,8,3,0,7,2],[5,6,3,8,6,4,1,7,2],[5,6,2,8,5,-1,-1,-1,-1],[5,0,0,5,1,3,0,8,1],[5,5,0,7,4,-1,-1,-1,-1],[5,4,0,8,3,0,0,8,8],[5,3,5,4,6,3,2,4,3],[5,5,2,6,6,-1,-1,-1,-1],[5,0,2,3,3,0,0,8,8],[5,5,1,7,5,1,1,3,5],[5,0,5,2,6,0,0,8,8],[5,1,0,6,2,1,6,6,8],[6,4,4,5,8,-1,-1,-1,-1],[6,6,0,7,4,1,0,2,4],[6,5,2,7,5,-1,-1,-1,-1],[6,6,3,7,4,0,0,8,8],[6,0,0,5,1,0,7,5,8],[6,2,3,7,7,-1,-1,-1,-1],[6,4,0,8,3,0,0,8,8],[6,5,3,7,6,1,1,5,4],[6,0,5,5,8,-1,-1,-1,-1],[6,0,1,2,4,0,0,8,8],[6,6,2,8,5,6,1,8,4],[6,1,4,6,8,-1,-1,-1,-1],[6,4,0,8,2,4,6,8,8],[6,0,0,3,1,4,6,7,8],[6,4,1,6,3,-1,-1,-1,-1],[6,6,6,7,7,0,0,8,8],[6,6,5,8,8,6,0,8,3],[6,3,5,6,8,2,5,5,8],[6,2,5,4,8,5,0,6,3],[6,3,1,6,4,2,1,5,4],[6,6,5,8,7,0,0,8,8],[6,6,4,8,7,0,4,2,7],[6,0,1,1,3,0,0,8,8],[6,3,0,8,3,3,5,8,8],[6,1,2,3,3,-1,-1,-1,-1],[6,4,5,5,6,0,0,8,8],[6,1,2,6,6,2,2,7,6],[6,3,2,7,5,3,3,7,6],[6,5,6,7,8,0,0,8,8],[6,5,0,6,1,2,0,3,1],[6,1,1,5,3,3,1,7,3],[6,0,1,2,5,0,3,2,7],[6,4,5,6,6,1,1,2,3],[6,6,3,8,6,-1,-1,-1,-1],[6,6,1,8,5,-1,-1,-1,-1],[6,1,1,5,5,3,1,7,5],[7,1,0,2,4,1,4,2,8],[7,1,0,5,3,-1,-1,-1,-1],[7,4,5,5,6,0,0,8,8],[7,2,4,5,6,2,2,5,4],[7,6,3,8,6,5,0,8,2],[7,6,6,8,7,-1,-1,-1,-1],[7,1,2,3,4,0,0,8,8],[7,6,0,7,4,0,2,5,6],[7,3,6,7,8,0,0,8,8],[7,3,6,6,8,3,0,6,2],[7,1,6,6,7,6,3,7,5],[7,6,4,8,6,-1,-1,-1,-1],[7,4,2,8,5,0,0,8,8],[7,0,0,1,4,0,4,1,8],[7,1,0,5,2,2,0,6,2],[7,6,0,8,1,-1,-1,-1,-1],[7,5,2,6,6,0,0,8,8],[7,0,3,5,7,0,1,5,5],[7,3,2,7,6,-1,-1,-1,-1],[7,5,6,8,8,0,0,8,8],[7,1,0,6,1,2,0,7,1],[7,0,2,2,3,0,5,2,6],[7,1,1,6,3,1,2,3,6],[7,5,5,6,6,-1,-1,-1,-1],[7,1,5,2,8,0,0,8,8],[7,2,5,4,8,2,0,4,3],[7,2,0,7,1,-1,-1,-1,-1],[7,0,0,5,3,0,0,8,8],[7,6,2,8,5,6,3,8,6],[7,6,3,8,7,4,4,6,8],[7,4,3,6,7,-1,-1,-1,-1],[7,0,5,5,7,0,0,8,8],[7,5,2,6,4,2,2,3,4],[7,5,1,8,3,5,5,8,7],[7,4,2,6,5,0,5,2,7],[7,3,4,7,7,-1,-1,-1,-1],[7,1,6,4,7,0,0,8,8],[7,2,5,5,8,6,1,7,2],[7,1,5,3,8,0,0,8,8],[7,0,6,1,7,7,6,8,7],[7,4,3,7,4,-1,-1,-1,-1],[7,0,5,2,6,0,0,8,8],[7,0,6,3,7,5,6,8,7],[7,5,3,7,7,5,1,7,5],[7,1,2,4,3,4,6,8,7],[7,4,3,7,6,0,0,8,8],[7,0,0,3,2,-1,-1,-1,-1],[7,3,0,8,1,0,0,8,8],[7,3,4,4,7,3,1,4,4],[7,2,5,7,6,0,4,1,8],[7,0,2,2,5,-1,-1,-1,-1],[7,0,2,5,5,0,0,8,8],[7,2,6,5,8,3,6,6,8],[7,3,4,4,8,6,4,7,7],[7,1,5,5,8,-1,-1,-1,-1],[8,0,3,5,4,0,0,8,8],[8,2,6,3,8,5,6,6,8],[8,6,4,8,7,6,1,8,4],[8,0,5,4,6,-1,-1,-1,-1],[8,4,2,6,5,0,3,3,7],[8,2,3,3,7,-1,-1,-1,-1],[8,1,4,2,5,1,3,2,4],[8,3,2,7,3,-1,-1,-1,-1],[8,2,3,6,7,0,0,8,8],[8,3,2,6,4,2,2,5,4],[8,0,4,1,7,0,1,1,4],[8,2,6,5,7,2,1,5,2],[8,3,3,7,4,0,0,8,8],[8,4,1,7,4,1,1,4,4],[8,5,0,7,3,6,4,7,7],[8,5,1,7,5,-1,-1,-1,-1],[8,3,0,6,2,0,0,8,8],[8,4,0,8,2,0,0,4,2],[8,1,4,3,6,3,2,8,5],[8,4,5,6,8,-1,-1,-1,-1],[8,0,5,3,8,5,5,8,8],[8,0,6,5,8,0,0,8,8],[8,6,0,7,3,2,1,3,5],[8,5,4,8,5,-1,-1,-1,-1],[8,2,5,5,8,3,5,6,8],[8,1,2,5,3,3,1,8,2],[8,5,0,7,3,0,0,8,8],[8,4,4,7,6,1,4,4,6],[8,0,0,4,2,0,6,4,8],[8,0,1,2,3,0,5,2,7],[8,6,1,8,3,0,1,2,3],[9,5,6,7,8,0,0,5,1],[9,3,2,5,6,0,0,8,8],[9,3,2,8,3,0,2,5,3],[9,2,3,6,7,-1,-1,-1,-1],[9,5,4,8,6,0,4,3,6],[9,3,6,8,8,-1,-1,-1,-1],[9,1,0,3,3,0,0,8,8],[9,4,0,8,1,0,0,4,1],[9,5,6,7,8,5,0,7,2],[9,6,1,8,3,0,6,2,7],[9,5,4,7,5,-1,-1,-1,-1],[9,2,2,4,3,0,0,8,8],[9,1,2,2,4,6,2,7,4],[9,0,0,3,3,0,5,3,8],[9,1,5,6,7,-1,-1,-1,-1],[9,4,1,6,4,0,0,8,8],[9,0,6,2,8,0,0,2,2],[9,3,1,6,4,4,1,7,2],[9,0,5,2,6,-1,-1,-1,-1],[9,0,2,2,3,0,0,8,8],[9,6,2,8,3,0,2,2,3],[9,4,6,7,8,4,0,7,2],[9,4,5,8,6,-1,-1,-1,-1],[9,6,2,7,6,0,0,8,8],[9,1,0,3,1,5,6,6,8],[9,1,1,4,2,-1,-1,-1,-1],[9,1,5,2,6,0,0,8,8],[9,4,0,6,2,4,6,6,8],[9,5,5,8,6,1,2,4,3],[9,3,2,7,6,-1,-1,-1,-1],[9,6,3,7,6,0,0,8,8],[9,2,3,5,7,3,3,6,7],[9,2,2,4,6,-1,-1,-1,-1],[9,0,5,2,7,6,5,8,7],[9,1,3,2,7,-1,-1,-1,-1],[9,0,0,1,4,0,0,8,8],[9,3,1,6,3,2,4,5,8],[9,0,3,3,5,-1,-1,-1,-1],[9,6,1,8,3,0,0,8,8],[9,1,0,3,3,3,1,7,2],[9,0,4,4,5,-1,-1,-1,-1],[9,0,6,4,7,0,1,4,2],[9,4,5,5,7,1,6,2,8],[9,0,2,1,5,-1,-1,-1,-1],[9,1,1,2,3,0,0,8,8],[9,2,3,3,4,2,4,3,5],[9,5,1,7,2,-1,-1,-1,-1],[9,3,3,5,5,0,0,8,8],[9,4,3,6,6,2,3,4,6],[9,4,5,8,6,3,2,4,3],[9,6,0,7,4,-1,-1,-1,-1],[9,2,5,7,8,1,5,6,8]],"models":{"vehicle":[-0.20067,[251,-0.8584,[140,6.1789,[99,9.4333,-0.00636,0.3231],0.35434],[140,6.1789,[473,0.963,-0.29191,-0.00893],[435,0.9,-0.19759,0.25408]]],[237,0.9088,[164,12.8333,[443,-4.4462,0.22194,-0.26421],0.16361],[140,6.1789,[40,52.247,-0.05305,0.31475],[347,2.7183,-0.09027,0.29505]]],[251,-0.6047,[364,3.7333,-0.20201,[319,0.1991,0.07075,0.25326]],[140,10.1315,[234,-1.1018,0.06574,-0.22495],[315,1.012,-0.22475,0.20701]]],[237,0.9088,[160,6.595,[76,17.5588,-0.22059,0.15666],0.1589],[347,8.0483,[140,6.1789,-0.11347,0.12224],[256,0.8,-0.06491,0.20323]]],[404,0.7059,[209,56.5546,[86,10.4167,-0.22164,0.07668],0.14383],[239,1.2917,[315,0.7778,-0.2132,0.18126],[270,0.8407,0.05344,-0.20449]]],[404,0.9187,[447,-2.4934,0.14141,[86,19.1588,-0.1891,0.16805]],[270,2.6214,[315,0.7778,-0.1891,0.14803],[140,8.1667,-0.18947,0.12075]]],[170,4.3256,[104,12.6625,[405,-0.4001,-0.00213,-0.18782],[67,4.1159,-0.02485,0.24642]],[87,-5.0,[347,1.4778,-0.13997,0.21696],-0.00666]],[251,-0.6047,[347,3.8231,[99,9.4333,-0.18039,0.10785],[135,5.1458,0.04515,0.18944]],[168,2.9062,[146,4.5667,-0.16436,0.09665],0.10112]],[450,0.9744,[148,11.7479,[86,14.3415,-0.1608,0.13102],[190,14.197,-0.2295,0.1463]],[176,5.7384,[340,0.9429,-0.061,0.13257],0.18051]],[472,0.932,[159,22.3542,[16,-40.6335,0.05223,-0.16623],0.1521],[239,1.0,[334,1.5172,-0.00871,0.17404],[372,12.7619,-0.13586,0.1061]]],[299,0.6124,[86,14.3415,[134,20.8095,-0.13089,0.13099],0.14281],[319,0.3841,[439,1.75,-0.05699,0.12758],[135,4.2344,0.06879,0.19737]]],[418,0.5574,[142,8.0556,[75,6.0,-0.16095,0.07295],[347,2.7183,-0.19485,0.10194]],[469,0.537,-0.09913,[270,3.3173,0.14857,-0.08861]]],[154,-3.75,[364,2.3984,-0.17031,[473,-1.4403,-0.0185,0.13955]],[152,6.9323,[86,14.3415,-0.14809,0.13782],[364,4.764,-0.1325,0.10551]]],[278,0.9167,[170,8.1907,[83,16.4694,-0.11285,0.19572],0.12],[241,3.2211,[406,0.7353,-0.05304,0.1445],[110,-3.7047,0.10352,-0.11413]]],[270,1.5473,[470,0.6712,[99,9.4333,-0.06874,0.12129],[386,1.6198,-0.12526,0.1491]],[261,0.0,[176,1.6667,-0.12039,0.10029],-0.17293]],[418,0.9301,[170,9.566,[104,5.9837,-0.10917,0.05379],0.13245],[364,8.48,[115,3.1003,-0.12276,0.08351],[316,0.1915,0.15245,0.02277]]],[140,18.0333,[154,-4.75,[26,28.8641,0.01566,0.17495],[99,16.3408,-0.08992,0.11938]],[166,19.6094,0.17418,[161,-14.572,0.1132,-0.26272]]],[340,1.15,[159,22.3542,[107,5.1456,-0.08671,0.06076],0.13378],[256,0.6288,[151,-15.8312,0.21669,-0.13888],[234,5.2676,0.12908,-0.0905]]],[8,15.2617,[76,14.0333,[115,5.056,-0.11955,0.01811],[117,10.2413,0.16142,-0.12864]],[102,25.0909,[448,1.1424,0.05655,0.18246],-0.15738]],[232,4.2597,[334,1.5172,[332,1.5106,-0.08018,0.09015],[472,0.3673,-0.05788,0.11448]],[352,-6.6154,0.07161,[104,48.0,-0.15099,0.16411]]],[133,2.9444,[314,0.873,[470,-0.1397,-0.14307,-0.01689],[87,-7.8949,0.1108,-0.04355]],[232,5.3611,0.12206,[16,-34.275,0.11127,-0.11363]]],[270,1.5473,[300,0.7333,[169,-4.1122,0.07464,-0.11987],[273,5.8,0.10198,-0.04391]],[176,4.7049,[75,11.0667,-0.1579,0.12636],0.02153]],[142,8.0556,[108,3.6667,[122,4.5441,-0.1101,0.04911],[214,0.5242,1.11429,0.03906]],[48,14.4013,[323,0.5142,-0.17024,0.0965],0.14216]],[431,1.4755,[62,90.55,[83,16.4694,-0.00541,0.19114],[107,6.2706,-0.11966,0.07841]],[159,0.7434,[18,-49.9408,0.16598,-0.07604],0.12363]],[8,18.0205,[273,5.8,[263,2.1667,-0.06211,0.09286],[376,17.925,-0.18132,0.07285]],[80,-13.6192,-0.22929,[17,215.8714,0.13366,-0.10696]]],[449,0.0,[299,-0.0975,[83,13.3054,-0.07541,0.17159],[221,3.0682,0.12017,-0.02699]],[311,-2.0182,0.02892,[428,-0.2115,-0.02687,-0.14124]]],[133,1.6667,[104,4.1315,[161,0.7009,0.00279,-0.1212],[149,1.7188,0.09327,-0.11886]],[432,-3.8889,-0.10519,[278,0.2841,0.01102,0.12352]]],[314,0.6116,[8,15.2617,[362,-2.8264,-0.18379,-0.03802],0.05817],[246,3.7812,[25,86.4167,0.14241,0.01435],[347,12.535,-0.15418,0.08004]]],[350,5.7251,[87,-2.5,[362,-2.3681,-0.04747,0.09718],[192,1.0762,0.42386,-0.05769]],[5,-72.7424,[88,-7.4551,-0.23911,0.21953],-0.11004]],[418,0.1071,[39,-2.4364,-0.11781,[449,0.3473,0.03559,-0.08533]],[472,0.3673,[5,-17.003,0.04443,-0.13856],[341,0.2727,0.00922,0.1228]]],[380,21.4495,[62,95.5938,[172,1.3182,-0.02146,0.09886],[107,6.2706,-0.10793,0.09362]],[354,-4.8401,[181,13.0852,0.01309,-0.25567],0.15997]],[279,33.5,[170,2.4491,[74,8.0833,-0.06009,0.13031],[65,1.5988,-0.05713,0.08439]],[433,3.5341,[359,0.0682,0.21703,0.07198],-0.17075]],[252,-4.6097,[86,7.6111,[29,-107.3687,0.07104,-0.15167],0.051],[228,-0.6615,[191,12.9799,0.09093,-0.02863],[318,0.0373,0.17154,-0.05776]]],[8,18.0205,[273,5.8,[472,1.1563,-0.05921,0.06215],[26,28.8641,-0.1505,0.06637]],[89,-11.3973,-0.11675,[31,30.4343,0.03733,0.16979]]],[473,-1.4403,[148,11.7479,[26,-22.1179,0.07175,-0.13782],0.07828],[277,0.5222,[29,3.18,0.02261,-0.09112],[205,8.2834,0.09245,-0.13699]]],[343,1.9294,[162,-5.4102,[163,1.0172,0.14539,-0.13831],[475,2.2084,-0.13836,-0.00232]],[32,9.925,[349,2.1316,0.02645,-0.12559],0.08412]],[439,-3.6528,[65,1.5988,-0.24648,[86,4.2593,-0.13508,0.15201]],[311,-1.6818,[433,3.5341,0.06933,-0.17188],[403,-0.25,0.03028,-0.06372]]],[61,-60.1736,[100,-4.4823,-0.22834,[155,-0.4701,0.33321,0.14546]],[4,90.2917,[73,5.2109,-0.02282,0.09586],[8,12.8609,-0.08234,0.03676]]],[161,1.3979,[65,0.7812,[69,-16.4244,0.1758,-0.05346],[62,102.4545,0.13636,-0.02155]],[46,28.3117,[95,37.1889,-0.09082,0.16042],0.12006]],[80,-13.6192,[209,5.675,0.23317,[63,41.7283,-0.245,0.10196]],[5,-51.2812,[98,-7.3896,-0.15399,0.16898],[115,16.8941,-0.02987,0.09775]]],[268,-2.5238,[146,3.7962,[381,5.8052,-0.25303,-0.07449],0.05629],[239,0.0046,[370,3.3991,0.08216,-0.05906],[339,-3.3737,0.06222,-0.05213]]],[350,5.7251,[362,-2.8264,[44,17.7857,-0.11933,0.05351],[235,7.4374,0.0651,-0.07351]],[115,-16.2679,0.09504,[130,10.3889,-0.12919,0.03199]]],[163,-1.6045,[224,2.0833,[62,83.7174,0.11161,0.0077],[63,62.2297,-0.15384,0.21753]],[159,-18.1304,-0.24753,[269,0.0,0.12184,-0.03693]]],[439,1.2011,[75,3.6852,[96,-1.6332,0.02424,-0.08644],[318,0.0373,0.34672,0.0179]],[159,0.0244,[77,-4.6649,0.1104,-0.08901],0.09423]],[189,-21.8003,[114,1.2134,-0.16767,[134,0.9167,-0.09705,0.07347]],[23,-17.9032,[415,0.4583,-0.0103,0.15306],[15,-9.8186,0.0428,-0.04238]]],[314,0.6116,[283,-2.8955,0.09085,[423,-0.0994,-0.09679,-0.00959]],[263,0.5967,[344,0.0,0.16946,-0.08906],[273,4.9583,0.11089,-0.00662]]],[316,0.0716,[445,3.3782,[22,65.4156,-0.08069,0.04908],-0.11727],[30,86.2381,[83,-0.0346,-0.09674,0.08572],[108,-7.3383,0.02568,-0.1524]]],[481,1.0157,[27,44.4001,[452,1.2778,-0.07186,0.03315],[351,0.422,-0.21867,0.12775]],[62,97.6667,0.07501,[213,-11.4762,0.0865,-0.07404]]],[248,-1.6549,[5,-51.2812,0.11177,[179,3.2758,-0.04699,-0.20542]],[240,9.3125,[263,2.1667,-0.01058,0.08026],[347,11.6071,-0.12043,0.03472]]],[133,-0.4643,[61,-60.1736,0.17548,[404,1.4315,-0.11005,-0.01401]],[149,-0.199,[39,-2.4364,-0.02658,0.10219],[108,-11.9625,0.10197,-0.05624]]],[90,2.0,[283,-1.7308,0.05305,[72,6.55,-0.07443,0.05878]],[219,0.634,[41,93.8333,0.71348,-0.13313],[334,0.8846,-0.05156,0.06675]]],[200,24.5692,[405,-0.4001,[70,2.2324,0.05924,-0.06543],[196,1.5196,0.15513,-0.03743]],[169,-4.1122,[346,-1.7789,0.13378,-0.19562],-0.21873]],[194,-0.8177,[246,5.5431,[286,-0.06,0.07437,-0.04243],-0.10264],[15,-20.5556,[122,-5.5714,-0.12092,0.08998],[115,11.4216,-0.09419,0.03187]]],[74,8.0833,[102,0.12,[42,-59.2374,0.10949,-0.08576],[128,3.7222,0.0493,-0.04826]],[136,-10.8571,-0.18751,[179,8.3984,0.15168,-0.16548]]],[12,-50.3293,[103,-14.7451,0.31758,[217,0.9862,0.09782,-0.20431]],[396,22.3874,[39,10.1667,-0.03023,0.04039],[90,-24.5,0.11223,-0.16064]]],[432,-3.8889,[46,-20.0496,0.06879,[42,29.1583,-0.15458,0.11833]],[268,-0.0152,[69,-9.0009,0.10262,-0.0544],[108,5.6667,0.0106,0.11686]]],[378,41.5774,[464,6.9158,[249,0.0833,-0.02414,0.03864],[171,5.7917,-0.2203,-0.0021]],[78,3.0384,0.16281,[337,-0.1415,0.07548,-0.2403]]],[161,1.3979,[259,10.3061,[0,93.2778,0.08673,0.00045],-0.06551],[75,11.0667,[396,10.694,-0.01774,-0.14039],[167,0.1267,-0.20288,0.15238]]],[334,3.5147,[5,-59.7199,0.09104,[306,-0.0665,-0.08223,0.01383]],[0,149.7,[450,0.5,-0.02413,0.10168],[140,10.1315,-0.19311,0.11853]]],[314,0.6116,[23,-35.9333,0.1091,[39,-2.4364,-0.10724,-0.00908]],[153,0.979,[9,84.9961,0.11866,0.01215],[328,0.2381,-0.09781,0.0291]]],[300,2.8884,[396,9.9977,[417,0.5438,0.0348,-0.10398],[100,-20.4821,0.10557,-0.12885]],[273,6.3966,0.06864,[347,10.0794,-0.14072,0.0286]]],[47,66.05,[373,-3.3261,[297,-4.1438,0.10462,-0.1079],[237,8.1111,0.02626,-0.10652]],[418,-0.9333,-0.15907,[316,-0.7186,0.21254,-0.02466]]],[8,29.3926,[221,3.0682,[30,61.6056,0.08393,-0.00714],[56,35.3,-0.10803,0.10708]],[98,-5.6353,-0.08796,[117,-5.0405,-0.15377,0.1633]]],[23,-17.9032,[427,-0.7294,[223,-0.4151,0.06953,-0.15041],0.11206],[104,2.9185,[60,10.5848,-0.09525,0.01324],[148,-12.0,-0.08933,0.0646]]],[132,-5.4114,[303,0.6828,[400,2.5714,-0.13771,0.08898],-0.02922],[417,0.3149,[363,2.4167,0.02641,-0.07043],[23,-11.777,0.03831,-0.12566]]],[80,-13.6192,[209,5.675,0.14544,[63,41.7283,-0.2108,0.08409]],[112,10.9364,[5,-51.2812,0.12453,-0.03314],[14,183.3,0.07608,-0.15864]]],[419,6.3933,[102,36.3103,[405,-0.4001,0.04168,-0.01503],-0.19512],[229,9.3409,[325,-5.4048,0.03112,-0.20908],[170,-2.2305,0.11372,-0.08579]]],[248,-1.6549,[74,-1.1417,0.03594,[18,-68.553,0.17701,-0.12143]],[254,2.8692,[309,1.0799,0.00069,0.09696],[32,20.1621,-0.09024,0.05875]]],[74,8.0833,[139,-2.4613,[461,0.6143,-0.11428,0.05328],[130,-7.0,0.05093,-0.07318]],[231,0.1667,0.1365,[424,1.6296,-0.2489,0.05155]]],[439,-3.6528,[459,-0.043,-0.19751,[68,-1.8962,0.09687,-0.10924]],[385,0.0,[15,-36.3019,0.10947,0.01206],[341,0.4444,-0.0606,0.03045]]],[461,7.55,[440,-2.4238,[162,0.9643,-0.02807,0.11065],[162,-5.4102,0.05092,-0.03434]],[281,-5.4535,0.06492,[351,0.0,0.0115,-0.244]]],[8,18.0205,[247,5.7039,[227,-0.0629,0.05896,-0.02136],[115,19.0528,-0.10293,0.05026]],[50,211.0,[429,-0.375,0.11701,-0.01302],-0.14233]],[181,19.4639,[156,-9.3111,[197,23.8478,-0.11631,0.09545],[196,1.5196,0.18847,0.00883]],[53,21.48,[279,19.5147,-0.24072,0.01925],0.06506]],[354,-8.9238,[54,176.1375,[402,-4.8333,0.08724,-0.15608],0.19727],[312,3.5,[10,3.314,0.01239,-0.07254],[89,-2.7667,-0.03368,0.07956]]],[403,-0.25,[472,0.52,[180,2.8456,0.37847,-0.07002],0.05025],[5,-51.2812,[98,-7.3896,-0.11187,0.13265],[334,1.5172,-0.09159,0.00022]]],[202,-17.8253,[5,-72.7424,0.04457,[112,9.6667,-0.24215,-0.03911]],[316,0.0716,[102,0.12,-0.02753,0.05134],[83,16.4694,-0.04651,0.11305]]],[118,-2.6111,[437,1.4539,0.1241,[124,-6.3125,0.07048,-0.17552]],[146,3.1554,[257,-0.0221,-0.00074,-0.0802],[273,0.4504,-0.14398,0.06405]]],[318,0.0373,[12,-0.2381,[49,2.8545,0.37542,-0.03288],[259,0.0,0.10273,-0.15411]],[400,1.3667,-0.18635,[300,0.3561,-0.07016,0.01752]]],[191,16.2143,[83,11.099,-0.0005,[21,1.6667,0.15584,-0.02168]],[5,-59.7199,[88,-7.4551,-0.14518,0.13761],[119,5.9815,-0.11981,0.03623]]],[279,33.5,[242,20.9111,[395,-3.7991,-0.05129,0.01691],[55,-38.3247,0.04741,-0.20076]],[385,-0.4424,[217,-2.4487,0.08942,-0.15893],0.16392]],[378,41.5774,[260,-2.4965,[163,-1.6045,0.00921,-0.12287],[239,3.7685,0.0179,-0.10874]],[78,3.0384,[207,21.75,0.15572,-0.08568],-0.0596]],[147,-1.655,[364,3.7333,-0.10408,[136,-14.0906,-0.11352,0.06356]],[108,3.6667,[74,5.1381,-0.05312,0.09917],[410,0.019,0.09012,-0.07565]]],[23,-17.9032,[217,2.5984,0.10465,[444,-1.8125,0.07556,-0.10779]],[314,-0.1806,[72,-16.6456,0.11218,-0.06635],[25,86.4167,0.05231,-0.02269]]],[274,-4.2899,[243,0.4512,0.19115,[296,5.5714,0.06053,-0.14336]],[263,2.1667,[161,4.0895,-0.00718,-0.11864],[225,5.9692,0.05199,-0.03709]]],[12,-50.3293,[375,0.5914,[103,-14.7451,0.25453,0.0695],-0.08715],[156,-9.3111,[403,-0.25,-0.00461,-0.17502],[395,-0.7626,-0.03223,0.02794]]],[224,2.0833,[392,36.3333,[292,0.7942,0.02737,-0.0428],-0.14341],[182,-47.6,[169,1.1429,-0.13877,0.19268],[383,2.0278,-0.16325,-0.02314]]],[482,0.0,[131,1.6708,[54,70.3,-0.14813,0.13153],-0.06911],[450,0.3448,[454,1.18,-0.11263,0.001],[273,5.8,0.04089,-0.04374]]],[279,19.5147,[428,5.7778,[163,-1.6045,0.02829,-0.02524],[83,26.6,-0.15386,0.10002]],[8,7.3579,[93,-5.75,0.13093,-0.094],0.1327]],[378,26.6875,[464,6.9158,[448,-5.5,-0.10901,0.00652],[171,5.7917,-0.17194,-0.01477]],[190,45.4,-0.05878,[9,59.8958,-0.13762,0.11555]]],[203,-14.0922,[460,0.3333,[58,-33.5557,0.06976,-0.1105],[437,0.1622,0.17138,-0.01658]],[154,-1.5,0.04282,[306,-2.892,0.09774,-0.02838]]],[47,66.05,[152,8.6667,[41,93.8333,0.02039,-0.06637],[34,9.1675,-0.03147,0.08814]],[142,-1.3901,[109,-5.4681,-0.11469,0.17424],-0.05374]],[419,6.3933,[102,36.3103,[39,10.1667,-0.01376,0.03931],-0.1775],[315,3.9767,[64,4.5167,-0.20854,-0.01593],[208,0.0065,0.06873,-0.16298]]],[350,5.7251,[172,3.2286,[13,66.6462,-0.01521,0.11443],[62,116.2269,0.09786,-0.09995]],[267,-2.6736,0.02465,[126,1.9493,-0.14152,-0.0052]]],[67,6.9387,[161,4.0895,[65,0.7812,-0.03942,0.04677],[46,28.3117,-0.08563,0.08459]],[57,-57.0341,-0.12091,[109,-12.3357,-0.05807,0.11249]]],[224,2.0833,[133,-0.4643,[123,2.2222,-0.0641,0.02745],[149,-0.199,0.05617,-0.01302]],[209,46.9907,[407,0.4444,-0.15301,0.01809],0.03729]],[118,-2.6111,[323,0.2689,[457,0.0,0.12796,-0.0901],0.108],[300,1.9301,[318,0.0373,0.08605,-0.05881],[272,5.5631,0.03362,-0.06152]]],[354,-8.9238,[421,0.2003,-0.00312,[230,-5.6768,0.02751,-0.21238]],[8,24.3169,[384,6.0511,0.00658,-0.08782],[365,13.2652,0.10365,-0.12156]]],[8,-22.5238,[430,-3.6653,-0.10422,[184,8.4226,0.18336,-0.05728]],[119,3.2523,[417,0.3149,-0.00047,-0.07209],[315,3.2324,-0.01866,0.07745]]],[433,3.5341,[83,13.3054,[60,22.5455,-0.02381,0.03498],[45,57.8917,0.09673,-0.18312]],[364,16.5714,-0.18834,[159,0.0244,-0.15111,0.09781]]],[432,-3.8889,[46,-6.5065,0.01361,[378,26.6875,-0.17692,0.06254]],[440,-2.4238,[401,-0.9478,-0.03553,0.09691],[162,-6.5442,0.05237,-0.02729]]],[23,-35.9333,[434,0.8747,[218,5.3769,0.07235,-0.16825],0.14922],[62,102.4545,[87,-14.0,0.07601,-0.01075],[105,-8.9825,0.07901,-0.06373]]],[331,-0.0156,[74,5.1381,[428,-0.2115,0.00087,-0.089],0.06656],[397,-1.6267,[399,2.297,0.0094,-0.13182],[97,3.4444,0.01667,0.11152]]],[269,0.0,[470,-0.4916,-0.07343,[173,-2.5833,0.19356,0.02931]],[469,0.3733,[310,0.0,0.02426,-0.13035],[334,2.4421,-0.02517,0.03555]]],[243,0.4512,[254,2.8692,[309,1.0799,-0.00425,0.1125],-0.06842],[400,2.5714,[241,4.9854,-0.18295,0.07373],[429,4.0347,0.0083,-0.14026]]],[316,0.0716,[41,52.0731,-0.11325,[438,3.0429,0.02787,-0.09961]],[152,-6.1667,[108,-6.0,0.04203,-0.16176],[389,-0.4333,0.03442,-0.07602]]],[90,-3.12,[10,-21.7242,[72,4.1,-0.04009,0.10042],[37,111.8563,-0.16231,-0.00853]],[422,-3.1609,-0.09719,[13,66.6462,0.01272,0.11938]]],[14,224.9688,[70,-3.5,[254,3.6875,0.05002,-0.04257],[333,2.559,-0.06167,0.06132]],[79,-4.0,-0.203,[237,5.5273,-0.17152,0.16491]]],[274,-3.4293,[232,6.7148,[300,2.1533,-0.00515,0.14381],-0.08566],[250,8.55,[306,-0.3922,-0.03247,0.03468],[8,10.6799,-0.1207,0.03043]]],[32,45.0864,[237,12.4667,[357,13.1501,0.01183,-0.05668],[353,-7.381,0.09089,-0.21818]],[321,1.6524,-0.13764,[355,19.2812,0.10217,-0.09371]]],[228,0.0,[194,-0.8177,[142,2.4214,-0.00541,0.08573],-0.01704],[8,7.3579,[321,0.0079,0.09087,-0.09982],[102,-6.5441,-0.20511,0.06624]]],[90,2.2778,[44,6.375,[166,-1.9954,0.01567,-0.10699],[142,2.4214,-0.03432,0.05252]],[131,10.9908,[70,-6.1573,0.10508,0.01046],-0.11868]],[181,15.6256,[27,61.3248,[38,0.5833,0.02054,-0.03345],[101,0.4767,-0.05616,0.17236]],[354,-8.9238,-0.22576,[157,-8.4847,0.07844,-0.07427]]],[156,13.6429,[140,18.0333,[41,93.8333,0.02713,-0.03747],0.10351],[163,3.6071,[115,19.0528,-0.22888,0.04045],[26,-6.8209,0.12331,-0.07142]]],[8,18.0205,[264,-2.0088,[313,-3.8765,0.02657,-0.06961],[453,0.6615,0.0336,-0.07031]],[17,215.8714,[241,-0.0565,0.1011,-0.01736],-0.11268]],[154,-2.1571,[115,3.1003,[225,1.4965,-0.17221,0.01322],[468,1.8095,0.08432,-0.08683]],[482,0.0,0.05791,[340,0.1278,-0.0829,0.00595]]],[203,-6.3966,[323,1.6868,[313,-4.5057,0.05016,-0.08236],0.0222],[331,-0.4647,[411,1.2185,-0.07386,0.04006],[97,2.6875,0.01058,0.09226]]],[5,-72.7424,[91,4.4861,[313,-0.4364,0.16812,-0.14528],-0.08894],[191,16.2143,[265,0.0758,-0.01733,0.0386],[129,1.1788,-0.11158,0.0028]]],[395,0.5357,[269,0.0,[131,2.2138,0.12614,-0.11038],[228,-0.4167,-0.00234,-0.09735]],[289,0.8772,[1,-0.5227,0.02256,-0.09764],0.04601]],[199,0.3155,[355,0.1,-0.18201,[363,0.0368,-0.06531,0.13903]],[214,1.6212,[26,0.1209,-0.08585,0.18726],[400,1.3667,-0.1561,0.00364]]],[361,42.4444,[360,-4.8381,[83,-8.498,-0.20091,0.08734],[87,-6.4786,0.01972,-0.02701]],[318,0.0373,0.1028,[55,-38.3247,0.03639,-0.16735]]],[419,6.3933,[102,25.0909,[87,-17.75,0.0626,-0.00032],[54,96.85,0.0204,-0.19651]],[374,-3.5505,0.02927,[290,9.4416,-0.15585,0.04346]]],[279,33.5,[41,216.0,[5,-59.7199,0.10234,-0.00541],[40,-32.6542,0.01589,-0.15474]],[198,6.5562,-0.00379,[260,-5.1039,-0.06156,0.17301]]],[392,36.3333,[209,56.5546,[156,13.6429,0.00391,-0.09586],[167,-0.3081,0.1329,-0.00173]],[193,5.29,-0.18214,[314,-0.1806,-0.14697,0.07284]]],[8,-22.5238,[472,1.8548,[277,0.9946,-0.15549,0.08308],0.15372],[109,-7.6511,[298,1.0169,-0.00887,-0.22251],[322,1.8417,0.01679,-0.04595]]],[23,-14.6,[128,-0.6331,0.10001,[368,-0.1636,-0.10414,0.04678]],[104,-3.5417,[159,-7.1038,0.0873,-0.07201],[149,5.3347,0.02799,-0.08703]]]],"pedestrian":[-0.20067,[237,1.9829,[435,3.8605,[451,-3.0,-0.04965,-0.32257],[66,4.1083,-0.12985,0.25174]],[222,18.3333,-0.17062,[435,2.2426,0.03866,0.33221]]],[237,1.9829,[435,3.8605,-0.27063,[318,1.0675,-0.19569,0.16173]],[222,25.1607,[87,5.25,-0.16921,0.13278],[461,2.5055,0.0629,0.28133]]],[435,2.2426,[479,-2.141,[243,1.9716,-0.10599,0.16017],[446,1.3125,-0.2597,-0.11057]],[222,15.856,-0.19334,[417,0.7832,0.10411,0.26109]]],[237,1.4792,[476,-4.5354,0.13254,[95,21.2,-0.23136,0.1701]],[192,30.44,[100,4.4375,-0.13041,0.12698],[364,11.2778,0.21678,-0.04594]]],[461,3.2421,[446,1.6786,-0.21311,[417,0.2282,-0.08726,0.16107]],[70,-11.6,[134,8.25,-0.25642,0.07673],[291,0.95,0.05729,0.21417]]],[237,1.4792,[297,-3.8711,0.04985,[99,9.8509,-0.21689,-0.03767]],[478,2.6667,[461,4.5867,-0.08597,0.10639],[364,11.2778,0.20647,-0.02612]]],[237,1.0667,[247,3.0286,-0.20049,[237,0.0,0.21892,-0.07274]],[426,-1.1895,[273,2.5556,-0.08999,0.18594],[95,3.75,-0.09638,0.09949]]],[243,1.9716,[458,-3.9077,0.09063,[95,12.6875,-0.18309,0.08958]],[250,2.4171,[295,2.5363,-0.16972,0.05439],[70,-16.2,-0.11619,0.16216]]],[446,1.6786,[458,-4.4482,0.1088,[81,-5.5333,0.04442,-0.18672]],[417,0.2282,[95,1.8,-0.09232,0.07484],[364,11.2778,0.17586,-0.04201]]],[235,2.9737,[308,-2.809,0.03826,[256,3.7,-0.18228,0.03218]],[70,-9.6667,[108,6.0429,-0.16758,0.16314],[122,-2.933,0.1823,0.04797]]],[187,13.6667,[95,16.0924,[168,1.4667,-0.19162,-0.02233],0.12988],[471,-1.75,[376,6.6912,0.17188,0.06152],[160,4.2942,-0.07223,0.11068]]],[482,4.4412,[266,2.3077,[305,6.2727,-0.16453,0.02834],[347,1.679,-0.17061,0.05068]],[364,8.6452,0.1393,[386,0.0,0.13538,-0.0812]]],[437,0.974,[451,-4.1406,0.10016,[100,-15.6465,0.14221,-0.14648]],[321,0.8281,[280,1.6406,-0.21618,-0.00776],[417,0.0267,0.0085,0.15023]]],[160,4.2942,[95,7.0417,[295,6.5,-0.13895,0.01613],[70,25.5708,0.10347,-0.21561]],[192,22.1397,-0.10963,[377,-7.3306,-0.11772,0.14844]]],[471,-2.3545,[2,-46.52,-0.18516,[251,-0.8605,0.15924,0.04638]],[81,-2.25,[74,0.9415,-0.02608,0.12054],[123,-0.9167,0.01115,-0.14031]]],[250,3.0,[396,0.0,0.09085,[101,15.2039,-0.1406,0.10074]],[376,5.6042,[321,0.8281,-0.08027,0.13163],[160,6.1256,-0.07863,0.10886]]],[482,5.1429,[170,2.8915,[87,7.5333,-0.12954,0.011],[160,14.1884,0.01459,0.20371]],[0,156.0,[111,-26.9444,-0.18191,0.10795],-0.11592]],[305,2.875,[307,-2.5,[3,-27.2578,-0.22551,0.05128],[160,11.1249,-0.11989,0.14499]],[41,179.0,[426,-1.6306,0.12776,0.01934],-0.222]],[199,11.1429,[119,-4.8367,0.03896,[120,-8.3333,0.14923,-0.17937]],[400,11.298,[416,2.0702,-0.02474,0.10436],[454,0.0,0.04168,-0.1168]]],[77,8.4881,[87,6.3333,[143,-0.4744,-0.00351,-0.1324],[169,-19.66,-0.19729,0.07909]],[70,-25.125,-0.21001,[364,4.9394,0.20583,0.05949]]],[251,-0.3343,[222,8.2222,-0.1417,[363,-6.835,-0.17295,0.08645]],[120,8.375,[140,1.225,-0.13511,-0.01115],[347,1.1019,-0.19397,0.11726]]],[455,2.3973,[160,11.1249,[79,-33.375,0.19781,-0.06015],0.13369],[70,1.5333,[120,1.6667,-0.09498,0.0909],[124,23.5,0.14136,-0.07767]]],[295,1.4694,[317,-4.6076,0.08586,[78,-9.217,0.04176,-0.14816]],[364,6.0,[321,1.2976,-0.04039,0.10834],[232,0.0,0.06171,-0.11006]]],[41,179.0,[89,-10.8714,[364,4.9394,0.17407,0.03243],[255,-3.7639,0.05079,-0.05724]],[60,-33.0,0.05013,[477,-35.2,0.14448,-0.23767]]],[471,-1.75,[278,-1.7015,[164,-0.3333,-0.13426,0.03832],[295,1.4694,-0.04509,0.11757]],[426,-2.75,0.04593,[79,-33.375,0.18602,-0.07811]]],[74,1.5,[6,-5.6429,[24,-68.1863,-0.22282,0.05028],[123,-1.5286,0.02699,-0.10994]],[125,-21.0096,-0.21377,[81,-0.125,0.11893,-0.00915]]],[14,176.4778,[183,5.9643,[120,-8.3333,0.13688,-0.15408],[226,0.0,0.0591,-0.0297]],[46,31.8155,[160,7.3567,-0.24735,-0.01482],0.10259]],[160,3.4962,[145,-10.7143,[22,65.1255,-0.22091,0.11515],[348,-10.6,-0.22761,-0.03982]],[99,2.7333,[123,-0.2996,0.08593,-0.11233],0.15511]],[330,-2.115,[390,5.5656,[33,77.9667,-0.02864,0.09305],-0.06665],[381,5.0208,[424,0.0152,-0.09113,0.07315],[405,3.5562,-0.1212,0.01641]]],[262,0.1667,[225,2.023,[113,-12.5527,0.23444,-0.1275],[181,-9.2667,-0.06553,0.07929]],[140,2.1667,[462,4.2318,-0.12792,0.02887],0.02439]],[124,23.5,[87,6.3333,[123,-0.9167,0.06545,-0.06459],[246,14.6533,0.09268,-0.16419]],[283,1.096,-0.31643,[419,0.0,0.03702,-0.24885]]],[34,57.6398,[77,8.4881,[23,28.2345,-0.02954,0.09674],[364,4.9394,0.16798,0.01869]],[468,12.5,-0.25203,[293,-0.04,0.11685,-0.1765]]],[457,2.875,[454,0.0,[233,-1.0116,0.09808,-0.04013],[119,-2.3429,-0.00699,-0.11836]],[364,7.4,[321,0.8281,-0.08606,0.10857],-0.04064]],[352,1.8662,[347,2.6867,[31,-9.54,0.04433,-0.11884],[353,7.9416,0.06177,-0.06562]],[396,3.9309,0.11813,[364,4.9394,-0.00046,-0.15662]]],[121,-7.9937,[190,7.1875,0.40145,[123,-6.2032,-0.36093,-0.09466]],[99,2.7333,[123,-0.6699,0.04976,-0.06637],[160,-3.4642,-0.05655,0.10519]]],[160,14.1884,[181,-13.4545,[160,8.8883,-0.17186,0.08667],[329,-4.125,0.1228,-0.00939]],[154,-12.125,-0.07096,[379,20.3333,0.18278,-0.19088]]],[14,176.4778,[4,133.5,[167,1.6677,0.02143,-0.07224],[138,8.25,0.02463,0.18564]],[46,31.8155,[170,6.9542,-0.23234,-0.04457],0.08659]],[363,-5.4412,[396,0.0,0.10325,[466,15.9111,-0.20739,0.04486]],[56,-38.0819,[40,30.3527,-0.1792,0.01458],[369,3.7407,0.04604,-0.03213]]],[425,3.3333,[287,-1.4167,[260,-2.3573,-0.03926,0.07779],[101,15.2039,-0.05102,0.10368]],[420,0.4942,0.17407,[100,3.9286,-0.09876,0.11386]]],[125,-21.0096,[288,-9.5,0.09523,[299,-2.3871,-0.04437,-0.26299]],[175,-11.3877,[319,-2.892,0.07816,-0.22559],[94,3.0,-0.00852,0.07196]]],[478,8.3846,[52,-0.0357,[442,2.9889,-0.09963,0.00945],[52,0.0,0.14759,-0.01644]],[102,-21.2404,-0.2639,[392,14.6667,0.08658,-0.08799]]],[60,-33.0,[140,-0.3526,-0.00792,[220,-3.1889,-0.03506,0.18619]],[37,90.0,[156,0.0741,-0.16136,0.01025],[120,4.2274,-0.03007,0.07662]]],[377,-7.3306,[462,5.6891,-0.18187,[82,2.5292,-0.16603,0.1539]],[372,5.3556,[0,171.0,-0.01316,-0.23942],[119,11.2,0.02835,0.27543]]],[217,-5.0286,[95,-8.0,[371,-1.7143,-0.18673,0.20405],-0.09723],[95,1.8,[381,5.9949,0.03397,-0.09604],[22,96.4048,0.0006,0.10432]]],[64,0.1094,[37,172.5333,[121,-10.7236,-0.09633,0.04185],-0.18266],[467,-0.0279,[435,0.0,0.25267,-0.02009],[43,-16.75,-0.21152,-0.06633]]],[416,2.3333,[113,-21.3705,[162,-8.3,0.47966,-0.01037],[433,-4.2292,0.07709,-0.07934]],[100,-4.049,-0.11629,[280,0.4444,-0.03755,0.07]]],[140,2.1667,[77,5.5,[113,-21.3705,0.20768,-0.06101],0.05252],[100,-1.4352,[11,-9.7395,0.07696,-0.08408],[102,-21.2404,-0.29105,0.09967]]],[208,18.7167,[266,0.0,[215,17.7424,0.10363,-0.09024],[266,1.6452,-0.08527,0.01818]],[215,-21.8813,-0.25236,[294,-5.9,0.09911,-0.08594]]],[376,4.2955,[424,0.0152,[433,-4.2292,0.09518,-0.07938],[254,1.0119,-0.01431,0.12498]],[454,0.0,0.04492,[374,-0.1203,-0.12087,-0.01623]]],[160,14.1884,[181,-5.8037,[7,-85.8,0.25883,-0.07534],[376,3.9141,0.05468,-0.01935]],[37,95.5625,-0.1344,[397,9.4469,0.16361,-0.16544]]],[218,-6.0667,[100,-15.6465,[377,-0.5775,-0.19489,0.29915],-0.06677],[116,-7.0,[241,-2.1791,-0.25503,-0.01628],[127,17.65,0.03816,-0.18019]]],[188,-9.6667,[33,77.9667,-0.1797,[106,11.52,-0.05385,0.14128]],[119,-4.8367,[114,1.2986,0.11308,-0.00042],[352,1.2271,0.01547,-0.08831]]],[463,6.96,[228,-15.2222,[150,-9.5417,0.10316,-0.11442],[115,-2.5667,0.0464,-0.02554]],[469,1.9938,-0.1895,[108,-5.8889,-0.15896,0.16854]]],[226,0.0,[226,-0.0018,[195,0.125,0.02759,-0.08052],[209,29.2369,-0.02794,0.13321]],[400,11.298,[416,2.0702,-0.07364,0.04272],-0.13661]],[111,-26.9444,[158,-11.4654,0.10002,[461,0.0533,0.11033,-0.20876]],[86,4.3333,[36,-24.8571,-0.11039,0.00931],[170,-5.4576,-0.08845,0.08569]]],[215,31.7008,[102,34.5819,[106,-10.4333,0.07376,-0.00808],[99,16.0833,-0.2382,0.0683]],[103,5.8855,-0.22306,[123,0.6944,0.10164,-0.23779]]],[132,16.9872,[167,-1.9022,[244,-14.5513,-0.12933,0.05466],[4,133.5,-0.04037,0.06414]],[130,-20.75,0.13897,[158,-1.8512,0.01661,-0.21235]]],[33,173.4286,[461,0.0,[236,-1.3554,0.21153,-0.03301],[293,-0.4202,0.03259,-0.02711]],[90,1.4167,-0.2734,[363,-0.475,0.07713,-0.16496]]],[23,28.2345,[23,-8.0556,[364,6.456,0.07936,-0.03492],[104,-9.7778,0.05872,-0.05921]],[70,-3.3,-0.12002,[103,20.9465,0.12444,-0.2019]]],[271,-0.0606,[399,0.0,[398,0.1417,-0.12979,-0.01022],0.01457],[208,9.4679,[180,4.3652,-0.14943,0.04956],[18,0.0,0.02132,-0.11978]]],[245,0.0,[245,-0.0202,[270,-7.0528,-0.13598,0.01729],[229,1.5,-0.02665,0.15463]],[391,-6.0308,-0.20602,[369,6.0,0.01825,-0.09296]]],[83,6.0816,[336,-0.0005,[312,0.1882,-0.15695,-0.02747],0.01239],[30,66.775,[66,19.9524,0.20379,-0.16555],[115,9.3333,0.04987,-0.15824]]],[276,0.1007,[11,-0.4,[129,-2.9,-0.04743,0.07023],[382,-6.7333,-0.14159,8e-05]],[250,4.325,-0.1067,[416,1.05,-0.10576,0.02748]]],[124,18.2222,[68,1.6125,[94,1.9667,-0.04746,0.02933],[92,4.9271,0.10008,-0.00713]],[127,12.5312,[358,-5.8231,-0.26986,0.00697],-0.2166]],[291,0.0,[145,3.4286,0.00447,[41,32.2,0.45857,0.09625]],[291,0.4954,[79,-33.375,0.15103,-0.14823],[478,1.1944,-0.03675,0.04427]]],[260,-2.3573,[327,-3.3,0.10764,[222,31.6667,-0.1512,-0.02411]],[368,-1.42,[416,5.9825,-0.07506,0.05453],[347,8.4541,0.07281,-0.01911]]],[425,5.5,[263,22.3333,[125,-21.0096,-0.13928,0.01141],[255,-0.312,-0.00135,-0.17318]],[127,-3.9118,-0.18648,[33,59.8333,-0.1581,0.15521]]],[46,-20.2751,[99,7.8333,[42,-28.9167,-0.17655,0.04154],0.16469],[392,16.9304,[3,-14.1023,-0.07305,0.01567],[62,135.3552,-0.16983,0.00365]]],[253,4.8194,[270,0.4861,[14,97.125,-0.0656,0.03102],[400,7.7784,0.09535,-0.00838]],[140,0.3034,[290,2.5176,-0.14351,-0.00378],0.02193]],[41,179.0,[37,104.212,[221,5.2714,0.00253,-0.11776],[100,0.0,-0.02961,0.0651]],[393,4.9059,-0.19805,[167,-4.6614,0.14258,-0.11718]]],[186,22.5,[7,-85.8,[338,-2.7708,-0.15159,0.20118],[131,-8.6135,-0.08953,0.00818]],[441,12.6,-0.20995,[255,-4.4641,0.09519,-0.14033]]],[172,2.3333,[52,-0.0357,[302,1.7271,-0.14469,-0.0227],[137,0.0756,-0.03846,0.05349]],[183,12.4537,-0.12877,[95,2.1261,0.00762,0.12158]]],[461,0.0128,[241,-0.5402,0.18907,[436,-2.0848,0.15256,-0.13144]],[455,1.7294,[40,-30.5943,0.05343,-0.04022],[404,2.3333,0.067,-0.02546]]],[132,-19.1875,[106,-18.25,0.07402,[450,14.6667,-0.21075,0.06727]],[383,-30.0476,[419,-5.5938,0.0332,-0.19862],[295,7.3186,-0.00808,0.0447]]],[64,3.0833,[348,-10.6,[408,0.0,0.01525,-0.16802],[84,0.0533,0.04995,-0.01065]],[465,-3.4308,0.04157,[369,39.0,-0.08286,0.13265]]],[263,22.3333,[68,1.6125,[456,0.5,0.01297,-0.07046],[144,-6.9,-0.02674,0.08238]],[172,2.3333,[275,4.0,-0.16384,0.01048],0.07686]],[160,14.1884,[382,-12.362,[123,-0.4577,-0.27857,-0.05714],[291,0.0,0.04922,-0.01263]],[37,98.72,-0.08989,[154,-17.3345,-0.10729,0.14973]]],[457,3.8833,[223,-0.1,[37,104.212,-0.12285,-0.00093],[269,0.0781,0.11105,-0.00929]],[33,59.8333,-0.1341,[363,3.537,0.06155,-0.04295]]],[208,30.8667,[372,3.3372,[263,11.7963,0.00693,-0.10665],[91,-0.75,0.06303,-0.01122]],[397,-2.8667,-0.22659,[388,0.8571,0.04946,-0.17857]]],[218,-0.508,[115,-2.5667,0.01343,[4,123.6933,-0.10416,0.0266]],[116,-7.0,[124,-23.6405,0.07284,-0.14646],[103,20.9465,0.03871,-0.1636]]],[30,63.0625,[83,0.0182,-0.06827,[26,5.9646,0.13735,-0.05671]],[120,5.3932,[101,-1.5928,0.02215,-0.06342],[22,93.8125,-0.03465,0.07463]]],[162,-25.3333,[106,-16.0,[205,-7.3385,-0.19267,0.13833],-0.2058],[134,-24.0629,[40,30.3527,0.0059,0.18151],[27,37.8333,0.00666,-0.09684]]],[342,0.1667,[315,1.2473,[75,-8.8135,0.13183,-0.0835],[156,14.3333,0.04155,-0.16698]],[315,0.603,[347,0.5351,0.55142,0.01507],-0.04882]],[102,34.5819,[106,-12.3333,[380,5.2274,0.086,-0.08309],[60,-33.0,0.04871,-0.02396]],[99,16.0833,[367,3.539,-0.26214,-0.09252],0.06521]],[245,0.0,[245,-0.0202,[471,0.1111,0.03144,-0.05188],[336,0.0333,0.10861,-0.1091]],[358,-5.8231,-0.13996,[250,0.6667,-0.09526,0.0132]]],[33,173.4286,[124,23.5,[86,4.3333,-0.00496,0.05035],[138,-24.6667,0.05627,-0.15906]],[116,5.5,-0.21066,[180,40.1938,-0.17791,0.09052]]],[282,-0.7975,[156,14.3333,[388,12.0,0.04879,-0.09305],-0.17249],[34,-21.0343,[210,-8.2562,-0.00414,-0.16727],[113,-12.5527,0.08566,-0.01609]]],[271,-0.0606,[364,11.2778,[86,-11.4444,0.09732,-0.02661],-0.12408],[409,1.2626,[400,9.2823,0.02439,-0.07237],[120,-4.0,-0.10774,0.07963]]],[132,16.9872,[164,2.2083,[22,93.8125,-0.05317,0.01946],[55,-7.3138,-0.02816,0.06275]],[108,15.6667,[123,-2.7116,0.00796,-0.19223],0.09971]],[463,6.96,[326,-10.8,[434,-4.6667,0.07636,-0.18457],[287,-0.4,0.03155,-0.01835]],[66,-4.4167,-0.14924,[474,10.8095,0.14976,-0.08308]]],[454,0.0,[172,2.3333,[49,-3.0833,0.05972,-0.04834],0.11266],[381,7.125,[472,0.297,-0.06132,0.03822],[374,-0.1203,-0.11289,-0.01178]]],[34,57.6398,[320,2.2858,[141,10.4286,-0.00096,-0.12228],[100,-2.19,-0.09212,0.08151]],[41,114.7222,[440,-3.5797,0.11237,-0.13143],-0.21567]],[346,12.6667,[417,4.8426,[113,-12.5527,0.06184,-0.0176],[277,1.5095,0.00413,0.10077]],[104,5.7417,[293,7.4286,-0.19579,0.01683],0.01934]],[68,0.9467,[170,1.8957,[466,6.6818,-0.07893,0.03369],0.02547],[7,-7.8095,[220,-5.531,-0.03673,0.09378],[27,-4.5341,-0.08919,0.03246]]],[23,34.9968,[60,-10.719,[164,-2.625,-0.02833,0.05655],[40,41.1331,-0.04665,0.08193]],[100,1.1532,[144,1.4896,0.01063,-0.21653],0.12073]],[215,31.7008,[216,0.5,[140,-21.8125,0.12277,-0.16986],[85,6.8333,-0.00661,0.04257]],[33,85.2143,-0.00349,[471,-27.1,0.10007,-0.21659]]],[112,42.9484,[101,12.1625,[284,1.4704,-0.0307,0.01777],[364,14.4319,0.08492,-0.2226]],[83,26.8773,-0.21946,[254,10.5,-0.08686,0.08453]]],[27,8.5312,[52,-0.0357,[35,-0.083,-0.06671,0.03241],[156,0.0741,0.00066,0.09965]],[301,0.0,[166,-10.7778,0.04956,-0.09831],0.01145]],[120,23.5,[390,8.375,[394,-0.3849,0.04379,-0.00871],[362,-2.1606,0.00737,-0.13498]],[54,87.7507,-0.30341,[212,10.3667,-0.17336,0.09341]]],[160,14.1884,[155,6.2864,[253,4.8194,0.01546,-0.03285],[62,111.75,-0.23069,0.00542]],[304,-5.0762,-0.11617,[222,29.48,0.00021,0.14532]]],[41,179.0,[345,6.1905,[347,9.0265,0.01136,-0.03907],[104,7.0,0.0019,0.15512]],[393,2.5449,-0.1881,[51,-29.4279,0.10372,-0.12434]]],[199,0.9667,[84,4.375,-0.17762,[364,3.3478,0.15562,-0.05797]],[291,0.0,[166,3.3382,0.00508,0.13176],[291,0.4954,-0.07878,0.00393]]],[208,9.4679,[173,0.3077,[221,-10.2614,-0.07098,0.04621],[26,-22.5465,0.09845,-0.05139]],[18,0.0,[222,42.6667,-0.05013,0.07696],-0.10315]],[19,-37.0,[279,1.6857,[479,-7.3482,0.04344,-0.16082],[324,5.6065,0.05409,-0.17334]],[237,26.1358,[381,4.1966,0.03837,-0.00875],-0.1371]],[372,3.3372,[263,7.5769,[479,-0.5205,0.05121,-0.04702],[278,9.8333,-0.10126,0.0856]],[322,7.6667,[14,88.913,-0.0218,0.04895],-0.08887]],[366,-3.5065,[360,-6.1056,-0.20262,[20,-10.4962,0.05696,-0.08981]],[372,5.3556,[335,-3.543,0.03576,-0.03813],[165,0.0222,-0.01337,0.06515]]],[215,9.8664,[113,-12.5527,[435,0.8005,0.2307,-0.00436],[83,2.0116,-0.03171,0.03614]],[20,-3.9078,[250,5.0667,-0.0946,0.05616],-0.08185]],[302,2.0333,[113,-12.5527,[416,1.2998,0.13485,-0.10818],[258,0.7778,-0.09807,0.00473]],[169,-23.3651,-0.15853,[400,7.7784,0.05002,-0.01894]]],[121,-7.9937,[237,9.702,[360,-0.5773,0.06614,-0.06911],-0.17809],[84,3.3129,[201,1.8333,-0.12925,0.00473],[418,-0.0396,-0.0417,0.12596]]],[271,-0.0606,[399,0.0,[211,13.2698,-0.03973,-0.18198],0.01234],[480,0.0769,[256,0.0714,0.10838,0.02221],[368,-0.9556,-0.07416,0.01705]]],[405,15.9286,[77,10.1167,[202,-1.8636,-0.04794,0.00422],[364,14.4319,0.07539,-0.19413]],[28,-4.819,-0.0904,[356,-11.125,-0.10361,0.15648]]],[308,18.3661,[323,3.4225,[467,3.2407,0.01541,-0.06866],[184,-5.5593,-0.01304,-0.11629]],[225,12.7436,[414,-3.2,0.14348,-0.10372],0.15329]],[308,-7.2375,[75,-4.25,-0.21802,[387,12.126,0.0342,0.16029]],[91,-0.75,[413,4.3731,-0.00144,0.09263],[177,-9.8821,-0.13823,-0.01764]]],[28,32.8077,[479,-6.0357,[116,-4.0,-0.09495,0.08509],[326,-5.25,-0.0815,0.00469]],[128,-0.5714,[59,-3.1955,-0.0858,0.11682],-0.17998]],[160,14.1884,[30,63.0625,[178,27.5231,0.08737,-0.03282],[348,-3.4293,0.01022,-0.04452]],[154,-12.125,-0.09077,[204,9.8,-0.10062,0.12964]]],[33,77.9667,[71,-3.2476,-0.15086,[68,3.1667,-0.03654,0.13022]],[273,1.1268,[101,-9.4972,0.15958,-0.1338],[461,0.1032,0.14176,0.01244]]],[245,0.0029,[245,-0.1435,[412,-0.1667,0.04592,-0.04135],0.06099],[356,8.0,[250,0.25,-0.0956,0.01609],[409,6.683,-0.12649,0.1147]]],[72,-12.3059,[174,-3.4518,0.10206,[412,-0.4205,-0.05564,-0.23206]],[74,4.3382,[119,11.2,-0.01028,0.10142],[315,0.603,-0.17094,0.07278]]],[41,179.0,[4,146.4286,[167,7.1557,0.0073,-0.07063],[90,-3.5,-0.13403,0.08568]],[359,6.9773,[198,-43.3333,0.01271,-0.19307],0.02806]],[478,3.2519,[19,17.0,[456,0.8244,0.02243,-0.061],-0.07227],[209,12.6667,[240,0.1185,0.45521,-0.11224],[218,4.1333,-0.02103,0.05651]]],[15,46.2886,[23,-10.3143,[42,1.4064,-0.01315,0.07147],[185,28.35,-0.01951,0.08423]],[440,-0.8833,[238,2.3584,-0.08026,0.13849],-0.19299]],[425,5.5,[371,-5.3181,[235,4.3056,-0.1185,-0.00138],[355,-1.7667,0.04653,-0.01332]],[87,-8.0,-0.12452,[22,62.3571,-0.15334,0.13174]]],[263,22.3333,[111,-26.9444,[160,7.3567,-0.16769,0.12477],[115,-2.5667,0.04401,-0.01311]],[217,15.8913,[185,28.35,-0.13795,0.07006],0.0258]],[132,0.5,[84,0.0533,[206,6.1068,0.06639,-0.01988],[209,12.6667,0.13193,-0.02674]],[483,-0.0863,-0.08868,[87,6.3333,-0.03261,0.05128]]],[222,45.1936,[232,14.7475,[208,9.4679,0.01478,-0.06453],[285,11.5714,-0.13103,0.07601]],[216,35.6667,0.07465,[116,-4.0,-0.14262,0.02313]]]]}};
function createRgbActorDetector() {
  const labels = ['pedestrian','vehicle'];
  const classifiers = {};
  for (const label of labels) {
    const feature=[], cut=[], left=[], right=[], leaf=[], roots=[];
    function append(tree) {
      const i=feature.length;
      if(typeof tree === 'number') {
        feature.push(-1);cut.push(0);left.push(0);right.push(0);leaf.push(tree);
      } else {
        feature.push(tree[0]);cut.push(tree[1]);left.push(0);right.push(0);leaf.push(0);
        left[i]=append(tree[2]);right[i]=append(tree[3]);
      }
      return i;
    }
    for (const tree of rgbActorEnsembles.models[label]) roots.push(append(tree));
    classifiers[label]={feature:Int16Array.from(feature),cut:Float32Array.from(cut),
      left:Int16Array.from(left),right:Int16Array.from(right),leaf:Float32Array.from(leaf),roots};
  }
  let previousWidth=0,previousHeight=0,gray=null,sums=null;
  const templates=new Map();
  function makeIntegral(rgba,width,height,top,bottom) {
    const stride=width+1,size=stride*(height+1),pixels=width*height;
    if(width!==previousWidth||height!==previousHeight) {
      previousWidth=width;previousHeight=height;
      sums=new Float32Array(size*10);gray=new Uint8Array(pixels);templates.clear();
    }
    for(let k=0;k<10;k++) sums.fill(0,k*size+top*stride,k*size+(top+1)*stride);
    for(let i=0;i<pixels;i++)
      gray[i]=(2*rgba[i*4]+5*rgba[i*4+1]+rgba[i*4+2])>>3;
    // Per-channel row prefixes plus the preceding integral row. Float values
    // accommodate the signed chrominance sums as well as ordinary positives.
    const row=new Int32Array(10);
    for(let y=top;y<bottom;y++){
      row.fill(0);
      for(let x=0;x<width;x++){
        const i=y*width+x, p=i*4, j=(y+1)*stride+x+1;
        const dx=x>0&&x+1<width ? gray[i+1]-gray[i-1] : 0;
        const dy=y>0&&y+1<height ? gray[i+width]-gray[i-width] : 0;
        const ax=Math.abs(dx),ay=Math.abs(dy);
        const mag=Math.min(255,Math.max(ax,ay)+((Math.min(ax,ay)*3)>>3));
        let orientation=ay*1000<ax*268?0:ay*1000>ax*3732?3:ay<=ax?1:2;
        if(dx*dy<0)orientation=(6-orientation)%6;
        row[0]+=gray[i];row[1]+=rgba[p]-rgba[p+1];row[2]+=rgba[p+2]-rgba[p+1];
        row[3]+=mag;row[4+orientation]+=mag;
        for(let k=0,start=j;k<10;k++,start+=size)sums[start]=sums[start-stride]+row[k];
      }
    }
  }
  // Confirm promising windows from their normalized grayscale appearance.
  // Six unsigned gradient bins and local contrast in 4 × 4 cells describe
  // the shape of the whole actor, including the silhouette around its edge.
  const patches = {"pedestrian":{"step":0.003040589,"bias":-1.3323453,"data":"EQzb8RL0AwndBA3lBc3ox8MmDDtZaRVUAsXfA+Am2br09e7ezNEg4/Ym0/O+/Q7MIVto/kgm8BjeYl4kYygXPRQ08/k7FgjfKTryOxEs6QQVOfcoBTH6IyEtO8DUUiO0DxT3JEkjyMsSFQjZGTcu4/ff3DjN3u7/xAjvCNgl3fNBHSXeMzrwFebxHuIM/A3XKRcB0CwzAif9x/VZ8yIJ69rZ6f/6/RAO/ERQ4iwu+CwHDwrb7xHXh+RCI/s0YSEtxem24vsT2BCow/HLru4MHT5xVxPyTyvQBDBN5T4dDvIfAA7yGjIhDIGihhKz4uAI8QUByPMF7illPUr5IFPdH0MYQRgSIv/3NTH//C5MJff83A3gBun1/IkC18oY1jTE6BVhNE1D9e2rHC3zDAUDBbMPASMs+xjoruIT6egI1PE="},"vehicle":{"step":0.003007726,"bias":-1.0777945,"data":"zjQb2L3RCgfRNTTY6Nf9EQ86WPjX3OgK0g4dA9PA9Ord+SMO58z53TrxECw1fyTl1/zY/Vlb9Srl2fIlFgYMAQJIIATrugnoDCQ0CDkAFB/V5CTm87sTCanm1LHFpO/51w8FMfzd7iO6HCUm4PsNANDUMvRIBgkdDv3/6/35DKVhIeYCDhv52VM5TSZLLRvTB/LxIQ3xGwQM/RUWBtnvD9LtHQ/u9Avl5gQXNAwB1h8yN0UfFzAq/Hcc8goHG+jMBPns1xnl+/EoRQQTQGTmEUEF6S8GSN3tG/QaHSEI1yErEQsADykSCB0H5CoQRhLwIh0SA/Yi7xjiF/gI+r355LHY4/M/PCSW9UQnCC4lJeC2TEpZK0gVxOgnAhwT5/3T9M/YJfU58P+RSAIL7O2pM9RjKR4oAvDymgvD+L+wO+g="}};
  for(const [kind,p] of Object.entries(patches)){
    p.w=Float32Array.from(atob(p.data),byte=>{
      const code=byte.charCodeAt(0);
      return (code<128?code:code-256)*p.step;
    });
    p.width=kind==='pedestrian'?20:32;p.height=kind==='pedestrian'?32:20;
  }
  const patchPixels=new Float32Array(640),patchCells=new Float32Array(320);
  function patchMargin(kind,x,y,bw,bh,width,height){
    const p=patches[kind],W=p.width,H=p.height;
    patchCells.fill(0);
    let total=0,energy=0;
    for(let j=0;j<H;j++){
      const sy=y+bh*.5+(j+.5-H*.5)*bh*1.12/H;
      const yi=Math.max(0,Math.min(height-2,Math.floor(sy)));
      const ay=Math.max(0,Math.min(1,sy-yi));
      for(let i=0;i<W;i++){
        const sx=x+bw*.5+(i+.5-W*.5)*bw*1.18/W;
        const xi=Math.max(0,Math.min(width-2,Math.floor(sx)));
        const ax=Math.max(0,Math.min(1,sx-xi)),a=yi*width+xi;
        const lighter=gray[a]*(1-ax)+gray[a+1]*ax;
        const lower=gray[a+width]*(1-ax)+gray[a+width+1]*ax;
        const val=lighter+(lower-lighter)*ay;
        patchPixels[j*W+i]=val;total+=val;energy+=val*val;
      }
    }
    const mean=total/(W*H),contrast=Math.sqrt(Math.max(0,energy/(W*H)-mean*mean))+13;
    for(let j=0;j<H;j++)for(let i=0;i<W;i++){
      const pos=j*W+i,dx=(i>0&&i+1<W)?patchPixels[pos+1]-patchPixels[pos-1]:0;
      const dy=(j>0&&j+1<H)?patchPixels[pos+W]-patchPixels[pos-W]:0;
      const ax=Math.abs(dx),ay=Math.abs(dy);
      const mag=Math.max(ax,ay)+.375*Math.min(ax,ay);
      let orient=ay<ax*.268?0:ay>ax*3.732?3:ay<=ax?1:2;
      if(dx*dy<0)orient=(6-orient)%6;
      const k=((j>>2)*(W>>2)+(i>>2))*8;
      patchCells[k+orient]+=mag/16;patchCells[k+6]+=patchPixels[pos]/16;patchCells[k+7]+=mag/16;
    }
    let sum=p.bias;
    for(let j=0;j<320;j+=8){
      let e=30;
      for(let a=0;a<6;a++)e+=patchCells[j+a]*patchCells[j+a];
      const inv=1/Math.sqrt(e);
      for(let a=0;a<6;a++)sum+=patchCells[j+a]*inv*p.w[j+a];
      sum+=(patchCells[j+6]-mean)/contrast*p.w[j+6]+Math.min(3,patchCells[j+7]/contrast)*p.w[j+7];
    }
    return sum;
  }

  function template(width,height,bw,bh) {
    const key=bw+'/'+bh, old=templates.get(key);
    if(old) return old;
    const stride=width+1, area=stride*(height+1);
    const count=rgbActorEnsembles.features.length;
    const offset=new Int32Array(count*8), inverse=new Float32Array(count*2);
    for(let i=0;i<count;i++){
      const f=rgbActorEnsembles.features[i], plane=f[0]*area;
      for(let j=0;j<2;j++){
        const a=1+j*4,oo=i*8+j*4;
        if(f[a]<0)continue;
        const x1=Math.round(f[a]*bw/8),y1=Math.round(f[a+1]*bh/8);
        const x2=Math.max(x1+1,Math.round(f[a+2]*bw/8));
        const y2=Math.max(y1+1,Math.round(f[a+3]*bh/8));
        offset[oo]=plane+y1*stride+x1;offset[oo+1]=plane+y1*stride+x2;
        offset[oo+2]=plane+y2*stride+x1;offset[oo+3]=plane+y2*stride+x2;
        inverse[i*2+j]=1/((x2-x1)*(y2-y1));
      }
    }
    const compiled={offset,inverse};templates.set(key,compiled);return compiled;
  }
  function margin(model,compiled,position,early) {
    const {feature,cut,left,right,leaf,roots}=model,{offset,inverse}=compiled;
    let sum=0;
    for(let t=0;t<roots.length;t++) {
      let node=roots[t];
      while(feature[node]>=0) {
        const f=feature[node],o=f*8;
        const avg=(sums[position+offset[o]]-sums[position+offset[o+1]]
          -sums[position+offset[o+2]]+sums[position+offset[o+3]])*inverse[f*2];
        let val=avg;
        if(inverse[f*2+1])val-=(sums[position+offset[o+4]]-sums[position+offset[o+5]]
          -sums[position+offset[o+6]]+sums[position+offset[o+7]])*inverse[f*2+1];
        node=val<=cut[node]?left[node]:right[node];
      }
      sum+=leaf[node];
      if(early&&((t===9&&sum< -1.45)||(t===19&&sum< -1.05)||(t===32&&sum<-.8))) return -Infinity;
    }
    return sum;
  }
  function iou(a,b) {
    const w=Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x));
    const h=Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)), area=w*h;
    return area/(a.width*a.height+b.width*b.height-area);
  }
  function detect(rgba,width,height,options={}) {
    if (!rgba || rgba.length!==width*height*4 || width<16 || height<16) return [];
    const roadHorizon=Number.isFinite(options.horizon)?options.horizon:null;
    const top=Math.max(0,Math.min(height-2,Math.floor(options.top??0)));
    const bottom=Math.min(height,Math.max(top+2,Math.ceil(options.bottom??height)));
    makeIntegral(rgba,width,height,top,bottom);
    const stride=width+1,unit=height/216;
    const candidates=[];
    for(const kind of labels) {
      const person=kind==='pedestrian',classifier=classifiers[kind];
      
      const sizes=options.heights??(person?[13,18,25,35,49,66,84,103,122,145]:[11,15,21,29,40,55,72,90,108,133]);
      for(const baseH of sizes) {
        const bh=Math.round(baseH*unit);
        if(bh<9||bh>=bottom-top)continue;
        const first=roadHorizon===null?top:Math.max(top,Math.floor(roadHorizon-(person?(bh>60*unit?.47:.33):.67)*bh-4*unit));
        const last=roadHorizon===null?bottom-bh:Math.min(bottom-bh,Math.ceil(roadHorizon+(person?.05:.32)*bh+4*unit));
        const stepY=Math.max(2,Math.min(Math.round(8*unit),Math.round(bh*.16)));
        const aspects=person?(bh>=55*unit?[.31,.43,.55]:[.43]):(bh>=45*unit?[.83,1.2,1.70,2.35,3.0]:[1.05,1.55,2.30]);
        for(const aspect of aspects) {
          const bw=Math.max(4,Math.round(bh*aspect));
          if(bw>=width)continue;
          const stepX=Math.max(2,Math.min(Math.round((person?11:18)*unit),Math.round(bw*(person?.35:.21))));
          const compiled=template(width,height,bw,bh);
          for(let yy=first;yy<last+stepY;yy+=stepY) {
            const y=Math.min(yy,last);
            for(let xx=0;xx<width-bw+stepX;xx+=stepX) {
              const x=Math.min(xx,width-bw);
              if(bh>48*unit && y+bh>height*(.785+.185*((x+bw/2-width/2)/(width/2))**2)+4*unit)continue;
              if(roadHorizon!==null && bh>=32*unit){
                const rise=y+bh-roadHorizon,cameraHeight=options.cameraHeight??1.435;
                if(rise<3*unit)continue;
                const physicalH=cameraHeight*bh/rise,physicalW=cameraHeight*bw/rise;
                if(person?(physicalH<1.34||physicalH>2.24||physicalW>1.18):
                   (physicalH<.84||physicalH>3.75||physicalW>Math.max(3.08,aspect*2.7)))continue;
              }
              const treeScore=margin(classifier,compiled,y*stride+x,true);
              const near=Math.max(0,Math.min(1,(bh/unit-15)/32));
              const threshold=options.threshold??(person?3.75-1.35*near:4.45-1.05*near-Math.max(0,Math.min(1,(bh/unit-60)/26))*1.05);
              if(treeScore<threshold-1.5)continue;
              const shape=patchMargin(kind,x,y,bw,bh,width,height);
              if(person&&bh>=52*unit&&shape<.49&&treeScore<4.1)continue;
              const score=treeScore+(person?1.65*shape:1.4*Math.min(.22,shape));
              if(score>=threshold){
                const confidence=Math.min(.95,.59+(1/(1+Math.exp(-(score-2.5)*.85)))*.32);
                candidates.push({kind,x,y,width:bw,height:bh,score,confidence});
              }
            }
          }
        }
      }
    }
    candidates.sort((a,b)=>b.score-a.score);
    const output=[];
    for(const candidate of candidates) {
      if(!output.some(other=>other.kind===candidate.kind&&iou(other,candidate)>.29))output.push(candidate);
      if(output.length>=24)break;
    }
    return output;
  }
  return { detect };
}

// Confirm an RGB box against local binocular parallax, including clipped
// objects that do not form a complete cluster in the coarse occupancy grid.
function verifyActorDepth(det,nominal,optics,left,right){
  if(!right)return null;
  const offsets=[-2*w-2,-2*w,-2*w+2,-w-1,-w+1,-2,0,2,w-1,w+1,2*w-2,2*w,2*w+2];
  const expected=optics.fx*optics.baseline/nominal;
  const depthAt=(x,y)=>{
    x=Math.round(x);y=Math.round(y);
    if(x<8||x>w-4||y<4||y>h*.755)return null;
    const i=y*w+x,maxDisp=Math.min(70,x-3);
    let lo=255,hi=0,best=Infinity,second=Infinity,shift=0;
    for(const o of offsets){lo=Math.min(lo,left[i+o]);hi=Math.max(hi,left[i+o]);}
    if(hi-lo<11)return null;
    for(let d=0;d<=maxDisp;d++){
      const cost=stereoCost(left,right,i,i-d,offsets);
      if(cost<best){if(Math.abs(d-shift)>1)second=best;best=cost;shift=d;}
      else if(Math.abs(d-shift)>1)second=Math.min(second,cost);
    }
    if(best>14*offsets.length||second<best*1.18+12)return null;
    return shift;
  };
  let contradicted=0,upperMatches=0,upperFar=0,groundMatches=0;const supported=[];
  for(const v of [.19,.30,.43,.56,.69,.78])for(const u of [.23,.40,.53,.69,.81]){
    const x=det.x+u*det.width,y=det.y+v*det.height,disp=depthAt(x,y);
    if(disp===null)continue;
    const matching=disp>=Math.max(.65,expected*.60-1) && disp<=expected*1.45+1;
    if(matching){supported.push(disp);if(v<=.56)upperMatches++;}
    else {contradicted++;if(v<=.56 && disp<expected*.56)upperFar++;}
    const groundDisp=optics.fx*optics.baseline/optics.ground(x,y).d;
    if(Math.abs(groundDisp-disp)<Math.max(1.5,.18*groundDisp))groundMatches++;
  }
  // A near upright road user has parallax at shoulder height as well as at
  // the feet. Longitudinal paint recedes into the sky along the road plane.
  if(expected>5.5 && upperFar>=3 && upperMatches<Math.max(2,upperFar*.32) &&
     groundMatches>=Math.max(3,.65*supported.length)){
    return {rejected:true,confirmed:false};
  }
  if(supported.length<3){
    return {rejected:contradicted>=4 && contradicted>supported.length*2,confirmed:false};
  }
  const disparity=median(supported),depth=optics.fx*optics.baseline/Math.max(.75,disparity);
  // A patch that continues at the identical depth well outside both
  // shoulders, or far along one side, often belongs to a large vehicle.
  let flank=0;
  if(det.kind==='pedestrian' && depth<17)for(const side of [-.55,1.55]){
    let atDepth=0;
    for(const v of [.15,.29,.43,.57,.68]){
      const d=depthAt(det.x+side*det.width,det.y+v*det.height);
      if(d!==null && Math.abs(d-disparity)<Math.max(1.15,.14*disparity))atDepth++;
    }
    flank=Math.max(flank,atDepth);
  }
  return {rejected:false,confirmed:supported.length>=4 && supported.length>=.72*contradicted,
    depth,extended:flank>=3};
}

function actorObservations(detections,optics,stereo,now,age,left,right){
  const result=[];
  for(const det of detections){
    const x=det.x+det.width/2,y=det.y+det.height,foot=optics.ground(x,y);
    if(!Number.isFinite(foot.d)||foot.d<2.3||foot.d>90||y>h*.84)continue;
    const person=det.kind==='pedestrian';
    if(person && detections.some(v=>v.kind==='vehicle' && v.width>det.width*2.0 &&
       det.x+det.width*.5>=v.x && det.x+det.width*.5<v.x+v.width &&
       det.y>=v.y-2 && y<=v.y+v.height+3 && det.height<v.height*1.15))continue;
    const nominal=person?1.70:1.48;
    const byHeight=optics.fy*nominal/det.height;
    // Feet / tyre contact and angular size are independent for a calibrated
    // level road. A generous interval allows for a grade or large vehicle.
    if(person && (foot.d<byHeight*.39 || foot.d>byHeight*4.0))continue;
    const nominalRange=person ? clamp(foot.d,byHeight*.70,byHeight*1.14) : foot.d;
    const metric=verifyActorDepth(det,nominalRange,optics,left,right);
    if(metric?.rejected && !(person && det.width<12 && nominalRange>14 && det.confidence>.78))continue;
    const box=[det.x,det.y,det.x+det.width,y];
    const overlap=stereo.filter(o=>{
      const p=optics.project(o.x,o.d,.75);
      return p.x>=box[0]-3 && p.x<=box[2]+3 && p.y>=box[1]-4 && p.y<=box[3]+4 &&
        Math.abs(o.d-nominalRange)<Math.max(2.2,nominalRange*.36);
    }).sort((a,b)=>Math.abs(a.d-foot.d)-Math.abs(b.d-foot.d))[0];
    const d=metric?.confirmed?metric.depth:overlap?.d??nominalRange, lateral=foot.x*d/foot.d;
    const confirmed=!!overlap || !!metric?.confirmed;
    result.push({kind:metric?.extended?'obstacle':det.kind,box,x:lateral,d,width:clamp(det.width*d/optics.fx,person?.23:.65,person?1.25:3.2),
      confidence:clamp((det.confidence??(.49+.042*det.score))+(overlap?.17:0)-age*.22,.38,.98),
      source:confirmed?'rgb+stereo':'rgb',classified:now-age,corroborated:confirmed});
  }
  return result;
}

function trackObjects(observations,old,now,dt,speed){
  const used=new Set(),next=[];
  for(const o of observations.sort((a,b)=>(Number(b.classified!=null)-Number(a.classified!=null)) || b.confidence-a.confidence)){
    if(next.some(q=>(q.kind===o.kind||o.kind==='obstacle') && Math.abs(q.x-o.x)<Math.max(.52,(q.width+o.width)*.32) && Math.abs(q.d-o.d)<1+.12*o.d))continue;
    let match,cost=1;
    for(const p of old){
      if(used.has(p) || p.classified!=null && o.classified!=null && p.kind!==o.kind)continue;
      const dz=o.d-(p.d+p.vd*dt);
      const c=Math.abs(o.x-p.x)/(1.1+dt*3)+Math.abs(dz)/(2+Math.abs(speed)*dt+.10*o.d);
      if(c<cost){cost=c;match=p;}
    }
    let vx=0,vd=-speed,count=1;
    if(match){used.add(match);count=match.count+1;
      const alpha=clamp(dt/.32,.12,.64);
      vx=match.vx+alpha*(clamp((o.x-match.x)/Math.max(.03,dt),-8,8)-match.vx);
      vd=match.vd+alpha*(clamp((o.d-match.d)/Math.max(.03,dt),-55,35)-match.vd);
    }
    const inherited=o.kind==='obstacle' && match?.classified!=null && now-match.classified<.55;
    const classFrames=(match?.kind===o.kind||inherited?match?.classFrames??0:0)+Number(o.classified!=null);
    next.push({...o,kind:inherited?match.kind:o.kind,classified:inherited?match.classified:o.classified,
      classFrames,corroborated:!!o.corroborated || (inherited && o.source==='stereo'),vx,vd,count,seen:now});
  }
  for(const p of old)if(!used.has(p)&&now-p.seen<(p.classified!=null?.45:.29) && (p.classified!=null||p.count>=2) &&
    !next.some(q=>Math.abs(q.x-p.x)<.95 && Math.abs(q.d-p.d)<2.2)){
    next.push({...p,x:p.x+p.vx*dt,d:Math.max(.2,p.d+p.vd*dt),confidence:p.confidence*.91});
  }
  return next;
}
// Painted crosswalk stripes repeat across the direction of travel. Inspect
// calibrated ground rows in metres, so a dash or three windows on a facade
// do not become a crossing just because they alternate between light and dark.
function createCrossingScanner(width,height,optics) {
  const cx=(width-1)/2,cy=(height-1)/2;
  const pitch=optics.pitch*Math.PI/180,s=Math.sin(pitch),c=Math.cos(pitch);
  const f=optics.fy??height/(2*Math.tan(optics.fov*Math.PI/360)),fx=optics.fx??f,eye=optics.heightMetres;
  const horizon=cy-f*s/c;
  const dOf=y=>{
    const v=(y-cy)/f;
    return eye*(c-v*s)/(s+v*c);
  };
  const uv=(x,d)=>[cx+fx*x/(d*c+eye*s),cy+f*(eye*c-d*s)/(d*c+eye*s)];
  const bounds=[[4.05,5.7,.31],[5.7,11.5,.45],[11.5,19,1.0],[19,37,1.8]];
  const rows=[];
  for(const [first,last,step] of bounds) for(let d=first;d<last;d+=step){
    const y=Math.round(uv(0,d)[1]);
    if(rows.at(-1)?.y!==y)rows.push({y,d:dOf(y)});
  }
  const levels=new Float32Array(91),prefix=new Float32Array(92);
  function pathAt(path,d){
    if(!path?.length)return 0;
    for(let i=1;i<path.length;i++)if(d<=path[i].d){
      const a=path[i-1],b=path[i],t=Math.max(0,Math.min(1,(d-a.d)/Math.max(.02,b.d-a.d)));
      return a.x+t*(b.x-a.x);
    }
    return path.at(-1).x;
  }
  const scan=(rgba,path)=>{
    const lum=(x,y)=>{
      const i=4*(y*width+x);
      return (rgba[i]*.30+rgba[i+1]*.585+rgba[i+2]*.115);
    };
    const read=(x,y)=>{
      const k=Math.max(1,Math.min(width-3,Math.floor(x))),r=x-k;
      return lum(k,y)*(1-r)+lum(k+1,y)*r;
    };
    let section=null,best=null;
    for(const {y,d} of rows) {
      const mid=uv(pathAt(path,d),d)[0],scale=fx/(d*c+eye*s),unit=.09;
      prefix[0]=0;
      for(let k=0;k<levels.length;k++){
        const x=mid+(k-45)*unit*scale;
        levels[k]=read(Math.max(0,Math.min(width-2,x)),y);prefix[k+1]=prefix[k]+levels[k];
      }
      const peaks=[];let start=-1,high=0;
      for(let k=3;k<levels.length-3;k++){
        const lo=Math.max(0,k-7),hi=Math.min(levels.length,k+8);
        const background=(prefix[hi]-prefix[lo])/(hi-lo);
        const lifted=levels[k]-background;
        if(lifted>Math.max(4,.050*background)){
          if(start<0){start=k;high=0;}
          high=Math.max(high,lifted);
        }else if(start>=0){
          if(k-start>=2 && k-start<=10 && high>Math.max(7,.08*background))
            peaks.push({u:(start+k-1)*.5*unit,x:mid+((start+k-1)*.5-45)*unit*scale,high});
          start=-1;
        }
      }
      let count=0,pitch=0,bestCount=0,contrast=0,bestContrast=0;
      for(let k=1;k<peaks.length;k++){
        const gap=peaks[k].u-peaks[k-1].u;
        if(gap>=.49 && gap<=1.56 && (count<2 || Math.abs(pitch-gap)<.33)){
          if(count<2){count=2;pitch=gap;contrast=peaks[k-1].high+peaks[k].high;}
          else {count++;pitch+=.25*(gap-pitch);contrast+=peaks[k].high;}
        }else {count=0;pitch=0;contrast=0;}
        if(count>bestCount){bestCount=count;bestContrast=contrast/count;}
      }
      const score=bestCount>=4?Math.min(1,.39+.075*(bestCount-3)+.011*Math.min(18,bestContrast)):0;
      if(score>.55) {
        if(!section || d-section.far>Math.max(1.4,d*.13))section={near:d,far:d,count:0,score:0,x:mid,y};
        section.far=d;section.count++;section.score+=score;
        if(section.count>=2 && section.far-section.near>Math.max(.55,section.near*.065)){
          const confidence=Math.min(.99,section.score/section.count+Math.min(.12,(section.count-2)*.04));
          if(!best || confidence>best.confidence-.07 && section.near===best.distance || section.near<best.distance)
            best={distance:section.near,farDistance:section.far,x:Math.round(section.x),y:section.y,confidence};
        }
      } else if(section && d-section.far>Math.max(1.45,d*.12))section=null;
    }
    // Compare a lane-wide bar with pavement both before and after it. Test
    // a few slopes to include oblique approach and a skewed junction.
    let line=null;
    const nearestY=Math.min(height-2,Math.round(uv(0,3.94)[1]));
    const farY=Math.ceil(uv(0,44)[1]);
    for(let y=nearestY;y>=farY;y--){
      const d=dOf(y),mid=uv(pathAt(path,d),d)[0],scale=fx/(d*c+eye*s);
      const flank=Math.max(1,Math.min(11,Math.round(uv(0,d-.53)[1]-y)));
      if (best && d>best.distance-.5)continue;
      for(const slope of [0,-.065,.065,-.16,.16]){
        let good=0,dark=0,lift=0,span=0,minX=Infinity,maxX=-Infinity;
        for(let n=-8;n<=8;n++){
          const x=Math.round(mid+n*.19*scale),yy=Math.round(y+slope*(x-mid));
          if(x<2 || x>=width-2 || yy-flank<1 || yy+flank>=height-1)continue;
          const i=4*(yy*width+x),neutral=Math.max(rgba[i],rgba[i+1],rgba[i+2])-Math.min(rgba[i],rgba[i+1],rgba[i+2]);
          const light=lum(x,yy), pavement=Math.max(lum(x,yy-flank),lum(x,yy+flank));
          const contrast=light-pavement;span++;
          // Glowing coloured tail lamps are not road paint.
          if(contrast>Math.max(8,pavement*.09) && neutral<Math.max(32,light*.32)){
            good++;lift+=Math.min(1,contrast/Math.max(15,pavement*.24));minX=Math.min(minX,n);maxX=Math.max(maxX,n);
          }else if(contrast<0)dark++;
        }
        const paired=best && best.distance-d<13;
        if(span<15 || good<Math.max(11,span*(paired ? .69 : .80)) || maxX-minX<(paired?11:14) || dark>(paired?4:2))continue;
        const confidence=.42*good/span+.43*lift/span+(best && best.distance-d<12?.14:0);
        if(confidence>.59 && (!line || confidence>line.confidence+.045))
          line={distance:d,x:Math.round(mid),y,confidence};
      }
    }
    return {crosswalk:best,stopLine:line};
  };
  return {scan,dOf,uv,horizon,focal:f,fx};
}
// A lit lens must sit in a vertical housing with the two unlit apertures.
// A road-side or advertising light by itself is not evidence of a signal.
function scanSignalHead(rgba,width,height,ground,path,last) {
  const cls=i=>{
    const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
    if(r>117 && r>g*1.59 && r>b*1.54 && r-g>48 && g-b<Math.max(15,r*.115))return 0;
    if(r>120 && g>87 && g>b*1.65 && r>=g*.94 && r<g*1.285 && Math.min(r,g)-b>44)return 1;
    if(g>116 && g>r*1.48 && b>g*.40 && b<g*1.18 && g-r>42)return 2;
    return -1;
  };
  const darkness=i=>{
    const hi=Math.max(rgba[i],rgba[i+1],rgba[i+2]),lo=Math.min(rgba[i],rgba[i+1],rgba[i+2]);
    return hi<99 && hi-lo<32;
  };
  // Bound the contiguous coloured lens in screen space. A painted bridge
  // beam or facade has connected pigment extending well beyond a lamp hood.
  const extentCache=[new Map(),new Map(),new Map()];
  function lensExtent(pixel,aspect){
    const cache=extentCache[aspect],previous=cache.get(pixel);
    if(previous!==undefined)return previous;
    const todo=[pixel],visited=new Set(todo);let loX=pixel%width,hiX=loX,loY=Math.floor(pixel/width),hiY=loY;
    for(let k=0;k<todo.length;k++){
      const at=todo[k],x=at%width,y=Math.floor(at/width);
      if(x<loX)loX=x;if(x>hiX)hiX=x;if(y<loY)loY=y;if(y>hiY)hiY=y;
      if(hiX-loX>18 || hiY-loY>18)break;
      for(const next of [at-1,at+1,at-width,at+width]){
        if(next<0 || next>=width*height || Math.abs(next%width-x)>1 || visited.has(next))continue;
        visited.add(next);
        const i=next*4,r=rgba[i],g=rgba[i+1],b=rgba[i+2];
        const colored=aspect===0 ? r>82 && r>g*1.35 && r>b*1.35 && r-Math.max(g,b)>24 :
          aspect===1 ? r>88 && g>78 && Math.min(r,g)>b*1.45 && Math.abs(r-g)<r*.36 :
          g>84 && g>r*1.36 && b>.34*g && b<g*1.3 && g-r>25;
        if(colored)todo.push(next);
      }
    }
    const extent=Math.max(hiX-loX+1,hiY-loY+1);
    for(const item of todo)cache.set(item,extent);
    return extent;
  }
  const horizon=ground.horizon,cx=(width-1)/2,f=ground.focal;
  let best=null,forwardHead=null;
  for(let y=2;y<horizon-5;y++){
    const nominal=(horizon-y)*.082;
    for(let x=Math.max(3,Math.floor(cx-(horizon-y)*1.9-1));x<Math.min(width-3,cx+(horizon-y)*2.0+2);x++) {
      const i=4*(y*width+x),lit=cls(i);if(lit<0)continue;
      for(let pitch=Math.max(1,nominal*.59);pitch<=Math.min(16,nominal*1.68+.58);pitch+=.5){
        const centreY=y+(1-lit)*pitch,top=y-lit*pitch,lastY=top+2*pitch;
        if(top<.5 || lastY>=horizon-2)continue;
        const distance=f*3.9/(horizon-centreY);
        const sample=path?.find(p=>p.d>=Math.min(24,distance))??path?.at(-1);
        const focus=cx+(sample?.x??0)*ground.fx/Math.max(6,distance);
        const direct=Math.abs(cx-x),tracked=last && Math.abs(x-last.x)<10 && Math.abs(centreY-last.y)<9;
        const bearing=(tracked ? Math.min(direct,Math.abs(focus-x)) : Math.min(direct+2,Math.abs(focus-x)))/Math.max(3,horizon-centreY);
        if(bearing>1.84)continue;
        let dark=0,unlit=0;
        for(let k=0;k<3;k++)if(k!==lit){
          const j=4*(Math.round(top+k*pitch)*width+x);
          if(darkness(j)){dark++;unlit+=Math.max(rgba[j],rgba[j+1],rgba[j+2]);}
        }
        if(dark!==2)continue;
        const wing=Math.ceil(pitch*1.22),absent=cls(i-wing*4)!==lit && cls(i+wing*4)!==lit;
        if(!absent || lensExtent(y*width+x,lit)>Math.max(3,2.3*pitch+1))continue;
        // Visible housings have a rim around the lit lens. A running strip,
        // marker on a roofline or distant cluster of tail lamps does not.
        const radius=Math.round(Math.max(8,Math.min(26,4*pitch+3)));
        let spill=0,checks=0;
        for(let vy=-1;vy<=1.01;vy+=.20)for(let vx=-1;vx<=1.01;vx+=.20){
          if(Math.abs(vx)<.31 && Math.abs(vy)<.31)continue;
          const xx=x+Math.round(vx*radius),yy=y+Math.round(vy*radius);
          if(xx<0 || xx>=width || yy<0 || yy>=height)continue;
          const k=(yy*width+xx)*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2];
          checks++;
          if(lit===0 ? r>90&&r>g*1.34&&r>b*1.28&&r-g>29 : cls(k)===lit)spill++;
        }
        if(checks>35 && spill/checks>.16)continue;
        const rim=Math.max(1,Math.round(pitch*.62));
        let shell=0;
        for(const [dx,dy] of [[rim,0],[-rim,0],[0,-rim],[0,rim],[-rim,Math.round(centreY-y)],[rim,Math.round(centreY-y)]]){
          if(y+dy>=0 && x+dx>=0 && x+dx<width && darkness(i+4*(dy*width+dx)))shell++;
        }
        if(shell<2)continue;
        // A freestanding head has two vertical edges. Coloured trim on the
        // underside of a bridge can have a dark rim, but extends horizontally.
        const rimProbe=Math.max(4,Math.round(pitch*2.35));
        let outside=0,wings=0;
        for(const yy of [top,centreY,lastY])for(const xx of [x-rimProbe,x+rimProbe]){
          if(xx<0||xx>=width)continue;
          const k=4*(Math.round(yy)*width+xx);
          const lum=.30*rgba[k]+.59*rgba[k+1]+.11*rgba[k+2];
          const hi=Math.max(rgba[k],rgba[k+1],rgba[k+2]),lo=Math.min(rgba[k],rgba[k+1],rgba[k+2]);
          wings++;if(lum>104 || (lum>49 && hi-lo>15 && !(rgba[k]>rgba[k+1]*1.45)))outside++;
        }
        const isolated=wings>=4 && outside/wings>=.66;
        const bright=Math.max(rgba[i],rgba[i+1],rgba[i+2]);
        const aligned=Math.max(0,1-bearing*.66);
        const consistency=Math.min(1,Math.abs(Math.log(pitch/Math.max(1,nominal))));
        const tracking=last && Math.abs(x-last.x)<6 && Math.abs(centreY-last.y)<7;
        const lensContrast=.11*clamp((1-unlit/(2*bright)-.55)/.26,0,1);
        const score=.29+lensContrast+.18*aligned+.013*Math.min(5,shell)+.0022*Math.min(125,bright-95)+
          .12*Math.min(1,(horizon-centreY)/23)-.082*consistency+(tracking ? .052 : 0);
        const head={aspect:['red','amber','green'][lit],x,y:centreY,litX:x,litY:y,confidence:score,range:distance,isolated};
        if(!best || score>best.confidence)best=head;
        // In a junction the very near pedestrian repeater can show the
        // opposite aspect to the signal mounted above our destination lane.
        // Keep both candidates so that a bright kerb-side lens cannot win
        // every other sample against a continuously visible forward housing.
        if(Math.abs(x-cx)<width*.165 && Math.abs(x-focus)<width*.19 &&
           (!forwardHead||score>forwardHead.confidence))forwardHead=head;
      }
    }
  }
  return forwardHead?.confidence>=.68?forwardHead:best?.confidence>=.59?best:null;
}

// Timestamp is monotonically increasing seconds, speed is metres/second.
// The optional path consists solely of positions estimated from this video
// in camera-relative metres. All reported mark distances start at the lens.
export function createRoadRuleVision(optics={width:384,height:216,fov:55,pitch:6,heightMetres:1.47}) {
  const {width,height}=optics,ground=createCrossingScanner(width,height,optics);
  let seen,redGap,holding,lastTime,lastRed,greenCount,greenTime,greenHead,redCount,redTime,redHead;
  let crossPrediction,barPrediction,crossLast,barLast,commit,overshoot,markOnHold,entryLine;
  function reset(){
    seen=greenHead=redHead=null;redGap=Infinity;holding=null;lastTime=null;lastRed=-Infinity;
    greenCount=redCount=0;greenTime=redTime=-Infinity;crossPrediction=barPrediction=Infinity;
    crossLast=barLast=-Infinity;commit=overshoot=0;markOnHold=false;entryLine=null;
  }
  reset();
  function update(rgba,{path=[],speed=0,timestamp=0,continuousRoad=false,markings}={}){
    if(lastTime!==null && (timestamp<lastTime || timestamp-lastTime>5))reset();
    const elapsed=lastTime===null?0:timestamp-lastTime,fresh=lastTime===null || elapsed>1e-5;
    const dt=Math.max(0,Math.min(1.5,elapsed));lastTime=timestamp;
    const traveled=Math.max(0,speed)*dt;commit=Math.max(0,commit-traveled);
    if(entryLine){
      entryLine.distance-=traveled;
      if(entryLine.distance<=2.8 && entryLine.distance>-4 && !holding && entryLine.go && speed>.5){
        commit=Math.max(commit,55);entryLine=null;
      }else if(entryLine.distance< -4)entryLine=null;
    }
    const {crosswalk,stopLine}=markings??ground.scan(rgba,path),signal=scanSignalHead(rgba,width,height,ground,path,seen);
    const now=timestamp;
    if(crosswalk){crossLast=now;crossPrediction=crosswalk.distance;}
    else{crossPrediction-=traveled;if(crossPrediction< -3||now-crossLast>1.15 && crossPrediction>3.5)crossPrediction=Infinity;}
    if(stopLine){barLast=now;barPrediction=stopLine.distance;}
    else{barPrediction-=traveled;if(barPrediction< -1||now-barLast>1.05 && barPrediction>4.6)barPrediction=Infinity;}
    const sameHead=(candidate,previous)=>!!previous && !!candidate &&
      Math.abs(candidate.x-previous.x)<Math.max(11,.36*(ground.horizon-previous.y))+Math.min(11,traveled*.78) &&
      Math.abs(candidate.y-previous.y)<12+Math.min(12,traveled*.8);
    const line=Number.isFinite(barPrediction)?barPrediction:crossPrediction;
    const interval=Math.max(.60,Math.min(3.5,elapsed*1.85+.12));
    const same=!seen || sameHead(signal,seen);
    if(signal?.aspect==='green' && line<37 && line>0 && !holding && !commit){
      if(!entryLine || line<entryLine.distance+4)entryLine={distance:line,go:true};
    }
    if(commit && redCount>=2 && signal && !sameHead(signal,greenHead) && stopLine?.distance>7 &&
       signal.range>stopLine.distance+12 && continuousRoad)commit=0;
    if(signal?.aspect==='green' && fresh){
      greenCount=sameHead(signal,greenHead) && now-greenTime<=interval ? greenCount+1 : 1;
      greenHead=signal;greenTime=now;redCount=0;
      // A lower render rate increases time between independent observations.
      // A stationary car may reacquire a stable second housing at the same
      // painted intersection when its original head moved behind the A-pillar.
      const reacquired=holding && speed<.65 && line<15 && now-lastRed>2 && greenCount>=4;
      if((same || reacquired) && greenCount>=2){holding=null;markOnHold=false;redGap=Infinity;overshoot=0;seen=signal;}
      if(!holding){seen=signal;if(barPrediction<3.3 && speed>.7)commit=55;}
    }else if(signal && signal.aspect!=='green' && fresh){
      redCount=sameHead(signal,redHead) && redHead.aspect===signal.aspect && now-redTime<=interval ? redCount+1 : 1;
      redHead=signal;redTime=now;greenCount=0;
      const plausible=same || (!holding && (now-lastRed>1.1 || line<32));
      const surfaceMark=Number.isFinite(line) && line<48;
      const approaching=signal.range>15 || Number.isFinite(line) && signal.range>=line+5 && line<11;
      const confirmed=holding || (approaching && surfaceMark && (redCount>=2 || signal.confidence>=.78)) ||
        (!continuousRoad && signal.isolated && redCount>=3 && signal.confidence>.75);
      if(!commit && plausible && confirmed){
        const canStop=Number.isFinite(line)?line-2.8:speed*speed/(2*4.6)+5;
        if(signal.aspect==='red' || holding || canStop>=speed*.30+speed*speed/(2*5.3)){
          holding=signal.aspect;lastRed=now;seen=signal;markOnHold=markOnHold||surfaceMark;entryLine=null;
          if(!Number.isFinite(redGap))redGap=Math.max(0,signal.range-16);
        }else commit=14;
      }
    }else if(now-greenTime>interval){greenCount=0;}
    let stopDistance=Infinity;
    if(holding){
      if(redGap<.4 && speed>2.4 && !Number.isFinite(line))overshoot+=traveled;
      redGap=Math.max(0,redGap-traveled);
      if(Number.isFinite(barPrediction))redGap=Math.max(0,barPrediction-2.8);
      else if(Number.isFinite(crossPrediction))redGap=Math.max(0,crossPrediction-4.0);
      else if(signal && same && signal.aspect!=='green')redGap=Math.min(redGap,Math.max(0,signal.range-13));
      if(!signal && (overshoot>8 || !markOnHold && continuousRoad && now-lastRed>1.0)){
        holding=null;seen=null;markOnHold=false;redGap=Infinity;commit=overshoot>8?14:0;overshoot=0;
      }
      stopDistance=redGap;
    }else if(now-lastRed>1.2 && !signal)seen=null;
    return {signal,stopLine,crosswalk,signalHold:holding,stopDistance,crosswalkDistance:crossPrediction};
  }
  return {reset,update,markings:ground.scan};
}

// Track distant static texture above the road to measure camera rotation.
// The intercept of horizontal flow at the optical centre suppresses the
// radial expansion caused by forward travel. Pixel shifts alone are used.
function createVisualOdometry(){
  const last=new Uint8Array(w*h);
  const offsets=[-2*w-2,-2*w,-2*w+2,-w+1,-2,0,2,w-1,2*w-2,2*w,2*w+2];
  let ready=false;
  return {reset(){ready=false;},update(gray,fx){
    let yaw=0;const left=[],right=[];
    if(ready){
      for(let y=28;y<=75;y+=14)for(let x=42;x<w-36;x+=20){
        const at=y*w+x;
        let min=255,max=0;
        for(const k of offsets){min=Math.min(min,last[at+k]);max=Math.max(max,last[at+k]);}
        if(max-min<22)continue;
        let best=Infinity,second=Infinity,shift=0;
        for(const dy of [-4,-2,0,2,4])for(let dx=-28;dx<=28;dx+=2){
          const score=stereoCost(last,gray,at,at+dy*w+dx,offsets);
          if(score<best){if(Math.abs(dx-shift)>3)second=best;best=score;shift=dx;}
          else if(Math.abs(dx-shift)>3)second=Math.min(second,score);
        }
        if(best<offsets.length*14 && second>best*1.17+10)(x<cx?left:right).push(shift);
      }
      if(left.length+right.length>=6){
        const shift=left.length>=2 && right.length>=2?(median(left)+median(right))/2:median(left.concat(right));
        yaw=-Math.atan(shift/fx);
      }
    }
    last.set(gray);ready=true;return yaw;
  }};
}

// A roadside post can be real and still leave sufficient room within the
// current lane. Test a small offset using the swept front bumper and all
// observed objects. Never try this around a person or a centre-blocking lead.
function clearRoadside(path,objects,free,divider,markings,speed){
  if(!free || speed>8.5)return null;
  let nearest=null;
  for(const o of objects){
    if(o.kind==='pedestrian'||o.d<2.65||o.d>13||o.width>2.8)continue;
    const inner=Math.abs(o.x)-o.width/2;
    if(inner<.94 || inner>1.83)continue;
    const side=Math.sign(o.x);
    const current=pathX(path,o.d)*clamp((o.d-2)/5,0,1);
    if(side*(o.x-current)-o.width/2>1.48)continue;
    if(!nearest||o.d<nearest.d)nearest=o;
  }
  if(!nearest)return null;
  const side=Math.sign(nearest.x),near=nearest.d;
  const shifted=constrainToRoad(path.map(q=>{
    const fade=clamp(1-(q.d-near-3)/13,0,1);
    // Do not keep pointing towards the object just because the previous
    // visual lane line or a junction hold favoured that side of the lane.
    const shift=-side*clamp(.70+(.35+1.1+nearest.width*.5-Math.abs(nearest.x)),.60,1.28);
    const x=side>0?Math.min(q.x,shift):Math.max(q.x,shift);
    return {d:q.d,x:q.x+(x-q.x)*fade};
  }),free);
  for(const q of shifted.filter(q=>q.d<=Math.max(9,near+3))){
    const s=free.sections.find(s=>s.d>=q.d-.65);
    if(!s||q.x<s.lo+1.05 || q.x>s.hi-1.05)return null;
    if(divider && q.x<divider.offset+divider.slope*q.d+1.05)return null;
    for(const edge of markings?.borders??[]){
      if(!edge.solid && !edge.yellow)continue;
      if(Math.sign(edge.offset)*(edge.offset+edge.slope*q.d-q.x)<.99)return null;
    }
  }
  for(const o of objects){
    if(o.d<2.60 || o.d>Math.max(11,near+4))continue;
    const center=pathX(shifted,o.d)*clamp((o.d-2)/5,0,1);
    const gap=Math.abs(o.x-center)-o.width/2;
    if(gap<(o.kind==='pedestrian'?1.70:1.07))return null;
  }
  return {path:shifted,pace:near<6?1.8:3.5,side};
}

function steeringFor(path,speed,turning){
  const ahead=clamp(4.7+.38*speed,5.1,15.5);
  const x=pathX(path,ahead),near=pathX(path,4.5),far=pathX(path,ahead+5);
  const slope=clamp((far-near)/(ahead+.5),-.85,.85);
  // Pure pursuit with downstream heading damping, expressed at the rear axle.
  const z=ahead+1.82,curvature=2*x/(z*z+x*x);
  const speedSlip=Math.max(0,speed*speed-9)/40;
  const rack=Math.atan2(3.02*curvature,Math.max(.30,1-speedSlip*Math.abs(curvature)))/.66;
  return clamp(rack+slope*(turning ? .48 : .43),-1,1);
}
function stoppingSpeed(distance,deceleration=5.4){
  const latency=.30;
  return Math.sqrt((latency*deceleration)**2+2*deceleration*Math.max(0,distance))-latency*deceleration;
}
function emptyScene(){
  return {path:[],curbs:[],objects:[],pedestrians:[],signal:null,stopLine:null,crosswalk:null,
    confidence:0,paint:0,sight:0,obstacle:Infinity};
}
function outputPedals(decision,speed){
  const {targetSpeedMps:pace,steering}=decision;
  if(pace<.08)return {steering,throttle:0,brake:1};
  const difference=pace-speed,room=decision.stopRoom;
  // The game service brake supplies 31 m/s² at full application. Use the
  // remaining bumper travel directly, including camera-to-actuator latency.
  if(Number.isFinite(room) && speed>.35 && room<speed*speed/(2*3.8)+speed*.42+1.1){
    const decel=speed*speed/(2*Math.max(.15,room-speed*.35));
    return {steering,throttle:0,brake:clamp(Math.max(decel*1.16/31,-difference*.13),.06,1)};
  }
  if(difference<-.32)return {steering,throttle:0,brake:clamp((-difference)*.10,.09,1)};
  if(difference>1.15)return {steering,throttle:1,brake:0};
  // Feed forward coasting drag near the set point; full pedal is available
  // whenever the image leaves sufficient acceleration and braking room.
  return {steering,throttle:clamp(.30+.59*difference,0,1),brake:0};
}

function branchPath(lane,rgb,gray,optics,turn){
  if(turn!=='left' && turn!=='right')return null;
  const sign=turn==='right'?1:-1;
  if(lane.borders.some(b=>b.offset*sign>0 && (b.solid||b.yellow) && Math.abs(b.offset)<3.1 && b.end>=13))return null;
  // Verify an opening across several depths on the requested side. A wall,
  // raised kerb or a solid median here rejects the navigation instruction.
  const inside=lane.curbs.find(c=>c.side===turn && c.confidence>.25);
  const road=lane.road;
  const mix=[];
  for(const curvature of [.020,.035,.055,.08,.11,.14]){
    let good=0,total=0,maxD=0;
    const path=[];
    for(let s=2;s<=29;s+=1.4){
      const angle=s*curvature;
      if(angle>1.35)break;
      const x=sign*(1-Math.cos(angle))/curvature,d=Math.sin(angle)/curvature;
      if(d>3.5){
        if(inside && d>=inside.points[0].d && d<=inside.points.at(-1).d && sign*(boundaryX(inside,d)-x)<1.20){good=-100;break;}
        for(const side of [-1,0,1]){
          const p=optics.project(x+side*Math.cos(angle),d-side*sign*Math.sin(angle));
          if(p.x<4 || p.x>w-5 || p.y>162)continue;
          const i=Math.round(p.y)*w+Math.round(p.x);
          good+=clamp(1-colourDistance(rgb,i,road)/52,0,1);total++;
        }
      }
      path.push({x,d});maxD=d;
    }
    if(maxD>7 && total>=12)mix.push({path,score:good/total,curvature});
  }
  if(!mix.length)return null;
  const best=mix.sort((a,b)=>(b.score+.85*b.curvature)-(a.score+.85*a.curvature))[0];
  if(best.score<.60)return null;
  // Well defined paint that continues straight is followed up to the mouth.
  if(lane.paint>.50 && !inside && Math.abs(pathX(lane.path,12))<1.2 && best.score<.88)return null;
  return best;
}

export function createSu7VideoController(options={}){
  const settings={...roofOptics,...options.calibration,width:w,height:h};
  if(!(settings.fov>=25 && settings.fov<=115 && settings.pitch>=-15 && settings.pitch<=30 && settings.heightMetres>.35 &&
       settings.heightMetres<4 && settings.baseline>=0 && settings.baseline<2))throw RangeError('无效的车顶相机标定');
  const leftPixels=normalizeImage(),rightPixels=normalizeImage(),leftGray=new Uint8Array(w*h),rightGray=new Uint8Array(w*h);
  const actorDetector=createRgbActorDetector(),odometry=createVisualOdometry();
  let optics,estimateHeading,stereo,rules,lastAspect,detections,detectedAt,junction,previousCross,divider,followLane,seenFork;
  let lastTime,previous,tracked,observedTime,unseenDistance,steering,decision,leadMisses,obstacle,heldPedestrian;
  function reset(){
    lastTime=undefined;previous=null;tracked=[];detections=[];detectedAt=-Infinity;junction=null;divider=null;followLane=null;seenFork=null;previousCross=Infinity;observedTime=-Infinity;unseenDistance=0;steering=0;
    decision=null;leadMisses=0;obstacle=Infinity;heldPedestrian=-Infinity;rules?.reset();odometry.reset();
  }
  reset();
  function hold(reason,t){
    decision={steering:0,throttle:0,brake:1,targetSpeedMps:0,reason,timestamp:t,perception:emptyScene()};
    return decision;
  }
  function processFrame({image,rightImage,timestamp,speedMps,turn='follow'}={}){
    if(!Number.isFinite(timestamp)||!Number.isFinite(speedMps)||speedMps<-.1){reset();return hold('invalid-input',timestamp);}
    if(lastTime!==undefined && (timestamp<lastTime || timestamp-lastTime>2))reset();
    if(lastTime===timestamp && decision)return decision;
    const left=leftPixels(image);let right=rightImage==null?null:rightPixels(rightImage);
    if(!left || (rightImage!=null && (!right || settings.baseline===0 || Math.abs(left.aspect-right.aspect)>.01))){reset();return hold('camera',timestamp);}
    if(lastAspect!==left.aspect){
      optics=calibration(settings,left.aspect);estimateHeading=headingEstimator(optics.project);
      stereo=createStereoOccupancy(optics);rules=createRoadRuleVision(optics);lastAspect=left.aspect;reset();
    }
    const speed=Math.max(0,speedMps),dt=lastTime===undefined ? .08 : clamp(timestamp-lastTime,.001,.6);
    lastTime=timestamp;
    grayscale(left.pixels,leftGray);if(right)grayscale(right.pixels,rightGray);
    if(!exposure(leftGray)||(right&&!exposure(rightGray))){reset();return hold('camera',timestamp);}
    if(right){
      let changed=0;
      for(let y=54;y<158;y+=3)for(let x=14;x<w-15;x+=7){
        const k=y*w+x;if(Math.abs(leftGray[k]-rightGray[k])>=2)changed++;
      }
      if(changed<4)right=null;
    }
    const visualYaw=odometry.update(leftGray,optics.fx),travel=speed*dt;
    if(previous)previous=previous.map(q=>({d:q.d,x:pathX(previous,q.d+travel)-(q.d+travel*.5)*Math.tan(visualYaw)}));
    const vanishing=estimateHeading(leftGray);
    const marks=rules.markings(left.pixels,previous??[]);
    const yellow=yellowDivider(left.pixels,optics,marks);
    if(yellow && yellow.score>5.7 && (divider || yellow.offset<.35 || yellow.score>9))divider={...yellow,travel:0,seen:timestamp};
    else if(divider){
      divider.offset+=divider.slope*travel-.5*travel*Math.tan(visualYaw);
      divider.slope=clamp(Math.tan(Math.atan(divider.slope)-visualYaw),-.85,.85);
      divider.travel+=travel;
      if(divider.travel>(junction?36:15) || timestamp-divider.seen>(junction?4.2:1.65) || turn!=='follow')divider=null;
    }
    const paint=laneProfile(left.pixels,leftGray,previous,vanishing,optics,marks);
    const curbs=curbTraces(left.pixels,leftGray,optics,paint.road,marks);
    const newActorFrame=timestamp-detectedAt>=.22;
    if(newActorFrame){
      detections=actorDetector.detect(left.pixels,w,h,{horizon:optics.horizon,top:Math.max(0,optics.horizon-83),bottom:h*.80});
      detectedAt=timestamp;
    }
    const masks=detections.map(a=>({box:[a.x,a.y,a.x+a.width,a.y+a.height]}));
    const markings=findLaneBorders(left.pixels,leftGray,optics,masks,marks);
    const lane=roadPath(paint,curbs,previous,markings);
    // A long rail beside the car can project through the image centre on
    // a tightening bend. Resolve the near swept footprint before pursuit.
    let rail=null;
    for(const edge of curbs){
      const side=edge.side==='right'?1:-1,other=curbs.find(c=>c!==edge);
      if(edge.confidence<.34 || edge.points[0].d>6 || edge.points.at(-1).d<10 || !other ||
         Math.abs(edge.slope)>.42 || side*edge.offset>1.46 || side*edge.offset<-.75)continue;
      if([5,8,10].some(d=>side*(boundaryX(edge,d)-boundaryX(other,d))<3.7))continue;
      if(masks.some(({box})=>edge.points.slice(0,4).some(({x,d})=>{
        const p=optics.project(x,d);return p.x>box[0]-3 && p.x<box[2]+3 && p.y>box[1]-4 && p.y<box[3]+5;
      })))continue;
      rail={edge,side};break;
    }
    if(rail)for(const q of lane.path){
      if(q.d>15)break;
      const x=boundaryX(rail.edge,q.d)-rail.side*1.85;
      q.x=rail.side>0?Math.min(q.x,x):Math.max(q.x,x);
    }
    const free=visibleRoadSpace(left.pixels,optics,lane,marks,turn);
    let estimate=lane.path;
    if(previous && !free?.recovery){
      const oldWeight=markings?.confidence>.60?.19:lane.confidence>.35?.46:.72;
      estimate=estimate.map(q=>({d:q.d,x:q.x*(1-oldWeight)+pathX(previous,q.d)*oldWeight}));
    }
    let path=constrainToRoad(estimate,free);
    const cross=marks.crosswalk?.distance??Infinity;
    if((turn==='follow'||turn==='keep-left'||turn==='keep-right') && !junction && cross<21 && previousCross>cross-1.5){
      const incoming=previous?.length?(pathX(previous,13)-pathX(previous,5))/8:markings?.slope??0;
      junction={remaining:cross+10,heading:clamp(incoming,-.18,.18),offset:clamp(pathX(previous??path,5)-5*incoming,-.58,.58)};
    }
    previousCross=cross;
    if(junction){
      junction.remaining-=travel;
      junction.offset-=travel*Math.sin(-junction.heading+visualYaw*.5);
      junction.heading=clamp(junction.heading-visualYaw,-.48,.48);
      junction.offset=clamp(junction.offset,-1.6,1.6);
      if(junction.remaining<=0 || turn==='left' || turn==='right')junction=null;
      else path=path.map(q=>{
        const direction=junction.offset+q.d*Math.tan(junction.heading);
        // The exit may bend slightly; a zebra stripe cannot send the vehicle
        // across opposing traffic while it is inside the marked intersection.
        const correction=markings?.confidence>.6 ? clamp(q.x-direction,-.32,.32) : 0;
        return {d:q.d,x:direction+correction};
      });
    }
    if(turn==='follow' && free && (junction || lane.paint<.25) && free.sections.filter(s=>s.d>=21).length>=2){
      // Asphalt opens sideways into the intersection. The far exit remains
      // visible beyond it; look through the opening before the front tyres
      // have entered the intersecting road.
      const far=constrainToRoad(lane.path,free);
      const bearings=[23,28,34].map(d=>pathX(far,d)/d);
      const exit=median(bearings);
      const close=pathX(path,9)/9;
      if(Math.abs(close-exit)>.072 && Math.max(...bearings)-Math.min(...bearings)<.25){
        const towards=clamp(exit,-.49,.49);
        path=path.map(q=>({d:q.d,x: q.d<25 ? q.x*.20+(q.d*towards)*.80 : pathX(far,q.d)}));
      }
    }
    // When a lead vehicle hides the paint, continue its lane and regulate
    // following distance. Open pavement next to its body is not sufficient
    // evidence of a legal lane change.
    const ahead=previous && tracked.some(o=>o.d>2 && o.d<18 && o.kind!=='pedestrian' &&
      Math.abs(o.x-pathX(previous,o.d))<1.0+o.width*.48);
    if(ahead && turn==='follow' && !followLane)followLane={path:previous.map(q=>({...q})),last:timestamp,travel:0};
    else if(followLane){
      followLane.path=followLane.path.map(q=>({d:q.d,x:pathX(followLane.path,q.d+travel)-(q.d+travel*.5)*Math.tan(visualYaw)}));
      if(ahead)followLane.last=timestamp;
      followLane.travel+=travel;
    }
    if(followLane && (turn!=='follow' || timestamp-followLane.last>.68 || followLane.travel>17))followLane=null;
    if(followLane)path=path.map(q=>{
      const old=pathX(followLane.path,q.d),range=.22+.034*q.d;
      return {d:q.d,x:clamp(q.x,old-range,old+range)};
    });
    const branch=branchPath(lane,left.pixels,leftGray,optics,turn);
    if(branch)path=path.map(p=>({d:p.d,x:pathX(branch.path,p.d)}));
    // The physical footprint applies to the final command as well as to lane
    // fitting. A route instruction or a remembered junction cannot override
    // a presently visible kerb or take the car onto the sidewalk.
    if((junction || branch || followLane) && free)path=constrainToRoad(path,free);
    if(rail)for(const q of path){
      if(q.d>13)break;
      const x=boundaryX(rail.edge,q.d)-rail.side*1.65;
      q.x=rail.side>0?Math.min(q.x,x):Math.max(q.x,x);
    }
    let dividerRisk=0;
    if(divider && !branch){
      for(const q of path){
        if(q.d>20)break;
        const bound=divider.offset+q.d*divider.slope+1.66;
        if(q.d<=8)dividerRisk=Math.max(dividerRisk,bound);
        // Never select a longitudinal line belonging to the oncoming side.
        q.x=Math.max(q.x,Math.min(4.5,bound));
      }
    }
    if(turn==='keep-right'||turn==='keep-left'){
      if(free?.forkTarget)seenFork={...free.forkTarget,time:timestamp,side:turn};
      else if(seenFork){
        seenFork.d-=travel;seenFork.x-=seenFork.d*Math.tan(visualYaw);
        if(seenFork.d<5 || timestamp-seenFork.time>1.5 || seenFork.side!==turn)seenFork=null;
      }
      if(seenFork && free){
        const bearing=clamp(seenFork.x/seenFork.d,-.47,.47);
        path=path.map(q=>{
          const weight=clamp(q.d/12,.40,.9);
          return {d:q.d,x:q.x*(1-weight)+weight*bearing*Math.min(q.d,seenFork.d)};
        });
      }
    }else seenFork=null;
    if(free)path=constrainToRoad(path,free);
    if(lane.confidence>.15 || free?.confidence>.73 || branch){observedTime=timestamp;unseenDistance=0;}else unseenDistance+=speed*dt;
    const continuousRoad=!!free && free.sections.at(-1)?.d>=21 && (markings?.confidence>.52 || curbs.filter(c=>c.confidence>.28).length===2);
    const signal=rules.update(left.pixels,{path,speed,timestamp,continuousRoad,markings:marks});
    const stereoView=right?stereo(leftGray,rightGray,path):null;
    const physical=stereoView?stereoObjects(stereoView.cells,optics):[];
    const actors=newActorFrame?actorObservations(detections,optics,physical,timestamp,0,leftGray,right?rightGray:null):[];
    let observations=physical.concat(actors);
    if(!stereoView){
      const silhouettes=monocularObjects(left.pixels,leftGray,optics,paint.road);
      const edges=[...curbs.map(c=>c.points),...(markings?.borders??[]).map(b=>b.points)];
      for(const shape of silhouettes){
        const stripe=edges.some(line=>line.length>2 && Math.abs(pathX(line,shape.d)-shape.x)<.5+shape.width*.55);
        if(!stripe)observations.push(shape);
      }
    }
    tracked=trackObjects(observations,tracked,timestamp,dt,speed);
    const bypass=!signal.signalHold && !branch?clearRoadside(path,tracked,free,divider,markings,speed):null;
    if(bypass)path=bypass.path;
    let gap=Infinity,leadSpeed=0,pedestrianGap=Infinity;
    for(const o of tracked){
      if(o.d<1 || o.d>65 || (o.confidence<.63 && o.count<2))continue;
      if(o.kind!=='obstacle' && !o.corroborated && (o.classFrames??0)<2 && o.d>5.2)continue;
      const look=clamp(o.d/Math.max(3,speed),0,2);
      const center=pathX(path,o.d)*clamp((o.d-2)/5,0,1);
      const side=Math.abs(o.x-center),future=Math.abs(o.x+o.vx*look-center);
      const local=free?.sections.find(s=>s.d>=o.d-1);
      const walkingAcross=local && Math.abs(o.vx)>.48 && o.classFrames>=2 && o.x+o.vx*look>local.lo-.3 && o.x+o.vx*look<local.hi+.3;
      const footMargin=o.kind==='pedestrian' ? .18 : -.24;
      const onPavement=!local || o.x>=local.lo+footMargin && o.x<=local.hi-footMargin;
      if(o.kind==='pedestrian' && (onPavement||walkingAcross) && (o.corroborated||o.classFrames>=2||o.d<4.1) &&
         Math.min(side,future)<1.55+o.width/2){
        pedestrianGap=Math.min(pedestrianGap,o.d);heldPedestrian=timestamp;
      }
      if(o.kind==='pedestrian' && !onPavement && !walkingAcross)continue;
      const half=bypass && o.kind!=='pedestrian'?1.07:1.18;
      if(side>=half+o.width/2 && (o.count<3||future>=half+.01+o.width/2))continue;
      if(o.d<gap){gap=o.d;leadSpeed=o.count>=3?clamp(o.vd+speed,0,speed):0;}
    }
    if(gap<Infinity){obstacle=gap;leadMisses=0;}else if(++leadMisses>2)obstacle=Infinity;
    const near=pathX(path,6),mid=pathX(path,13),far=pathX(path,24);
    const curvature=Math.max(Math.abs(((far-mid)/11-(mid-near)/7)/9),Math.abs(2*mid/169)*.42);
    // Only an optically well-defined long corridor earns the higher pace.
    // Signal approaches, traffic and restricted sight subsequently cap it.
    const horizonSight=Math.max(lane.sight,markings?.sight??0);
    const clear=markings?.confidence>.58 && horizonSight>=35 && lane.confidence>.62 && !branch;
    let pace=Math.min((clear?68:50)/3.6,Math.sqrt(3.8/Math.max(.004,curvature)));
    let reason=lane.paint>.22?'lane':'curb';
    if(branch){pace=Math.min(pace,Math.sqrt(3.5/branch.curvature));reason='turn';}
    if(rail || free?.recovery){pace=Math.min(pace,7.7);reason='curb';}
    const lateralRisk=dividerRisk>.55?Math.max(dividerRisk,free?.nearCorrection??0):free?.nearCorrection??0;
    if(Math.abs(lateralRisk)>.45){pace=Math.min(pace,Math.max(3.2,6.4-Math.abs(lateralRisk)));reason='curb';}
    if(lane.confidence<.21 && !branch){pace=Math.min(pace,8.2);reason='junction';}
    if((timestamp-observedTime>1.7 && lane.confidence<.06 && !branch) || unseenDistance>13 || (observedTime===-Infinity&&!branch)){pace=0;reason='visibility';}
    if(signal.crosswalk || junction){pace=Math.min(pace,8.3);reason='crosswalk';}
    if(bypass){pace=Math.min(pace,bypass.pace);reason='clearance';}
    if(!branch && free?.recovery && Math.abs(pathX(path,7))>2.5){pace=Math.min(pace,4.8);reason='curb';}
    let stopRoom=Infinity;
    if(Number.isFinite(obstacle)){
      const room=Math.max(0,obstacle-4.05);
      const safe=Math.min(Math.hypot(leadSpeed,stoppingSpeed(room)),leadSpeed+room/1.10);
      if(leadSpeed<.8)stopRoom=Math.min(stopRoom,room);
      if(safe<pace){pace=safe;reason='obstacle';}
    }
    if(Number.isFinite(pedestrianGap) || timestamp-heldPedestrian<.55){
      const waiting=speed<1.7 && pedestrianGap<12 && (signal.crosswalk || junction || pedestrianGap<9);
      const allowed=waiting?0:Number.isFinite(pedestrianGap)?stoppingSpeed(pedestrianGap-4.3):0;
      stopRoom=Math.min(stopRoom,Number.isFinite(pedestrianGap)?Math.max(0,pedestrianGap-4.3):0);
      if(allowed<=pace+.12){pace=Math.min(allowed,pace);reason='pedestrian';}
    }
    if(signal.signalHold){
      stopRoom=Math.min(stopRoom,Math.max(0,signal.stopDistance-1.0));
      const safe=stoppingSpeed(stopRoom,4.2);
      if(safe<=pace+.1){pace=Math.min(safe,pace);reason=signal.signalHold;}
    }
    if(reason==='visibility')steering=0;
    else{
      const yawRate=clamp(visualYaw/Math.max(.06,dt),-1.25,1.25);
      let demand=clamp(steeringFor(path,speed,!!branch)-yawRate*(branch?.16:.29),-1,1);
      if(bypass){
        const sign=-bypass.side;if(sign*demand<.20)demand=sign*.20;
      }else if(Math.abs(lateralRisk)>.45){
        const sign=Math.sign(lateralRisk);
        const escape=Math.min(.82,.16+Math.abs(lateralRisk)*.24);
        if(sign*demand<escape)demand=sign*escape;
      }
      steering+=clamp((demand-steering)*(1-Math.exp(-dt*12)),-3.5*dt,3.5*dt);
    }
    previous=path;
    decision={timestamp,steering,targetSpeedMps:pace,stopRoom,reason,perception:{...lane,path,divider:divider?{offset:divider.offset,slope:divider.slope}:null,freeSpace:free?.sections??[],objects:tracked.map(o=>({...o})),
      pedestrians:tracked.filter(o=>o.kind==='pedestrian'),signal:signal.signal,stopLine:signal.stopLine,
      crosswalk:signal.crosswalk,obstacle,stereo:!!right}};
    Object.assign(decision,outputPedals(decision,speed));
    return decision;
  }
  return {processFrame,reset,project:(x,d,elevation=0)=>(optics??standard).project(x,d,elevation),
    controls({timestamp,speedMps}={}){
      if(!decision||!Number.isFinite(timestamp)||!Number.isFinite(speedMps)||timestamp<decision.timestamp||
         timestamp-decision.timestamp>.70)return {steering:0,throttle:0,brake:1,reason:'camera-stale'};
      return {...outputPedals(decision,speedMps),reason:decision.reason};
    }};
}

/**
 * Connect a playing HTMLVideoElement to one control sink. Supply speedMps
 * (a number or a function of media time). onControl receives a normalized
 * command for every presented video frame, and a brake command on seek,
 * pause, end, error or disconnect. No network or game object is involved.
 * The caller retains ownership of playback and the underlying media.
 */
export function driveFromVideo(video,{speedMps,onControl,turn='follow',calibration:camera}={}){
  if(!video || typeof video.addEventListener!=='function' || typeof onControl!=='function' ||
    !(typeof speedMps==='function'||Number.isFinite(speedMps)))throw TypeError('需要视频、车速和控制输出回调');
  const controller=createSu7VideoController({calibration:camera});
  const native=typeof video.requestVideoFrameCallback==='function';
  let handle=null,lastTime=-Infinity,closed=false;
  const sample=(v,t)=>typeof v==='function'?v(t):v;
  function cancel(){
    if(handle===null)return;
    if(native)video.cancelVideoFrameCallback(handle);else cancelAnimationFrame(handle);
    handle=null;
  }
  function stop(){
    cancel();lastTime=-Infinity;controller.reset();
    onControl({...controller.controls({}),targetSpeedMps:0,timestamp:video.currentTime,perception:emptyScene(),reason:'video-inactive'});
  }
  function schedule(){
    if(closed||video.paused||video.ended||handle!==null)return;
    handle=native?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
  }
  function tick(_,metadata){
    handle=null;if(closed||video.paused||video.ended)return;
    const t=metadata?.mediaTime??video.currentTime;
    if(t!==lastTime){
      if(t<lastTime)controller.reset();
      lastTime=t;
      onControl(controller.processFrame({image:video,timestamp:t,speedMps:sample(speedMps,t),turn:sample(turn,t)}));
    }
    schedule();
  }
  for(const event of ['pause','ended','emptied','error','seeking','waiting'])video.addEventListener(event,stop);
  for(const event of ['playing','loadeddata','seeked'])video.addEventListener(event,schedule);
  if(video.paused||video.ended)stop();else schedule();
  return function disconnect(){
    if(closed)return;
    closed=true;
    for(const event of ['pause','ended','emptied','error','seeking','waiting'])video.removeEventListener(event,stop);
    for(const event of ['playing','loadeddata','seeked'])video.removeEventListener(event,schedule);
    stop();
  };
}
