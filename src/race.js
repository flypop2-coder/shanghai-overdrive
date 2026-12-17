import {availableLift,boardLift} from './magnolia-lift.js';
import {pearlLocation} from './pearl-site.js';
import {riverStop,riverLocation} from './pujiang-sites.js';
import {createAirlinerPort} from './airliner-port.js';
import {airlinerPassenger} from './airliner-passenger.js';
import {apronStop} from './airliner-stops.js';
import {airlinerCode} from './pvg-aircraft.js';
import {airlinerGuidance} from './airliner-flight.js';
import {createTurnAnnouncements} from './city-network.js';
import {createSignalStream} from './traffic-signal-mesh.js';
import {prepareSignalSites} from './traffic-signal-sites.js';
import { hardRoadImpact } from './audio.js';
import { advanceSkylineShow } from './lujiazui-light-show.js';
import { bundParkingRoomName } from './bund-parking.js';
import { createHuangpuTide } from './huangpu-tide.js';
import { createHuangpuTraffic, nearHuangpuTraffic } from './huangpu-traffic.js';
import { soundSpeed } from './sound-propagation.js';
import {createTaigong,nearFerry} from './taigong-service.js';
import { carryWithVessel } from './vessel-decks.js';
import { createVesselPort } from './vessel-port.js';
import { createTidalBanks, waterLevelAt } from './tidal-water-surface.js';
import { sampleWaterfrontBank } from './waterfront-banks.js';
import { garageStream } from './garage-stream.js';
import * as T from 'three';
import { bundEnvironment } from './race-atmosphere.js';
import { rendererAt, createCar, releaseCar, shadowPlane } from './models.js';
import {applyVehiclePose} from './vehicle-pose.js';
import { practiceGrid } from './practice.js';
import { loadStreetReflections, setProbeStation } from './car-finish.js';
import { drivingShadow } from './vehicle-day-shadow.js';
import { gardenPlace, gardenHeading, gardenLocation } from './yuyuan-site.js';
import { hotelLocation,hotelXZ,hotelHeading,hotelPlace } from './peace-hotel-plan.js';
import { wukangPlaza,plazaHeading,plazaDistance } from './wukang-place.js';
import { loadRoadside } from './roadside.js';
import { loadBundPedestrians, createBundPedestrians } from './bund-pedestrians.js';
import { cityScene } from './city.js';
import { loadAsphalt } from './road-surface.js';
import { loadDistrictLamps } from './district-street-lamps.js';
import { loadShanghaiDistricts } from './shanghai-architecture.js';
import { RaceState } from './physics.js';
import { courseForFinish } from './finish-path.js';
import { finishPavement } from './finish-pavement.js';
import { createFinishDrive, finishDuration } from './finish-drive.js';
import { createTestAutopilot } from './test-autopilot.js';
import { teleportSite } from './map-teleport.js';
import { startingPose } from './steering.js';
import { stepSteeringFrame } from './steering-buttons.js';
import { flightTextureUploads } from './flight-texture-upload.js';
import { enableRiverReflection, renderRiverView } from './river-reflection.js';
import { createFlightWater, loadFlightWater } from './flight-water.js';
import { armorBoots, createFlightSurfaces, createWalkSurfaces, loadWalkSurfaces } from './walk-surfaces.js';
import { cockpitSeal } from './cockpit-acoustics.js';
import { createRaceCamera, setRiderView } from './race-camera.js';
import { createSkidMarks } from './skid-marks.js';
import { createDrivingMap } from './driving-map.js';
import { CityDriveCourse } from './city-network.js';
import { cityGuidance, km } from './city-map.js';
import { raceScenery } from './race-scenery.js';
import { campaignGrid } from './campaign.js';
import { raceGrid, el, fmt, read, save } from './ui.js';
import { createStreetKit } from './street-kit.js';
import { createStreetProps, streetWeapons } from './street-props.js';
import {createStreetTraffic,trafficProfiles} from './street-traffic.js';
import {createStreetDogWalkers} from './street-dog-walkers.js';
import { createCityPatrol } from './city-patrol.js';
import { createRaceLoop, nextRaceFrame } from './race-loop.js';
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function pilotStatus(navigation, p, mode) {
  if(mode==='visionPilot')return 'SU7 · 车顶视觉驾驶';
  const label = mode === 'fastAutopilot' ? '高速自动驾驶' : '自动驾驶';
  if (navigation?.reachable === false) return label + ' · 目的地不可达';
  if (navigation?.arrived && Math.abs(p.speed) < .15 && (!p.flight || p.flight.landed)) return label + ' · 已到达';
  return label;
}
function softTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(245,245,245,.70)');
  g.addColorStop(0.4, 'rgba(235,235,235,.35)');
  g.addColorStop(1, 'rgba(225,225,225,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
export async function loadRace({
  course,
  network,
  city,
  car,
  appearance,
  event,
  info,
  keys,
  auto,
  viewMode = 'chase', orbitCache,
  nightDrive = false,
  showLayout,
  showEdition,
  sound,
  bgm,
  isCurrent,
  callbacks,
}) {
  const host = el('world'),
    tiltCenter = el('tilt-center'),
    { renderer, resize, environment } = rendererAt(host);
  callbacks.loading('正在布置上海街道…');
  await nextRaceFrame();
  if (!isCurrent()) return null;
  const [waterSurvey, armorSurvey] = await Promise.all([
    car.aircraft ? loadFlightWater() : null, car.armor ? loadWalkSurfaces() : null,
  ]);
  if (!isCurrent()) return null;
  let scene, homeScene, probes, people, flightCity;
  prepareSignalSites(network);
  const roaming = course.id === 'shanghai-city';
  const entrants = roaming ? [car] : event?.practice ? practiceGrid(car,event.practice) : event ? campaignGrid(car,event) : raceGrid(car);
  sound.prime([...new Set(entrants.slice(0,5).map(v=>v.id))]);
  el('field-total').textContent = '/ ' + entrants.length;
  const drive = roaming ? course : new CityDriveCourse(network,{road:course.id,s:0});
  let night = course.id === 'bund-lujiazui' || (roaming && nightDrive), mapTeleport = false, pilotMode = null;
  let teleportRequest = 0;
  const savedPatrol=read('patrol-options',null);
  const options={cityNpcs:true,morePedestrians:true,trafficPolice:true,policeResponse:true,cyclists:true,dogWalkers:true,passengerTraffic:true};
  for(const key of Object.keys(options))options[key]=savedPatrol?.[key]!==false;
  const moving = new T.Group();
  const loadWorld = async (position) => {
    const {cityWorldScene} = await import('./city-world-scene.js');
    const world=await cityWorldScene(drive,environment,renderer,!!car.aircraft,{
      night, position, cityPedestriansEnabled:()=>options.cityNpcs, standbyRig:!roaming && car.aircraft ? moving : null,
    });
    if(car.aircraft) flightCity=world;
    return world;
  };
  if (roaming) {
    scene = await loadWorld();
    if (!isCurrent()) { scene.userData.close(); return null; }
  } else if (course.id === 'bund-lujiazui') {
    const [photo,district,reflections,kit,crowdAssets,asphalt,lamps] = await Promise.all([
      bundEnvironment(),loadShanghaiDistricts(),loadStreetReflections(course.length),loadRoadside(course),
      loadBundPedestrians().catch(error=>{console.warn(error);return null;}),
      loadAsphalt(),loadDistrictLamps(),
    ]);
    if (!isCurrent()) return null;
    people = crowdAssets;
    probes = reflections;
    scene = cityScene(course,city,environment,photo,district,kit,asphalt,network,renderer,lamps);
  } else {
    const { routeScene } = await import('./route-scene.js');
    scene = await routeScene(course,city,info,environment,renderer,network);
    if (!isCurrent()) {scene.userData.close();return null;}
  }
  homeScene = scene;
  if (!roaming) drive.followRace(course,homeScene.userData.boundaries);
  callbacks.loading(car.armor ? '正在装载动力装甲…' : '正在装载整车模型…');
  const rivalFactory = entrants.length > 4 ? (await import('./rival-car.js')).createRivalCar : createCar;
  const loaded = await Promise.allSettled(
    entrants.map((entry, i) => (i ? rivalFactory : createCar)(entry.id, probes)),
  );
  const vehicles = loaded.filter(entry => entry.status === 'fulfilled').map(entry => entry.value);
  const failure = loaded.find(entry => entry.status === 'rejected');
  if (failure || !isCurrent()) {
    vehicles.forEach(releaseCar);
    scene.userData.close?.();
    if (failure && isCurrent()) throw failure.reason;
    return null;
  }
  const race = new RaceState(
    course,
    entrants.map((entry, i) => {
      const size = vehicles[i].userData.car.dimensions;
      // Only the body or handlebar envelope occupies the full length at road edges.
      return { ...entry, length: size.z, height: size.y };
    }),
    vehicles.map((v) => v.userData.car.axles),
    scene.userData.boundaries,
    drive,
  );
  if (!roaming && course.data.startingGrid) {
    const p = race.player;
    drive.track(course, p.d, p.x, p.z);
  }
  const pilot = createTestAutopilot(race);
  let roofCamera;
  const turnAnnouncement=car.id==='su7'?createTurnAnnouncements(course,drive):null;
  if (roaming) {
    const p = race.player, spawn = course.departure();
    Object.assign(p, startingPose(course,spawn.s,spawn.lane ?? 0,p.axles));
    const first = course.plan.legs[0];
    if (Number.isFinite(spawn.heading)) p.heading = spawn.heading;
    else if (first) p.heading = course.network.road(first.road).at(first.from).heading +
      (first.to < first.from ? Math.PI : 0);
    if (Number.isFinite(spawn.x) && Number.isFinite(spawn.z)) {
      p.x=spawn.x; p.z=spawn.z; p.road=course.project(p.x,p.z,p.d);
      p.d=p.road.d; p.lane=p.road.lane;
    }
    p.speed=spawn.speed ?? 0;
  }
  const su7CameraFactory = car.id === 'su7' ? (await import('./su7-roof-camera.js')).createSu7Camera : null;
  let crew;
  if (entrants.some(entry => !entry.armor)) {
    callbacks.loading('正在安置驾驶员…');
    try {
      const { seatRaceDrivers } = await import('./race-drivers.js');
      crew = await seatRaceDrivers(vehicles, race, network, drive, scene, moving, appearance);
    } catch (error) {
      vehicles.forEach(releaseCar);
      scene.userData.close?.();
      throw error;
    }
    if (!isCurrent()) {
      crew.dispose();
      vehicles.forEach(releaseCar);
      scene.userData.close?.();
      return null;
    }
  }
  const driver = crew?.player;
  const compact=window.matchMedia('(pointer: coarse)').matches || Math.min(host.clientWidth,host.clientHeight)<550;
  let show;
  if (showLayout) {
    callbacks.loading('正在布置武康路车聚、行人和巡游车队…');
    try {
      const {createWukangShow}=await import('./wukang-show.js');
      show=await createWukangShow(moving,showLayout,compact,race.player,showEdition,network);
      show.setPopulationEnabled(options.cityNpcs);
    } catch(error) {
      crew?.dispose();vehicles.forEach(releaseCar);scene.userData.close();throw error;
    }
    if(!isCurrent()){
      show.dispose();crew?.dispose();vehicles.forEach(releaseCar);scene.userData.close();return null;
    }
  }
  const tide=createHuangpuTide();
  const tidalBanks=createTidalBanks();
  moving.add(tidalBanks.mesh);
  let riverTraffic, shipSeconds=0;
  const vesselPort=createVesselPort(moving,driver,race,el('vessel-menu'));
  function advanceFleet(dt) {
    const p=race.player,walker=driver?.onFoot && driver.foot;
    const focus=walker || {x:p.x,y:p.flight?.y ?? p.road.y,z:p.z};
    shipSeconds+=dt*(riverTraffic?.ferry?.multiplier()??1);
    if(!riverTraffic && nearHuangpuTraffic(focus)){
      riverTraffic=createHuangpuTraffic(moving);
      riverTraffic.setNight(night);
    }
    if(!riverTraffic) return;
    if(roaming&&driver&&!riverTraffic.ferry&&nearFerry(focus)){
      riverTraffic.ferry=createTaigong(moving,driver,race,riverTraffic,focus);
      riverTraffic.ferry.setNight(night);
    }
    riverTraffic.update(shipSeconds,tide.level,tide.current,focus);
    riverTraffic.ferry?.update(shipSeconds,tide.level);
    scene.userData.vesselDecks=riverTraffic.decks;
    if(p.flight?.landed && p.flight.boat) carryWithVessel(p.flight.boat,p);
    if(walker?.boat) carryWithVessel(walker.boat,walker);
    riverTraffic.ferry?.handoff(dt);
    vesselPort.update(dt,tide.level);
  }

  let flightShadow, flightWater, playerShadow;
  if (car.aircraft) {
    const p = race.player;
    p.flight.y = p.flight.floor = p.road.y;
    if (roaming && Number.isFinite(course.spawn.flightY)) {
      p.flight.y = course.spawn.flightY;
      p.flight.floor = course.spawn.flightFloor ?? p.flight.floor;
      p.flight.height = Math.max(0,p.flight.y-p.flight.floor);
      p.flight.landed = !course.spawn.flying;
      const forward = course.spawn.flightForwardSpeed ?? p.speed;
      p.flight.forwardSpeed = forward;
      if (car.armor && p.flight.landed) p.flight.groundSpeed = forward;
      p.flight.vx = forward*Math.sin(p.heading);
      p.flight.vz = -forward*Math.cos(p.heading);
    }
    flightWater = createFlightWater(waterSurvey, course.id === 'bund-lujiazui');
    if (homeScene.userData.raceWater) homeScene.userData.raceWater.visible = false;
    moving.add(flightWater.group);
    const walkSurfaces = armorSurvey && createWalkSurfaces({network, drive, scene, survey:armorSurvey, includeFlightStructures:true});
    race.flightSpace = {walkSurfaces,surfaces:createFlightSurfaces(scene,flightWater.waterAt,car.armor ? armorBoots : undefined), ceiling:car.armor ? 1400 : 650,
      extent:scene.userData.flightExtent ?? info?.extent, waterAt:flightWater.waterAt, deckDescent:(x,y,z)=>riverTraffic?.decks.descentTarget(x,y,z), waterLevelAt:(x,z)=>waterLevelAt(x,z,tide.level)};
  }
  const scenery = !roaming && raceScenery(homeScene,loadWorld);
  const drivingMap = createDrivingMap(drive, race.racers, el('mini-map'), el('mini-street'),
    (layout,airport)=>airliners.chart(layout,airport));
  vehicles.forEach((v, i) => {
    const rig = v.userData.car;
    v.traverse(mesh => { if (mesh.isMesh) mesh.receiveShadow = true; });
    if (rig.rotors || rig.armor) {
      flightShadow = shadowPlane(rig.armor ? .96 : rig.dimensions.x,rig.armor ? 1.15 : rig.dimensions.z);
      flightShadow.geometry.rotateX(-Math.PI/2);
      moving.add(flightShadow);
    } else if (!i && !rig.bike) {
      playerShadow = drivingShadow(v);
      v.add(playerShadow);
    } else v.add(rig.bike ? shadowPlane(rig.dimensions.x * 1.45, rig.dimensions.z * 1.14) : shadowPlane());
    moving.add(v);
    v.name = 'racer-' + i;
  });
  const pedestrians = people && createBundPedestrians(scene, course, people,
    window.matchMedia('(pointer: coarse)').matches || Math.min(host.clientWidth,host.clientHeight)<550);
  const view = createRaceCamera(vehicles[0], car.id, renderer.domElement);
  if(orbitCache)view.restoreOrbit(orbitCache);
  // The ordinary route-following pilots never supply controls in camera mode.
  function selectPilot(option){
    pilotMode=option;
    pilot.reset();
    roofCamera?.enable(option==='visionPilot');
  }
  function changeView(mode) {
    setRiderView(vehicles[0].userData.car, crew?.mounted, mode);
    viewMode = mode;
    if(!airliners.active)view.setMode(mode);
  }
  const { camera } = view;
  const airliners=createAirlinerPort({parent:moving,passenger:airlinerPassenger(race,driver),camera,canvas:renderer.domElement,scene:()=>scene,
    night:()=>night,mode:()=>viewMode,available:()=>isCurrent() && (mode==='race' || mode==='countdown'),
    sound,notice:text=>race.notice(text),
    onBoard(){el('camera-menu').querySelector('[data-view="cockpit"] span').textContent='座舱';
      selectPilot(null);view.pause();scene.userData.enableAirlinerHorizon?.();hud()},
    onLeave(){el('camera-menu').querySelector('[data-view="cockpit"] span').textContent=car.aircraft?'座舱':car.twoWheeler?'骑手':'车内';
      view.reset();view.setMode(viewMode);if(mode==='race'||mode==='countdown')view.resume()}
  });
  let apronView=0;
  const headPoint = new T.Vector3();
  const bootPoint = car.armor ? new T.Vector3() : null;
  let lastBootContact = 0;
  const listener = {position:new T.Vector3(), right:new T.Vector3(), forward:new T.Vector3(),
    up:new T.Vector3(), mode:viewMode, cabin:false, cabinSeal:0,
    sampleShore(position) {
      const shore=sampleWaterfrontBank(position);
      if(shore) shore.waterY=shore.river==='huangpu' ? tide.level : waterLevelAt(shore.x,shore.z,tide.level);
      return shore;
    }, acoustics:scene.userData.walls};
  const kit=createStreetKit(streetWeapons,read('street-kit',null),data=>save('street-kit',data));
  pedestrians?.setEnabled(options.cityNpcs);
  let density=read('street-traffic-density','normal');
  if(!Object.hasOwn(trafficProfiles,density))density='normal';
  const notify=text=>{race.notice(text);race.noticeTime=3;};
  const patrol=createCityPatrol({parent:moving,network,sound,compact,notify});
  for(const key of Object.keys(options)) {
    patrol.setOption(key,options[key]);
  }
  const silentShow=show ? [] : undefined;
  let showTraffic=options.cityNpcs ? show?.traffic : null;
  let otherVehicles=showTraffic ? race.racers.concat(showTraffic.all) : race.racers;
  function setStreetVehicles(actors){
    race.streetVehicles=actors.length ? otherVehicles.concat(actors) : otherVehicles;
  }
  setStreetVehicles([]);
  const traffic=createStreetTraffic({parent:moving,network,compact,changed:setStreetVehicles});
  const signalStream=createSignalStream(moving,network);
  traffic.setDensity(density);
  const dogWalkers=createStreetDogWalkers({parent:moving,network,compact});
  const walkActions=el('race-screen').querySelector('.walk-actions');
  const fireButton=walkActions.querySelector('[data-walk-action="fire"]');
  const props=driver && createStreetProps({parent:moving,hand:driver.avatar.rightHandMount,sound});
  const canUseKit=()=>!airliners.holding && driver?.state==='walking' && !driver.inTender && !driver.lift && !driver.usingLatch && !driver.traversal.busy;
  let held, lastHits=race.hits;
  function updateGear() {
    driver?.avatar.setBackpackVisible(driver.onFoot && !driver.inTender);
    const id=canUseKit() ? kit.equipped : null;
    if (id===held) return;
    held=id;
    const item=streetWeapons.find(w=>w.id===id);
    driver?.avatar.setStreetGrip(item?.grip ?? null,item?.supportPoint);
    props?.equip(id);
  }
  function fireHeldProp() {
    if (!canUseKit() || !held || !props.fire()) return false;
    if(options.cityNpcs)patrol.reportShot(driver.foot);
    return true;
  }
  const flameMat = new T.MeshBasicMaterial({
    color: 0x68ddff,
    transparent: true,
    opacity: 0.83,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const flames = new T.Group(),
    flareGeo = new T.ConeGeometry(0.105, 1, 10);
  for (const side of [-1, 1]) {
    const f = new T.Mesh(flareGeo, flameMat);
    f.rotation.x = Math.PI / 2;
    f.position.set(
      side * (car.id === 'sf90' ? 0.12 : car.id === 'revuelto' ? 0.23 : 0.64),
      car.id === 'revuelto' ? 0.82 : car.id === 'sf90' ? 0.61 : 0.42,
      car.length * 0.48 + 0.38,
    );
    flames.add(f);
  }
  vehicles[0].add(flames);
  flames.visible = false;
  const skidMarks = createSkidMarks();
  moving.add(skidMarks.mesh);
  const smokeTex = softTexture(),
    smoke = [];
  for (let i = 0; i < 26; i++) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: smokeTex,
        color: 0xbac5cf,
        transparent: true,
        depthWrite: false,
      }),
    );
    s.visible = false;
    s.userData.life = 0;
    moving.add(s);
    smoke.push(s);
  }
  const garage = garageStream(moving);
  const splash = new T.SpotLight(0xf2f4ff, 82, 37, 0.49, 0.65, 1.2);
  splash.position.set(0, car.twoWheeler ? 0.83 : 0.62, car.twoWheeler ? -car.length * 0.37 : -1.8);
  splash.target.position.set(0, 0.05, -16);
  vehicles[0].add(splash, splash.target);
  function applyTime() {
    scene.userData.setNight(night);
    garage.setNight(night);
    garage.setScene(scene);
    flightWater?.setNight(night);
    airliners.setNight(night);
    riverTraffic?.setNight(night);
    riverTraffic?.ferry?.setNight(night);
    driver?.shadow.setNight(night);
    splash.intensity = night ? 82 : 4;
    for (const v of vehicles) v.userData.setStreetReflections?.(night && scene === homeScene);
  }
  scene.add(moving);
  applyTime();
  let compactShoreLabel=host.clientWidth<965;
  const observe = new ResizeObserver(() => {
    compactShoreLabel=host.clientWidth<965;
    resize();
    camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
    camera.updateProjectionMatrix();
  });
  observe.observe(host);
  camera.aspect = host.clientWidth / Math.max(1, host.clientHeight);
  camera.updateProjectionMatrix();
  changeView(viewMode);
  let finishDrive, finishOrigin, finishShot, exitPavement, firstFinishFrame=false;
  const signalEpoch=performance.now()*.001%187136;
  let clock = 0,
    count = 3,
    mode = roaming ? 'race' : 'countdown',
    lastDigit = 0,
    uiTime = 0,
    smokeClock = 0,
    smokeIdx = 0,
    slowTime = 0,
    quality = 1;
  function positions(dt, input = {}) {
    if (night) advanceSkylineShow(clock);
    const p = race.player;
    const walker = driver?.onFoot ? driver.foot : null;
    // A rotorcraft can depart in any direction. Warm the surrounding district
    // from the grid so its first climb or turn does not have to load the city.
    const prepareExit = scenery && !finishDrive && !drive.outsideEvent &&
      (!!p.flight || (Math.abs(p.speed)>2 && Math.abs(Math.sin(p.heading-p.road.heading))>.36 &&
        drive.exitsAt(p.d,Math.min(40,12+.65*Math.abs(p.speed))).some(n=>n.exits.some(e=>e.road!==course.id))));
    const flyingInCity = p.flight && scene !== homeScene &&
      (!p.flight.landed || Math.abs(p.flight.y-p.road.y) > 1 || Math.abs(p.lane) > 12);
    const footInCity = walker && (walker.route?.id !== course.id && driver.carDistance() > 32 ||
      scene !== homeScene && driver.carDistance() > 22);
    const focus = airliners.position ?? walker ?? {x:p.x, y:p.flight?.y ?? p.road.y, z:p.z};
    const filmStation = finishDrive && course.closed ? p.d % course.length : p.d;
    const worldStation = walker?.route === drive.active ? walker.d : filmStation;
    const nearingFinish=course.finishPath && !drive.outsideEvent && p.d>course.length-Math.max(380,Math.abs(p.speed)*7);
    if(nearingFinish && !exitPavement){
      exitPavement=finishPavement(courseForFinish(course),homeScene.userData.finishAsphalt,info?.extent,Math.abs(p.speed)*finishDuration);
      moving.add(exitPavement.root);
    }
    if(exitPavement){
      exitPavement.root.visible=!!finishDrive;
      if(finishDrive) exitPavement.update(p.d);
    }
    // Keep the scene already on screen for the three takes. Street sectors in
    // this scene still stream by vehicle position. Rebuilding the full city
    // renderer during a short take can skip a cut on mobile GPUs.
    const next = !finishDrive && scenery && scenery.update(focus,worldStation,
      !!(airliners.active || drive.outsideEvent || flyingInCity || footInCity),prepareExit);
    if (next && scene !== next) {
      delete scene.userData.vesselDecks;
      scene = next;
      scene.userData.refreshCityPedestrians?.();
      scene.userData.vesselDecks=riverTraffic?.decks;
      scene.add(moving);
      applyTime();
      listener.acoustics = scene.userData.walls;
      driver?.surfaces.setScene(scene);
      if(airliners.active)scene.userData.enableAirlinerHorizon?.();
      if (p.flight) {
        race.flightSpace.surfaces.setScene(scene);
        race.flightSpace.walkSurfaces?.setScene(scene);
        race.flightSpace.extent = scene.userData.flightExtent ?? info?.extent;
      }
    }
    garage.update(focus);
    signalStream.update(focus);
    scene.userData.huangpuTide=tide;
    scene.userData.trafficSeconds=signalEpoch+clock;
    tidalBanks.update(tide.level,night);

    flightWater?.update(tide.waveTime);
    for (let i = 0; i < race.racers.length; i++) {
      const r = race.racers[i],
        o = vehicles[i];
      o.visible = i === 0 ? !(car.armor && airliners.active) : Math.hypot(r.x-focus.x,r.z-focus.z) < 260;
      if(!i && !o.visible && flightShadow)flightShadow.visible=false;
      if (o.userData.rivalDistance) o.userData.rivalDistance(o.visible ?
        Math.hypot(r.x-camera.position.x, r.z-camera.position.z, r.road.y-camera.position.y) : Infinity);
      if (!o.visible) continue;
      if (probes) setProbeStation(o.userData.streetPair, i === 0 && !finishDrive ? drive.eventStation : r.d, probes.count);
      applyVehiclePose(o,r,dt,race.flightSpace?.walkSurfaces?.sole,!i&&playerShadow);
      if (r.flight) {
        const rig = o.userData.car;
        if (rig.armor) {
          const ground = r.flight.landed;
          if (r.flight.stepCount !== lastBootContact) {
            lastBootContact = r.flight.stepCount;
            if (ground) {
              rig.armor.getFootPoint(r.flight.lastFoot < 0 ? 'left' : 'right',bootPoint);
              const dx = bootPoint.x-r.x, dz = bootPoint.z-r.z;
              const c = Math.cos(r.heading), s = Math.sin(r.heading);
              const side = dx*c+dz*s, ahead = dx*s-dz*c;
              const rise = side*Math.tan(r.flight.groundRoll)/Math.cos(r.flight.groundPitch) + ahead*Math.tan(r.flight.groundPitch);
              const support=race.flightSpace.walkSurfaces?.sample(bootPoint.x,bootPoint.z,bootPoint.y);
              Object.assign(r.flight.footPosition,{x:bootPoint.x,y:(support?.y ?? r.flight.y+rise)+.025,z:bootPoint.z});
            }
          }
        }
        flightShadow.position.set(r.x,r.flight.floor+.009,r.z);
        flightShadow.rotation.set(r.flight.groundPitch,-r.heading,r.flight.groundRoll,'YXZ');
        flightShadow.material.opacity = .75*Math.exp(-r.flight.height/9);
        flightShadow.visible = r.flight.height < 35;
      }

    }
    updateGear();
    if(!airliners.holding)driver?.update(dt, input, view.walkHeading(), viewMode === 'cockpit', sound);
    updateGear();
    const onFoot = driver?.onFoot;
    const onEvent = scene === homeScene && !roaming;
    let station = finishDrive ? filmStation : onEvent ? drive.eventStation : p.d;
    if (onFoot && driver.foot.route === (onEvent ? course : drive.active)) station = driver.foot.d;
    const focusPoint = airliners.position ?? (onFoot ? driver.avatar.root.position : vehicles[0].position);
    scene.userData.flightEyeHeight=airliners.active || car.aircraft || onFoot ? focusPoint.y : 0;
    scene.userData.stream?.(station, focusPoint);
    flightCity?.userData.presentFlightHorizon?.(scene,focusPoint,scene===flightCity ? null : info?.extent);
    // The observation deck shares the low-altitude panorama. Restore
    // normal street visibility after the return lift or a map transfer.
    if(!flightCity&&!airliners.active){
      if(onFoot&&focusPoint.y>45)scene.userData.enableAirlinerHorizon?.();
      scene.userData.presentFlightHorizon?.(scene,focusPoint);
    }
    scene.userData.streetLighting?.update(station, focusPoint);
    skidMarks.update(race, clock);
    if (finishDrive) finishShot = view.updateFinish(p,finishDrive.elapsed,scene.userData.walls,finishDrive.course,race.racers,finishDrive.previewAt);
    else if(airliners.active){
      drivingMap.follow(airliners.update(dt));
      scene.userData.presentFlightHorizon?.(scene,focusPoint);
    }else {
      view.update(race, dt, driver, scene.userData.walls,apronView);
      drivingMap.follow(onFoot ? driver.foot : null);
    }
    if (scene === homeScene && !drive.outsideEvent) pedestrians?.update(dt, race.racers, quality, camera);
    scene.userData.updatePedestrians?.(dt, race.racers, quality, camera);
    show?.update(dt,camera,driver?.onFoot ? driver.foot : null);
    if (scene.userData.sky) scene.userData.sky.position.copy(camera.position);
    flames.visible = race.boosting && !car.powertrain?.directDrive && !car.twoWheeler;
    if (race.boosting)
      for (const f of flames.children)
        f.scale.y = 0.9 + 0.4 * Math.sin(clock * 49);
    if (race.drifting && Math.abs(p.rearSlip) > 0.06) {
      smokeClock += dt;
      if (smokeClock > 0.085) {
        smokeClock = 0;
        for (const side of p.car.twoWheeler ? [0] : [-1, 1]) {
          const s = smoke[smokeIdx++ % smoke.length];
          s.position.set(side * p.axles.rearHalfTrack, 0.14, p.axles.rearZ);
          vehicles[0].localToWorld(s.position);
          s.userData.life = 0.85;
          s.userData.density = Math.min(
            0.62,
            0.2 + Math.abs(p.rearSlip) * 0.65,
          );
          s.visible = true;
        }
      }
    } else smokeClock = 0;
    for (const s of smoke) {
      if (!s.visible) continue;
      s.userData.life -= dt;
      if (s.userData.life <= 0) {
        s.visible = false;
        continue;
      }
      const life = s.userData.life / 0.85;
      s.material.opacity = life * s.userData.density;
      s.position.y += dt * 0.85;
      s.scale.setScalar(0.55 + (1 - life) * 2.2);
    }
  }
  function hud() {
    const p = race.player;
    const screen = el('race-screen'), action = el('driver-action');
    vesselPort.refresh(riverTraffic,tide.level,!airliners.holding && (mode==='race' || mode==='countdown'));
    el('test-toggle').classList.toggle('assisted', !!pilotMode);
    const jet=airliners.active,nearbyJet=airliners.nearby();
    const airportStand=nearbyJet?.ready && nearbyJet.stand;
    apronView=nearbyJet ? (1-T.MathUtils.smoothstep(nearbyJet.distance,15,55))*Math.min(1,nearbyJet.stand.span/55) : 0;
    const depart=airliners.departure();
    el('airliner-runway').hidden=!depart;
    if(depart)el('airliner-runway').title='移至 '+depart.ref+' 跑道起点';
    action.classList.toggle('boarding',!!airportStand || airliners.loading);
    screen.classList.toggle('on-apron',!!nearbyJet);
    screen.classList.toggle('airliner',!!jet);
    screen.classList.toggle('aircraft',!!car.aircraft || !!jet);
    screen.classList.toggle('armor',!!car.armor && !jet);
    screen.classList.toggle('armor-ground',!!car.armor && !jet && p.flight.landed);
    action.hidden = !driver && !airportStand && !airliners.holding;
    action.disabled = airliners.loading || !!driver && (!!driver.lift || !['driving', 'stopping', 'walking'].includes(driver.state));
    if(!action.hidden){
      const label = jet ? '下机' : airliners.loading ? '正在登机' : airportStand ? '上机驾驶 · '+airlinerCode[airportStand.kind] :
        driver.lift?.label ?? availableLift(driver)?.action ?? driver.actionText();
      if(el('driver-action-label').textContent!==label)el('driver-action-label').textContent=label;
    }
    const latch = el('door-toggle');
    latch.hidden = airliners.holding || !!airportStand || !driver || !(driver.state === 'driving' && Math.abs(p.speed) <= .15 || driver.state === 'walking' && driver.canEnter());
    screen.classList.toggle('on-foot', !!driver?.parked && !jet);
    if (driver) {
      screen.dataset.driver = driver.state;
      latch.disabled = driver.usingLatch;
      latch.setAttribute('aria-pressed', String(!!driver.latchTarget));
      const toggleLabel = driver.latchTarget ? '关门' : '开门';
      if (el('door-toggle-label').textContent !== toggleLabel) el('door-toggle-label').textContent = toggleLabel;
    }
    if (!tiltCenter.hidden)
      tiltCenter.style.setProperty('--wheel-angle', (p.frontAngle * 2.4).toFixed(3) + 'rad');
    el('position').textContent = race.result?.rank ?? race.rank;
    el('race-time').textContent = fmt(race.result?.time ?? race.time);
    const airspeed=jet ? Math.abs(jet.f.speed) : car.armor ? Math.hypot(p.speed,p.flight?.vy ?? 0) : Math.abs(p.speed);
    el('speed').textContent = String(
      Math.round(airspeed * 3.6),
    ).padStart(3, '0');
    el('gear').textContent = p.engine.gear === 0 ? 'N' : p.engine.gear < 0 ? 'R' : p.engine.spec.directDrive ? 'D' : p.engine.gear;
    el('race-screen').classList.toggle('rev-parked', race.revParked);
    el('rpm').textContent = Math.round(p.engine.rpm / 10) * 10;
    if(jet){
      const f=jet.f;
      el('flight-height').textContent=Math.max(0,Math.round(f.y-f.floor))+' m';
      el('flight-state').textContent=f.landed ? f.speed<-.2?'倒推':Math.abs(f.speed)>.4?'滑行':'停稳' :
        f.verticalSpeed>1?'爬升':f.verticalSpeed< -1?'下降':'平飞';
      el('rpm').textContent=Math.round(f.thrust*100);
    }else if (p.flight) {
      el('flight-height').textContent = Math.round(p.flight.height) + ' m';
      let state = p.flight.landed ? '已着陆' : p.flight.vy > .45 ? '爬升' : p.flight.vy < -.45 ? '下降' : p.speed < .5 ? '悬停' : p.flight.forwardSpeed < 0 ? '后飞' : '前飞';
      if (!car.armor && !p.flight.landed && Math.abs(p.flight.vy)<=.45 && p.speed>=.05) {
        if (p.flight.horizontalMode==='brake') state='减速悬停';
        else if (p.flight.horizontalMode==='coast') state=p.flight.forwardSpeed<0 ? '惯性后移' : '惯性滑行';
      }
      if (car.armor) {
        if (p.flight.landed) state = p.speed < .1 ? '站立' : p.flight.runMix>.45 ? '跑步' : '步行';
        else if (p.flight.supersonicDrive || airspeed >= soundSpeed) state = (p.flight.supersonicDrive && airspeed < soundSpeed ? '加力 · ' : '') + 'Mach ' + (airspeed/soundSpeed).toFixed(2);
        else if (p.flight.sprinting) state = '高速推进';
        const fast = el('armor-fast');
        const label = p.flight.landed ? '跑步' : '冲刺';
        if (fast.textContent !== label) fast.textContent = label;
      }
      el('flight-state').textContent = p.flight.landed && p.flight.boat ? '随船航行' : state;
    }
    const hotelRoom=driver?.onFoot && driver.foot.y<5 && hotelLocation(driver.foot.x,driver.foot.z);
    const apronName=nearbyJet && !nearbyJet.stand.relocated &&
      (nearbyJet.stand.airport==='SHA'?'虹桥':'浦东')+(compact?' ':'机场 · ')+nearbyJet.stand.ref+' 机位';
    el('stage-name').textContent = (jet && (compact?airlinerCode[jet.stand.kind]:jet.stand.name)) || apronName ||
      (nearbyJet && drivingMap.roadName()) || (driver?.onFoot && driver.foot.boat?.launch.name) ||
      (driver?.onFoot && (pearlLocation(driver.foot.x,driver.foot.z,driver.foot.y)||riverLocation(driver.foot.x,driver.foot.z,compactShoreLabel,driver.foot.y)||gardenLocation(driver.foot.x,driver.foot.z))) ||
      (hotelRoom ? '和平饭店 · '+hotelRoom :
        driver?.onFoot && plazaDistance(driver.foot.x,driver.foot.z)<13?'武康大楼 · 源点广场':
        driver?.onFoot ? drivingMap.roadName() : car.armor && !p.flight.landed ? drivingMap.roadName() || drive.name(p.d) : drive.name(p.d));
    const nav = drive.navigation();
    const percent = nav ? (nav.reachable && Number.isFinite(drive.startDistance) ? clamp(100*(1-nav.left/Math.max(1,drive.startDistance)),0,100) : 0)
      : clamp((drive.eventStation / course.length) * 100, 0, 100);
    el('percent').textContent = nav ? (nav.reachable ? km(nav.left) : '—') : Math.floor(percent) + '%';
    el('race-progress').style.width = percent + '%';
    el('nitro-level').style.width = race.nitro + '%';
    el('race-notice').textContent =
      race.noticeTime > 0
        ? race.flash
        : race.boosting
          ? '氮气加速'
          : race.drifting
            ? '漂移 ' + Math.floor(race.driftRun) + ' 米'
            : (jet && airlinerGuidance(jet.f)) || nearbyJet?.hint || p.flight?.message ||
              (pilotMode ? pilotStatus(nav,p,pilotMode) : options.cityNpcs ? show?.story.caption ?? '' : '');
    walkActions.hidden=!canUseKit();
    fireButton.hidden=!held;
    el('race-screen').classList.toggle('has-navigation',!!nav);
    if(jet && drive.destination){
      const dest=drive.destination, endpoint=dest.plot ?? (dest.road ? drive.network.road(dest.road)?.at(dest.s) : null);
      if(endpoint){
        const dx=(endpoint.x??endpoint[0])-jet.f.x,dz=(endpoint.z??endpoint[1])-jet.f.z;
        const distance=km(Math.hypot(dx,dz));
        el('percent').textContent=distance;
        el('city-guidance').textContent=dest.name+' · 直线 '+distance;
      }
    }else if (nav) el('city-guidance').textContent = cityGuidance(drive,p,nav,drivingMap.streetName);
    drivingMap.update();
  }
  function cityPosition() {
    const p=race.player, road=drive.active;
    if(airliners.active){
      const {f,stand}=airliners.active;
      const nearest=drive.network.local?.nearest(f.x,f.z,{radius:220});
      return {road:nearest?.road.id??road.id,s:nearest?.s??p.d,x:f.x,z:f.z,heading:f.heading,speed:f.speed,
        name:stand.name,live:true,inCity:roaming,flightY:f.y,flying:!f.landed,destination:drive.destination};
    }
    return {road:road.id,s:clamp(p.d,0,road.length),x:p.x,z:p.z,heading:p.heading,lane:p.lane,speed:p.speed,
      flightY:p.flight?.y, flightFloor:p.flight?.floor, flightForwardSpeed:p.flight?.forwardSpeed,
      flying:p.flight && !p.flight.landed,
      name:(driver?.onFoot ? drivingMap.streetName(road.id,p.d) : drivingMap.roadName()) || road.name(p.d),live:true,inCity:roaming,
      destination:drive.destination?.id ? drive.destination : null};
  }
  function beginFinish() {
    finishOrigin = cityPosition();
    mode = 'showcase';
    patrol.pause();
    props?.pause?.();
    selectPilot(null);
    if (driver?.state === 'stopping') driver.interact();
    view.pause();
    changeView('chase');
    finishDrive = createFinishDrive(race);
    firstFinishFrame=true;
    hud();
    if (event?.practice) {
      const order=[...race.racers].sort((a,b)=>(a.finish ?? Infinity)-(b.finish ?? Infinity) || b.d-a.d);
      race.result.field=order.map(r=>({
        name:r.player ? '我' : r.car.driver.name, car:r.car.full, player:r.player, time:r.finish,
        remaining:Math.max(0,Math.round(course.length-r.d)),
      }));
    }
    callbacks.crossed(race.result);
  }
  function frame(previous,t,{render,latest,background,controlsEnabled}) {
    if (mode !== 'countdown' && mode !== 'race' && mode !== 'showcase') return false;
    const frameTime=t;
    const delta = Math.max(0,(t-previous)/1000);
    const dt = finishDrive ? finishDrive.advance(delta) : Math.min(delta,.095);
    const input = finishDrive || !controlsEnabled ? {} : keys(previous,t);
    clock += dt;
    tide.advance(delta);
    advanceFleet(dt);
    if (pilotMode && (Math.abs(input.tilt) > .24 || input.left || input.right || input.steeringSpans?.some(span => span.left || span.right) ||
      input.gas || input.brake || input.brakeReverse ||
      input.handbrake || input.reverse || input.freeRev || input.boost || input.ascend || input.descend ||
      (car.armor && (input.walkForward || input.walkX || input.run || input.supersonic)))) {
      selectPilot(null);
      race.notice('已切换为手动驾驶');
    }
    if (mode === 'countdown') {
      if (!driver?.holdingCar && !airliners.holding) stepSteeringFrame(input, dt, (sub, keys) => race.steerOnGrid(sub, keys));
      count -= dt;
      const n = Math.ceil(count);
      if (n !== lastDigit) {
        lastDigit = n;
        callbacks.count(n);
        if(latest)sound.beep(n <= 0);
      }
      if (count <= 0) {
        mode = 'race';
        callbacks.go();
      }
    } else if (mode === 'race') {
      const stopping = driver?.state === 'stopping';
      const parked=airliners.holding || !!driver?.holdingCar;
      const vehicleInput = stopping ? { brake: true } : input;
      let elapsed = 0;
      stepSteeringFrame(vehicleInput, dt, (sub, sampled) => {
        if (race.result) return;
        const assist = pilotMode && !stopping && !parked;
        const p=race.player, beforeSpeed=p.speed;
        elapsed += sub;
        airliners.step(sub,sampled);
        const previousRoad=drive.active;
        const before=p.flight && {x:p.x,z:p.z,d:p.d,lane:p.lane,road:p.road};
        show?.traffic.step(options.cityNpcs ? sub : 0,signalEpoch+clock,p,driver?.onFoot ? driver.foot : null);
        const controls = !assist ? sampled : pilotMode==='visionPilot' ? roofCamera.inputs(p.speed,t,clock) :
          pilot.inputs(sub,pilotMode==='fastAutopilot',signalEpoch+clock);
        race.step(sub, controls, !assist && !stopping && auto(), parked);
        if(!p.flight){
          race.streetContacts(traffic.moving,showTraffic?.all,sub,parked);
        }else if(!parked && (showTraffic?.contact(p) || traffic.contact(p,before))){
          Object.assign(p,before);
          drive.track(previousRoad,before.d,before.x,before.z,p.flight.height>1.7);
          if(!race.keepVehicleSpeed)p.speed=0;
          race.noteContact('车身擦碰',Math.abs(beforeSpeed),p.flight);
        }
        if (latest && !p.flight && hardRoadImpact(beforeSpeed,p.speed))
          sound.roadImpact(p,frameTime/1000 - Math.max(0,dt-elapsed),elapsed);
      },race.contactStep());
      if (race.result) beginFinish();
    }
    positions(dt, finishDrive ? {} : input);
    listener.right.set(1,0,0).applyQuaternion(camera.quaternion);
    listener.forward.set(0,0,-1).applyQuaternion(camera.quaternion);
    listener.up.set(0,1,0).applyQuaternion(camera.quaternion);
    listener.trackside = !!finishDrive;
    listener.simulationStep = finishDrive ? undefined : dt;
    listener.mode = airliners.active ? viewMode : finishDrive ? 'finish-' + finishShot : driver?.parked ? 'on-foot' : viewMode;
    listener.onFootMix = !airliners.active && !finishDrive && driver?.parked ? T.MathUtils.smoothstep(driver.t,0,.76) : 0;
    const ears = listener.position.copy(camera.position);
    if (listener.onFootMix) ears.lerp(driver.avatar.getEarPoint(headPoint), listener.onFootMix);
    const cabinView = !finishDrive && viewMode === 'cockpit' && (airliners.active || !car.twoWheeler && !car.armor);
    listener.cabin = cabinView && listener.onFootMix === 0;
    vehicles[0].userData.car.setCockpitGlazing?.(listener.mode === 'cockpit' && !car.twoWheeler);
    listener.cabinSeal = airliners.active ? (cabinView ? .96 : 0) : cabinView ? (1-listener.onFootMix)*cockpitSeal(car.id,driver?.aperture ?? 0) : 0;
    const vehicle = race.player;
    listener.inTunnel = listener.acoustics?.insideTunnel(ears.x,ears.y,ears.z) ||
      (!finishDrive && !driver?.parked && listener.acoustics?.insideTunnel(vehicle.x,(vehicle.flight?.y ?? vehicle.road.y)+1,vehicle.z));
    listener.shoreShelter = ears.y < 3.68 && bundParkingRoomName(ears.x,ears.z) ? 1 : 0;
    listener.cargoHorns = riverTraffic?.horns;
    listener.footfall = airliners.active ? null : driver?.footfall;
    listener.musicInterior = cabinView ? 1-listener.onFootMix : 0;
    const walker=driver?.onFoot ? driver.foot : null;
    const eventRoad=!roaming && scene===homeScene && !drive.outsideEvent;
    const patrolCourse=walker?.route ?? (eventRoad ? course : drive.active);
    if (!finishDrive && mode==='race') {
      const streetFrame={drive,course:patrolCourse,temporaryStop:showTraffic?.temporaryStop,station:walker?.d ?? (eventRoad ? drive.eventStation : race.player.d),
        player:race.player,walker,listener,night,scene,surfaces:driver?.surfaces,racers:otherVehicles,patrolVehicle:patrol.vehicle,signalTime:signalEpoch+clock,wallTime:frameTime/1000};
      if(options.cityNpcs){
        traffic.update(dt,streetFrame,options);
        patrol.update(dt,{...streetFrame,racers:race.streetVehicles});
        if(options.dogWalkers)dogWalkers.update(dt,streetFrame);
      }
      props?.update(dt,listener);
      if (input.streetFire && ['rifle','smg','machinegun'].includes(held)) fireHeldProp();
      if (race.hits>lastHits) kit.impact(race.hits-lastHits);
      lastHits=race.hits;
    }
    if(latest){
      airliners.audio();
      bgm?.spatial(race.player,listener,driver?.aperture ?? 0,t/1000);
      sound.drive(race,listener,frameTime/1000,showTraffic?.audible(ears,compact ? 2 : 3) ?? silentShow);
    }
    uiTime += dt;
    if ((render || latest) && !finishDrive && (uiTime >= 0.05 || driver && el('race-screen').dataset.driver !== driver.state)) {
      hud();
      uiTime = 0;
    }
    if(pilotMode==='visionPilot')roofCamera.frame(scene,t,race.player.speed,turnAnnouncement(),clock);
    if(render)renderRiverView(renderer, scene, camera);
    if(firstFinishFrame){
      // Start the 12-second display clock with the first presented finish frame.
      // GPU warm-up in the crossing frame must not consume part of the first shot.
      if(render && !background)loop.presentedFinish();
      firstFinishFrame=false;
    }
    // Lower pixel cost on devices which sustain less than 32 frames per second.
    if (render && !background && mode === 'race' && delta > 0.032 && delta < 0.19) slowTime += delta;
    else if(render) slowTime = Math.max(0, slowTime - dt * 0.6);
    if (slowTime > 3 && quality > 0.66) {
      quality -= 0.12;
      renderer.setPixelRatio(Math.max(0.65, renderer.getPixelRatio() * 0.87));
      slowTime = 0;
    }
    if (finishDrive && finishDrive.elapsed >= finishDuration) {
      mode = 'finish';
      sound.idle();
      callbacks.finish(race.result);
      return false;
    }
  }
  const loop=createRaceLoop(frame);
  function stop() {
    loop.stop();
    sound.idle();
    patrol.pause();
    props?.pause?.();
  }
  const releaseReflection = enableRiverReflection(renderer);
  advanceFleet(0);
  positions(0);
  await Promise.all([
    garage.readyAt(race.player),
    roaming ? scene.userData.readyAt?.(vehicles[0].position,race.player.d) : null,
  ]);
  const apron=roaming && apronStop(course.spawn.id);
  if(apron){
    const point=await airliners.apronPoint(apron);
    if(point)await scene.userData.readyAt?.(point,race.player.d);
    if(isCurrent() && airliners.startAtApron(point)){hud();view.reset();positions(0)}
  }
  const shoreline=roaming && driver && riverStop(course.spawn.id);
  if(roaming && driver && (shoreline || [hotelPlace.id,wukangPlaza.id,gardenPlace.id].includes(course.spawn.id))){
    const plaza=course.spawn.id===wukangPlaza.id;
    const garden=course.spawn.id===gardenPlace.id;
    const [x,z]=shoreline?shoreline.center:garden?gardenPlace.center:plaza?wukangPlaza.center:hotelXZ(0,-5.2);
    const heading=shoreline?shoreline.heading:garden?gardenHeading:plaza?plazaHeading:hotelHeading;
    await scene.userData.readyAt?.({x,z,y:.1},race.player.d);
    const hit=driver.surfaces.sample(x,z,shoreline?.level??.45);
    if(hit){
      driver.state='walking';driver.t=1;race.revParked=true;
      race.player.speed=0;
      driver.initialWalkHeading=heading;
      if(garden)driver.initialOrbitY=.48;
      if(shoreline){
        driver.initialOrbitY=shoreline.orbitY??-.47;
        driver.initialOrbitDistance=shoreline.orbitDistance;
      }
      Object.assign(driver.foot,{x,z,y:hit.y,surface:hit.surface,d:hit.s??0,route:hit.road,
        heading,speed:0,boat:null});
      positions(0);
    }
  }
  if (car.aircraft && scenery) {
    callbacks.loading('正在准备低空街景与水面反射…');
    const p = race.player;
    let timeout;
    // A slow optional district download can continue after the race starts.
    const district = await Promise.race([
      scenery.prepareDeparture({x:p.x, y:p.flight.y, z:p.z}, p.d),
      new Promise(resolve => { timeout = setTimeout(resolve, car.armor ? 10000 : 4000, null); }),
    ]);
    clearTimeout(timeout);
    if (district && isCurrent()) {
      const airborneView = camera.clone();
      airborneView.position.y += 40;
      // Use the flight camera's forward sightline. Looking straight down
      // would only warm a few metres of pavement beneath the takeoff point.
      airborneView.lookAt(p.x+28*Math.sin(p.heading),p.flight.y+38,p.z-28*Math.cos(p.heading));
      airborneView.updateMatrixWorld();
      const elevatedFocus={x:p.x,y:p.flight.y+55,z:p.z};
      district.userData.stream?.(p.d,elevatedFocus);
      district.userData.streetLighting?.update(p.d,elevatedFocus);
      district.userData.presentFlightHorizon?.(district,elevatedFocus,null);
      // Run both the screen and water-reflection passes behind the loading
      // screen. Their shader variants and first texture uploads differ.
      district.add(moving);
      try {
        district.updateMatrixWorld();
        district.traverseVisible(o=>{if(o.isLOD && o.autoUpdate)o.update(airborneView);});
        await renderer.compileAsync(district, airborneView);
        if (isCurrent()) renderRiverView(renderer, district, airborneView);
      } catch (error) {
        console.warn('低空街景将于进入街区时渲染', error);
      } finally {
        homeScene.add(moving);
      }
    }
  }
  if (isCurrent()) {
    callbacks.loading('正在准备赛道与车辆材质…');
    // Use the actual starting lights, including the car and nearby street
    // fixtures. The first turn can reveal materials outside the starting view.
    await nextRaceFrame();
    try {
      if (isCurrent()) {
        const crowd=car.armor && scene.getObjectByName('外滩人行道');
        const images=crowd ? flightTextureUploads(renderer).prepare(crowd,isCurrent) : null;
        await Promise.all([renderer.compileAsync(scene,camera),images]);
        if(car.armor && isCurrent()) {
          const takeoff=camera.clone();
          takeoff.position.y+=22;
          renderRiverView(renderer,scene,takeoff);
        }
      }
    } catch (error) {
      console.warn('赛道材质将在首次显示时准备',error);
    }
  }
  if (isCurrent()) {
    hud();
    renderRiverView(renderer, scene, camera);
  }
  return {
    setView: changeView,
    rememberOrbit:view.rememberOrbit,
    restorePresent(orbitCache){
      if(mode!=='pause')return;
      if(orbitCache)view.restoreOrbit(orbitCache);
      host.appendChild(renderer.domElement);
      resize();
      renderRiverView(renderer,scene,camera);
    },
    lineUp(){
      if(mode!=='race'||!airliners.lineUp())return false;
      hud();return true;
    },
    useDoor(latchOnly = false) {
      if (driver?.inTender || (mode !== 'race' && mode !== 'countdown')) return false;
      if(!latchOnly && airliners.interact()){hud();return true}
      if(!driver || airliners.holding || driver.lift)return false;
      const lift=!latchOnly && availableLift(driver);
      if(lift){
        const room=scene.children.find(o=>o.userData.magnoliaCabin);
        const moved=boardLift(driver,lift,room?.userData.magnoliaCabin);
        if(!moved)race.notice('正在准备观景台，请稍后再试');
        hud();return moved;
      }
      const handled = latchOnly ? driver.toggleDoor() : driver.interact();
      if (handled && (driver.holdingCar || driver.state === 'stopping')) selectPilot(null);
      hud();
      return handled;
    },
    drivingMap,
    canUseKit,
    kitState:()=>kit.state(),
    changeKit(action,id) {
      if (mode!=='pause' || !canUseKit()) return null;
      kit.change(action,id); updateGear(); hud(); return kit.state();
    },
    walkAction(action) {
      if (mode!=='race' || !canUseKit()) return false;
      if (action==='punch' && driver.avatar.punch()) {
        if (kit.equipped) kit.change('equip',kit.equipped);
        updateGear(); if(options.cityNpcs)patrol.reactToPunch(driver.foot); hud(); return true;
      }
      if (action==='fire') return fireHeldProp();
      return false;
    },
    testDispatch() {
      if (mode==='pause' && options.cityNpcs && options.policeResponse) {
        const origin=driver?.onFoot ? driver.foot : race.player;
        patrol.reportShot(origin,origin.route ?? drive.active);
      }
    },
    testState() {
      return {...options,density,passengers:traffic.moving.filter(a=>a.car.kind==='passenger').length,patrol:patrol.status(),dogs:dogWalkers.count(),riders:traffic.moving.filter(a=>a.car.kind==='bicycle').length,
        su7:!!su7CameraFactory,visionPilot:pilotMode==='visionPilot',autopilot:pilotMode === 'autopilot', fastAutopilot:pilotMode === 'fastAutopilot', fastTide:tide.fast, night, mapTeleport, keepBarrierSpeed:race.keepBarrierSpeed,
        keepVehicleSpeed:race.keepVehicleSpeed, canDrive:!airliners.holding && (!driver || driver.state === 'driving' && !driver.holdingCar)};
    },
    setTestOption(option, on) {
      if (mode !== 'pause') return;
      if(option==='density' && Object.hasOwn(trafficProfiles,on)){
        density=on;traffic.setDensity(density);save('street-traffic-density',density);return;
      }
      if (Object.hasOwn(options,option)) {
        options[option]=!!on; patrol.setOption(option,!!on); traffic.setOption(option,!!on);
        if(option==='cityNpcs'){
          pedestrians?.setEnabled(!!on);
          scene.userData.refreshCityPedestrians?.();
          show?.setPopulationEnabled(!!on);
          showTraffic=on ? show?.traffic : null;
          otherVehicles=showTraffic ? race.racers.concat(showTraffic.all) : race.racers;
          if(!on){traffic.reset();dogWalkers.reset();patrol.reset();}
          setStreetVehicles(traffic.moving);
          renderRiverView(renderer,scene,camera);
        }
        if(option==='dogWalkers' && !on)dogWalkers.reset();
        save('patrol-options',options);
      }
      switch (option) {
        case 'autopilot':
        case 'fastAutopilot':
        case 'visionPilot':
          if(option==='visionPilot' && !su7CameraFactory)break;
          if(on && !airliners.holding && (!driver || driver.state==='driving' && !driver.holdingCar)){
            if(option==='visionPilot')roofCamera??=su7CameraFactory(renderer,vehicles[0]);
            selectPilot(option);
          } else if(pilotMode===option)selectPilot(null);
          break;
        case 'keepBarrierSpeed': race.keepBarrierSpeed = on; break;
        case 'keepVehicleSpeed': race.keepVehicleSpeed = on; break;
        case 'mapTeleport': mapTeleport = on; break;
        case 'fastTide': tide.fast=on; break;
        case 'night':
          roofCamera?.reset();
          night = on;
          applyTime();
          positions(0);
          renderRiverView(renderer, scene, camera);
          break;
      }
      hud();
    },
    async teleportTo(target, signal) {
      if (!mapTeleport || mode !== 'pause') throw Error('请先开启地图选点传送');
      const site = teleportSite(drive, target, race.racers);
      if (!site) throw Error('落点空间不足，请选择旁边的路段');
      const request = ++teleportRequest;
      const p = site.point;
      try {
        const [ready, garageReady,point] = await Promise.all([
          scenery ? scenery.readyAt(p, site.s, site.road !== course) : scene.userData.readyAt(p,site.s),
          garage.readyAt(p),
          airliners.apronPoint(apronStop(target.id)),
        ]);
        if(point && !scenery && !signal.aborted && request===teleportRequest)await scene.userData.readyAt?.(point,site.s);
        if (request !== teleportRequest || signal.aborted || mode !== 'pause' || !isCurrent()) return;
        if (ready === false || !garageReady) throw Error('落点街区未载入，请重试');
        patrol.reset(); traffic.reset(); dogWalkers.reset(); props?.pause?.();
        airliners.reset();
        vesselPort.reset();
        if(riverTraffic?.ferry){riverTraffic.ferry.dispose();riverTraffic.ferry=null;}
        race.teleportPlayer(site);
        driver?.seatAfterTeleport();
        if(point){
          if(scenery)positions(0);
          if(airliners.startAtApron(point))race.notice('已到达机位 · 靠近客机可登机');
        }
        pilot.reset();
        roofCamera?.reset();
        view.reset();
        for (const s of smoke) s.visible = false;
        smokeClock = 0;
      } finally {
        if (request === teleportRequest && mode !== 'closed' && isCurrent()) {
          positions(0);
          hud();
          renderRiverView(renderer, scene, camera);
        }
      }
    },
    cityPosition: () => finishOrigin ?? cityPosition(),
    setDestination(place) {
      drive.setDestination(place);
      pilot.reset();
      hud();
    },
    start() {
      if (roaming) callbacks.go();
      else callbacks.count(3);
      loop.start();
    },
    pause() {
      if (mode !== 'countdown' && mode !== 'race') return false;
      this.beforePause = mode;
      mode = 'pause';
      roofCamera?.pause();
      race.player.buttonHold = 0;
      airliners.pause();view.pause();
      stop();
      return true;
    },
    resume() {
      if (mode !== 'pause') return;
      mode = this.beforePause;
      roofCamera?.resume();
      if(!airliners.active)view.resume();
      if (mode === 'countdown') callbacks.count(Math.max(1, Math.ceil(count)));
      else callbacks.go();
      loop.start();
    },
    dispose() {
      bgm?.home();
      mode = 'closed';
      stop();
      loop.dispose();
      releaseReflection();
      roofCamera?.dispose();
      drivingMap.dispose();
      if(orbitCache)view.rememberOrbit(orbitCache);
      view.dispose();
      observe.disconnect();
      garage.close();
      signalStream.dispose();
      props?.dispose();
      patrol.dispose(); traffic.dispose(); dogWalkers.dispose();
      scene.remove(moving);
      airliners.dispose();
      crew?.dispose();
      tidalBanks.dispose();
      delete scene.userData.vesselDecks;
      vesselPort.dispose();
      riverTraffic?.ferry?.dispose();
      riverTraffic?.dispose();
      flightWater?.dispose();
      if (flightWater && homeScene.userData.raceWater) homeScene.userData.raceWater.visible = true;
      pedestrians?.dispose();
      show?.dispose();
      if (scenery) scenery.close();
      else scene.userData.close?.();
      vehicles.forEach(releaseCar);
      exitPavement?.dispose();
      skidMarks.dispose();
      flameMat.dispose();
      flareGeo.dispose();
      smokeTex.dispose();
      if (flightShadow) { flightShadow.geometry.dispose(); flightShadow.material.dispose(); }
      smoke.forEach((s) => s.material.dispose());
      vehicles.forEach((v) => {
        const sh = v.children.find(
          (n) => n.isMesh && n.geometry.type === 'PlaneGeometry',
        );
        if (sh) {
          sh.geometry.dispose();
          sh.material.dispose();
        }
      });
      renderer.domElement.remove();
    },
  };
}
