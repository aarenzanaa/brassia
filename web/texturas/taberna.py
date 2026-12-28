"""Pinta el fondo de la taberna en luz lineal y lo desenfoca con un disco, como un objetivo abierto. Se repite en horizontal.
Uso, desde la raíz: python3 web/texturas/taberna.py   (cairocffi, numpy y opencv)"""
import math, random, cairocffi as cairo, cv2, numpy as np
W, H, S = 2048, 1024, 1
random.seed(11)
def lienzo(fmt=cairo.FORMAT_ARGB32):
    s = cairo.ImageSurface(fmt, W, H); return s, cairo.Context(s)
def arr(s): return np.ndarray((H, W, 4), np.uint8, bytes(s.get_data()))[:, :, :3].astype(np.float32) / 255
base, c = lienzo(); luz, l = lienzo()
def rgb(h): h = h.lstrip('#'); return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
def rep(f, *a):
    for dx in (-W, 0, W):
        for k in (c, l): k.save(); k.translate(dx, 0)
        f(*a)
        for k in (c, l): k.restore()
def rect(k, x, y, w, h, col, a=1): k.set_source_rgba(*rgb(col), a); k.rectangle(x, y, w, h); k.fill()
def grad(k, x, y, w, h, top, bot):
    g = cairo.LinearGradient(0, y, 0, y + h); g.add_color_stop_rgb(0, *rgb(top)); g.add_color_stop_rgb(1, *rgb(bot)); k.set_source(g); k.rectangle(x, y, w, h); k.fill()
# muro de cal, vigas y friso de madera
grad(c, 0, 0, W, 640, '#8a6a44', '#b08d5e'); grad(c, 0, 620, W, 404, '#4a2d18', '#26160b')
for i in range(32):
    x = i * 64; rect(c, x, 624, 60, 400, random.choice(['#4e2f19', '#573620', '#432713'])); rect(c, x + 60, 624, 4, 400, '#1a0e06')
rect(c, 0, 612, W, 22, '#6d4526'); rect(c, 0, 634, W, 5, '#1c0f07'); rect(c, 0, 0, W, 70, '#2e1b0e')
for i in range(8): rep(lambda i=i: (rect(c, i * 256 - 26, 0, 52, 118, '#3a2212'), rect(c, i * 256 - 26, 112, 52, 8, '#1c1008')))
def viga(x0, y0, x1, y1, w=34):
    c.set_source_rgb(*rgb('#40260f')); c.set_line_width(w); c.move_to(x0, y0); c.line_to(x1, y1); c.stroke()
for i in range(4):
    x = i * 512; rep(viga, x, 60, x, 620); rep(viga, x, 330, x + 512, 330, 24) if i % 2 else None
# ventanas de culos de botella, con luz de tarde
def ventana(x, y, w, h):
    rect(c, x - 22, y - 22, w + 44, h + 44, '#33200f'); nx, ny = 7, 9
    for i in range(nx):
        for j in range(ny):
            q = random.random(); col = ['#ffd98a', '#f6c25c', '#d9d88a', '#ffe9b8', '#c8b45a'][int(q * 5)]; px, py = x + i * w / nx, y + j * h / ny
            rect(c, px + 2, py + 2, w / nx - 4, h / ny - 4, col); rect(l, px + 2, py + 2, w / nx - 4, h / ny - 4, col, .27 + .24 * random.random())
            for k in (c, l): k.set_source_rgba(1, .95, .75, .35); k.arc(px + w / nx / 2, py + h / ny / 2, w / nx * .28, 0, 7); k.fill()
    rect(c, x + w / 2 - 6, y, 12, h, '#33200f'); rect(l, x + w / 2 - 6, y, 12, h, '#000000')
rep(ventana, 610, 150, 300, 390); rep(ventana, 1634, 150, 300, 390)
# estantes con jarras de gres, vidrio y botellas
def jarra(x, y, s, col):
    rect(c, x, y - 74 * s, 46 * s, 74 * s, col); rect(c, x, y - 60 * s, 46 * s, 7 * s, '#2c4a86'); rect(c, x, y - 20 * s, 46 * s, 6 * s, '#2c4a86'); rect(c, x + 6 * s, y - 72 * s, 8 * s, 70 * s, '#ffffff', .28)
    c.set_source_rgb(*rgb(col)); c.set_line_width(8 * s); c.arc(x + 48 * s, y - 38 * s, 19 * s, -1.5, 1.5); c.stroke(); c.set_source_rgb(*rgb('#b9bcc0')); c.arc(x + 23 * s, y - 76 * s, 23 * s, math.pi, 0); c.fill()
def botella(x, y, s, col):
    rect(c, x, y - 66 * s, 24 * s, 66 * s, col); rect(c, x + 7 * s, y - 100 * s, 10 * s, 40 * s, col); rect(c, x, y - 44 * s, 24 * s, 26 * s, '#e8d9b0'); rect(c, x + 3 * s, y - 64 * s, 4 * s, 60 * s, '#ffffff', .4); rect(l, x + 3 * s, y - 64 * s, 4 * s, 24 * s, '#ffd9a0', .25)
def estante(x, y, w):
    rect(c, x, y - 128, w, 128, '#2a180b', .75); rect(c, x - 10, y, w + 20, 16, '#7a4e2a'); rect(c, x - 10, y + 16, w + 20, 7, '#1c0f07'); p = x + 14
    while p < x + w - 60:
        if random.random() < .58: q = 1 + random.random() * .25; jarra(p, y, q, random.choice(['#a9adb0', '#c9c2b2', '#8f979c', '#d8d2c4'])); p += 84 * q
        else:
            q = .95 + random.random() * .2; botella(p, y, q, random.choice(['#3b1c08', '#1f3a1c', '#4a240c'])); p += 32 * q
for x in (60, 1084): rep(estante, x, 300, 420); rep(estante, x, 480, 420)
# barriles
def barril(x, y, r):
    g = cairo.RadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); g.add_color_stop_rgb(0, *rgb('#a06a38')); g.add_color_stop_rgb(1, *rgb('#4c2c14')); c.set_source(g); c.arc(x, y, r, 0, 7); c.fill()
    for q, w in ((1, 13), (.80, 5)): c.set_source_rgb(*rgb('#8d8577')); c.set_line_width(w); c.arc(x, y, r * q, 0, 7); c.stroke()
    for i in range(-3, 4): rect(c, x + i * r * .24, y - r * .74, 3, r * 1.48, '#2b170a', .7)
    rect(c, x - 9, y + r * .35, 18, 34, '#c9a24a')
for x in (330, 505, 980, 1354, 1530, 2010): rep(barril, x, 800, 82)
# banderines de rombos bávaros
def rombos(x0):
    n = 40
    for i in range(n):
        x = x0 + i * 1024 / n; y = 118 + 46 * math.sin(math.pi * i / n) ; w = 1024 / n
        for j in range(3):
            col = '#2f6fc0' if (i + j) % 2 else '#f4f4ee'; c.set_source_rgb(*rgb(col)); yy = y + j * 15; c.move_to(x + w / 2, yy - 12); c.line_to(x + w + 1, yy); c.line_to(x + w / 2, yy + 12); c.line_to(x - 1, yy); c.fill()
rep(rombos, 0); rep(rombos, 1024)
# lámparas de latón y guirnalda de bombillas
def lampara(x, y):
    c.set_source_rgb(*rgb('#1a120a')); c.set_line_width(5); c.move_to(x, 0); c.line_to(x, y - 50); c.stroke(); c.set_source_rgb(*rgb('#b98a3a')); c.move_to(x - 20, y - 52); c.line_to(x + 20, y - 52); c.line_to(x + 74, y + 8); c.line_to(x - 74, y + 8); c.fill()
    for r, a in ((30, 1), (54, .25)): l.set_source_rgba(1, .80, .48, a); l.arc(x, y + 14, r, 0, 7); l.fill()
    g = cairo.RadialGradient(x, y + 20, 20, x, y + 60, 330); g.add_color_stop_rgba(0, 1, .72, .36, .11); g.add_color_stop_rgba(1, 1, .6, .25, 0); l.set_source(g); l.arc(x, y + 60, 330, 0, 7); l.fill()
for x in (256, 1280): rep(lampara, x, 226)
def bombillas():
    for i in range(44): x = i * W / 44 + 10; y = 556 + 22 * math.sin(i / 44 * 8 * math.pi); l.set_source_rgba(1, .78, .42, 1); l.arc(x, y, 6.5, 0, 7); l.fill()
rep(bombillas)
B, L = arr(base) ** 2.2, arr(luz) ** 2.2
yy = np.linspace(0, 1, H)[:, None, None]; amb = np.array([.42, .62, 1.0], np.float32)[None, None] * .62  # BGR: ambiente cálido
img = B * amb * (1.12 - .45 * np.abs(yy - .42)) + L * np.array([5.2, 8.6, 13.0], np.float32) * .9
def disco(r):
    k = np.zeros((2 * r + 1,) * 2, np.float32); cv2.circle(k, (r, r), r, 1, -1, cv2.LINE_AA); k = k * .8 + .2 * k * (np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) / r); return k / k.sum()
P = 64; img = np.concatenate([img[:, -P:], img, img[:, :P]], 1); img = cv2.filter2D(img, -1, disco(13)); img = img + .10 * cv2.GaussianBlur(img, (0, 0), 30); img = img[:, P:-P]
img = (img * (2.51 * img + .03)) / (img * (2.43 * img + .59) + .14); img = np.clip(img, 0, 1) ** (1 / 2.2); out = (img * 255 + np.random.default_rng(1).normal(0, .7, img.shape)).clip(0, 255).astype(np.uint8)
cv2.imwrite('web/src/assets/fondo/taberna.webp', out, [cv2.IMWRITE_WEBP_QUALITY, 84]); cv2.imwrite('web/src/assets/fondo/taberna@m.webp', cv2.resize(out, (1024, 512), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80])
