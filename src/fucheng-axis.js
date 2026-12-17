import {surveyAxis} from './survey-axis.js';
import survey from '../tools/surveys/district-junction-index.json' with {type:'json'};
import {districtStreetSection,streetWidthAt} from './district-road-sections.js';

// One continuous surveyed axis for each original way, including segments
// spanning multiple tiles and multiple graph edges. Positive d is on the
// driver's right in the original direction. Use miters at the vertices.
const axes=new Map();
export function bankAxis(way){
  if(axes.has(way))return axes.get(way);
  const axis=surveyAxis(way,survey.roads[way][0]);
  const section=districtStreetSection(way);
  axis.half=along=>streetWidthAt(way,axis.at(along),section.width)*.5;
  axes.set(way,axis);
  return axis;
}

export const huayuanStation=bankAxis(1211164737).closest(-12.2,-1031.7).s;

// The kerb moves out into a long coach bay on the river side. Return it
// before the Dongchang ferry crossing, leaving a boarding apron in between.
export function coachBay(s){
  return Math.max(0,Math.min(1,(s-64)/14,(185-s)/12))*3.31;
}
