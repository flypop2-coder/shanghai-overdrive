import sections from '../tools/surveys/ground-road-joins.json' with {type:'json'};

export const streetJoins = way => sections[way];
export const streetJoinKey = ([x,z]) => Math.round(x*10)+','+Math.round(z*10);

export function localJoinWidths(way,xy,stations,width) {
  const joins=sections[way];
  if(!joins)return null;
  const spans=[];
  for(let i=0;i<stations.length;i++) {
    const end=joins[streetJoinKey([xy[i*2],xy[i*2+1]])];
    if(!end || Math.abs(end[2]/10-width)<=.06)continue;
    const before=i ? Math.min(8,(stations[i]-stations[i-1])*.4) : 0;
    const after=i+1<stations.length ? Math.min(8,(stations[i+1]-stations[i])*.4) : 0;
    spans.push([stations[i],end[2]/10,before,after]);
  }
  return spans.length ? spans : null;
}
export function widthAlongStreet(spans,s,width) {
  for(const [at,target,before,after] of spans){
    if(s===at)return target;
    if(s<at && s>at-before)return width+(target-width)*(1-(at-s)/before);
    if(s>at && s<at+after)return width+(target-width)*(1-(s-at)/after);
  }
  return width;
}
