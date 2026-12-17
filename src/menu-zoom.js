// A factor below one moves closer. Wheel events can use pixels, lines, or pages.
export function wheelZoomFactor(event,height) {
  const units=event.deltaMode===1 ? 16 : event.deltaMode===2 ? height : 1;
  const gain=event.ctrlKey || event.metaKey ? .008 : .0015;
  return Math.exp(Math.max(-.45,Math.min(.45,event.deltaY*units*gain)));
}

export function bindMenuZoom(shell,currentViewer) {
  const doc=shell.ownerDocument, win=doc.defaultView;
  const active=e=>!shell.hidden && !shell.inert && (shell.contains(e.target) ||
    ((e.target===doc || e.target===doc.body || e.target===doc.documentElement) && !doc.querySelector('dialog[open]')));
  const capture={capture:true,passive:false};
  let fingers=0, span=0, nativeScale=0;
  const zoom=factor=>currentViewer()?.zoom(factor);

  // Some desktop browsers dispatch trackpad pinches as modified wheel events.
  // Take them before the local orbit handler so a single pinch changes the lens once.
  doc.addEventListener('wheel',e=>{
    if (!(e.ctrlKey || e.metaKey || nativeScale) || !active(e)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!nativeScale && !fingers) zoom(wheelZoomFactor(e,shell.clientHeight));
  },capture);

  doc.addEventListener('keydown',e=>{
    if (!(e.ctrlKey || e.metaKey) || e.altKey || !active(e)) return;
    if (!['+','=','-','0'].includes(e.key)) return;
    e.preventDefault();
    if (e.key==='0') currentViewer()?.resetZoom();
    else zoom(e.key==='-' ? 1.25 : .8);
  },capture);

  // On a model canvas Pointer Events (or OrbitControls) already own two fingers.
  // On a menu or toolbar two fingers can still frame the model, while one scrolls.
  const updateTouches=e=>{
    fingers=e.touches.length;
    if (fingers!==2) { span=0; return; }
    const a=e.touches[0], b=e.touches[1];
    if (a.target===b.target && a.target.tagName==='CANVAS') { span=0; return; }
    if (e.cancelable) e.preventDefault();
    const next=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    if (span>2 && next>2 && e.type==='touchmove') zoom(span/next);
    span=next;
  };
  for (const type of ['touchstart','touchmove','touchend','touchcancel'])
    shell.addEventListener(type,updateTouches,{passive:false});

  // Safari trackpads expose cumulative GestureEvent.scale instead of pointer pairs.
  for (const type of ['gesturestart','gesturechange','gestureend'])
    doc.addEventListener(type,e=>{
      if (!active(e)) { nativeScale=0; return; }
      e.preventDefault();
      if (type==='gestureend') { nativeScale=0; return; }
      const scale=e.scale;
      if (!(scale>0 && Number.isFinite(scale))) return;
      if (!fingers && nativeScale && type==='gesturechange') zoom(nativeScale/scale);
      nativeScale=scale;
    },capture);
  function reset() { fingers=span=nativeScale=0; }
  win.addEventListener('blur',reset);
  doc.addEventListener('visibilitychange',reset);
  return reset;
}
