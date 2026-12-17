import { cars } from './ui.js';
import { routeIds } from './campaign.js';

export const maxOpponents = 21;
export const practiceCars = cars.filter(car => !car.aircraft && !car.twoWheeler);

// Each driver uses a fraction of their chosen car's top speed, launch
// acceleration and available corner speed. Values are independent of grid slot.
export const practiceDrivers = [
  {id:'lin', name:'林悦', level:'入门', speed:.48, launch:.50, corner:.64},
  {id:'chen', name:'陈帆', level:'业余', speed:.61, launch:.64, corner:.76},
  {id:'xu', name:'徐宁', level:'进阶', speed:.72, launch:.76, corner:.86},
  {id:'shen', name:'沈澈', level:'资深', speed:.83, launch:.86, corner:.95},
  {id:'lu', name:'陆遥', level:'职业', speed:.93, launch:.95, corner:1.03},
  {id:'gu', name:'顾凌', level:'冠军', speed:1, launch:1, corner:1.12},
  {id:'qiu', name:'邱言', level:'入门', speed:.51, launch:.54, corner:.66},
  {id:'xia', name:'夏沐', level:'入门', speed:.54, launch:.56, corner:.70},
  {id:'zhao', name:'赵桐', level:'业余', speed:.57, launch:.61, corner:.72},
  {id:'cheng', name:'程越', level:'业余', speed:.64, launch:.65, corner:.78},
  {id:'song', name:'宋苒', level:'业余', speed:.66, launch:.68, corner:.80},
  {id:'gao', name:'高航', level:'进阶', speed:.68, launch:.73, corner:.82},
  {id:'zhou', name:'周衡', level:'进阶', speed:.74, launch:.79, corner:.87},
  {id:'wu', name:'吴祺', level:'进阶', speed:.77, launch:.80, corner:.89},
  {id:'ye', name:'叶青', level:'资深', speed:.79, launch:.83, corner:.91},
  {id:'deng', name:'邓屿', level:'资深', speed:.81, launch:.87, corner:.93},
  {id:'he', name:'何霁', level:'资深', speed:.85, launch:.89, corner:.97},
  {id:'jiang', name:'江帆', level:'职业', speed:.87, launch:.91, corner:.99},
  {id:'qin', name:'秦岚', level:'职业', speed:.90, launch:.93, corner:1.01},
  {id:'tang', name:'唐砚', level:'冠军', speed:.95, launch:.97, corner:1.06},
  {id:'yu', name:'俞朗', level:'冠军', speed:.98, launch:.99, corner:1.09},
];

const raceKits = [
  {gender:'female',outfit:'sport',helmet:'white'},
  {gender:'male',outfit:'street',helmet:'black'},
  {gender:'female',outfit:'racing',helmet:'red'},
  {gender:'male',outfit:'sport',helmet:'white'},
];
const defaultCars = ['gt3','812','sf90','revuelto'];
export function practiceSetup(raw = {}) {
  const count = Number.isInteger(raw?.count) ? Math.max(0,Math.min(maxOpponents,raw.count)) : 3;
  const routeId = routeIds.includes(raw?.routeId) ? raw.routeId : 'shanghai-circuit';
  // Keep the reserve slots. Shrinking and expanding a field preserves edits.
  const slots = Array.from({length:maxOpponents}, (_,i) => {
    const saved = raw?.slots?.[i];
    return {
      car: practiceCars.some(car=>car.id===saved?.car) ? saved.car : defaultCars[i % defaultCars.length],
      driver: practiceDrivers.some(driver=>driver.id===saved?.driver) ? saved.driver : practiceDrivers[(i+1)%practiceDrivers.length].id,
    };
  });
  return {routeId,count,slots};
}

export function practiceGrid(player, setup) {
  return [player,...setup.slots.slice(0,setup.count).map((slot,i)=>{
    const car = practiceCars.find(c=>c.id===slot.car);
    const driver = practiceDrivers.find(d=>d.id===slot.driver);
    return {...car, entrantId:'practice-'+(i+1), driver, appearance:raceKits[practiceDrivers.indexOf(driver)%raceKits.length], rival:{
      speed:car.top*driver.speed,
      acceleration:((car.accelTo ?? 100)/(3.6*car.accel))*driver.launch,
      corner:Math.sqrt(car.grip/91)*driver.corner,
    }};
  })];
}
