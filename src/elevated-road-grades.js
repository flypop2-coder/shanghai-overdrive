// Decimetre chainage on the same original OSM way axis as elevated-road-sections.
// Heights are centimetres above the game datum. A clipped or reversed fragment
// uses exactly the same profile as the uncut way in the neighbouring map tile.
import grades from '../tools/surveys/elevated-road-grades.json' with {type:'json'};
import districtDecks from '../tools/surveys/district-bridge-decks.json' with {type:'json'};

const gradeFor = way => grades[way] ?? districtDecks.ways[way]?.[0];
export const hasDeckGrade = way => gradeFor(way) != null;
const approaches=new Set(districtDecks.groundApproaches ?? []);
export const isGroundApproach=way=>approaches.has(way);

export function deckHeight(way, s) {
  const profile=gradeFor(way);
  if (profile == null) return undefined;
  if (typeof profile==='number') return profile/100;
  const station=s*10;
  let lo=0, hi=profile.length/2;
  while (lo+1<hi) {
    const mid=(lo+hi)>>>1;
    if (profile[mid*2]<=station) lo=mid;
    else hi=mid;
  }
  const n=lo*2, y=profile[n+1];
  if (n+2>=profile.length) return y/100;
  const t=Math.max(0,Math.min(1,(station-profile[n])/Math.max(1,profile[n+2]-profile[n])));
  return (y+(profile[n+3]-y)*t)/100;
}

export function deckGradeBreaks(way) {
  const profile=gradeFor(way);
  const result=[];
  if (Array.isArray(profile))
    for (let i=2;i<profile.length-2;i+=2) result.push(profile[i]/10);
  return result;
}
