import sys
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; FONT = sys.argv[2]
TEAL = (15, 118, 110, 255); WHITE = (255, 255, 255, 255)
def icon(size, safe, rounded):
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if rounded: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=TEAL)
    else: d.rectangle([0, 0, S, S], fill=TEAL)
    w = S * safe  # zone utile
    f = ImageFont.truetype(FONT, int(w * 0.30))
    t = 'GMAO'; bb = d.textbbox((0, 0), t, font=f); tw, th = bb[2] - bb[0], bb[3] - bb[1]
    sq = int(w * 0.20); gap = int(w * 0.09); total = sq + gap + th
    y0 = (S - total) / 2
    d.rounded_rectangle([(S - sq) / 2, y0, (S + sq) / 2, y0 + sq], radius=int(sq * 0.24), fill=WHITE)
    d.text(((S - tw) / 2 - bb[0], y0 + sq + gap - bb[1]), t, font=f, fill=WHITE)
    return im.resize((size, size), Image.LANCZOS)
icon(192, 0.86, True).save(out + '/icon-192.png')
icon(512, 0.86, True).save(out + '/icon-512.png')
icon(512, 0.66, False).save(out + '/icon-maskable-512.png')
icon(180, 0.80, False).convert('RGB').save(out + '/apple-touch-icon.png')
print('ok')
