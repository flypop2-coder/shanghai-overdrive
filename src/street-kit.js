// The loadout survives a return to the garage. Condition belongs to this drive.
export function createStreetKit(items, saved, persist) {
  const allowed=new Set(items.map(item=>item.id));
  const packed=new Set(Array.isArray(saved?.packed) ? saved.packed.filter(id=>allowed.has(id)) : allowed);
  let equipped=packed.has(saved?.equipped) ? saved.equipped : null;
  let kits=Number.isInteger(saved?.kits) ? Math.max(0,Math.min(3,saved.kits)) : 2;
  let health=100;
  function save() { persist({packed:[...packed],equipped,kits}); }
  return {
    get equipped() { return equipped; },
    state() { return {items,packed:[...packed],equipped,kits,health}; },
    impact(count) { health=Math.max(1,health-12*count); },
    change(action,id) {
      if (action==='heal' && kits>0 && health<100) {
        kits--; health=Math.min(100,health+45);
      } else if (action==='stock' && kits<3) {
        kits++;
      } else if (action==='equip' && packed.has(id)) {
        equipped=equipped===id ? null : id;
      } else if (action==='pack' && allowed.has(id)) {
        if (packed.has(id)) {
          packed.delete(id);
          if (equipped===id) equipped=null;
        } else packed.add(id);
      } else return false;
      save();
      return true;
    },
  };
}
