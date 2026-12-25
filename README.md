# Simulador de Hámster · VDP GAMES

Mascota virtual 2D para web y móvil. JavaScript sin framework, física con [planck](https://github.com/piqnt/planck.js), dibujo en Canvas 2D y sonidos sintetizados: no hay imágenes ni audios de terceros.

**[Jugar ahora](https://4pg8tjf7tm-debug.github.io/Hamsti/)**

## Probarlo

```bash
npm install
npm run dev
```

| Orden | Qué hace |
| --- | --- |
| `npm run build` | Web lista para subir a cualquier alojamiento, en `dist/` |
| `npm run build:single` | Todo el juego en un solo `dist-single/index.html` que se abre con doble clic |
| `npm test` | 63 pruebas de reglas, física, conducta y convivencia (sin navegador) |
| `npm run test:e2e` | 16 recorridos en un navegador real, con anuncios de 15 s vistos enteros (necesita Playwright y `npm run dev` en marcha). Admite un filtro: `npm run test:e2e -- canastas` |
| `npm run test:app` | Pruebas del puente con la app móvil, con un teléfono simulado |

Para Android y iPhone, mira [LEEME-MOVIL.md](LEEME-MOVIL.md).

Los sensores y el micrófono solo funcionan en páginas `https://` o en `localhost`.

## Publicarlo como app independiente

La web en línea es la rama `gh-pages`, que contiene solo lo que genera `npm run build`. Para actualizarla, sustituye sus archivos por los de `dist/`.

`dist/` es una web estática con rutas relativas: vale cualquier alojamiento con `https://` (GitHub Pages, Netlify, Cloudflare Pages…). Al añadirla a la pantalla de inicio se abre a pantalla completa, con su icono y sin barras.

- Usa siempre **la misma dirección**: la partida se guarda por dirección.
- En iPhone, Safari y la app de la pantalla de inicio no comparten datos. Lo mejor es añadirla antes de adoptar. Para pasar una partida: Ajustes → Partida → Hacer copia.
- `public/sw.js` deja el juego disponible sin conexión y no toca la partida.

## Dónde se guarda la partida

En `localStorage` (inmediato), `IndexedDB` (con copia anterior) y una tercera copia en Cache Storage. Al abrir se usa la más reciente que esté intacta. Si cambia el formato, sube `SAVE_V` y añade una función en `MIGR` (`src/core/save.js`): nunca se borra una partida por ser antigua.

## Modo desarrollador

Abre la web con `?dev=1`. Usa una partida aparte y permite adelantar el tiempo, cambiar la velocidad, forzar finales y sucesos, fingir inclinación y ruido, y comprobar premios. Con las casillas **Colisiones**, **Puntos de uso** y **Estados** se dibuja encima de la jaula lo que calculan la física y la conducta.

## Dónde está cada cosa

| Carpeta | Contenido |
| --- | --- |
| `src/data` | Los 50 hámsteres, objetos, rasgos, las cinco jaulas, 293 finales, 70 sucesos, logros y ajustes de equilibrio (`config.js`) |
| `src/sim` | Partida, necesidades, economía, sorteo, recuperación, comportamiento y ausencias |
| `src/physics` | Mundo físico, granos de comida y terreno excavable |
| `src/sensors` | Inclinación y medidor de ruido |
| `src/art`, `src/cinema` | Dibujo del hámster, la jaula, las llegadas y las despedidas |
| `src/ui` | Menús, tutorial y anuncios simulados |
| `src/dev` | Modo desarrollador y capa de depuración |
| `tests` | Pruebas; `tests/partidas` guarda partidas reales de las versiones 1 y 2 |
| `src/native.js` | Puente con la app móvil |
| `android`, `ios` | Proyectos nativos |
| `src/core` | Reloj, guardado con copia de seguridad y migraciones |

Para añadir una apariencia, un objeto o un final basta con una línea nueva en su archivo de `src/data`.

## Ajustar el equilibrio

Todo está en `src/data/config.js`: monedas y duración de los anuncios (`ads`, `adMs`), límite diario (`ads.perDay`, sin límite por defecto), anuncios por día vivido para recuperar (`recovery`), premio de 24 h (`reward`), riesgo de percance (`risk`, `debut`) y canastas (`basket`). Los precios y el tamaño de las jaulas, en `src/data/cages.js`.

Los anuncios son inventados: no hay red publicitaria, seguimiento ni compras. El micrófono solo calcula el volumen en el dispositivo; no graba, guarda ni envía nada.
