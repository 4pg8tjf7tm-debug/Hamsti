"""Genera los iconos de Android y iPhone a partir de public/icon-512.png. Uso: python3 tools/iconos.py (pide pillow, numpy y scipy)"""
import os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

src = np.array(Image.open('public/icon-512.png').convert('RGBA'))
# las esquinas redondeadas se rellenan con el color más cercano: cada sistema aplica su propia forma
hole = src[..., 3] < 250
idx = distance_transform_edt(hole, return_distances=False, return_indices=True)
full = Image.fromarray(src[..., :3][idx[0], idx[1]])

def circle(im):
    n = im.size[0]; m = Image.new('L', (n * 4, n * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255)
    out = im.convert('RGBA'); out.putalpha(m.resize((n, n), Image.LANCZOS)); return out

# web: iPhone recorta él mismo las esquinas, así que su icono va lleno; el «maskable» deja aire alrededor
full.resize((180, 180), Image.LANCZOS).save('public/icon-180.png')
edge = np.pad(np.array(full), ((64, 64), (64, 64), (0, 0)), mode='edge'); Image.fromarray(edge).resize((512, 512), Image.LANCZOS).save('public/icon-512-mask.png')

res = 'android/app/src/main/res'
pad = 128  # el logotipo ocupa los 2/3 centrales; el borde se prolonga para el efecto de movimiento del lanzador
wide = Image.fromarray(np.pad(np.array(full), ((pad, pad), (pad, pad), (0, 0)), mode='edge'))
for name, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
    d = f'{res}/mipmap-{name}'; n = int(48 * k)
    Image.open('public/icon-512.png').convert('RGBA').resize((n, n), Image.LANCZOS).save(f'{d}/ic_launcher.png')
    circle(full.resize((n, n), Image.LANCZOS)).save(f'{d}/ic_launcher_round.png')
    wide.resize((int(108 * k),) * 2, Image.LANCZOS).save(f'{d}/ic_launcher_foreground.png')
if os.path.isdir('ios'):
    full.resize((1024, 1024), Image.LANCZOS).save('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
