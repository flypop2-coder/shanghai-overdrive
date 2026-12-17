import { scheduleRaceWork } from './race-loop.js';

// Newly visible blocks can otherwise submit several 2K facade images in the
// first draw that sees them. Share one upload slot per frame across the loaders.
export function flightTextureUploads(renderer,schedule=scheduleRaceWork) {
  const queue=[];
  let scheduled=false;
  function tick() {
    scheduled=false;
    while(queue.length) {
      const job=queue[0];
      if(!job.wanted() || !job.images.length) {queue.shift();job.done();continue;}
      const t=job.images.pop();
      if(renderer.properties.get(t).__version===t.version) continue;
      try {renderer.initTexture(t);} catch(error) {
        queue.shift();job.fail(error);
      }
      break;
    }
    if(queue.length) {scheduled=true;schedule(tick);}
  }
  function prepare(group,wanted) {
    const images=new Set();
    group.traverseVisible(o=>{
      if(!o.material) return;
      for(const m of [].concat(o.material)) for(const key of ['map','normalMap','emissiveMap','roughnessMap','metalnessMap','aoMap']) {
        const t=m[key];
        if(t?.isTexture && !t.isRenderTargetTexture && t.image?.width*t.image?.height>=65536 &&
          renderer.properties.get(t).__version!==t.version) images.add(t);
      }
    });
    if(!images.size) return Promise.resolve();
    return new Promise((done,fail)=>{
      queue.push({images:[...images],wanted,done,fail});
      if(!scheduled) {scheduled=true;schedule(tick);}
    });
  }
  return {prepare,close(){for(const job of queue.splice(0))job.done();}};
}
