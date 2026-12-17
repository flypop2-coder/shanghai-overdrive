import {PerspectiveCamera,WebGLRenderTarget,SRGBColorSpace} from 'three';
import {createSu7VideoController,roofOptics} from './su7-video-controller.mjs';
const byId=id=>document.getElementById(id);
const {width,height,fov,pitch,baseline}=roofOptics;
let lastClip;
function clipLink(anchor){
  anchor.hidden=!lastClip;
  if(lastClip){anchor.href=lastClip.url;anchor.download=lastClip.name;}
  else anchor.removeAttribute('href');
}

function createRecorder(canvas,button,note){
  let current=null,closed=false;
  const supported=Boolean(canvas.captureStream && window.MediaRecorder);
  button.disabled=!supported;
  button.setAttribute('aria-pressed','false');
  button.textContent=supported?'开始录像':'此浏览器无法录像';
  function stop(){
    if(current && current.recorder.state!=='inactive')current.recorder.stop();
  }
  function toggle(){
    if(current){stop();return;}
    let stream;
    try{
      stream=canvas.captureStream(12);
      const mime=['video/webm;codecs=vp8','video/mp4','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
      const recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);
      const run={recorder,stream,chunks:[]};
      current=run;
      recorder.ondataavailable=e=>{if(e.data.size)run.chunks.push(e.data);};
      recorder.onstop=()=>{
        stream.getTracks().forEach(t=>t.stop());
        const blob=new Blob(run.chunks,{type:recorder.mimeType||mime||'video/webm'});
        if(blob.size){
          if(lastClip)URL.revokeObjectURL(lastClip.url);
          const date=new Date().toISOString().replace(/[:.]/g,'-');
          lastClip={url:URL.createObjectURL(blob),name:'SU7-'+date+(blob.type.includes('mp4')?'.mp4':'.webm')};
          clipLink(byId('su7-save'));clipLink(byId('su7-test-save'));
        }
        if(current===run)current=null;
        if(!closed){button.textContent='开始录像';button.setAttribute('aria-pressed','false');}
      };
      recorder.onerror=()=>{if(!closed)note.textContent='录像中断';stop();};
      recorder.start(1000);
      button.textContent='停止录像';button.setAttribute('aria-pressed','true');
    }catch{
      stream?.getTracks().forEach(t=>t.stop());current=null;note.textContent='当前浏览器无法启动录像';
    }
  }
  button.addEventListener('click',toggle);
  return {stop,pause(){if(current?.recorder.state==='recording')current.recorder.pause();},
    resume(){if(current?.recorder.state==='paused')current.recorder.resume();},
    dispose(){closed=true;stop();button.removeEventListener('click',toggle);}};
}

export function createSu7Camera(renderer,vehicle){
  const monitor=byId('su7-monitor'),canvas=byId('su7-video'),marks=byId('su7-marks');
  const expand=byId('su7-expand'),record=byId('su7-record'),status=byId('su7-vision-status');
  const ctx=canvas.getContext('2d',{alpha:false}),overlay=marks.getContext('2d');
  const image=ctx.createImageData(width,height);
  const primary=new PerspectiveCamera(fov,width/height,.09,2200),aux=primary.clone();
  primary.position.set(0,1.435,-.415);aux.position.copy(primary.position);aux.position.x+=baseline;
  primary.rotation.x=aux.rotation.x=-pitch*Math.PI/180;
  vehicle.add(primary,aux);
  const pilot=createSu7VideoController(), recorder=createRecorder(canvas,record,status);
  const bytes=width*height*4;
  const raw=new Uint8Array(bytes),rightRaw=new Uint8Array(bytes),right=new Uint8ClampedArray(bytes);
  let targets,active=false,closed=false,inFlight=false,epoch=0,next=0,decision=null;
  let missed=false,firstFrameTime,lastCapture=-Infinity;
  clipLink(byId('su7-save'));clipLink(byId('su7-test-save'));
  function enlarged(on){
    monitor.classList.toggle('su7-expanded',on);
    expand.setAttribute('aria-expanded',String(on));
    expand.setAttribute('aria-label',on?'缩小车顶画面':'放大车顶画面');
  }
  const changeSize=()=>enlarged(!monitor.classList.contains('su7-expanded'));
  const escape=e=>{if(e.code==='Escape'&&active&&monitor.classList.contains('su7-expanded')&&!document.querySelector('dialog[open]')){
    e.preventDefault();e.stopImmediatePropagation();enlarged(false);expand.focus();
  }};
  expand.addEventListener('click',changeSize);
  document.addEventListener('keydown',escape,true);
  function reset(){
    epoch++;decision=null;next=0;missed=false;firstFrameTime=undefined;lastCapture=-Infinity;pilot.reset();
    status.textContent='等待车顶画面';
  }
  function enable(on){
    if(active===on)return;
    active=on;reset();monitor.hidden=!on;
    if(!on){enlarged(false);recorder.stop();}
    else {ctx.clearRect(0,0,width,height);overlay.clearRect(0,0,width,height);}
  }
  function display(result){
    overlay.clearRect(0,0,width,height);
    const view=result.perception;
    function stroke(path,color,thickness){
      if(!path.length)return;
      overlay.strokeStyle=color;overlay.lineWidth=thickness;overlay.beginPath();
      path.forEach((q,i)=>{const p=pilot.project(q.x,q.d);if(!i)overlay.moveTo(p.x,p.y);else overlay.lineTo(p.x,p.y);});
      overlay.stroke();
    }
    for(const edge of view.curbs)stroke(edge.points,'#65cdda',1);
    if(result.reason!=='visibility')stroke(view.path,'#a2e65b',2);
    for(const o of view.objects){
      const [x,y,r,b]=o.box;
      overlay.strokeStyle=o.kind==='pedestrian'?'#f5ca59':'#f29a5e';overlay.lineWidth=1;
      overlay.strokeRect(x,y,r-x,b-y);
      if(o.kind!=='obstacle'){overlay.fillStyle=overlay.strokeStyle;overlay.fillText(o.kind==='pedestrian'?'行人':'车辆',x,Math.max(10,y-2));}
    }
    for(const [mark,color] of [[view.crosswalk,'#dfcb79'],[view.stopLine,'#ea9a72']]){
      if(!mark)continue;
      const span=Math.abs(pilot.project(1.55,mark.distance).x-pilot.project(0,mark.distance).x);
      overlay.strokeStyle=color;overlay.beginPath();overlay.moveTo(mark.x-span,mark.y);overlay.lineTo(mark.x+span,mark.y);overlay.stroke();
    }
    if(view.signal){const q=view.signal;overlay.strokeStyle=q.aspect==='green'?'#52df8a':'#ff965a';
      overlay.strokeRect(q.x-4,q.y-6,8,12);}
    const labels={lane:'标线循道',curb:'沿路缘行驶',junction:'路口观察',turn:'路口转向',crosswalk:'前方人行横道',
      pedestrian:'行人优先',clearance:'车道内低速避让',obstacle:'前方障碍',red:'红灯停车',amber:'黄灯停车',visibility:'道路边界不清 · 减速停车',camera:'画面不足 · 停车'};
    status.textContent=(labels[result.reason]??'车顶视觉')+' · '+Math.round(result.targetSpeedMps*3.6)+' km/h';
  }
  function flip(src,dst){
    const stride=width*4;
    for(let y=0;y<height;y++)dst.set(src.subarray((height-y-1)*stride,(height-y)*stride),y*stride);
  }
  function frame(scene,time,speed,turn,mediaClock){
    if(!active||closed||inFlight||time<next)return;
    next=time+1000/14;inFlight=true;
    const stamp=epoch;
    firstFrameTime??=mediaClock;
    const timestamp=mediaClock-firstFrameTime;
    const previousTarget=renderer.getRenderTarget(),shadows=renderer.shadowMap;
    const autoShadow=shadows.autoUpdate,pendingShadow=shadows.needsUpdate;
    const reads=[];
    try{
      targets??=[primary,aux].map(()=>new WebGLRenderTarget(width,height,{
        colorSpace:SRGBColorSpace,samples:Math.min(4,renderer.capabilities.maxSamples),
      }));
      vehicle.updateWorldMatrix(true,true);
      shadows.autoUpdate=false;shadows.needsUpdate=false;
      // Each eye needs its own multisample colour target. Reading rebinds the
      // resolved framebuffer; a second draw into the same target can otherwise
      // get overwritten by the first eye when Three resolves its samples.
      renderer.setRenderTarget(targets[0]);renderer.render(scene,primary);
      renderer.setRenderTarget(targets[1]);renderer.render(scene,aux);
      reads.push(renderer.readRenderTargetPixelsAsync(targets[0],0,0,width,height,raw));
      reads.push(renderer.readRenderTargetPixelsAsync(targets[1],0,0,width,height,rightRaw));
    }catch{missed=true;}
    finally{renderer.setRenderTarget(previousTarget);shadows.autoUpdate=autoShadow;shadows.needsUpdate=pendingShadow;}
    Promise.allSettled(reads).then(results=>{
      if(!active||closed||stamp!==epoch)return;
      if(reads.length!==2 || results.some(r=>r.status==='rejected') || renderer.getContext().isContextLost())throw Error('camera');
      flip(raw,image.data);flip(rightRaw,right);ctx.putImageData(image,0,0);
      decision=pilot.processFrame({image,rightImage:{width,height,data:right},timestamp,speedMps:speed,turn});lastCapture=time;missed=false;
      display(decision);
    }).catch(()=>{
      if(stamp===epoch && active){missed=true;decision=null;status.textContent='车顶画面中断 · 停车';}
    }).finally(()=>{inFlight=false;if(closed){targets?.forEach(target=>target.dispose());}});
  }
  return {enable,frame,reset,
    inputs(speed,time,mediaClock){
      const stale=time-lastCapture>700;
      const cmd=stale?{steering:0,throttle:0,brake:1,reason:'camera-stale'}:
        pilot.controls({timestamp:mediaClock-firstFrameTime,speedMps:speed});
      if(decision && cmd.reason==='camera-stale' && !missed){missed=true;status.textContent='车顶画面延迟 · 停车';}
      if(missed || !decision)return {serviceBrake:1,throttle:0,tilt:0};
      return {throttle:cmd.throttle,serviceBrake:cmd.brake,tilt:cmd.steering,gas:cmd.throttle>0};
    },
    pause(){recorder.pause();if(active)reset();},
    resume(){recorder.resume();},
    dispose(){
      enable(false);closed=true;recorder.dispose();
      expand.removeEventListener('click',changeSize);
      document.removeEventListener('keydown',escape,true);
      vehicle.remove(primary,aux);if(!inFlight){targets?.forEach(target=>target.dispose());}
    }};
}
