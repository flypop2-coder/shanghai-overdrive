import { outsideCrossing } from '../src/street-duty.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Course} from '../src/course.js';
import {Group} from 'three';
import {createCityPatrol} from '../src/city-patrol.js';
import {patrolSites,pavementPoint,patrolCarPose,drivingOffence,responseRoute} from '../src/street-duty.js';

const road=new Course({...JSON.parse(readFileSync(new URL('../dist/assets/track.json',import.meta.url))),id:'bund-lujiazui'});
const network={road:()=>road, exitsAt:()=>[]};
const site=patrolSites(network,road,45)[0];
const car=(s,speed=10,reverse=false)=>{
  const p=patrolCarPose(road,s,reverse);
  return {...p,id:'test',speed,road:p,d:s};
};
test('duty posts stand outside both carriageways and only at selected city junctions',()=>{
  assert.equal(site.name,'南京东路步行街 / 陈毅广场');
  assert.ok(site.duty);
  assert.ok(patrolSites(network,road,260).some(x=>!x.duty));
  for(const side of [-1,1]){
    const p=pavementPoint(site,site.start+1,side),s=site.s+(site.start+1)*site.sign;
    const [l,r]=road.roadEdges(s),parallel=road.parallelSection(s),hit=road.project(p.x,p.z,s);
    assert.ok(hit.lane<Math.min(l,parallel?.left??l) || hit.lane>Math.max(r,parallel?.right??r));
  }
  assert.deepEqual(patrolSites(network,{...road,at:()=>({x:0,y:23,z:0})},45),[]);
});

test('speeding is independent of the signal; crossing the painted stop line uses the visible Bund signal phase',()=>{
  const green=12-site.phase, red=42-site.phase;
  for(const reverse of [false,true]){
    const mark=site.marks.find(m=>m.direction===(reverse?-1:1));
    const s=mark.points.reduce((sum,[x])=>sum+x,0)/mark.points.length, dir=reverse?-1:1;
    const v=car(s+dir,11,reverse);
    assert.equal(drivingOffence(site,v,s-dir,green).warning,null);
    assert.equal(drivingOffence(site,v,s-dir,red).warning,'闯红灯');
    assert.equal(drivingOffence(site,v,s+.7*dir,red).warning,null);
    assert.equal(drivingOffence(site,v,s-dir,red).speeding,false);
  }
  const fast=car(56,27);
  assert.ok(drivingOffence(site,fast,null,green).speeding);
  assert.equal(drivingOffence(site,{...fast,flight:{y:18}},null,green),null);
  assert.equal(drivingOffence(site,{...fast,road:{...fast.road,tx:fast.road.tz,tz:-fast.road.tx}},null,green),null);
});

test('dispatch requests run in from the road and survive a pause before the first driving frame',()=>{
  const parent=new Group(),patrol=createCityPatrol({parent,network,sound:null,compact:true});
  const legs=responseRoute(network,road,0),leg=legs[0];
  assert.ok(leg.from>leg.to && leg.to>0);
  const p=patrolCarPose(road,leg.from,true);
  assert.ok(Number.isFinite(p.x+p.y+p.z+p.heading));
  const foot={...car(0,0),route:road};
  assert.ok(patrol.reportShot(foot,road));
  assert.equal(patrol.status().dispatch,'警车赶往现场');
  assert.ok(patrol.reportShot(foot,road));
  assert.equal(parent.children.length,1);
  patrol.setOption('policeResponse',false);
  assert.equal(patrol.status().dispatch,'待命');
  assert.equal(patrol.reportShot(foot,road),false);
  patrol.reset();patrol.dispose();
  assert.equal(parent.children.length,0);
});

test('a new incident in another block redirects the same patrol sedan through the road planner',()=>{
  const parent=new Group(),routes=[];
  const map={...network,path(from,to){
    routes.push({from,to});
    return {legs:[{road:road.id,from:from.s,to:to.s}]};
  }};
  const patrol=createCityPatrol({parent,network:map,sound:null,compact:true});
  patrol.setOption('trafficPolice',false);patrol.setOption('morePedestrians',false);
  const first=car(225,0),frame={course:road,station:225,player:first,racers:[first]};
  assert.ok(patrol.reportShot(first,road));
  for(let i=0;i<180;i++)patrol.update(1/60,frame);
  const sameCar=parent.children[0];
  assert.ok(patrol.reportShot(car(405,0),road));
  assert.equal(routes.length,1);
  assert.equal(routes[0].to.s,405);
  assert.ok(routes[0].from.s<225);
  assert.equal(parent.children.length,1);
  assert.equal(parent.children[0],sameCar);
  patrol.dispose();
});

test('a pedestrian on a surveyed zebra beyond the junction centre can cross without a whistle',()=>{
  const site={s:50,crosswalks:[{corners:[[68,-8],[70,-8],[73,9],[71,9]]}]};
  assert.equal(outsideCrossing(site,{d:71,lane:2}),false);
  assert.equal(outsideCrossing(site,{d:83,lane:2}),true);
});
