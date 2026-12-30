"""T925 : deux entrées voisines du 10-12 boulevard Montmartre, dessinées à la place des maisons ordinaires : le passage Jouffroy, au milieu d'un hôtel en
retrait derrière sa terrasse, et le musée de cire (« Musée Grévan » au jeu), dans l'aile droite. Largeurs et hauteurs relevées sur des photos Panoramax
redressées (docs/details-montmartre.md, « Musée de cire et passage Jouffroy »). Repère : `s`, l'y de marche de la rive 'MN' ; `a`, l'avancée ; `z`, la hauteur.
Aucune matière ni appel de plus : pierre et croisées de l'atlas, relief en couleurs de sommet, plaques peintes dans la feuille des commerces.
Le nom de l'hôtel, l'affiche, les figures d'or et le texte de l'arc du musée ne sont pas repris."""
import math

import numpy as np

from boutiques_boulevard import Devanture
from devantures_outils import Panneau
from enseignes_rue import glyphe
from notables_capucines import Ruban
from zones_outils import VERS_SOLEIL

CS, SN = math.cos(math.radians(28.3)), math.sin(math.radians(28.3))                     # la coupure du boulevard, comme `boutiques_montmartre.COUDE`
RIVE, HOTEL, ROUGE = 'MN', (322.6, 353.5), (353.5, 364.9)                            # l'hôtel entier ; la porte et la façade rouge du musée, au pied de la maison suivante
AILE_G, BLOC, AILE_D = (322.6, 325.1), (336.9, 342.8), (350.0, 353.5)
ARC, RAYON, NAISSANCE = 339.72, 1.52, 4.25                                            # arcade du passage
PORCHE, DEMI, PIED, FLECHE = 351.95, 1.02, 2.7, 0.65                                  # arc du musée
RETRAIT, TERRASSE, CORNICHE = 4.5, 10.95, 18.0                                        # corps du fond
PIERRE, PIERRE_O, DALLE, BLANC, GLACE = (242, 230, 200), (212, 199, 168), (244, 229, 192), (246, 238, 218), ((120, 134, 146), (146, 158, 166), (132, 146, 158), (160, 168, 172))
NUIT, FER, GRIS, OR, OR_O, ROSE, SANG, LAQUE = (24, 32, 58), (34, 35, 36), (64, 62, 58), (232, 184, 78), (150, 98, 30), (188, 126, 106), (150, 24, 30), (196, 26, 28)


# --------------------------------------------------------------- plaques peintes
def _mots(t, x0, x1, z, h, texte, c, ombre, e=0.27, d=0.025):
    """Lettres en relief : leur ombre portée, puis elles."""
    t.baton(x0 + d, x1 + d, z - d, h, texte, ombre, e=e); t.baton(x0, x1, z, h, texte, c, e=e)


def _passage():
    t = Panneau(5.2, 0.6, 60, GRIS); _mots(t, 0.42, 4.78, 0.1, 0.4, 'PASSAGE JOUFFROY', (238, 234, 224), (30, 28, 26), 0.3)
    for x, n in ((0.08, '10'), (4.88, '12')): t.baton(x, x + 0.22, 0.12, 0.15, n, (190, 184, 172), e=0.2)
    return t.fini()


def _hotel():
    """« HÔTEL », de haut en bas, une lettre par case."""
    t = Panneau(0.36, 3.2, 36, (52, 50, 48))
    for i, q in enumerate('HÔTEL'): t.baton(0.07, 0.29, 2.66 - i * 0.6, 0.38, q, (236, 232, 222), e=0.24)
    return t.fini()


def _plan():
    """Le plan des boutiques du passage : colonnes de petites lignes, sans texte."""
    t = Panneau(1.1, 2.1, 17, NUIT); r = np.random.RandomState(4); t.d.ellipse([*t.P(0.47, 1.98), *t.P(0.63, 1.82)], outline=(220, 222, 228), width=round(0.03 * t.k))
    for k in range(16): z = 1.6 - k * 0.085; t.rect(0.2, z, 0.2 + r.uniform(0.35, 0.7), z + 0.04, (158, 164, 180))
    return t.fini()


def _galerie():
    """Le fond de l'arcade : la galerie qui fuit sous sa verrière, vitrines allumées des deux côtés, damier au sol."""
    l, h = 2 * RAYON, NAISSANCE + RAYON; t = Panneau(l, h, 24, (30, 25, 21)); fx, fz = l / 2, 1.75
    p = lambda x, z, d: t.P(fx + (x - fx) / d, fz + (z - fz) / d); q = lambda P, c: t.d.polygon(P, fill=c); D = [1.0 + 0.62 * k * (1 + 0.16 * k) for k in range(8)]
    for k, (a, b) in enumerate(zip(D, D[1:])):
        f = 0.72 - 0.05 * k; g = lambda c, m=1.0: tuple(int(min(255, v * f * m)) for v in c)
        for j in range(6): x0, x1 = l * j / 6, l * (j + 1) / 6; q([p(x0, 0, a), p(x1, 0, a), p(x1, 0, b), p(x0, 0, b)], g((150, 140, 124) if (j + k) % 2 else (88, 82, 76)))
        for x in (0.0, l):
            q([p(x, 0, a), p(x, 0, b), p(x, h, b), p(x, h, a)], g((92, 66, 46))); m = a + (b - a) * 0.16; n = a + (b - a) * 0.84
            q([p(x, 0.5, m), p(x, 0.5, n), p(x, 2.7, n), p(x, 2.7, m)], g((255, 206, 136), 1.25)); q([p(x, 0.5, m), p(x, 0.5, n), p(x, 1.1, n), p(x, 1.1, m)], g(((150, 60, 44), (70, 92, 70), (60, 70, 104))[k % 3])); q([p(x, 2.85, m), p(x, 2.85, n), p(x, 3.3, n), p(x, 3.3, m)], g((40, 58, 48)))
        q([p(0, h, a), p(l, h, a), p(l, h, b), p(0, h, b)], g((60, 56, 50))); q([p(l * 0.2, h, a), p(l * 0.8, h, a), p(l * 0.8, h, b), p(l * 0.2, h, b)], g((186, 200, 204)))
        t.d.line([p(l * 0.2, h, b), p(l * 0.8, h, b)], fill=g((50, 48, 44)), width=round(0.05 * t.k))
    e = D[-1]; q([p(0, 0, e), p(l, 0, e), p(l, h, e), p(0, h, e)], (196, 176, 140))
    for d in D[1:5]: x, z = p(fx, 4.35, d); r = 0.13 / d * t.k; t.d.ellipse([x - r, z - r, x + r, z + r], fill=(255, 240, 206))
    return t.fini()


def _nom():
    t = Panneau(2.86, 0.46, 62, (74, 26, 20)); _mots(t, 0.1, 2.74, 0.05, 0.3, 'MUSÉE GRÉVAN', (250, 204, 96), (34, 10, 8), 0.24); return t.fini()


def _arc():
    """Marbre rose et ses deux lignes d'or cintrées au-dessus de l'arc."""
    l, h = 2 * DEMI, 1.28; t = Panneau(l, h, 62, ROSE); r = np.random.RandomState(7)
    for _ in range(46):
        x, z = r.uniform(0, l), r.uniform(0, h); P = [(x + k * 0.07, z + r.uniform(-0.05, 0.05)) for k in range(5)]; t.d.line([t.P(*q) for q in P], fill=((204, 146, 124), (150, 88, 72))[r.randint(2)], width=round(0.014 * t.k))
    for texte, z0, u, w in (('THÉÂTRE DE CIRE', 0.99, 0.15, 1.66), ('SALON DES REFLETS', 0.75, 0.15, 1.72)):
        g = [glyphe(q) if q != ' ' else (0.25, []) for q in texte]; L = sum(a + 0.3 for a, _ in g) - 0.3; x = -w / 2; k = w / L
        for a, T in g:
            m = x + a * k / 2; f = lambda s, v: t.P(l / 2 + m + (s - a / 2) * k - m * 0.32 * v * u, z0 - 0.19 * (m / 0.86) ** 2 + (s - a / 2) * k * -0.44 * m + v * u)
            for c, d in (((84, 40, 26), 0.018), ((255, 214, 112), 0.0)): [t.d.line([(X + d * t.k, Z + d * t.k) for X, Z in (f(*q) for q in Q)], fill=c, width=round(0.036 * t.k), joint='curve') for Q in T]
            x += (a + 0.3) * k
    return t.fini()


def _rideau():
    """Relief d'or, à nous : un rideau de théâtre relevé en deux pans, une guirlande, la plaque rouge au milieu."""
    l, h = 1.96, 1.56; t = Panneau(l, h, 54, (176, 122, 42)); m = l / 2
    for g in (-1, 1):
        for k in range(9):
            u = k / 8; c = ((250, 208, 104), (214, 160, 62), (140, 90, 28))[k % 3]; P = []
            for j in range(13): v = j / 12; o = 0.98 - (0.98 - 0.52 - 0.3 * abs(2 * v - 0.75) ** 1.5) * (1 - u); P.append(t.P(m + g * o, h * (1 - v)))
            t.d.line(P, fill=c, width=round(0.07 * t.k), joint='curve')
        x = m + g * 0.72; t.d.ellipse([*t.P(x - 0.14, 0.66), *t.P(x + 0.14, 0.52)], fill=(255, 226, 140)); t.d.line([t.P(x, 0.54), t.P(x + g * 0.05, 0.12)], fill=(120, 76, 24), width=round(0.06 * t.k))
    for k in range(7):
        x = l * (k + 0.5) / 7; t.d.pieslice([*t.P(x - 0.17, h + 0.12), *t.P(x + 0.17, h - 0.26)], 0, 180, fill=((238, 190, 84), (206, 150, 56))[k % 2], outline=(120, 76, 24), width=round(0.02 * t.k))
    t.rect(m - 0.5, 0.3, m + 0.5, 1.32, (120, 76, 24)); t.rect(m - 0.48, 0.32, m + 0.48, 1.3, (252, 212, 110)); t.rect(m - 0.41, 0.39, m + 0.41, 1.23, SANG); t.baton(m - 0.34, m + 0.34, 0.72, 0.2, 'Grévan', (255, 236, 200), e=0.15, pente=0.2)
    return t.fini()


def _banniere():
    """« Grévan » en blanc, de haut en bas."""
    t = Panneau(2.4, 0.36, 40, SANG); t.baton(0.5, 1.9, 0.07, 0.24, 'Grévan', (250, 240, 230), e=0.15, pente=0.18); im, a, b, c = t.fini(); return np.rot90(im, -1).copy(), a, b, c


def _hall():
    """Le fond du porche : portes vitrées, tentures rouges, lustre."""
    l, h = 2 * DEMI, PIED + FLECHE; t = Panneau(l, h, 26, (44, 16, 16)); r = t.rect
    for k in range(9): x = l * k / 8; t.d.line([t.P(x, 0), t.P(l / 2 + (x - l / 2) * 0.86, h)], fill=((96, 24, 26), (62, 16, 18))[k % 2], width=round(0.13 * t.k))
    r(0.42, 0.0, l - 0.42, 2.3, (46, 28, 20)); [(r(x, 0.12, x + 0.5, 2.18, (150, 98, 56)), r(x, 0.12, x + 0.5, 0.8, (84, 42, 30)), r(x + 0.07, 1.02, x + 0.43, 1.07, (90, 60, 30))) for x in (0.5, l - 1.0)]
    for x, z, q in ((l / 2, 2.72, 0.13), (l / 2 - 0.24, 2.62, 0.07), (l / 2 + 0.24, 2.62, 0.07)): t.d.ellipse([*t.P(x - q, z + q), *t.P(x + q, z - q)], fill=(255, 232, 180))
    return t.fini()


def _scene():
    """Affiche sans texte ni visage : un rideau, un rond de lumière, un masque plein."""
    t = Panneau(2.5, 2.3, 20, (30, 14, 24)); [t.d.line([t.P(x, 2.3), t.P(x + (0.1 if x < 1.2 else -0.1), 0)], fill=((138, 26, 36), (96, 16, 26))[k % 2], width=round(0.17 * t.k)) for k, x in enumerate((0.06, 0.2, 0.34, 0.48, 2.02, 2.16, 2.3, 2.44))]
    t.d.polygon([t.P(1.1, 2.3), t.P(1.4, 2.3), t.P(1.95, 0.3), t.P(0.55, 0.3)], fill=(96, 74, 62)); t.d.ellipse([*t.P(0.55, 0.42), *t.P(1.95, 0.14)], fill=(238, 208, 140)); t.d.ellipse([*t.P(0.98, 1.5), *t.P(1.52, 0.8)], fill=(236, 190, 88))
    [t.d.ellipse([*t.P(x - 0.06, 1.24), *t.P(x + 0.06, 1.16)], fill=(40, 20, 28)) for x in (1.13, 1.37)]; return t.fini()


def _grille():
    t = Panneau(2.5, 2.3, 12, (26, 22, 24)); [t.rect(0.0, z, 2.5, z + 0.07, (74, 72, 74)) for z in np.arange(0.04, 2.3, 0.17)]; [t.rect(x, 0, x + 0.05, 2.3, (54, 52, 54)) for x in (0.0, 0.82, 1.64, 2.45)]; return t.fini()


def images():
    return {'nmn-passage': _passage(), 'nmn-hotel': _hotel(), 'nmn-plan': _plan(), 'nmn-galerie': _galerie(), 'nmn-nom': _nom(), 'nmn-arc': _arc(), 'nmn-rideau': _rideau(), 'nmn-banniere': _banniere(), 'nmn-hall': _hall(), 'nmn-scene': _scene(), 'nmn-grille': _grille()}


# --------------------------------------------------------------- volumes
def _cintre(c, r, zs, f, n=12): return [(c - r * math.cos(math.pi * j / n), zs + f * math.sin(math.pi * j / n)) for j in range(n + 1)]


def _voute(R, c, r, zs, f, fond, teinte, n=12):
    """L'intrados d'un arc et les joues de sa baie, du mur à `fond` m derrière."""
    C = _cintre(c, r, zs, f, n); i = R.seg(c); N = R.n[i]
    for (a, u), (b, w) in zip(C, C[1:]): e = (a + b) / 2 - c; R.V.plan([R.P(a, 0, u, i), R.P(b, 0, w, i), R.P(b, -fond, w, i), R.P(a, -fond, u, i)], teinte, (N[1] * e / r, -N[0] * e / r, -0.8 * (1 - abs(e) / r) - 0.05), 0.6)
    R.joue(c - r, 1, -fond, 0.0, 0.0, zs, teinte, 0.8); R.joue(c + r, -1, -fond, 0.0, 0.0, zs, teinte, 1.0); R.bande(c - r, c + r, 0.18, 0.18, -fond, (84, 78, 70), 0.0, 0.5, 1)


def _baies(R, a, b, z0, z1, r, pas, riche=True, graine=0):
    """Bandeau de fenêtres à menuiseries blanches entre `a` et `b`."""
    n = max(2, round((b - a) / pas)); w = (b - a) / n; B = R.bande
    for j in range(n): B(a + w * j, a + w * (j + 1), z0, z1, -r, GLACE[(j * 5 + graine) % 4], k=(1.0, 0.93, 1.06)[(j + graine) % 3])
    for j in range(n + 1): s = min(b - 0.05, max(a + 0.05, a + w * j)); B(s - 0.05, s + 0.05, z0, z1, 0.05 - r, BLANC)
    B(a, b, z0, z0 + 0.09, 0.06 - r, BLANC); B(a, b, z1 - 0.09, z1, 0.06 - r, BLANC)
    [R.joue(s, k, -r, 0.0, z0, z1, PIERRE, 0.8) for s, k in ((a, 1), (b, -1))]
    if riche: B(a, b, z1, z1, -r, PIERRE_O, 0.0, 0.6, -1); B(a, b, z0, z0, -r, PIERRE, 0.0, 1.0, 1)


def _balustrade(R, a, b, z, h, av, pas=0.34, plein=2.9):
    """Socle, main courante, balustres plats et dés."""
    B, F = R.bande, R.bloc; B(a, b, z, z + 0.12, av, PIERRE); F(a, b, z + h - 0.14, z + h, av + 0.05, PIERRE, 'hb', fond=av - 0.22); B(a, b, z + 0.12, z + 0.12, av - 0.2, PIERRE_O, av, 1.0, 1)
    m = max(1, round((b - a) / plein)); w = (b - a) / m
    for k in range(m + 1): s = min(b - 0.16, max(a + 0.16, a + w * k)); F(s - 0.16, s + 0.16, z, z + h - 0.14, av + 0.03, PIERRE, 'j', fond=av - 0.2)
    for k in range(m):
        u, v = a + w * k + 0.2, a + w * (k + 1) - 0.2; n = max(1, round((v - u) / pas))
        for j in range(n): s = u + (v - u) * (j + 0.5) / n; B(s - 0.075, s + 0.075, z + 0.12, z + h - 0.14, av - 0.04, PIERRE_O)


def _aile(R, a, b, z0, voisin, vers):
    """Une aile à l'alignement : refends, trois croisées l'une sur l'autre, corniche, balustrade ; `vers` : le côté de la terrasse ; `voisin` : la corniche de la maison d'à côté."""
    m, l = (a + b) / 2, 0.52; P, B = R.pierre, R.bande; z = z0
    for k, (u, w) in enumerate(((6.75, 8.95), (11.2, 13.1), (14.1, 15.6))):
        P(a, b, z, u); P(a, m - l, u, w); P(m + l, b, u, w); R.croisee(m - l, m + l, u, w, 0.24, 3 + k * 4 + int(a)); R.creux(m - l, m + l, u, w, 0.24, PIERRE); z = w
        for x, y in ((m - l - 0.16, m - l), (m + l, m + l + 0.16)): B(x, y, u, w + 0.16, 0.07, BLANC)
        R.bloc(m - l - 0.3, m + l + 0.3, w + 0.16, w + 0.32, 0.22, BLANC); R.bloc(m - l - 0.2, m + l + 0.2, u - 0.14, u, 0.16, BLANC, 'bh')
    P(a, b, z, 16.3); R.bloc(a, b, 10.2, 10.45, 0.14, PIERRE); B(a, b, 16.2, 16.45, 0.12, PIERRE_O); R.bloc(a, b, 16.45, 16.75, 0.42, PIERRE, 'bhj'); _balustrade(R, a, b, 16.75, 0.8, 0.2, plein=b - a)
    s = b if vers > 0 else a; R.joue(s, vers, -RETRAIT, 0.0, TERRASSE, 16.75, PIERRE, 0.95); B(a, b, 16.75, 16.75, -9.0, PIERRE_O, 0.0, 0.9, 1)
    for u, w in ((11.2, 13.1), (14.1, 15.6)): R.joue(s + 0.02 * vers, vers, -2.7, -1.7, u, w, (92, 104, 116))
    if voisin > 16.8: R.joue(a if vers > 0 else b, vers, -12.0, 0.0, 16.75, voisin, PIERRE_O, 0.95)


def _travee(R, a, b, haut, bouts):
    """Une travée de l'hôtel au-dessus d'une boutique ; `haut` : là où la boutique s'arrête ; `bouts` : les côtés de la dalle qu'aucun bloc ne couvre."""
    B, F = R.bande, R.bloc
    [R.joue(s, k, 0.0, 0.88, max(6.2, haut), 7.6, DALLE, 0.9) for s, k in bouts]; [B(s - 0.2, s + 0.2, 0.0, max(6.3, haut), -0.12, PIERRE_O, k=0.8) for s in (a, b)]
    if haut > 5: B(a, b, 3.4, 7.6, -0.4, FER); [R.joue(s, k, -0.4, 0.0, 6.2, 7.6, FER) for s, k in ((a, 1), (b, -1))]
    if haut < 5: B(a, b, haut, 4.32, 0.02, PIERRE); _baies(R, a, b, 4.32, 5.62, 0.34, 0.74, graine=1); B(a, b, 5.62, 6.2, 0.0, PIERRE_O)
    z = max(6.2, haut); B(a, b, z, 7.5, 0.88, DALLE); B(a, b, z, z, 0.0, DALLE, 0.88, 0.62, -1); B(a, b, 7.5, 7.62, 0.88, DALLE, 0.8, 1.0, 0.6); B(a, b, 7.62, 7.62, -0.34, DALLE, 0.8, 0.95, 1)
    _baies(R, a, b, 7.75, 9.72, 0.34, 0.74, graine=int(a)); B(a, b, 7.62, 7.75, 0.0, PIERRE); B(a, b, 9.72, 9.92, 0.0, PIERRE)
    F(a, b, 9.92, 10.66, 0.14, DALLE, 'b'); B(a, b, 9.98, 10.03, 0.16, PIERRE_O); F(a, b, 10.66, TERRASSE, 0.48, PIERRE, 'bh'); _balustrade(R, a, b, TERRASSE, 1.05, 0.34)


def _passage_jouffroy(R, F, loc, B925):
    """Le bloc de l'arcade : socles bleus, colonnes jumelles, arc, dalle au nom, fenêtre à quatre jours, cartouche."""
    a, b = BLOC; B, G = R.bande, R.bloc; mur = lambda u, w, *q: F.mur(loc(u), loc(w), *q); C = _cintre(ARC, RAYON, NAISSANCE, RAYON); g, d = ARC - RAYON, ARC + RAYON
    for (u, z), (w, y) in zip(C, C[1:]): R.forme([(u, z), (w, y), (w, 6.1), (u, 6.1)], 0.0, PIERRE)
    B(a, g, 0.0, 6.1, 0.0, PIERRE); B(d, b, 0.0, 6.1, 0.0, PIERRE); R.arc(ARC, NAISSANCE, RAYON, RAYON + 0.2, 0.09, BLANC, n=12); R.arc(ARC, NAISSANCE, RAYON + 0.2, RAYON + 0.2, 0.09, PIERRE_O, n=12, r0=0.09)
    for u, w in ((g - 0.2, g), (d, d + 0.2)): G(u, w, 2.3, NAISSANCE, 0.09, BLANC, 'j')
    _voute(R, ARC, RAYON, NAISSANCE, RAYON, 2.4, (116, 100, 82)); mur(g, d, 0.0, NAISSANCE + RAYON, -2.38, 'nmn-galerie')
    for u, w in ((337.02, 338.16), (341.28, 342.42)):
        G(u, w, 0.0, 2.2, 0.42, NUIT, 'j'); G(u - 0.05, w + 0.05, 2.2, 2.32, 0.47, PIERRE, 'jhb'); mur(u + 0.04, w - 0.04, 0.06, 2.16, 0.425, 'nmn-plan'); B925.borne((u + w) / 2, (w - u) / 2, 0.42)
        for s in (u + 0.18, w - 0.18):
            P = [(-0.15, 0.08), (-0.12, 0.22), (0.0, 0.3), (0.12, 0.22), (0.15, 0.08)]; i = R.seg(s); n = R.n[i]
            for (x0, y0), (x1, y1) in zip(P, P[1:]): m = (x0 + x1) / 2 / 0.13; R.V.plan([R.P(s + x0, y0, 2.32, i), R.P(s + x1, y1, 2.32, i), R.P(s + x1, y1, 6.1, i), R.P(s + x0, y0, 6.1, i)], BLANC, (n[0] - n[1] * m, n[1] + n[0] * m, 0), 1.0 - 0.1 * m)
            for z, h in ((2.32, 0.14), (5.94, 0.16)): G(s - 0.17, s + 0.17, z, z + h, 0.33, BLANC, 'j')
    # portillon à deux vantaux : ce qui arrête les pas, la galerie peinte est plus loin
    [B(g, d, z, y, -0.3, FER) for z, y in ((0.26, 0.31), (1.06, 1.12))]; [B(s - q, s + q, 0.18, y, -0.29, FER) for k in range(18) for s, q, y in ((g + (k + 0.5) * (d - g) / 18, 0.014, 1.22),)]; B(ARC - 0.05, ARC + 0.05, 0.18, 1.3, -0.27, FER)
    B(337.4, 337.78, 2.5, 5.9, 0.03, PIERRE_O, k=0.8); mur(341.67, 342.03, 2.5, 5.7, 0.1, 'nmn-hotel')
    # la dalle au nom, au ventre arrondi, plus large que ses colonnes
    u, w, v = 336.45, 342.86, 0.98; B(u, w, 6.1, 6.1, 0.0, PIERRE, 0.72, 0.6, -1); B(u, w, 6.1, 6.24, 0.72, PIERRE, 0.9, 0.78); B(u, w, 6.24, 6.42, 0.9, PIERRE, v, 0.92); B(u, w, 6.42, 7.62, v, PIERRE); G(u - 0.05, w + 0.03, 7.62, 7.72, v + 0.07, (84, 80, 74), 'bhj')
    for s, k in ((u, -1), (w, 1)): R.joue(s, k, 0.0, v - 0.08, 6.1, 7.62, PIERRE, 0.92)
    x0, x1, z0, z1 = 337.05, 342.25, 6.66, 7.26; mur(x0, x1, z0, z1, v + 0.01, 'nmn-passage')
    for p, q, y0, y1 in ((x0 - 0.09, x1 + 0.09, z1, z1 + 0.09), (x0 - 0.09, x1 + 0.09, z0 - 0.09, z0), (x0 - 0.09, x0, z0, z1), (x1, x1 + 0.09, z0, z1)): B(p, q, y0, y1, v + 0.05, BLANC)
    # fenêtre à quatre jours entre deux piles à refends, bandeau, cartouche sculpté devant la terrasse
    l, r = ARC - 1.25, ARC + 1.25; R.pierre(a, l, 7.62, 9.92, 0.16); R.pierre(r, b, 7.62, 9.92, 0.16); _baies(R, l, r, 7.75, 9.62, 0.1, 0.62, graine=2); B(l, r, 9.62, 9.92, 0.0, PIERRE); [R.joue(s, k, -0.2, 0.16, 7.62, 9.92, PIERRE, 0.8) for s, k in ((l, 1), (r, -1), (a, -1), (b, 1))]
    G(a, b, 9.92, 10.66, 0.24, DALLE, 'bj'); G(a - 0.1, b + 0.1, 10.66, TERRASSE, 0.58, PIERRE, 'bhj'); [_balustrade(R, p, q, TERRASSE, 1.05, 0.34) for p, q in ((a, ARC - 1.1), (ARC + 1.1, b))]
    G(ARC - 1.1, ARC + 1.1, TERRASSE, 11.7, 0.4, PIERRE, 'jh', fond=0.0); R.bosse(ARC, 11.42, 0.46, 0.66, 0.4, 0.24, BLANC, 12); R.bosse(ARC, 12.04, 0.26, 0.16, 0.4, 0.2, PIERRE, 8)
    for k in (-1, 1): R.bosse(ARC + k * 0.72, 11.3, 0.5, 0.2, 0.4, 0.16, PIERRE, 8)


def _fond(R, a, b):
    """Le corps en retrait derrière la terrasse : deux étages, corniche, balustrade, attique au milieu."""
    B, F = R.bande, R.bloc; B(a, b, TERRASSE, CORNICHE, 0.0, PIERRE); n = 9; w = (b - a) / n; B(a, b, TERRASSE, TERRASSE, 0.0, PIERRE_O, RETRAIT, 0.9, 1)
    for k in range(n):
        m = a + w * (k + 0.5)
        for z0, z1 in ((11.5, 13.7), (14.8, 16.5)): R.croisee(m - 0.52, m + 0.52, z0, z1, -0.03, k * 5 + int(z0)); F(m - 0.72, m + 0.72, z1 + 0.08, z1 + 0.26, 0.16, BLANC, 'b')
    B(a, b, 14.1, 14.28, 0.08, PIERRE_O); B(a, b, 17.1, 17.3, 0.12, PIERRE_O); F(a, b, 17.55, CORNICHE, 0.5, PIERRE, 'bh'); B(a, b, CORNICHE, CORNICHE, -8.0, PIERRE_O, 0.0, 0.9, 1)
    c = ARC; _balustrade(R, a, c - 3.4, CORNICHE, 0.95, 0.3, 0.42); _balustrade(R, c + 3.4, b, CORNICHE, 0.95, 0.3, 0.42); F(c - 3.4, c + 3.4, CORNICHE, 19.95, 0.34, PIERRE, 'j', fond=-0.3); F(c - 3.6, c + 3.6, 19.95, 20.2, 0.5, BLANC, 'bhj', fond=-0.3); F(c - 2.5, c + 2.5, 18.35, 19.6, 0.38, DALLE, '')


def _musee(R, F, loc):
    """Le porche du musée : marbre rose, arc surbaissé, relief d'or, nom sous la marquise noire."""
    B, G = R.bande, R.bloc; mur = lambda u, w, *q: F.mur(loc(u), loc(w), *q); a, b = AILE_D; g, d = PORCHE - DEMI, PORCHE + DEMI; av = 0.1; h = 1.28
    R.pierre(a, g - 0.44, 0.0, 6.75); B(d + 0.44, b, 0.0, 6.75, 0.0, PIERRE); B(g - 0.44, d + 0.44, 6.0, 6.75, 0.0, PIERRE)
    # le tympan suit l'arc : chaque morceau lit sa part de la plaque de marbre
    C = _cintre(PORCHE, DEMI, PIED, FLECHE); u0, u1, v0, v1 = F.R.uv('nmn-arc', 0, 1, 0, 1); U = lambda s, z: (u0 + (u1 - u0) * (s - g) / (d - g), v0 + (v1 - v0) * (z - PIED) / h)
    for (p, y), (q, z) in zip(C, C[1:]): S = [(p, y), (q, z), (q, PIED + h), (p, PIED + h)]; F.E._verser(F.E.rasant, [F.q(loc(s), av, e) for s, e in S], (*F.jour, 0), None, uv=[U(*k) for k in S])
    marbre = ('nmn-arc', (0.02, 0.16), (0.02, 0.36))
    for u, w in ((g - 0.44, g), (d, d + 0.44)):
        mur(u, w, 0.0, 2.95, av, *marbre); mur(u, w, 2.95, 5.5, av, *marbre); mur(u + 0.1, w - 0.1, 3.3, 5.2, av + 0.05, *marbre); G(u, w, 0.0, 0.5, av + 0.05, (96, 56, 48), 'hj'); G(u - 0.03, w + 0.03, 5.26, 5.5, av + 0.12, OR, 'bhj'); G(u - 0.03, w + 0.03, 2.62, 2.74, av + 0.08, ROSE, 'bhj')
        m = (u + w) / 2; R.disque(m, 2.98, 0.17, av + 0.06, (204, 146, 122), 8); R.disque(m, 2.98, 0.08, av + 0.08, OR, 6)
        for s, k in ((u, -1), (w, 1)): R.joue(s, k, 0.0, av, 0.0, 6.0, (150, 92, 76))
    _voute(R, PORCHE, DEMI, PIED, FLECHE, 1.7, (92, 44, 38)); mur(g, d, 0.0, PIED + FLECHE, -1.68, 'nmn-hall'); [B(p, q, y, z, av + 0.03, OR) for p, q, y, z in ((g, d, 3.94, 4.0), (g, d, 5.5, 5.56))]
    # à mi-profondeur, une doublure de marbre resserre le porche
    for u, w in ((g, g + 0.13), (d - 0.13, d)): G(u, w, 0.0, PIED + 0.1, -0.5, ROSE, 'j', fond=-0.75)
    B(g - 0.02, d + 0.02, 3.9, 5.6, av - 0.03, OR_O); mur(g + 0.03, d - 0.03, 3.98, 5.5, av + 0.02, 'nmn-rideau'); mur(PORCHE - 0.5, PORCHE + 0.5, 4.27, 5.27, av + 0.1, 'nmn-rideau', (0.245, 0.755), (0.19, 0.85))
    for s, k in ((PORCHE - 0.5, -1), (PORCHE + 0.5, 1)): R.joue(s, k, av, av + 0.1, 4.27, 5.27, OR_O)
    G(g - 0.44, d + 0.44, 5.54, 6.08, av + 0.06, (74, 26, 20), 'bj'); mur(PORCHE - 1.43, PORCHE + 1.43, 5.58, 6.04, av + 0.08, 'nmn-nom'); mur(a + 0.05, a + 0.41, 3.35, 5.75, 0.2, 'nmn-banniere'); R.joue(a + 0.05, -1, 0.0, 0.2, 3.35, 5.75, SANG); R.joue(a + 0.41, 1, 0.0, 0.2, 3.35, 5.75, SANG)
    # marquise : dessous à petites lampes, chant noir, dessus de zinc
    u, w, v = a - 0.02, b + 0.36, 1.05; B(u, w, 6.12, 6.12, 0.0, (58, 50, 46), v, 0.9, -1); B(u, w, 6.12, 6.42, v, (44, 42, 42)); B(u, w, 6.42, 6.5, v + 0.05, (96, 94, 92)); B(u, w, 6.5, 6.5, 0.0, (104, 104, 104), v + 0.05, 1.0, 1); [R.joue(s, k, 0.0, v, 6.12, 6.5, (44, 42, 42)) for s, k in ((u, -1), (w, 1))]
    for k in range(6): s = loc(u + (w - u) * (k + 0.5) / 6); F.plat(s - 0.07, s + 0.07, 0.62, 0.76, 6.1, (255, 226, 170), False, 3.0, lampe=True)


def _facade_rouge(R, F, loc, haut):
    """Au pied de la maison suivante : une porte bleu nuit, puis la devanture rouge du musée, trois panneaux."""
    a, b = ROUGE; B, G = R.bande, R.bloc; mur = lambda u, w, *q: F.mur(loc(u), loc(w), *q); z = 2.95
    G(a, a + 1.6, 0.0, haut, 0.06, (92, 88, 82), 'j'); B(a + 0.14, a + 1.46, 0.0, 3.1, 0.07, NUIT); [B(a + x, a + x + 0.5, y, w, 0.09, (38, 48, 78)) for x in (0.24, 0.86) for y, w in ((0.2, 1.05), (1.25, 2.9))]; B(a + 0.78, a + 0.82, 0.0, 3.1, 0.1, (10, 12, 22))
    u = a + 1.7; n = 3; w = (b - u) / n; B(u, b, 0.0, 0.34, 0.07, LAQUE, k=0.8); B(u, b, 0.34, 0.34, -0.36, LAQUE, 0.07, 0.8, 1); G(u, b, z, haut - 0.12, 0.07, LAQUE, 'bj', fond=-0.36); G(u, b, haut - 0.12, haut, 0.22, (150, 20, 22), 'bhj')
    for k in range(n):
        p, q = u + w * k, u + w * (k + 1); e = 0.32
        for x, y in ((p, p + e), (q - e, q)): G(x, y, 0.34, z, 0.07, LAQUE, 'j', fond=-0.36); B(x + 0.08, y - 0.08, 0.6, z - 0.3, 0.085, (168, 20, 24))
        mur(p + e, q - e, 0.34, z, -0.33, 'nmn-grille' if k == 1 else 'nmn-scene', (1, 0) if k == 2 else (0, 1))


class Nord:
    """Les deux entrées, prises au front de la rive 'MN' qui les porte (`boutiques_montmartre.py`)."""
    def __init__(self, B, mur): self.B, self.fait, self.dedans = B, False, mur

    def prendre(self, rive, debut, m, vitrines):
        """(rangs des maisons du front que la pièce dessine, vides tenus au pied de la suivante, commerces laissés au front, commerces de l'hôtel)."""
        rangs = [i for i, q in enumerate(m) if rive == RIVE and abs(debut + q[0] - HOTEL[0]) < 0.1 and abs(debut + q[1] - HOTEL[1]) < 0.1]
        if not rangs: return (), [], vitrines, []
        self.debut, self.voisins = debut, (m[rangs[0] - 1][2], m[rangs[0] + 1][2]); dedans = lambda v: HOTEL[0] < debut + (v[0] + v[1]) / 2 < HOTEL[1]
        return rangs, [(ROUGE[0] - debut, ROUGE[1] - debut, rangs[0] + 1)], [v for v in vitrines if not dedans(v)], [v for v in vitrines if dedans(v)]

    def borne(self, s, demi, av):
        """Un socle du passage arrête les pas."""
        R = self.R; i = R.seg(s); x, y, _ = R.P(s, av / 2, 0.0, i); n = R.n[i]; self.B.solide(x, y, demi, av / 2, 'zone-mur', 2.3, -n[1], n[0])

    def noyau(self, bat, q):
        """Le volume plein de l'hôtel s'arrête sous sa terrasse : il cachait le corps en retrait."""
        c = bat.p.immeubles[q][0]; x, y = self.dedans[0] - 8 * CS, self.dedans[1] + 8 * SN; k = False
        for (a, b), (u, w) in zip(c, [*c[1:], c[0]]):
            if (b > y) != (w > y) and x < a + (y - b) / (w - b) * (u - a): k = not k
        return TERRASSE if k else None

    def batir(self, g, nx, ny, haut):
        self.fait = True; V, FA, BO = self.B.V, self.B.FA, self.B.BO; L = math.dist(g[:2], g[2:4]); t = ((g[2] - g[0]) / L, (g[3] - g[1]) / L); loc = lambda s: s - self.debut
        P = [(g[0] + t[0] * loc(s), g[1] + t[1] * loc(s)) for s in (HOTEL[0], ROUGE[1])]; tri = lambda: V.tri() + sum(m.tri() for m in (FA.soleil, FA.dos, *(m for e in {id(e): e for e in BO.E.values()}.values() for m in (e.rasant, e.V)))); avant = tri()
        def ruban(a): R = Ruban(V, FA, [(x + nx * a, y + ny * a) for x, y in P]); R.s[:] = [HOTEL[0], ROUGE[1]]; R.L = ROUGE[1]; return R
        R = self.R = ruban(0.0); F = Devanture(BO.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], g[:2], g[2:4], BO)
        for q, z0, voisin, vers in ((AILE_G, 4.16, self.voisins[0], 1), (AILE_D, 6.75, self.voisins[1], -1)): _aile(R, *q, z0, voisin, vers)
        a, b = AILE_G; m = (a + b) / 2; R.pierre(a, m - 0.55, 0.0, 4.16); R.pierre(m + 0.55, b, 0.0, 4.16); R.pierre(m - 0.55, m + 0.55, 0.0, 1.0); R.pierre(m - 0.55, m + 0.55, 3.2, 4.16); R.croisee(m - 0.55, m + 0.55, 1.0, 3.2, 0.24, 6); R.creux(m - 0.55, m + 0.55, 1.0, 3.2, 0.24, PIERRE); R.bande(a, b, 0.0, 0.5, 0.06, PIERRE_O)
        _travee(R, AILE_G[1], BLOC[0], 4.1, ((AILE_G[1], -1),)); _travee(R, BLOC[1], AILE_D[0], 6.42, ((AILE_D[0], 1),)); _passage_jouffroy(R, F, loc, self); _musee(R, F, loc); _facade_rouge(R, F, loc, haut)
        # le corps du fond : au soleil au-dessus de la terrasse, pas dans l'ombre de l'emprise pleine du relevé
        o = V.o; V.o = None; _fond(ruban(-RETRAIT), AILE_G[1], AILE_D[0]); V.o = o; print('notables_montmartre_nord : %d triangles' % (tri() - avant))

    def verifier(self):
        if not self.fait: raise SystemExit('notables_montmartre_nord : le front du relevé est introuvable')
