// Modo decorar: se colocan y se mueven los objetos dentro de la propia escena.
import { h, btn, ui, itemThumb, sound } from './dom.js'; import { ITEM } from '../data/items.js'; import { themes, shop } from './screens.js';
export function decorMode(app) {
  const g = app.game, run = g.home; if (!run || app.scene.decor) return; ui.closeAll(); app.zoomOut(true); app.roam = 1e9; app.hud.toggleCare(false); app.scene.decor = { uid: null, ok: true }; app.mode = 'decor'; app.hud.refresh(); sound('open');
  const strip = h('div.strip'), stow = btn({ c: 'sm', off: true, on: () => { const d = app.scene.decor; if (!d.uid) return; g.stow(d.uid); d.uid = null; app.cage.rebuild(); paint(); } }, 'Guardar');
  const barEl = h('div.decorbar.gl.enter', {}, strip, stow, btn({ c: 'sm', on: () => themes(() => { }) }, 'Ambiente'), btn({ c: 'sm', on: () => { exit(); shop('deco'); } }, 'Tienda'), btn({ c: 'sm ok', on: () => exit() }, 'Listo')); const top = h('div.dtop', {}, 'Arrastra los objetos para moverlos'); app.root.append(top, barEl); requestAnimationFrame(() => requestAnimationFrame(() => barEl.classList.remove('enter')));
  const paint = () => {
    const d = app.scene.decor; if (!d) return; const L = run.items.filter((i) => !ITEM[i.id].starter || !i.on || ITEM[i.id].mount !== 'apply').sort((a, b) => Number(a.on) - Number(b.on)), sc = strip.scrollLeft;
    strip.replaceChildren(...L.map((i) => h('button.dit', { type: 'button', class: (i.on ? 'on' : '') + (i.uid === d.uid ? ' sel' : ''), 'aria-label': ITEM[i.id].name, onclick: () => { sound('tap'); const t = ITEM[i.id]; if (!i.on) { if (!app.put(i)) { sound('no'); ui.toast({ ic: 'warn', title: 'No cabe', text: 'Haz sitio guardando algo' }); return; } } d.uid = t.mount === 'apply' ? null : i.uid; if (d.uid && app.scene.rest > 1 && i.x != null) app.scene.zoomTo(i.x, app.scene.cam.ty, app.scene.cam.tz); paint(); } }, itemThumb(i.id, 50, 40)))); strip.scrollLeft = sc;
    const s = run.items.find((i) => i.uid === d.uid); stow.disabled = !s || !!ITEM[s.id].slot || (ITEM[s.id].price === 0 && ['bowl', 'bottle'].includes(ITEM[s.id].uniq)); top.textContent = s ? ITEM[s.id].name : 'Arrastra los objetos para moverlos';
  };
  const exit = () => { if (!app.scene.decor) return; app.scene.decor = null; app.mode = 'cage'; app.decorPaint = null; app.decorExit = null; barEl.classList.add('enter'); top.remove(); setTimeout(() => barEl.remove(), 350); app.roam = 0; app.cage.rebuild(); g.save(); app.wake(); app.hud.refresh(); sound('back'); }; app.decorPaint = paint; app.decorExit = exit; paint();
}
