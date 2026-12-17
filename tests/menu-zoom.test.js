import assert from 'node:assert/strict';
import test from 'node:test';
import { bindMenuZoom } from '../src/menu-zoom.js';

// Safari can report GestureEvents during the very same pinch as touch/pointer events.
test('menu zoom consumes each pinch once and leaves ordinary scrolling and other screens alone',()=>{
  const doc=new EventTarget(), shell=new EventTarget();
  doc.defaultView=new EventTarget();
  doc.querySelector=()=>null;
  shell.ownerDocument=doc;
  shell.contains=()=>true;
  shell.clientHeight=600;
  const factors=[];
  const reset=bindMenuZoom(shell,()=>({zoom:f=>factors.push(f),resetZoom:()=>factors.push(1)}));
  const send=(target,name,params)=>target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),params));
  const gesture=(name,scale)=>send(doc,name,{scale});
  const toolbar={tagName:'DIV'}, canvas={tagName:'CANVAS'};
  const touches=(target,width)=>[0,width].map(x=>({target,clientX:x,clientY:40}));
  assert.equal(send(doc,'wheel',{deltaY:40,deltaMode:0}),true);
  assert.equal(send(shell,'touchstart',{touches:touches(toolbar,48)}),false);
  assert.equal(gesture('gesturestart',1),false);
  send(shell,'touchmove',{touches:touches(toolbar,96)});
  gesture('gesturechange',2);
  assert.deepEqual(factors,[.5]);
  gesture('gestureend',2);
  send(shell,'touchend',{touches:[]});
  send(shell,'touchstart',{touches:touches(canvas,48)});
  send(shell,'touchmove',{touches:touches(canvas,96)});
  gesture('gesturestart',1);
  gesture('gesturechange',2);
  assert.deepEqual(factors,[.5]); // The model canvas owns these pointer distances.
  reset();
  gesture('gesturestart',1);
  send(doc,'wheel',{ctrlKey:true,deltaY:-40,deltaMode:0});
  gesture('gesturechange',2);
  gesture('gesturechange',1);
  gesture('gestureend',1);
  assert.deepEqual(factors,[.5,.5,2]);
  shell.hidden=true;
  assert.equal(send(doc,'wheel',{ctrlKey:true,deltaY:-40,deltaMode:0}),true);
  assert.equal(send(doc,'keydown',{ctrlKey:true,key:'+'}),true);
  assert.deepEqual(factors,[.5,.5,2]);
});
