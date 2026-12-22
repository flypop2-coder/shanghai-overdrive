import test from 'node:test';
import assert from 'node:assert/strict';
import { bindPreviewDrag } from '../src/preview-drag.js';

test('a vertical preview drag is independent of orbit and two-finger zoom, including after cancel',()=>{
  const doc=new EventTarget(),canvas=new EventTarget(),captures=new Set();
  doc.defaultView=new EventTarget();
  Object.assign(canvas,{ownerDocument:doc,clientWidth:480,clientHeight:360,
    setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),
    releasePointerCapture:id=>captures.delete(id)});
  const turn=[],tilt=[],zoom=[];
  const gesture=bindPreviewDrag(canvas,d=>turn.push(d),f=>zoom.push(f),{tilt:d=>tilt.push(d)});
  const pointer=(name,id,x,y)=>canvas.dispatchEvent(Object.assign(new Event('pointer'+name,{cancelable:true}),
    {button:0,pointerId:id,clientX:x,clientY:y}));
  pointer('down',1,120,100);
  pointer('move',1,120,160);
  assert.deepEqual(tilt,[.25]);
  assert.deepEqual(turn,[]);
  pointer('down',2,180,160);
  pointer('move',2,180,240);
  assert.deepEqual(zoom,[.6]);
  assert.deepEqual(tilt,[.25]);
  pointer('up',2,180,240);
  pointer('move',1,120,100);
  assert.deepEqual(tilt,[.25,-.25]);
  pointer('move',1,180,100);
  assert.equal(turn.length,1);
  pointer('cancel',1,180,100);
  assert.ok(!gesture.active);
  pointer('move',1,120,230);
  assert.deepEqual(tilt,[.25,-.25]);
  gesture.dispose();
  pointer('down',3,50,20);
  assert.ok(!gesture.active);
});
