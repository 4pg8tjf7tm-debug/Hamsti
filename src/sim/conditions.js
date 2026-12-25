// Intérprete de condiciones compartido por finales y sucesos
import { ITEM } from '../data/items.js';
import { TRAITS } from '../data/traits.js';
import { NEEDS } from '../data/config.js';
import { SKIN } from '../data/skins.js';
import { nightness, hourOf } from './daynight.js';
const cache = new Map();
const parse = (s) => { let p = cache.get(s); if (!p) { p = (s || '').split(' ').filter(Boolean); cache.set(s, p); } return p; };
/** w: {run (el hámster), items (objetos de la jaula), hams, at:Date, asleep, act, shake, noise} */
export function check(cond, w) {
  const { run } = w, items = w.items || run.items || []; const h = hourOf(w.at);
  for (const c of parse(cond)) {
    if (c === 'night') { if (nightness(h) < 0.5) return false; } else if (c === 'day') { if (nightness(h) > 0.4) return false; }
    else if (c === 'asleep') { if (!w.asleep) return false; } else if (c === 'awake') { if (w.asleep) return false; }
    else if (c === 'shake') { if (!w.shake) return false; } else if (c === 'noise') { if (!w.noise) return false; }
    else if (c.startsWith('i:')) { const id = c.slice(2); if (!items.some((i) => i.on && i.id === id)) return false; }
    else if (c.startsWith('cat:')) { const k = c.slice(4); if (!items.some((i) => i.on && ITEM[i.id]?.cat === k)) return false; }
    else if (c === 'pals') { if (!((w.hams || 1) > 1)) return false; } else if (c.startsWith('lv:')) { if (!((w.lv || 0) >= +c.slice(3))) return false; }
    else if (c.startsWith('m:')) { if (w.at.getMonth() + 1 !== +c.slice(2)) return false; }
    else if (c.startsWith('hour:')) { if (Math.floor(h) !== +c.slice(5)) return false; }
    else if (c.startsWith('skin:')) { if (run.skin !== c.slice(5)) return false; }
    else if (c.startsWith('rar:')) { if (SKIN[run.skin].rarity !== c.slice(4)) return false; }
    else if (c.startsWith('act:')) { if (w.act !== c.slice(4)) return false; }
    else if (c.startsWith('quirk:')) { if (run.traits.quirk !== c.slice(6)) return false; }
    else {
      const m = c.match(/^([a-z]+)([<>])([\d.]+)$/); if (!m) { console.warn('condición desconocida', c); return false; }
      const v = +m[3]; let x;
      if (m[1] === 'd') x = run.day; else if (v <= 1 && m[1] in TRAITS) x = run.traits[m[1]]; else if (m[1] in NEEDS) x = run.needs[m[1]]; else return false;
      if (m[2] === '<' ? !(x < v) : !(x > v)) return false;
    }
  }
  return true;
}
