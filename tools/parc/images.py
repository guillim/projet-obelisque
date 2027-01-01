# Images du stade (T1397), toutes dessinées ici : public, planche du béton, des bustes et des panneaux, filet, usure.
# Aucun texte, écusson ni marque : des aplats et des motifs aux couleurs des deux camps.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 4   # tout est peint quatre fois plus grand, puis réduit
MARINE, ROUGE, BLANC = (22, 34, 74), (186, 28, 44), (226, 226, 222)
PEAUX = [(236, 190, 160), (222, 170, 138), (198, 142, 108), (160, 108, 78), (118, 78, 56), (88, 58, 44)]
CHEVEUX = [(34, 26, 22), (52, 36, 26), (86, 58, 36), (128, 92, 56), (22, 20, 22), (120, 116, 112)]
PARIS = [MARINE] * 12 + [(30, 46, 98), (24, 38, 88), (16, 22, 48), (14, 18, 34)] + [ROUGE] + [BLANC] + [(40, 42, 48), (72, 76, 84), (96, 88, 78), (54, 70, 92)]
LONDRES = [(196, 26, 38)] * 9 + [(170, 20, 34)] * 3 + [BLANC] * 3 + [(24, 30, 56)] * 2 + [(44, 44, 48), (80, 80, 84)]


def teinte(c, f): return tuple(int(max(0, min(255, v * f))) for v in c)


def public(graine=1397):
    """1024 x 1024 : quatre temps (calme, calme décalé, bras levés A et B) de quatre rangs (trois parisiens, un visiteur) de 32 personnes."""
    N, H = 32, 64
    im = Image.new('RGB', (1024 * S, 1024 * S)); d = ImageDraw.Draw(im); r = np.random.default_rng(graine)
    for rang in range(4):
        fond = LONDRES if rang == 3 else PARIS
        gens = [dict(h=fond[r.integers(len(fond))], p=PEAUX[r.choice(6, p=[.3, .26, .16, .13, .09, .06])], c=CHEVEUX[r.integers(6)], dx=r.normal(0, 1.8), dy=r.normal(0, 2.2),
                     l=r.uniform(.92, 1.08), g=r.uniform(.82, 1.12), phase=r.random(), echarpe=r.random() < .11, calotte=r.random() < .13, bouge=r.normal(0, 1.3, 2)) for _ in range(N)]
        for t in range(4):
            y0 = (t * 4 + rang) * H
            d.rectangle([0, y0 * S, 1024 * S, (y0 + H) * S - 1], fill=(20, 22, 34))
            for i in range(N):   # entre les têtes : le buste du rang de derrière, à l'ombre
                x = (i + .5) * 32; c = teinte((18, 26, 56) if rang != 3 else (110, 16, 26), 1)
                d.rectangle([x * S, y0 * S, (x + 31) * S, (y0 + 34) * S], fill=c)
            for i in r.permutation(N):
                g = gens[i]; leve = t >= 2 and (g['phase'] < .72 if t == 2 else g['phase'] > .22)
                bx, by = (g['bouge'] if t % 2 else (0, 0)); X = (i + .5) * 32 + g['dx'] + bx; Y = y0 + 17 + g['dy'] + by - (4 if leve else 0) + (2 if t >= 2 and not leve else 0); w = 14.5 * g['l']
                for o in (-1024, 0, 1024):   # le motif se raccorde à gauche et à droite
                    x = X + o
                    if x < -30 or x > 1054: continue
                    R = lambda a, b, c_, e, col, rr=0: d.rounded_rectangle([(x + a) * S, max(y0, Y + b) * S, (x + c_) * S, min(y0 + H, Y + e) * S], rr * S, fill=col) if min(y0 + H, Y + e) > max(y0, Y + b) else None
                    E = lambda a, b, c_, e, col: d.ellipse([(x + a) * S, max(y0, Y + b) * S, (x + c_) * S, (Y + e) * S], fill=col) if Y + e > y0 + 1 else None
                    h, p = teinte(g['h'], g['g']), teinte(g['p'], .84)
                    R(-w - 1.2, 9, w + 1.2, 60, teinte(h, .42), 5)                    # creux sombre entre deux épaules
                    R(-w, 9.5, w, 60, h, 5); R(w * .35, 12, w, 60, teinte(h, .78), 3)   # buste, côté à l'ombre
                    if rang == 3 and g['h'][0] > 150 and g['h'][1] < 60: R(-w, 11, -w + 5, 60, BLANC, 2); R(w - 5, 11, w, 60, teinte(BLANC, .8), 2)
                    R(-3, 5, 3, 12, teinte(p, .72))
                    E(-5.6, -9, 5.6, 8, p); d.pieslice([(x + .2) * S, max(y0, Y - 8) * S, (x + 5.6) * S, (Y + 8) * S], -90, 90, fill=teinte(p, .8))
                    cc = teinte(g['h'], .9) if g['calotte'] else g['c']
                    d.pieslice([(x - 6.2) * S, max(y0, Y - 10.5) * S, (x + 6.2) * S, (Y + 5.5) * S], 180, 360, fill=cc)
                    d.rectangle([(x - 3.2) * S, (Y + .2) * S, (x + 3.2) * S, (Y + 1.4) * S], fill=teinte(p, .5))
                    if g['echarpe']: R(-7, 7.5, 7, 12, ROUGE if rang != 3 else BLANC, 2); R(-2, 9, 3, 24, ROUGE if rang != 3 else BLANC, 1)
                    if leve:
                        k = 1 if t == 2 else -1
                        for s in (-1, 1):
                            hx = x + s * (w + 1 + k * s * 1.5); d.line([(x + s * (w - 3)) * S, (Y + 14) * S, hx * S, max(y0 + 1, Y - 10) * S], fill=teinte(h if g['phase'] > .5 else p, .92), width=int(4.6 * S)); E(s * (w + 1 + k * s * 1.5) - 2.6, -14, s * (w + 1 + k * s * 1.5) + 2.6, -8.5, p)
                        if g['echarpe']: d.rectangle([(x - w - 2) * S, max(y0, Y - 14) * S, (x + w + 2) * S, max(y0 + 4, Y - 9) * S], fill=ROUGE if rang != 3 else BLANC)
    return im.resize((1024, 1024), Image.LANCZOS)


def buste(d, x0, y0, i, r):
    """Une personne de face dans 128 x 128 : la tête en haut, le buste en bas ; la forme, elle, est au maillage."""
    visiteur = i >= 12; h = [MARINE, MARINE, (28, 42, 92), BLANC, (28, 42, 92), MARINE, (38, 40, 46), MARINE, (18, 24, 50), (60, 74, 96), MARINE, (34, 40, 58), (196, 26, 38), (196, 26, 38), BLANC, (26, 32, 58)][i]
    p, c = PEAUX[[0, 3, 1, 4, 0, 2, 5, 1, 2, 0, 4, 1, 0, 4, 1, 2][i]], CHEVEUX[[0, 4, 2, 0, 3, 1, 4, 5, 0, 2, 4, 1, 1, 4, 3, 0][i]]
    q = lambda a, b, e, f: [(x0 + a) * S, (y0 + b) * S, (x0 + e) * S, (y0 + f) * S]
    d.rectangle(q(0, 0, 128, 128), fill=h)
    d.rectangle(q(0, 0, 128, 62), fill=p)                                   # la peau déborde de la silhouette : aucun liseré
    d.rectangle(q(0, 0, 128, 15), fill=c); d.pieslice(q(30, -12, 98, 44), 180, 360, fill=c)
    d.rectangle(q(0, 0, 33, 30 + (i % 3) * 5), fill=c); d.rectangle(q(95, 0, 128, 30 + (i % 3) * 5), fill=c)
    for s in (-1, 1):
        d.ellipse(q(64 + s * 13 - 6, 27, 64 + s * 13 + 6, 32), fill=(236, 232, 226)); d.ellipse(q(64 + s * 13 - 3, 26.5, 64 + s * 13 + 3, 32.5), fill=(46, 32, 24))
        d.rectangle(q(64 + s * 13 - 8, 21, 64 + s * 13 + 8, 23.5), fill=teinte(c, .9))
    d.polygon([((x0 + a) * S, (y0 + b) * S) for a, b in ((62, 28), (67, 28), (71, 41), (57, 41))], fill=teinte(p, .86))
    d.ellipse(q(53, 45, 75, 52 + (i % 2) * 2), fill=teinte(p, .52) if i % 2 else teinte(p, .68))
    if i in (1, 5, 7, 10, 13): d.rectangle(q(30, 51, 98, 62), fill=teinte(c, 1.1)); d.rectangle(q(30, 40, 42, 62), fill=teinte(c, 1.1)); d.rectangle(q(86, 40, 98, 62), fill=teinte(c, 1.1))
    d.rectangle(q(0, 62, 128, 128), fill=h); d.pieslice(q(44, 52, 84, 74), 0, 180, fill=teinte(p, .78))
    if h == MARINE: d.rectangle(q(53, 72, 75, 128), fill=ROUGE); d.rectangle(q(50, 72, 53, 128), fill=BLANC); d.rectangle(q(75, 72, 78, 128), fill=BLANC)
    if visiteur and h[0] > 150 and h[1] < 60: d.rectangle(q(0, 66, 24, 128), fill=BLANC); d.rectangle(q(104, 66, 128, 128), fill=BLANC)
    if i in (2, 4, 8, 14): d.rectangle(q(38, 62, 90, 74), fill=ROUGE if i != 2 else BLANC); d.rectangle(q(70, 66, 84, 112), fill=ROUGE if i != 2 else BLANC)
    d.rectangle(q(0, 110, 128, 128), fill=[(26, 32, 50), (40, 42, 48), (52, 58, 74), (70, 64, 56)][i % 4])   # pantalon
    for k in range(5): a = r.uniform(18, 110); d.line([((x0 + a) * S), (y0 + 84) * S, (x0 + a + r.normal(0, 9)) * S, (y0 + 110) * S], fill=teinte(h, .78), width=2 * S)


# zones de la planche, en pixels : x, y, largeur, hauteur
Z = dict(toit=(0, 256, 256, 256), marches=(256, 256, 128, 256), beton=(384, 256, 256, 256), loges=(640, 256, 384, 128), blanc=(648, 392, 16, 16), ligne=(640, 420, 256, 16), ruban=(640, 440, 384, 32),
         noir=(680, 392, 16, 16), panneau0=(0, 512, 1024, 64), panneau1=(0, 576, 1024, 64), panneau2=(0, 640, 1024, 64), panneau3=(0, 704, 1024, 64), feux=(0, 768, 512, 64), synth=(0, 832, 256, 192))


def planche(graine=97):
    r = np.random.default_rng(graine); im = Image.new('RGB', (1024 * S, 1024 * S), (120, 120, 118)); d = ImageDraw.Draw(im)
    for i in range(16): buste(d, (i % 8) * 128, (i // 8) * 128, i, r)
    def zone(n, c): x, y, w, h = Z[n]; d.rectangle([x * S, y * S, (x + w) * S, (y + h) * S], fill=c); return x, y, w, h
    # sous-face du toit : coffrages rayonnants, joints, coulures ; u suit l'anneau, v va du bord vers le fond
    x, y, w, h = zone('toit', (176, 172, 164))
    for k in range(0, h, 32): d.rectangle([x * S, (y + k) * S, (x + w) * S, (y + k) * S + 5], fill=(138, 134, 128))
    for k in range(0, w, 64): d.rectangle([(x + k) * S, y * S, (x + k) * S + 5, (y + h) * S], fill=(150, 146, 139))
    for _ in range(70): a, b = r.uniform(0, w), r.uniform(0, h); d.rectangle([(x + a) * S, (y + b) * S, (x + min(w, a + r.uniform(1, 5))) * S, (y + min(h, b + r.uniform(10, 60))) * S], fill=teinte((176, 172, 164), r.uniform(.88, 1.05)))
    x, y, w, h = zone('marches', (150, 147, 141))
    for k in range(0, h, 16): d.rectangle([x * S, (y + k) * S, (x + w) * S, (y + k + 7) * S], fill=(92, 90, 88)); d.rectangle([x * S, (y + k + 7) * S, (x + w) * S, (y + k + 8.6) * S], fill=(206, 196, 120))
    x, y, w, h = zone('beton', (158, 154, 147))
    for _ in range(220): a, b = r.uniform(0, w), r.uniform(0, h); d.ellipse([(x + a) * S, (y + b) * S, (x + min(w, a + r.uniform(3, 26))) * S, (y + min(h, b + r.uniform(2, 9))) * S], fill=teinte((158, 154, 147), r.uniform(.93, 1.05)))
    for k in (0, 128): d.rectangle([x * S, (y + k) * S, (x + w) * S, (y + k) * S + 6], fill=(112, 109, 104))
    for k in (0, 64, 128, 192): d.rectangle([(x + k) * S, y * S, (x + k) * S + 6, (y + h) * S], fill=(118, 115, 110))
    # loges : vitrages sombres, lampes chaudes et silhouettes
    x, y, w, h = zone('loges', (26, 30, 40))
    for k in range(8):
        a = x + k * 48; d.rectangle([(a + 3) * S, (y + 8) * S, (a + 45) * S, (y + 112) * S], fill=(58, 52, 50)); d.rectangle([(a + 3) * S, (y + 8) * S, (a + 45) * S, (y + 34) * S], fill=(208, 170, 112))
        for _ in range(5): b = a + r.uniform(6, 38); d.ellipse([b * S, (y + 46) * S, (b + 7) * S, (y + 55) * S], fill=(120, 88, 70)); d.rectangle([(b - 3) * S, (y + 56) * S, (b + 10) * S, (y + 112) * S], fill=teinte([MARINE, (70, 70, 78), BLANC][r.integers(3)], .6))
    d.rectangle([x * S, (y + 112) * S, (x + w) * S, (y + 128) * S], fill=(128, 126, 122))
    zone('blanc', (255, 255, 255)); zone('noir', (10, 11, 14))
    x, y, w, h = zone('ligne', (232, 236, 224))
    for _ in range(900): a = r.uniform(0, w); d.line([(x + a) * S, (y + r.uniform(0, h)) * S, (x + min(w, max(0, a + r.normal(0, 2)))) * S, (y + r.uniform(0, h)) * S], fill=[(250, 252, 246), (214, 224, 200), (190, 206, 168)][r.choice(3, p=[.6, .3, .1])], width=3)
    # ruban lumineux du nez de l'anneau haut, puis les panneaux du bord : motifs unis
    x, y, w, h = zone('ruban', (16, 26, 78))
    for k in range(0, w, 48): d.polygon([((x + a) * S, (y + b) * S) for a, b in ((k, h), (k + 16, 0), (k + 28, 0), (k + 12, h))], fill=(200, 30, 48)); d.polygon([((x + a) * S, (y + b) * S) for a, b in ((k + 15, h), (k + 31, 0), (k + 34, 0), (k + 18, h))], fill=(240, 240, 240))
    x, y, w, h = zone('panneau0', (14, 24, 84))
    for k in range(0, w, 128): d.polygon([((x + a) * S, (y + b) * S) for a, b in ((k, 0), (k + 30, 0), (k + 62, 32), (k + 30, 64), (k, 64), (k + 32, 32))], fill=(206, 24, 46)); d.polygon([((x + a) * S, (y + b) * S) for a, b in ((k + 38, 0), (k + 46, 0), (k + 78, 32), (k + 46, 64), (k + 38, 64), (k + 70, 32))], fill=(244, 244, 244))
    x, y, w, h = zone('panneau1', (238, 240, 244))
    for k in range(0, w, 64): d.polygon([((x + a) * S, (y + b) * S) for a, b in ((k, 64), (k + 32, 0), (k + 64, 64))], fill=(18, 40, 120) if k // 64 % 2 else (28, 92, 176))
    x, y, w, h = zone('panneau2', (196, 22, 40))
    for k in range(0, w, 32):
        for j, q in enumerate((12, 32, 52)): R = 9 - 7 * abs((k / 32 % 16) - 8) / 8; d.ellipse([(x + k + 8 * (j % 2) + 8 - R) * S, (y + q - R) * S, (x + k + 8 * (j % 2) + 8 + R) * S, (y + q + R) * S], fill=(250, 236, 228))
    x, y, w, h = zone('panneau3', (10, 96, 104))
    for k in range(0, w, 8): t = .5 + .5 * np.sin(k / w * 4 * np.pi); d.rectangle([(x + k) * S, y * S, (x + k + 8) * S, (y + h) * S], fill=(int(10 + 20 * t), int(70 + 110 * t), int(96 + 60 * t)))
    for k in range(0, w, 256): d.ellipse([(x + k + 100) * S, (y + 6) * S, (x + k + 152) * S, (y + 58) * S], fill=(248, 214, 90)); d.rectangle([(x + k + 160) * S, (y + 26) * S, (x + k + 250) * S, (y + 38) * S], fill=(244, 244, 236))
    # bord du toit : rampe de projecteurs
    x, y, w, h = zone('feux', (92, 90, 88))
    for k in range(0, w, 32): d.rectangle([(x + k + 2) * S, (y + 10) * S, (x + k + 30) * S, (y + 54) * S], fill=(40, 42, 46)); d.ellipse([(x + k + 5) * S, (y + 16) * S, (x + k + 27) * S, (y + 48) * S], fill=(255, 252, 240))
    x, y, w, h = zone('synth', (86, 104, 82))
    for _ in range(3000): a, b = r.uniform(0, w - 2), r.uniform(0, h - 4); d.line([(x + a) * S, (y + b) * S, (x + a + 1) * S, (y + b + 4) * S], fill=teinte((86, 104, 82), r.uniform(.84, 1.16)), width=4)
    return im.resize((1024, 1024), Image.LANCZOS)


def filet():
    """Une maille carrée de fil blanc, répétée ; l'alpha porte le fil."""
    n = 64; a = np.zeros((n * S, n * S)); e = int(2.6 * S); a[:e] = 1; a[:, :e] = 1
    al = np.asarray(Image.fromarray((a * 255).astype('uint8')).resize((n, n), Image.LANCZOS)); o = np.full((n, n, 4), 244, 'uint8'); o[..., 3] = al; return Image.fromarray(o, 'RGBA')


def usure(graine=5):
    """Terre et herbe rase devant un but : deux images côte à côte, au soleil et à l'ombre du toit. Bords déchirés, jamais ronds."""
    r = np.random.default_rng(graine); w, h = 256, 256
    def bruit(n): return np.asarray(Image.fromarray((r.random((n, n)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)) / 255.
    b = .3 * bruit(7) + .3 * bruit(18) + .25 * bruit(50) + .15 * bruit(256); yy, xx = np.mgrid[0:h, 0:w]; u, v = xx / w * 2 - 1, yy / h
    masse = 1.1 * np.exp(-((u / .42) ** 2 + ((v - .22) / .2) ** 2)) + .55 * np.exp(-((u / .2) ** 2 + ((v - .68) / .12) ** 2))
    a = np.clip((masse * (.35 + 1.3 * b) - .36) * 1.3, 0, .36); bord = np.minimum(np.minimum(1 - abs(u), v), 1 - v); a *= np.clip(bord * 12, 0, 1)
    o = np.zeros((h, w * 2, 4), 'uint8')
    for k, f in enumerate((1., .55)):
        c = np.stack([122 + 40 * b, 124 + 34 * b, 64 + 20 * b], -1) * f; o[:, k * w:(k + 1) * w, :3] = np.clip(c, 0, 255); o[:, k * w:(k + 1) * w, 3] = a * 255
    return Image.fromarray(o, 'RGBA')
