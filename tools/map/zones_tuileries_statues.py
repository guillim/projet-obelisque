"""Statues du jardin des Tuileries (T320, B638) : quatre figures drapées d'origine (aucune œuvre copiée), modelées par sections.

Une figure est faite de « tuyaux » : des sections elliptiques le long d'un chemin (jupe, torse et tête d'un seul tenant, bras, jambes,
pans d'étoffe), lissées entre les sections données, à sommets partagés : les normales sont moyennées, la lumière tourne sur les
volumes au lieu de marquer chaque pan. Les plis de l'étoffe sont dans la forme (le rayon ondule autour de la section) et dans la
teinte par sommet (creux plus sombres). Repère : x devant la figure, y à sa gauche, z en haut, en mètres d'une personne de 1,76 m ;
`ECHELLE` en fait des statues plus grandes que nature. Le matériau est le bois des arbres de la place, dont le relief d'écorce est
remplacé par `grain()` : il lit la position du modèle, sans coordonnées de texture.

Limite du matériau : au-dessus de 3 m dans son repère, un modèle du bois est étiré vers la couronne des arbres (`boisSousImage`,
client/src/decor/feuillage.ts). Les figures sont donc posées sur leur piédestal par la copie, et restent sous `HAUT_MAX`.
"""
import math

ECHELLE, HAUT_MAX = 1.16, 2.9
MARBRE, PLOMB, BRONZE = (0.70, 0.66, 0.58), (0.26, 0.29, 0.33), (0.10, 0.17, 0.13)


def _cr(a, b, c, d, t):
    return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3)


def _norme(v):
    n = math.sqrt(sum(q * q for q in v)) or 1.0
    return [q / n for q in v]


def _vect(a, b): return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]


class Lisse:
    """Maillage à sommets partagés. `tuyau` ajoute un volume ; `rendre` calcule les normales et donne les tableaux."""

    def __init__(self): self.P, self.C, self.T = [], [], []

    def tuyau(self, sections, n, fin=1, plis=0, phase=0.0, bouts=(True, True), bosse=None):
        """`sections` : (x, y, z, rayon devant, rayon de côté[, pli[, ton]]) le long du chemin ; `fin` : anneaux tirés entre deux
        sections ; `plis` : nombre de plis autour, d'amplitude `pli` (part du rayon) ; `bosse` : (angle, largeur, gain selon la
        part du chemin), un genou sous l'étoffe."""
        S = [tuple(s) + (0.0, 1.0)[len(s) - 5:] for s in sections]
        A = []
        for i in range(len(S) - 1):
            a, b, c, d = S[max(i - 1, 0)], S[i], S[i + 1], S[min(i + 2, len(S) - 1)]
            for j in range(fin): A.append([_cr(a[q], b[q], c[q], d[q], j / fin) for q in range(7)])
        A.append(list(S[-1]))
        base, M = len(self.P), len(A)
        for m, q in enumerate(A):
            t = _norme([A[min(m + 1, M - 1)][i] - A[max(m - 1, 0)][i] for i in range(3)])
            ref = (0.0, 1.0, 0.0) if abs(t[1]) < 0.9 else (0.0, 0.0, 1.0)
            k = sum(ref[i] * t[i] for i in range(3)); u = _norme([ref[i] - k * t[i] for i in range(3)]); f = _vect(u, t)
            rf, rl, pli, ton, s = max(q[3], 0.004), max(q[4], 0.004), q[5], q[6], m / (M - 1)
            for j in range(n):
                th = 2 * math.pi * j / n; onde = math.cos(plis * th + phase + 0.7 * s) if plis else 1.0; g = 1 + pli * onde
                if bosse:
                    e = (th - bosse[0] + math.pi) % (2 * math.pi) - math.pi; g += bosse[2](s) * math.exp(-(e / bosse[1]) ** 2)
                self.P.append([q[i] + f[i] * rf * g * math.cos(th) + u[i] * rl * g * math.sin(th) for i in range(3)])
                self.C.append(ton * (1 - 1.7 * pli * (1 - onde) / 2))
        for m in range(M - 1):
            for j in range(n):
                a = base + m * n + j; b = base + m * n + (j + 1) % n
                self.T += [(a, b, b + n), (a, b + n, a + n)]
        for fait, m, sens in ((bouts[0], 0, -1), (bouts[1], M - 1, 1)):
            if not fait: continue
            q = A[m]; t = _norme([A[min(m + 1, M - 1)][i] - A[max(m - 1, 0)][i] for i in range(3)])
            c = len(self.P); r = 0.4 * min(max(q[3], 0.004), max(q[4], 0.004))
            self.P.append([q[i] + sens * r * t[i] for i in range(3)]); self.C.append(q[6])
            for j in range(n):
                a = base + m * n + j; b = base + m * n + (j + 1) % n
                self.T.append((c, a, b) if sens > 0 else (c, b, a))

    def rendre(self, coul, ech=1.0, miroir=False):
        """(positions, normales, couleurs, index) dans le repère du rendu (x, z, −y), à l'échelle ; `miroir` : la figure retournée
        de gauche à droite. La teinte descend un peu vers le pied (salissures) et suit les tons des sections."""
        N = [[0.0, 0.0, 0.0] for _ in self.P]
        for a, b, c in self.T:
            A, B, C = self.P[a], self.P[b], self.P[c]; n = _vect([B[i] - A[i] for i in range(3)], [C[i] - A[i] for i in range(3)])
            for v in (a, b, c):
                for i in range(3): N[v][i] += n[i]
        sy = -1.0 if miroir else 1.0; haut = max(p[2] for p in self.P); pos, nor, col = [], [], []
        for p, n, t in zip(self.P, N, self.C):
            n = _norme(n); pos += [p[0] * ech, p[2] * ech, -p[1] * sy * ech]; nor += [n[0], n[2], -n[1] * sy]
            k = t * (0.88 + 0.12 * min(1.0, p[2] / (0.6 * haut))); col += [coul[0] * k, coul[1] * k * (0.985 + 0.015 * k), coul[2] * k * (0.95 + 0.05 * k)]
        idx = [v for a, b, c in self.T for v in ((a, c, b) if miroir else (a, b, c))]
        return pos, nor, col, idx


# ---------------------------------------------------------------------------------------------- parties du corps
# torse et tête d'un seul tenant, de la taille au sommet du crâne : (x, y, z, devant, côté, pli, ton)
TORSE = [(0.0, -0.02, 1.00, 0.120, 0.156, 0.02, 0.9), (0.0, -0.012, 1.10, 0.112, 0.146, 0.03, 0.95), (0.012, 0.0, 1.22, 0.132, 0.162, 0.02, 1.0),
         (0.02, 0.008, 1.32, 0.142, 0.170, 0.0, 1.0), (0.0, 0.012, 1.40, 0.112, 0.2, 0.0, 1.0), (-0.004, 0.012, 1.452, 0.078, 0.135, 0.0, 0.96),
         (0.0, 0.014, 1.495, 0.058, 0.062, 0.0, 0.86), (0.008, 0.016, 1.54, 0.055, 0.058, 0.0, 0.88), (0.022, 0.018, 1.59, 0.080, 0.066, 0.0, 0.97),
         (0.018, 0.02, 1.65, 0.100, 0.079, 0.0, 1.0), (0.0, 0.02, 1.705, 0.092, 0.075, 0.0, 0.97), (-0.012, 0.02, 1.745, 0.056, 0.05, 0.0, 0.94)]


def torse(L, dz=0.0, penche=0.0, sy=1.0, tete=(0.0, 0.0)):
    """`penche` : avancée du buste par mètre de hauteur ; `tete` : décalage de la tête (devant, côté)."""
    S = []
    for x, y, z, rf, rl, pli, ton in TORSE:
        h = 1.0 if z > 1.52 else 0.0
        S.append((x + penche * (z - 1.0) + h * tete[0], sy * y + h * tete[1], z + dz, rf, rl, pli, ton))
    L.tuyau(S, 10, 1, plis=7, phase=0.6)
    # chignon sur la nuque
    x, y, z = S[9][0], S[9][1], S[9][2]
    L.tuyau([(x - 0.075, y, z + 0.005, 0.03, 0.035, 0, 0.9), (x - 0.11, y, z + 0.0, 0.047, 0.05, 0, 0.92), (x - 0.145, y, z - 0.01, 0.028, 0.03, 0, 0.9)], 6)
    # le nez : sans lui la tête est un œuf
    L.tuyau([(x + 0.078, y, z + 0.004, 0.017, 0.015, 0, 0.97), (x + 0.114, y, z - 0.02, 0.015, 0.014, 0, 1.0), (x + 0.1, y, z - 0.04, 0.008, 0.012, 0, 0.9)], 4)
    return S[4]


def bras(L, pts, main=True):
    """De l'épaule à la main : (x, y, z) de l'épaule, du coude, du poignet et du bout des doigts."""
    r = (0.056, 0.047, 0.036, 0.022); e = pts[0]
    # l'épaule part du torse : sans ce premier anneau le bras est un tube posé à côté du corps
    S = [(e[0], e[1] * 0.68, e[2] + 0.012, 0.058, 0.058), tuple(e) + (r[0], r[0]), tuple(pts[1]) + (r[1], r[1]), tuple(pts[2]) + (r[2], r[2])]
    if main:
        w, e = pts[2], pts[3]; S += [tuple(w[i] + 0.55 * (e[i] - w[i]) for i in range(3)) + (0.022, 0.04), tuple(e) + (0.012, 0.022)]
    else: S.append(tuple(pts[3]) + (r[3], r[3]))
    L.tuyau(S, 6, 2)


def jambe(L, hanche, genou, cheville, bout):
    L.tuyau([tuple(hanche) + (0.078, 0.078), tuple(genou) + (0.056, 0.054), tuple((genou[i] + cheville[i]) / 2 + (0.0, 0.0, 0.02)[i] for i in range(3)) + (0.054, 0.048),
             tuple(cheville) + (0.036, 0.034)], 7, 2)
    pied(L, (cheville[0], cheville[1], cheville[2] - 0.035), bout)


def pied(L, talon, bout):
    m = tuple((talon[i] + bout[i]) / 2 for i in range(3))
    L.tuyau([tuple(talon) + (0.036, 0.04), m + (0.03, 0.046), tuple(bout) + (0.014, 0.03)], 6)


def terrasse(L, r=0.3):
    """La plinthe de la figure, arrondie, posée sur le piédestal."""
    L.tuyau([(0.02, 0, 0.0, r, r * 1.08, 0, 0.9), (0.02, 0, 0.035, r * 0.97, r * 1.05, 0, 0.95)], 10, 1, bouts=(False, True))


def jupe(L, sy=1.0, vent=0.0):
    """Robe longue, de l'ourlet à la taille : hanche du côté de la jambe d'appui, genou de l'autre jambe sous l'étoffe."""
    L.tuyau([(0.03 - vent, 0.0, 0.04, 0.205, 0.25, 0.11, 0.86), (0.035 - 0.6 * vent, 0.0, 0.30, 0.168, 0.21, 0.09, 0.93), (0.045, sy * 0.01, 0.54, 0.158, 0.19, 0.06, 1.0),
             (0.02, -sy * 0.015, 0.78, 0.155, 0.186, 0.04, 1.0), (0.0, -sy * 0.03, 0.95, 0.15, 0.186, 0.025, 1.0), (0.0, -sy * 0.02, 1.05, 0.124, 0.16, 0.02, 0.93)],
            14, 2, plis=9, phase=0.4, bosse=(sy * 0.7, 0.5, lambda s: 0.3 * math.exp(-((s - 0.5) / 0.16) ** 2)))


def pan(L, pts, large, plis=3):
    """Pan d'étoffe qui tombe ou qui vole : tuyau aplati le long de `pts`."""
    n = len(pts) - 1
    L.tuyau([tuple(p) + (0.028 + 0.012 * math.sin(math.pi * i / n), large * (0.55 + 0.45 * math.sin(math.pi * (i + 0.6) / (n + 1.2))), 0.16, 0.92) for i, p in enumerate(pts)], 8, 2, plis=plis, phase=1.0)


# ---------------------------------------------------------------------------------------------- les quatre figures
def drapee():
    """Debout, hanchée sur la jambe droite : le bras gauche replié vers l'épaule, un pan d'étoffe qui tombe du coude, le droit écarté."""
    L = Lisse(); terrasse(L); jupe(L); e = torse(L, tete=(0.0, -0.012))
    bras(L, [(e[0], -0.2, 1.40), (0.0, -0.245, 1.25), (0.05, -0.262, 1.08), (0.15, -0.235, 0.93)])
    bras(L, [(e[0], 0.215, 1.40), (0.03, 0.275, 1.26), (0.14, 0.25, 1.24), (0.2, 0.15, 1.37)])
    pan(L, [(0.05, 0.285, 1.25), (0.055, 0.305, 0.98), (0.05, 0.3, 0.7), (0.045, 0.29, 0.46)], 0.1)
    pied(L, (0.16, -0.09, 0.04), (0.27, -0.1, 0.045)); pied(L, (0.2, 0.1, 0.04), (0.31, 0.12, 0.045))
    return L


def a_la_coupe():
    """Debout, hanchée sur la jambe gauche : le bras droit levé tient une coupe, la tête la regarde, un manteau tombe dans le dos."""
    L = Lisse(); terrasse(L); jupe(L, -1.0); e = torse(L, sy=-1.0, tete=(-0.012, -0.02))
    bras(L, [(e[0], -0.2, 1.41), (0.05, -0.285, 1.52), (0.1, -0.3, 1.7), (0.13, -0.285, 1.86)])
    L.tuyau([(0.14, -0.285, 1.86, 0.022, 0.022), (0.14, -0.285, 1.9, 0.03, 0.03), (0.14, -0.285, 1.95, 0.085, 0.085), (0.14, -0.285, 1.965, 0.09, 0.09)], 8)
    bras(L, [(e[0], 0.215, 1.40), (-0.01, 0.262, 1.25), (0.05, 0.27, 1.09), (0.14, 0.23, 0.96)])
    pan(L, [(-0.13, 0.0, 1.42), (-0.175, 0.0, 1.08), (-0.2, 0.0, 0.62), (-0.21, 0.0, 0.2)], 0.24, 4)
    pied(L, (0.2, -0.1, 0.04), (0.31, -0.12, 0.045)); pied(L, (0.16, 0.09, 0.04), (0.27, 0.1, 0.045))
    return L


def assise():
    """Assise sur un rocher (cuit dans la pierre du jardin), penchée : le coude droit sur le genou, le menton dans la main."""
    L = Lisse()
    # l'étoffe des jambes : des pieds aux genoux, puis le long des cuisses jusqu'au siège
    L.tuyau([(0.37, 0, 0.03, 0.115, 0.215, 0.11, 0.86), (0.385, 0, 0.27, 0.1, 0.2, 0.08, 0.95), (0.37, 0, 0.47, 0.105, 0.195, 0.04, 1.0), (0.27, 0, 0.575, 0.1, 0.2, 0.03, 1.0),
             (0.08, 0, 0.585, 0.11, 0.205, 0.03, 0.97), (-0.06, 0, 0.6, 0.11, 0.19, 0.02, 0.9)], 12, 2, plis=7, phase=0.3)
    e = torse(L, dz=-0.42, penche=0.2, tete=(0.02, -0.01)); ex = e[0]
    bras(L, [(ex, -0.2, 0.98), (0.3, -0.16, 0.7), (0.25, -0.07, 0.95), (0.215, -0.02, 1.1)])
    bras(L, [(ex, 0.215, 0.98), (-0.02, 0.3, 0.8), (-0.1, 0.31, 0.6), (-0.13, 0.3, 0.49)])
    pied(L, (0.38, -0.1, 0.04), (0.49, -0.11, 0.045)); pied(L, (0.36, 0.1, 0.04), (0.47, 0.11, 0.045))
    return L


def coureuse():
    """En course, tunique courte : la jambe gauche en avant, la droite tendue derrière, un bras lancé, l'écharpe au vent."""
    L = Lisse(); terrasse(L, 0.27)
    jambe(L, (0.03, 0.09, 0.9), (0.21, 0.09, 0.52), (0.15, 0.09, 0.105), (0.27, 0.095, 0.045))
    jambe(L, (-0.03, -0.09, 0.9), (-0.1, -0.09, 0.5), (-0.33, -0.09, 0.17), (-0.36, -0.09, 0.04))
    L.tuyau([(-0.06, 0, 0.55, 0.2, 0.235, 0.13, 0.88), (0.0, 0, 0.72, 0.172, 0.2, 0.09, 0.97), (0.025, 0, 0.92, 0.15, 0.182, 0.035, 1.0), (0.04, 0, 1.05, 0.126, 0.158, 0.02, 0.93)],
            12, 2, plis=8, phase=0.9, bouts=(False, True))
    e = torse(L, penche=0.2, tete=(0.012, 0.0)); ex = e[0]
    bras(L, [(ex, -0.2, 1.40), (0.24, -0.25, 1.32), (0.4, -0.21, 1.43), (0.5, -0.19, 1.52)])
    bras(L, [(ex, 0.215, 1.40), (-0.1, 0.26, 1.26), (-0.27, 0.25, 1.2), (-0.37, 0.24, 1.15)])
    pan(L, [(0.0, 0.0, 1.44), (-0.26, 0.03, 1.52), (-0.5, 0.0, 1.43), (-0.7, -0.02, 1.5)], 0.11)
    return L


# figure : fabrique, miroir, matière ; piédestal (demi-côté, hauteur) ; cœur et appuis à pans cuits dans la pierre, toujours dessinés et
# plus minces que la figure, qui les couvre de près : (x, y, rayon bas, rayon haut, z bas, z haut, pans), en mètres de la figure
_DEBOUT = [(0.02, 0, 0.125, 0.1, 0.0, 0.98, 4), (0.0, 0, 0.08, 0.1, 0.98, 1.4, 4), (0.01, 0.005, 0.04, 0.036, 1.58, 1.72, 4)]
_COUPE = _DEBOUT[:2] + [(0.0, -0.036, 0.04, 0.036, 1.58, 1.72, 4)]
_COURSE = [(0.0, 0, 0.11, 0.1, 0.6, 1.0, 4), (0.04, 0, 0.07, 0.07, 1.0, 1.38, 4), (0.0, 0.0, 0.085, 0.07, 0.0, 0.58, 5)]
FIGURES = {
    'drapee': dict(fab=drapee, miroir=False, coul=MARBRE, pierre=(214, 208, 196), socle=(0.42, 1.5), coeur=_DEBOUT, haut=3.6),
    'coupe': dict(fab=a_la_coupe, miroir=False, coul=MARBRE, pierre=(214, 208, 196), socle=(0.42, 1.5), coeur=_COUPE, haut=3.9),
    'assise': dict(fab=assise, miroir=False, coul=MARBRE, pierre=(214, 208, 196), socle=(0.5, 1.25), haut=2.9,
                   coeur=[(-0.1, 0, 0.36, 0.25, 0.0, 0.5, 6), (0.03, 0, 0.075, 0.06, 0.56, 0.98, 4), (0.37, 0, 0.085, 0.07, 0.0, 0.46, 4)]),
    'coureuse': dict(fab=coureuse, miroir=False, coul=MARBRE, pierre=(214, 208, 196), socle=(0.42, 1.5), haut=3.6,
                     coeur=_COURSE),
    'drapee-plomb': dict(fab=drapee, miroir=True, coul=PLOMB, pierre=(128, 134, 142), socle=(0.42, 1.5), coeur=_DEBOUT, haut=3.6),
    'coureuse-bronze': dict(fab=coureuse, miroir=True, coul=BRONZE, pierre=(84, 108, 94), socle=(0.42, 1.5), haut=3.6,
                            coeur=_COURSE),
}


def verser(nom, m):
    """Remplit le modèle `m` (tableaux position, normal, color et index) de la figure `nom`."""
    f = FIGURES[nom]; pos, nor, col, idx = f['fab']().rendre(f['coul'], ECHELLE, f['miroir'])
    assert max(pos[1::3]) < HAUT_MAX, nom
    k = m.n(); m.a['position'] += pos; m.a['normal'] += nor; m.a['color'] += col; m.idx += [k + i for i in idx]


def grain(cote=256):
    """Grain de marbre, un canal, raccordé sur ses bords ; 128 = neutre, comme le relief d'écorce qu'il remplace : un nuage doux
    et quelques veines sombres. Sur le plomb et le bronze, les mêmes coulures."""
    out = bytearray(cote * cote)
    for j in range(cote):
        for i in range(cote):
            u, v = 2 * math.pi * i / cote, 2 * math.pi * j / cote
            nuage = math.sin(u + 1.7 * math.sin(v)) * math.cos(2 * v + 1.3 * math.sin(2 * u + 0.5)) + 0.5 * math.sin(3 * u - 2 * v + 2.0 * math.sin(v + 1.0))
            veine = abs(math.sin(2 * u + 1 * v + 1.6 * math.sin(2 * v + 0.6 * math.sin(3 * u)) + 0.4)); veine = max(0.0, 1 - veine / 0.09)
            fin = math.sin(11 * u + 3 * math.sin(7 * v)) * math.sin(13 * v + 2 * math.sin(5 * u))
            out[j * cote + i] = int(max(0, min(255, 131 + 7 * nuage + 3 * fin - 30 * veine * veine)))
    return bytes(out)
