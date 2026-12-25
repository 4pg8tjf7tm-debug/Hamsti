// Todo el juego en un único index.html que se abre con doble clic, sin servidor
import { defineConfig } from 'vite'; import { viteSingleFile } from 'vite-plugin-singlefile'; import { readFileSync } from 'node:fs';
const uri = (f, m) => `data:${m};base64,` + readFileSync(new URL('./public/' + f, import.meta.url)).toString('base64');
export default defineConfig({ base: './', publicDir: false, plugins: [{ name: 'incrustar', enforce: 'pre', transformIndexHtml: { order: 'pre', handler: (t) => t.replace('./logo.webp', uri('logo.webp', 'image/webp')).replace('./icon-192.png', uri('icon-192.png', 'image/png')).replace(/<link rel="(manifest|apple-touch-icon)"[^>]*>\n/g, '') } }, viteSingleFile()], build: { target: 'es2022', outDir: 'dist-single', assetsInlineLimit: 1e8 } });
