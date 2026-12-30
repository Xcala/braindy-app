# Hoja de contacto por marca con los candidatos (hitos/<id>/cand) para elegir las piezas del Wrap.
import glob, os
from PIL import Image, ImageDraw
for d in sorted(glob.glob('hitos/*/cand')):
    fs = sorted(glob.glob(d + '/*'))
    if not fs: continue
    W, H = 240, 180; cols = 7; rows = (len(fs) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W, rows * (H + 16)), 'white'); dr = ImageDraw.Draw(sheet)
    for i, f in enumerate(fs):
        try:
            im = Image.open(f).convert('RGB'); im.thumbnail((W, H))
        except Exception: continue
        x, y = (i % cols) * W, (i // cols) * (H + 16)
        sheet.paste(im, (x + (W - im.width) // 2, y)); dr.text((x + 4, y + H + 2), os.path.basename(f)[:30], fill='black')
    sheet.save(d.replace('/cand', '/hoja.jpg').replace('\cand', '\hoja.jpg'), quality=80)
