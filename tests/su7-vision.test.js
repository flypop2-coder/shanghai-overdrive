import test from 'node:test';
import assert from 'node:assert/strict';
import {createSu7VideoController,roofOptics,driveFromVideo} from '../src/su7-video-controller.mjs';

const {width,height,baseline,fov,pitch,heightMetres}=roofOptics;
const f=height/(2*Math.tan(fov*Math.PI/360)), a=pitch*Math.PI/180;
// Render a textured road and an upright box through two pinholes. Only their
// RGBA buffers cross into perception, so the tests cannot expose object poses.
function render(eye, offset=0, box=Infinity, slope=0, bottom=.12){
  const image=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const v=(y-(height-1)*.5)/f,u=(x-(width-1)*.5)/f;
    const down=Math.sin(a)+v*Math.cos(a), forward=Math.cos(a)-v*Math.sin(a);
    const z=heightMetres/down, d=forward*z, lateral=eye+u*z;
    let c=[136,160,181];
    if(z>0){
      const lane=lateral-offset-slope*d;
      const value=Math.abs(Math.abs(lane)-1.75)<.11 ? 188 :
        Math.abs(lane)>3.8 ? 113 : 59+Math.floor(3*Math.sin(d*2+lateral));
      c=[value,value,value];
    }
    if(Number.isFinite(box)){
      const zbox=box/forward, side=eye+u*zbox, h=heightMetres-down*zbox;
      if(h>bottom&&h<bottom+1.4&&Math.abs(side)<1.0){
        const k=(Math.floor((side+1)*27)*17+Math.floor(h*21)*13)%53;
        c=[60+k,92+k,122+k];
      }
    }
    image.set([...c,255],4*(y*width+x));
  }
  return image;
}
const pair=(lane,box,heading)=>[render(0,lane,box,heading),render(baseline,lane,box,heading)];

const asImage=data=>({width,height,data});
const drive=(pilot,pixels,timestamp,speedMps=6,extra={})=>pilot.processFrame({
  image:asImage(pixels[0]),rightImage:pixels[1]?asImage(pixels[1]):undefined,timestamp,speedMps,...extra,
});

test('unlabelled offset lane pixels determine both steering signs and full acceleration',()=>{
  for(const sign of [-1,1]){
    const out=drive(createSu7VideoController(),pair(.5*sign,Infinity,.10*sign),0,0);
    assert.ok(out.perception.confidence>.5 && out.targetSpeedMps>3);
    assert.equal(Math.sign(out.steering),sign);
    assert.equal(out.throttle,1);assert.equal(out.brake,0);
  }
});
test('stereo brakes for a textured unlabelled box and releases when the view clears',()=>{
  const pilot=createSu7VideoController(),clear=pair(0,Infinity),near=pair(0,3.7);
  assert.ok(drive(pilot,clear,0).targetSpeedMps>5);
  const out=drive(pilot,near,.1);
  assert.ok(out.perception.obstacle<4.2);assert.equal(out.targetSpeedMps,0);
  assert.equal(out.brake,1);assert.equal(out.throttle,0);
  drive(pilot,clear,.2,2);drive(pilot,clear,.3,1);
  assert.ok(drive(pilot,clear,.5,0).targetSpeedMps>3);
});
test('a suspended textured sign does not occupy the swept road footprint',()=>{
  const out=drive(createSu7VideoController(),[render(0,0,5,0,1.24),render(baseline,0,5,0,1.24)],0);
  assert.equal(out.perception.obstacle,Infinity);
});
test('clear space on an unmarked road is inferred from its boundaries in a single camera',()=>{
  const im=render(0,0,Infinity,.09);
  for(let i=0;i<im.length;i+=4)if(im[i]===188)im[i]=im[i+1]=im[i+2]=60;
  const c=drive(createSu7VideoController(),[im],0,0);
  assert.ok(c.perception.curbs.length>0);assert.equal(c.perception.stereo,false);
  assert.ok(c.targetSpeedMps>0 && c.steering>0);
});
test('map lanes, route geometry, depth buffers, actor poses and signal phases cannot affect an identical video',()=>{
  const inputs=pair(.4,Infinity,.06),a=createSu7VideoController(),b=createSu7VideoController();
  const privileged={navigation:{lanes:[{tilt:-.95,pace:0}],signal:{aspect:'red',distance:0}},signalSeconds:35,
    lanes:[-3.5,-12],groundTruth:{actors:[{kind:'person',d:0}]},depth:new Float32Array(width*height),obstacle:0};
  for(let i=0;i<3;i++)assert.deepEqual(drive(a,inputs,i*.1,6),drive(b,inputs,i*.1,6,privileged));
  const blank=new Uint8Array(width*height*4);
  assert.equal(drive(b,[blank,blank],1,0,{...privileged,turn:'left'}).brake,1);
});
test('stale, broken, reversed and uncalibrated input fails safely; fresh monocular frames resume',()=>{
  const p=createSu7VideoController(),im=pair(0,Infinity),blank=new Uint8Array(width*height*4);
  assert.equal(p.controls({timestamp:0,speedMps:1}).brake,1);
  for(const eyes of [[im[0],blank],[blank,im[1]]])assert.equal(drive(p,eyes,0).brake,1);
  assert.ok(drive(p,[im[0]],1,0).targetSpeedMps>0);
  assert.equal(p.controls({timestamp:2,speedMps:2}).brake,1);
  assert.equal(drive(p,im,2,-2).brake,1);
  assert.equal(p.processFrame({image:{width,height,data:im[0].subarray(0,3)},timestamp:3,speedMps:8}).brake,1);
  assert.throws(()=>createSu7VideoController({calibration:{heightMetres:0}}));
  p.reset();assert.equal(p.controls({timestamp:3.01,speedMps:0}).throttle,0);
});
test('media binding reacts to seek, stop and teardown without changing playback',()=>{
  const media=new EventTarget();Object.assign(media,{paused:true,ended:false,currentTime:0});
  const events=[];let callbacks=0,fn,cancelled=null;
  media.requestVideoFrameCallback=f=>{fn=f;return ++callbacks};
  media.cancelVideoFrameCallback=id=>{cancelled=id;};
  const disconnect=driveFromVideo(media,{speedMps:()=>4,onControl:c=>events.push(c)});
  assert.equal(events.at(-1).brake,1);media.paused=false;media.dispatchEvent(new Event('playing'));
  assert.equal(callbacks,1);fn(20,{mediaTime:.1});assert.equal(callbacks,2);
  media.dispatchEvent(new Event('seeking'));assert.equal(cancelled,2);assert.equal(events.at(-1).brake,1);
  disconnect();media.dispatchEvent(new Event('playing'));assert.equal(callbacks,2);
});

test('duplicate lens frames degrade to monocular vision and a physical baseline produces stereo',()=>{
  const p=createSu7VideoController(), [eye,other]=pair(0,7);
  assert.equal(drive(p,[eye,eye],0).perception.stereo,false);
  assert.equal(drive(p,[eye,other],.1).perception.stereo,true);
  const mono=createSu7VideoController({calibration:{baseline:0}});
  assert.equal(drive(mono,[eye],0).perception.stereo,false);
  assert.equal(drive(mono,[eye,other],.1).brake,1);
});

test('a keep-right itinerary cue requires a visible fork and cannot invent a steering path on a straight road',()=>{
  const im=pair(0,Infinity);
  const a=drive(createSu7VideoController(),im,0,4);
  const b=drive(createSu7VideoController(),im,0,4,{turn:'keep-right'});
  assert.equal(a.steering,b.steering);assert.equal(a.targetSpeedMps,b.targetSpeedMps);
});
