import {nextRaceFrame} from './race-loop.js';

// Road surfaces, scenery and street furniture share one frame budget. Each
// generator yields between batches, never halfway through a scene swap.
export function finishWork(steps) {
  let result;
  do result=steps.next(); while (!result.done);
  return result.value;
}

export function mapWork(now=()=>performance.now(),schedule) {
  const jobs=new Set();
  let scheduled=false;
  function request(){
    if(!schedule || scheduled || !jobs.size)return;
    scheduled=true;
    schedule(()=>{
      scheduled=false;
      try {queue.run();} finally {request();}
    });
  }
  const queue={
    add(steps) {
      jobs.add(steps);
      request();
      return () => { if(jobs.delete(steps)) steps.return(); };
    },
    // A suspended race cannot pump the queue until its scenery is ready.
    async drain() {
      while(jobs.size){
        await nextRaceFrame();
        queue.run(6);
      }
    },
    prepare(steps,wanted) {
      return new Promise((resolve,reject)=>{
        function* prepare() {
          try {
            while(wanted()){
              const result=steps.next();
              if(result.done){resolve(result.value);return;}
              yield;
            }
            resolve(null);
          } catch(error) {reject(error);}
          finally {steps.return();}
        }
        queue.add(prepare());
      });
    },
    run(ms=3) {
      if(!jobs.size)return;
      const end=now()+ms;
      for(const job of jobs) {
        do {
          const done=job.next().done;
          if(done)jobs.delete(job);
          if(now()>=end)return;
          if(done)break;
        } while(true);
      }
    },
  };
  return queue;
}

// Start the next row a quarter of a block before the boundary. Keep the
// trailing row for the same distance so a turn or a lane change can reuse it.
export function blockRange(position,size,radius) {
  return [Math.floor(position/size-.25)-radius,Math.floor(position/size+.25)+radius];
}

export function blockStream(scene,pavement,build,release,version=()=>null) {
  const live=new Map(), pending=new Map();
  function* change(id,adding,revision) {
    const old=live.get(id)?.group;
    if(adding) {
      const group=yield* build(id,revision);
      try {
        if(pavement)yield* pavement.mountSteps(group,old);
        scene.add(group);
        live.set(id,{group,revision});
        if(old)release(old);
      } finally {
        if(live.get(id)?.group!==group)release(group);
      }
    } else {
      if(pavement)yield* pavement.unmountSteps(old);
      release(old);
      live.delete(id);
    }
    pending.delete(id);
  }
  function set(wanted,work,urgent) {
    const immediate=id=>!work || (!live.has(id) && urgent?.(id));
    for(const [id,job] of pending) {
      if(!immediate(id) && wanted.has(id)===job.adding &&
          (!job.adding || version(id)===job.revision))continue;
      job.cancel();
      pending.delete(id);
    }
    function schedule(id,adding) {
      if(pending.has(id))return;
      const revision=version(id);
      const steps=change(id,adding,revision);
      if(immediate(id))finishWork(steps);
      else pending.set(id,{adding,revision,cancel:work.add(steps)});
    }
    for(const id of wanted)if(!live.has(id) || live.get(id).revision!==version(id))schedule(id,true);
    for(const id of live.keys())if(!wanted.has(id))schedule(id,false);
  }
  return {
    set,
    clear() {
      for(const job of pending.values())job.cancel();
      pending.clear();
      for(const {group} of live.values())release(group);
      live.clear();
    }
  };
}

export function gridStream(scene,pavement,cells,size,radius,build,release) {
  const blocks=blockStream(scene,pavement,build,release);
  let last;
  return {
    update(p,work) {
      const [left,right]=blockRange(p.x,size,radius), [top,bottom]=blockRange(p.z,size,radius);
      const key=[left,right,top,bottom].join(',');
      if(key===last)return;
      last=key;
      const wanted=new Set();
      for(let x=left;x<=right;x++)for(let z=top;z<=bottom;z++){
        const id=x+','+z;
        if(cells.has(id))wanted.add(id);
      }
      blocks.set(wanted,work);
    },
    clear(){last=null;blocks.clear();},
  };
}
