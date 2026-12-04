# Centra cada logosímbolo para que quepa entero en un círculo (radio del dibujo ≤ 41 % del lado). Ignora el blanco de fondo.
import sys, glob, numpy as np
from PIL import Image
S = 512
for f in glob.glob('simbolos/*-src.png'):
    A = np.array(Image.open(f).convert('RGBA')).astype(np.int32)
    white = (A[:, :, 0] > 245) & (A[:, :, 1] > 245) & (A[:, :, 2] > 245)
    m = (A[:, :, 3] > 20) & ~white
    ys, xs = np.nonzero(m)
    if not len(xs): print('VACÍO', f); continue
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    r = np.sqrt(((xs - cx) ** 2 + (ys - cy) ** 2).max())
    k = S * 0.41 / r
    im = Image.open(f).convert('RGBA').crop((int(x0), int(y0), int(x1), int(y1)))
    a = np.array(im); wm = (a[:, :, 0] > 245) & (a[:, :, 1] > 245) & (a[:, :, 2] > 245) & (a[:, :, 3] > 0)
    a[wm, 3] = 0  # opaque white backgrounds out (the circle is white anyway)
    im = Image.fromarray(a).resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0)); out.alpha_composite(im, (round(S / 2 - im.width / 2), round(S / 2 - im.height / 2)))
    out.save(f.replace('-src.png', '.png')); print('ok', f)
