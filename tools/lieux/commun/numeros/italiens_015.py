"""15, boulevard des Italiens (lieu `capucines`, T902). `qui_est_la.py` (29 déc. 2026) : DESSINER « Le Gramont » (café), OpenStreetMap du 2026-08-30, rien contre lui ;
petit indépendant (`commerces.md` : « Le Gramont (réel) »). Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (13 à 18 m) : la plaque « 15 » sur le store et la
plaque « rue de Gramont » prouvent le numéro. Café d'angle : front du boulevard à gauche, pan coupé et retour à droite (ici dans le même plan, `ita15-cafe`).

Front du boulevard (`ita15-cafe-b`, à gauche vu de la rue)
  police : capitales bâton grasses et étroites ; « LE GRAMONT » doré sur le bandeau ; « LE GRAMONT » et « BAR À COCKTAILS » blanches sur le retombant bleu ; le « 15 » au bout du retombant
  couleurs : bandeau gris ardoise, lettres or, toile gris très clair, retombant bleu marine royal, bois brun sombre, lampes orange et rouges
  forme en gros : long store incliné et profond ; dessous, la salle sombre derrière des montants de bois, des chaises de terrasse
  enseigne sur la rue : aucune
  signes distinctifs : les petits spots de laiton sur le bandeau, les guirlandes de points orange, les chaises cannées bleu et blanc

Coin (`ita15-cafe`, à droite)
  police : la même ; « RESTAURANT », « LE GRAMONT », « BAR À COCKTAILS » sur le retombant ; « LE GRAMONT » doré au bandeau
  couleurs : les mêmes, plus la section de store rayée bleu et blanc à gauche du coin
  forme en gros : store rayé à gauche, puis le store clair ; boiseries brunes, porte en retrait
  enseigne sur la rue : aucune lisible (un petit drapeau noir à droite, illisible : pas dessiné)
  signes distinctifs : le pan de store rayé, le bois et la porte de l'angle
Vitrines : fonds sombres peints, points de lumière, pas de meubles de salle."""
import random

from PIL import ImageFilter
from devantures_outils import Panneau, aplat, uni

LIEU = 'capucines'

ARDOISE, OR, TOILE, BLEU, BLANC, BOIS, BOISCLAIR, FOND, PIERRE, LAITON, LUEUR = ((94, 88, 76), (255, 206, 122), (206, 210, 222), (36, 70, 128), (244, 244, 240),
                                                                                (78, 50, 34), (132, 90, 56), (30, 22, 18), (196, 182, 156), (188, 150, 84), (255, 168, 78))
ROTIN, CANNE = (206, 150, 86), (176, 192, 228)

# les deux lignes gardent leur place et leur largeur ; sans nom de l'enseigne ordinaire : le nom est au bandeau de ce dessin


# capitales bâton étroites et grasses, à nous : (chasse, traits) dans une case de 1 de haut
_C = [(1.0, 0.8), (0.75, 1.0), (0.25, 1.0), (0.0, 0.8), (0.0, 0.2), (0.25, 0.0), (0.75, 0.0), (1.0, 0.2)]
_S = [(1.0, 0.82), (0.78, 1.0), (0.22, 1.0), (0.0, 0.82), (0.0, 0.66), (0.2, 0.52), (0.8, 0.48), (1.0, 0.34), (1.0, 0.18), (0.78, 0.0), (0.22, 0.0), (0.0, 0.18)]
ETROIT = {'A': (0.56, [[(0, 0), (0.5, 1), (1, 0)], [(0.18, 0.3), (0.82, 0.3)]]), 'B': (0.48, [[(0, 0), (0, 1), (0.75, 1), (1, 0.82), (1, 0.66), (0.75, 0.52), (0, 0.52)], [(0.75, 0.52), (1, 0.38), (1, 0.16), (0.75, 0), (0, 0)]]),
          'C': (0.48, [_C]), 'E': (0.42, [[(1, 1), (0, 1), (0, 0), (1, 0)], [(0, 0.52), (0.85, 0.52)]]), 'G': (0.5, [_C + [(1.0, 0.46), (0.55, 0.46)]]),
          'I': (0.02, [[(0.5, 0), (0.5, 1)]]), 'K': (0.5, [[(0, 0), (0, 1)], [(1, 1), (0, 0.4)], [(0.32, 0.6), (1, 0)]]), 'L': (0.4, [[(0, 1), (0, 0), (1, 0)]]),
          'M': (0.64, [[(0, 0), (0, 1), (0.5, 0.35), (1, 1), (1, 0)]]), 'N': (0.5, [[(0, 0), (0, 1), (1, 0), (1, 1)]]),
          'O': (0.5, [_C + [(1.0, 0.8)]]), 'R': (0.48, [[(0, 0), (0, 1), (0.75, 1), (1, 0.82), (1, 0.64), (0.75, 0.48), (0, 0.48)], [(0.6, 0.48), (1, 0)]]),
          'S': (0.46, [_S]), 'T': (0.46, [[(0, 1), (1, 1)], [(0.5, 1), (0.5, 0)]]), 'U': (0.48, [[(0, 1), (0, 0.2), (0.25, 0), (0.75, 0), (1, 0.2), (1, 1)]]),
          '1': (0.24, [[(0, 0.76), (1, 1), (1, 0)]]), '5': (0.46, [[(1, 1), (0.08, 1), (0.02, 0.56), (0.7, 0.6), (1, 0.42), (1, 0.18), (0.75, 0), (0.2, 0), (0, 0.14)]]), ' ': (0.2, [])}
ETROIT['À'] = (0.56, ETROIT['A'][1] + [[(0.3, 1.3), (0.62, 1.14)]])


def capitales(p, x0, x1, z, cap, mot, c, e=0.2, esp=0.14):
    """`mot` de `x0` à `x1`, pied en `z`, capitales de `cap` au trait gras `e` × `cap`."""
    g = [ETROIT[q] for q in mot]; tot = sum(w + e + esp for w, _ in g) - esp; kx = min((x1 - x0) / cap / tot, 1.25); x = (x0 + x1) / 2 - tot * kx * cap / 2
    r = e * cap / 2
    for w, T in g:
        for Q in T:
            R = [p.P(x + (r / cap + s * w) * kx * cap, z + r + v * (cap - 2 * r)) for s, v in Q]
            for A, B in zip(R, R[1:]):
                p.d.line([A, B], fill=c, width=round(2 * r * p.k))
                for X, Y in (A, B):
                    p.d.ellipse([X - r * p.k * 0.92, Y - r * p.k * 0.92, X + r * p.k * 0.92, Y + r * p.k * 0.92], fill=c)
        x += (w + e + esp) * kx * cap


def texte(l, h, fond, c, cap, mot, px, e=0.2, esp=0.14):
    """Une plaque `l` × `h` du fond donné, le mot centré."""
    p = Panneau(l, h, px, fond); capitales(p, 0.06, l - 0.06, (h - cap) / 2 - 0.01, cap, mot, c, e, esp)
    return p.fini()


def salle():
    """La salle vue de la rue : bois sombre, halos irréguliers et ronds, rangées de petits points orange et rouges (la guirlande)."""
    p = Panneau(8.0, 2.0, 12, FOND); k = p.k; r = random.Random(1502)
    for x, l, c in ((0.3, 0.5, (58, 38, 24)), (1.9, 0.28, (64, 42, 26)), (3.0, 0.9, (46, 32, 24)), (4.9, 0.34, (66, 44, 28)), (6.2, 0.7, (52, 36, 26)), (7.4, 0.3, (64, 42, 26))):
        p.rect(x, 0.0, x + l, 1.75, c)
    halo = Panneau(8.0, 2.0, 12, (0, 0, 0))
    for x, z, rr, c in ((0.9, 1.0, 0.16, (190, 120, 52)), (2.45, 1.25, 0.1, (220, 150, 70)), (3.3, 0.8, 0.2, (140, 84, 40)), (4.2, 1.35, 0.09, (240, 186, 96)), (5.55, 0.95, 0.15, (170, 96, 44)),
                       (6.9, 1.3, 0.11, (228, 160, 76)), (7.7, 0.85, 0.13, (160, 100, 48))):
        halo.d.ellipse([*halo.P(x - rr, z + rr), *halo.P(x + rr, z - rr)], fill=c)
    halo.im = halo.im.filter(ImageFilter.GaussianBlur(0.1 * k))
    from PIL import ImageChops
    p.im = ImageChops.add(p.im, halo.im); p.d = __import__('PIL.ImageDraw', fromlist=['Draw']).Draw(p.im)
    for rang, z0 in ((0, 1.68), (1, 1.38)):
        x = 0.08 + 0.13 * rang
        while x < 7.95:
            z = z0 + r.uniform(-0.05, 0.05); rr = r.uniform(0.045, 0.062)
            p.d.ellipse([*p.P(x - rr, z + rr), *p.P(x + rr, z - rr)], fill=(255, 170, 70) if r.random() < 0.7 else (236, 72, 54))
            x += r.uniform(0.26, 0.52) * (1 + rang * 0.5)
    return p.fini()


def rayures():
    """Les laizes du store de l'angle : sept bleues, six blanches."""
    p = Panneau(1.3, 0.3, 40, BLEU)
    for i in range(1, 13, 2):
        p.rect(i * 0.1, 0.0, (i + 1) * 0.1, 0.3, BLANC)
    return p.fini()


def images():
    r = {'italiens015-' + n: uni(c) for n, c in (('ardoise', ARDOISE), ('toile', TOILE), ('bleu', BLEU), ('bois', BOIS), ('clair', BOISCLAIR), ('fond', FOND), ('pierre', PIERRE),
                                                  ('laiton', LAITON), ('lueur', LUEUR), ('rotin', ROTIN), ('canne', CANNE))}
    # largeurs mesurées sur les photos (13, 14 et 18 m) ; traits épais mais un jour reste dans chaque lettre
    r['italiens015-nom'] = texte(2.25, 0.34, ARDOISE, OR, 0.3, 'LE GRAMONT', 80.5, 0.23)
    r['italiens015-petit'] = texte(1.55, 0.27, BLEU, BLANC, 0.22, 'LE GRAMONT', 84, 0.2)
    r['italiens015-bar'] = texte(1.75, 0.27, BLEU, BLANC, 0.2, 'BAR À COCKTAILS', 86, 0.17, 0.12)
    r['italiens015-resto'] = texte(2.2, 0.34, BLEU, BLANC, 0.27, 'RESTAURANT', 80.5, 0.21)
    r['italiens015-salle'] = salle(); r['italiens015-raye'] = rayures()
    return r


ZT, ZH, ZM, ZB, ZL, D1 = 3.68, 3.66, 3.08, 2.52, 2.1, 1.2   # haut du bandeau, pli, toile au mur, bord, bas du retombant, saillie
SALLE, BANDE = 'italiens015-salle', 'italiens015-ardoise'


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens015-' + nom)


def mot(F, c, z, l, h, d, nom):
    F.mur(c - l / 2, c + l / 2, z - h / 2, z + h / 2, d, 'italiens015-' + nom)


def toile(F, s0, s1, d, nom='toile', u=(0.25, 0.75), v=(0.25, 0.75)):
    """La toile inclinée du store, avec ses joues et son retombant bleu."""
    ua, ub, va, vb = F.R.uv('italiens015-' + nom, *u, *v)
    F.E._verser(F.E.rasant, [F.q(s0, d, ZB), F.q(s1, d, ZB), F.q(s1, 0.08, ZM), F.q(s0, 0.08, ZM)], (*F.jour, 0), None, uv=[(ua, va), (ub, va), (ub, vb), (ua, vb)])
    a(F, s0, s1, ZL, ZB, d, 'bleu')
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.08, ZM), F.q(s, d, ZB), F.q(s, d, ZL + 0.06), F.q(s, 0.08, ZB + 0.12)], (F.t[0] * g, F.t[1] * g, 0), BLEU, 1.2)


def lampe(F, s, z=ZT - 0.05):
    a(F, s - 0.04, s + 0.04, z - 0.14, z + 0.02, 0.1, 'laiton')
    a(F, s - 0.05, s + 0.05, z - 0.2, z - 0.14, 0.14, 'lueur')


def fond(F, s0, s1, u0, u1):
    """La salle peinte derrière la vitre, une fenêtre `(u0, u1)` de la plaque, à l'envers si u0 > u1."""
    F.mur(s0, s1, 0.0, ZL + 0.3, -0.14, SALLE, (u0, u1), (0, 1))


def bandeau(F, s0, s1, H, lampes):
    a(F, s0, s1, ZM - 0.02, ZT, 0.04, 'ardoise')
    a(F, s0, s1, ZT, H, 0.03, 'pierre')
    for s in lampes:
        lampe(F, s)


def chaise(F, s, d=0.3):
    """Chaise cannée de terrasse : dossier arrondi (rotin croisé, cannage bleu pâle croisé), assise, pieds écartés."""
    a(F, s - 0.25, s + 0.25, 0.63, 0.93, d, 'rotin'); a(F, s - 0.16, s + 0.16, 0.54, 1.03, d + 0.002, 'rotin')
    a(F, s - 0.19, s + 0.19, 0.67, 0.89, d + 0.004, 'canne'); a(F, s - 0.11, s + 0.11, 0.6, 0.97, d + 0.006, 'canne')
    a(F, s - 0.26, s + 0.26, 0.45, 0.53, d + 0.008, 'rotin')
    for g in (-0.23, 0.17):
        a(F, s + g, s + g + 0.06, 0.0, 0.47, d, 'rotin')


def table(F, s, d):
    """Guéridon de terrasse : plateau et pied."""
    a(F, s - 0.2, s + 0.2, 0.7, 0.75, d, 'canne'); a(F, s - 0.03, s + 0.03, 0.0, 0.7, d - 0.002, 'laiton')


def front(F, s0, s1, H):
    """Front du boulevard : long store, trois travées de bois à vitres sombres, chaises."""
    L = s1 - s0; X = lambda f: s0 + f * L
    fond(F, s0, s1, 0.0, 0.55)
    F.verre(s0 + 0.1, s1 - 0.1, 0.6, ZL + 0.25, -0.05, False)
    for f in (0.0, 0.33, 0.68):
        a(F, X(f), X(f) + 0.16, 0.0, ZL + 0.2, 0.06, 'bois')
    a(F, s1 - 0.16, s1, 0.0, ZL + 0.2, 0.06, 'bois')
    a(F, s0, s1, 0.0, 0.32, 0.05, 'bois')
    a(F, s0, s1, 1.95, 2.02, 0.03, 'bois')
    for f, d in ((0.07, 0.3), (0.135, 0.42), (0.47, 0.3), (0.535, 0.4), (0.83, 0.32)):
        chaise(F, X(f), d)
    for f, d in ((0.24, 0.5), (0.68, 0.46)):
        table(F, X(f), d)
    bandeau(F, s0, s1, H, (X(0.09), X(0.22), X(0.73), X(0.91)))
    mot(F, X(0.42), 3.37, 2.25, 0.34, 0.05, 'nom')
    toile(F, s0 + 0.02, s1 - 0.02, D1)
    mot(F, X(0.36), (ZL + ZB) / 2, 1.55, 0.27, D1 + 0.01, 'petit')
    mot(F, s1 - 1.55, (ZL + ZB) / 2, 1.75, 0.27, D1 + 0.01, 'bar')
    x, z, w, e = s1 - 0.43, (ZL + ZB) / 2 - 0.1, 0.1, 0.035                       # « 15 », la plaque du numéro : un trait par rectangle
    for g0, g1, z0, z1 in ((-0.06, 0.29, 0.235, 0.26), (-0.06, 0.29, -0.06, -0.035), (-0.06, -0.035, -0.035, 0.235), (0.265, 0.29, -0.035, 0.235)):   # son cartouche
        a(F, x + g0, x + g1, z + z0, z + z1, D1 + 0.01, 'toile')
    a(F, x, x + e, z, z + 0.2, D1 + 0.01, 'toile'); x += 0.1
    for g, b, h, haut in ((0, 0.165, w, e), (0, 0.1, e, 0.1), (0, 0.083, w, e), (w - e, 0, e, 0.1), (0, 0, w, e)):
        a(F, x + g, x + g + h, z + b, z + b + haut, D1 + 0.01, 'toile')


def coin(F, s0, s1, H):
    """Le coin : pan de store rayé à gauche, puis le store clair aux trois lignes, boiseries et porte en retrait."""
    L = s1 - s0; X = lambda f: s0 + f * L; r = s0 + 1.85
    pa, pb = X(0.57), X(0.71)                                                        # la porte, en retrait
    for g0, g1, u0, u1 in ((s0, pa, 1.0, 0.45), (pb, s1, 0.34, 0.1)):
        fond(F, g0, g1, u0, u1)
        F.verre(g0 + 0.08, g1 - 0.08, 0.75, ZL + 0.25, -0.05, False)
        a(F, g0, g1, 0.0, 0.75, 0.05, 'bois')
        a(F, g0 + 0.25, g1 - 0.25, 0.2, 0.55, 0.06, 'clair')
    for s in (s0, s0 + 1.6, X(0.4), pa - 0.14, pb, s1 - 0.2):
        a(F, s, s + 0.14 + 0.06 * (s > s1 - 0.3), 0.0, ZL + 0.2, 0.07, 'bois')
    F.joue(pa, -0.55, 0.06, 0.0, ZL + 0.2, BOIS, 1); F.joue(pb, -0.55, 0.06, 0.0, ZL + 0.2, BOIS, -1)
    a(F, pa, pb, 0.0, ZL + 0.3, -0.55, 'fond')
    for s in (pa + 0.08, pb - 0.2):
        a(F, s, s + 0.12, 0.0, 2.2, -0.52, 'clair')
    a(F, pa + 0.08, pb - 0.08, 0.0, 0.8, -0.53, 'clair')
    a(F, pa + 0.2, pb - 0.2, 1.3, 1.45, -0.5, 'lueur')
    for f, d in ((0.25, 0.3), (0.3, 0.42), (0.47, 0.3)):
        chaise(F, X(f), d)
    bandeau(F, s0, s1, H, (s0 + 0.5, X(0.34), X(0.56), X(0.91)))
    mot(F, X(0.73), 3.37, 2.25, 0.34, 0.05, 'nom')                                   # vers l'angle droit
    # le pan rayé : toile bleue en haut, laizes blanches et bleues sur la pente, plus profond que le reste
    toile(F, s0 + 0.02, r, D1 + 0.25, 'raye', (0.0, 1.0), (0.0, 1.0))
    a(F, s0 + 0.02, r, ZM, ZM + 0.13, 0.12, 'bleu')
    toile(F, r + 0.02, s1 - 0.02, D1)
    mot(F, s0 + 4.0, (ZL + ZB) / 2, 2.2, 0.34, D1 + 0.01, 'resto')                  # passé le tronc (s0 + 2 à 2,6 m)
    mot(F, s0 + 6.35, (ZL + ZB) / 2, 1.55, 0.27, D1 + 0.01, 'petit')
    mot(F, s1 - 1.25, (ZL + ZB) / 2, 1.75, 0.27, D1 + 0.01, 'bar')


FACADES = {'ita15-cafe': coin, 'ita15-cafe-b': front}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
_LOIN = ((0.0, ZL, -0.05, FOND), (ZL, ZM, 0.5, BLEU), (ZM, ZT, 0.05, ARDOISE), (ZT, None, 0.02, (170, 158, 134)))
LOIN = {'ita15-cafe': _LOIN, 'ita15-cafe-b': _LOIN}
