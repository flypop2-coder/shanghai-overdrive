import schedules from './lujiazui-storeys.json' with { type: 'json' };

// Each knot is [height above grade in metres, cumulative above-ground
// storeys]. Use the same datum on all parts, including elevated bridges.
// The last knot is the top of the occupied facade, not the antenna height.
const byPart = new Map();
for (const schedule of Object.values(schedules))
  for (const id of schedule.ids) byPart.set(id, schedule.bands);

export const storeyBands = id => byPart.get(id);
export const ifcOfficeFloors = schedules['ifc-s'].bands.at(-1)[1] - schedules['ifc-s'].hotelFloors;

export function floorCoordinate(bands, y) {
  let bottom = 0, offset = 0;
  for (const [top, end] of bands) {
    if (y <= top) return offset + (end - offset) * ((y - bottom) / (top - bottom));
    bottom = top;
    offset = end;
  }
  return offset;
}
