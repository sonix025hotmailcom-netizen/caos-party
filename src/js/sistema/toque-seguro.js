/* ================== TOQUE SEGURO (joystick que no se traba en iPhone/Safari) ==================
   Problema: en Safari de iPhone, si el dedo se queda quieto un ratito (por ejemplo empujando el
   joystick al tope), iOS cree que es un "mantener presionado" (lupa, selección, arrastrar imagen)
   y cancela el toque. El joystick se quedaba sin dedo y no respondía hasta soltar y volver a tocar.
   A veces tampoco llegaba el "soltó el dedo" y el muñeco seguía caminando solo.
   Solución: en pantallas táctiles se usan eventos touch con preventDefault (así iOS no inventa
   gestos), se sigue cada dedo por su identificador y en cada evento se revisa la lista real de
   dedos en pantalla: si un dedo que creíamos activo ya no está, se suelta solo. */
function bindTouch(zone, h) {
  const live = new Set();
  const drop = k => { if (live.delete(k)) h.up(k); };
  const sync = e => { // suelta los dedos que ya no están en la pantalla (por si iOS se comió el touchend)
    const now = new Set([...e.touches].map(t => 't' + t.identifier));
    for (const k of [...live]) if (k[0] === 't' && !now.has(k)) drop(k);
  };
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    const opt = { passive: false };
    zone.addEventListener('touchstart', e => {
      if (e.cancelable) e.preventDefault(); sync(e);
      for (const t of e.changedTouches) { const k = 't' + t.identifier; if (!live.has(k) && h.down(k, t.clientX, t.clientY) !== false) live.add(k); }
    }, opt);
    zone.addEventListener('touchmove', e => {
      if (e.cancelable) e.preventDefault();
      for (const t of e.changedTouches) { const k = 't' + t.identifier; if (live.has(k)) h.move(k, t.clientX, t.clientY); }
    }, opt);
    const end = e => { if (e.cancelable) e.preventDefault(); for (const t of e.changedTouches) drop('t' + t.identifier); sync(e); };
    zone.addEventListener('touchend', end, opt); zone.addEventListener('touchcancel', end, opt);
    // por si el dedo se suelta fuera o el elemento cambió: el documento también revisa
    const docSync = e => { if (!zone.isConnected) return cleanup(); sync(e); };
    const cleanup = () => { document.removeEventListener('touchend', docSync, true); document.removeEventListener('touchcancel', docSync, true); document.removeEventListener('touchstart', docSync, true); };
    document.addEventListener('touchend', docSync, true); document.addEventListener('touchcancel', docSync, true); document.addEventListener('touchstart', docSync, true);
    zone.addEventListener('contextmenu', e => e.preventDefault());
  }
  // mouse / lápiz (compu): pointer events normales; los toques ya van por arriba
  zone.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') return; e.preventDefault();
    const k = 'p' + e.pointerId; if (live.has(k)) return;
    if (h.down(k, e.clientX, e.clientY) !== false) { live.add(k); try { zone.setPointerCapture(e.pointerId); } catch (er) {} }
  });
  zone.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const k = 'p' + e.pointerId; if (live.has(k)) { e.preventDefault(); h.move(k, e.clientX, e.clientY); } });
  const pend = e => { if (e.pointerType !== 'touch') drop('p' + e.pointerId); };
  zone.addEventListener('pointerup', pend); zone.addEventListener('pointercancel', pend); zone.addEventListener('lostpointercapture', pend);
  const all = () => { for (const k of [...live]) drop(k); };
  return { releaseAll: all, live };
}
/* botón de acción: dispara al primer contacto, también con varios dedos a la vez */
function bindPress(btn, fn) {
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) btn.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); if (btn.disabled) return; fn(e); }, { passive: false });
  btn.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; e.preventDefault(); if (btn.disabled) return; fn(e); });
  btn.addEventListener('contextmenu', e => e.preventDefault());
}
/* lienzos de dibujo: los pointer events siguen funcionando igual, pero iOS ya no puede convertir
   el trazo en lupa / selección / scroll y cortarlo a la mitad */
function noGesture(el) {
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  el.addEventListener('touchstart', stop, { passive: false }); el.addEventListener('touchmove', stop, { passive: false });
  el.addEventListener('contextmenu', e => e.preventDefault());
}
/* soltar todo si la app se va a segundo plano o pierde el foco (iOS no avisa el touchend) */
(() => {
  const rel = () => { try { if (window.__padRel) window.__padRel(); } catch (e) {} };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') rel(); });
  window.addEventListener('pagehide', rel); window.addEventListener('blur', rel);
  // Safari ignora user-scalable=no: evita el zoom con dos dedos mientras jugás
  ['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => { if (document.querySelector('.ctrl.joy')) e.preventDefault(); }, { passive: false }));
})();
