"""L'Arc de triomphe de l'Étoile (T617), aux cotes de docs/details-arc.md : quatre piles, grande arche et passage transversal ouverts, imposte,
archivoltes, entablement (architrave, frise de figures, corniche à modillons), attique à trente boucliers, couronnement, voûtes à caissons,
piédestaux et quatre groupes en relief vrai. Repère local : x le long de la grande face (vers le nord), y dans l'épaisseur (vers la Grande-Armée),
sol à 0. Un atlas (`arc_etoile_figures.py` en donne le relief) sur deux maillages, au soleil et à l'ombre (`Sculpte`), comme l'arc du Carrousel."""
import math

import numpy as np
from PIL import Image

import arc_etoile_figures as R
from zones_outils import webp
from zones_royale_eglise import Sculpte

# demi-largeur, demi-profondeur, demi-ouvertures, clefs ; naissances des cintres
L2, P2, G2, K2, HG, HK = 22.41, 11.105, 7.31, 4.22, 29.19, 18.68
ZI, ZK, Z_MUR, Z_SOCLE = HG - G2, HK - K2, 31.9, 3.0
# T683, d'après les photos (docs/details-etoile-photos.md §2) : le mur monte encore de 1,4 m au-dessus des écoinçons, l'entablement va de
# 33,3 à 41 m (15 % de la hauteur, 10 % avant), l'attique à boucliers de 41 à 48 m (les 7 m de sa pièce : plus d'étirement), puis une bande.
Z_ARCHI, Z_CORNICHE, Z_ATTIQUE = 33.3, 41.0, 48.0
NG, NK = 24, 15                                             # pans des cintres : trois par caisson
PILE_X, PILE_Y = (G2 + L2) / 2, (K2 + P2) / 2               # milieu d'une pile
PIED_L, PIED_P, PIED_H = 3.3, 2.0, 5.9                      # piédestal d'un groupe : demi-largeur, saillie, hauteur
PANNEAU = (4.5, 25.4, 29.34)                                # bas-relief : demi-largeur, bas, haut
# groupe : pile (signe en x), face (signe en y) ; Rude au nord-est, Cortot au sud-est (côté Champs-Élysées, y < 0), Étex derrière
GROUPES = {'depart': (1, -1), 'triomphe': (-1, -1), 'paix': (1, 1), 'resistance': (-1, 1)}
GN, GM = 28, 52                                             # nappe d'un groupe : mailles en largeur et en hauteur
PIERRE = (207, 203, 194)                                    # T683 : gris clair (211, 197, 169 : jaune sable face aux photos)
CREUX = 0.55                                                # T620 : exposant des ombres cuites des sculptures (1 : celles de T617, trop sombres face à la pierre au soleil)


def uv(nom, a, b):
    x, y, l, h = R.ZONES[nom]; return (x + 0.75 + a * (l - 1.5)) / R.L, 1 - (y + h - 0.75 - b * (h - 1.5)) / R.H


# ------------------------------------------------------------------ atlas
def _bruit(r, h, l, pas):
    q = r.rand(max(2, h // pas + 2), max(2, l // pas + 2)); return np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize((l, h), Image.BICUBIC), float) / 255 - 0.5


def atlas():
    g = np.asarray(Image.open(R.FICHIER).convert('L'), float) / R.NEUTRE; r = np.random.RandomState(1836); T = np.empty((R.H, R.L, 3)); T[:] = PIERRE
    grand, moyen, fin = _bruit(r, R.H, R.L, 96), _bruit(r, R.H, R.L, 18), _bruit(r, R.H, R.L, 4)

    def appareil(nom, assise, bloc, joint=0.84, ton=0.09):
        """Assises à joints croisés, chaque pierre d'un ton voisin ; le morceau se répète sans couture si ses cotes sont des multiples pairs."""
        x, y, l, h = R.ZONES[nom]; s = (slice(y, y + h), slice(x, x + l)); X, Z, k = R.grille(nom); rg = np.floor(Z / assise); u = X / bloc + 0.5 * (rg % 2); q = np.sin(rg * 12.99 + np.floor(u) * 78.23 + len(nom)) * 43758.5
        T[s] *= (1 - ton / 2 + ton * (q - np.floor(q)))[..., None]; e = 0.6 / k; j = (np.abs(Z / assise - np.round(Z / assise)) * assise < e) | (np.abs(u - np.round(u)) * bloc < e); T[s][j] *= joint; return s, X, Z
    appareil('pierre', 0.6, 1.5); appareil('socle', 0.75, 1.5, 0.8, 0.11); appareil('creux', 0.6, 1.5); appareil('noms', 0.565, 1.5, 0.93, 0.04); appareil('moulure', 9.0, 1.5, 0.9); appareil('architrave', 9.0, 1.5, 0.9)
    appareil('corniche', 9.0, 1.5, 0.9); appareil('bouclier', 0.7, 2.2, 0.94, 0.05)
    # haut des murs : coulures sombres sous les corniches, par traînées
    s, X, Z = appareil('haut', 0.6, 1.5); l = X.shape[1]; v = np.asarray(Image.fromarray((r.rand(1, l // 6 + 2) * 255).astype(np.uint8)).resize((l, 1), Image.BICUBIC), float)[0] / 255
    T[s] *= (1 - 0.3 * (np.clip(1.6 * v - 0.5, 0, 1)[None, :] * np.clip((Z - 1.2) / 1.8, 0, 1))[..., None] * np.array([0.9, 0.95, 1.0]))
    for nom, c in (('creux', 0.93), ('modillons', 0.95), ('relief-a', 1.03), ('relief-b', 1.03), ('frise', 1.02)): x, y, l, h = R.ZONES[nom]; T[y:y + h, x:x + l] *= c
    for nom in ('g-depart', 'g-triomphe', 'g-resistance', 'g-paix', 'renommee', 'frise', 'relief-a', 'relief-b'):      # T620 : les sculptures gardent le ton de la pierre, leurs creux seuls restent sombres (1 reste 1 : aucun bord ne se voit)
        x, y, l, h = R.ZONES[nom]; z = g[y:y + h, x:x + l]; g[y:y + h, x:x + l] = np.where(z < 1, z ** CREUX, z)
    a = T * np.clip(g, 0.05, 1.6)[..., None] ** 1.05; creux = np.clip(1 - g, 0, 1)[..., None]; a = a * (1 - creux * np.array([0.0, 0.04, 0.10])) * (1 + 0.10 * grand + 0.08 * moyen + 0.05 * fin)[..., None]
    return np.ascontiguousarray(np.clip(a + r.randn(R.H, R.L, 1) * 2.0, 0, 255).astype(np.uint8)[::-1])


def textures(): return [dict(nom='arc', l=R.L, h=R.H, c=0, data=webp(atlas(), 84), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='arc-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1)]


def mats():
    t = {'map': 'arc', 'roughnessMap': 'arc-m', 'metalnessMap': 'arc-m'}
    return [dict(nom='z-arc', base='t38-vitres', tex=t, coul=[1.12, 1.09, 1.04]), dict(nom='z-arc-dos', base='t38-vitres', tex=t, coul=[2.2, 1.86, 1.48])]


# ------------------------------------------------------------------ volumes
def couchee(nx, ny):
    """T1283 : normale du dessus d'une saillie, couchée vers le dehors ; tournée vers le ciel, la pierre à l'ombre virait au bleu vif."""
    return (0.94 * nx, 0.94 * ny, 0.34)


class Arc(Sculpte):
    uv = staticmethod(uv)

    def __init__(self, O, x, y): super().__init__(O, {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}); self.x0, self.y0 = x, y

    def face(self, pts, n, nom, ab, lisse=None, ombre=None, marge=0.05): super().face([(q[0] + self.x0, q[1] + self.y0, q[2]) for q in pts], n, nom, ab, lisse, ombre, marge)

    def pan(self, P, n, u0, u1, z0, z1, nom, ombre=None, mu=None, mv=None):
        """Rectangle de `P(u, z)` couvert du morceau `nom`, répété tous les `mu` × `mv` mètres (ses cotes par défaut)."""
        w, t = R.METRES[nom]; mu, mv = mu or w, mv or t; nu, nv = max(1, math.ceil((u1 - u0) / mu - 0.03)), max(1, math.ceil((z1 - z0) / mv - 0.03))
        for i in range(nu):
            for j in range(nv):
                a0, a1, b0, b1 = u0 + i * mu, min(u1, u0 + (i + 1) * mu), z0 + j * mv, min(z1, z0 + (j + 1) * mv); fa, fb = min(1.0, (a1 - a0) / mu), min(1.0, (b1 - b0) / mv)
                self.face([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], n, nom, [(0, 0), (fa, 0), (fa, fb), (0, fb)], ombre=ombre)

    def une(self, P, n, u0, u1, z0, z1, nom, ombre=None): self.face([P(u0, z0), P(u1, z0), P(u1, z1), P(u0, z1)], n, nom, [(0, 0), (1, 0), (1, 1), (0, 1)], ombre=ombre)

    def ecoincon(self, P, n, demi, zi, top, bord, nom, pans, mw, mh, ombre=None):
        """D'un côté de l'axe d'une arche : du cintre jusqu'à `top`, puis de la naissance à `bord` ; le morceau y est posé à plat, `mw` × `mh` mètres."""
        f = lambda u, z: (min(1.0, u / mw), min(1.0, (z - zi) / mh)); q = lambda *L: self.face([P(u, z) for u, z in L], n, nom, [f(u, z) for u, z in L], ombre=ombre)
        A = [(demi * math.cos(math.pi * k / pans), zi + demi * math.sin(math.pi * k / pans)) for k in range(pans // 2 + 1)]
        if pans % 2: A.append((0.0, A[-1][1]))                                               # nombre impair de pans : celui du sommet est à cheval sur l'axe
        for (u, z), (v, w) in zip(A, A[1:]): q((u, z), (v, w), (v, top), (u, top))
        if bord > demi + 1e-6: q((demi, zi), (bord, zi), (bord, top), (demi, top))

    def archivolte(self, P, n, r, large, zi, pans, ombre=None):
        """Bandeau mouluré autour d'un cintre, posé 6 cm devant le mur."""
        for k in range(pans):
            t0, t1 = math.pi * k / pans, math.pi * (k + 1) / pans; a0 = (k % 4) / 4
            self.face([P((r + e) * math.cos(t), zi + (r + e) * math.sin(t)) for t, e in ((t0, 0), (t1, 0), (t1, large), (t0, large))], n, 'moulure', [(a0, 0), (a0 + 0.25, 0), (a0 + 0.25, 1), (a0, 1)], ombre=ombre)

    def anneau(self, x0, y0, x1, y1, bandes, ombre=None, cotes=(0, 1, 2, 3)):
        """Bandes moulurées autour d'un rectangle : (avancée et hauteur du bas, avancée et hauteur du haut, morceau), le morceau répété à sa largeur."""
        for e0, z0, e1, z1, nom in bandes:
            A, B = ([(x0 - e, y0 - e), (x1 + e, y0 - e), (x1 + e, y1 + e), (x0 - e, y1 + e)] for e in (e0, e1)); m = math.hypot(z1 - z0, e1 - e0); w, t = R.METRES[nom]; nv = max(1, round(m / t))
            for i in cotes:
                a0, a1, b0, b1 = A[i], A[(i + 1) % 4], B[i], B[(i + 1) % 4]; nx, ny = ((0, -1), (1, 0), (0, 1), (-1, 0))[i]; k = max(1, round(math.dist(a0, a1) / w)); n = (nx * (z1 - z0) / m, ny * (z1 - z0) / m, -(e1 - e0) / m)
                lisse = [couchee(nx, ny)] * 4 if n[2] > 0.9 else None
                L = lambda f, g: tuple(a0[c] + (a1[c] - a0[c]) * f + (b0[c] + (b1[c] - b0[c]) * f - a0[c] - (a1[c] - a0[c]) * f) * g for c in (0, 1)) + (z0 + (z1 - z0) * g,)
                for q in range(k):
                    for j in range(nv): self.face([L(q / k, j / nv), L((q + 1) / k, j / nv), L((q + 1) / k, (j + 1) / nv), L(q / k, (j + 1) / nv)], n, nom, [(0, 0), (1, 0), (1, 1), (0, 1)], lisse, ombre)

    def voute(self, P, N, r, pans, par, a0, a1, rangs):
        """Berceau à caissons : `par` pans par caisson autour, `rangs` caissons dans la longueur."""
        for q in range(rangs):
            u0, u1 = a0 + (a1 - a0) * q / rangs, a0 + (a1 - a0) * (q + 1) / rangs
            for k in range(pans):
                t0, t1 = math.pi * k / pans, math.pi * (k + 1) / pans; v0, v1 = (k % par) / par, (k % par + 1) / par
                self.face([P(t0, u0), P(t0, u1), P(t1, u1), P(t1, u0)], N((t0 + t1) / 2), 'caisson', [(0, v0), (1, v0), (1, v1), (0, v1)], lisse=[N(t0), N(t0), N(t1), N(t1)], ombre=True)

    def groupe(self, nom, D, sx, sy):
        """Haut-relief : une nappe de GN × GM mailles à la saillie de `D` (m), fondue dans le mur sur ses bords, habillée de son morceau d'atlas."""
        m = -sy * 1.0; cu = sx * PILE_X; h, l = D.shape; W = np.asarray(Image.fromarray(D.astype('f4')).resize((GN + 1, GM + 1), Image.BILINEAR), float)[::-1]; W[0] = np.maximum(W[0], W[1] * 0.8)
        gz, gy = np.gradient(W, R.G_H / GM, R.G_L / GN); pt = lambda i, j: (cu + m * (i / GN - 0.5) * R.G_L, sy * (P2 + W[j, i]), PIED_H + j * R.G_H / GM)

        def nor(i, j): v = (-m * gy[j, i], sy, -gz[j, i]); q = math.sqrt(sum(c * c for c in v)); return (v[0] / q, v[1] / q, v[2] / q)
        for j in range(GM):
            for i in range(GN):
                C = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                if max(W[b, a] for a, b in C) < 0.05: continue
                N = [nor(a, b) for a, b in C]; n = [sum(v[c] for v in N) / 4 for c in range(3)]; self.face([pt(a, b) for a, b in C], n, 'g-' + nom, [(a / GN, b / GM) for a, b in C], lisse=N, ombre=True if sy < 0 else None, marge=2.2)


def occulteurs(O, x, y):
    """Ce qui porte ombre : les quatre piles et tout le haut."""
    w, d = (L2 - G2) / 2, (P2 - K2) / 2
    for sx in (-1, 1):
        for sy in (-1, 1): O.boite(x + sx * PILE_X - w, y + sy * PILE_Y - d, x + sx * PILE_X + w, y + sy * PILE_Y + d, 0, ZI)
        O.boite(x + sx * PILE_X - w, y - P2, x + sx * PILE_X + w, y + P2, HK, Z_ARCHI)
    O.boite(x - L2, y - P2, x + L2, y + P2, HG, 49.5)


def solides():
    """(x, y, demi-largeur, demi-profondeur, hauteur) : les piles, et les piédestaux des groupes."""
    w, d = (L2 - G2) / 2, (P2 - K2) / 2
    return [(sx * PILE_X, sy * PILE_Y, w, d, 32.0) for sx in (-1, 1) for sy in (-1, 1)] + [(sx * PILE_X, sy * (P2 + PIED_P / 2), PIED_L + 0.25, PIED_P / 2 + 0.25, PIED_H) for sx in (-1, 1) for sy in (-1, 1)]


def replats(S):
    """T1283 : le dessus des saillies où se tient le grimpeur et le dessous de l'architrave, restés ouverts tant qu'on ne montait pas. En fin
    d'indices (`S.tete` : ce qui précède, par maillage) : du sol rien de tout cela ne se voit, le moteur ne le dessine pas (`haut.suite`)."""
    S.tete = {id(m): len(m.idx) for m in (S.soleil, S.dos)}
    for sx in (-1, 1):
        x0, x1 = sorted((sx * G2, sx * L2)); S.anneau(x0, -P2, x1, P2, [(0.42, 22.25, 0.0, 22.25, 'corniche')])
        for sy in (-1, 1):
            x0, x1 = sx * PILE_X - PIED_L - 0.25, sx * PILE_X + PIED_L + 0.25; z0, z1 = sorted((sy * P2, sy * (P2 + PIED_P + 0.25)))
            S.face([(x0, z0, PIED_H), (x1, z0, PIED_H), (x1, z1, PIED_H), (x0, z1, PIED_H)], (0, 0, 1), 'socle', [(0, 0), (1, 0), (1, 1), (0, 1)], [couchee(0, sy)] * 4)
    S.anneau(-L2, -P2, L2, P2, [(0.0, Z_ARCHI, 0.14, Z_ARCHI, 'corniche'), (0.2, 34.9, 0.02, 34.9, 'corniche'), (1.25, Z_CORNICHE - 0.25, -0.35, Z_CORNICHE, 'socle'), (0.25, Z_ATTIQUE + 1.0, -0.45, Z_ATTIQUE + 1.0, 'corniche')])


def construire(S):
    D = np.asarray(Image.open(R.GROUPES_PNG).convert('L'), float) / 255 * R.SAILLIE; pd, ph = PANNEAU[0], PANNEAU[1:]
    # --- grandes faces (y = ±P2) : piles, écoinçons à Renommées, bas-reliefs, archivolte et clef
    for sy in (-1, 1):
        n = (0, sy, 0)
        for sx in (-1, 1):
            P = lambda u, z, sx=sx: (sx * u, sy * P2, z); S.pan(P, n, G2, L2, 0.016, Z_SOCLE, 'socle', mu=(L2 - G2) / 5); S.pan(P, n, G2, L2, Z_SOCLE, ZI, 'pierre', mu=(L2 - G2) / 3, mv=(ZI - Z_SOCLE) / 3)
            S.ecoincon(P, n, G2, ZI, Z_MUR, PILE_X - pd, 'renommee', NG, 10.5, 10.0)
            S.une(P, n, PILE_X - pd, PILE_X + pd, *ph, 'relief-a' if sx * sy > 0 else 'relief-b'); S.pan(P, n, PILE_X - pd, PILE_X + pd, ZI, ph[0], 'pierre'); S.pan(P, n, PILE_X - pd, PILE_X + pd, ph[1], Z_MUR, 'pierre')
            S.pan(P, n, PILE_X + pd, L2, ZI, Z_MUR, 'pierre', mv=(Z_MUR - ZI) / 2)
        Q = lambda u, z: (u, sy * (P2 + 0.06), z); S.archivolte(Q, n, G2, 1.25, ZI, NG)
        S.anneau(-0.6, sy * (P2 + 0.3) - 0.3, 0.6, sy * (P2 + 0.3) + 0.3, [(0.0, HG - 0.35, 0.0, HG + 2.0, 'moulure')], cotes=(1, 3, 0 if sy < 0 else 2))
    # --- petites faces (x = ±L2) et faces intérieures de la grande arche (x = ±G2) : jambages, écoinçons, archivolte ; noms gravés dedans
    for sx in (-1, 1):
        for x, sn, dedans in ((sx * L2, sx, False), (sx * G2, -sx, True)):
            n = (sn, 0, 0); o = True if dedans else None
            for sy in (-1, 1):
                P = lambda u, z, sy=sy: (x, sy * u, z); S.pan(P, n, K2, P2, 0.016, Z_SOCLE, 'socle', o, mu=(P2 - K2) / 2)
                if dedans: S.une(P, n, K2, P2, Z_SOCLE, 8.65, 'noms', o); S.pan(P, n, K2, P2, 8.65, ZK, 'pierre', o, mu=P2 - K2)
                else: S.pan(P, n, K2, P2, Z_SOCLE, ZK, 'pierre', o, mu=P2 - K2, mv=(ZK - Z_SOCLE) / 2)
                S.pan(P, n, K2, P2, ZK, ZI, 'pierre', o, mu=P2 - K2, mv=ZI - ZK); S.ecoincon(P, n, K2, ZK, ZI, K2, 'pierre', NK, 6.0, ZI - ZK, o)
            S.archivolte(lambda u, z: (x + sn * 0.06, u, z), n, K2, 0.8, ZK, NK, o)
            if dedans: continue
            P = lambda u, z: (x, u, z); S.une(P, n, -pd, pd, *ph, 'relief-b' if sx > 0 else 'relief-a'); S.pan(P, n, -pd, pd, ZI, ph[0], 'pierre'); S.pan(P, n, -pd, pd, ph[1], Z_MUR, 'pierre')
            for sy in (-1, 1): S.pan(lambda u, z, sy=sy: (x, sy * u, z), n, pd, P2, ZI, Z_MUR, 'pierre', mu=P2 - pd, mv=(Z_MUR - ZI) / 2)
        # passage transversal : murs à noms gravés, voûte
        for sy in (-1, 1):
            P = lambda u, z, sy=sy: (sx * u, sy * K2, z); n = (0, -sy, 0); S.pan(P, n, G2, L2, 0.016, Z_SOCLE, 'socle', True, mu=(L2 - G2) / 5); S.pan(P, n, G2, L2, Z_SOCLE, 8.65, 'noms', True, mu=(L2 - G2) / 3); S.pan(P, n, G2, L2, 8.65, ZK, 'pierre', True, mu=(L2 - G2) / 3)
        S.voute(lambda t, u: (sx * u, K2 * math.cos(t), ZK + K2 * math.sin(t)), lambda t: (0, -math.cos(t), -math.sin(t)), K2, NK, 3, G2, L2, 6)
        # imposte de la grande arche : elle ceint chaque moitié du monument et rentre sous la voûte
        x0, x1 = sorted((sx * G2, sx * L2)); S.anneau(x0, -P2, x1, P2, [(0.0, 21.15, 0.34, 21.55, 'moulure'), (0.34, 21.55, 0.42, 22.25, 'corniche')])
        for sy in (-1, 1):
            # socles des piles, piédestaux des groupes
            x0, x1 = sorted((sx * G2, sx * L2)); y0, y1 = sorted((sy * K2, sy * P2)); S.anneau(x0, y0, x1, y1, [(0.14, 0.016, 0.14, 0.8, 'moulure'), (0.14, 0.8, 0.0, 0.95, 'moulure')])
            y0, y1 = sorted((sy * (P2 - 0.2), sy * (P2 + PIED_P))); c = [k for k in range(4) if k != (2 if sy < 0 else 0)]; x0, x1 = sx * PILE_X - PIED_L, sx * PILE_X + PIED_L
            S.anneau(x0, y0, x1, y1, [(0.16, 0.016, 0.16, 0.85, 'moulure'), (0.16, 0.85, 0.0, 1.0, 'moulure'), (0.0, 1.0, 0.0, 5.1, 'socle'), (0.0, 5.1, 0.2, 5.35, 'moulure'), (0.2, 5.35, 0.25, PIED_H, 'corniche')], cotes=c)
    # --- grande voûte, entablement, attique, couronnement
    S.voute(lambda t, v: (G2 * math.cos(t), v, ZI + G2 * math.sin(t)), lambda t: (-math.cos(t), 0, -math.sin(t)), G2, NG, 3, -P2, P2, 7)
    # T683 : le haut du mur, sous l'architrave, tout autour : le haut de la pièce `haut` (ses coulures), sans l'étirer
    f = 1 - (Z_ARCHI - Z_MUR) / R.METRES['haut'][1]
    for demi, P, n in ((L2, lambda u: (u, -P2), (0, -1, 0)), (L2, lambda u: (u, P2), (0, 1, 0)), (P2, lambda u: (L2, u), (1, 0, 0)), (P2, lambda u: (-L2, u), (-1, 0, 0))):
        k = round(2 * demi / R.METRES['haut'][0])
        for i in range(k): u0, u1 = demi * (2 * i / k - 1), demi * (2 * (i + 1) / k - 1); S.face([(*P(u0), Z_MUR), (*P(u1), Z_MUR), (*P(u1), Z_ARCHI), (*P(u0), Z_ARCHI)], n, 'haut', [(0, f), (1, f), (1, 1), (0, 1)])
    # entablement : architrave, frise (2,2 m comme avant), lit de moulures, soffite à modillons, larmier ; attique ; bande du couronnement
    S.anneau(-L2, -P2, L2, P2, [(0.14, Z_ARCHI, 0.2, 34.9, 'architrave'), (0.02, 34.9, 0.02, 37.1, 'frise'), (0.02, 37.1, 0.3, 37.9, 'moulure'), (0.3, 37.9, 0.5, 38.75, 'corniche'), (0.5, 38.75, 1.4, 38.9, 'modillons'),
                                (1.4, 38.9, 1.5, 39.9, 'corniche'), (1.5, 39.9, 1.25, Z_CORNICHE - 0.25, 'moulure'),
                                (-0.35, Z_CORNICHE, -0.35, Z_ATTIQUE, 'bouclier'), (-0.35, Z_ATTIQUE, 0.15, Z_ATTIQUE + 0.3, 'moulure'), (0.15, Z_ATTIQUE + 0.3, 0.25, Z_ATTIQUE + 1.0, 'couronne'), (-0.45, Z_ATTIQUE + 1.0, -0.45, 49.54, 'moulure')])
    S.face([(sx * (L2 - 0.45), sy * (P2 - 0.45), 49.54) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], (0, 0, 1), 'creux', [(0, 0), (1, 0), (1, 1), (0, 1)])
    # --- les quatre groupes
    for i, nom in enumerate(R.GROUPES): S.groupe(nom, D[:, i * 256:(i + 1) * 256], *GROUPES[nom])
    replats(S)
    return S
