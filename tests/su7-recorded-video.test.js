import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inflateSync} from 'node:zlib';
import {createSu7VideoController} from '../src/su7-video-controller.mjs';

// Exact RGB captures from separate game runs. The controller sees no labels,
// physics state, route position, engine depth or world geometry.
function capture(name){
  const rgb=inflateSync(readFileSync(new URL('./fixtures/su7-vision/'+name+'.rgb.z',import.meta.url)));
  const data=new Uint8Array(384*216*4);
  for(let i=0,j=0;i<data.length;i+=4,j+=3){data[i]=rgb[j];data[i+1]=rgb[j+1];data[i+2]=rgb[j+2];data[i+3]=255;}
  return {width:384,height:216,data};
}
function observe(name,speedMps){
  const image=capture(name),p=createSu7VideoController();let cmd;
  for(let i=0;i<=4;i++)cmd=p.processFrame({image,timestamp:i*.12,speedMps});
  return cmd;
}
test('recognizes a near Porsche clipped by the bonnet and applies the service brake',()=>{
  const cmd=observe('near-car',8);
  assert.ok(cmd.perception.objects.some(q=>q.kind==='vehicle' && q.box[0]<85 && q.box[2]>180 && q.d<6));
  assert.equal(cmd.throttle,0);assert.ok(cmd.brake>.3);
});
test('recognizes the person standing at the curb and places the road to the left of the camera',()=>{
  const cmd=observe('near-walker',4);
  assert.ok(cmd.perception.pedestrians.some(q=>q.box[0]>240 && q.box[3]>145 && q.d<6));
  assert.ok(cmd.perception.path[1].x<-.8);assert.ok(cmd.steering<0);
});
test('starts at full throttle with clear bridge footage and annotates a zebra crossing separately from lane paint',()=>{
  const clear=observe('clear-bridge',0);assert.equal(clear.throttle,1);assert.equal(clear.brake,0);
  const crossing=observe('zebra',7.5);assert.ok(crossing.perception.crosswalk);
  assert.ok(crossing.targetSpeedMps<=8.3);assert.ok(Math.abs(crossing.steering)<.55);
});

test('brakes for the pedestrian moving from the left into the swept path over independent video frames',()=>{
  const p=createSu7VideoController(),centres=[];
  let cmd;
  for(const [i,num] of [57,58,59].entries()){
    cmd=p.processFrame({image:capture('crossing-'+num),speedMps:8,timestamp:i*.25});
    const target=cmd.perception.pedestrians.find(o=>o.box[1]<80 && o.box[3]>=135 && Math.abs((o.box[0]+o.box[2])/2-(114+40*i))<12);
    assert.ok(target);centres.push(target.x);
  }
  assert.ok(centres[0]<centres[1] && centres[1]<centres[2]);
  assert.equal(cmd.reason,'pedestrian');assert.equal(cmd.brake,1);assert.equal(cmd.throttle,0);
});
test('the changing disparity down a double yellow stripe rules out a phantom near pedestrian',()=>{
  const image=capture('centreline-0'),rightImage=capture('centreline-1'),p=createSu7VideoController();
  let cmd;
  for(let i=0;i<=5;i++)cmd=p.processFrame({image,rightImage,speedMps:0,timestamp:i*.11});
  assert.equal(cmd.perception.stereo,true);assert.equal(cmd.throttle,1);
  assert.ok(cmd.perception.pedestrians.some(o=>Math.abs(o.x)>6));
  assert.ok(!cmd.perception.pedestrians.some(o=>Math.abs(o.x)<1.5 && o.d<7));
});
