"""Deux œuvres des jardins des Champs-Élysées (T575) : « Bouquet of Tulips », Jeff Koons, 2019, et « Salon », Alison Saar, 2024. ŒUVRES ENCORE
PROTÉGÉES, représentées sur décision du propriétaire du projet (docs/lieux/champs.md, T575) : redessinées ici par tubes, d'après des photos regardées,
sans fichier de tiers. Chacune tient dans une ligne `pieces` de la fiche (`tulipes`, `salon`) : ôter la ligne l'enlève du jeu.
Tout est sur `vcMetal`, la matière des ornements de la place ; la quatrième composante de la couleur choisit la classe. x devant, y à gauche, z en haut."""
import math

from zones_outils import Maille, SH, lin

MAT, BRONZE, OR, LAQUE = 0.0, 0.32, 1.0, 2.0             # part de métal ; 2 : laque (ni métal ni mat, une lueur de sa propre teinte)
norme = lambda v: [q / (math.sqrt(sum(k * k for k in v)) or 1.0) for q in v]
vect = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


class Tas:
    """Tubes à sommets partagés, normales lissées, une teinte et une matière par tube."""
    def __init__(self, pres): self.pres, self.P, self.C, self.T = pres, [], [], []

    def tube(self, S, coul, mat, n=8, fin=1, droit=None, bouts=(1, 1), forme=None):
        """`S` : (x, y, z, rayon le long de `droit`, rayon en travers[, ton]) ; `fin` : anneaux tirés entre deux sections ; `droit` : sens du premier rayon ;
        `forme(i, angle)` : facteur du rayon à l'anneau `i`. L'orientation glisse d'un anneau au suivant : pas de vrille."""
        S = [(*q[:5], q[5] if len(q) > 5 else 1.0) for q in S]; A = []; n = n if self.pres else max(3, round(n * 0.55)); fin = fin if self.pres else 1
        for i in range(len(S) - 1):
            a, b, c, d = S[max(i - 1, 0)], S[i], S[i + 1], S[min(i + 2, len(S) - 1)]
            for j in range(fin): t = j / fin; A.append([0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - 3 * c[q] + d[q] - a[q]) * t ** 3) for q in range(6)])
        A.append(list(S[-1])); M, k0, c0 = len(A), len(self.P), lin(coul); u = droit or (0.0, 1.0, 0.0)
        for i, q in enumerate(A):
            t = norme([A[min(i + 1, M - 1)][k] - A[max(i - 1, 0)][k] for k in range(3)]) if droit is None or i == 0 else t if math.dist(q[:3], A[i - 1][:3]) < 1e-6 else norme([A[min(i + 1, M - 1)][k] - A[max(i - 1, 0)][k] for k in range(3)])
            e = sum(u[k] * t[k] for k in range(3)); w = [u[k] - e * t[k] for k in range(3)]
            if sum(v * v for v in w) < 1e-3: w = vect(t, (0.0, 0.0, 1.0) if abs(t[2]) < 0.9 else (1.0, 0.0, 0.0))
            u = norme(w); v = vect(t, u)
            for j in range(n):
                th = 2 * math.pi * j / n; g = forme(i, th) if forme else 1.0; a, b = q[3] * g * math.cos(th), q[4] * g * math.sin(th)
                self.P.append([q[k] + u[k] * a + v[k] * b for k in range(3)]); self.C.append([*(z * q[5] for z in c0), mat])
        for i in range(M - 1):
            for j in range(n): a, b = k0 + i * n + j, k0 + i * n + (j + 1) % n; self.T += [(a, b, b + n), (a, b + n, a + n)]
        for s, i in ((0, 0), (1, M - 1)):
            if bouts[s]:
                k = len(self.P); self.P.append(list(A[i][:3])); self.C.append([*(z * A[i][5] for z in c0), mat])
                for j in range(n): a, b = k0 + i * n + j, k0 + i * n + (j + 1) % n; self.T.append((k, a, b) if s else (k, b, a))

    def tour(self, x, y, prof, coul, mat, n=12, bouts=(0, 1)):
        """Volume de révolution : [(rayon, z[, ton])]."""
        self.revolution((x, y, 0.0), (0.0, 0.0, 1.0), [(z, r, *t) for r, z, *t in prof], coul, mat, n, bouts)

    def revolution(self, o, d, prof, coul, mat, n, bouts=(0, 1), forme=None, cote=None):
        """Volume de révolution autour de `d`, à partir de `o` : [(avancée, rayon[, ton])] ; l'avancée peut revenir en arrière (creux d'un bout)."""
        n = n if self.pres else max(5, round(n * 0.6)); u = norme(vect(d, cote or ((0.0, 0.0, 1.0) if abs(d[2]) < 0.95 else (1.0, 0.0, 0.0)))); v = vect(d, u); k0, c0 = len(self.P), lin(coul)
        for i, (s, r, *t) in enumerate(prof):
            for j in range(n):
                th = 2 * math.pi * j / n; g = r * (forme(i, th) if forme else 1.0); self.P.append([o[k] + d[k] * s + (u[k] * math.cos(th) + v[k] * math.sin(th)) * g for k in range(3)]); self.C.append([*(z * (t[0] if t else 1.0) for z in c0), mat])
        for i in range(len(prof) - 1):
            for j in range(n): a, b = k0 + i * n + j, k0 + i * n + (j + 1) % n; self.T += [(a, b, b + n), (a, b + n, a + n)]
        for s, i in ((0, 0), (1, len(prof) - 1)):
            if bouts[s]: k = len(self.P); self.P.append([o[q] + d[q] * prof[i][0] for q in range(3)]); self.C.append(list(self.C[k0 + i * n])); self.T += [(k, k0 + i * n + j, k0 + i * n + (j + 1) % n) if s else (k, k0 + i * n + (j + 1) % n, k0 + i * n + j) for j in range(n)]

    def pave(self, c, e, coul, mat, faces='hsnoe', biais=0.0):
        """Boîte à arêtes vives, centre et demi-côtés ; `biais` : ce que le dessus rentre de chaque côté."""
        x, y, z = c; a, b, h = e; q = lambda i, j, k: (x + i * (a - biais * (k > 0)), y + j * (b - biais * (k > 0)), z + k * h)
        for f, P in (('h', ((-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1))), ('b', ((-1, 1, -1), (1, 1, -1), (1, -1, -1), (-1, -1, -1))), ('s', ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1))), ('n', ((1, 1, -1), (-1, 1, -1), (-1, 1, 1), (1, 1, 1))), ('e', ((1, -1, -1), (1, 1, -1), (1, 1, 1), (1, -1, 1))), ('o', ((-1, 1, -1), (-1, -1, -1), (-1, -1, 1), (-1, 1, 1)))):
            if f in faces: k = len(self.P); self.P += [list(q(*p)) for p in P]; self.C += [[*lin(coul), mat]] * 4; self.T += [(k, k + 1, k + 2), (k, k + 2, k + 3)]

    def tourner(self, k0, x, y, a):
        """Pose tout ce qui est écrit depuis le sommet `k0`, tourné de `a`, en (x, y)."""
        c, s = math.cos(a), math.sin(a); self.P[k0:] = [[x + p[0] * c - p[1] * s, y + p[0] * s + p[1] * c, p[2]] for p in self.P[k0:]]

    def modele(self, nom):
        N = [[0.0] * 3 for _ in self.P]; m = Maille(dict(position=3, normal=3, color=4))
        for a, b, c in self.T:
            A, B, C = self.P[a], self.P[b], self.P[c]; g = vect([B[i] - A[i] for i in range(3)], [C[i] - A[i] for i in range(3)])
            for v in (a, b, c): N[v] = [N[v][i] + g[i] for i in range(3)]
        for p, g, c in zip(self.P, N, self.C): g = norme(g); m.a['position'] += [p[0], p[2], -p[1]]; m.a['normal'] += [g[0], g[2], -g[1]]; m.a['color'] += c
        m.idx = [v for t in self.T for v in t]; return dict(nom=nom, mat='vcMetal', m=m, modele=True)


# ------------------------------------------------------------------------------------------------ Bouquet of Tulips
PEAU, ONGLE, CALCAIRE, DALLE = (196, 152, 118), (214, 172, 146), (232, 212, 172), (204, 180, 136)      # la dalle, vers le ciel, tirait au bleu
JAUNE, BLEU, CIEL, BLANC, ROUGE, ROSE, VERT, ORANGE = (252, 212, 26), (24, 98, 206), (92, 178, 232), (236, 234, 224), (204, 14, 42), (246, 150, 184), (30, 152, 66), (246, 116, 30)
# les onze fleurs : couleur, centre, sens de la fleur. L'avant-bras part de l'origine et penche vers x ; mesuré sur trois vues droites de l'œuvre
FLEURS = [(JAUNE, (3.0, -2.9, 10.9), (0.15, -0.6, 0.78)), (VERT, (0.9, -2.5, 9.7), (-0.35, -0.8, 0.5)), (ORANGE, (-0.9, -1.5, 9.9), (-0.65, -0.35, 0.68)), (ROUGE, (-1.35, -0.1, 8.6), (-0.9, -0.1, 0.4)),
          (JAUNE, (0.9, 0.35, 11.0), (-0.45, 0.1, 0.88)), (ROSE, (-0.2, 2.4, 9.3), (-0.6, 0.74, 0.32)), (ROUGE, (2.6, 2.5, 11.0), (-0.05, 0.42, 0.9)), (BLANC, (2.8, -0.25, 11.6), (0.02, -0.05, 1.0)),
          (BLEU, (4.75, 1.3, 10.9), (0.5, 0.42, 0.75)), (CIEL, (5.9, -0.7, 10.1), (0.88, -0.1, 0.46)), (BLANC, (5.4, -2.5, 8.9), (0.72, -0.66, 0.14))]
POING, SOCLE_T, DALLE_T = (3.0, 0.5), (1.15, 1.08, 2.2), (2.75, 2.2, 0.25)
LONG, GROS = 2.0, 0.84


def fleur(L, c, C, d):
    """Fleur en baudruche : un tonneau rebondi, creux où la tige entre, et l'autre bout rentré en trois plis."""
    d = norme(d); o = [C[k] - d[k] * LONG / 2 for k in range(3)]
    P = [(0.2, 0.13, 0.5), (0.0, 0.38, 0.9), (0.2, 0.74), (0.62, 0.84), (1.35, 0.83), (1.76, 0.71), (1.97, 0.47), (1.94, 0.3, 0.85), (1.62, 0.1, 0.45)] if L.pres else [(0.1, 0.3), (0.25, 0.76), (1.35, 0.83), (1.95, 0.45), (1.75, 0.12, 0.6)]
    m = len(P); L.revolution(o, d, P, c, LAQUE, 12, (0, 1), (lambda i, th: 1 + (0.36 if i == m - 2 else 0.13 if i == m - 3 else 0) * math.cos(3 * th)) if L.pres else None)
    return [o[k] + d[k] * 0.12 for k in range(3)], d


def tulipes(nom, pres):
    L = Tas(pres); a, b, h = DALLE_T; x, y = POING; nu = 8
    L.pave((-0.35, 0, h / 2), (a, b, h / 2), DALLE, MAT, biais=0.28)
    # le bloc : trois faces droites, la quatrième, dans le dos du bras, en pente
    A, B, H = SOCLE_T; k = len(L.P); L.pave((0, 0, H / 2 + 0.1), (A, B, H / 2 - 0.1), CALCAIRE, MAT)
    for p in L.P[k:]:
        if p[2] < 1 and p[0] < 0: p[0] -= 0.55
    # avant-bras, poignet, dos de la main
    L.tube([(0, 0, 2.1, 0.88, 0.76, 0.9), (0.34, 0, 3.4, 0.84, 0.72), (0.82, 0, 4.6, 0.72, 0.62), (1.2, -0.02, 5.35, 0.68, 0.56, 0.96), (1.68, -0.08, 6.1, 0.9, 0.58), (2.3, -0.2, 6.72, 1.02, 0.54), (2.95, -0.26, 6.98, 0.96, 0.44), (3.35, -0.24, 7.02, 0.78, 0.3)], PEAU, MAT, 12, 2, (1.0, 0, 0))
    # quatre doigts refermés sur les tiges, ongles côté y ; le pouce monte devant et se pose en haut
    for i, z in enumerate((7.66, 7.14, 6.63, 6.17)):
        q = (0.0, 0.07, 0.02, -0.14)[i]; r = (0.27, 0.285, 0.27, 0.235)[i]
        L.tube([(2.95 + q, -0.42, z, r * 0.8, r * 0.8, 0.95), (3.45 + q, -0.3, z + 0.02, r * 1.12, r * 1.12, 1.04), (3.83 + q, 0.12, z, r, r), (3.82 + q, 0.62, z - 0.03, r * 1.06, r * 1.06, 1.03), (3.45 + q, 1.02, z - 0.06, r * 0.94, r * 0.94), (2.95 + q, 1.13, z - 0.08, r, r * 0.95), (2.62 + q, 1.1, z - 0.09, r * 0.72, r * 0.6)], PEAU, MAT, nu, 2 if pres else 1)
        if pres: L.tube([(3.0 + q, 1.36, z - 0.05, 0.13, 0.05), (2.82 + q, 1.39, z - 0.07, 0.15, 0.05), (2.62 + q, 1.33, z - 0.08, 0.1, 0.05)], ONGLE, 0.18, 6, 1, (0, 0, 1.0))
    L.tube([(1.75, 0.2, 5.95, 0.42, 0.4, 0.95), (2.1, 0.66, 6.55, 0.42, 0.38), (2.42, 0.98, 7.2, 0.3, 0.3, 1.03), (2.85, 1.05, 7.72, 0.3, 0.27), (3.3, 0.92, 8.04, 0.27, 0.22), (3.58, 0.8, 8.14, 0.15, 0.13)], PEAU, MAT, 10, 2 if pres else 1)
    # tiges : du bout arrondi sous le poing, serrées dans la main, puis ouvertes vers chaque fleur
    for i, (c, C, d) in enumerate(FLEURS):
        p, d = fleur(L, c, C, d); t = i * 2.39996; e = 0.36 * math.sqrt((i + 0.5) / 11); ux, uy = C[0] - x, C[1] - y; l = math.hypot(ux, uy) or 1.0
        g = (x + 0.24 * ux / l + e * 0.5 * math.cos(t), y + 0.24 * uy / l + e * 0.5 * math.sin(t)); bas = (x - 0.3 - 0.62 * ux / l + 0.3 * math.cos(t), y - 0.5 * uy / l + 0.25 * math.sin(t), 3.95 + 0.7 * ((i * 5) % 11) / 11)
        Q0, Q3 = (*g, 8.0), p; k = 0.5 * math.dist(Q0, Q3); Q1 = (Q0[0] + 0.12 * ux / l * k, Q0[1] + 0.12 * uy / l * k, Q0[2] + 0.8 * k); Q2 = [Q3[j] - d[j] * k * 0.8 for j in range(3)]
        S = [(*[(1 - s) ** 3 * Q0[j] + 3 * s * (1 - s) ** 2 * Q1[j] + 3 * s * s * (1 - s) * Q2[j] + s ** 3 * Q3[j] for j in range(3)], 0.135, 0.135) for s in ((0, 0.25, 0.5, 0.75, 1) if pres else (0, 0.45, 1))]
        L.tube([(*bas, 0.07, 0.07), (bas[0], bas[1], bas[2] + 0.12, 0.14, 0.14), (*g, 6.6, 0.14, 0.14, 0.8), *S], c, LAQUE, 6, 1, bouts=(1, 0))
    return L.modele(nom)


def ombres_tulipes():
    """Ce que le bouquet jette au sol, déjà poussé par le soleil : chaque fleur, la main, le bras ; dans le repère de l'œuvre posée sans tour."""
    R = [(C, 0.9) for _, C, _ in FLEURS] + [((2.8, 0.4, 7.0), 1.15), ((1.6, 0, 5.9), 0.8), ((1.1, 0, 5.1), 0.75), ((0.7, 0, 4.2), 0.8), ((0.35, 0, 3.3), 0.85)]
    return [('p', [(x + SH[0] * z + r * math.cos(k * math.pi / 5), y + SH[1] * z + r * math.sin(k * math.pi / 5)) for k in range(10)], 0.72) for (x, y, z), r in R]


# ------------------------------------------------------------------------------------------------ Salon
BRUN, ROCHE, DORE = (112, 100, 92), (142, 132, 118), (240, 176, 60)
FEMME, RAYON = -2.9, 4.7                                 # la femme est assise au bord du cercle, tournée vers son centre ; rayon du sol de gravier
# les six sièges : dessin, place dans le cercle, demi-côté du solide
SIEGES = [('afrique', (-1.5, -2.9), 0.3), ('enfant', (0.35, -3.1), 0.2), ('tambour', (2.15, -1.7), 0.24), ('traite', (2.2, 1.35), 0.2), ('curule', (0.75, 2.95), 0.26), ('courbe', (-1.15, 3.05), 0.24)]


def femme(L):
    """Femme assise au dos droit, cheveux ras, robe à bretelles relevée aux genoux, pieds nus ; flamme d'or sur la paume gauche, rameau d'olivier en travers des cuisses."""
    n, B = 12, BRONZE; T = lambda S, k=8, fin=1, mat=B, c=BRUN, **o: L.tube(S, c, mat, k, fin, **o)
    T([(-0.02, 0, 0.4, 0.17, 0.21, 0.8), (-0.03, 0, 0.52, 0.16, 0.2), (-0.02, 0, 0.7, 0.105, 0.145, 0.96), (0.0, 0, 0.86, 0.12, 0.16), (0.015, 0, 0.98, 0.13, 0.175, 1.03), (0.0, 0, 1.09, 0.1, 0.2), (-0.005, 0, 1.14, 0.07, 0.13), (0.0, 0, 1.18, 0.05, 0.055, 0.88), (0.01, 0, 1.27, 0.047, 0.05, 0.9)], n, 2, droit=(1.0, 0, 0))
    for s in (-1, 1): T([(0.03, s * 0.07, 0.965, 0.1, 0.085), (0.1, s * 0.074, 0.95, 0.066, 0.064), (0.134, s * 0.076, 0.942, 0.034, 0.036, 1.04), (0.142, s * 0.076, 0.94, 0.008, 0.008, 1.04)], 8) if L.pres else None
    # tête : mâchoire, pommettes, crâne ; nez, lèvres, paupières ; calotte de cheveux
    T([(0.035, 0, 1.235, 0.045, 0.038, 0.9), (0.035, 0, 1.275, 0.074, 0.054), (0.028, 0, 1.33, 0.09, 0.068), (0.015, 0, 1.39, 0.098, 0.074), (0.0, 0, 1.44, 0.082, 0.064), (-0.005, 0, 1.468, 0.035, 0.03)], 12, 2 if L.pres else 1, droit=(1.0, 0, 0))
    if L.pres:
        T([(0.108, 0, 1.375, 0.012, 0.01), (0.13, 0, 1.335, 0.016, 0.018, 1.05), (0.108, 0, 1.318, 0.01, 0.014)], 6); T([(0.1, -0.028, 1.293, 0.006, 0.006), (0.115, 0, 1.294, 0.013, 0.012, 1.1), (0.1, 0.028, 1.293, 0.006, 0.006)], 5)
        T([(0.012, 0, 1.4, 0.1, 0.08, 0.62), (0.004, 0, 1.44, 0.09, 0.07, 0.62), (-0.004, 0, 1.475, 0.04, 0.035, 0.62)], 12, 1, droit=(1.0, 0, 0))
        for s in (-1, 1): T([(0.095, s * 0.018, 1.366, 0.008, 0.006), (0.099, s * 0.034, 1.368, 0.011, 0.008, 1.15), (0.08, s * 0.052, 1.364, 0.006, 0.005)], 5); T([(0.0, s * 0.076, 1.37, 0.02, 0.008), (0.0, s * 0.084, 1.34, 0.016, 0.008), (0.006, s * 0.074, 1.315, 0.008, 0.006)], 5)
    # robe : l'étoffe tendue sur les deux cuisses, ourlet relevé au milieu ; jambes, pieds nus
    T([(-0.12, 0, 0.47, 0.13, 0.2, 0.9), (0.08, 0, 0.51, 0.125, 0.225), (0.28, 0, 0.51, 0.105, 0.235), (0.43, 0, 0.485, 0.112, 0.235, 0.94), (0.42, 0, 0.485, 0.08, 0.2, 0.45)], 12, 1, droit=(0, 0, 1.0), forme=lambda i, th: 1 + (0.06 if i > 1 else 0.0) * math.cos(4 * th))
    for s in (-1, 1):
        T([(0.2, s * 0.12, 0.5, 0.075, 0.075), (0.43, s * 0.125, 0.495, 0.072, 0.07), (0.495, s * 0.125, 0.44, 0.062, 0.062), (0.485, s * 0.122, 0.3, 0.06, 0.054), (0.475, s * 0.118, 0.13, 0.036, 0.035), (0.475, s * 0.118, 0.05, 0.042, 0.036)], 8, 2 if L.pres else 1)
        T([(0.43, s * 0.118, 0.035, 0.034, 0.03), (0.53, s * 0.125, 0.04, 0.034, 0.042), (0.62, s * 0.13, 0.022, 0.02, 0.046), (0.655, s * 0.13, 0.016, 0.01, 0.03)], 7, droit=(0, 0, 1.0))
    # bras gauche plié, paume ouverte au ciel ; bras droit posé, qui tient le rameau
    T([(0, 0.13, 1.075, 0.06, 0.055), (0, 0.215, 1.05, 0.062, 0.058), (-0.01, 0.262, 0.92, 0.046, 0.044), (0.02, 0.3, 0.8, 0.044, 0.042), (0.12, 0.345, 0.83, 0.04, 0.038), (0.23, 0.365, 0.925, 0.027, 0.027), (0.275, 0.365, 0.955, 0.026, 0.04), (0.35, 0.36, 0.965, 0.012, 0.036)], 8, 2 if L.pres else 1)
    T([(0, -0.13, 1.075, 0.06, 0.055), (0, -0.215, 1.05, 0.062, 0.058), (-0.03, -0.275, 0.92, 0.046, 0.044), (-0.01, -0.3, 0.78, 0.043, 0.042), (0.09, -0.26, 0.69, 0.038, 0.038), (0.19, -0.2, 0.645, 0.028, 0.03), (0.26, -0.14, 0.635, 0.034, 0.045)], 8, 2 if L.pres else 1)
    if L.pres:
        for k in range(4): T([(0.31, 0.335 + 0.018 * k, 0.968, 0.009, 0.009), (0.365, 0.33 + 0.02 * k, 1.0 - 0.004 * k, 0.008, 0.008), (0.375, 0.33 + 0.02 * k, 1.04, 0.005, 0.005)], 4)
    T([(0.17, -0.34, 0.6, 0.012, 0.012), (0.2, -0.27, 0.635, 0.05, 0.04), (0.25, -0.1, 0.665, 0.062, 0.05), (0.3, 0.06, 0.65, 0.05, 0.042), (0.33, 0.2, 0.625, 0.022, 0.022), (0.35, 0.33, 0.61, 0.014, 0.014)], 7, 2, forme=lambda i, th: 1 + 0.28 * math.cos(3 * th + 1.9 * i))      # olives et feuilles
    T([(0.3, 0.352, 0.97, 0.024, 0.024, 0.9), (0.3, 0.352, 1.01, 0.05, 0.042), (0.296, 0.352, 1.06, 0.052, 0.042, 1.05), (0.306, 0.352, 1.12, 0.032, 0.028), (0.3, 0.352, 1.2, 0.006, 0.006, 1.1)], 8, 2, OR, DORE, forme=lambda i, th: 1 + 0.16 * math.cos(3 * th + 0.8 * i))


def siege(L, genre):
    """Un des six sièges de bronze, à sa taille, tourné vers x."""
    C, B = BRUN, BRONZE; T = lambda S, k=5, **o: L.tube(S, C, B, k, 1, **o); J = lambda x0, y0, z0, x1, y1, z1, r=0.018, r1=None: T([(x0, y0, z0, r, r), (x1, y1, z1, r1 or r, r1 or r)])
    if genre == 'afrique':                                                       # siège d'honneur : assise en berceau, fût ajouré, base plate
        L.pave((0, 0, 0.03), (0.15, 0.26, 0.03), C, B); L.pave((0, 0, 0.235), (0.09, 0.12, 0.175), C, B, 'snoe')
        T([(0, -0.36, 0.53, 0.15, 0.02), (0, -0.24, 0.46, 0.16, 0.03), (0, 0, 0.42, 0.165, 0.035), (0, 0.24, 0.46, 0.16, 0.03), (0, 0.36, 0.53, 0.15, 0.02)], 6, droit=(1.0, 0, 0))
    elif genre == 'tambour':                                                     # tabouret de jardin en tonneau
        L.tour(0, 0, [(0.19, 0.0), (0.2, 0.04), (0.245, 0.17), (0.25, 0.26), (0.215, 0.41), (0.195, 0.44), (0.18, 0.46, 1.1)], C, B, 14)
    elif genre == 'traite':                                                      # tabouret de traite, trois pieds écartés
        L.tour(0, 0, [(0.185, 0.405, 0.7), (0.2, 0.415), (0.2, 0.445), (0.18, 0.455, 1.1)], C, B, 12, (1, 1)); [J(0.11 * math.cos(a), 0.11 * math.sin(a), 0.41, 0.2 * math.cos(a), 0.2 * math.sin(a), 0, 0.024, 0.017) for a in (math.pi, math.pi / 3, -math.pi / 3)]
    elif genre == 'curule':                                                      # siège pliant à pieds en X
        L.pave((0, 0, 0.435), (0.21, 0.25, 0.028), C, B, 'hbsnoe')
        for y in (-0.21, 0.21):
            for s in (-1, 1): T([(s * 0.19, y, 0.41, 0.02, 0.02), (s * 0.05, y, 0.24, 0.02, 0.02), (-s * 0.1, y, 0.14, 0.02, 0.02), (-s * 0.19, y, 0, 0.018, 0.018)])
        J(0, -0.21, 0.19, 0, 0.21, 0.19)
    elif genre == 'enfant':                                                      # chaise d'enfant taillée à la main, dossier à barreaux
        L.pave((0, 0, 0.3), (0.155, 0.16, 0.018), C, B, 'hbsnoe')
        for y in (-0.15, 0.15): J(-0.15, y, 0, -0.17, y, 0.74, 0.02, 0.015); J(0.145, y, 0, 0.145, y, 0.31, 0.02); J(-0.15, y, 0.13, 0.145, y, 0.13, 0.012) if L.pres else None
        for z in (0.45, 0.56, 0.67): L.pave((-0.165, 0, z), (0.008, 0.14, 0.026), C, B, 'hbeo')
    else:                                                                        # chaise de bistrot en bois courbé
        L.tour(0, 0, [(0.195, 0.43, 0.7), (0.21, 0.44), (0.21, 0.46), (0.19, 0.468, 1.1)], C, B, 14, (1, 1))
        for y in (-0.15, 0.15): J(0.13, y, 0.44, 0.17, y * 1.15, 0, 0.017, 0.013)
        nh = 6 if L.pres else 3
        for g, h, k in ((0.17, 0.92, 5), (0.095, 0.8, 4)):                          # deux arceaux : le dossier, qui descend jusqu'aux pieds, et celui du dedans
            H = [(-0.17 - 0.1 * (z - 0.46), g * math.cos(t), z, 0.014, 0.014) for t in [math.pi * i / nh for i in range(nh + 1)] for z in [h - 0.16 + 0.16 * math.sin(t)]]
            T([(-0.17 if k == 4 else -0.23, g, 0.46 if k == 4 else 0, 0.013, 0.013), *([(-0.165, g, 0.46, 0.014, 0.014)] if k == 5 else []), *H, *([(-0.165, -g, 0.46, 0.014, 0.014)] if k == 5 else []), (-0.17 if k == 4 else -0.23, -g, 0.46 if k == 4 else 0, 0.013, 0.013)], 5)


ECH_FEMME, HAUT_ROCHE = 1.27, 0.55


def salon(nom, pres):
    L = Tas(pres); r = lambda i, th: 1 + 0.05 * math.sin(2.3 * th + 1.7 * i) + 0.04 * math.sin(5 * th + i) + 0.12 * math.cos(4 * th) * -1
    k = len(L.P); L.tube([(0, 0, 0.0, 0.42, 0.7, 0.75), (0, 0, 0.12, 0.47, 0.78, 0.9), (0.0, 0.02, 0.36, 0.46, 0.77), (0, 0.0, 0.5, 0.4, 0.7, 1.08), (0, 0, HAUT_ROCHE, 0.28, 0.56, 1.12)], ROCHE, MAT, 14, 1, (1.0, 0, 0), (0, 1), r); L.tourner(k, FEMME - 0.12, 0, 0)
    k = len(L.P); femme(L); L.P[k:] = [[v * ECH_FEMME for v in p] for p in L.P[k:]]; L.tourner(k, FEMME, 0, 0)
    # la bordure de pavés clairs, à fleur du gravier
    N, k, c = 32, len(L.P), [*lin((160, 142, 108)), MAT]
    for i in range(N):
        for r_ in (RAYON - 0.15, RAYON): a = 2 * math.pi * i / N; L.P.append([r_ * math.cos(a), r_ * math.sin(a), 0.025]); L.C.append(c)
    for i in range(N): a, b = k + 2 * i, k + 2 * ((i + 1) % N); L.T += [(a, a + 1, b + 1), (a, b + 1, b)]
    for g, (x, y), _ in SIEGES: k = len(L.P); siege(L, g); L.tourner(k, x, y, math.atan2(-y, -x))
    return L.modele(nom)
