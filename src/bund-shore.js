import { createBankSampler } from './shore-index.js';
import survey from './bund-shoreline.json' with {type:'json'};
import deck from './bund-promenade-layout.json' with {type:'json'};
const {bank,widthProfile,crest}=deck;

export const sampleBundShore = createBankSampler(
  survey.paths.map(([id,points,widths])=>[survey.rivers[id],points,widths]),350);

// The crest over the car park descends to the original southern promenade.
export function southBundDeckHeight(bankZ) {
  const t=Math.max(0,Math.min(1,(bankZ-crest.southStartZ)/(crest.southEndZ-crest.southStartZ)));
  return crest.mainLevel+(crest.southLevel-crest.mainLevel)*t;
}
export function southBundDeckGrade(bankZ) {
  return bankZ>crest.southStartZ && bankZ<crest.southEndZ
    ? (crest.southLevel-crest.mainLevel)/(crest.southEndZ-crest.southStartZ) : 0;
}

// Geometry is sampled in the same metre frame as the streamed GLB. The
// shore-normal at a corner blends both adjacent bearings, as in the exporter.
const bearings=bank.map((point,i)=>{
  const a=bank[Math.max(0,i-1)], b=bank[Math.min(bank.length-1,i+1)];
  const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
  return [dz/length,-dx/length];
});
export const bundDeckLimits=[bank[0][1],bank.at(-1)[1]];

export function bundDeckSection(z) {
  if (z<bundDeckLimits[0] || z>bundDeckLimits[1]) return null;
  const i=bank.findIndex((p,j)=>j>0 && p[1]>=z);
  const a=bank[i-1], b=bank[i], t=(z-a[1])/(b[1]-a[1]);
  const nx=bearings[i-1][0]*(1-t)+bearings[i][0]*t, nz=bearings[i-1][1]*(1-t)+bearings[i][1]*t;
  const norm=Math.hypot(nx,nz), x=a[0]+t*(b[0]-a[0]);
  const j=widthProfile.findIndex((p,k)=>k>0 && p[0]>=z);
  const [za,wa]=widthProfile[j-1], [zb,wb]=widthProfile[j];
  const width=wa+(wb-wa)*(z-za)/(zb-za);
  const top=southBundDeckHeight(z);
  return {z,width,top,at:(u,y)=>[x+u*nx/norm,y,z+u*nz/norm]};
}
