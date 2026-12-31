"""Arbres, mobilier et vie du lieu `invalides` (T787, étape 4) : les ifs taillés du jardin nord et du parvis, un par point du relevé ; les
tilleuls des flancs du parvis ; plots, bancs et visiteurs. Choix et coûts : docs/details-invalides.md."""
import math

import numpy as np

import esplanade_decor as DE
from zones_outils import Maille, lin

HAUT_IF = 2.9                    # m : hauteur du modèle, sous les 3 m où le shader du bois étire un tronc
RAYON_IF = 1.12                  # m : son plus grand rayon, à l'estime sur la photo de la façade nord (largeur : trois quarts de la hauteur)
TON_IF = (74, 98, 46)
IF_SUD = 3.3                     # m : les ifs du parvis, sans hauteur au relevé (à l'estime, photo du Dôme)
NIVEAUX_IF = [['if-moyen', 13.0], ['if-loin', 34.0]]
COTE = 256                       # texels de la tuile de feuillage, répétée tous les mètres du modèle
# (hauteur, rayon) : un cône bombé, le pied rentré
PROFIL = {'if': (12, ((-0.02, 0.9), (0.1, 1.0), (0.34, 0.94), (0.58, 0.76), (0.79, 0.49), (0.93, 0.23), (1.0, 0.0))),
          'if-moyen': (8, ((-0.02, 0.97), (0.3, 0.98), (0.62, 0.74), (0.86, 0.38), (1.0, 0.0))), 'if-loin': (6, ((0.0, 1.02), (0.45, 0.93), (0.8, 0.5), (1.0, 0.0)))}
PLOT = (48, 47, 46)


def ifs():
    """Le même if de près, à mi-distance et de loin : (nom, maillage). Sombre au pied, clair en tête ; le feuillage est dans la tuile."""
    out = []
    for nom, (n, P) in PROFIL.items():
        m = Maille({'position': 3, 'normal': 3, 'color': 3}); c = lin(TON_IF); W = [2 * math.pi * i / n for i in range(n)]; rangs = []
        for k, (h, r) in enumerate(P):
            a, b = P[max(0, k - 1)], P[min(len(P) - 1, k + 1)]; dz, dr = (b[0] - a[0]) * HAUT_IF, (a[1] - b[1]) * RAYON_IF; q = math.hypot(dz, dr); ton = 0.5 + 0.5 * min(1.0, max(0.0, h) / 0.45) + 0.12 * h
            debut = len(m.a['position']) // 3
            for w in W if r else [0.0]:
                m.a['position'] += [r * RAYON_IF * math.cos(w), h * HAUT_IF, -r * RAYON_IF * math.sin(w)]
                m.a['normal'] += [dz / q * math.cos(w), dr / q, -dz / q * math.sin(w)] if r else [0.0, 1.0, 0.0]
                m.a['color'] += [v * ton for v in c]
            rangs.append(debut)
        for a, b, haut in [(rangs[k], rangs[k + 1], k == len(P) - 2) for k in range(len(P) - 1)]:
            for i in range(n):
                j = (i + 1) % n; m.idx += [a + i, a + j, b] if haut else [a + i, a + j, b + j, a + i, b + j, b + i]
        out.append((nom, m))
    return out


def feuillage():
    """Tuile d'un canal, raccordée : brins serrés et creux sombres d'un if taillé ; 128 = neutre."""
    r = np.random.RandomState(787); f = np.fft.fftfreq(COTE)[:, None] ** 2 + np.fft.fftfreq(COTE)[None, :] ** 2; f = np.sqrt(f) * COTE; out = np.zeros((COTE, COTE))
    for bas, haut, poids in ((7, 12, 0.25), (18, 34, 0.85), (48, 90, 0.7)):      # périodes par tuile : masses de 15 cm, touffes de 3 cm, brins de 1 cm
        b = np.fft.ifft2(np.fft.fft2(r.randn(COTE, COTE)) * ((f >= bas) & (f <= haut))).real; out += poids * b / b.std()
    out = np.tanh(out * 0.8 - 0.1); out -= out.mean()
    return np.clip(128 + out * 112, 0, 255).astype(np.uint8).tobytes()


def rentrer(x, y, ray, pelouses):
    """Le point ramené dans sa pelouse, à `ray` de la bordure : le relevé des ifs et celui des pelouses diffèrent d'un mètre. Inchangé s'il est loin de tout bord."""
    for _ in range(4):
        d, qx, qy, P = min(((math.dist((x, y), q), *q, P) for P in pelouses for q in [proche(x, y, *s) for s in zip(P, P[1:] + P[:1])]), key=lambda t: t[0])
        s = 1 if dedans(P, x, y) else -1
        if s * d >= ray or d > 2.5 or d < 1e-6: break
        k = (ray - s * d) / d * s; x, y = x + (x - qx) * k, y + (y - qy) * k
    return round(x, 2), round(y, 2)


def proche(x, y, a, b):
    ux, uy = b[0] - a[0], b[1] - a[1]; t = max(0.0, min(1.0, ((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy or 1))); return a[0] + ux * t, a[1] + uy * t


def dedans(P, x, y): return sum((a[1] > y) != (b[1] > y) and x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) for a, b in zip(P, P[1:] + P[:1])) % 2 == 1


def planter_ifs(B, pelouses):
    """Un if par point du relevé, au jardin nord (hauteurs 5 et 2 m du relevé, en alternance) et aux quatre coins des pelouses du parvis."""
    pris = []
    for a in sorted(B.d['arbres'], key=lambda a: (-float(a.get('haut') or a.get('height') or 0), a['p'][1], a['p'][0])):
        x, y = a['p']; nord = abs(x) < 92 and 43 < y < 141
        if not nord and not (abs(x) < 38 and 430 < y < 435): continue
        h = float(a.get('haut') or a.get('height') or 2.0) if nord else IF_SUD; ech = h / HAUT_IF; ray = RAYON_IF * ech; x, y = rentrer(x, y, ray + 0.35, pelouses)
        # deux points du relevé à moins de deux mètres : le bout commun de deux rangs, un seul if
        if any(math.dist((x, y), q[:2]) < max(1.6, 0.8 * (ray + q[2])) for q in pris): continue
        pris.append((x, y, ray)); B.poses.setdefault('if', []).extend([x, 0.0, -y, round((x * 7.3 + y * 5.1) % 6.283, 3), round(ech, 3)])
        B.solide(x, y, 0.92 * ray, 0.92 * ray, 'zone-if', round(h, 1)); B.prendre(x, y, ray)
        for k, z in ((0.72, 0.4), (0.4, 0.8)): B.ombre(x, y, k * ray, k * ray, z * h, 0.8)
    return pris


def meubler(B, pelouses, ifs):
    """À l'estime, faute de relevé : plots noirs au bord des pelouses de l'arrivée (photo de la façade nord), panneau d'accueil, huit bancs."""
    P = pelouses[0]; bord = P[2:10]
    for s in (1, -1):
        reste = 1.0
        for a, b in zip(bord, bord[1:]):
            L = math.dist(a, b); t = reste
            while t < L:
                x, y = a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L; nx, ny = (b[1] - a[1]) / L, -(b[0] - a[0]) / L; k = 0.3 if dedans(P, x + nx * 0.3, y + ny * 0.3) else -0.3; x, y = s * (x + nx * k), y + ny * k
                # jamais au pied d'un if : vu de l'allée, il lui faisait un tronc
                if any(math.dist((x, y), q[:2]) < q[2] + 0.75 for q in ifs) and t + 0.4 < L: t += 0.4; continue
                if B.ok(x, y, 0.1): B.Q.bloc(x - 0.07, y - 0.07, x + 0.07, y + 0.07, 0.0, 0.62, PLOT, 'hsnoe'); B.solide(x, y, 0.08, 0.08, 'zone-borne', 0.7); B.prendre(x, y, 0.1); B.ombre(x, y, 0.07, 0.07, 0.6, 0.6)
                t += 4.2
            reste = t - L
    B.Q.bloc(12.2, 125.2, 13.0, 125.4, 0.0, 2.1, PLOT); B.solide(12.6, 125.3, 0.4, 0.1, 'zone-panneau', 2.1); B.prendre(12.6, 125.3, 0.6); B.ombre(12.6, 125.3, 0.4, 0.1, 2.1, 0.7)
    for s in (1, -1):
        for x in (34.0, 58.0): B.banc_simple(s * x, 147.6, -math.pi / 2)
        for y in (437.5, 446.5): B.banc_simple(s * 11.6, y, math.pi if s > 0 else 0.0)


def visiteurs():
    """Gens debout, tournés vers ce qu'ils regardent : deux visites guidées, des photographes, des couples sous les galeries. Hors de l'axe et des arcades."""
    out = []; vers = lambda x, y, q: math.atan2(q[1] - y, q[0] - x)
    def groupe(cx, cy, cap, n, ray, pas):
        out.append((cx, cy, cap))
        for i in range(n): a = cap + (i - (n - 1) / 2) * pas; d = ray + 0.75 * (i % 2); x, y = cx + d * math.cos(a), cy + d * math.sin(a); out.append((x, y, vers(x, y, (cx, cy))))
    groupe(9.0, 226.0, -math.pi / 2 - 0.3, 9, 2.3, 0.34); groupe(-8.5, 434.0, math.pi / 2 + 0.2, 8, 2.2, 0.36)
    for x, y, q in ((-6.0, 131.0, (0, 150)), (-6.9, 131.8, (0, 150)), (6.6, 116.0, (0, 150)), (7.0, 137.0, (7.6, 135.9)), (7.6, 135.9, (7.0, 137.0)), (-3.2, 74.0, (0, 150)), (-4.0, 74.6, (0, 150)), (3.4, 92.0, (4.1, 91.4)), (4.1, 91.4, (3.4, 92.0)),
                    (-8.0, 243.0, (0, 270)), (-8.9, 242.2, (0, 270)), (-14.5, 206.0, (0, 270)), (-25.6, 199.0, (-29.2, 197.9)), (-25.4, 197.6, (-29.2, 197.9)), (14.0, 186.0, (13.1, 186.6)), (13.1, 186.6, (14.0, 186.0)), (21.5, 251.0, (0, 270)),
                    (34.9, 190.6, (30, 190.6)), (35.0, 208.4, (34.9, 209.5)), (34.9, 209.5, (35.0, 208.4)), (-34.9, 189.0, (-30, 189)), (-35.0, 236.0, (-35.0, 237.1)), (-35.0, 237.1, (-35.0, 236.0)), (2.3, 158.0, (2.2, 159.1)), (2.2, 159.1, (2.3, 158.0)),
                    (4.0, 441.0, (0, 408)), (4.9, 441.5, (0, 408)), (-3.0, 449.0, (0, 408)), (7.4, 421.0, (0, 408)), (8.3, 421.2, (0, 408)), (-24.0, 419.0, (0, 408)), (22.0, 420.0, (22.9, 420.7)), (22.9, 420.7, (22.0, 420.0))): out.append((x, y, vers(x, y, q)))
    return out


def rendre(B, mailles, textures, mats, copies):
    """Les copies à leurs niveaux de distance, sur le programme des troncs de la place ; la tuile de feuillage y prend la place de l'écorce."""
    mailles += [dict(nom=n, mat='z-if', m=m, modele=True) for n, m in ifs()]; textures.append(dict(nom='feuillage-if', l=COTE, h=COTE, c=1, data=feuillage(), rep=1, aniso=4)); mats.append(dict(nom='z-if', base='bois-arbre', tex={'uEcorce': 'feuillage-if'}))
    copies.append(dict(nom='ifs', modele='if', mat='z-if', niveaux=NIVEAUX_IF, poses=B.poses['if']))
    mailles += [dict(nom=k, mat='bois-arbre', m=m, modele=True) for k, m in DE.bois()]; copies.append(dict(nom='tilleuls', modele='tilleul', mat='bois-arbre', niveaux=DE.NIVEAUX, poses=B.poses['tilleul']))
