"""Sol d'un lieu neuf (T363) : la feuille de sol d'un cadre jusqu'à 330 × 533 m, ce qu'on y peint d'après le plan, et son rendu (sol,
dalles surélevées, bordures, peinture). Bordures et peinture lisent la feuille par la position dans le monde, repliée tous les 213 × 344 m
(decor/marks.ts, decor/peinture.ts) : un cadre plus petit y range sa feuille ; un plus grand leur en donne une par page."""
import math

import numpy as np

from sol_jardin import FeuilleJardin
from zones_outils import SH, SLAB_H, Bordures, Feuille, Ombres, Peinture

LX, LY = Feuille.LX, Feuille.LY


class Occulteurs(Ombres):
    """Des centaines de boîtes : celles qui sont hors de portée des points sont écartées du tableau avant le calcul."""
    def a_l_ombre(self, x, y, z):
        x, y, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float), np.asarray(z, float)); B = self.table()
        if not len(B) or not x.size: return np.zeros(x.shape, bool)
        # le soleil est au sud-ouest (SH) : une boîte plus au nord ou à l'est que tous les points ne les ombre pas
        if SH[0] > 0 and SH[1] > 0: B = B[(B[:, 0] < x.max()) & (B[:, 1] < y.max()) & (B[:, 5] > z.min()) & (B[:, 2] > x.min() - 1.7 * B[:, 5]) & (B[:, 3] > y.min() - 1.7 * B[:, 5])]
        else: L = 1.7 * B[:, 5]; B = B[(B[:, 0] < x.max() + L) & (B[:, 1] < y.max() + L) & (B[:, 5] > z.min()) & (B[:, 2] > x.min() - L) & (B[:, 3] > y.min() - L)]   # repère tourné (T385)
        if x.size <= self.PEU: return self.peu(B, x, y, z)
        o = Ombres(); o.b = B.tolist(); return o.a_l_ombre(x, y, z)


class FeuilleLieu(FeuilleJardin):
    """Feuille de sol d'un cadre [x0, x1, y0, y1]. `ech` : 1 au format de la place, plus pour un grand cadre (le grain du shader grossit
    d'autant) ; `tourne` : long côté en x ; `pliee` : à sa place dans le repli que lisent bordures et peinture."""
    def __init__(self, cadre, fond, taille=None, repere=None):
        self.repere, self.cote = repere, None
        if repere: self._droite(cadre, fond, taille or (self.W, self.H)); return
        # taille [W, H] (T382) : moins de texels que la place, mêmes mètres, pour tenir le budget des textures
        if taille: self.W, self.H = taille
        x0, x1, y0, y1 = cadre; dx, dy = x1 - x0, y1 - y0
        self.pliee = dx <= LX - 0.5 and dy <= LY - 0.5; self.tourne = False; self.ech = 1.0
        if not self.pliee:
            # T383 : 3 m de plus autour : au bord même, la feuille se répète et mêlait l'autre bout de la rue au raccord
            x0, y0, dx, dy = x0 - 3.0, y0 - 3.0, dx + 6.0, dy + 6.0
            droit, couche = max(dx / LX, dy / LY), max(dx / LY, dy / LX); self.tourne = couche < droit; self.ech = max(0.6, min(droit, couche) * 1.004)
        self.LX, self.LY = LX * self.ech, LY * self.ech                          # étendues le long de W et de H
        self.X0, self.Y0 = x0, y0; self.dec = (0, 0)
        if self.pliee:                                                            # calée au texel sur le repli de la place, puis roulée à l'écriture
            a, b = math.floor((x0 - Feuille.X0) / LX * self.W), math.floor((y0 - Feuille.Y0) / LY * self.H); self.dec = (a, b)
            self.X0, self.Y0 = Feuille.X0 + a * LX / self.W, Feuille.Y0 + b * LY / self.H
        u, v = (np.arange(self.W) + 0.5) / self.W * self.LX, (np.arange(self.H) + 0.5) / self.H * self.LY
        if self.tourne: self.x = np.broadcast_to((self.X0 + v)[:, None], (self.H, self.W)).copy(); self.y = np.broadcast_to(self.Y0 + u, (self.H, self.W)).copy()
        else: self.x = np.broadcast_to(self.X0 + u, (self.H, self.W)).copy(); self.y = np.broadcast_to((self.Y0 + v)[:, None], (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond
        self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 1] = 255; self.ombre = np.zeros((self.H, self.W))

    def _droite(self, cadre, fond, taille):
        """T385 : cadre très long dans son repère tourné. On peint une feuille droite, étroite, de deux fois la hauteur ; `rendre` la replie en
        deux colonnes (`BORD` rangs en commun). Bordures et peinture, lues par la position dans le monde, ont leurs pages dans le repère du jeu."""
        x0, x1, y0, y1 = cadre; self.pliee = self.tourne = False; W, H = taille; self.plie = taille; k = (2 * H - self.BORD) / H
        self.ech = max(2 * (x1 - x0 + 6) / LX, (y1 - y0 + 6) / (LY * k)); self.W, self.H = W // 2, 2 * H - self.BORD
        self.LX, self.LY, self.X0, self.Y0 = LX * self.ech / 2, LY * self.ech * k, x0 - 3.0, y0 - 3.0; self.pli = self.Y0 + self.LY / 2
        self.x = np.broadcast_to(self.X0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.y = np.broadcast_to((self.Y0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond; self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 1] = 255; self.ombre = np.zeros((self.H, self.W))
        c = [self.monde(x, y) for x in (x0, x1) for y in (y0, y1)]; self.origine = (min(q[0] for q in c), min(q[1] for q in c))

    BORD = 16

    def monde(self, x, y): return self.repere.jeu(x, y) if self.repere else (x, y)

    def uv(self, x, y):
        if self.repere:                                                           # `cote` force la colonne d'un sommet posé sur le pli
            u, v = self.local(x, y); k = (y >= self.pli) if self.cote is None else self.cote; return (u + k) / 2, (v * self.H - k * (self.plie[1] - self.BORD)) / self.plie[1]
        if self.pliee: return Feuille.uv(PLACE, x, y)
        return self.local(x, y)

    def local(self, x, y): u, v = (y - self.Y0, x - self.X0) if self.tourne else (x - self.X0, y - self.Y0); return u / self.LX, v / self.LY

    def px(self, x, y, k=1): u, v = self.local(x, y); return u * self.W * k, v * self.H * k

    def lire(self, plan, m):
        """Un masque du plan (plan_lieu.py) au pas de la feuille."""
        i, j = ((self.x - plan.x0) / plan_pas(plan)).astype(int), ((self.y - plan.y0) / plan_pas(plan)).astype(int)
        return m[np.clip(j, 0, plan.h - 1), np.clip(i, 0, plan.l - 1)]

    def rouler(self, a): return np.roll(a, (self.dec[1], self.dec[0]), (0, 1)) if self.pliee else a

    def rendre(self):
        """Textures `sol`, `sol-c`, `sol-m`."""
        if self.repere:
            plein, _, masq = self.plans(); garde = self.rgb, self.masque, self.ombre, self.W, self.H; W, H = self.plie; f = lambda a: np.concatenate([a[:H], a[H - self.BORD:]], 1)
            self.rgb, self.masque, self.ombre, self.W, self.H = f(self.rgb), f(self.masque), f(self.ombre), W, H; plein2, demi, masque = self.plans()
            self.rgb, self.masque, self.ombre, self.W, self.H = garde; self.plein, self.masq = plein, masq; return self._cartes(plein2, demi, masque, W, H)
        if self.pliee: self.rgb, self.masque, self.ombre = self.rouler(self.rgb), self.rouler(self.masque), self.rouler(self.ombre)
        plein, demi, masque = self.plans(); self.plein, self.masq = plein, masque; return self._cartes(plein, demi, masque, self.W, self.H)

    def _cartes(self, plein, demi, masque, W, H):
        return [dict(nom='sol', l=W, h=H, c=2, data=plein.tobytes(), plans=1, rep=1, aniso=8), dict(nom='sol-c', l=W // 2, h=H // 2, c=2, data=demi.tobytes(), plans=1, rep=1, aniso=4),
                dict(nom='sol-m', l=W // 2, h=H // 2, c=4, data=masque.tobytes(), plans=1, rep=1, aniso=1)]

    def page(self, i, j, w=256, h=384):
        """Feuille d'une page (213 × 344 m) du repli, pour les bordures et la peinture d'un grand cadre : luminance et ombre, masque."""
        X = Feuille.X0 + (np.arange(w) + 0.5) / w * LX; Y = Feuille.Y0 + (np.arange(h) + 0.5) / h * LY
        ox, oy = self.origine if self.repere else (self.X0, self.Y0)
        x, y = np.meshgrid(ox + i * LX + (X - ox) % LX, oy + j * LY + (Y - oy) % LY); u, v = self.local(*(self.repere.lieu(x, y) if self.repere else (x, y)))
        a, b = np.clip((u * self.W).astype(int), 0, self.W - 1), np.clip((v * self.H).astype(int), 0, self.H - 1); hors = (u >= 1) | (v >= 1) | (u < 0) | (v < 0)
        s, m = self.plein[b, a].copy(), self.masq[b // 2, a // 2][::2, ::2].copy(); s[hors] = 0; return s, m

    def une_page(self, pages, rayon=10):
        """T827 : les pages d'un cadre long fondues en une seule feuille, d'où un maillage de bordures et un de peinture au lieu d'un par page
        (quatre appels de moins pour trois pages). Le repli superpose les pages, mais une rue étroite n'y pose que des lignes : chaque texel
        prend la page du trait le plus proche. Là où deux traits se croisent dans le repli, l'un des deux lit l'ombre de l'autre sur un mètre
        ou deux. `pages` : {page: [mailles]}."""
        W, H = 256, 384; d2 = np.full((H, W), 1e9); s = m = None; Y, X = np.mgrid[-rayon:rayon + 1, -rayon:rayon + 1]; D = X * X + Y * Y
        poids = np.random.default_rng(1).dirichlet((0.5, 0.5, 0.5), 400)
        for q, ms in sorted(pages.items()):
            a, b = self.page(*q, W, H); s, m = (a.copy(), b.copy()) if s is None else (s, m)
            for e in ms:
                if not e.tri(): continue
                P = np.einsum('sk,tkc->tsc', poids, np.asarray(e.a['position'], float).reshape(-1, 3)[np.asarray(e.idx, int)].reshape(-1, 3, 3)).reshape(-1, 3); x, y = self.monde(P[:, 0], -P[:, 2])
                for j, i in np.unique(np.stack([np.floor((y - Feuille.Y0) / LY % 1 * H), np.floor((x - Feuille.X0) / LX % 1 * W)], 1).astype(int), axis=0):
                    jj, ii = (j + Y) % H, (i + X) % W; pres = D < d2[jj, ii]; jj, ii = jj[pres], ii[pres]; d2[jj, ii] = D[pres]; s[jj, ii] = a[jj, ii]; m[jj // 2, ii // 2] = b[jj // 2, ii // 2]
        return s, m


PLACE = type('Place', (), dict(X0=Feuille.X0, Y0=Feuille.Y0, LX=LX, LY=LY))()


def plan_pas(plan): return (plan.x1 - plan.x0) / plan.l


def dalles(sol, Fe, polys, trianguler, z=SLAB_H):
    for p in polys:
        for t in trianguler(p): sol.face([(*p[i], z) for i in t], (0, 0, 1), uv=[Fe.uv(*p[i]) for i in t])


def rendre_sol(nom, Fe, sol, aretes, traits, plaques=(), bordurettes=(), une_page=False):
    """(mailles, textures, matériaux) du sol. `aretes` : bordures [x0, y0, x1, y1, nx, ny] ; `traits` : rubans peints (a, b, demi, rayé[, jaune]) ;
    `bordurettes` (T651) : bordures basses [x0, y0, x1, y1, nx, ny, hauteur, dessus] ; `une_page` (T827) : tout sur une seule
    page, `FeuilleLieu.une_page`."""
    textures = Fe.rendre(); mailles = [dict(nom=nom + '-sol', mat='z-sol', m=sol, ombre=1)]
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=1)]
    ox, oy = Fe.origine if Fe.repere else (Fe.X0, Fe.Y0)
    def page(x, y): x, y = Fe.monde(x, y); return (0, 0) if Fe.pliee else (int((x - ox) // LX), int((y - oy) // LY))
    pages = {}
    def couper(a, b):
        """Le segment coupé aux bords de page : [(page, a, b)]."""
        ts = {0.0, 1.0}; A, B = Fe.monde(*a), Fe.monde(*b)
        for k, o, l in ((0, ox, LX), (1, oy, LY)):
            for c in range(1, 4):
                if not Fe.pliee and abs(B[k] - A[k]) > 1e-6 and 0 < (o + c * l - A[k]) / (B[k] - A[k]) < 1: ts.add((o + c * l - A[k]) / (B[k] - A[k]))
        ts = sorted(ts); P = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        return [(page(*P((s + t) / 2)), P(s), P(t)) for s, t in zip(ts, ts[1:])]
    de = lambda q: pages.setdefault(q, (Bordures(), Peinture()))
    for x0, y0, x1, y1, nx, ny in aretes:
        for q, a, b in couper((x0, y0), (x1, y1)): de(q)[0].bord(*a, *b, nx, ny)
    for x0, y0, x1, y1, nx, ny, h, top in bordurettes:
        for q, a, b in couper((x0, y0), (x1, y1)): de(q)[0].bord(*a, *b, nx, ny, h, top)
    for x, y in plaques: de(page(x, y))[0].plaque(x, y, 0.4)
    for a, b, demi, raye, *jaune in traits:
        # un ruban rayé reste d'un seul tenant : ses bandes repartiraient de zéro
        for q, c, e in ([(page((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), a, b)] if raye else couper(a, b)): de(q)[1].ruban(c, e, demi, raye, bool(jaune and jaune[0]))
    if une_page and len(pages) > 1:
        feuille = Fe.une_page(pages); tout = Bordures(), Peinture()
        for t, e in ((t, e) for _, p in sorted(pages.items()) for t, e in zip(tout, p)):
            n = t.n(); t.idx += [n + i for i in e.idx]
            for k in t.a: t.a[k] += e.a[k]
        pages = {(0, 0): tout}
    else: feuille = None
    for q, (bord, peint) in sorted(pages.items()):
        c = '' if Fe.pliee else '-%d%d' % q; carte, masque = ('sol', 'sol-m') if Fe.pliee else ('route' + c, 'route-m' + c)
        if not (bord.tri() or peint.tri()): continue
        if not Fe.pliee:
            s, m = feuille or Fe.page(*q); textures += [dict(nom=carte, l=s.shape[1], h=s.shape[0], c=2, data=s.tobytes(), plans=1, rep=1, aniso=4), dict(nom=masque, l=m.shape[1], h=m.shape[0], c=4, data=m.tobytes(), plans=1, rep=1, aniso=1)]
        if bord.tri(): mailles.append(dict(nom=nom + '-bordures' + c, mat='z-bordure' + c, m=bord, ombre=1)); mats.append(dict(nom='z-bordure' + c, base='bordure', tex={'solCarte': carte}))
        if peint.tri(): mailles.append(dict(nom=nom + '-peinture' + c, mat='z-peinture' + c, m=peint, ombre=1, ordre=-5)); mats.append(dict(nom='z-peinture' + c, base='peinture', tex={'solCarte': carte, 'matMask': masque}))
    return mailles, textures, mats
