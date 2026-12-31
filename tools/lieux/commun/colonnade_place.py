"""T823, étape 4 : la place du Louvre entre l'esplanade et l'église, dans le repère du lieu (u à droite, v au nord).
- Marronniers taillés : les 21 arbres du relevé de la Ville, en quatre blocs droits et un arbre seul. Peau de feuilles opaque et bosselée, franges
  déchiquetées en bas, en haut et aux angles, creux par-dessous : la charpente des troncs (`troncs.py`) y monte, comme sous un vrai arbre taillé.
  Les feuilles sont sous celles des platanes, dans la même feuille `feuilles` (512 x 480) et le même maillage : aucun appel de plus.
- Grille de l'église et de la mairie : barreaux peints sur la matière mélangée `grille-fer`, muret, lisses et poteaux en volume.
- Bornes et chaînes devant le pont, mâts noirs à projecteurs, bancs du relevé, autocars à l'arrêt sans marque ni publicité."""
import io, math

import numpy as np
from PIL import Image

import zones_outils as ZO
import zones_royale_platanes as PL
import colonnade_objets as OB
from colonnade_arcs import VERT
from mobilier_rue import rue
from repere import Repere
from troncs import CHARP, F3, sur_fut, tube
from zones_outils import Maille
from zones_tuileries_feuil import _feuilles

PLACE = (14.0, -42.0, 36.0, 58.0)                                                  # où les arbres du relevé sont taillés
BAS, HAUT, DEMI, BOUT = 3.15, 8.6, 2.95, 2.9                                       # le bloc de feuilles (photos) : dessous, dessus, demi-largeur, débord en bout de rang (m)
CREUX = 1.45                                                                       # hauteur du creux sous le bloc, au milieu
SEUL = 7.6                                                                         # dessus de l'arbre seul, plus bas que son rang
H_F, H_PEAU, TX = 480, 168, 40.0                                                   # feuille : hauteur, lignes de la peau (256 à 424), puis la frange ; texels par mètre
V = lambda l: l / H_F

COINS_FER = (64, 128, 0.56)                                                        # feuille du fer : largeur, hauteur, mètres par répétition (quatre barreaux)
GRILLE_L = 104                                                                     # lignes de la grille haute ; le reste est aux barrières des pelouses
FER_C, PIERRE_C = (34, 35, 36), (190, 178, 154)


# ------------------------------------------------------------------ les feuilles
def feuille():
    """La feuille des platanes, et dessous la peau serrée des marronniers taillés (pleine, raccordée de gauche à droite) puis leur frange."""
    im = Image.new('RGBA', (PL.L_AT, H_F)); im.paste(PL.atlas()[1], (0, 0)); b = PL.bruit(PL.L_AT, 256, 22, 11, 41); h = H_F - 256 - H_PEAU
    peau = np.asarray(_feuilles(PL.L_AT, H_PEAU + h, 15000, 4.6, ((12, 23, 9), (90, 116, 46)), 823, alpha_fond=255, fond=(9, 16, 6)), float).copy(); peau[..., :3] *= (0.72 + 0.5 * b[:H_PEAU + h])[..., None]
    im.paste(Image.fromarray(np.clip(peau[:H_PEAU], 0, 255).astype(np.uint8), 'RGBA'), (0, 256)); fond = peau[..., :3].mean((0, 1))
    # la frange : pleine en haut, des feuilles de plus en plus rares vers le bas ; la dernière ligne est vide
    plein = _feuilles(PL.L_AT, h, 2600, 4.6, ((18, 32, 12), (90, 116, 46)), 824, lambda x, y, p: 1.0 if y < h * (0.3 + 0.5 * b[128, int(x) % PL.L_AT]) else 0.0)
    f = np.asarray(plein, float).copy(); f[:10, :, :3] = np.where(f[:10, :, 3:] > 200, f[:10, :, :3], fond); f[:10, :, 3] = 255; f[-3:, :, 3] = 0; v = f[..., 3] < 8; f[v, :3] = fond
    im.paste(Image.fromarray(np.clip(f, 0, 255).astype(np.uint8), 'RGBA'), (0, 256 + H_PEAU)); s = io.BytesIO(); im.save(s, 'WEBP', quality=62, alpha_quality=60, method=6, exact=True); return s.getvalue()


def feuille_fer():
    """Barreaux ronds de 2,8 cm au pas de 14 cm, pointe de lance et deux colliers, sur les 104 premières lignes ; dessous, le haut des barrières de pelouse,
    ses arceaux (106 à 116), ses deux lisses et ses barreaux verts. Premières et dernières lignes vides entre les deux (réductions)."""
    L, H, _ = COINS_FER; a = np.zeros((H, L, 4)); a[..., :3] = FER_C; x = np.abs((np.arange(L) + 0.5) % 16 - 8); y = (np.arange(H)[:, None] + 0.5) * H / GRILLE_L - 0.5
    demi = np.where(y < 5, 0, np.where(y < 17, 0.4 + (y - 5) * 0.24, np.where(y < 20, 3.0, 1.6))); demi = np.where((y > 121), 0, demi)
    a[..., 3] = np.clip(demi - x + 0.5, 0, 1) * 255; clair = (x < 0.9) & (y > 20); a[clair, :3] = (58, 60, 62)
    r = np.arange(H)[:, None]; bas = r[:, 0] >= GRILLE_L; w = x[None, :]; q = np.hypot(8 - w, np.maximum(0, 114 - r) * 1.1); arceau = np.where((r >= 105) & (r < 116), np.clip(1.5 - np.abs(q - 7.2), 0, 1), 0)
    lisse = ((r >= 116) & (r < 119)) | ((r >= 121) & (r < 123)); vert = np.maximum(np.maximum(arceau, np.where(r >= 116, np.clip(2.0 - w, 0, 1), 0)), lisse); a[bas, :, :3] = VERT; a[bas, :, 3] = vert[bas] * 255
    return np.clip(a, 0, 255).astype(np.uint8).tobytes()


# ------------------------------------------------------------------ un bloc taillé
class Bloc:
    def __init__(self, m, ombres, graine): self.m, self.o, self.r = m, ombres, np.random.RandomState(graine)

    def ton(self, p, n):
        """Lumière cuite d'une face de feuilles : au soleil, à contre-jour, ou à l'ombre des façades."""
        S = ZO.VERS_SOLEIL; nl = sum(a * b for a, b in zip(n, S))
        if self.o.a_l_ombre(*p): return np.array([0.5, 0.56, 0.52])
        return np.array([0.62, 0.68, 0.6]) + max(0.0, nl) * np.array([0.72, 0.66, 0.4])

    def poser(self, P, n, uv, C, deux=False):
        for s in (1, -1) if deux else (1,): self.m.face(P, tuple(q * s for q in n), uv=uv, color=[list(c) for c in C])

    def flanc(self, a, b, n, z0, z1, fin, cime=True):
        """Un côté du bloc : peau bosselée (nulle aux angles, où deux côtés se joignent), frange pendante et cime hérissée."""
        r, L = self.r, math.dist(a, b); k = max(2, round(L / fin)); Z = [z0, z0 + (z1 - z0) * 0.3, z0 + (z1 - z0) * 0.68, z1]; u0 = r.rand() * 12
        e = np.array([[0.0 if i in (0, k) else r.uniform(-0.2, 0.12) for i in range(k + 1)] for _ in Z]); e[-1] -= 0.1; e[0] -= 0.06; g = r.uniform(0.76, 1.2, e.shape); t0 = self.ton(((a[0] + b[0]) / 2 + n[0], (a[1] + b[1]) / 2 + n[1], (z0 + z1) / 2), (*n, 0.0)); h = (0.7, 0.96, 1.04, 1.2)
        X = [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k + 1)]; dz = r.uniform(-0.09, 0.09, (2, k + 1)); dz[:, (0, k)] = 0
        P = lambda q, i: (X[i][0] + n[0] * e[q, i], X[i][1] + n[1] * e[q, i], Z[q] + (dz[0, i] if q == 0 else dz[1, i] if q == 3 else 0.0)); T = lambda q, i: t0 * (g[q, i] * h[q]); U = lambda i: (u0 + L * i / k) * TX / PL.L_AT; W = lambda q: V(256 + 3 + (H_PEAU - 6) * (1 - (Z[q] - z0) / (z1 - z0)))
        for i in range(k):
            for q in range(3): self.poser([P(q, i), P(q, i + 1), P(q + 1, i + 1), P(q + 1, i)], (*n, 0), [(U(i), W(q)), (U(i + 1), W(q)), (U(i + 1), W(q + 1)), (U(i), W(q + 1))], [T(q, i), T(q, i + 1), T(q + 1, i + 1), T(q + 1, i)])
            for q, s, l, d in ((0, -1, 0.62, 0.02), (3, 1, 0.5, 0.03))[:2 if cime else 1]:
                A, B = P(q, i), P(q, i + 1); f = lambda p, o, z: (p[0] + n[0] * o, p[1] + n[1] * o, z); ha, hb = V(256 + H_PEAU + 1), V(H_F - 1); p = [f(A, d, A[2] - s * 0.3), f(B, d, B[2] - s * 0.3), f(B, d, B[2] + s * l), f(A, d, A[2] + s * l)]; uv = [(U(i), ha), (U(i + 1), ha), (U(i + 1), hb), (U(i), hb)]; c = [T(q, i), T(q, i + 1), T(q, i + 1) * 0.92, T(q, i) * 0.92]
                if s < 0: p, uv, c = [p[3], p[2], p[1], p[0]], [uv[3], uv[2], uv[1], uv[0]], [c[3], c[2], c[1], c[0]]
                self.poser(p, (*n, 0), uv, c, s < 0)

    def bloc(self, x0, y0, x1, y1, haut, fin):
        """`fin` : pas de la peau sur les côtés ouest, est, sud, nord."""
        z0, r = BAS, self.r
        for a, b, n, f in (((x0, y1), (x0, y0), (-1, 0), fin[0]), ((x1, y0), (x1, y1), (1, 0), fin[1]), ((x0, y0), (x1, y0), (0, -1), fin[2]), ((x1, y1), (x0, y1), (0, 1), fin[3])): self.flanc(a, b, n, z0, haut, f, f < 3)
        # le dessous : un creux de feuilles sombres où monte la charpente ; plus clair au bord, percé de jaune-vert
        k = max(3, round((y1 - y0) / 1.9)); E = (0.0, 0.17, 0.5, 0.83, 1.0); zc = lambda j, i: z0 + (0.0 if j in (0, k) or i in (0, 4) else CREUX * (1 - (2 * E[i] - 1) ** 2 * 0.7) + (0.3 if (i + j) % 2 else -0.3) + r.uniform(-0.15, 0.15))
        G = [[(x0 + (x1 - x0) * E[i], y0 + (y1 - y0) * j / k, zc(j, i)) for i in range(5)] for j in range(k + 1)]; C = [[np.array([0.34, 0.42, 0.24]) * r.uniform(0.7, 1.7 if 0 < i < 4 else 1.2) for i in range(5)] for _ in range(k + 1)]; q = r.rand()
        for j in range(k):
            for i in range(4):
                p = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]]; w = lambda t: V(256 + 4 + (H_PEAU - 8) * (0, 0.5, 1, 0.5)[t % 4])
                self.poser(p, (0, 0, -1), [(q + v[0] * TX / PL.L_AT, w(j + d)) for v, d in zip(p, (0, 0, 1, 1))], [C[j][i], C[j][i + 1], C[j + 1][i + 1], C[j + 1][i]])
        # le dessus, plat : on ne le voit que de haut
        k = max(1, round((y1 - y0) / 6)); t = self.ton(((x0 + x1) / 2, (y0 + y1) / 2, haut + 0.5), (0, 0, 1)) * 1.12
        for j in range(k):
            a, b = y0 + (y1 - y0) * j / k, y0 + (y1 - y0) * (j + 1) / k; self.poser([(x0, a, haut), (x1, a, haut), (x1, b, haut), (x0, b, haut)], (0, 0, 1), [(a * TX / PL.L_AT, V(258)), (a * TX / PL.L_AT, V(422)), (b * TX / PL.L_AT, V(422)), (b * TX / PL.L_AT, V(258))], [t] * 4)


def fut(m):
    """Tronc proche de ces marronniers : celui de `troncs.py` a 256 triangles, trop pour 21 arbres dont la charpente se perd dans les feuilles ; huit pans, un sur deux plus sombre, trois branches coudées."""
    P = [((0, 0, 0), 0.37), ((0.02, 0.01, 0.35), 0.28), ((0.14, 0.02, 1.7), 0.235), (F3, 0.21)]
    for (a, r), (b, q) in zip(P, P[1:]): tube(m, a, b, r, q, 8, True, (0.82, 1.2))
    for b, e, z in CHARP: o = sur_fut(z); g = tuple((o[q] + b[q]) / 2 + (0.14 if q == 2 else 0.0) for q in range(3)); tube(m, o, g, e, e * 0.72, 4); tube(m, g, b, e * 0.72, 0.05, 3)


# ------------------------------------------------------------------ autocar
def autocar(R, c, bas=None):
    """Autocar de tourisme à l'arrêt, le nez vers x, 12,6 m : flancs blancs, bande vitrée noire, pare-brise couché, rétroviseurs en cornes. Ni marque, ni numéro, ni image."""
    bas = bas or c; noir, vert, vitre, gris = (24, 27, 30), (70, 84, 94), (38, 45, 51), (84, 88, 90); k = 1.27
    for s in (-1, 1):
        n = (0, s, 0); q = lambda P, col, d=0.0, f=1.0: R.plan([(x, s * (k + d), z) for x, z in P], col, n, f)
        q([(-6.3, 0.34), (6.18, 0.34), (6.3, 0.7), (6.27, 1.5), (-6.3, 1.5)], bas); q([(-6.3, 1.5), (6.27, 1.5), (5.72, 3.2), (-6.3, 3.2)], noir); q([(-6.3, 3.2), (5.72, 3.2), (5.5, 3.42), (-6.22, 3.42)], c)
        # la caisse remonte en courbe derrière la porte avant, comme sur les photos
        q([(3.0, 1.5), (5.05, 1.5), (4.85, 1.68), (4.5, 1.82), (4.1, 1.88), (3.7, 1.8), (3.3, 1.63)], c, 0.004); q([(-6.3, 1.5), (-5.2, 1.5), (-5.75, 3.2), (-6.3, 3.2)], c, 0.004)
        for i in range(5): x = -5.0 + i * 1.72; q([(x + 0.05, 1.62), (x + 1.62, 1.62), (x + 1.62, 3.08), (x + 0.05, 3.08)], vitre, 0.006); q([(x + 0.05, 1.62), (x + 1.62, 1.62), (x + 1.62, 2.05), (x + 0.05, 2.3)], vert, 0.009)
        q([(5.05, 0.5), (5.85, 0.5), (5.7, 2.9), (5.05, 2.9)], vitre, 0.008)
        for x in (-2.55, -0.9, 0.8, 2.4): q([(x, 0.45), (x + 0.025, 0.45), (x + 0.025, 1.42), (x, 1.42)], gris, 0.005)
        q([(-6.3, 0.34), (6.18, 0.34), (6.23, 0.46), (-6.3, 0.46)], gris, 0.004); q([(-6.3, 1.44), (6.27, 1.44), (6.27, 1.5), (-6.3, 1.5)], gris, 0.004)
        for x in (-5.6, -1.7, 1.6): q([(x, 0.6), (x + 0.14, 0.6), (x + 0.14, 0.66), (x, 0.66)], (232, 132, 30), 0.008)
        # deux essieux derrière, un devant (photo 879fbee0) : passage de roue, pneu, jante claire à huit jours, moyeu
        for x in (-4.75, -3.45, 3.75):
            o = lambda ray, col, d, m, z=0.5: q([(x + ray * math.cos(2 * math.pi * i / m), max(0.02, z + ray * math.sin(2 * math.pi * i / m))) for i in range(m)], col, d)
            o(0.62, (10, 11, 12), 0.007, 18); o(0.49, (34, 35, 37), 0.013, 20); o(0.33, (92, 95, 96), 0.018, 16); o(0.3, (176, 178, 178), 0.022, 16); o(0.12, (108, 112, 113), 0.032, 10)
            for i in range(8): a = math.tau * (i + 0.5) / 8; t = (-math.sin(a), math.cos(a)); m = (x + 0.21 * math.cos(a), 0.5 + 0.21 * math.sin(a)); q([(m[0] + t[0] * u + math.cos(a) * v, m[1] + t[1] * u + math.sin(a) * v) for u, v in ((0.032, 0), (0, 0.04), (-0.032, 0), (0, -0.04))], (48, 50, 52), 0.027)
        R.plan([(-6.22, s * k, 3.42), (5.5, s * k, 3.42), (5.1, s * 1.05, 3.62), (-6.0, s * 1.05, 3.62)], c, (0, s * 0.5, 1))
        R.bloc(5.7, s * 1.2 - 0.03, 6.55, s * 1.2 + 0.03, 3.04, 3.1, noir, 'hbsne'); R.bloc(6.5, s * 1.24 - 0.11, 6.6, s * 1.24 + 0.11, 2.55, 3.1, noir, 'hbsnoe')
        for x, z0, z1, cc in ((6.31, 0.78, 1.02, (246, 246, 240)), (-6.32, 0.85, 1.5, (150, 26, 24))): R.plan([(x, s * 0.78, z0), (x, s * 1.2, z0), (x, s * 1.2, z1), (x, s * 0.78, z1)], cc, (1 if x > 0 else -1, 0, 0))
    y = lambda a, za, b, zb, w=k: [(a, -w, za), (a, w, za), (b, w, zb), (b, -w, zb)]
    R.plan(y(6.18, 0.34, 6.3, 0.7), noir, (1, 0, 0)); R.plan(y(6.3, 0.7, 6.27, 1.3), c, (1, 0, 0)); R.plan(y(6.27, 1.3, 5.72, 3.2), noir, (1, 0, 0.3)); R.plan(y(6.25, 1.42, 5.99, 2.3, 1.17), (96, 104, 108), (1, 0, 0.3)); R.plan(y(5.995, 2.3, 5.8, 2.98, 1.17), (66, 76, 84), (1, 0, 0.3)); R.plan(y(6.32, 0.5, 6.32, 0.62, 0.26), (214, 214, 208), (1, 0, 0)); R.plan(y(5.72, 3.2, 5.5, 3.42), c, (1, 0, 0.6)); R.plan([(5.5, -k, 3.42), (5.5, k, 3.42), (5.1, 1.05, 3.62), (5.1, -1.05, 3.62)], c, (1, 0, 1))
    R.plan([(-6.0, -1.05, 3.62), (5.1, -1.05, 3.62), (5.1, 1.05, 3.62), (-6.0, 1.05, 3.62)], c, (0, 0, 1)); R.bloc(-3.4, -0.8, -0.6, 0.8, 3.62, 3.8, c, 'hsnoe')
    R.plan(y(-6.3, 0.34, -6.3, 3.42), c, (-1, 0, 0)); R.plan(y(-6.31, 2.1, -6.31, 3.15, 1.1), noir, (-1, 0, 0)); R.plan(y(-6.31, 0.6, -6.31, 1.35, 0.7), gris, (-1, 0, 0)); R.plan([(-6.22, -k, 3.42), (-6.22, k, 3.42), (-6.0, 1.05, 3.62), (-6.0, -1.05, 3.62)], c, (-1, 0, 1))
    R.plan([(-6.3, -k, 0.34), (6.18, -k, 0.34), (6.18, k, 0.34), (-6.3, k, 0.34)], noir, (0, 0, -1)); R.solide(0.0, 0.0, 6.3, 1.27, 'zone-pavillon', 3.6)


AUTOCARS = [(-10.15, 33.0), (-10.15, 48.4), (-10.15, 63.8)]                         # milieu de chaque car, contre la bordure de l'esplanade, le nez au sud ; 2,8 m entre deux
COULEURS_CAR = [((226, 226, 220), None), ((214, 217, 216), (150, 160, 166)), ((226, 224, 214), None)]
MATS = [(6.3, 27.2), (6.6, -11.2), (5.9, 84.4)]                                    # [P] deux visées croisées ; [P] une visée ; [O]
BORNES = [(-16.0, 3.0), (-16.0, 6.3), (-16.0, 12.3), (-15.8, 14.2), (-14.0, 2.9), (-14.0, 13.8)]      # [O] potelets du relevé, bornes à boule sur les photos
SOCLES = [(-17.6, 4.8), (-17.8, 13.9)]                                             # [O, P] deux dés de pierre bas derrière les bornes


class Place:
    # -------------------------------------------------------------- arbres
    def arbres(self):
        d = self.d; dans = lambda x, y: PLACE[0] < x < PLACE[2] and PLACE[1] < y < PLACE[3]; ville = d['ville']['arbres']; taille = sorted({(round(a['p'][0], 2), round(a['p'][1], 2)) for a in ville if dans(*a['p'])}); self.poser_feuilles = Maille({'position': 3, 'normal': 3, 'uv': 2, 'color': 3})
        garde = d['arbres'], ville, d.get('alignements', []); d['arbres'] = [a for a in garde[0] if 'p' in a and not dans(*a['p'])]; d['ville']['arbres'] = [a for a in ville if not dans(*a['p'])]; d['alignements'] = [a for a in garde[2] if not any(dans(*q) for q in a.get('l', ()))]
        super().arbres(); d['arbres'], d['ville']['arbres'], d['alignements'] = garde
        # rangs : par colonne du relevé, coupés où l'écart dépasse 12 m ; l'arbre du bout sud du rang est, au nord, est taillé à part et plus bas
        rangs = []
        for cote in (lambda x: x < 25.8, lambda x: x >= 25.8):
            for p in sorted((q for q in taille if cote(q[0])), key=lambda q: q[1]):
                if rangs and cote(rangs[-1][-1][0]) and p[1] - rangs[-1][-1][1] < 12: rangs[-1].append(p)
                else: rangs.append([p])
        blocs = [b for g in rangs for b in ([g[:1], g[1:]] if len(g) == 6 and abs(g[0][1] - 21.3) < 1 else [g])]; self.rideaux = []; self.tailles = taille; B = Bloc(self.poser_feuilles, self.O, 823)
        for g in blocs:
            x = sum(p[0] for p in g) / len(g); y0, y1 = g[0][1] - BOUT, g[-1][1] + BOUT; haut = SEUL if len(g) == 1 else HAUT; ouest = x < 25.8; seul = len(g) == 1
            if seul: y0, y1 = g[0][1] - 2.7, g[0][1] + 2.7
            B.bloc(x - DEMI, y0, x + DEMI, y1, haut, (1.6 if ouest or seul else 3.2, 3.2 if ouest and not seul else 1.6, 1.5, 1.5)); self.rideaux.append(([(x - DEMI, y0), (x + DEMI, y0), (x + DEMI, y1), (x - DEMI, y1)], BAS, haut))
        for x, y in taille:
            h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; self.poses.setdefault('tronc', []).extend([x, 0.0, -y, round(h * 6.283, 3), round(0.9 + 0.14 * h, 3)]); self.troncs.append((x, y, 'platane')); self.solide(x, y, 0.28, 0.28, 'zone-arbre', 3.0); self.prendre(x, y, 0.45)

    # -------------------------------------------------------------- grille
    def pan(self, a, b, porte=False):
        """Un tronçon de grille de a à b : muret de pierre, barreaux à pointes, deux lisses, un poteau tous les 3 m ; une porte n'a pas de muret."""
        L = math.dist(a, b); R = Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0])); p = 0.08 if porte else 0.42; z = 2.32; n = max(1, round(L / 3.0)); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        if not porte: R.bloc(0, -0.19, L, 0.19, 0, 0.36, PIERRE_C, 'sn'); R.bloc(0, -0.22, L, 0.22, 0.36, p, PIERRE_C, 'hsn')
        for h in (p + 0.12, z - 0.3): R.bloc(0, -0.022, L, 0.022, h, h + 0.045, FER_C, 'hsnb')
        for i in range(n + 1):
            x = L * i / n; e = 0.055 if porte and i in (0, n) else 0.035; R.bloc(x - e, -e, x + e, e, 0 if porte else p, z + 0.1, FER_C, 'snoe'); R.prisme(x, 0, e * 1.9, 0.0, z + 0.1, z + 0.3, 4, FER_C)
        u, v = L / COINS_FER[2], GRILLE_L / COINS_FER[1]
        for s in (1, -1): self.fer.face([(*a, p - 0.03), (*b, p - 0.03), (*b, z + 0.06), (*a, z + 0.06)], (-t[1] * s, t[0] * s, 0), uv=[(0, v), (u, v), (u, 0), (0, 0)])
        self.arret(a, b, 0.4 if not porte else 0.2, 2.3)

    def cloture(self):
        """Devant l'église et devant la mairie, retour jusqu'aux façades ; entre les deux, le pied du beffroi est ouvert (relevé). La ligne est droite comme les façades dessinées."""
        self.fer = Maille({'position': 3, 'normal': 3, 'uv': 2}); u = 37.95
        for f, a, portail, b, g in ((45.2, -38.0, (-22.4, -18.8), 0.5, 43.4), (45.0, 21.3, (37.7, 41.3), 50.0, 45.0)):
            self.pan((f, a), (u, a)); self.pan((u, a), (u, portail[0])); self.pan((u, portail[0]), (u, portail[1]), True); self.pan((u, portail[1]), (u, b)); self.pan((u, b), (g, b))
        self.pan((51.0, -37.3), (45.2, -38.0)); self.pelouses()
        # le volume du beffroi arrêtait à un mètre devant ses creux et ses passages : il commence au nu dessiné, les arrêts ci-dessous font le reste
        t = next(q for q in self.solides if math.dist((q['x'], q['y']), (45.4, 9.5)) < 0.3 and q['hw'] > 4); t.update(x=45.8, y=9.5, hw=4.4, hh=4.8)
        # le pied du beffroi et les deux passages, fermés par une grille basse au nu des murs
        for a, b in (((43.45, 0.5), (43.45, 3.4)), ((43.45, 15.4), (43.45, 18.4))): self.pan(a, b, True)
        for a, b in (((43.5, 3.4), (43.5, 4.65)), ((43.5, 4.65), (41.4, 4.65)), ((41.4, 4.65), (41.4, 5.6)), ((41.4, 5.6), (40.3, 5.7)), ((40.35, 5.7), (40.4, 6.6)), ((40.4, 6.6), (41.35, 6.7)), ((41.35, 6.7), (41.35, 12.5)), ((41.35, 12.5), (40.3, 12.6)), ((40.3, 12.5), (40.3, 13.4)),
                     ((40.3, 13.4), (41.35, 13.5)), ((41.35, 13.5), (41.35, 14.35)), ((41.35, 14.35), (43.5, 14.4)), ((43.5, 14.4), (43.5, 15.4)), ((43.5, 18.4), (45.0, 18.5)), ((45.0, 18.5), (45.0, 21.3))): self.arret(a, b, 0.2, 6.0)

    # -------------------------------------------------------------- mobilier
    def guimard(self, F, solide, *_): OB.guimard(F, solide)

    def meubler_rue(self):
        for x, y in MATS + BORNES + SOCLES: self.prendre(x, y, 0.7)
        for y in np.arange(6.3, 12.4, 0.75): self.prendre(-16.0, float(y), 0.4)
        self.prendre(-9.4, 22.2, 1.5)                                              # la borne posée d'office au coin barrait la sortie des cars
        super().meubler_rue(); OB.stele(self); F = self.F; R = rue(F, self.solide, self.mobilier)
        for x, y in MATS: self.mat_noir(x, y)
        for x, y in BORNES: R.borne(x, y); self.ombre(x, y, 0.18, 0.18, 0.6, 0.6)
        self.chaine((-16.0, 6.3), (-16.0, 12.3))
        for x, y in SOCLES: F.bloc(x - 0.45, y - 0.7, x + 0.45, y + 0.7, 0, 0.42, (176, 170, 156), 'hsnoe'); self.solide(x, y, 0.45, 0.7, 'zone-borne', 0.42); self.ombre(x, y, 0.45, 0.7, 0.42, 0.6)
        for i, (x, y) in enumerate(AUTOCARS): autocar(Repere(F, x, y, -math.pi / 2, self.solide), *COULEURS_CAR[i % 3]); self.ombre(x, y, 1.27, 6.3, 3.5, 0.75)

    def mat_noir(self, x, y):
        """Mât de fonte noire de 13 m : pied mouluré, fût mince, grappe de petits projecteurs tournés vers les façades, deux crosses à lanterne en tête."""
        F, n = self.F, (30, 31, 33); F.prisme(x, y, 0.27, 0.2, 0, 0.9, 6, n); F.prisme(x, y, 0.12, 0.09, 0.9, 6.0, 5, n); F.prisme(x, y, 0.09, 0.055, 6.0, 12.6, 5, n)
        for s in (-1, 1): F.bloc(min(x, x + s * 1.1), y - 0.03, max(x, x + s * 1.1), y + 0.03, 12.5, 12.57, n, 'hbsn'); F.prisme(x + s * 1.1, y, 0.26, 0.1, 12.36, 12.6, 6, n); F.prisme(x + s * 1.1, y, 0.2, 0.2, 12.3, 12.36, 6, (226, 222, 204))
        for z, dx, dy in ((9.2, 0.42, 0.1), (9.2, -0.42, -0.1), (9.75, 0.12, 0.42), (9.75, -0.12, -0.42)):
            F.bloc(x + min(dx, 0) , y + min(dy, 0), x + max(dx, 0), y + max(dy, 0), z, z + 0.05, n, 'hb'); F.bloc(x + dx - 0.15, y + dy - 0.15, x + dx + 0.15, y + dy + 0.15, z - 0.06, z + 0.26, n, 'hbsnoe')
        self.solide(x, y, 0.22, 0.22, 'zone-reverbere', 12.6); self.mobilier.append(['reverbere', round(x, 2), round(y, 2), 0]); self.ombre(x, y, 0.1, 0.1, 12.6, 0.6)

    def chaine(self, a, b, z=0.5, fleche=0.24):
        """Chaîne de fonte pendue entre deux bornes : ruban en croix, la courbe en huit segments."""
        n = 8; P = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, z - fleche * 4 * i / n * (1 - i / n)) for i in range(n + 1)]; L = math.dist(a, b); m = (-(b[1] - a[1]) / L, (b[0] - a[0]) / L); e = 0.022
        for p, q in zip(P, P[1:]):
            for s in (1, -1): self.F.plan([(p[0], p[1], p[2] - e), (q[0], q[1], q[2] - e), (q[0], q[1], q[2] + e), (p[0], p[1], p[2] + e)], FER_C, (m[0] * s, m[1] * s, 0))
            self.F.plan([(p[0] - m[0] * e, p[1] - m[1] * e, p[2] + e), (q[0] - m[0] * e, q[1] - m[1] * e, q[2] + e), (q[0] + m[0] * e, q[1] + m[1] * e, q[2] + e), (p[0] + m[0] * e, p[1] + m[1] * e, p[2] + e)], FER_C, (0, 0, 1))
        self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, max(0.05, abs(b[0] - a[0]) / 2), max(0.05, abs(b[1] - a[1]) / 2 - 0.2), 'zone-borne', 0.5)

    # -------------------------------------------------------------- matières
    def matieres_place(self, mailles, textures, mats):
        """Les feuilles des platanes glissent dans la moitié haute de la nouvelle feuille, celles des blocs s'ajoutent au même maillage."""
        t = next(e for e in mailles if e['nom'] == 'tronc'); t['m'] = Maille(t['m'].attrs); fut(t['m'])
        H = next(e['m'] for e in mailles if e['nom'].endswith('-platanes')); H.a['uv'][1::2] = [v * 256 / H_F for v in H.a['uv'][1::2]]; n, G = H.n(), self.poser_feuilles; H.idx += [i + n for i in G.idx]
        for k, v in H.a.items(): v.extend(G.a[k])
        next(t for t in textures if t['nom'] == 'feuilles').update(h=H_F, data=feuille(), rep=1)
        mailles.append(dict(nom=self.nom + '-grille', mat='z-fer', m=self.fer)); textures.append(dict(nom='fer', l=COINS_FER[0], h=COINS_FER[1], c=4, data=feuille_fer(), rep=1, aniso=4, srgb=1)); mats.append(dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'}))
