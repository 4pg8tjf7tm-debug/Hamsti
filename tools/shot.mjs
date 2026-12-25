import { createRequire } from 'module'; const require = createRequire('/opt/'); let pw; try { pw = require('playwright'); } catch { pw = createRequire(import.meta.url)('playwright'); }
const [,, url, out, w = 1280, h = 720, wait = 800] = process.argv;
const b = await pw.chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text()); }); p.on('pageerror', (e) => console.log('PAGEERR', e.message, e.stack?.split('\n')[1]));
await p.goto(url); await p.waitForTimeout(+wait); const el = out.includes('full') ? await p.$('canvas') : null; await (el || p).screenshot({ path: out }); await b.close();
