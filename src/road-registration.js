// Ground-level checks at the Henan Rd turn and the Beijing East Rd approach.
// Offsets move the full road cross-section between the frontage and intersection.
// Stations and the two network endpoints stay on the original navigation graph.
const connectors = {
  // East side of the park. Ease the Xinjian approach into its own pair
  // of lanes between the two open cuts. Both portals remain fixed.
  'xinjian-hongkou': [[0,0,0],[24,.51,-.21],[64,.62,-.24],[102,.54,-.23],
    [124,.79,-.39],[143,1.21,-.65],[180,1.45,-.74],[202,1.29,-.57],[218,.45,-.15],[231,0,0]],
  'huaihai-east': [[441,0,0],[507,0,4.85],[537,0,4.85],[603,0,0]],
  'zhejiang-bridge': [[369,0,0],[384,.34,1.13],[392,.3,1.12],[411,0,0]],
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
