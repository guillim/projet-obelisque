"""T737 (docs/lieux/devantures-hd.md) : l'atelier des devantures en haute définition, celles que le jeu montre à moins de 12 m du joueur.

Une boutique se décrit dans le repère de sa façade, en mètres : `s` le long de la rue (vers la droite, vue du trottoir), `d` vers la rue
(négatif : dans la boutique), `z` vers le haut. Tout tient en deux appels, avec les matériaux de la place :
  - `Atelier.face`, `bloc`, `moulure`, `tour`, `fuseau`, `lettres` : le solide, sur le mur vitré de la place (`t38-vitres`) et un atlas à lui ;
  - `Atelier.voile` : reflets de la glace et ombres posées, transparents (`nappe-eau`).
Aucune couleur par sommet dans ces matériaux, donc aucune ombre possible entre deux objets : l'atlas porte des bandes de matière dont la
hauteur est un dégradé, du noir à la pleine lumière. `cuire` calcule la lumière reçue par chaque sommet (ciel de la rue, lampes, objets qui
la cachent) et choisit d'après elle sa hauteur dans la bande : le grain court en longueur, l'ombre se lit en hauteur, sans un nuanceur de plus."""
import contextlib, io, math, os, random, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np
from PIL import Image

import enseignes_rue as ER
from facades import RENVOI

ATLAS, VOILE = (1024, 640), (256, 256)                                              # texels ; masque et réductions compris : 4 063 232 octets, sous 4 Mio
BANDE, HAUT, Y0 = 512, 32, 256                                                      # une bande de matière : longueur, hauteur, première ligne de l'atlas
TEXEL, GAIN, KM = 128.0, 1.35, 2.6                                                  # texels par mètre ; gain des boutiques simples ; pleine lumière d'une bande (1 : mur à l'ombre)
PAS = 0.045                                                                         # maille de la grille qui sert à savoir ce qui cache la lumière (m)


def lin(c): c = np.asarray(c, float) / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def srgb(v): v = np.clip(v, 0, 1); return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
def flou(a, r):
    """Moyenne glissante, trois passes : assez proche d'un flou gaussien."""
    r = int(round(r))
    if r < 1: return a
    for axe in (0, 1):
        for _ in range(3):
            b = np.concatenate([np.repeat(np.take(a, [0], axe), r + 1, axe), a, np.repeat(np.take(a, [-1], axe), r, axe)], axe).cumsum(axe)
            n = a.shape[axe]; a = (np.take(b, range(2 * r + 1, n + 2 * r + 1), axe) - np.take(b, range(0, n), axe)) / (2 * r + 1)
    return a


def simplifier(P, tol=0.012):
    """Un trait débarrassé des points dont l'écart à la corde ne se voit pas (part de la hauteur de lettre)."""
    if len(P) < 3: return P
    a, b = P[0], P[-1]; v = b - a; l = np.linalg.norm(v); e = [np.linalg.norm(p - a) if l < 1e-6 else abs(v[0] * (p - a)[1] - v[1] * (p - a)[0]) / l for p in P[1:-1]]; k = int(np.argmax(e)) + 1
    return simplifier(P[:k + 1], tol)[:-1] + simplifier(P[k:], tol) if e[k - 1] > tol else [a, b]


def bruit(h, l, ech, graine):
    """Bruit doux entre -1 et 1, de grain (vertical, horizontal) `ech` en texels."""
    g = np.random.default_rng(graine).normal(size=(h, l))
    for axe, e in enumerate(ech):
        r = max(0, int(e / 2))
        if r: k = np.ones(2 * r + 1) / (2 * r + 1); g = np.apply_along_axis(lambda v: np.convolve(np.concatenate([v[-r:], v, v[:r]]), k, 'valid'), axe, g)
    return np.clip(g / (2.2 * g.std() + 1e-9), -1, 1)


# matières : (couleur, grain, rugosité, métal). Le grain court dans la longueur.
def _bois(n, f): return lambda y, x: f * (0.6 * bruit(HAUT, BANDE, (1, 60), n) + 0.4 * bruit(HAUT, BANDE, (2, 160), n + 1))
def _peint(n, f): return lambda y, x: f * (0.5 * bruit(HAUT, BANDE, (1, 40), n) + 0.5 * bruit(HAUT, BANDE, (6, 30), n + 1)) - 1.6 * f * (bruit(HAUT, BANDE, (2, 7), n + 2) > 0.93)
def _pierre(n, f): return lambda y, x: f * (0.5 * bruit(HAUT, BANDE, (2, 2), n) + 0.5 * bruit(HAUT, BANDE, (6, 14), n + 1))
def _brosse(n, f): return lambda y, x: f * bruit(HAUT, BANDE, (1, 90), n)
def _toile(n, f): return lambda y, x: f * (0.35 * ((x % 2) * 2 - 1) + 0.65 * bruit(HAUT, BANDE, (3, 9), n))
def _tresse(n, f): return lambda y, x: f * np.sign(np.sin(x * math.pi / 5) * np.sin((y + 0.5) * math.pi / 3)) * (0.7 + 0.3 * bruit(HAUT, BANDE, (1, 5), n))
def _croute(n, f): return lambda y, x: f * (0.5 * bruit(HAUT, BANDE, (3, 5), n) + 0.5 * bruit(HAUT, BANDE, (2, 16), n + 1)) + 0.5 * f * np.sin(x * math.pi / 13) ** 6


GRAINS = {'bois': _bois, 'peint': _peint, 'pierre': _pierre, 'brosse': _brosse, 'toile': _toile, 'tresse': _tresse, 'croute': _croute}


class Peinture:
    """Un tableau peint en relief (mètres, `y` vers le haut) : chaque objet pose sa couleur et son épaisseur ; `finir` en tire l'éclairage,
    les creux et les ombres portées. Sert aux murs du fond et aux dessus de caisses : trop loin pour être modelés, trop près pour rester plats."""
    def __init__(self, l, h, texels, fond=(120, 110, 100), sur=2):
        self.L, self.H, self.w, self.h, self.sur = l, h, texels[0] * sur, texels[1] * sur, sur; self.px, self.py = self.w / l, self.h / h
        self.c = np.ones((self.h, self.w, 3)) * lin(fond); self.e = np.zeros((self.h, self.w)); self.g = np.ones((self.h, self.w)); self.X, self.Y = (np.arange(self.w) + 0.5) / self.px, h - (np.arange(self.h) + 0.5) / self.py
    def _zone(self, x0, x1, y0, y1):
        a, b, c, d = max(0, int(x0 * self.px)), min(self.w, int(math.ceil(x1 * self.px))), max(0, int((self.H - y1) * self.py)), min(self.h, int(math.ceil((self.H - y0) * self.py)))
        return ((slice(c, d), slice(a, b)), *np.meshgrid(self.X[a:b], self.Y[c:d])) if b > a and d > c else (None, None, None)
    def _poser(self, z, m, e, c, g=1.0):
        v = m & (e >= self.e[z] - 1e-6); self.e[z] = np.where(v, e, self.e[z]); self.c[z] = np.where(v[..., None], lin(c) if not isinstance(c, np.ndarray) else c, self.c[z]); self.g[z] = np.where(v, g, self.g[z])
    def boite(self, x0, x1, y0, y1, e, c, g=1.0):
        z, X, Y = self._zone(x0, x1, y0, y1)
        if X is not None: self._poser(z, (X >= x0) & (X <= x1) & (Y >= y0) & (Y <= y1), np.full(X.shape, e), c, g)
    def boule(self, x, y, rx, ry, e, c, a=0.0, p=0.5, g=1.0):
        """Ellipse bombée de demi-axes (rx, ry), tournée de `a` : `e`, l'épaisseur du dessous ; miche, bol vu de face, fleur…"""
        r = max(rx, ry); z, X, Y = self._zone(x - r, x + r, y - r, y + r)
        if X is None: return
        u, v = (X - x) * math.cos(a) + (Y - y) * math.sin(a), (Y - y) * math.cos(a) - (X - x) * math.sin(a); q = 1 - (u / rx) ** 2 - (v / ry) ** 2
        self._poser(z, q > 0, e + min(rx, ry) * np.maximum(q, 0) ** p, c, g)
    def tour(self, x, y, profil, e, c, g=1.0):
        """Un objet tourné (vase, bol, lampe) : `profil`, des (hauteur, rayon) au-dessus de `y`."""
        h, r = np.array(profil).T; z, X, Y = self._zone(x - r.max(), x + r.max(), y + h.min(), y + h.max())
        if X is None: return
        R = np.interp(Y - y, h, r); self._poser(z, np.abs(X - x) < R, e + np.sqrt(np.maximum(R * R - (X - x) ** 2, 0)), c, g)
    def finir(self, lampe=None):
        """Couleur linéaire × lumière. `lampe(X, Y)` : la lumière du mur (1 : mur de la rue à l'ombre)."""
        m = (self.px + self.py) / 2; e = self.e; gy, gx = np.gradient(flou(e, 1), 1 / self.py, 1 / self.px); n = 1 / np.sqrt(1 + gx * gx + gy * gy)
        lum = np.clip(0.55 + 0.45 * n * (1 + 0.55 * np.clip(gy, -1.5, 1.5) + 0.25 * np.clip(-gx, -1.5, 1.5)), 0.25, 1.7)
        for r, f in ((0.03, 3.0), (0.12, 1.5)): lum = lum * np.clip(1 - f * np.maximum(flou(e, r * m) - e, 0) / (r + 0.05), 0.35, 1)
        o = np.zeros_like(e)
        for k in range(1, 9): p = int(k * 0.014 * self.py); o = np.maximum(o, np.clip((np.concatenate([np.repeat(e[:1], p, 0), e[:-p]]) - e - k * 0.014) * 30, 0, 1)) if p else o
        lum = lum * (1 - 0.45 * flou(o, 0.008 * m)); X, Y = np.meshgrid(self.X, self.Y); lum = lum * (lampe(X, Y) if lampe else 1.0); lum = np.where(self.g > 1, self.g, lum)
        v = self.c * lum[..., None]; s = self.sur; return v.reshape(self.h // s, s, self.w // s, s, 3).mean((1, 3))


class Palette:
    """Un atlas et son masque (rugosité, métal, au quart de sa taille) : des images, et les bandes de matière à partir de la ligne `y0`. `libres` : les
    zones où ranger les petites images. Une matière peut dire en sixième le rang de son grain, sinon le sien : la même garde son dessin d'un atlas à l'autre."""
    def __init__(self, cle, matieres, couleurs, chaud=(1.0, 1.0, 1.0), taille=ATLAS, y0=Y0, libres=((704, 0, 1024, 256), (512, 256, 1024, 640))):
        self.cle, self.taille, self.tuiles, self.mat, self.libres, self.etage = cle, taille, {}, {}, libres, [[x, y, 0] for x, y, _, _ in libres]
        self.atlas = np.zeros((taille[1], taille[0], 3)); self.masque = np.zeros((taille[1] // 4, taille[0] // 4, 4), np.uint8); self.masque[...] = (0, 235, 0, 255)
        bandes = list(matieres.items()); X, Y = np.meshgrid(np.arange(BANDE), np.arange(HAUT)); k = KM * (np.clip((Y - 2.5) / 27, 0, 1)) ** 2
        nc, place = (len(couleurs) + 15) // 16, (taille[1] - y0) // HAUT
        if len(bandes) + nc > place: raise SystemExit('%s : %d bandes de matière pour %d' % (cle, len(bandes) + nc, place))
        chaleur = 1 + (np.array(chaud) - 1) * np.clip((k - 0.9) / 0.6, 0, 1)[..., None]                                # la pleine lumière n'existe que sous les lampes : elle en prend la teinte
        for i, (nom, (c, genre, force, rug, met, *rang)) in enumerate(bandes):
            y = y0 + i * HAUT; self.mat[nom] = (4.0, 504.0, y, True, met > 0.3 or rug < 0.42); self.atlas[y:y + HAUT, :BANDE] = lin(c) * np.clip(1 + GRAINS[genre](40 + 7 * (rang[0] if rang else i), force)(Y, X), 0.1, 2.2)[..., None] * k[..., None] * chaleur
            self.masque[y // 4:(y + HAUT) // 4, :BANDE // 4, 1:3] = (round(rug * 255), round(met * 255))
        for i, (nom, v) in enumerate(couleurs.items()):
            c, rug = (v, 0.8) if len(v) == 3 else (v[:3], v[3]); y, x = y0 + (len(bandes) + i // 16) * HAUT, 32 * (i % 16); self.mat[nom] = (x + 4.0, 24.0, y, False, False); g = 1 + 0.05 * bruit(HAUT, 32, (2, 3), 900 + i)
            self.atlas[y:y + HAUT, x:x + 32] = lin(c) * g[..., None] * k[:, :32, None] * chaleur[:, :32]; self.masque[y // 4:(y + HAUT) // 4, x // 4:x // 4 + 8, 1] = round(rug * 255)
    def fond(self, v): self.atlas[:256, :704] = v; self.tuiles['fond'] = (0, 0, 704, 256)
    def tuile(self, nom, v, rug=0.92):
        """Range une image (linéaire, 1 : mur à l'ombre) dans l'atlas, par étagères."""
        h, l = v.shape[:2]
        for r, e in zip(self.libres, self.etage):
            if e[0] + l > r[2]: e[0], e[1], e[2] = r[0], e[1] + e[2], 0
            if e[1] + h <= r[3] and l <= r[2] - r[0]:
                x, y = e[0], e[1]; self.atlas[y:y + h, x:x + l] = v[..., :3]; self.tuiles[nom] = (x, y, x + l, y + h); e[0] += l; e[2] = max(e[2], h); self.masque[y // 4:(y + h) // 4, x // 4:(x + l) // 4, 1] = round(rug * 255); return
        raise SystemExit('%s : plus de place dans l\'atlas pour %s (%d × %d)' % (self.cle, nom, l, h))
    def textures(self):
        """Ses deux textures et son matériau, le mur vitré de la place."""
        self.apercu = np.round(srgb(self.atlas / KM) * 255).astype(np.uint8); n, (l, h) = self.cle, self.taille
        return [dict(nom=n, l=l, h=h, data=webp(self.apercu, 88), c=0, srgb=1, aniso=8, type='image/webp'), dict(nom=n + '-m', l=l // 4, h=h // 4, data=self.masque.tobytes(), c=4, plans=1, aniso=1)], dict(nom='z-' + n, base='t38-vitres', tex={'map': n, 'roughnessMap': n + '-m', 'metalnessMap': n + '-m'}, coul=[round(c * GAIN * KM, 4) for c in RENVOI])
    def octets(self): return round((self.taille[0] * self.taille[1] * 4 + self.masque.size) * 4 / 3)


def webp(v, q, **o): b = io.BytesIO(); Image.fromarray(v).save(b, 'WEBP', quality=q, method=6, **o); return b.getvalue()


class Atelier:
    """Une devanture. `ligne` : pied de la façade à s = 0 et s = L, en mètres du jeu ; la rue est à droite de ce trait. `lampes` : (s, d, z, force).
    T741 : `metier`, la palette partagée où sont peints la pièce et ses pièces posées ; `with A.dedans():` y dessine, `with A.dedans(nom, pose):` une pièce."""
    def __init__(self, cle, a, b, matieres, couleurs, lampes=(), ambiance=0.5, chaud=(1.0, 1.0, 1.0), metier=None, **palette):
        self.cle, self.a, self.L = cle, np.array(a, float), math.dist(a, b); self.t = (np.array(b, float) - a) / self.L; self.n = np.array([self.t[1], -self.t[0]])
        self.lampes, self.ambiance = lampes, ambiance; self.F, self.V, self.compte, self.part = [], [], {}, ''; self.voiles, self.cadres = np.zeros((VOILE[1], VOILE[0], 4)), {}
        self.palettes = [Palette('pres-' + cle, matieres, couleurs, chaud, **palette), *([metier] if metier else [])]; self.pal, self.de, self.poses, self.pose = 0, [], [], None      # `de` : de quelle palette et de quelle pose vient chaque face
    @property
    def mat(self): return self.palettes[self.pal].mat
    @property
    def tuiles(self): return self.palettes[self.pal].tuiles
    @contextlib.contextmanager
    def dedans(self, piece=None, pose=(0, 0, 0, 0)):
        """Ce qui suit se peint avec la palette du métier ; `piece` : dessinée autour de (0, 0, 0), posée en `pose` (s, d, z, angle vers la gauche, en degrés)."""
        self.pal = len(self.palettes) - 1; avant, self.part = self.part, piece or self.part
        if piece: self.pose = len(self.poses); self.poses.append((piece, *pose))
        try: yield
        finally: self.pal, self.pose, self.part = 0, None, avant
    def tourner(self, V, inverse=False):
        x = math.radians(self.poses[self.pose][4]) * (-1 if inverse else 1); c, q = math.cos(x), math.sin(x); V = np.asarray(V, float); return np.stack([V[..., 0] * c + V[..., 1] * q, V[..., 1] * c - V[..., 0] * q, V[..., 2]], -1)

    # ------------------------------------------------------------ images de l'atlas
    def fond(self, v): self.palettes[self.pal].fond(v)
    def tuile(self, nom, v, rug=0.92): self.palettes[self.pal].tuile(nom, v, rug)
    @staticmethod
    def image(im): return lin(np.asarray(im.convert('RGB')))
    def voile_peint(self, nom, x, y, v): h, l = v.shape[:2]; self.voiles[y:y + h, x:x + l] = v; self.cadres[nom] = (x, y, x + l, y + h)

    # ------------------------------------------------------------ formes
    def face(self, P, mat, n, fin=0.0, k=None, normales=None, u=None):
        """Un triangle ou un quadrilatère, tourné vers `n` ; `fin` : côté le plus long d'un carreau (m), pour que la lumière y varie ; `k` : lumière
        imposée (lampe, écran). `mat` : une matière, ou une image de l'atlas ('fond', (x0, y0, x1, y1) en parts, y vers le haut)."""
        P = np.array(P, float); n = np.array(n, float); n /= np.linalg.norm(n) + 1e-12
        if self.pose is not None: P = self.tourner(P) + self.poses[self.pose][1:4]; n = self.tourner(n); normales = None if normales is None else list(self.tourner(normales))
        if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), n) < 0:
            P = P[::-1]; normales = normales[::-1] if normales is not None else None; u = u[::-1] if u is not None else None
            if not isinstance(mat, str) and len(mat) == 2: mat = (*mat, True)
        N = np.array(normales if normales is not None else [n] * len(P), float)
        if len(P) == 3: self.F.append((P, N, mat, k, self.part, u)); self.de.append((self.pal, self.pose)); self.compte[self.part] = self.compte.get(self.part, 0) + 1; return
        lu, lv = max(np.linalg.norm(P[1] - P[0]), np.linalg.norm(P[2] - P[3])), max(np.linalg.norm(P[3] - P[0]), np.linalg.norm(P[2] - P[1]))
        long = isinstance(mat, str) and self.mat[mat][3]; f = min(fin or 1e9, 3.9 if long else 1e9); nu, nv = max(1, math.ceil(lu / f - 1e-6)), max(1, math.ceil(lv / f - 1e-6))
        if long and u is None: u = [0, lu, lu, 0] if lu >= lv else [0, 0, lv, lv]
        def bi(Q, a, b): Q = np.asarray(Q, float); return (Q[0] * (1 - a) + Q[1] * a) * (1 - b) + (Q[3] * (1 - a) + Q[2] * a) * b
        for i in range(nu):
            for j in range(nv):
                c = [(i / nu, j / nv), ((i + 1) / nu, j / nv), ((i + 1) / nu, (j + 1) / nv), (i / nu, (j + 1) / nv)]
                self.F.append((np.array([bi(P, *q) for q in c]), np.array([bi(N, *q) for q in c]), mat if isinstance(mat, str) else (*mat[:2], len(mat) > 2, c), k, self.part, None if u is None else [float(bi(u, *q)) for q in c])); self.de.append((self.pal, self.pose)); self.compte[self.part] = self.compte.get(self.part, 0) + 2
    def pan(self, s0, s1, z0, z1, d, mat, fin=0.0, k=None, dos=False): self.face([(s0, d, z0), (s1, d, z0), (s1, d, z1), (s0, d, z1)], mat, (0, -1 if dos else 1, 0), fin, k)
    def plat(self, s0, s1, d0, d1, z, mat, haut=True, fin=0.0, k=None): self.face([(s0, d1, z), (s1, d1, z), (s1, d0, z), (s0, d0, z)], mat, (0, 0, 1 if haut else -1), fin, k)
    def joue(self, s, d0, d1, z0, z1, mat, g, fin=0.0, k=None): self.face([(s, d0, z0), (s, d1, z0), (s, d1, z1), (s, d0, z1)], mat, (g, 0, 0), fin, k)
    def bloc(self, s0, s1, d0, d1, z0, z1, mat, faces='fgdh', fin=0.0, k=None, devant=None):
        """Une boîte : f avant, a arrière, g gauche, d droite, h dessus, b dessous ; `devant` : autre matière de la face avant."""
        for c in faces:
            if c in 'fa': self.pan(s0, s1, z0, z1, d1 if c == 'f' else d0, devant if devant and c == 'f' else mat, fin, k, c == 'a')
            elif c in 'gd': self.joue(s0 if c == 'g' else s1, d0, d1, z0, z1, mat, -1 if c == 'g' else 1, fin, k)
            else: self.plat(s0, s1, d0, d1, z1 if c == 'h' else z0, mat, c == 'h', fin, k)
    def moulure(self, a, b, profil, mat, axe='s', fin=0.0):
        """Profil [(d, z)] tiré le long de la rue de `a` à `b` (`axe` 's'), ou [(s, d)] tiré en hauteur (`axe` 'z') ; la matière est à droite du tracé."""
        for (p0, q0), (p1, q1) in zip(profil, profil[1:]):
            if axe == 's': self.face([(a, p0, q0), (b, p0, q0), (b, p1, q1), (a, p1, q1)], mat, (0, q1 - q0, p0 - p1), fin)
            else: self.face([(p0, q0, a), (p0, q0, b), (p1, q1, b), (p1, q1, a)], mat, (q0 - q1, p1 - p0, 0), fin)
    def tour(self, s, d, z, profil, mat, n=10, k=None, demi=False, rangs=False):
        """Un objet tourné autour de son axe vertical : `profil` [(rayon, hauteur)], de bas en haut. `demi` : la moitié vue de la rue seulement ; `rangs` : le grain tourne autour."""
        m = n // 2 if demi else n; A = [(math.pi if demi else 2 * math.pi) * i / m for i in range(m + 1)]
        Q = [np.array((h1 - h0, r0 - r1)) / (math.hypot(h1 - h0, r0 - r1) or 1) for (r0, h0), (r1, h1) in zip(profil, profil[1:])]
        def lisse(i, j): v = Q[i] + Q[j] if 0 <= j < len(Q) and Q[i] @ Q[j] > 0.45 else Q[i]; return v / (np.linalg.norm(v) or 1)      # les anneaux d'une même courbe partagent leur normale
        for i, ((r0, h0), (r1, h1)) in enumerate(zip(profil, profil[1:])):
            p, bas_, haut_ = Q[i], lisse(i, i - 1), lisse(i, i + 1)
            for a, b in zip(A, A[1:]):
                N = [(math.cos(x) * g[0], math.sin(x) * g[0], g[1]) for x, g in ((a, bas_), (b, bas_), (b, haut_), (a, haut_))]; P = [(s + r * math.cos(x), d + r * math.sin(x), z + h) for x, r, h in ((a, r0, h0), (b, r0, h0), (b, r1, h1), (a, r1, h1))]; v = np.mean(N, 0)
                R0 = max(r0, 0.03); U = [h0, h0, h1, h1] if rangs else [a * R0, b * R0, b * R0, a * R0]
                if r0 < 1e-4: P, N, U = P[1:], N[1:], U[1:]
                elif r1 < 1e-4: P, N, U = P[:3], N[:3], U[:3]
                self.face(P, mat, v, k=k, normales=N, u=U if isinstance(mat, str) and self.mat[mat][3] else None)
    def fuseau(self, p, q, r, mat, n=6, m=4, plat=1.0, pointe=0.25):
        """Un pain : un fuseau de `p` à `q`, de rayon `r`, aplati de `plat`, aux bouts réduits à `pointe` du rayon."""
        p, q = np.array(p, float), np.array(q, float); w = q - p; l = np.linalg.norm(w); w /= l; a = np.cross(w, (0, 0, 1) if abs(w[2]) < 0.9 else (0, 1, 0)); a /= np.linalg.norm(a); b = np.cross(a, w); b = b if b[2] >= 0 else -b
        S = [i / m for i in range(m + 1)]; R = [r * (pointe + (1 - pointe) * math.sin(math.pi * min(1, max(0, 0.06 + 0.88 * t))) ** 0.55) for t in S]
        def pt(i, j): x = 2 * math.pi * j / n; v = a * math.cos(x) + b * math.sin(x) * plat; return p + w * l * S[i] + v * R[i], a * math.cos(x) + b * math.sin(x) / plat
        for i in range(m):
            for j in range(n): C = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)]; self.face([c[0] for c in C], mat, np.mean([c[1] for c in C], 0), normales=[c[1] for c in C], u=[S[i] * l, S[i + 1] * l, S[i + 1] * l, S[i] * l] if self.mat[mat][3] else None)
    def lettres(self, texte, s, z, d, h, mat, tranche, e=0.18, esp=0.3, genre='baton', ep=0.03, ombre=None, k=1.0, francs=''):
        """Un nom en relief, centré en `s`, pied à `z`, capitales de `h` : traits d'`enseignes_rue.py` (aucune police), épais de `ep` devant `d`.
        `francs='N'` (T934) : deux jambages droits et une diagonale coupée à plat ; d'un seul trait, l'onglet des angles aigus l'amincit et l'effile."""
        x = s - ER.large(texte, esp, e) * h / 2; s0 = x
        for ch in texte:
            w, traits = ER.glyphe(ch)
            if ch == 'N' and ch in francs: self.n_franc(x, d, z, h, w, e, mat, tranche, ep, k); traits = []
            for q in traits:
                P = simplifier([np.array(p, float) for i, p in enumerate(q) if i == 0 or math.dist(p, q[i - 1]) > 1e-6])
                if len(P) < 2: continue
                ferme = len(P) > 3 and math.dist(P[0], P[-1]) < 1e-3; D = [(b - a) / np.linalg.norm(b - a) for a, b in zip(P, P[1:])]; G = []
                def gras(t): return e / 2 if genre == 'baton' else e / 2 * (0.4 + 0.6 * min(1.0, abs(t[1]) * (1.0 if t[0] * t[1] <= 0 or abs(t[0]) < 0.2 else 0.5)) ** 1.3)
                for i, p in enumerate(P):
                    t0, t1 = (D[i - 1] if i else (D[-1] if ferme else D[0])), (D[i] if i < len(D) else (D[0] if ferme else D[-1])); n0, n1 = np.array([-t0[1], t0[0]]), np.array([-t1[1], t1[0]]); m = n0 + n1; c = max(0.35, float(m @ m) / 2) if m @ m > 1e-6 else 1.0
                    bout = np.zeros(2) if ferme or 0 < i < len(P) - 1 else (-D[0] if i == 0 else D[-1]) * e * (0.42 if genre == 'baton' else 0.1); g = (gras(t0) + gras(t1)) / 2; G.append((p + bout + m / c * g, p + bout - m / c * g))
                O = lambda v, dd: (x + v[0] * h, dd, z + v[1] * h)
                if ombre: [self.face([O(a[0], d + 0.004), O(b[0], d + 0.004), O(b[1], d + 0.004), O(a[1], d + 0.004)], ombre, (0, 1, 0)) for a, b in zip([(g0 + (0.05, -0.07), g1 + (0.05, -0.07)) for g0, g1 in G], [(g0 + (0.05, -0.07), g1 + (0.05, -0.07)) for g0, g1 in G][1:])]
                for a, b in zip(G, G[1:]):
                    self.face([O(a[0], d + ep), O(b[0], d + ep), O(b[1], d + ep), O(a[1], d + ep)], mat, (0, 1, 0), k=k)
                    for i in (0, 1): v = (a[i] + b[i]) / 2 - (a[1 - i] + b[1 - i]) / 2; self.face([O(a[i], d), O(b[i], d), O(b[i], d + ep), O(a[i], d + ep)], tranche, (v[0], 0, v[1]))
                if not ferme: [self.face([O(g[0], d), O(g[1], d), O(g[1], d + ep), O(g[0], d + ep)], tranche, (v[0], 0, v[1])) for g, v in ((G[0], -D[0]), (G[-1], D[-1]))]
                if genre == 'plume':
                    for p, t in ((P[0], D[0]), (P[-1], D[-1])):
                        if abs(t[1]) > 0.6 and min(abs(p[1]), abs(p[1] - 1), abs(p[1] - 0.62)) < 0.02: self.face([O(p + v, d + ep) for v in ((-e, -0.025), (e, -0.025), (e, 0.03), (-e, 0.03))], mat, (0, 1, 0)); self.face([O(p + v, dd) for v, dd in (((-e, -0.025), d), ((e, -0.025), d), ((e, -0.025), d + ep), ((-e, -0.025), d + ep))], tranche, (0, 0, -1))
            x += (w + esp + e * 0.8) * h
        return s0, x
    def n_franc(self, x, d, z, h, w, e, mat, tranche, ep, k):
        """Le N en trois pièces jointives : jambages de la largeur du trait, diagonale de la même épaisseur entre eux."""
        b, t = -0.42 * e, 1 + 0.42 * e; O = lambda v, dd: (x + v[0] * h, dd, z + v[1] * h); l, H = w + e, e
        for _ in range(30): H = e * math.hypot(l - H, t - b) / (t - b)              # la coupe à plat de la diagonale, pour qu'elle ait `e` en travers
        p = (t - b) / (l - H); g0, g1, d0, d1 = -e / 2, e / 2, w - e / 2, w + e / 2; haut = lambda u: t - p * (u - (g0 + H)); bas = lambda u: t - p * (u - g0)
        A, B, C, D, E_, F = (g1, t), (g0 + H, t), (d0, haut(d0)), (d0, b), (d1 - H, b), (g1, bas(g1))
        for q in ([(g0, b), (g1, b), (g1, t), (g0, t)], [(d0, b), (d1, b), (d1, t), (d0, t)], [F, A, B, C], [C, D, E_, F]): self.face([O(v, d + ep) for v in q], mat, (0, 1, 0), k=k)
        for u, v, n in (((g0, b), (g0, t), (-1, 0)), ((g0, b), (g1, b), (0, -1)), ((g0, t), B, (0, 1)), ((g1, b), F, (1, 0)), (B, C, (p, 1)), (F, E_, (-p, -1)), (C, (d0, t), (-1, 0)), (E_, (d1, b), (0, -1)), ((d0, t), (d1, t), (0, 1)), ((d1, b), (d1, t), (1, 0))):
            self.face([O(u, d), O(v, d), O(v, d + ep), O(u, d + ep)], tranche, (n[0], 0, n[1]))
    def voile(self, P, nom, part=(0, 0, 1, 1)):
        """Une face transparente (reflet, ombre posée) : `nom`, une image des voiles ; `part` (x0, y0, x1, y1), y vers le haut."""
        self.V.append((np.array(P, float), nom, part)); self.compte['voiles'] = self.compte.get('voiles', 0) + 2

    # ------------------------------------------------------------ lumière
    def cuire(self, profondeur, haut, devant=1.7, rayons=56):
        """La lumière de chaque sommet : `rayons` au-dessus de sa face, arrêtés par la grille des objets, puis chaque lampe qu'il voit."""
        o = np.array([-0.2, -profondeur - 0.15, -0.1]); dim = np.ceil((np.array([self.L + 0.2, devant, haut + 1.0]) - o) / PAS).astype(int); G = np.zeros(dim, np.uint8)
        for P, N, mat, k, part, u in self.F:
            for T in ([P] if len(P) == 3 else [P[[0, 1, 2]], P[[0, 2, 3]]]):
                m = max(1, int(math.ceil(max(np.linalg.norm(T[1] - T[0]), np.linalg.norm(T[2] - T[0]), np.linalg.norm(T[2] - T[1])) / (PAS * 0.7)))); a, b = np.meshgrid(np.arange(m + 1), np.arange(m + 1)); g = a + b <= m; a, b = a[g, None] / m, b[g, None] / m
                i = ((T[0] * (1 - a - b) + T[1] * a + T[2] * b - o) / PAS).astype(int); i = i[((i >= 0) & (i < dim)).all(1)]; G[i[:, 0], i[:, 1], i[:, 2]] = 1
        libre = [i for i, f in enumerate(self.F) if f[3] is None and (isinstance(f[2], str))]; P = np.concatenate([self.F[i][0] for i in libre]); N = np.concatenate([self.F[i][1] for i in libre]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-9
        C = np.concatenate([np.repeat(self.F[i][0].mean(0)[None], len(self.F[i][0]), 0) for i in libre]); rond = np.concatenate([np.full(len(self.F[i][0]), float(np.ptp(self.F[i][1], 0).max() > 0.01)) for i in libre])[:, None]; P0 = P + (C - P) * 0.06 * (1 - rond) + N * PAS * 1.25                         # un peu vers le milieu de la face : un sommet dans un coin ne voit rien
        cle, inv = np.unique(np.round(np.concatenate([P0, N], 1), 3), axis=0, return_inverse=True); inv = inv.reshape(-1); P0, N = cle[:, :3], cle[:, 3:]; res = np.zeros(len(P0)); rng = np.random.default_rng(7)
        def marche(Q, D, tmax):
            """Vrai où le rayon rencontre un objet avant `tmax` ; rend aussi le point de sortie."""
            t = np.zeros(len(Q)); touche = np.zeros(len(Q), bool); vif = np.arange(len(Q)); pas = PAS * 0.9
            while len(vif):
                t[vif] += pas; pas = min(pas * 1.05, 0.16); q = ((Q[vif] + D[vif] * t[vif, None] - o) / PAS).astype(int); dans = ((q >= 0) & (q < dim)).all(1) & (t[vif] < (tmax if np.isscalar(tmax) else tmax[vif])); vif, q = vif[dans], q[dans]; h = G[q[:, 0], q[:, 1], q[:, 2]] > 0; touche[vif[h]] = True; vif = vif[~h]
            return touche, Q + D * t[:, None]
        a = np.arange(rayons); r, ph = np.sqrt((a + 0.5) / rayons), a * 2.399963; X = np.stack([r * np.cos(ph), r * np.sin(ph), np.sqrt(1 - r * r)], 1)
        t1 = np.cross(N, np.where(np.abs(N[:, 2:]) < 0.9, [[0, 0, 1.0]], [[1.0, 0, 0]])); t1 /= np.linalg.norm(t1, axis=1)[:, None]; t2 = np.cross(N, t1)
        for x in X:
            D = t1 * x[0] + t2 * x[1] + N * x[2]; h, S = marche(P0, D, 1e9); ciel = np.where(D[:, 2] > 0, 0.82 + 1.5 * np.clip(D[:, 2] - 0.35, 0, 1), 0.62 - 0.12 * D[:, 2]) * (1 - 0.38 * D[:, 0]); dehors = (S[:, 1] > 0) | (P0[:, 1] > 0.02)
            res += np.where(h, np.where(S[:, 1] < -0.05, self.ambiance, 0.42), np.where(dehors, ciel, self.ambiance)) / rayons
        for s, d, z, f in self.lampes:
            v = np.array([s, d, z]) - P0; l = np.linalg.norm(v, axis=1); D = v / l[:, None]; c = np.maximum((D * N).sum(1), 0); i = np.nonzero(c > 0)[0]; h, _ = marche(P0[i], D[i], l[i] - 0.12); res[i] += np.where(h, 0, f * c[i] * np.clip(D[i, 2] * 1.5, 0.15, 1) / (l[i] ** 2 + 0.25))
        self.k = {}; v = res[inv]; n = 0
        for i in libre: m = len(self.F[i][0]); self.k[i] = v[n:n + m]; n += m

    # ------------------------------------------------------------ le paquet
    def place(self, P): P = np.asarray(P); q = self.a + P[:, :1] * self.t + P[:, 1:2] * self.n; return np.stack([q[:, 0], P[:, 2], -q[:, 1]], 1)
    def _uv(self, r, x, y, taille): return (r[0] + 0.6 + x * (r[2] - r[0] - 1.2)) / taille[0], (r[3] - 0.6 - y * (r[3] - r[1] - 1.2)) / taille[1]
    def solide(self, faces, pal, lumiere, repere, face):
        """Un maillage des faces de rangs `faces`, peintes par la palette `pal` : `lumiere(i)` donne la lumière de leurs sommets, `repere` les met en place, `face` = (t, n) est le repère de la façade.
        Une seule normale pour tout (la façade, à l'ombre) sauf le métal et la laque, qui renvoient la rue : la lumière est déjà dans l'atlas."""
        W, H = pal.taille; t_, n_ = face; S, idx = {}, []; nf = (n_[0], 0.0, -n_[1]); rnd = random.Random(5); dec = {}
        for i in faces:
            P, N, mat, k, part, u = self.F[i]; R, N = repere(P, N); ids = []
            if isinstance(mat, str):
                x0, l, y, long, metal = pal.mat[mat]; kk = lumiere(i) if k is None else [k] * len(P)
                if long:
                    X = [(v + dec.setdefault((mat, part), rnd.uniform(0, 3))) * TEXEL for v in u]; b = math.floor(min(X) / l)      # la bande se lit en aller et retour : aucun raccord
                    g = max(0, max(X) - (b + 1) * l); X = [max(0, v - g - b * l) for v in X]; X = [x0 + (l - v if b % 2 else v) for v in X]
                else: c = P.mean(0) * 37.7; X = [x0 + l / 2 + (l / 2 - 2) * math.sin(float(c.sum()) + 1.3 * j) for j in range(len(P))]
                UV = [(x / W, (y + 2.5 + 27 * math.sqrt(min(1, max(0, float(v)) / KM))) / H) for x, v in zip(X, kk)]
            else:
                nom, r, inv = mat[0], mat[1], mat[2]; metal = False; c = mat[3]; c = [(a, 1 - b) if inv else (a, b) for a, b in c]
                UV = [self._uv(pal.tuiles[nom], r[0] + (r[2] - r[0]) * a, r[1] + (r[3] - r[1]) * b, pal.taille) for a, b in c]
            for p, q, n in zip(R, UV, N):
                if metal: m = t_ * n[0] + n_ * n[1]; v = (m[0], n[2], -m[1]); g = math.sqrt(sum(x * x for x in v)) or 1; v = tuple(round(x / g, 3) for x in v)
                else: v = nf
                ids.append(S.setdefault((*[round(float(x), 4) for x in p], *v, round(q[0], 5), round(q[1], 5)), len(S)))
            idx += [ids[0], ids[2], ids[1]] + ([ids[0], ids[3], ids[2]] if len(ids) == 4 else [])      # (s, d, z) est un repère indirect
        V = np.array(list(S)); nv = len(V); idx = np.array(idx).reshape(-1, 3); vers = (V[:, [0, 2]] * (nf[0], nf[2])).sum(1)[idx].mean(1)
        idx = idx[np.argsort(-np.round(vers, 2), kind='stable')].reshape(-1).tolist()      # de la rue vers le fond : ce qu'un objet cache n'est pas peint pour rien
        return {'position': V[:, :3], 'normal': V[:, 3:6], 'uv': V[:, 6:8], 'aFen': np.zeros((nv, 4)), 'idx': idx}
    def mailles(self):
        """Les maillages de l'adresse : le solide de chaque palette (dehors, puis la pièce peinte avec celle du métier), les voiles. Les pièces posées n'y sont pas, sauf sans métier (T749, intérieur à part) : elles sont alors à l'adresse."""
        sortie = [self.solide([i for i, d in enumerate(self.de) if d[0] == p and (d[1] is None or len(self.palettes) == 1)], pal, self.k.get, lambda P, N: (self.place(P), N), (self.t, self.n)) for p, pal in enumerate(self.palettes)]; p, w, idx = [], [], []
        for P, nom, r in self.V: idx += [len(p) + j for j in (0, 1, 2, 0, 2, 3)]; p += list(self.place(P)); w += [self._uv(self.cadres[nom], *q, VOILE) for q in ((r[0], r[1]), (r[2], r[1]), (r[2], r[3]), (r[0], r[3]))]
        return [*sortie, {'position': np.array(p), 'uv': np.array(w), 'idx': idx}]
    def pieces(self):
        """{nom : maillage}, chaque pièce dans son repère (x : vers la droite, y : vers le haut, z : vers la rue) ; posée plusieurs fois, sa lumière est la moyenne de ses poses."""
        poses = {}; [poses.setdefault(p, []).append(i) for i, (_, p) in enumerate(self.de) if p is not None]; noms = {}; [noms.setdefault(self.poses[p][0], []).append(p) for p in poses]; sortie = {}
        for nom, l in noms.items():
            if len({len(poses[p]) for p in l}) > 1: raise SystemExit('%s : ses poses n\'ont pas les mêmes faces' % nom)
            pareilles = dict(zip(poses[l[0]], zip(*(poses[p] for p in l))))
            def repere(P, N): self.pose = l[0]; P, N = self.tourner(P - self.poses[l[0]][1:4], True), self.tourner(N, True); self.pose = None; return P[:, [0, 2, 1]], N
            sortie[nom] = self.solide(poses[l[0]], self.palettes[-1], lambda i: np.mean([self.k[j] for j in pareilles[i]], 0), repere, (np.array((1.0, 0.0)), np.array((0.0, -1.0))))
        return sortie
    def textures(self):
        """Les images et les matériaux de l'adresse ; ceux du métier sont dans son paquet."""
        T, M = self.palettes[0].textures(); n = self.palettes[0].cle; vo = np.round(np.concatenate([srgb(self.voiles[..., :3]), self.voiles[..., 3:]], -1) * 255).astype(np.uint8)
        return [*T, dict(nom=n + '-v', l=VOILE[0], h=VOILE[1], data=webp(vo, 88, alpha_quality=90, exact=True), c=0, srgb=1, aniso=4, type='image/webp')], [M, dict(nom=M['nom'] + '-v', base='nappe-eau', tex={'map': n + '-v'}, coul=[1, 1, 1], recto=1)]
    def octets_textures(self): return self.palettes[0].octets() + round(VOILE[0] * VOILE[1] * 16 / 3)
