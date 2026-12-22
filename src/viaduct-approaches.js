// Lateral correction in metres along the source way's positive normal.
// These are the adjoining decks, never the navigable course itself. Keep
// matching offsets across consecutive ways and fade out before a fork.
const offsets={
  // Yan'an opposite carriageway, alongside the Shimen interchange.
  513082641:[[866,0],[917,2.15],[953,5.65],[981,8.25],[1008,7.85],[1052,6.1],[1100,3.6],[1146,0]],
  // North-south mainline above the descending Luban Rd exit.
  1231065651:[[766,0],[838,-4.1],[887,-4.2],[909,-4.65],[962,0]],
  1231065645:[[0,0],[38,-2.7],[56,-4.9],[100,-4.45],[193,-3.96],[256,0]],
  // Chengdu North Rd and Pudong South Rd slip roads.
  538432096:[[0,0],[10,-1.43],[22,-1.84],[44,-1.57],[57.8,-1.58]],
  538432097:[[0,-1.58],[20,-1.58],[55,0]],
  439447792:[[52,0],[104,-1.5],[124,-1.7],[141,-1.65],[175,0]],
  48687168:[[131,0],[183,-1.86],[239.5,-1.93]],
  439447795:[[0,-1.93],[24,-1.95],[71,0]],
};
export const approachCuts=way=>offsets[way]?.map(([s])=>s)??[];
export function approachOffset(way,s){
  const rows=offsets[way];
  if(!rows)return 0;
  for(let i=1;i<rows.length;i++){
    const [a,u]=rows[i-1],[b,v]=rows[i];
    if(s<=b)return u+(v-u)*Math.max(0,(s-a)/(b-a));
  }
  return rows.at(-1)[1];
}

// At the toe of a ramp the hard shoulder ends before the painted gore.
// Retain the full running lanes, including on the two-lane slips.
const shortShoulders=new Set([
  68574206,509524226,1073926479,178583159,538432096,48686693,975216734,
  513087670,48687168,975216743,439447763,1073926482,604428821,439447792,
  178583146,39752599,178489247,439447768,975216740,538432100,439447766,
  48686697,48686766,178699049,178702260,
]);
export function approachSection(way,section){
  if(!shortShoulders.has(way))return section;
  const width=section.width-section.leftMargin-section.rightMargin+.6;
  return {...section,width,left:-width/2,right:width/2,leftMargin:.3,rightMargin:.3};
}
