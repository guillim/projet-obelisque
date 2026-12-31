"""Volumes de la rue de Rivoli (T502) : l'immeuble à arcades de Percier et Fontaine, l'hôtel d'angle, l'aile du Louvre et ses guichets. Un front est un `Pan` de
la chaîne qui fait le tour d'un îlot, bâti à gauche de la marche ; à chaque angle, toute pièce en saillie ou en retrait se coupe sur la bissectrice (`Pan.s`).
Images dans `atlas_rivoli.py`, faces rangées par lumière comme au Louvre (`palais_louvre.Palais`)."""
import math

import atlas_rivoli as AR
import palais_louvre as PA
from zones_outils import PIERRE_SOLEIL, ombre_mur

PA._uv = AR.uv                                                               # les pièces du palais (pan, flanc, bloc) lisent ici l'atlas de la rue
W, R, ZI, ZC, ZE, ZH = AR.W, AR.R_ARC, AR.Z_ARC, AR.Z_CONSOLE, AR.Z_ETAGE, AR.Z_CORNICHE
PILE, FOND, BOUT, TABLEAU, PROF = 0.9, 4.6, 0.55, 0.24, 13.0                 # épaisseur des piliers, fond de la galerie, renfort d'angle, creux des croisées, îlot
COMBLE = [(17.6, -0.35), (19.1, -0.5), (20.6, -1.05), (21.9, -2.1), (22.7, -3.7), (23.0, -6.0)]
VITRINES = ('vitrine', 'vitrine2', 'vitrine3')


class Pan(PA.Front):
    """Front de a à b, le dehors à droite de la marche ; `avant`, `apres` : les fronts voisins de la chaîne."""
    def __init__(self, a, b): self.a, self.L = a, math.dist(a, b); self.b = b; self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); self.n = (self.t[1], -self.t[0]); self.avant = self.apres = None; self.arc = False; self.rangs = None

    def bout(self, d, fin):
        """Abscisse où la ligne menée à `d` devant ce front rencontre celle de son voisin."""
        o = self.apres if fin else self.avant; k = self.L if fin else 0.0
        if o is None: return k
        c = lambda u, v: u[0] * v[1] - u[1] * v[0]; q = c(o.t, self.t)
        return k + c(o.t, ((o.n[0] - self.n[0]) * d, (o.n[1] - self.n[1]) * d)) / q if abs(q) > 0.05 else k

    def g(self, s, d):
        """Comme `s`, pour ce qui est sous la galerie : elle va droit jusqu'au bout si le front voisin n'a pas d'arcades."""
        o = self.avant if s < 1e-3 else self.apres if s > self.L - 1e-3 else None; return self.s(s, d) if o and o.arc else s

    def s(self, s, d): return self.bout(d, False) if s < 1e-3 else self.bout(d, True) if s > self.L - 1e-3 else s


def chaine(points, arcades=()):
    """Fronts de point en point ; `arcades` : rangs de ceux qui en portent."""
    P = [Pan(a, b) for a, b in zip(points, points[1:])]
    for i in arcades: P[i].arc = True
    for p, q in zip(P, P[1:]): p.apres, q.avant = q, p
    return P


def mats():
    """Trois lumières du mur vitré de la place (aucun programme), comme `palais_louvre.mats`."""
    o = [round(v * r, 4) for v, r in zip(ombre_mur(0.75, PIERRE_SOLEIL), PA.RENVOI)]; t = {'map': 'rue', 'roughnessMap': 'rue-m', 'metalnessMap': 'rue-m'}
    return [dict(nom='z-rue', base='t38-vitres', tex=t, coul=[1, 1, 1]), dict(nom='z-rue-dos', base='t38-vitres', tex=t, coul=list(PA.RENVOI)), dict(nom='z-rue-ombre', base='t38-vitres', tex=t, coul=o)]


class Rue(PA.Palais):
    def __init__(self, ombres): super().__init__(ombres); self.lanternes, self.piles, self.balcons, self.fronts = [], [], [], []; self.commerces = None

    def lame(self, F, s0, s1, za, da, zb, db, case, q=(0, 0, 1, 1), lum=None, vers=None, S=None):
        """Quadrilatère entre deux lignes du front, (za, da) et (zb, db), coupé en onglet aux angles."""
        S = S or F.s; P = [F.P(S(s0, da), za, da), F.P(S(s1, da), za, da), F.P(S(s1, db), zb, db), F.P(S(s0, db), zb, db)]
        self.face(P, vers or F.v(0, zb - za, da - db + 1e-9), [AR.uv(case, q[0], q[1]), AR.uv(case, q[2], q[1]), AR.uv(case, q[2], q[3]), AR.uv(case, q[0], q[3])], lum)

    # --------------------------------------------------------------- rez-de-chaussée
    def percer(self, F, s0, s1, c, d=0.0, dos=False, lum=None, n=6):
        """Mur de s0 à s1 percé d'une arcade au milieu `c` ; `dos` : la face que voit le promeneur de la galerie."""
        U, k, z = lambda s: min(1.0, max(0.0, 0.5 + (s - c) / W)), F.v(0, -1 if dos else 1), ZC
        def quad(a, za, b, zb, zt=z): self.face([F.P(a, za, d), F.P(b, zb, d), F.P(b, zt, d), F.P(a, zt, d)], k, [AR.uv('arc', U(a), za / z), AR.uv('arc', U(b), zb / z), AR.uv('arc', U(b), zt / z), AR.uv('arc', U(a), zt / z)], lum)
        quad(s0, 0, c - R, 0); quad(c + R, 0, s1, 0); A = [(c - R * math.cos(math.pi * i / n), ZI + R * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (a, za), (b, zb) in zip(A, A[1:]): quad(a, za, b, zb)
        return A

    def arcade(self, F, s0, s1, c, dedans=True):
        """Une arcade : mur, tableau, revers, imposte en saillie."""
        A = self.percer(F, s0, s1, c)
        for (a, za), (b, zb) in zip(A, A[1:]): self.face([F.P(a, za), F.P(b, zb), F.P(b, zb, -PILE), F.P(a, za, -PILE)], F.v(c - (a + b) / 2, 0, ZI - (za + zb) / 2 - 1e-3), [AR.uv('nu', *q) for q in ((0, 0), (0.18, 0), (0.18, 0.25), (0, 0.25))])
        for s, k in ((c - R, 1), (c + R, -1)): self.flanc(F, s, 0, -PILE, 0, ZI, k, 'nu', (0, 0, 0.25, 0.97)); self.flanc(F, s + 0.05 * k, 0.05, -PILE - 0.05, 3.2, ZI, k, 'console', (0, 0.8, 0.3, 1))
        if dedans: self.percer(F, s0, s1, c, -PILE, True, 'dos', 4)

    def boutique(self, F, s0, s1, case):
        """Fond de galerie : devanture dont la vitrine est en vrai creux, sous l'entresol."""
        w, d, e = s1 - s0, -FOND, 0.32; X = lambda x: s0 + x * w / W; Q = lambda a, za, b, zb, r=0.0: self.pan(F, X(a), za, X(b), zb, d - r, case, (a / W, za / ZC, b / W, zb / ZC), 'ombre'); x0, x1, z0, z1 = 0.55, W - 0.55, 0.6, 2.55
        Q(0, 0, x0, ZC); Q(x1, 0, W, ZC); Q(x0, 0, x1, z0); Q(x0, z1, x1, ZC); Q(x0, z0, x1, z1, e)
        q = (0.13, 0.02, 0.15, 0.1); [self.flanc(F, X(x), d, d - e, z0, z1, k, case, q, 'ombre') for x, k in ((x0, 1), (x1, -1))]; self.plat(F, X(x0), X(x1), d - e, d, z0, 1, case, q, 'ombre')

    def pilastre(self, F, s): self.pan(F, s - 0.3, 0, s + 0.3, ZC, 0.14 - FOND, 'nu', (0, 0, 0.17, 1), 'ombre'); [self.flanc(F, s + 0.3 * k, 0.14 - FOND, -FOND, 0, ZC, k, 'nu', (0, 0, 0.04, 1), 'dos') for k in (-1, 1)]

    # --------------------------------------------------------------- étages et comble
    def croisees(self, F, s0, s1, case, creux):
        """Du balcon à la corniche ; `creux` : rang des étages dont la croisée est en vrai tableau."""
        w, H = s1 - s0, ZH - ZE; X = lambda x: s0 + x * w / W
        def Q(a, za, b, zb, r=0.0): self.lame(F, X(a), X(b), ZE + za, -r, ZE + zb, -r, case, (a / W, za / H, b / W, zb / H))
        if not creux: Q(0, 0, W, H); return
        x0, x1 = 1.18, W - 1.18; Q(0, 0, x0, H); Q(x1, 0, W, H); z = 0.0
        for i, (_, _, y0, y1) in enumerate(AR.FEN):
            if i not in creux: continue
            Q(x0, z, x1, y0) if y0 - z > 0.02 else None; Q(x0, y0, x1, y1, TABLEAU); z = y1
            [self.flanc(F, X(x), 0, -TABLEAU, ZE + y0, ZE + y1, k, 'nu', (0, 0, 0.07, 0.8)) for x, k in ((x0, 1), (x1, -1))]; self.plat(F, X(x0), X(x1), -TABLEAU, 0, ZE + y0, 1, 'nu', (0, 0, 0.35, 0.07))
        Q(x0, z, x1, H)

    def saillies(self, F, s0, s1, case, u0=0.0, u1=1.0):
        """Balcon sur consoles, corniche et son balcon, corniche du haut."""
        H = ZH - ZE; L = lambda za, da, zb, db, q0, q1, c=case, v=None, lum=None: self.lame(F, s0, s1, za, da, zb, db, c, (u0, q0, u1, q1), lum, v)
        L(ZC, 0.1, 5.86, 0.8, 0.05, 0.72, 'console'); L(5.86, 0.8, ZE, 0.8, 0.8, 1.0, 'console'); L(ZE, 0.8, ZE + 0.001, 0, 0.8, 0.9, 'console', (0, 0, 1))
        a, b = 7.86 / H, 8.14 / H; L(ZE + 7.6, 0.02, ZE + 7.86, 0.5, 7.6 / H, 7.86 / H); L(ZE + 7.86, 0.5, ZE + 8.14, 0.5, a, b); L(ZE + 8.14, 0.5, ZE + 8.141, 0, a, b, v=(0, 0, 1))
        L(17.3, 0.02, ZH, 0.36, 11.1 / H, 1.0)

    def comble(self, F, s0, s1, u0=0.0, u1=1.0, simple=False):
        P = [COMBLE[0], COMBLE[2], COMBLE[3], COMBLE[5]] if simple else COMBLE; z0 = P[0][0]
        for (za, da), (zb, db) in zip(P, P[1:]): self.lame(F, s0, s1, za, da, zb, db, 'zinc', (u0, (za - z0) / 6.2, u1, min(1, (zb - z0) / 6.2 + 0.05)))

    def lucarnes(self, F, c, rang2=True, joues=True):
        for case, w, z0, z1, d, e in (('lucarne', 0.78, 17.75, 20.05, -0.32, -0.95), ('lucarne2', 0.56, 20.95, 22.3, -1.2, -2.7))[:2 if rang2 else 1]:
            self.pan(F, c - w, z0, c + w, z1, d, case)
            if not joues or case == 'lucarne2': continue                       # les joues du second rang ne se voient pas de la rue
            [self.flanc(F, c + w * k, d, e, z0, z1, k, 'zinc', (0, 0, 0.2, 0.4)) for k in (-1, 1)]; self.plat(F, c - w - 0.06, c + w + 0.06, e, d + 0.08, z1, 1, 'zinc', (0, 0, 0.6, 0.2))

    def souche(self, F, s): self.bloc(F, s - 0.45, s + 0.45, -5.4, -2.5, 20.6, 24.6, 'souche', (0, 0, 0.4, 1), dos=True); self.flanc(F, s - 0.45, -2.5, -5.4, 20.6, 24.6, -1, 'souche'); self.flanc(F, s + 0.45, -2.5, -5.4, 20.6, 24.6, 1, 'souche')

    # --------------------------------------------------------------- îlot
    def front(self, F, relief=lambda p: 2, graine=0):
        """Un front : renforts d'angle, travées de 3,6 m. `relief(point du milieu)` : 2 tout en volume, 1 fond de galerie peint et croisées de l'étage noble, 0 plat."""
        self.fronts.append(F); e = BOUT if F.arc else 0.0; n = max(1, round((F.L - 2 * e) / W)); w = (F.L - 2 * e) / n; piles = [e + i * w for i in range(n + 1)]; ga, gb = F.g(0, -FOND), F.g(F.L, -FOND)
        for i in range(n):
            s, t = piles[i], piles[i + 1]; c = (s + t) / 2; r = relief(F.P(c, 0)[:2]); case = ('etage', 'etage2')[(i * 7 + graine + i // 3) % 5 % 2]; q = VITRINES[((i + graine) // 3) % 3]
            if F.arc and r: self.arcade(F, s, t, c); self.lanternes.append((*F.P(c, 0, -0.45)[:2], F))
            elif F.arc: self.lame(F, s, t, 0, 0, ZC, 0, 'arc')
            else: self.lame(F, s, t, 0, 0, ZC, 0, q)
            if F.arc and r:                                                 # la galerie : boutiques, plafond
                a, b = max(s, ga), min(t, gb)
                k = F.rangs[i] if F.rangs and self.commerces and r > 1 else None
                if k and len(k) > 1: self.commerces.bache(F, c, k[1])
                if k and b - a > w - 0.05: self.commerces.travee(F, s, t, k[0]); self.commerces.garnir(F, i, s, t, k)
                elif b - a > w - 0.05: (self.boutique(F, s, t, q) if r > 1 else self.pan(F, s, 0, t, ZC, -FOND, q, lum='ombre'))
                elif b - a > 0.05: self.pan(F, a, 0, b, ZC, -FOND, 'nu', (0, 0, (b - a) / w, 1), 'ombre')
                if r > 1 and ga + 0.3 < s < gb - 0.3: self.pilastre(F, s)
                self.lame(F, s, t, ZC, -FOND, ZC + 0.001, -PILE, 'plafond', (0, 0, 1, 1), 'dos', (0, 0, -1), F.g)
            self.croisees(F, s, t, case, () if not r else (0, 1) if r > 1 else (0,)); self.comble(F, s, t, simple=r < 1)
            if r: self.saillies(F, s, t, case)
            else: self.lame(F, s, t, ZC, 0, ZE, 0, 'console', (0, 0.05, 1, 1))           # à plat, le bandeau du balcon : sans lui on voyait le ciel (T506)
            if 0 < i < n - 1 or not (F.avant or F.apres): self.lucarnes(F, c, r > 0, r > 0)
            if (i + graine) % 5 == 2 and r: self.souche(F, s)
        if e:
            for a, b, u0, u1, g0, g1 in ((0, e, 0, e / W, ga, e), (F.L - e, F.L, 1 - e / W, 1, F.L - e, gb)):
                q = relief(F.P((a + b) / 2, 0)[:2]); self.lame(F, a, b, 0, 0, ZC, 0, 'arc', (u0, 0, u1, 1)); self.lame(F, a, b, ZE, 0, ZH, 0, 'etage', (u0, 0, u1, 1)); self.comble(F, a, b, u0, u1, q < 1); q or self.lame(F, a, b, ZC, 0, ZE, 0, 'console', (u0, 0.05, u1, 1))
                if q:
                    self.saillies(F, a, b, 'etage', u0, u1); self.lame(F, a, b, 0, -PILE, ZC, -PILE, 'nu', (0, 0, 0.2, 1), 'dos', F.v(0, -1), F.g); self.lame(F, a, b, ZC, -FOND, ZC + 0.001, -PILE, 'plafond', (0, 0, 0.2, 1), 'dos', (0, 0, -1), F.g)
                    if g1 - g0 > 0.05: self.pan(F, g0, 0, g1, ZC, -FOND, 'nu', (0, 0, min(1, (g1 - g0) / 3.6), 1), 'ombre')
            self.piles += [(*F.P(p, 0, -PILE / 2)[:2], w / 2 - R, F) for p in piles[1:-1]]; h = (e + w / 2 - R) / 2; self.piles += [(*F.P(s, 0, -PILE / 2)[:2], h, F) for s in (h, F.L - h)]
        if relief(F.P(0, 0)[:2]) or relief(F.P(F.L, 0)[:2]): self.balcons += [(F, 0.76, ZE, 1.0), (F, 0.46, ZE + 8.14, 0.85)]
        return piles

    def cote(self, F, relief=1, fin=True):
        """Côté d'un îlot sur une rue de traverse : la galerie y débouche par une arcade (au bout de `F` si `fin`), le reste est un front de rue ordinaire, en relief sur ses 13 premiers mètres."""
        g = FOND; a, b = (F.L - g, F.L) if fin else (0.0, g); c = F.L - (PILE + g) / 2 if fin else (PILE + g) / 2
        self.arcade(F, a, b, c); self.lanternes.append((*F.P(c, 0, -0.45)[:2], F)); s0, s1 = (0.0, a) if fin else (b, F.L); n = max(1, round((s1 - s0) / W)); w = (s1 - s0) / n
        for i in range(n): self.pan(F, s0 + i * w, 0, s0 + (i + 1) * w, ZC, 0, VITRINES[(i // 2) % 3])
        n = max(1, round(F.L / W)); w = F.L / n
        for i in range(n):
            s = i * w; self.croisees(F, s, s + w, ('etage', 'etage2')[i % 2], (0, 1) if relief and (F.L - s if fin else s + w) < 13 else ()); self.comble(F, s, s + w, simple=True); self.saillies(F, s, s + w, 'etage')
            if 0 < i < n - 1: self.lucarnes(F, s + w / 2, False)
        # la face sud du mur de refend ferme la galerie derrière la première boutique : rien à dessiner, le fond du front y va déjà
        h = (g - PILE) / 2 - R; self.piles += [(*F.P(s, 0, -PILE / 2)[:2], h / 2 + 0.02, F) for s in ((c - R - h / 2, c + R + h / 2))]; self.balcons += [(F, 0.76, ZE, 1.0), (F, 0.46, ZE + 8.14, 0.85)]

    def fond_de_rue(self, F):
        """Le bout d'une rue de traverse : une façade plate, vue de loin."""
        n = max(1, round(F.L / W)); w = F.L / n
        for i in range(n): s = i * w; self.pan(F, s, 0, s + w, ZC, 0, VITRINES[i % 3]); self.croisees(F, s, s + w, ('etage', 'etage2')[i % 2], ()); self.saillies(F, s, s + w, 'etage'); self.comble(F, s, s + w, simple=True)

    def rue_profonde(self, y0, y1, pente, x0, x1, x1b=None):
        """Une rue de traverse dont l'enfilade se voit (Castiglione, Saint-Roch) : ses deux rangs d'immeubles à plat, de x0 à x1, qui partent de biais (`pente`)."""
        d = lambda x: (x0 - x) * pente; x1b = x1 if x1b is None else x1b; A = Pan((x0, y0), (x1, y0 + d(x1))); B = Pan((x1b, y1 + d(x1b)), (x0, y1))
        for F in (A, B):
            n = max(1, round(F.L / (2 * W))); w = F.L / n
            for i in range(n):
                s = i * w
                for h in (s, s + w / 2): self.lame(F, h, h + w / 2, 0, 0, ZC, 0, 'arc'); self.lame(F, h, h + w / 2, ZC, 0, ZH, 0, 'etage')
                self.lame(F, s, s + w, 17.4, 0.3, 21.9, -2.1, 'zinc'); self.lame(F, s, s + w, 21.9, -2.1, 23.0, -6.0, 'zinc')
        return A, B

    # --------------------------------------------------------------- hôtel d'angle, aile du Louvre
    def hotel(self, F, relief=True):
        """Hôtel de Saint-Florentin, d'après photo (T506) : travées de 4,3 m à quatre rangs de baies en creux ; au milieu, un avant-corps de trois travées entre deux chaînes, grand
        balcon de pierre sur consoles et frontons ; corniche, balustrade, souches de brique, aucun comble visible."""
        n = round(F.L / 4.3); w = F.L / n; H = 17.6; V = lambda z: z / H; k = w / 4.3; m0 = (n - 3) // 2; B = AR.HOTEL
        for i in range(n):
            s = i * w; c = s + w / 2; milieu = relief and m0 <= i < m0 + 3; d = 0.25 if milieu else 0.0; Q = lambda a, za, b, zb, r=0.0: self.lame(F, s + a * k, s + b * k, za, d - r, zb, d - r, 'hotel', (a / 4.3, V(za), b / 4.3, V(zb)))
            if not relief: Q(0, 0, 4.3, 16.72)
            else:
                x0, x1 = 1.4, 2.9; Q(0, 0, x0, 16.72); Q(x1, 0, 4.3, 16.72); z = 0.0
                for _, _, y0, y1 in B:
                    Q(x0, z, x1, y0); Q(x0, y0, x1, y1, 0.3); [self.flanc(F, s + x * k, d, d - 0.3, y0, y1, g, 'nu', (0, 0, 0.08, 1)) for x, g in ((x0, 1), (x1, -1))]; self.plat(F, s + x0 * k, s + x1 * k, d - 0.3, d, y1, -1, 'nu', (0, 0, 0.4, 0.08), 'ombre'); self.plat(F, s + x0 * k, s + x1 * k, d - 0.3, d, y0, 1, 'nu', (0, 0, 0.4, 0.08)); z = y1
                Q(x0, z, x1, 16.72)
                # garde-corps de fer et tablettes, en vraie saillie
                self.bloc(F, c - 1.1 * k, c + 1.1 * k, d, d + 0.3, 3.85, 4.05, 'nu', (0, 0, 0.6, 0.06), dessous=True); self.bloc(F, c - 1.25 * k, c + 1.25 * k, d, d + 0.28, 12.75, 12.95, 'nu', (0, 0, 0.7, 0.06), dessous=True)
                if milieu:                                                     # fronton triangulaire
                    P = [F.P(c - 1.3 * k, 12.95, d + 0.28), F.P(c + 1.3 * k, 12.95, d + 0.28), F.P(c, 13.6, d + 0.28)]; self.face(P, F.v(0, 1), [AR.uv('nu', *q) for q in ((0, 0), (0.7, 0), (0.35, 0.18))]); [self.face([F.P(a, 12.95, d + 0.4), F.P(c, 13.72, d + 0.4), F.P(c, 13.72, d), F.P(a, 12.95, d)], F.v(q, 0, 2.0), [AR.uv('nu', *q_) for q_ in ((0, 0), (0.4, 0), (0.4, 0.1), (0, 0.1))]) for a, q in ((c - 1.42 * k, -1), (c + 1.42 * k, 1))]
                else: self.bloc(F, c - 1.25 * k, c + 1.25 * k, d, d + 0.16, 8.5, 9.42, 'hotel', (0.2, V(8.5), 0.8, V(9.42)))
            for za, zb, e in ((8.1, 8.5, 0.3), (16.25, 16.72, 0.62)): self.lame(F, s, s + w, za, d + 0.02, zb - 0.2, d + e, 'hotel', (0, V(za), 1, V(zb - 0.2))); self.lame(F, s, s + w, zb - 0.2, d + e, zb, d + e, 'hotel', (0, V(zb - 0.2), 1, V(zb))); self.lame(F, s, s + w, zb, d + e, zb + 0.001, 0, 'nu', (0, 0, 1, 0.1), vers=(0, 0, 1))
            self.lame(F, s, s + w, 16.72, d + 0.2, H, d + 0.2, 'hotel', (0, V(16.72), 1, 1)); self.lame(F, s, s + w, H, d + 0.2, H + 0.001, -0.3, 'nu', (0, 0, 1, 0.1), vers=(0, 0, 1)); self.lame(F, s, s + w, 17.3, -0.3, 18.1, -6.0, 'zinc', (0, 0, 1, 0.6))
        for s in [F.L * v for v in (0.2, 0.4, 0.62, 0.8)]: self.bloc(F, s - 0.8, s + 0.8, -4.6, -3.4, 17.4, 20.4, 'souche', dos=True)
        if not relief: return
        a, b = m0 * w, (m0 + 3) * w; d = 0.25; [self.flanc(F, s, d, 0, 0, H, g, 'nu', (0, 0, 0.1, 1)) for s, g in ((a, -1), (b, 1))]
        for s in (a, b - 0.8):                                                 # chaînes à refends du sol à la corniche
            for j in range(4): self.bloc(F, s, s + 0.8, d, d + 0.12, 4.0 * j + 0.3, 4.0 * j + 4.05, 'chaine', dessus=False)
        self.bloc(F, a + 0.1, b - 0.1, d, d + 1.0, 8.2, 8.5, 'nu', (0, 0, 1, 0.08), dessous=True)                                                  # grand balcon
        for j in range(3): self.pan(F, a + 0.1 + j * (w - 0.066), 8.5, a + 0.1 + (j + 1) * (w - 0.066), 9.42, d + 0.95, 'hotel', (0, V(16.72), 1, 1))
        self.plat(F, a + 0.1, b - 0.1, d + 0.7, d + 1.0, 9.42, 1, 'nu', (0, 0, 1, 0.08)); [self.flanc(F, s, d + 0.95, d, 8.5, 9.42, g, 'nu', (0, 0, 0.2, 0.2)) for s, g in ((a + 0.1, -1), (b - 0.1, 1))]
        for j in range(4): s = a + 0.55 + j * (b - a - 1.1) / 3; self.bloc(F, s - 0.28, s + 0.28, d, d + 0.8, 7.35, 8.2, 'nu', (0, 0, 0.2, 0.2), dessous=True); self.bloc(F, s - 0.24, s + 0.24, d, d + 0.4, 6.7, 7.35, 'nu', (0, 0, 0.2, 0.2), dessous=True, dessus=False)

    def aile_rivoli(self, F, relief=lambda p: True, case='aile', bas=0.0, garnies=lambda p: False, comble=True):
        """Aile de Rivoli, au relevé des photos : travées de 7,1 m, grande baie cintrée et niche au rez-de-chaussée, croisée et niche à l'étage, soupirail au
        pied, tous en creux ; corniche, comble d'ardoise bas à lucarnes. `garnies(point)` : les niches portent-elles leur statue ?"""
        L = 7.1; n = max(1, round(F.L / L)); w = F.L / n; k = w / L; H = 17.2; V = lambda z: z / H; Q = AR.BAIES_LOUVRE
        for i in range(n):
            s = i * w; p = F.P(s, 0)[:2]; r = relief(F.P(s + w / 2, 0)[:2]); q = lambda a, za, b, zb, d=0.0, c=case, u=None: self.lame(F, s + a * k, s + b * k, za, -d, zb, -d, c, u or (a / L, V(za), b / L, V(zb)))
            if not r: q(0, bas, L, H)
            else:
                e = 0.65; trous = [Q[c] for c in ('cave', 'rez', 'haut') if Q[c][2] >= bas]; q(e, bas, 2.3, H); q(4.8, bas, L - e, H); z = bas
                for x0, x1, y0, y1 in trous:
                    q(2.3, z, 4.8, y0); [q(a, y0, b, y1) for a, b in ((2.3, x0), (x1, 4.8)) if b - a > 0.05]; q(x0, y0, x1, y1, 0.42); z = y1; self.plat(F, s + x0 * k, s + x1 * k, -0.42, 0, y1, -1, 'nu', (0, 0, 0.6, 0.12)); [self.flanc(F, s + x * k, 0, -0.42, y0, y1, g, 'nu', (0, 0, 0.12, 0.9)) for x, g in ((x0, 1), (x1, -1))]; self.plat(F, s + x0 * k, s + x1 * k, -0.42, 0, y0, 1, 'nu', (0, 0, 0.6, 0.12))
                q(2.3, z, 4.8, H)
                # niches, à cheval sur deux travées : une moitié de chaque côté
                bons = [Q[c] for c in ('niche', 'niche2') if Q[c][2] >= bas]; plein = garnies(p)
                for a, b, seul in ((0.0, e, i == 0), (L - e, L, i == n - 1)):               # au bout de l'aile, pas de voisine : la demi-niche est murée (T506 : un trou sur le ciel)
                    z = bas
                    for _, _, y0, y1 in bons: q(a, z, b, y0); q(a, y0, b, y1) if seul else None; z = y1
                    q(a, z, b, H)
                if 0 < i < n:
                    for j, (_, _, y0, y1) in enumerate(bons): c = 'niche0' if not plein else 'niche2' if (i + j) % 2 else 'niche'; self.lame(F, s - e * k, s + e * k, y0, 0.02, y1, 0.02, c)
            for za, zb, d in ((3.12, 3.42, 0.16), (10.45, 10.8, 0.22), (16.4, 16.95, 0.62)):
                if za > bas and r: self.lame(F, s, s + w, za - 0.3, 0.02, za, d - 0.04, case, (0, V(za - 0.3), 1, V(za))); self.lame(F, s, s + w, za, d, zb, d, case, (0, V(za), 1, V(zb))); self.lame(F, s, s + w, zb, d, zb + 0.001, 0, case, (0, V(zb) - 0.004, 1, V(zb)), vers=(0, 0, 1))
            if not comble: continue
            self.lame(F, s, s + w, 17.0, -0.5, 21.0, -3.6, 'ardoise')
            c = s + w / 2; self.pan(F, c - 0.8, 17.6, c + 0.8, 19.9, -0.75, 'lucarne'); [self.flanc(F, c + 0.8 * g, -0.75, -2.7, 17.6, 19.9, g, 'zinc', (0, 0, 0.5, 0.3)) for g in (-1, 1)]; self.plat(F, c - 0.95, c + 0.95, -2.8, -0.6, 19.9, 1, 'zinc', (0, 0, 0.7, 0.3))
            if i % 4 == 2: self.bloc(F, s - 1.1, s + 1.1, -5.0, -3.6, 18.6, 23.8, 'porte', dos=True)

    def aile(self, F, relief=lambda p: True, fronton=1, bas=0.0):
        """Aile du palais : ordre colossal de pilastres jumeaux, une croisée sur deux coiffée d'un fronton, comble d'ardoise."""
        n = max(1, round(F.L / 6.0)); w = F.L / n; k = w / 6; H = 17.2; V = lambda z: z / 17.2
        for i in range(n):
            s = i * w; r = relief(F.P(s + w / 2, 0)[:2]); z = bas; Q = lambda a, za, b, zb, p=0.0: self.lame(F, s + a * k, s + b * k, za, -p, zb, -p, 'louvre', (a / 6, V(za), b / 6, V(zb)))
            if not r: Q(0, z, 6, H)
            else:
                x0, x1 = 2.15, 3.85; Q(0, z, x0, H); Q(x1, z, 6, H)
                for y0, y1 in ((1.2, 3.5), (6.4, 9.9)):
                    if y0 > z: Q(x0, z, x1, y0); Q(x0, y0, x1, y1, 0.34); [self.flanc(F, s + x * k, 0, -0.34, y0, y1, q, 'nu', (0, 0, 0.1, 0.9)) for x, q in ((x0, 1), (x1, -1))]; z = y1
                Q(x0, z, x1, H)
                for a, u0, u1 in ((0.0, 0.0, 0.1), (6 - 0.6, 0.9, 1.0)): self.pan(F, s + a * k, 5.4, s + (a + 0.6) * k, 14.0, 0.24, 'louvre', (u0, V(5.4), u1, V(14.0)))
                self.flanc(F, s + 0.6 * k, 0.24, 0, 5.4, 14.0, 1, 'nu', (0, 0, 0.07, 1)); self.flanc(F, s + 5.4 * k, 0.24, 0, 5.4, 14.0, -1, 'nu', (0, 0, 0.07, 1))
                self.lame(F, s + 1.65 * k, s + 4.35 * k, 10.3, 0.32, 10.48, 0.32, 'louvre', (0.28, V(10.3), 0.72, V(10.48))); self.lame(F, s + 1.65 * k, s + 4.35 * k, 10.3, 0, 10.301, 0.32, 'louvre', (0.28, V(10.3), 0.72, V(10.32)), vers=(0, 0, -1))
            for za, zb, d in ((5.12, 5.4, 0.26), (15.7, 16.2, 0.62)):
                if za > bas: self.lame(F, s, s + w, za - 0.3, 0.02, za, d - 0.08, 'louvre', (0, V(za - 0.3), 1, V(za))); self.lame(F, s, s + w, za, d, zb, d, 'louvre', (0, V(za), 1, V(zb)))
            self.lame(F, s, s + w, 17.0, -0.6, 21.6, -4.4, 'ardoise')
            if fronton and i % 2 == 0:
                a, b, c, z = s + 0.2 * k, s + 5.8 * k, s + 3 * k, H; self.face([F.P(a, z, 0.3), F.P(b, z, 0.3), F.P(c, z + 1.95, 0.3)], F.v(0, 1), [AR.uv('louvre2', x, y) for x, y in ((0.03, 0), (0.97, 0), (0.5, 0.97))]); self.lame(F, a, b, H - 0.01, 0, H, 0.3, 'nu', (0, 0, 1, 0.1), vers=(0, 0, -1))
                for u, q in ((a, -1), (b, 1)): self.face([F.P(u, z, 0.42), F.P(c, z + 2.05, 0.42), F.P(c, z + 2.05, -1.6), F.P(u, z, -0.6)], F.v(q * 1.95, 0, 2.8), [AR.uv('nu', *v) for v in ((0, 0), (1, 0), (1, 0.6), (0, 0.4))])
            elif fronton: self.pan(F, s + 2.1 * k, 17.6, s + 3.9 * k, 20.0, -0.85, 'lucarne'); [self.flanc(F, s + x * k, -0.85, -3.0, 17.6, 20.0, q, 'nu', (0, 0, 0.6, 0.6)) for x, q in ((2.1, -1), (3.9, 1))]; self.plat(F, s + 2.0 * k, s + 4.0 * k, -3.1, -0.75, 20.0, 1, 'nu')
            if fronton and i % 6 == 3: self.bloc(F, s - 1.2, s + 1.2, -5.4, -3.9, 19.0, 25.2, 'porte', dos=True)

    def marsan(self, F, z=17.2, case='louvre'):
        """Haut d'un pavillon : étage d'attique à grandes baies, corniche, haut comble d'ardoise à pans raides."""
        n = max(1, round(F.L / 6.0)); w = F.L / n; V = lambda v: v / 17.2; h = z + 6.6
        for i in range(n):
            s = i * w; self.lame(F, s, s + w, z, 0, h, 0, case, (0, V(8.9), 1, V(15.5))); self.lame(F, s, s + w, h - 0.5, 0.02, h, 0.6, case, (0, V(15.4), 1, V(15.86))); self.lame(F, s, s + w, h, 0.6, h + 0.4, 0.6, case, (0, V(15.86), 1, V(16.2)))
            for za, da, zb, db in ((h + 0.3, -0.5, h + 4.5, -1.5), (h + 4.5, -1.5, h + 9.0, -3.1), (h + 9.0, -3.1, h + 9.6, -3.0)): self.lame(F, s, s + w, za, da, zb, db, 'ardoise', (0, 0, 1, min(1, (zb - za) / 4.6)))
            if 0 < i < n - 1 or n < 3: c = s + w / 2; self.pan(F, c - 1.2, h + 0.4, c + 1.2, h + 4.0, -0.2, 'lucarne'); [self.flanc(F, c + 1.2 * q, -0.2, -1.6, h + 0.4, h + 4.0, q, 'nu', (0, 0, 0.4, 1)) for q in (-1, 1)]; self.plat(F, c - 1.35, c + 1.35, -1.7, -0.1, h + 4.0, 1, 'nu')
        self.lame(F, 0, F.L, h + 9.6, -3.0, h + 9.601, -9.0, 'ardoise', vers=(0, 0, 1))

    def guichets(self, F, passages, fond, zi=4.2, zh=6.3, za_=None, case='louvre'):
        """Bas des guichets : grandes arches ouvertes aux abscisses (s, r), hautes comme les baies de l'aile ; la voûte descend à celle de la cour (`za_`) ; `fond(s, sens)` : le point du bout de chaque piédroit, le passage part de biais."""
        za_ = zi if za_ is None else za_; bords = [0.0] + [v for s, r in passages for v in (s - r, s + r)] + [F.L]
        for a, b in zip(bords[::2], bords[1::2]):
            g = 7.1 if case == 'rohan' else 5.2; n = max(1, round((b - a) / g)); p = (b - a) / n; q = (case, (0, 0, 1, zh / 17.2)) if p > (4.6 if case == 'rohan' else 3.6) else (case, (0, 0, p / 7.1, zh / 17.2)) if case == 'rohan' else ('nu', (0, 0, min(1, p / 3.6), 1)); [self.lame(F, a + p * i, a + p * (i + 1), 0, 0, zh, 0, *q) for i in range(n)]
        for s, r in passages:
            A = [(s - r * math.cos(math.pi * i / 10), zi + r * math.sin(math.pi * i / 10)) for i in range(11)]; g, h = fond(s - r), fond(s + r); B = lambda a: tuple(g[i] + (h[i] - g[i]) * (a - s + r) / (2 * r) for i in (0, 1))
            for (a, za), (b, zb) in zip(A, A[1:]):
                self.face([F.P(a, za), F.P(b, zb), F.P(b, zh), F.P(a, zh)], F.v(0, 1), [AR.uv('rohan', 0.12 + 0.2 * (x - s + r) / (2 * r), y / 17.2) if case == 'rohan' else AR.uv('nu', (x - s + r) / (2 * r), y / zh) for x, y in ((a, za), (b, zb), (b, zh), (a, zh))])
                self.face([F.P(a, za), F.P(b, zb), (*B(b), zb - zi + za_), (*B(a), za - zi + za_)], F.v(s - (a + b) / 2, 0, zi - (za + zb) / 2 - 1e-3), [AR.uv('nu', *q) for q in ((0, 0), (0.2, 0), (0.2, 1), (0, 1))], 'ombre')
                O = lambda x, z, q: F.P(s + (x - s) * q, zi + (z - zi) * q, 0.1); self.face([O(a, za, 1), O(b, zb, 1), O(b, zb, 1.22), O(a, za, 1.22)], F.v(0, 1), [AR.uv('nu', *q) for q in ((0.1, 0.1), (0.25, 0.1), (0.25, 0.22), (0.1, 0.22))])
            for v, q, k in ((s - r, g, 1), (s + r, h, -1)): self.face([F.P(v, 0), (*q, 0), (*q, za_), F.P(v, zi)], F.v(k, 0), [AR.uv('nu', *u) for u in ((0, 0), (1, 0), (1, 1), (0, 1))], 'ombre')
