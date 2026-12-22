// Ground-level checks at the Henan Rd turn and the Beijing East Rd approach.
// Offsets move the full road cross-section between the frontage and intersection.
// Stations and the two network endpoints stay on the original navigation graph.
const connectors = {
  // Separate the Shimen ramp from the mainline girder before it rises
  // through the main deck. Both ends of the long merge stay registered.
  'yanan-stonegate':[[260,0,0],[314,-.01,-2.7],[352,.04,-2.8],[378,.06,-2.02],[418,0,0]],
  // Fan out the elevated and street axes at the East Yan'an fork.
  'yanan-east':[[0,0,0],[10,1.42,1.15],[20,1.98,1.92],[48,1.53,2.12],[87,0,0]],
  // East side of the park. Ease the Xinjian approach into its own pair
  // of lanes between the two open cuts. Both portals remain fixed.
  'xinjian-hongkou': [[0,0,0],[24,.51,-.21],[64,.62,-.24],[102,.54,-.23],
    [124,.79,-.39],[143,1.21,-.65],[180,1.45,-.74],[202,1.29,-.57],[218,.45,-.15],[231,0,0]],
  'huaihai-east': [[198.69,0,0],[216,-.60,-.89],[240,-.54,-.84],[278,0,0],[441,0,0],[507,0,4.85],[537,0,4.85],[603,0,0]],
  'zhejiang-bridge': [[369,0,0],[384,.34,1.13],[392,.3,1.12],[411,0,0],
    // Keep the surface through lanes west of the elevated entrance.
    [1500,0,0],[1519,-.82,.11],[1533,-2.35,.34],[1600,-2.25,.34],[1656,0,0]],
};
const airportBank=[[5349,0],[5373,1.65],[5445,1.65],[5460,2.3],[5469,2.3],[5487,1.85],[5538,1.85],[5565,0]];

function section(rows,s) {
  if (!rows || s<rows[0][0] || s>rows.at(-1)[0]) return null;
  let i=1;
  while (s>rows[i][0]) i++;
  const a=rows[i-1],b=rows[i];
  return [a,b,(s-a[0])/(b[0]-a[0])];
}
export function registerConnectorPoint(id,s,p) {
  const span=section(connectors[id],s);
  if (!span) return;
  const [a,b,t]=span;
  p.x+=a[1]+(b[1]-a[1])*t;
  p.z+=a[2]+(b[2]-a[2])*t;
}
// On the airport approach the return carriageway runs alongside Haitiansan Rd
// station. Preserve all running lanes and place the outer kerb below the roof edge.
export function stationBankOffset(id,s) {
  if (id!=='pudong-airport') return 0;
  const span=section(airportBank,s);
  if (!span) return 0;
  const [a,b,t]=span;
  return a[1]+(b[1]-a[1])*t;
}

// Both Puxi viaducts are drawn from the surveyed link, up to the edge of
// the separate bridge model. The axes close to 11.1 m apart there. End
// the auxiliary lanes before that joint, rather than inside the first
// ten centimetres of the bridge. Keep the outside lanes at full width.
const lupuApproaches={
  'lupu-eastbound':[
    [421.163,-7.425,7.425,4],[490,-7.425,7.425,4],
    [600,-6.15,7.425,4],[662,-5.56,7.425,3],
    [713,-4.91,6.35,3],[746,-4.43,5.41,2],[780.551,-3.975,3.975,2],
  ],
  'lupu-westbound':[
    [8802.596,-6.37,7.425,4],[8940,-6.40,7.425,4],
    [9010,-6.65,7.425,4],[9130,-7.425,7.425,4],
  ],
};
export function approachProfile(data){
  const rows=lupuApproaches[data.id],profile=data.carriageway;
  if(!rows || !profile?.rows)return data;
  const keep=profile.rows.filter(([s])=>s<rows[0][0] || s>rows.at(-1)[0]);
  const controls=rows.map(([s,l,r,n])=>[s,l,r,n,0,.24,.24,0]);
  return {...data,carriageway:{...profile,rows:[...keep,...controls].sort((a,b)=>a[0]-b[0])}};
}
