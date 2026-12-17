// Resource preparation must also finish when the browser stops issuing paint callbacks.
export function scheduleRaceWork(work) {
  let frame, timer;
  function ready() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    work();
  }
  if (!document.hidden) frame=requestAnimationFrame(ready);
  timer=setTimeout(ready,document.hidden ? 0 : 150);
}
export const nextRaceFrame=()=>new Promise(scheduleRaceWork);

// A single monotonic cursor owns elapsed time. Hidden timers may be coalesced
// into one wakeup, so replay the interval through ordinary simulation steps.
export function createRaceLoop(advance,host=window) {
  const doc=host.document, now=()=>host.performance.now();
  const channel=new host.MessageChannel();
  let running=false, frame=null, watchdog=null, queued=false;
  let cursor=0, target=0, lastPaint=0, hiddenThrough=0, returning=false;

  function stop() {
    running=false;
    host.cancelAnimationFrame(frame);
    host.clearInterval(watchdog);
    frame=watchdog=null;
    doc.removeEventListener('visibilitychange',visibility);
  }
  function step(end,render,latest,background) {
    const start=cursor;
    cursor=end;
    const controlsEnabled=!doc.hidden && start>=hiddenThrough;
    if(advance(start,end,{render,latest,background,controlsEnabled})===false)stop();
  }
  function drain(render=false) {
    const started=now();
    // Yield between batches so input, asset loads and camera readbacks can run.
    for(let i=0;running && cursor<target;i++){
      const end=Math.min(cursor+80,target),latest=end===target;
      // Show progress on the first repaint after a long browser suspension.
      const paintNow=render && (latest || i===0 && target-end>80);
      step(end,paintNow,latest,true);
      if(paintNow)render=false;
      if(cursor<target && (i>=15 || now()-started>=10)){
        if(!queued && running){queued=true;channel.port2.postMessage(0);}
        break;
      }
    }
  }
  channel.port1.onmessage=()=>{queued=false;if(running)drain();};
  function requestPaint(){
    if(running && !doc.hidden && frame===null)frame=host.requestAnimationFrame(paint);
  }
  function paint(){
    frame=null;
    if(!running || doc.hidden)return;
    lastPaint=now();
    if(returning || cursor<target){
      returning=false;target=lastPaint;drain(true);
    }else step(lastPaint,true,true,false);
    requestPaint();
  }
  function wake(){
    const time=now();
    if(!running || (!doc.hidden && time-lastPaint<250))return;
    returning=true;target=time;drain();
    requestPaint();
  }
  function visibility(){
    if(!running)return;
    returning=true;
    if(doc.hidden){
      host.cancelAnimationFrame(frame);frame=null;wake();
    }else{
      // Do not apply a newly pressed pedal retroactively to hidden time.
      hiddenThrough=now();
      requestPaint();
    }
  }
  return {
    start(){
      if(running)return;
      running=true;cursor=target=lastPaint=now();returning=doc.hidden;
      doc.addEventListener('visibilitychange',visibility);
      watchdog=host.setInterval(wake,200);
      requestPaint();
    },
    // Keep the original first-shot timing after a visible finish frame compiles.
    presentedFinish(){cursor=target=lastPaint=now();},
    stop,
    dispose(){
      stop();
      channel.port1.close();channel.port2.close();
    },
  };
}
