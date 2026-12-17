import survey from '../tools/surveys/nanjing-frontages.json' with {type:'json'};

export const nanjingFrontages = survey.buildings;
const materials = new Map([
  [51317372, {material:'glass',occupancy:'retail',levels:10}],
  [524255216, {material:'glass',occupancy:'hotel'}],
  [524255217, {material:'glass',occupancy:'hotel'}],
  [524255218, {material:'glass',occupancy:'hotel',levels:60}],
  [494086374, {material:'stone',occupancy:'retail',levels:7,wall:'#d5cfc4'}],
  [553786164, {material:'glass',occupancy:'retail'}],
  [1196661446, {material:'stone',occupancy:'retail'}],
  [1196661452, {material:'glass',occupancy:'retail'}],
  [1196661453, {material:'stone',occupancy:'retail',levels:3}],
  [1576980405, {occupancy:'retail'}],
]);
for (const record of nanjingFrontages) {
  if (record.specialModel || record.kind !== 'frontage') continue;
  const tags = {...(record.levels ? {levels:record.levels} : {}),
    ...(record.use ? {use:record.use} : {}),...materials.get(record.id)};
  if (Object.keys(tags).length) materials.set(record.id,tags);
}
export function nanjingBuildingTags(id) {
  return materials.get(id);
}
export function nanjingBuildingRow(row) {
  // The OSM parent carries the *tip* height of the whole complex. Its large
  // envelope is only the ten-storey podium; the tower has three mapped parts.
  let top=row[0];
  if(row[5]===51317372) top=48.43;
  // The older shells at Fujian Road predate the refit. Three visible floor
  // bands below the roof display provide a scale for the corner; 546 has a
  // documented 16 m screen over its entrance. Keep a newer, taller shell.
  if(row[5]===1196661452) top=Math.max(top,19.6);
  if(row[5]===1196661453) top=Math.max(top,12.6);
  if (top===row[0]) return row;
  const corrected=row.slice();
  corrected[0]=top;
  return corrected;
}
