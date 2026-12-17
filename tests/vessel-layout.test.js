import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { deckAt, installDeckFittings, vesselLayouts } from '../src/vessel-layout.js';

function canWalk(kind,from,to){
  // A full 40 cm footprint, also when crossing the seam between two plates.
  const interval=.20, queue=[[0,0,from.y]], seen=new Set();
  for(let head=0;head<queue.length;head++){
    const [i,j,y]=queue[head], x=from.x+i*interval,z=from.z+j*interval;
    if(Math.hypot(x-to.x,z-to.z)<.22 && Math.abs(y-to.y)<.12) return true;
    for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const h=deckAt(kind,x+di*interval,z+dj*interval,y+.32,.2);
      const key=[i+di,j+dj,Math.round(h*10)].join('/');
      if(h===null || h<y-.95 || seen.has(key)) continue;
      seen.add(key);queue.push([i+di,j+dj,h]);
    }
  }
  return false;
}

test('all tender gates face the river and support both feet on the modelled deck',()=>{
  for(const [kind,{boarding:b}] of Object.entries(vesselLayouts)){
    const y=deckAt(kind,b.x,b.z,b.y+.32,.23);
    assert.ok(y!==null && Math.abs(y-b.y)<.04,kind);
    assert.equal(Math.hypot(b.nx,b.nz),1);
    assert.ok((b.edgeX-b.x)*b.nx+(b.edgeZ-b.z)*b.nz>0,kind);
    assert.equal(deckAt(kind,50,0),null);
  }
});

test('walking connects all three full-size landing areas to their boarding gates in both directions',()=>{
  for(const [kind,{boarding,pad}] of Object.entries(vesselLayouts)){
    if(!pad)continue;
    assert.equal(deckAt(kind,pad.x,pad.z,pad.y+.05,2.60),pad.y);
    assert.ok(canWalk(kind,boarding,pad),kind+' boarding to pad');
    assert.ok(canWalk(kind,pad,boarding),kind+' pad to gate');
  }
});

test('repeated freighters instance their fittings, with independent transforms and clean release',()=>{
  const a=new Group(),b=new Group();
  const disposeA=installDeckFittings(a,'cargo-pusher'),disposeB=installDeckFittings(b,'cargo-pusher');
  assert.equal(a.children[0].geometry,b.children[0].geometry);
  assert.notEqual(a.children[0],b.children[0]);
  let released=0;
  b.children[0].geometry.addEventListener('dispose',()=>released++);
  disposeA();disposeA();assert.equal(released,0);assert.equal(a.children.length,0);
  assert.equal(b.children.length,1);disposeB();assert.equal(released,1);
});
