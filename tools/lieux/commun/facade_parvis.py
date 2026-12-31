"""T826, étape 4 : les façades des masses du parvis de `notredame` (`ile_cite.Masse`), quand le lieu leur donne ses maisons (`FA`).

Hôtel-Dieu, clef `parvis` d'une masse : dans cette boîte, arcades en plein cintre creusées de 34 cm, archivolte claire, sommiers, refends aux piles,
entresol, étage à frontons, corniche ; pavillons à trois baies cintrées ; corps d'entrée bas à sept arcades. Hauteurs mesurées sur des photos
libres (docs/details-notredame.md, « Étape 4 »). Les autres murs percent leurs rangs de `niveaux` de la même façon, sans ornement.
Fenêtres et grilles sont peintes dans la bande libre de l'atlas des maisons (tons 3 et 4) : ni texture ni appel de plus. L'ombre portée du bord
d'un creux est un dessin à part (`fond`) : sans elle, un renfoncement éclairé d'un seul ton se lit comme une image collée."""
import math

import numpy as np
from PIL import Image

import facade_relief as FR
import maisons as MA
from cathedrale import Face, couper, enveloppe
from devantures_outils import Panneau
from zones_outils import DOS, VERS_SOLEIL

Z0, H = MA.Z_TON + 3 * MA.H_TON, 2 * MA.H_TON                                      # bande libre de l'atlas : 23 m sur 3 m
CREUX, CLAIR, SOMBRE = 0.34, (224, 216, 198), (104, 95, 80)                        # au-delà de 35 cm, le mur s'ombrerait lui-même (occulteurs à 40 cm)
FOND, GRILLE, METAL = (186, 175, 153), (74, 88, 80), (52, 56, 54)
# pièces peintes : nom -> (x dans la bande, largeur et hauteur vues, échelle, couchée)
PIECES = {'arc': (0.03, 2.5, 5.35, 1.18, True), 'entree': (6.42, 2.45, 4.6, 1.2, True), 'haut': (12.02, 1.9, 2.95, 1.0, False), 'grille': (14.02, 1.4, 2.7, 1.09, False), 'plaque': (15.66, 6.0, 0.86, 1.2, False)}
NOM = 'HÔTEL-DIEU'


class _Etabli:
    """Une petite toile à elle, pour peindre une pièce debout avant de la coucher dans l'atlas."""
    def __init__(self, l, h, px): self.k, self.h = px, h; t = (round(l * px), round(h * px)); self.img, self.msk = Image.new('RGB', t), Image.new('RGB', t)
    def X(self, x): return round(x * self.k)
    def Z(self, z): return round((self.h - z) * self.k)


def aire(C): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(C, C[1:] + C[:1]))) / 2


def cintre(s, w, z0, zs, n):
    """Contour d'une baie en plein cintre, du pied gauche au pied droit : naissance en `zs`."""
    r = w / 2; return [(s - r, z0)] + [(s - r * math.cos(math.pi * i / n), zs + r * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(s + r, z0)]


def _verre(M, a, b, z0, z1, nx, nz, bois, fond=-0.16):
    """Carreaux à reflet dans un châssis de `nx` × `nz`."""
    M.rect(a, z0, b, z1, fond, bois, FR.PEINT); e = 0.045
    for i in range(nx):
        for j in range(nz): q = (a + (b - a) * i / nx + e, z0 + (z1 - z0) * j / nz + e, a + (b - a) * (i + 1) / nx - e, z0 + (z1 - z0) * (j + 1) / nz - e); M.rect(*q, fond - 0.03, (100, 104, 102), FR.VERRE); M.reflet(*q); M.m[M.s(*q)] = FR.GLACE


def _hors(M, pts, h, c):
    """Repeint tout ce qui sort du contour `pts` (la pierre autour d'une baie cintrée)."""
    from PIL import ImageDraw
    im = Image.new('L', (M.W, M.H)); ImageDraw.Draw(im).polygon([(x * M.kx, (M.h - z) * M.px) for x, z in pts], fill=255); q = np.asarray(im) == 0; M.z[q] = h; M.c[q] = c; M.m[q] = FR.PIERRE


def _barreaux(M, a, b, z0, z1, pas, h=0.03):
    for x in np.linspace(a, b, max(2, round((b - a) / pas) + 1))[1:-1]: M.rect(x - 0.018, z0, x + 0.018, z1, h, GRILLE, FR.FER)
    for z in np.linspace(z0, z1, max(2, round((z1 - z0) / 0.8) + 1)): M.rect(a, z - 0.022, b, z + 0.022, h + 0.01, GRILLE, FR.FER)


def _arc(M):
    """Fond d'une arcade du rez-de-chaussée : pierre, baie cintrée à cadre clair, grille ; sous elle, la table d'appui."""
    m = M.l / 2; C = lambda e: cintre(m, 1.7 + 2 * e, 1.5 - e * 0.4, 3.9, 14); _verre(M, 0.3, M.l - 0.3, 1.4, 4.9, 2, 5, (92, 88, 78)); _barreaux(M, 0.36, M.l - 0.36, 1.5, 4.85, 0.17); _hors(M, C(0), 0.0, FOND)
    s = M.c.copy(); M.assises(0, 0, M.l, M.h, 0.42, ecart=0.03); dans = M.m != FR.PIERRE; M.c[dans] = s[dans]; tenu = M.z.copy(), M.c.copy(), M.m.copy(); M.forme(C(0.2), 0.05, CLAIR, FR.PIERRE, 'pose')
    for v, t in zip((M.z, M.c, M.m), tenu): v[dans] = t[dans]
    M.rect(0.4, 1.36, M.l - 0.4, 1.5, 0.12, CLAIR); M.cadre(0.55, 0.3, M.l - 0.55, 1.15, 0.06, [(0, 0), (0.5, 0.04), (1, 0)], True); M.rect(0, 0, M.l, 0.18, 0.04, ajout=0)


def _entree(M):
    """Grande baie vitrée du corps d'entrée : soubassement de bois, vantaux, imposte à rayons ; la salle est éclairée."""
    m, zi = M.l / 2, 3.05; _verre(M, 0, M.l, 0.9, M.h, 4, 4, METAL, -0.1); M.rect(0, 0, M.l, 0.9, -0.08, (86, 72, 56), FR.PEINT)
    for i in range(4): a = M.l * i / 4; M.cadre(a + 0.12, 0.2, a + M.l / 4 - 0.12, 0.78, 0.05, [(0, -0.1), (0.5, -0.05), (1, -0.08)], True)
    s = M.s(0.05, 0.95, M.l - 0.05, zi - 0.1); q = np.clip(1.15 - np.abs(M.Z[s[0]] - 1.9) / 1.0, 0, 1)[:, None, None] * 0.42; v = M.m[s] == FR.GLACE; M.c[s] = np.where(v[..., None], M.c[s] * (1 - q) + np.array((196, 156, 98)) * q, M.c[s])
    M.rect(0, zi - 0.09, M.l, zi + 0.09, 0.0, METAL, FR.PEINT)
    for k in range(1, 6): t = math.pi * k / 6; c, d = math.cos(t), math.sin(t); M.forme([(m + 0.4 * c - 0.03 * d, zi + 0.4 * d + 0.03 * c), (m + 1.6 * c - 0.03 * d, zi + 1.6 * d + 0.03 * c), (m + 1.6 * c + 0.03 * d, zi + 1.6 * d - 0.03 * c), (m + 0.4 * c + 0.03 * d, zi + 0.4 * d - 0.03 * c)], -0.02, METAL, FR.PEINT)


def _haut(M):
    """Baie cintrée du dernier étage des pavillons, avec son archivolte."""
    m = M.l / 2; _verre(M, 0.25, M.l - 0.25, 0.2, 2.7, 2, 4, FR.BLANC, -0.2); C = lambda e: cintre(m, 1.24 + 2 * e, 0.24, 1.9, 14); _hors(M, C(0), 0.0, FOND); dans = M.m != FR.PIERRE; tenu = M.z.copy(), M.c.copy(), M.m.copy(); M.forme(C(0.26), 0.06, CLAIR, FR.PIERRE, 'pose')
    for v, t in zip((M.z, M.c, M.m), tenu): v[dans] = t[dans]
    M.rect(0.05, 0.08, M.l - 0.05, 0.24, 0.12, CLAIR)


def _grille(M):
    """Fenêtre basse de la préfecture : croisée derrière des barreaux."""
    M.croisee(M.l / 2, M.l / 2, 0, M.h, 0.12, 4, rideau=False); _barreaux(M, 0, M.l, 0.02, M.h - 0.02, 0.15)


def _plaque(M):
    P = Panneau(M.l, M.h, 96, CLAIR); P.baton(0.5, M.l - 0.5, 0.24, 0.4, NOM.replace('Ô', 'O'), (96, 84, 66), 0.13, 0.0, 0.42); x = 0.5 + (M.l - 1.0) * 0.137
    P.d.line([P.P(x - 0.1, 0.68), P.P(x, 0.75), P.P(x + 0.1, 0.68)], fill=(96, 84, 66), width=round(0.045 * P.k), joint='curve')
    M.c[:] = np.asarray(P.im.resize((M.W, M.H), Image.LANCZOS), np.float32); M.cadre(0.12, 0.1, M.l - 0.12, M.h - 0.1, 0.07, [(0, 0), (0.5, 0.06), (1, 0.03)], True)


def peindre(T):
    """Les pièces, dans la bande des tons 3 et 4 (`Maisons.pieces`) : les maisons de ce lieu ne lisent que les trois premiers."""
    for i, (nom, (x, l, h, e, couchee)) in enumerate(PIECES.items()):
        q = _Etabli(l, h, 44 * e); M = FR.Modele(q, 0, 0, l, h, FOND, 826 + i); M.rid = 0.5; globals()['_' + nom](M); M.coller(); a, b = (h, l) if couchee else (l, h); bx = (T.X(x), T.Z(Z0 + 0.02 + b * e)); t = (T.X(x + a * e) - bx[0], T.Z(Z0 + 0.02) - bx[1])
        for de, vers in ((q.img, T.img), (q.msk, T.msk)): vers.paste((de.transpose(Image.ROTATE_90) if couchee else de).resize(t, Image.LANCZOS), bx)


def lire(nom, s, z):
    """(u, v) mètres d'atlas du point (s, z) d'une pièce, compté depuis son coin bas gauche."""
    x, l, h, e, couchee = PIECES[nom]; s, z = min(l - 0.02, max(0.02, s)), min(h - 0.02, max(0.02, z)); return (x + (h - z) * e, Z0 + 0.02 + s * e) if couchee else (x + s * e, Z0 + 0.02 + z * e)


class Mur(Face):
    """Une arête de masse : la pierre dans `R`, les pièces peintes dans les maillages des maisons `FA`."""
    def __init__(self, R, FA, *g, teinte):
        super().__init__(R, *g); self.FA, self.T = FA, teinte; self.t_, self.n_ = (self.t[0] * VERS_SOLEIL[0] + self.t[1] * VERS_SOLEIL[1], self.n[0] * VERS_SOLEIL[0] + self.n[1] * VERS_SOLEIL[1]); self.soleil = self.n_ > DOS

    def noir(self, f):
        """Dessine `f` à l'ombre portée, quel que soit l'occulteur."""
        o, self.R.o = self.R.o, type('Ombre', (), {'a_l_ombre': staticmethod(lambda *_: True)}); f(); self.R.o = o

    def toile(self, pts, nom, uv, d, ombre=False):
        m = self.FA.soleil if self.soleil else self.FA.dos
        if ombre and self.soleil: m = self.FA.ombre
        m.face([self.P(s, d, z) for s, z in pts], (*self.n, 0), uv=[(a / MA.AL, b / MA.AH) for a, b in (nom(*uv(s, z)) if callable(nom) else lire(nom, *uv(s, z)) for s, z in pts)])

    def couvert(self, s, z): x, y, z = self.P(s, 0.05, z); return bool(self.FA.O.a_l_ombre(x, y, z))

    def glisse(self, d):
        """Décalage (s, z) de l'ombre du bord d'un creux de `d` mètres ; borné : un mur frôlé par le soleil serait tout noir."""
        k = d / max(0.3, self.n_); return -k * self.t_, -k * VERS_SOLEIL[2]

    def fond(self, C, nom, uv, d):
        """Fond peint d'un creux : tout le contour à l'ombre, puis, 2 cm devant, la part que le soleil atteint sous le bord."""
        s, z = sum(p[0] for p in C) / len(C), sum(p[1] for p in C) / len(C); noir = self.soleil; self.toile(C, nom, uv, -d, noir)
        if not self.soleil or self.couvert(s, z): return
        a, b = self.glisse(d); bas = min(p[1] for p in C) - 9; Q = enveloppe([(p[0] + a, p[1] + b) for p in C] + [(p[0] + a, bas) for p in C]); reste = C[::-1]
        for p, q in zip(Q, Q[1:] + Q[:1]):
            reste = couper(reste, p, q)[1]
            if len(reste) < 3: return
        # une lamelle de soleil au bord d'une fenêtre ne se lit pas : elle ne vaut pas ses triangles
        if aire(reste) < 0.25 * aire(C): return
        self.toile(reste, nom, uv, 0.02 - d)

    def tableaux(self, C, d, av=0.0, appui=False):
        """Côtés d'un creux de contour ouvert `C`."""
        self.bande(C, C, av, -d, self.T, lambda x, z, ds, dz: self._v(dz, 0, -ds), 0.93)
        if appui: self.plat(C[0][0], C[-1][0], -d, 0.06, C[0][1], 1, CLAIR)

    def croisee(self, s, w, z0, z1, q, d=CREUX):
        """Fenêtre à la française de l'atlas (`q` : 0 à 16) dans son creux, ou à plat si `d` est négatif."""
        x = q % 17 * MA.L_CROISEE; f = lambda a, b: (x + 0.02 + a * (MA.L_CROISEE - 0.04), MA.Z_CROISEE + 0.02 + b * 1.96); C = [(s - w / 2, z0), (s - w / 2, z1), (s + w / 2, z1), (s + w / 2, z0)]; uv = lambda a, b: ((a - s + w / 2) / w, (b - z0) / (z1 - z0))
        if d < 0: self.toile(C[::-1], f, uv, -d, self.couvert(s, z0)); return
        self.fond(C, f, uv, d); self.tableaux(C, d)

    def ombre_sous(self, s0, s1, z, saillie, k=1.0):
        """Bandeau de mur que l'ombre d'une saillie couvre sous `z` ; rend sa cote basse. Le mur s'arrête là."""
        if not self.soleil: return z
        b = z - saillie * VERS_SOLEIL[2] / max(0.3, self.n_); self.noir(lambda: self.quad(s0, s1, b, z, 0, self.T, k, ps=14)); return b

    def corniche(self, s0, s1, z0, z1, d, k=1.03):
        m = z0 + (z1 - z0) * 0.55; self.bloc(s0, s1, 0, d * 0.5, z0, m, 'ab', CLAIR, 0.94 * k, pz=9); self.bloc(s0, s1, 0, d, m, z1, 'abgd', CLAIR, k, pz=9)

    def socle(self, L):
        self.bloc(0, L, 0, 0.16, 0, 0.45, 'ahgd', CLAIR, 0.86); self.bloc(0, L, 0, 0.08, 0.45, 0.9, 'ahgd', CLAIR, 0.93)

    def chaine(self, a, b, z0, z1, pas=0.8, dessous=0.0):
        """Refends : joints creux peints en ombre sur la pile, plus la pile elle-même si elle est en relief (`dessous`)."""
        if dessous: self.bloc(a, b, 0, dessous, z0, z1, 'agd', self.T, 1.05, pz=5)
        n = max(1, round((z1 - z0) / pas))
        for i in range(1, n): z = z0 + (z1 - z0) * i / n; self.quad(a, b, z - 0.028, z + 0.028, dessous + 0.015, SOMBRE, 0.62)

    # ------------------------------------------------------------ Hôtel-Dieu
    def arcade(self, s, w, z0, zs, nom, n=6, orne=True):
        """Une arcade creusée : rend son contour, à donner à `perce`."""
        C = cintre(s, w, z0, zs, n); _, l, h, _, _ = PIECES[nom]; bas = max(0.0, z0 - 0.9) if nom == 'arc' else z0; self.fond(C, nom, lambda a, b: ((a - s) * l / w + l / 2, b - z0 + bas), CREUX); av = 0.07 if orne else 0.0; self.tableaux(C[:2], CREUX); self.tableaux(C[1:-1], CREUX, av); self.tableaux(C[-2:], CREUX)
        if orne: self.bande(C[1:-1], cintre(s, w + 0.66, z0, zs, n)[1:-1], av, av, CLAIR, lambda *_: self._v(0, 1), 1.04)
        return C

    def fenetres(self, a, b, z0, z1, X, w, u, v, graine, fronton=0):
        """Un étage : trumeaux, allèges, linteaux, croisées creusées ; `fronton` : cadre clair et triangle (2 : un sur deux cintré plat)."""
        self.perce(a, b, z0, z1, 0, [[(s - w / 2, u), (s - w / 2, v), (s + w / 2, v), (s + w / 2, u)] for s in X], self.T)
        for i, s in enumerate(X):
            self.croisee(s, w, u, v, graine + 5 * i)
            if not fronton: continue
            self.bloc(s - w / 2 - 0.16, s + w / 2 + 0.16, 0, 0.12, u - 0.16, u, 'ab', CLAIR)
            for q in (-1, 1): self.quad(*sorted((s + q * w / 2, s + q * (w / 2 + 0.2))), u, v, 0.05, CLAIR)
            e, h, d = w / 2 + 0.38, 0.52, 0.2; self.bloc(s - e, s + e, 0, d, v, v + 0.2, 'ab', CLAIR); g, m, r = (s - e, v + 0.2), (s, v + 0.2 + h), (s + e, v + 0.2); self.R.plan([self.P(*g[:1], d * 0.6, g[1]), self.P(r[0], d * 0.6, r[1]), self.P(m[0], d * 0.6, m[1])], CLAIR, self._v(0, 1), 0.95)
            for p, q in ((g, m), (m, r)): self.R.plan([self.P(p[0], d, p[1]), self.P(q[0], d, q[1]), self.P(q[0], d, q[1] + 0.14), self.P(p[0], d, p[1] + 0.14)], CLAIR, self._v(0, 1), 1.05)

    def aile(self, L, h):
        """Aile ou pavillon du parvis : `h` à l'égout, 15,5 ou 18,8 m."""
        T = self.T; tour = h > 17; e = 0.95 if tour and L > 8 else 0.0; n = max(1, round((L - 2 * e) / 3.45)); X = [e + (L - 2 * e) * (i + 0.5) / n for i in range(n)]; p = (L - 2 * e) / n; w = min(2.5, p - 0.85); zs = 5.0
        self.socle(L); self.perce(0, L, 0.9, 7.35, 0, [self.arcade(s, w, 0.9, zs, 'arc') for s in X], T)
        for a, b in zip([e] + [s + w / 2 for s in X], [s - w / 2 for s in X] + [L - e]):
            if b - a > 0.3: self.chaine(a, b, 0.9, zs - 0.12); self.bloc(a, b, 0, 0.1, zs - 0.12, zs + 0.1, 'ab', CLAIR)
        z = self.ombre_sous(0, L, 9.95, 0.24); self.fenetres(0, L, 7.35, z, X, 1.0, 7.75, 9.2, round(L)); self.corniche(0, L, 9.95, 10.4, 0.24)
        if tour:
            self.fenetres(0, L, 10.4, 14.95, X, 1.2, 11.2, 13.45, round(L) + 3, 1); self.corniche(0, L, 14.95, 15.3, 0.2); z = self.ombre_sous(0, L, 18.1, 0.6); B = []
            for s in X: C = cintre(s, 1.24, 15.62, 17.0, 4); B.append(C); self.fond(C, 'haut', lambda a, b, s=s: (a - s + 0.95, b - 15.38), 0.3); self.tableaux(C, 0.3); self.bande(C[1:-1], cintre(s, 1.76, 15.62, 17.0, 4)[1:-1], 0.05, 0.05, CLAIR, lambda *_: self._v(0, 1), 1.04)
            z = min(max(z, 17.7), 18.1); self.perce(0, L, 15.3, z, 0, B, T)
        else: z = self.ombre_sous(0, L, 14.85, 0.6); self.fenetres(0, L, 10.4, z, X, 1.2, 11.1, 13.3, round(L) + 3, 1)
        self.corniche(0, L, h - 0.65, h, 0.6)
        if e: [self.chaine(a, b, 0.9 if j == 0 else 10.4, 9.95 if j == 0 else h - 0.65, 0.9, 0.09) for a, b in ((0, e - 0.05), (L - e + 0.05, L)) for j in (0, 1)]

    def rang_haut(self, L):
        """Côté d'un pavillon au-dessus de son voisin plus bas : ses trois baies cintrées, à plat (à plus de 15 m de haut), et les croisées de l'étage là où elles passent."""
        for i in range(3):
            s = L * (i + 0.5) / 3; C = [(s - 0.93, 15.4), *cintre(s, 1.8, 15.62, 17.0, 6)[1:-1], (s + 0.93, 15.4)]; self.toile(C, 'haut', lambda a, b: (a - s + 0.95, b - 15.38), 0.04, self.couvert(s, 16.5))

    def entree(self, L, h):
        """Corps d'entrée : sept arcades, celle du milieu plus large, le nom de l'hôpital, corniche à modillons."""
        T = self.T; p = 3.25; X = [L / 2 + p * i for i in range(-3, 4)]; self.socle(L); b = self.ombre_sous(0, L, h - 0.65, 0.7)
        self.perce(0, L, 0.9, b, 0, [self.arcade(s, 2.45 if i == 3 else 2.2, 0.9, 3.3 if i == 3 else 3.05, 'entree') for i, s in enumerate(X)], T)
        for i, s in enumerate(X[:-1]): self.bloc(s + (1.225 if i == 3 else 1.1), X[i + 1] - (1.225 if i == 2 else 1.1), 0, 0.1, 2.95, 3.15, 'agdb', CLAIR)
        self.toile([(L / 2 - 3, 5.0), (L / 2 + 3, 5.0), (L / 2 + 3, 5.86), (L / 2 - 3, 5.86)], 'plaque', lambda s, z: (s - L / 2 + 3, z - 5.0), 0.06, self.couvert(L / 2, 5.4)); self.corniche(0, L, h - 0.65, h, 0.7); n = round(L / 1.6)
        for i in range(n): s = L * (i + 0.5) / n; self.bloc(s - 0.16, s + 0.16, 0, 0.55, h - 1.0, h - 0.65, 'agdb', CLAIR, 0.98)

    # ------------------------------------------------------------ murs ordinaires
    def simple(self, L, h, niveaux, pas, pres, cordons, graine):
        """Rangs de `niveaux` [z0, z1, largeur, cintre, pièce] : creusés sous 9 m là où l'on passe (`pres`), à plat ailleurs. Une colonne garde une seule largeur : ses trumeaux montent d'un trait."""
        T = self.T; R = [q for q in niveaux if q[1] <= h - 0.8]; n = int(L / pas + 0.3); X = [L * (i + 0.5) / n for i in range(n)]
        self.bloc(0, L, 0, 0.45, h - 0.55, h, 'ab', CLAIR, 1.0); self.bloc(0, L, 0, 0.1, 0, 0.9, 'ah', T, 0.88)
        for z in cordons:
            if z < h - 2: self.bloc(0, L, 0, 0.2, z, z + 0.35, 'ab', CLAIR, 0.98)
        creuses = [q for q in R if pres and q[0] < 9] if n else []; z = 0.0
        for k, (z0, z1, w, rond, *nom) in enumerate(creuses):
            zh = (z1 + creuses[k + 1][0]) / 2 if k + 1 < len(creuses) else min(h, z1 + 0.6); B = []
            for i, s in enumerate(X):
                if rond: B.append(self.arcade(s, w, max(z0, 0.0), z1 - w / 2, nom[0], 4, False)); continue
                C = [(s - w / 2, z0), (s - w / 2, z1), (s + w / 2, z1), (s + w / 2, z0)]; B.append(C)
                if nom: _, l, t, _, _ = PIECES[nom[0]]; self.fond(C, nom[0], lambda a, b: ((a - s + w / 2) / w * l, (b - z0) / (z1 - z0) * t), CREUX); self.tableaux(C, CREUX, 0, z0 < 2)
                else: self.croisee(s, w, z0, z1, graine + 5 * i + 3 * k)
            self.perce(0, L, z, zh, 0, B, T); z = zh
        if z < h: self.quad(0, L, z, h, 0, T, ps=14, pz=9)
        for k, (z0, z1, w, *_) in enumerate(q for q in R if q not in creuses):
            for i, s in enumerate(X):
                if pres: self.quad(s - w / 2 - 0.2, s + w / 2 + 0.2, z0 - 0.2, z1 + 0.2, 0.05, CLAIR)
                self.croisee(s, w, z0, z1, graine + 5 * i + 3 * k + 1, -0.1)
