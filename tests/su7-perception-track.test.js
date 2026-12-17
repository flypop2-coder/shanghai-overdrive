import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadRuleVision,createStereoOccupancy,roofOptics} from '../src/su7-video-controller.mjs';

function lamp(aspect,visible=true){
  const width=384,height=216,pixels=new Uint8Array(width*height*4).fill(153);
  const set=(x,y,c)=>pixels.set([...c,255],4*(y*width+x));
  if(visible)for(let y=53;y<=65;y++)for(let x=187;x<=191;x++)set(x,y,[27,29,31]);
  const lit={red:0,amber:1,green:2}[aspect],color=[[252,45,38],[245,201,38],[26,235,137]][lit];
  if(color)for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++)set(189+dx,55+3*lit+dy,color);
  return pixels;
}
test('optical red, amber and green require a forward lamp housing',()=>{
  for(const aspect of ['red','amber','green']){
    const r=createRoadRuleVision(roofOptics);
    assert.equal(r.update(lamp(aspect,false)).signal,null);
    assert.equal(r.update(lamp(aspect)).signal?.aspect,aspect);
  }
});
test('sparse video releases a red only after independent matching greens, then reset clears the hold',()=>{
  const r=createRoadRuleVision(roofOptics),u=(aspect,t)=>r.update(lamp(aspect),{timestamp:t,speed:0});
  for(let i=0;i<4;i++)u('red',i*.6);
  assert.equal(u('red',2.4).signalHold,'red');
  assert.equal(u(null,3.0).signalHold,'red');
  assert.equal(u('green',3.6).signalHold,'red');
  assert.equal(u('green',3.6).signalHold,'red');
  assert.equal(u('green',4.2).signalHold,null);
  r.reset();assert.equal(u(null,0).signalHold,null);
});
test('rectified texture identifies a nearby vehicle without graphics-engine depth',()=>{
  const {width:w,height:h,baseline,fov}=roofOptics,f=h/(2*Math.tan(fov*Math.PI/360)),z=4;
  const disparity=Math.round(f*baseline/z),left=new Uint8Array(w*h).fill(75),right=left.slice();
  const sense=createStereoOccupancy(roofOptics);let seed=19;
  for(let y=85;y<144;y++)for(let x=160;x<225;x++){
    seed=Math.imul(seed,1664525)+1013904223;left[y*w+x]=right[y*w+x-disparity]=65+((seed>>>24)%160);
  }
  const path=[{d:4,x:0},{d:20,x:0}];assert.ok(sense(left,right,path).gap<6);
  assert.equal(sense(left,left,path).gap,Infinity);
});

test('a near curbside red cannot alternate with a visible forward green and hold the car indefinitely',()=>{
  const r=createRoadRuleVision(roofOptics);
  const phase=aspect=>{
    const pixels=lamp(aspect);
    const paint=(x,y,color)=>pixels.set([...color,255],4*(y*384+x));
    for(let y=14;y<=37;y++)for(let x=271;x<=277;x++)paint(x,y,[29,31,33]);
    for(let y=18;y<=21;y++)for(let x=273;x<=276;x++)paint(x,y,[247,45,45]);
    return pixels;
  };
  for(let i=0;i<4;i++)r.update(phase('red'),{timestamp:i*.22});
  const two=phase('green');
  for(let i=4;i<12;i++){
    const path=[{d:4,x:i%2?-.9:.9},{d:20,x:i%2?-3:3}];
    const evidence=r.update(two,{timestamp:i*.22,path,speed:0});
    assert.equal(evidence.signal?.aspect,'green');
    if(i>=5)assert.equal(evidence.signalHold,null);
  }
});
