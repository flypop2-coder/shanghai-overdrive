// Keep keyboard focus on the operated item when its availability changes.
export function bindBackpack(dialog, perform, close) {
  const list=dialog.querySelector('[data-kit-items]');
  function button(action,id,label,disabled=false) {
    const b=document.createElement('button');
    b.type='button'; b.dataset.kitAction=action; b.dataset.item=id;
    b.textContent=label; b.disabled=disabled;
    return b;
  }
  function render(state) {
    const focus=document.activeElement?.dataset;
    const rows=state.items.map(item=>{
      const row=document.createElement('div'), label=document.createElement('div');
      row.className='kit-item';
      const name=document.createElement('strong'), category=document.createElement('small');
      name.textContent=item.name; category.textContent=item.category;
      label.append(category,name);
      const has=state.packed.includes(item.id), selected=state.equipped===item.id;
      const equip=button('equip',item.id,selected?'收起':'装备',!has);
      equip.setAttribute('aria-pressed',String(selected));
      const thumb=document.createElement('img');
      thumb.src=item.image; thumb.alt=''; thumb.width=72; thumb.height=46;
      row.append(thumb,label,equip,button('pack',item.id,has?'移出':'装入'));
      return row;
    });
    list.replaceChildren(...rows);
    dialog.querySelector('[data-kit-health]').textContent='体力 '+state.health+' / 100';
    dialog.querySelector('[data-kit-count]').textContent='急救包 × '+state.kits;
    dialog.querySelector('[data-kit-action="heal"]').disabled=state.health===100 || !state.kits;
    dialog.querySelector('[data-kit-action="stock"]').disabled=state.kits>=3;
    if (focus?.item && focus.kitAction) list.querySelector('[data-item="'+focus.item+'"][data-kit-action="'+focus.kitAction+'"]:not(:disabled)')?.focus({preventScroll:true});
  }
  dialog.addEventListener('click',e=>{
    if(e.target.closest('[data-kit-close]')) return close();
    const b=e.target.closest('[data-kit-action]');
    if (b) { const state=perform(b.dataset.kitAction,b.dataset.item); if(state) render(state); }
  });
  dialog.addEventListener('keydown',e=>{
    if (e.code==='KeyB' && !e.repeat) {e.preventDefault();e.stopPropagation();close();}
  });
  return render;
}
