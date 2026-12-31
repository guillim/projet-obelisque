"""Atlas de `colonnade` (T823) : la pierre des grands volumes, et depuis l'étape 2 l'ordre et les reliefs de la Colonnade (`colonnade_pierre.py`), depuis l'étape 3 ceux de l'église, du beffroi et de la mairie (`colonnade_gothique.py`), une feuille de 1024 × 1224. Même pierre que la Cour Carrée (`atlas_carree.PIERRE`,
ses gains de lumière), celle de l'église plus grise, celle de la mairie plus crème ; teintes à l'œil sur photo [S]. Chaque morceau de `PIECES` (largeur et
hauteur vraies en mètres, pixels par mètre) est peint par `zones_outils.Toile`, puis usé : grandes taches, coulures, pied sombre."""
import numpy as np
from PIL import Image

import atlas_carree as AC
import colonnade_gothique as CG
import colonnade_pierre as CP
from zones_outils import Toile, webp

L, H, BORD = 1024, 1224, 3
PIERRE, EGLISE, MAIRIE = tuple(int(v) for v in AC.PIERRE), (206, 192, 164), (232, 214, 176)
CREUX, SOMBRE, VERRE = tuple(int(v) for v in AC.CREUX), (58, 48, 38), (62, 60, 56)
T = Toile
PIECES = {
    **CP.PIECES, **CG.PIECES, 'mur': (8.0, 6.4, 30), 'garde': (6.8, 1.9, 24), 'soutien': (8.0, 6.5, 24), 'fosse': (8.0, 8.0, 15),
    'toit': (4.0, 4.0, 22), 'mur-e': (8.0, 6.4, 22), 'ogive': (5.0, 9.0, 20), 'mur-m': (8.0, 6.4, 22), 'baie-m': (4.4, 6.0, 20),
    'arche': (5.0, 5.2, 16)}


def ranger():
    """Place de chaque morceau (x, y du bas, largeur, hauteur en pixels) : le plus haut d'abord, là où la ligne d'horizon est la plus basse."""
    r, ciel = {}, np.zeros(L, int)
    for n, (l, h, k) in sorted(PIECES.items(), key=lambda q: -q[1][1] * q[1][2]):
        w, t = round(l * k) + 2 * BORD, round(h * k) + 2 * BORD; y, x = min((int(ciel[x:x + w].max()), x) for x in range(0, L - w + 1, 2)); ciel[x:x + w] = y + t; r[n] = (x + BORD, y + BORD, w - 2 * BORD, t - 2 * BORD)
    assert ciel.max() <= H, 'atlas plein : %d rangs' % ciel.max()
    return r


ZONES = ranger()


def cadre(t, cx, z0, l, h, c, ep=0.22, arc=False):
    """Encadrement clair en saillie peinte, son ombre dessous et le creux du jour."""
    clair, noir = tuple(min(255, int(v * 1.05)) for v in c), tuple(int(v * 0.62) for v in c)
    r = l / 2
    for e, q in ((ep + 0.07, noir), (ep, clair), (0.0, SOMBRE)):
        t.R(cx - r - e, z0, cx + r + e, z0 + h - (r if arc else -e), q, None if q != SOMBRE else T.MAT)
        if arc: t.demi(cx, z0 + h - r, r + e, q, None if q != SOMBRE else T.MAT)


def croisee(t, cx, z0, l, h, arc=False):
    """Vitre sombre et ses petits bois, en retrait dans le jour (haut et gauche du jour restent noirs : l'épaisseur du mur)."""
    a, b = cx - l / 2 + 0.18, cx + l / 2 - 0.08; t.R(a, z0 + 0.12, b, z0 + h - (l / 2 if arc else 0.22), VERRE, T.VERRE)
    if arc: t.demi(cx + 0.05, z0 + h - l / 2, l / 2 - 0.16, VERRE, T.VERRE)
    n = max(2, round(h / 0.9)); bois = (150, 140, 118)
    for i in range(1, n): t.trait(a, z0 + h * i / n, b, z0 + h * i / n, bois, 1, T.PEINT)
    for f in (0.33, 0.67): t.trait(a + (b - a) * f, z0 + 0.12, a + (b - a) * f, z0 + h - 0.3, bois, 1, T.PEINT)


def user(a, graine, force=1.0, coulures=0.05, pied=0.0, roule=False):
    """Grandes taches tièdes ou froides, coulures sous les saillies, pied sali. `roule` : le morceau se répète, ses taches se referment sur les bords."""
    h, w = a.shape[:2]; r = np.random.RandomState(graine)
    def nappe(nx, ny):
        g = r.rand(max(2, ny), max(2, nx)); g = np.pad(g, ((0, 1), (0, 1)), 'wrap') if roule else g
        q = np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float) / 255 - 0.5; return q
    f = 1 + force * (0.13 * nappe(4, 3) + 0.10 * nappe(11, 8) + 0.07 * nappe(36, 27)); t = 0.05 * force * nappe(5, 4)
    lig = nappe(max(8, w // 5), 2); f -= coulures * np.clip(lig * 3, 0, 1) * np.linspace(0.3, 1, h)[:, None]
    if pied: f *= 1 - pied * np.clip(1 - np.linspace(0, 1, h) / 0.3, 0, 1)[:, None] ** 1.5
    return a * f[..., None] * np.stack([1 + t, np.ones_like(t), 1 - t], -1)


def peindre(nom):
    if nom in CP.PEINTRES: return CP.PEINTRES[nom]()
    if nom in CG.PEINTRES: return CG.PEINTRES[nom]()
    l, h, _ = PIECES[nom]; _, _, w, k = ZONES[nom]; g = sum(ord(c) for c in nom); t = Toile(l, h, w, k, PIERRE, g); o = dict(graine=g, force=0.8)
    if nom in ('mur', 'mur-e', 'mur-m'):
        t.appareil(0, 0, l, h, {'mur': PIERRE, 'mur-e': EGLISE, 'mur-m': MAIRIE}[nom], 0.533, (0.9, 1.7), 0.03, 0.9); o.update(roule=True, force=1.2 if nom == 'mur-e' else 0.7 if nom == 'mur-m' else 0.35, coulures=0.05 if nom != 'mur' else 0.02)
    elif nom == 'garde':
        t.R(0, 0, l, h, PIERRE); t.R(0, 0.32, l, 1.5, CREUX)
        for i in range(24):
            x = 0.62 + i * 0.245
            if x < l - 0.3: t.R(x, 0.32, x + 0.13, 1.5, PIERRE); t.R(x - 0.02, 0.5, x + 0.15, 0.85, tuple(min(255, int(q * 1.04)) for q in PIERRE))
        t.R(0, 0.3, 0.55, 1.55, PIERRE); t.trait(0, 1.5, l, 1.5, (120, 100, 76), 1); o.update(coulures=0.1)
    elif nom == 'soutien': t.appareil(0, 0, l, h, tuple(int(v * 0.9) for v in PIERRE), 0.5, (0.8, 1.5), 0.045, 0.85); o.update(roule=True, force=1.1, coulures=0.08, pied=0.3)
    elif nom == 'fosse': t.R(0, 0, l, h, (196, 176, 134), T.MAT); o.update(roule=True, force=0.9, coulures=0.0)
    elif nom == 'toit':
        t.R(0, 0, l, h, (112, 116, 122), T.ZINC)
        for i in range(5): t.trait(i * 0.8 + 0.1, 0, i * 0.8 + 0.1, h, (88, 92, 98), 1)
        o.update(roule=True)
    elif nom == 'ogive':
        # baie gothique : deux lancettes sous un arc brisé [S]
        t.appareil(0, 0, l, h, EGLISE, 0.5, (0.8, 1.5), 0.03, 0.9); c = l / 2
        for e, q, m in ((0.3, tuple(int(v * 0.68) for v in EGLISE), None), (0.2, tuple(min(255, int(v * 1.05)) for v in EGLISE), None), (0.0, (58, 56, 60), T.VERRE)): t.poly([(c - 1.2 - e, 1.8), (c + 1.2 + e, 1.8), (c + 1.2 + e, 5.6), (c + 0.85 + e, 6.9), (c, 8.0 + e), (c - 0.85 - e, 6.9), (c - 1.2 - e, 5.6)], q, m)
        q = tuple(min(255, int(v * 0.95)) for v in EGLISE); t.R(c - 0.09, 1.8, c + 0.09, 5.9, q, T.PIERRE); t.trait(c, 5.8, c - 0.75, 6.9, q, 3, T.PIERRE); t.trait(c, 5.8, c + 0.75, 6.9, q, 3, T.PIERRE); o.update(force=1.4, coulures=0.1)
    elif nom == 'baie-m': t.appareil(0, 0, l, h, MAIRIE, 0.5, (0.9, 1.6), 0.025, 0.92); cadre(t, l / 2, 1.0, 1.7, 4.0, MAIRIE, 0.24, True); croisee(t, l / 2, 1.0, 1.7, 4.0, True); o.update(coulures=0.08)
    elif nom == 'arche':
        c = tuple(int(v * 0.9) for v in PIERRE); t.appareil(0, 0, l, h, c, 0.5, (0.8, 1.4), 0.04, 0.86); m = l / 2
        for e, q in ((0.5, tuple(min(255, int(v * 1.05)) for v in c)), (0.0, (52, 43, 33))): t.R(m - 1.7 - e, 0, m + 1.7 + e, 2.6, q, T.MAT if e == 0 else None); t.demi(m, 2.6, 1.7 + e, q, T.MAT if e == 0 else None)
        o.update(force=1.5, coulures=0.15, pied=0.3)
    else: raise KeyError(nom)
    a, m = t.rendre(1.4); return np.clip(user(a.astype(float), **o), 0, 255).astype(np.uint8), m


# T823, étape 4 : rugosité et métal des vitres peintes ; à 26 et 235 (la boîte à peindre commune), les flancs vus en long n'étaient qu'un miroir du ciel bleu
RUGUEUX_VERRE, METAL_VERRE = 78, 96


def textures():
    im, ms = np.zeros((H, L, 3), np.uint8), np.zeros((H // 4, L // 4, 4), np.uint8); im[:] = PIERRE; ms[..., 1], ms[..., 3] = 235, 255
    for n, (x, y, w, h) in ZONES.items():
        a, m = peindre(n); b = BORD; v = (m[..., 1] < 60) & (m[..., 2] > 150); m[v, 1], m[v, 2] = RUGUEUX_VERRE, METAL_VERRE; im[y - b:y + h + b, x - b:x + w + b] = np.pad(a, ((b, b), (b, b), (0, 0)), 'edge')
        q = np.asarray(Image.fromarray(m).resize((max(1, w // 4), max(1, h // 4)), Image.BOX)); ms[y // 4:y // 4 + q.shape[0], x // 4:x // 4 + q.shape[1]] = q
    return [dict(nom='colonnade', l=L, h=H, c=0, data=webp(im, 88), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='colonnade-m', l=L // 4, h=H // 4, c=4, data=ms.tobytes(), plans=1, rep=0, aniso=2)]


# au soleil ; à l'ombre, avec le renvoi chaud de la place ; dessous, galeries et fossé, qui n'ont que le ciel
COULEURS = {'': [1.16, 1.1, 1.02], '-dos': [2.85, 2.42, 1.93], '-creux': [2.15, 1.76, 1.34], '-fond': [2.15, 1.76, 1.34]}


def mats():
    t = {'map': 'colonnade', 'roughnessMap': 'colonnade-m', 'metalnessMap': 'colonnade-m'}; return [dict(nom='z-colonnade' + k, base='t38-vitres', tex=t, coul=c, **({'plein': 1} if k == '-fond' else {})) for k, c in COULEURS.items()]
