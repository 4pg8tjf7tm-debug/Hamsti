// Llegada de un hámster: el transportín espera sobre la mesa, se abre y se le pone nombre.
import { h, svg, btn, ui, portrait, dur, sound } from './dom.js';
import { SKINS, SKIN, RARITIES } from '../data/skins.js'; import { QUIRKS, tagsOf } from '../data/traits.js'; import { CFG } from '../data/config.js'; import { Cine, CARD_AT } from '../cinema/index.js'; import { probabilities, book, settings, rarTag, restoreDlg } from './screens.js';
const NAMES = 'Croqueta Pelusa Tornillo Mofletes Bigotes Canela Churro Napoleón Lenteja Galleta Pancho Turbo Nugget Potato Garbanzo Pipa Trasto Mochi Bizcocho Cacahuete Rulo Chispa Bolita Migas Botón Tofu Kiwi Pistacho Nube Flan Coco Avellana Muffin Buñuelo Tostón Ñoqui Sushi Albóndiga Pepinillo Bruma Truco Fideo Castaña Rufián Marqués Duquesa Sargento Capitán Pompón Torrija Merengue Gofre Cometa Ovillo Pepito Lúa Tapioca Panceta Remolacha'.split(' ');
export const suggest = (not = '') => { let n; do n = NAMES[(Math.random() * NAMES.length) | 0]; while (n === not); return n; };
const low = (L) => L.map((x, i) => (i ? x.toLowerCase() : x)).join(', ');
let tick = null;
export function lobby(app) {
  const g = app.game; app.mode = 'adopt'; ui.closeAll(); app.hud.refresh(); const cine = new Cine(SKINS[0], 'lobby', {}, { sound: app.play }); cine.hour = app.hour; app.setCine(cine); clearInterval(tick);
  const first = !Object.keys(g.p.pets).length, mid = h('div.mid'); const ib = (ic, label, on) => h('button.hb', { type: 'button', 'aria-label': label, onclick: () => { sound('tap'); on(); } }, svg(ic));
  const el = h('div.lobby', {}, h('h1', {}, first ? 'Alguien ha venido a vivir contigo' : 'Un transportín nuevo'), h('div.links.gl', {}, ib('pct', 'Probabilidades', probabilities), first ? null : ib('book', 'Colección', () => book()), ib('gear', 'Ajustes', () => settings())), mid);
  const aim = (e) => { const [x, y] = app.local(e); cine.look = [Math.max(-1, Math.min(1, (x / app.vw - 0.5) * 3)), Math.max(-1, Math.min(1, (y / app.vh - 0.55) * 3))]; }; el.addEventListener('pointermove', aim); el.addEventListener('pointerdown', (e) => { aim(e); if (e.target === el) { cine.poke = 1; sound('rustle'); if (Math.random() < 0.4) setTimeout(() => sound('squeak'), 260); } });
  const s = ui.push(el, { lock: true, kind: 'lobby', sound: false, onclose: () => clearInterval(tick) }); app.lobbyLayer = s; const go = (mode) => { if (g.beginAdoption(mode)) { ui.pop(s); reveal(app); } };
  const opt = (ic, t, x, on, main) => h('button.opt', { type: 'button', class: main ? 'main' : '', onclick: () => { sound('tap'); on(); } }, typeof ic === 'string' ? svg(ic) : ic, h('div', {}, h('b', {}, t), x ? h('span.t', {}, x) : null));
  const paint = () => {
    const lock = g.lockedSkin, L = [], ready = g.history().filter((x) => g.recoveryReady(x));
    if (g.p.adReroll && lock) L.push(opt('box', 'Abrir el nuevo transportín', `Cualquiera menos «${SKIN[lock].name}»`, () => go('ad'), true));
    else if (lock) { L.push(opt(portrait(lock, 46, 42), `Otro como ${SKIN[lock].name}`, 'Mismo aspecto, otro carácter', () => go('same'), true)); L.push(opt('film', 'Sortear otro aspecto', `Anuncio de 15 s (+${CFG.ads.coins}), o gratis en ${dur(g.lockLeft(), true)}`, () => app.ad('reroll', null, () => paint()))); }
    else L.push(h('button.btn.or.big', { type: 'button', onclick: () => { sound('tap'); go('draw'); } }, 'Abrir el transportín'));
    for (const x of ready.slice(0, 2)) L.push(opt(portrait(x.skin, 46, 42), `Volver con ${x.name}`, 'Mismo nombre, aspecto y carácter', () => app.recover(x.uid)));
    mid.replaceChildren(...L, first ? h('button.btn.link', { type: 'button', style: 'color:var(--cream);text-shadow:0 .1rem .5rem rgba(38,20,8,.7);opacity:.9', onclick: () => { sound('tap'); restoreDlg(); } }, 'Ya tengo una partida') : '');
  };
  paint(); tick = setInterval(() => { if (!el.isConnected) return clearInterval(tick); if (g.lockLeft() > 0 || mid.querySelector('.opt')) paint(); }, 30e3);
}
export function reveal(app, resumed) {
  const g = app.game, a = g.p.adopting; if (!a) return g.home ? app.backHome() : lobby(app); app.mode = 'adopt'; app.filming = !!g.home; app.scene.decor = null; app.hud.refresh(); const sk = SKIN[a.skin], at = CARD_AT[sk.rarity]; const cine = new Cine(sk, 'adopt_' + sk.rarity, {}, { sound: app.play, sizeK: a.sizeVar }); app.setCine(cine);
  if (resumed) app.fastForward(cine, at + 1); let shown = false; const skip = btn({ c: 'sm skip', s: 'back', on: () => { app.fastForward(cine, at + 0.2); } }, 'Saltar'); const s = ui.push(h('div', { style: 'position:absolute;inset:0' }, skip), { lock: true, kind: 'reveal', sound: false });
  app.onCine = () => { if (cine.t >= at && !shown) { shown = true; app.onCine = null; ui.pop(s); card(app, a, sk); } };
}
function card(app, a, sk) {
  const g = app.game, r = RARITIES[sk.rarity]; let busy = false; const inp = h('input', { type: 'text', maxlength: 18, placeholder: 'Ponle nombre', 'aria-label': 'Nombre', autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done' }); if (a.name) inp.value = a.name;
  const done = (e) => { e?.preventDefault(); if (busy) return; busy = true; const n = inp.value.trim() || suggest(); inp.blur(); sound('buy'); ui.pop(s); app.iris(() => { if (g.finishAdoption(n)) app.enterCage(true); else app.backHome(); }); };
  const el = h('div.adopt', {}, h('form.acard', { onsubmit: done }, h('div.row.wrap', { style: 'gap:.35rem' }, rarTag(sk), a.isNew ? h('span.tag.new', {}, 'Primera vez') : null, a.from ? h('span.tag.own', {}, 'Ha vuelto') : null), h('h1', { style: { color: r.order > 1 ? `color-mix(in srgb, ${r.color} 78%, #2a1a10)` : null } }, sk.name), h('p', {}, sk.desc),
    h('p.small.mut', {}, `${low(tagsOf(a.traits, 3))}. Manía: ${(QUIRKS.find((q) => q.id === a.traits.quirk)?.name || '—').toLowerCase()}.`), h('div.nameform', { style: 'margin-top:.2rem' }, inp, btn({ ic: 'dice', c: 'round', label: 'Sugerir un nombre', on: () => { inp.value = suggest(inp.value); } })), h('button.btn.or.big', { type: 'submit' }, a.extra ? 'Que conozca a los demás' : 'Llevarlo a casa'))); const s = ui.push(el, { lock: true, kind: 'card', sound: false });
}
