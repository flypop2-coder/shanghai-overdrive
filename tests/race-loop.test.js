import test from 'node:test';
import assert from 'node:assert/strict';
import {createRaceLoop} from '../src/race-loop.js';

function browser(){
  const doc=new EventTarget(),frames=new Map(),timers=new Map(),tasks=[];
  let time=0,id=0;
  doc.hidden=false;
  const host={
    document:doc,performance:{now:()=>time},
    requestAnimationFrame(fn){frames.set(++id,fn);return id;},
    cancelAnimationFrame:id=>frames.delete(id),
    setInterval(fn){timers.set(++id,fn);return id;},
    clearInterval:id=>timers.delete(id),
    MessageChannel:class{
      port1={close(){}};
      port2={postMessage:()=>tasks.push(()=>this.port1.onmessage()),close(){}};
    },
  };
  return {host,frames,timers,tasks,
    at(ms){time=ms;},
    hidden(value){doc.hidden=value;doc.dispatchEvent(new Event('visibilitychange'));},
    tick(){for(const fn of [...timers.values()])fn();},
    paint(){const list=[...frames.values()];frames.clear();for(const fn of list)fn(time);},
    flush(){while(tasks.length)tasks.shift()();},
  };
}

test('a throttled hidden minute runs in bounded physics steps and paints once back in view',()=>{
  const b=browser(),ticks=[];
  const loop=createRaceLoop((...args)=>{ticks.push(args);},b.host);
  loop.start();b.at(16);b.paint();b.hidden(true);
  assert.equal(b.frames.size,0);
  b.at(60016);b.tick();
  assert.ok(b.tasks.length>0);
  b.flush();
  const background=ticks.filter(([, , state])=>state.background);
  assert.equal(background.reduce((sum,[a,z])=>sum+z-a,0),60000);
  assert.ok(background.every(([a,z,state])=>z-a<=80 && !state.render && !state.controlsEnabled));
  b.hidden(false);b.at(60033);b.paint();b.at(60049);b.paint();
  assert.equal(ticks.at(-1)[0],60033);
  assert.equal(ticks.at(-1)[2].background,false);
  assert.equal(ticks.at(-1)[2].controlsEnabled,true);
  assert.equal(ticks.reduce((sum,[a,z])=>sum+z-a,0),60049);
  loop.dispose();
  assert.equal(b.timers.size+b.frames.size,0);
});

test('hidden start, pending replay, manual pause and finish share one stoppable clock',()=>{
  const b=browser();b.hidden(true);
  let total=0,done=Infinity,finishes=0;
  const loop=createRaceLoop((start,end)=>{
    total+=end-start;
    if(total>=done){finishes++;return false;}
  },b.host);
  loop.start();b.at(4000);b.tick();loop.stop();
  const paused=total;
  b.at(42000);b.hidden(false);b.tick();b.paint();b.flush();
  assert.equal(total,paused);
  b.hidden(true);loop.start();done=total+240;
  b.at(43000);b.tick();b.flush();b.hidden(false);b.paint();b.tick();
  assert.equal(finishes,1);assert.equal(total,paused+240);
  assert.equal(b.frames.size+b.timers.size,0);
  loop.dispose();
});

test('a visible occluded window advances without RAF, and return cannot count that interval twice',()=>{
  const b=browser(),steps=[];
  const loop=createRaceLoop((...p)=>{steps.push(p);},b.host);
  loop.start();b.at(16);b.paint();b.at(60);b.tick();
  assert.equal(steps.length,1);
  b.at(440);b.tick();b.at(460);b.paint();
  assert.equal(steps.reduce((sum,[a,z])=>sum+z-a,0),460);
  assert.ok(steps.every(([, , state])=>state.controlsEnabled));
  assert.equal(b.frames.size,1);
  loop.dispose();
});

test('returning from a frozen tab paints during replay and keeps new input out of its history',()=>{
  const b=browser(),steps=[];
  const loop=createRaceLoop((...row)=>{steps.push(row);},b.host);
  b.hidden(true);loop.start();b.at(9000);b.hidden(false);b.at(9016);b.paint();
  assert.equal(steps.filter(([, ,state])=>state.render).length,1);
  assert.ok(b.tasks.length);
  b.flush();assert.ok(steps.every(([, ,state])=>!state.controlsEnabled));
  b.at(9032);b.paint();assert.equal(steps.at(-1)[2].controlsEnabled,true);
  loop.dispose();
});
