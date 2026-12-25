// Gestos sobre la jaula: mimos, coger, arrastrar objetos, barrer, acercar. Un solo punto de entrada para ratón y táctil.
import { P } from './art/scene.js'; import { ITEM } from './data/items.js'; import { ui, sound } from './ui/dom.js';
export function bindInput(app) {
  const cv = app.scene.cv, pts = new Map(); let g = null, lastTap = 0, tapPos = [0, 0], pinch = null;
  const wpos = (e) => { const [x, y] = app.local(e); return [x, y, ...app.scene.screenToWorld(x, y)]; };
  const spotAt = (wx, wy) => app.cage.spots.find((s) => { const q = P(s.x, app.cage.ground(s.x, s.z), s.z); return Math.hypot(q[0] - wx, q[1] - 8 - wy) < 46; });
  const end = (e) => { if (!g) return; clearTimeout(g.hold); const c = app.cage; if (g.k === 'pet') g.a.petEnd(); if (g.k === 'held') { g.a.drop(); app.fact('drop'); } if (g.k === 'item' && c) { c.phys.release(); if (g.body && c.phys.bodies.has(g.body.it.uid)) { c.hoops.fling(g.body, flick(e)); c.hoops.release(g.body); } } if (g.k === 'decor') { app.scene.decor && (app.scene.decor.ok = true); app.game.save(); app.decorPaint?.(); } g = null; };
  /** velocidad del dedo en las últimas décimas, en metros del mundo por segundo; null si se había parado antes de soltar */
  const flick = (e) => { const L = g.tr || [], t1 = e?.timeStamp ?? 0, b = L.at(-1); if (!b || !e || e.type !== 'pointerup' || t1 - b[0] > 70) return null; const a = L.find((q) => b[0] - q[0] <= 95) || L[0], dt = (b[0] - a[0]) / 1000; return dt > 0.012 ? { x: (b[1] - a[1]) / 100 / dt, y: (b[2] - a[2]) / 100 / dt } : null; };
  cv.addEventListener('pointerdown', (e) => {
    app.firstTouch(); app.wake(); if (!app.cage || (app.mode !== 'cage' && app.mode !== 'decor') || e.button > 0) return; try { cv.setPointerCapture(e.pointerId); } catch { /* */ } const [x, y, wx, wy] = wpos(e); pts.set(e.pointerId, [x, y]); if (app.hud.watch) app.hud.peek(); if (app.hud.trayOpen) app.hud.toggleTray(false);
    if (pts.size === 2 && app.mode === 'cage') { end(); const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: app.scene.cam.tz, w: app.scene.screenToWorld((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; app.follow = false; app.roam = 1e9; return; } if (pts.size > 1) return;
    const c = app.cage; g = { id: e.pointerId, x, y, x0: x, y0: y, wx, wy, k: null, mv: 0, t: e.timeStamp };
    if (app.mode === 'decor') { const it = app.scene.hitItem(c, wx, wy); app.scene.decor.uid = it?.uid || null; if (it) { sound('tap'); g.k = 'decor'; g.it = it; g.ox = it.x - wx; g.oy = (it.y ?? ITEM[it.id].y ?? 0) + wy; g.last = it.x; if (ITEM[it.id].mount === 'loose') { const b = c.phys.bodies.get(it.uid); if (b) { g.k = 'item'; g.body = null; take(b, wx, wy); } } } app.decorPaint?.(); return; }
    if (app.tool === 'clean') { g.k = 'sweep'; sweep(wx, wy); return; }
    const q = app.coach?.aim?.(); if (q) { const b = app.scene.boundsOf(c, q), m = 16; if (wx > b[0] - m && wx < b[0] + b[2] + m && wy > b[1] - m && wy < b[1] + b[3] + m) { g.it = q; g.k = 'fixed'; return; } } // en el tutorial manda lo que se está pidiendo, aunque haya alguien delante
    const a = app.scene.hitHamster(c, wx, wy); if (a) { g.k = 'ham'; g.a = a; if (a !== c.actor) app.select(a.uid); const G = g; g.hold = setTimeout(() => { if (g === G && g.k === 'ham' && g.mv < 10) { g.k = 'held'; a.grab(g.wx, g.wy); app.vib(14); } }, 420); return; }
    const it = app.scene.hitItem(c, wx, wy); if (it) { g.it = it; const b = ITEM[it.id].mount === 'loose' && c.phys.bodies.get(it.uid); if (b) { g.k = 'loose'; g.body = b; } else g.k = 'fixed'; return; } g.k = 'empty';
  });
  /** coge un objeto por el punto que se está tocando */
  const take = (b, wx, wy) => { const c = app.cage, [x, y] = c.phys.pos(b); c.hoops.grabbed(b); c.phys.grab(b, x, y); g.dx = x - wx; g.dy = y - wy; };
  const follow = (wx, wy) => { const c = app.cage; if (g.k === 'held') g.a.drag(wx, wy + 40); else if (g.k === 'item') c.phys.drag(wx + (g.dx || 0), wy + (g.dy || 0)); };
  /** llevando algo hasta el borde de la pantalla, la cámara avanza con ello */
  app.edge = (dt) => { if (!g || !['held', 'item', 'decor'].includes(g.k) || app.scene.cam.tz < 1.03) return; const m = 58 * app.unit, d = g.x < m ? -(1 - g.x / m) : g.x > app.vw - m ? 1 - (app.vw - g.x) / m : 0; app.roam = Math.max(app.roam || 0, 4); if (!d) return; const cam = app.scene.cam; app.scene.zoomTo(cam.tx + d * 900 * dt, cam.ty, cam.tz); const w = app.scene.screenToWorld(g.x, g.y); g.wx = w[0]; g.wy = w[1]; if (g.k === 'decor') decor(w[0], w[1]); else follow(w[0], w[1]); };
  const sweep = (wx, wy) => { const z = Math.max(0, Math.min(0.9, (-wy - 60) / 260)); const n = app.cage.sweep(Math.max(40, Math.min(app.cage.W - 40, wx)), z); const t = performance.now(); if (t - (sweep.t || 0) > 210) { sweep.t = t; sound('sweep'); } if (n) app.fact('clean'); app.brush = { x: wx, y: wy, t: 0.25 }; };
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) { if (e.pointerType === 'mouse') { app.wake(true); } return; } const [x, y, wx, wy] = wpos(e); pts.set(e.pointerId, [x, y]); app.wake(true); const c = app.cage; if (!c) return;
    if (pinch && pts.size >= 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); app.roam = 1e9; app.scene.zoomTo(pinch.w[0], pinch.w[1], pinch.z * d / pinch.d); return; }
    if (!g || g.id !== e.pointerId) return; const dd = Math.hypot(x - g.x, y - g.y); g.mv += dd; const far = Math.hypot(x - g.x0, y - g.y0) > 9; g.x = x; g.y = y; const pwx = g.wx, pwy = g.wy; g.wx = wx; g.wy = wy;
    if (g.k === 'ham' && far) { clearTimeout(g.hold); g.k = 'pet'; g.pt = 0; } if (g.k === 'pet') { if (app.scene.hitHamster(c, wx, wy) === g.a) { g.a.pet(dd / app.unit / 9, wx); g.pt += dd / app.unit; if (g.pt > 190) { g.pt = -1e9; app.fact('pet'); app.vib(8); } } }
    else if (g.k === 'loose' && far) { g.k = 'item'; take(g.body, pwx, pwy); } else if (g.k === 'sweep') sweep(wx, wy); else if ((g.k === 'empty' || g.k === 'fixed') && app.scene.cam.tz > 1.02 && far) { g.k = 'pan'; app.follow = false; app.roam = 1e9; }
    if (g.k === 'item') { (g.tr ||= []).push([e.timeStamp, wx, wy]); if (g.tr.length > 24) g.tr.shift(); } follow(wx, wy);
    if (g.k === 'pan') { const cam = app.scene.cam; app.scene.zoomTo(cam.tx - (wx - pwx), cam.ty - (wy - pwy), cam.tz); const w2 = app.scene.screenToWorld(x, y); g.wx = w2[0]; g.wy = w2[1]; }
    if (g.k === 'decor') decor(wx, wy);
  });
  const decor = (wx, wy) => { const c = app.cage; { const it = g.it, d = ITEM[it.id]; const nx = wx + g.ox; const ny = d.mount === 'wall' && d.cat !== 'bebedero' ? Math.max(260, Math.min(c.H - 120, g.oy - wy)) : it.y; const oy = it.y; it.y = ny; if (c.fits(it, nx)) { it.x = nx; app.scene.decor.ok = true; c.rebuild(); } else { it.y = c.fits(it, it.x) ? ny : oy; app.scene.decor.ok = Math.abs(nx - it.x) < 30; } }
  };
  const up = (e) => {
    pts.delete(e.pointerId); if (pinch) { if (pts.size < 2) { pinch = null; const s = app.scene; if (Math.abs(s.cam.tz - s.rest) < 0.07 || (s.rest <= 1 && s.cam.tz < 1.08)) app.zoomOut(true); } return; } if (!g || g.id !== e.pointerId) return; const c = app.cage, G = g, tap = G.mv < 12 && e.timeStamp - G.t < 380 && e.type === 'pointerup';
    if (tap && c && app.mode === 'cage' && G.k !== 'sweep') { const n = e.timeStamp; const dbl = n - lastTap < 330 && Math.hypot(G.x - tapPos[0], G.y - tapPos[1]) < 44; lastTap = dbl ? 0 : n; tapPos = [G.x, G.y];
      if (dbl && ['ham', 'empty', 'fixed'].includes(G.k)) { if (app.zoomed) app.zoomOut(); else { app.follow = G.k === 'ham'; app.roam = 1e9; app.scene.zoomTo(G.wx, G.wy, 2 * app.scene.rest); sound('open'); } }
      else if (G.k === 'ham') { G.a.pet(1.2, G.wx); setTimeout(() => G.a.petEnd(), 500); sound('soft'); } else { const s = spotAt(G.wx, G.wy); if (s) { c.sweep(s.x, s.z); app.fact('clean'); } else if (G.it) { const r = c.touch(G.it); app.vib(6); if (r === 'food') app.feed(ITEM[G.it.id].cat === 'comedero' ? G.it : null); else if (r === 'water') app.water(ITEM[G.it.id].cat === 'bebedero' ? G.it : null); else app.fact('toy'); } } }
    end(e);
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  cv.addEventListener('wheel', (e) => { e.preventDefault(); if (app.mode !== 'cage') return; app.wake(); const [, , wx, wy] = wpos(e); const z = app.scene.cam.tz * Math.exp(-e.deltaY * 0.0016); app.follow = false; app.roam = 1e9; app.scene.zoomTo(wx + (app.scene.cam.tx - wx) * 0.8, wy + (app.scene.cam.ty - wy) * 0.8, z); }, { passive: false });
  addEventListener('blur', () => { end(); pts.clear(); pinch = null; Object.assign(app.tilt.keys, { l: 0, r: 0, u: 0, d: 0 }); });
  // solo en el modo oculto de prueba: flechas para inclinar y espacio para sacudir
  const K = { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'u', w: 'u', W: 'u' };
  addEventListener('keydown', (e) => { if (/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; } app.firstTouch(); if (e.key === 'Escape') { if (!app.back() && app.mode === 'cage') app.menu(); return; } if (!app.dev || ui.open || app.mode !== 'cage') return; if (K[e.key]) { app.tilt.keys[K[e.key]] = 1; app.wake(); app.keyTilt = (app.keyTilt || 0) + 1; e.preventDefault(); } if (e.key === ' ' && !e.repeat && e.target.tagName !== 'BUTTON') { app.tilt.bump(0.8); app.wake(); e.preventDefault(); } });
  addEventListener('keyup', (e) => { if (K[e.key]) app.tilt.keys[K[e.key]] = 0; });
  // listas en pantalla girada por CSS: el desplazamiento nativo no sabe de giros
  let sc = null; app.root.addEventListener('pointerdown', (e) => { if (!app.rot || e.pointerType === 'mouse') return; const el = e.target.closest?.('.scroll, .strip'); if (!el || e.target.closest('input')) return; const [x, y] = app.local(e); sc = { el, x, y, id: e.pointerId, l: el.scrollLeft, t: el.scrollTop, v: 0, m: 0, h: el.classList.contains('strip') }; }, true);
  addEventListener('pointermove', (e) => { if (!sc || sc.id !== e.pointerId) return; const [x, y] = app.local(e); if (sc.h) { sc.v = sc.x0 !== undefined ? sc.x0 - x : 0; sc.x0 = x; sc.el.scrollLeft = sc.l + sc.x - x; sc.m = Math.abs(x - sc.x); } else { sc.v = sc.y0 !== undefined ? sc.y0 - y : 0; sc.y0 = y; sc.el.scrollTop = sc.t + sc.y - y; sc.m = Math.abs(y - sc.y); } });
  addEventListener('pointerup', (e) => { if (!sc || sc.id !== e.pointerId) return; const s = sc; sc = null; if (s.m > 10) { const no = (q) => { q.stopPropagation(); q.preventDefault(); }; app.root.addEventListener('click', no, true); setTimeout(() => app.root.removeEventListener('click', no, true), 60); const go = () => { s.v *= 0.94; if (Math.abs(s.v) < 0.4) return; s.h ? (s.el.scrollLeft += s.v) : (s.el.scrollTop += s.v); requestAnimationFrame(go); }; go(); } });
}
