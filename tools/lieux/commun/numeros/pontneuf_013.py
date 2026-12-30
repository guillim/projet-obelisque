"""13, place du Pont-Neuf (lieu `pontneuf`, T824) : le pavillon nord de la place Dauphine, à son angle. Vu sur les photos Panoramax du 1er juillet 2025, regardées
seulement (un échafaudage cache le bas du côté sud). Deux commerces, à l'ouest de gauche à droite : l'antiquaire, une fenêtre étroite, la taverne ; la taverne a une seconde arcade au sud.

Taverne Henry IV (clef `dauphine-3`, qui porte aussi le dessin du côté ouest, sans clef dans la fiche)
  police : « Taverne Henry IV » en anglaise gris sombre, chiffre romain droit, sur l'arc ; « CAFÉ » en grandes capitales crème à empattements sur la glace, « Commerce équitable » en anglaise dessous
  couleurs : pierre pâle, lambrequin gris-beige, bois brun très sombre, glaces noires, lettres crème
  forme en gros : deux arcades en plein cintre, un lambrequin festonné sous l'arc ; à l'ouest une porte à trois vantaux, au sud une grande glace sur soubassement plein
  enseigne sur la rue : aucune potence
  signes distinctifs : « CAFÉ / VINS / COCKTAILS » en blanc sur un vantail ; entre elle et l'antiquaire, une fenêtre étroite marquée « PETITE » (la suite est illisible : laissée en blanc)

Raphaël Bedos, antiquaire (dessiné avec la clef ci-dessus)
  police : le nom en petites capitales sombres sur le lambrequin (illisible mot à mot sur la photo : seul « …BEDOS » se lit)
  couleurs : store blanc, boiseries brunes, glace noire
  forme en gros : store en corbeille bombé sur toute l'arcade, une glace dessous
  enseigne sur la rue : aucune autre que le store
  signes distinctifs : la corbeille blanche à lambrequin festonné"""
import math

from devantures_outils import PLUME, Panneau
import boutiques_boulevard as BL
from zones_outils import VERS_SOLEIL

LIEU = 'pontneuf'

PIERRE, TRAIT = (198, 192, 168), (150, 143, 122)
TOILE, ENCRE, BOIS, BOIS2, GLACE, CREME, BLANC = (190, 186, 170), (44, 40, 38), (52, 34, 26), (78, 54, 40), (32, 31, 28), (232, 222, 192), (236, 236, 230)
NO_SO = (0.4, 10.7)                        # du coin sud-ouest au coin nord-ouest du pavillon (`masses[0].poly` de la fiche) : le côté ouest
BOISERIE = (104, 74, 50)
R_ARC, R_INT, FOND = 1.3, 0.93, -0.36      # arc de la fiche (demi-largeur 1,3), bord bas du lambrequin, retrait du fond (les baies ordinaires sont à -0,38 et -0,43)


def _p(*q): return list(q)


# anglaise et capitales à empattements, à nous, en plus de `PLUME` : (avance, chemins), capitales de 1 de haut, bas de casse de 0,55
ANGLAISE = {**PLUME,
    ' ': (0.3, []),
    'H': (0.86, [_p((0.02, 0.8), (0.12, 0.98), (0.24, 0.9), (0.16, 0.45), (0.04, 0.02)), _p((0.7, 1.0), (0.62, 0.55), (0.54, 0.1), (0.62, 0.02), (0.78, 0.14)), _p((0.12, 0.47), (0.36, 0.55), (0.64, 0.52))]),
    'C': (0.78, [_p((0.66, 0.84), (0.55, 0.98), (0.34, 0.97), (0.14, 0.76), (0.05, 0.4), (0.14, 0.1), (0.34, 0.0), (0.54, 0.06), (0.68, 0.24))]),
    'T': (0.66, [_p((0.0, 0.76), (0.1, 0.96), (0.36, 0.93), (0.6, 0.93), (0.74, 1.04)), _p((0.44, 0.93), (0.38, 0.5), (0.3, 0.14), (0.16, 0.01), (0.04, 0.08))]),
    'I': (0.38, [_p((0.2, 0.02), (0.2, 0.98)), _p((0.06, 0.0), (0.34, 0.0)), _p((0.06, 1.0), (0.34, 1.0))]),
    'V': (0.66, [_p((0.06, 1.0), (0.32, 0.0)), _p((0.32, 0.0), (0.58, 1.0)), _p((0.0, 1.0), (0.18, 1.0)), _p((0.46, 1.0), (0.66, 1.0))]),
    'a': (0.52, [_p((0.4, 0.45), (0.28, 0.55), (0.1, 0.45), (0.04, 0.2), (0.12, 0.02), (0.26, 0.08), (0.38, 0.3), (0.42, 0.53)), _p((0.42, 0.53), (0.37, 0.2), (0.39, 0.03), (0.52, 0.12))]),
    'b': (0.46, [_p((0.04, 0.2), (0.22, 0.6), (0.28, 0.94), (0.18, 0.96), (0.1, 0.6), (0.06, 0.05), (0.22, 0.02), (0.36, 0.18), (0.3, 0.36), (0.14, 0.3))]),
    'c': (0.42, [_p((0.36, 0.45), (0.26, 0.54), (0.1, 0.44), (0.04, 0.2), (0.12, 0.02), (0.28, 0.02), (0.42, 0.15))]),
    'e': (0.44, [_p((0.04, 0.2), (0.22, 0.25), (0.35, 0.42), (0.27, 0.54), (0.12, 0.46), (0.04, 0.22), (0.12, 0.03), (0.28, 0.02), (0.44, 0.15))]),
    'é': (0.44, [_p((0.04, 0.2), (0.22, 0.25), (0.35, 0.42), (0.27, 0.54), (0.12, 0.46), (0.04, 0.22), (0.12, 0.03), (0.28, 0.02), (0.44, 0.15)), _p((0.18, 0.68), (0.34, 0.85))]),
    'i': (0.28, [_p((0.04, 0.3), (0.16, 0.54), (0.1, 0.2), (0.12, 0.03), (0.28, 0.14)), _p((0.19, 0.72), (0.2, 0.76))]),
    'l': (0.3, [_p((0.0, 0.2), (0.18, 0.55), (0.26, 0.92), (0.18, 0.98), (0.1, 0.7), (0.08, 0.2), (0.12, 0.02), (0.3, 0.14))]),
    'm': (0.72, [_p((0.0, 0.4), (0.1, 0.54), (0.13, 0.4), (0.06, 0.02)), _p((0.09, 0.28), (0.22, 0.52), (0.32, 0.46), (0.28, 0.02)), _p((0.31, 0.28), (0.46, 0.53), (0.56, 0.46), (0.5, 0.1), (0.56, 0.02), (0.72, 0.14))]),
    'n': (0.52, [_p((0.0, 0.4), (0.1, 0.54), (0.13, 0.4), (0.06, 0.02)), _p((0.09, 0.28), (0.24, 0.52), (0.37, 0.48), (0.33, 0.1), (0.39, 0.02), (0.52, 0.13))]),
    'o': (0.42, [_p((0.24, 0.54), (0.08, 0.42), (0.04, 0.18), (0.14, 0.02), (0.3, 0.1), (0.36, 0.34), (0.24, 0.54), (0.42, 0.46))]),
    'q': (0.48, [_p((0.4, 0.46), (0.26, 0.55), (0.08, 0.4), (0.06, 0.14), (0.2, 0.06), (0.36, 0.28), (0.42, 0.53)), _p((0.42, 0.53), (0.32, 0.0), (0.26, -0.3))]),
    'r': (0.44, [_p((0.0, 0.1), (0.12, 0.54), (0.16, 0.46), (0.34, 0.52), (0.3, 0.3), (0.28, 0.08), (0.34, 0.02), (0.46, 0.12))]),
    't': (0.34, [_p((0.04, 0.3), (0.2, 0.8), (0.1, 0.25), (0.11, 0.03), (0.3, 0.13)), _p((0.04, 0.54), (0.32, 0.56))]),
    'u': (0.52, [_p((0.02, 0.4), (0.14, 0.53), (0.08, 0.14), (0.14, 0.01), (0.28, 0.1), (0.4, 0.53)), _p((0.4, 0.53), (0.33, 0.14), (0.37, 0.02), (0.52, 0.13))]),
    'v': (0.48, [_p((0.0, 0.42), (0.1, 0.54), (0.15, 0.4), (0.13, 0.04), (0.24, 0.07), (0.36, 0.28), (0.4, 0.53), (0.42, 0.42), (0.5, 0.42))]),
    'y': (0.5, [_p((0.02, 0.42), (0.12, 0.54), (0.14, 0.4), (0.09, 0.12), (0.17, 0.02), (0.3, 0.14), (0.4, 0.52)), _p((0.4, 0.52), (0.33, 0.08), (0.22, -0.26), (0.08, -0.28), (0.12, -0.14), (0.3, -0.04), (0.5, 0.12))])}
# capitales droites à empattements : « CAFÉ », les petites lignes
ROMAINES = {
    'A': (0.86, [_p((0.08, 0.0), (0.42, 1.0)), _p((0.42, 1.0), (0.78, 0.0)), _p((0.22, 0.34), (0.62, 0.34)), _p((0.0, 0.0), (0.2, 0.0)), _p((0.66, 0.0), (0.86, 0.0))]),
    'C': ANGLAISE['C'], 'I': ANGLAISE['I'], 'V': ANGLAISE['V'],
    'F': (0.64, [_p((0.12, 0.0), (0.12, 1.0)), _p((0.02, 1.0), (0.58, 1.0)), _p((0.58, 1.0), (0.6, 0.8)), _p((0.12, 0.52), (0.44, 0.52)), _p((0.0, 0.0), (0.28, 0.0))]),
    'É': (0.68, [_p((0.12, 0.0), (0.12, 1.0)), _p((0.02, 1.0), (0.58, 1.0)), _p((0.12, 0.52), (0.44, 0.52)), _p((0.02, 0.0), (0.6, 0.0)), _p((0.58, 1.0), (0.6, 0.82)), _p((0.6, 0.0), (0.62, 0.2)), _p((0.26, 1.14), (0.46, 1.3))])}


# romaines italiques au trait fin, empattements compris : le bandeau de la taverne
FINES = {' ': (0.3, []),
    'T': (0.72, [_p((0.0, 0.84), (0.03, 1.0), (0.66, 1.0), (0.69, 0.84)), _p((0.345, 1.0), (0.345, 0.0)), _p((0.23, 0.0), (0.46, 0.0))]),
    'H': (0.86, [_p((0.12, 0.0), (0.12, 1.0)), _p((0.72, 0.0), (0.72, 1.0)), _p((0.12, 0.52), (0.72, 0.52)), _p((0.01, 1.0), (0.23, 1.0)), _p((0.61, 1.0), (0.83, 1.0)), _p((0.01, 0.0), (0.23, 0.0)), _p((0.61, 0.0), (0.83, 0.0))]),
    'I': (0.34, [_p((0.17, 0.0), (0.17, 1.0)), _p((0.05, 1.0), (0.29, 1.0)), _p((0.05, 0.0), (0.29, 0.0))]),
    'V': ROMAINES['V'],
    'a': (0.5, [_p((0.07, 0.5), (0.2, 0.6), (0.36, 0.56), (0.39, 0.42), (0.39, 0.04), (0.5, 0.06)), _p((0.39, 0.34), (0.16, 0.3), (0.05, 0.16), (0.11, 0.02), (0.25, 0.01), (0.39, 0.13))]),
    'v': (0.48, [_p((0.04, 0.6), (0.24, 0.0), (0.44, 0.6)), _p((0.0, 0.6), (0.13, 0.6)), _p((0.35, 0.6), (0.48, 0.6))]),
    'e': (0.46, [_p((0.05, 0.32), (0.41, 0.32), (0.37, 0.53), (0.23, 0.61), (0.09, 0.51), (0.04, 0.29), (0.1, 0.08), (0.25, 0.0), (0.42, 0.1))]),
    'r': (0.4, [_p((0.1, 0.0), (0.1, 0.6)), _p((0.1, 0.4), (0.24, 0.59), (0.37, 0.56)), _p((0.0, 0.6), (0.1, 0.6)), _p((0.0, 0.0), (0.22, 0.0))]),
    'n': (0.56, [_p((0.1, 0.0), (0.1, 0.6)), _p((0.1, 0.42), (0.27, 0.6), (0.42, 0.55), (0.45, 0.38), (0.45, 0.0)), _p((0.0, 0.6), (0.1, 0.6)), _p((0.0, 0.0), (0.2, 0.0)), _p((0.36, 0.0), (0.55, 0.0))]),
    'y': (0.48, [_p((0.04, 0.6), (0.25, 0.03)), _p((0.44, 0.6), (0.19, -0.19), (0.12, -0.27), (0.03, -0.23)), _p((0.0, 0.6), (0.13, 0.6)), _p((0.35, 0.6), (0.48, 0.6))])}


def fin(t, x0, x1, z, h, texte, c, e, pente, alphabet=FINES):
    """`texte` de `x0` à `x1` au trait fin et égal, penché : des lignes brisées, sans courbe de plume."""
    k = (x1 - x0) / sum(alphabet[q][0] for q in texte); x = x0
    for q in texte:
        for Q in alphabet[q][1]: t.d.line([t.P(x + a * k + pente * b * h, z + b * h) for a, b in Q], fill=c, width=max(1, round(e * t.k)), joint='curve')
        x += alphabet[q][0] * k


def mot(t, m, z, h, texte, c, larg=None, e=0.12, alphabet=ANGLAISE, pente=0.13):
    """`texte` centré en `m`, sans étirement (sauf `larg` imposée)."""
    l = larg or sum(alphabet[q][0] for q in texte) * h; t.plume(m - l / 2, m + l / 2, z, h, texte, c, e, pente, alphabet)


def images():
    r = {}
    # le lambrequin, déroulé le long de l'arc (rayon moyen 1,11 m) : toile gris-beige, galon, nom, festons sur le bois sombre
    l = math.pi * 1.115; t = Panneau(l, R_ARC - R_INT, 150, TOILE); t.rect(0, 0.345, l, 0.37, (150, 146, 132))
    for k in range(17): x = (k + 0.5) * l / 17; t.d.ellipse([*t.P(x - l / 36, 0.02), *t.P(x + l / 36, -0.05)], fill=BOIS)
    for k in range(18): x = k * l / 17; t.d.ellipse([*t.P(x - 0.05, 0.045), *t.P(x + 0.05, -0.045)], fill=BOIS)
    fin(t, l / 2 - 0.9, l / 2 + 0.86, 0.11, 0.2, 'Taverne Henry IV', ENCRE, 0.024, 0.24); r['pontneuf013-arc'] = t.fini()
    # la pierre autour de l'arc du sud (3,2 × 3,6 m), à refends
    p = Panneau(3.2, 3.6, 40, PIERRE)
    for k in range(1, 7): p.rect(0, k * 0.52, 3.2, k * 0.52 + 0.035, TRAIT)
    r['pontneuf013-pierre'] = p.fini()
    # côté ouest : la porte de la taverne (2,6 × 2,3 m), trois vantaux
    d = Panneau(2.6, 2.3, 96, BOIS)
    for a, b in ((0.1, 0.8), (0.92, 1.68), (1.8, 2.5)):
        d.rect(a, 0.62, b, 2.12, GLACE); d.rect(a + 0.05, 0.1, b - 0.05, 0.5, BOIS2); d.rect(a + 0.09, 0.14, b - 0.09, 0.46, BOIS); d.d.line([d.P(a + 0.06, 0.9), d.P(a + 0.3, 2.06)], fill=(52, 60, 66), width=round(0.07 * d.k))
    d.rect(0, 2.2, 2.6, 2.3, BOIS2); d.rect(1.74, 1.05, 1.78, 1.35, (196, 164, 92))
    mot(d, 2.15, 1.58, 0.12, 'CAFÉ', CREME, None, 0.16, ROMAINES, 0.0); d.baton(2.01, 2.29, 1.43, 0.1, 'VINS', CREME, 0.16, 0.0, 0.3); d.baton(1.9, 2.4, 1.31, 0.075, 'COCKTAILS', CREME, 0.16, 0.0, 0.3)
    d.d.ellipse([*d.P(0.32, 1.67), *d.P(0.58, 1.41)], outline=CREME, width=round(0.022 * d.k)); d.rect(0.39, 1.52, 0.51, 1.56, CREME)
    r['pontneuf013-porte'] = d.fini()
    # côté sud : la grande glace « CAFÉ » sur son soubassement plein
    v = Panneau(2.6, 2.3, 110, BOIS); v.rect(0.16, 0.82, 2.44, 2.14, GLACE); v.rect(0.2, 0.12, 2.4, 0.66, BOIS2); v.rect(0.26, 0.17, 2.34, 0.61, BOIS); v.rect(0, 2.2, 2.6, 2.3, BOIS2)
    v.d.line([v.P(0.3, 0.95), v.P(0.65, 2.1)], fill=(48, 56, 62), width=round(0.1 * v.k))
    mot(v, 1.3, 1.45, 0.44, 'CAFÉ', CREME, 1.56, 0.16, ROMAINES, 0.0); mot(v, 1.3, 1.08, 0.2, 'Commerce équitable', CREME, 1.8, 0.15)
    r['pontneuf013-cafe'] = v.fini()
    # les impostes cintrées : petits bois, partagés par les deux arcades
    i = Panneau(2.6, 1.3, 70, (44, 54, 60))
    for x in (0.65, 1.3, 1.95): i.rect(x - 0.045, 0, x + 0.045, 1.3, BOISERIE)
    i.rect(0, 0.44, 2.6, 0.53, BOISERIE); r['pontneuf013-imposte'] = i.fini()
    # la fenêtre étroite (0,85 × 2,0 m)
    f = Panneau(0.85, 2.0, 120, BOIS); f.rect(0.07, 0.75, 0.78, 1.93, GLACE); f.rect(0.1, 0.1, 0.75, 0.62, BOIS2)
    f.baton(0.12, 0.73, 1.52, 0.17, 'PETITE', CREME, 0.17, 0.0, 0.3); f.rect(0.2, 1.33, 0.65, 1.39, (150, 144, 126)); r['pontneuf013-petite'] = f.fini()
    # l'antiquaire : toile de la corbeille (ombrée vers le bas), son lambrequin au nom, sa glace
    w = Panneau(0.4, 1.0, 40, BLANC)
    for k in range(10): g = 196 + 4 * k; w.rect(0, k / 10, 0.4, (k + 1) / 10, (g, g, g - 5))
    r['pontneuf013-toile'] = w.fini()
    b = Panneau(3.3, 0.3, 120, (198, 198, 193))
    for k in range(20): b.d.ellipse([*b.P(k * 0.165 + 0.005, 0.07), *b.P(k * 0.165 + 0.16, -0.07)], fill=(186, 186, 181))
    b.baton(0.4, 2.2, 0.085, 0.15, 'RAPHAEL BEDOS', ENCRE, 0.17, 0.0, 0.45); b.rect(1.135, 0.25, 1.157, 0.272, ENCRE); b.rect(1.177, 0.25, 1.199, 0.272, ENCRE)
    r['pontneuf013-bedos'] = b.fini()
    g = Panneau(2.6, 2.3, 48, BOISERIE); g.rect(0.22, 0.55, 1.62, 2.2, GLACE); g.rect(1.78, 0.12, 2.42, 2.2, GLACE); g.rect(0.22, 0.1, 1.62, 0.44, (80, 54, 36)); g.rect(0.3, 0.16, 1.54, 0.38, (122, 88, 60))
    for a, z in ((0.3, 0.75), (1.82, 0.9)): g.d.line([g.P(a, z), g.P(a + 0.35, z + 1.2)], fill=(52, 60, 66), width=round(0.09 * g.k))
    r['pontneuf013-antiquaire'] = g.fini()
    return r


def poly(F, Q, nom, l, h, u0=0.0, z0=0.0):
    """Un quadrilatère [(s, d, z)] (bas gauche, bas droit, haut droit, haut gauche) sur la plaque `nom` de `l` × `h` m, posée à plat : `u0`, `z0` son coin bas gauche."""
    a, b, c, e = F.R.uv(nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(*p) for p in Q], (*F.jour, 0), None, uv=[(a + (b - a) * min(1, max(0, (s - u0) / l)), c + (e - c) * min(1, max(0, (z - z0) / h))) for s, _, z in Q])


def pt(m, r, z, i, n): t = math.pi * (1 - i / n); return (m + r * math.cos(t), z + r * math.sin(t))


def lambrequin(F, m, zs, d, n=10):
    """La toile festonnée qui suit l'arc, le nom déroulé dessus, et ses deux retombées."""
    a, b, c, e = F.R.uv('pontneuf013-arc', 0, 1, 0, 1)
    for i in range(n):
        Q = [pt(m, R_INT, zs, i, n), pt(m, R_INT, zs, i + 1, n), pt(m, R_ARC, zs, i + 1, n), pt(m, R_ARC, zs, i, n)]; u, v = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        F.E._verser(F.E.rasant, [F.q(s, d, z) for s, z in Q], (*F.jour, 0), None, uv=[(u, c), (v, c), (v, e), (u, e)])
    for x in (m - R_ARC, m + R_ARC - 0.16): poly(F, [(x, d, zs - 0.45), (x + 0.16, d, zs - 0.45), (x + 0.16, d, zs), (x, d, zs)], 'pontneuf013-arc', 3.5, 0.37, x - 0.05, zs - 0.45)


def imposte(F, m, zs, d, n=8):
    for i in range(n):
        (x0, z0), (x1, z1) = pt(m, R_ARC, zs, i, n), pt(m, R_ARC, zs, i + 1, n)
        poly(F, [(x0, d, zs), (x1, d, zs), (x1, d, z1), (x0, d, z0)], 'pontneuf013-imposte', 2.6, 1.3, m - 1.3, zs)


def fond(F, nom, m, z0, z1, d, l=R_ARC):
    poly(F, [(m - l, d, z0), (m + l, d, z0), (m + l, d, z1), (m - l, d, z1)], nom, 2 * l, z1 - z0, m - l, z0)


def corbeille(F, m, zb=2.1, R=1.38, D=0.75, H=1.42, n=8):
    """Le store en corbeille : une coupole de toile blanche, son lambrequin festonné au nom."""
    P = lambda i, j: (m - R * math.cos(math.pi * i / n), D * math.sin(math.pi * i / n) * math.cos(math.pi / 2 * j / 3) + 0.08, zb + H * math.sin(math.pi * i / n) * math.sin(math.pi / 2 * j / 3))
    for i in range(n):
        for j in range(3): poly(F, [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 'pontneuf013-toile', 0.4, H, m - 0.2, zb)
    a, b, c, e = F.R.uv('pontneuf013-bedos', 0, 1, 0, 1)
    U = [0.0, 0.07, 0.17, 0.33, 0.5, 0.67, 0.83, 0.93, 1.0]          # à longueur d'arc égale : les bouts, vus de biais, prennent peu de la plaque
    for i in range(n):
        (s0, d0, _), (s1, d1, _) = P(i, 0), P(i + 1, 0); u, v = a + (b - a) * U[i], a + (b - a) * U[i + 1]
        F.E._verser(F.E.rasant, [F.q(s0, d0, zb - 0.3), F.q(s1, d1, zb - 0.3), F.q(s1, d1, zb), F.q(s0, d0, zb)], (*F.jour, 0), None, uv=[(u, c), (v, c), (v, e), (u, e)])


def ouest(S):
    """Le côté ouest, devant les arcades ordinaires de la fiche, à partir du front sud `S`."""
    a, b = (S.a[0] + NO_SO[0], S.a[1] + NO_SO[1]), S.a; n = (b[1] - a[1], a[0] - b[0]); soleil = (n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1]) / math.hypot(*n) > 0.3
    F = BL.Devanture(S.R.E[1 if soleil else -1], a, b, S.R); p = F.L / 3; bedos, petite, porte = p * 0.5, p * 1.5, p * 2.5
    # l'antiquaire
    fond(F, 'pontneuf013-antiquaire', bedos, 0.02, 2.32, FOND); corbeille(F, bedos)
    # la fenêtre étroite
    fond(F, 'pontneuf013-petite', petite, 1.1, 3.1, -0.34, 0.425)
    # la taverne
    fond(F, 'pontneuf013-porte', porte, 0.02, 2.3, FOND); imposte(F, porte, 2.3, FOND); lambrequin(F, porte, 2.3, 0.09)


def taverne(F, s0, s1, H):
    """Au sud : une arcade dans la pierre, son lambrequin, la grande glace « CAFÉ » ; puis le côté ouest."""
    m = (s0 + s1) / 2; zs, n = H - R_ARC - 0.04, 8
    pierre = lambda Q: poly(F, Q, 'pontneuf013-pierre', 3.2, 3.6, m - 1.6, 0.0)
    for x, y in ((s0, m - R_ARC), (m + R_ARC, s1)): pierre([(x, 0.02, 0.0), (y, 0.02, 0.0), (y, 0.02, zs), (x, 0.02, zs)])
    pierre([(s0, 0.02, zs), (m - R_ARC, 0.02, zs), (m - R_ARC, 0.02, H), (s0, 0.02, H)]); pierre([(m + R_ARC, 0.02, zs), (s1, 0.02, zs), (s1, 0.02, H), (m + R_ARC, 0.02, H)])
    for i in range(n):
        (x0, z0), (x1, z1) = pt(m, R_ARC, zs, i, n), pt(m, R_ARC, zs, i + 1, n); pierre([(x0, 0.02, z0), (x1, 0.02, z1), (x1, 0.02, H), (x0, 0.02, H)])
    # l'ébrasement de bois, puis le fond
    for x, g in ((m - R_ARC, 1), (m + R_ARC, -1)): F.joue(x, -0.28, 0.02, 0.0, zs, BOIS2, g)
    fond(F, 'pontneuf013-cafe', m, 0.0, zs, -0.28); imposte(F, m, zs, -0.28); lambrequin(F, m, zs, 0.05)
    ouest(F)


FACADES = {'dauphine-3': taverne}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'dauphine-3': ((0.0, 2.2, 0.03, BOIS), (2.2, 2.7, 0.03, TOILE), (2.7, None, 0.02, PIERRE))}
