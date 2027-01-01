"""Saleté des façades (T1270, `style.salete`) : peinte dans les atlas `facade` et `magasins`, sans triangle, appel ni texture de plus.
Chaque marque a sa cause : l'eau file des bouts d'appui, de balcon et de corniche ; la suie reste où la pluie ne lave pas (dessous des
saillies) ; le pied prend les éclaboussures ; le zinc coule clair sur l'ardoise. Tirage à part : le reste de l'atlas ne bouge pas."""
import io

import numpy as np
from PIL import Image

import facade_relief as FR
import zones_royale_facades as A
from zones_outils import webp

SUIE = np.array([0.31, 0.295, 0.28], np.float32)                                 # teinte de la pierre sous une suie pleine
CLAIR = np.array([206, 210, 212], np.float32)                                      # coulure claire du zinc
FORCE = (1.8, 1.15, 2.0)                                                          # un immeuble ravalé, deux qui ne le sont pas


class Voile:
    """Champ de suie `d` et de coulure claire `c` (0 à 1) sur un rectangle peint de L × H mètres, z vers le haut, image ligne 0 en haut."""
    def __init__(self, L, H, pw, ph, graine):
        self.L, self.H, self.pw, self.ph = L, H, pw, ph; self.d, self.c = np.zeros((ph, pw), np.float32), np.zeros((ph, pw), np.float32)
        self.r = np.random.RandomState(graine); self.x = (np.arange(pw) + 0.5) * L / pw; self.z = H - (np.arange(ph) + 0.5) * H / ph

    def rangs(self, z0, z1):
        """Lignes de l'image entre deux hauteurs."""
        k = self.ph / self.H; return slice(max(0, int(round((self.H - z1) * k))), max(0, int(round((self.H - z0) * k))))

    def onde(self, x, pas):
        """Bruit doux de 0 à 1 le long du mur, d'une période de `pas` mètres environ."""
        n = int((x[-1] - x[0]) / pas) + 3; return np.interp((x - x[0]) / pas, np.arange(n), self.r.rand(n))

    def bande(self, x0, x1, z, h, f, pas=0.45, couche=None):
        """Suie accrochée sous une saillie posée à `z` : pleine en haut, éteinte à `h` dessous, le bord bas en festons."""
        d = self.d if couche is None else couche; a, b = np.searchsorted(self.x, (x0, x1)); s = self.rangs(z - 1.4 * h, z)
        if b - a < 1 or s.stop <= s.start: return
        x = self.x[a:b]; bas = h * (0.45 + 0.6 * self.onde(x, pas) + 0.35 * self.onde(x, pas / 4)); t = np.clip(1 - (z - self.z[s])[:, None] / bas[None], 0, 1); d[s, a:b] = np.maximum(d[s, a:b], f * t ** 1.3)

    def coulure(self, x, z, long, large, f, couche=None):
        """Eau sale partie de (x, z) : nette au départ, plus large et plus pâle en descendant."""
        d = self.d if couche is None else couche; a, b = np.searchsorted(self.x, (x - 2.5 * large, x + 2.5 * large)); s = self.rangs(z - long, z)
        if b - a < 1 or s.stop <= s.start: return
        t = ((z - self.z[s]) / long)[:, None]; e = np.abs(self.x[a:b] - x)[None] / (large * (0.6 + 0.5 * t)); d[s, a:b] += f * np.exp(-e ** 2 * 1.4) * (1 - t) ** 0.8 * np.minimum(1, t * 14 + 0.5)

    def pied(self, x0, x1, z, h, f):
        """Éclaboussures du trottoir : pleines au sol, éteintes à `h`."""
        a, b = np.searchsorted(self.x, (x0, x1)); s = self.rangs(z, z + 1.4 * h)
        if b - a < 1 or s.stop <= s.start: return
        x = self.x[a:b]; haut = h * (0.6 + 0.5 * self.onde(x, 0.7) + 0.3 * self.onde(x, 0.12)); t = np.clip(1 - (self.z[s][:, None] - z) / haut[None], 0, 1); self.d[s, a:b] = np.maximum(self.d[s, a:b], f * t ** 1.2)

    def poser(self, a, ou=1.0):
        """Rend l'image `a` (réels) salie, là où `ou` vaut 1."""
        d, c = (np.clip(q, 0, 0.8) * ou for q in (self.d, self.c)); a = a * (1 - d[..., None] * (1 - SUIE)); return np.clip(a + c[..., None] * (CLAIR - a), 0, 255)


def immeuble(V, d):
    """Un des trois dessins de `facade_relief.immeuble` : mêmes appuis, bandeaux, balcons et corniche."""
    x0, nb, bay = A.DESSINS[d]; L = nb * bay; w = FR.FEN[d][0]; r = V.r; F = FORCE[d]; axes = [x0 + (b + 0.5) * bay for b in range(nb)]
    V.pied(x0, x0 + L, 0, 0.9, 0.6); V.bande(x0, x0 + L, 4.04, 0.34, 0.34 * F)
    for k in range(6):
        z = A.RDC + k * A.ETAGE; zt = z + A.ETAGE; a, e = FR.FEN[d][1][k]; g = F * (0.8 + 0.4 * r.rand())
        if k not in FR.BALCON[d]:
            for x in axes:
                za = z + a - 0.17; V.bande(x - w - 0.22, x + w + 0.22, za, 0.32, 0.38 * g, 0.2)
                for q in (-1, 1):
                    f = g * (0.28 + 0.36 * r.rand()); u = x + q * (w + 0.17); l = 0.06 + 0.07 * r.rand(); V.coulure(u, za, max(0.2, za - z + 0.1), l, f)
                    # la même eau repart sous le bandeau, plus ou moins loin
                    if r.rand() < 0.75: V.coulure(u, z - 0.12, 0.7 + 1.8 * r.rand() ** 1.4, l * 1.3, f)
        if k == 5: V.bande(x0, x0 + L, FR.Z_CORNICHE, 0.8, 0.46 * F); bord, n = FR.Z_CORNICHE, 3
        elif k + 1 in FR.BALCON[d]: V.bande(x0, x0 + L, zt - 0.12, 1.0, 0.46 * g); bord, n = zt - 0.12, 2
        else: V.bande(x0, x0 + L, zt - 0.12, 0.5, 0.36 * g); bord, n = zt - 0.12, 1
        # coulures du bandeau, du balcon ou de la corniche, groupées sur les trumeaux
        for b in range(nb + 1):
            u = x0 + b * bay
            for _ in range(n):
                if r.rand() < 0.7: V.coulure(np.clip(u + 0.34 * r.randn(), x0 + 0.08, x0 + L - 0.08), bord, 0.7 + 1.7 * r.rand() ** 1.5, 0.05 + 0.1 * r.rand(), g * (0.16 + 0.26 * r.rand()))
            # la nappe : plusieurs filets confondus, large, celle qui se lit depuis la chaussée ; un trumeau sur deux environ, jamais la même longueur
            if r.rand() < (0.75 if n > 1 else 0.4): V.coulure(np.clip(u + 0.15 * r.randn(), x0 + 0.3, x0 + L - 0.3), bord, 1.2 + 1.7 * r.rand(), 0.2 + 0.2 * r.rand(), g * (0.2 + 0.2 * r.rand()))
        if d != 1 and k in (1, 2):                                                # bouts de la corniche de fenêtre
            for x in axes: [V.coulure(x + q * (w + 0.27), z + e + 0.2, 0.7 + 1.1 * r.rand(), 0.08, g * (0.12 + 0.2 * r.rand())) for q in (-1, 1)]
    V.bande(x0, x0 + L, FR.Z_CORNICHE + 0.64, 0.42, 0.3 * F)


def combles(V):
    """Brisis : mousse au chéneau, zinc clair coulé de la bavette et des joues de lucarne. Terrasson de zinc : bas terni, coulures pâles."""
    r = V.r; z, h = A.Z_ARDOISE, A.H_ARDOISE; V.pied(0, A.AL, z + 0.1, 0.8, 0.5)
    for b in range(6):
        x = (b + 0.5) * A.TRAVEE; V.bande(x - 0.75, x + 0.75, z + 2.12, 0.22, 0.4, 0.2); V.bande(x - 0.62, x + 0.62, z + 0.32, 0.16, 0.3, 0.2)
        for q in (-1, 1): V.coulure(x + q * 0.9, z + 2.12, 1.2 + 0.7 * r.rand(), 0.12, 0.26 + 0.24 * r.rand(), V.c)
        for _ in range(4): V.coulure(x + A.TRAVEE * (r.rand() - 0.5), z + h - 0.2, 0.4 + 1.6 * r.rand() ** 1.5, 0.06 + 0.1 * r.rand(), 0.2 + 0.28 * r.rand(), V.c)
    z = A.Z_ZINC; V.pied(0, A.AL, z, 0.35, 0.3)
    for j in range(46):
        if r.rand() < 0.6: V.coulure((j + 0.5) * A.AL / 46 + 0.03, z + A.H_ZINC, A.H_ZINC * (0.4 + 0.6 * r.rand()), 0.03, 0.1 + 0.2 * r.rand())
        if r.rand() < 0.5: V.coulure((j + r.rand()) * A.AL / 46, z + A.H_ZINC, A.H_ZINC * (0.4 + 0.6 * r.rand()), 0.06 + 0.05 * r.rand(), 0.12 + 0.2 * r.rand(), V.c)


def facades(textures, MA, cases=()):
    """Salit l'atlas `facade` rendu (celui du lieu, ou du voisin dont il a pris la place). Le ton 2 (`MA.Z_PIED`) devient une copie des refends au bas éclaboussé : seul le premier rang du mur la lit.
    `cases` (T1311) : rectangles [x0, z0, x1, z1] de l'atlas où un constructeur a peint des croisées sur la bande des vitrines ; le pied éclaboussé des vitrines y ferait un trait à mi-hauteur."""
    t, k = (next(e for e in textures if e['nom'] == n) for n in ('facade', 'facade-m')); a = np.asarray(Image.open(io.BytesIO(t['data'])).convert('RGB'), np.float32)[::-1].copy(); H, L, _ = a.shape; V = Voile(A.AL, A.AH, L, H, 1270)
    m = np.frombuffer(k['data'], np.uint8).reshape(k['h'], k['l'], k['c'])[::-1]; m = np.asarray(Image.fromarray(m[..., :3]).resize((L, H), Image.BILINEAR), int)
    s = V.rangs(MA.Z_REFEND, MA.Z_REFEND + MA.H_REFEND); p = V.rangs(MA.Z_PIED, MA.Z_PIED + MA.H_REFEND).start; a[p:p + s.stop - s.start] = a[s]
    V.pied(0, A.AL, MA.Z_PIED, 0.95, 0.62); V.pied(0, A.AL, MA.Z_VITRINE, 0.32, 0.5)
    for x0, z0, x1, z1 in cases: u = np.searchsorted(V.x, (x0, x1)); V.d[V.rangs(z0, z1), u[0]:u[1]] = 0
    combles(V)
    for d in range(3): immeuble(V, d)
    ou = np.clip((60 - m[..., 2]) / 20, 0, 1) * np.clip((m[..., 1] - 90) / 30, 0, 1)      # ni les vitres, ni les glaces
    t['data'] = webp(np.ascontiguousarray(V.poser(a, ou).round().astype(np.uint8)[::-1]))


def au_propre(uv, MA):
    """Les coordonnées d'un mur sali, relues par un lieu voisin à l'atlas propre : la bande éclaboussée (`MA.Z_PIED`), qui y est restée le ton 2 (ou un rang ôté), redevient les refends."""
    z = uv[:, 1] * A.AH; g = (z > MA.Z_PIED) & (z < MA.Z_PIED + MA.H_REFEND); v = np.where(g, uv[:, 1] + (MA.Z_REFEND - MA.Z_PIED) / A.AH, uv[:, 1]); return np.stack([uv[:, 0], v], 1).astype(uv.dtype)


def saillie(m, n0, pied=False):
    """Suie des saillies en géométrie (dalles, bandeaux, consoles, plinthe), dans les couleurs des sommets posés depuis `n0` : le dessous
    noircit vers le mur, la face vers son arête basse où l'eau goutte ; `pied` : la plinthe, éclaboussée. Une façade sur l'autre varie."""
    a = m.a; P = np.array(a['position'][n0 * 3:]).reshape(-1, 3); N = a['normal'][n0 * 3 + 1::3]
    if not len(P): return
    bas, h = P[:, 1].min(), max(0.05, np.ptp(P[:, 1])); f = 0.75 + 0.5 * abs(np.sin(P[0, 0] * 1.7 + P[0, 2] * 2.3 + bas))
    for i, (q, n) in enumerate(zip(P, N)):
        t = 1 - (q[1] - bas) / h
        # les deux premiers sommets d'une sous-face sont contre le mur (ordre de `boite`)
        d = 0.3 if n > 0.5 else (0.62 if i % 4 < 2 else 0.4) if n < -0.9 else (0.22 + 0.4 * t) if pied else 0.1 + 0.42 * t
        for j in range(3): a['color'][(n0 + i) * 3 + j] *= 1 - min(0.8, d * f) * (1 - float(SUIE[j]) ** 2.2)


# carreaux de l'atlas des grands magasins : (hauteur de la saillie, hauteur de suie, force), départs d'eau (part de la largeur, hauteur, longueur)
MAGASINS = {
    'travee': ([(0.82, 0.3, 0.34), (3.88, 0.35, 0.3)], [(0.017, 0.82, 0.8), (0.34, 0.82, 0.7), (0.67, 0.82, 0.8), (0.985, 0.82, 0.7)]),
    'rotonde': ([(0.72, 0.4, 0.3), (4.0, 0.5, 0.42)], [(0.2, 0.72, 0.7), (0.8, 0.72, 0.65), (0.05, 3.6, 1.8), (0.95, 3.6, 1.3)]),
    'attique': ([(0.4, 0.35, 0.36), (4.0, 0.55, 0.42)], [(0.04, 0.4, 0.4), (0.32, 0.4, 0.4), (0.18, 4.0, 1.5), (0.5, 4.0, 1.1), (0.82, 4.0, 1.7)]),
    'pilastre': ([(4.0, 0.6, 0.42)], [(0.12, 4.0, 1.6), (0.55, 4.0, 1.1), (0.86, 4.0, 2.2)]),
    'arcade': ([(0.3, 0.3, 0.34), (5.6, 0.6, 0.42)], [(0.08, 5.6, 2.2), (0.9, 5.6, 1.7)]),
    'pierre': ([(4.2, 0.6, 0.4)], [(0.1, 4.2, 1.7), (0.42, 4.2, 0.9), (0.8, 4.2, 2.1)]),
    'corniche': ([(1.24, 0.5, 0.4), (0.72, 0.6, 0.34)], [(0.15, 0.72, 0.7), (0.52, 0.72, 0.6), (0.83, 0.72, 0.7)]),
    'balustre': ([(0.92, 0.3, 0.4), (0.2, 0.2, 0.3)], []),
    'mosaique': ([(1.68, 0.3, 0.3)], [(0.2, 1.68, 1.1), (0.61, 1.68, 0.9), (0.9, 1.68, 1.2)])}


def magasins(carreaux):
    """Salit les carreaux de l'atlas `magasins` (`atlas_magasins.Carreau`), avant leur réduction."""
    for i, c in enumerate(carreaux):
        if c.nom not in (*MAGASINS, 'granit', 'toit', 'dome'): continue
        V = Voile(c.L, c.Z, c.w * 3, c.h * 3, 1300 + i); r = V.r; bandes, eaux = MAGASINS.get(c.nom, ([], []))
        for z, h, f in bandes: V.bande(0, c.L, z, h * 1.7, f * 1.8)
        for p, z, l in eaux: V.coulure(p * c.L, z, l * (0.8 + 0.4 * r.rand()), 0.13 + 0.09 * r.rand(), 0.5 + 0.3 * r.rand())
        if c.nom == 'granit': V.pied(0, c.L, 0, 0.6, 0.34)
        if c.nom in ('toit', 'dome'): [V.coulure(r.rand() * c.L, z, 0.5 + 1.4 * r.rand(), 0.05 + 0.05 * r.rand(), 0.14 + 0.2 * r.rand(), V.c if j % 2 else None) for z in ((7.0, 4.6, 2.3) if c.nom == 'toit' else (6.0, 3.6)) for j in range(6)]
        m = np.asarray(c.ms); c.im = Image.fromarray(V.poser(np.asarray(c.im, np.float32), m[..., 2] < 100).astype(np.uint8))
