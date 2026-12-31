"""6, rue de l'Amiral-de-Coligny (lieu `colonnade`, T823). `qui_est_la.py` (29 déc. 2026) : Le Fumoir, Cafpi et Paris Tourisme à dessiner (OpenStreetMap).
Le Fumoir et Paris Tourisme vus sur les photos Panoramax de mai et juin 2025, regardées seulement ; Cafpi n'est sur aucune (à confirmer) : devanture sobre.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Cafpy (`v_cafpy`), à confirmer : aucune photo, allure inventée
  police : « CAFPY » en capitales bâton grasses blanches, « CRÉDIT IMMOBILIER » petit dessous
  couleurs : bleu marine, lettres blanches, pierre
  forme en gros : bandeau, grande glace à gauche sur allège, porte vitrée à droite
  enseigne sur la rue : aucune
  signes distinctifs : aucun

Paris Tourisme (`v_paristourisme`)
  police : « PARIS TOURISME » en capitales bâton étroites et grasses blanches, pastille rouge à « i » blanc devant ; « France Tourisme » en petites capitales sur le store
  couleurs : panneau gris taupe, store gris plus clair, menuiseries gris brun, pierre blonde, rouge vif
  forme en gros : deux travées entre piles de pierre, chacune panneau, petit store droit, glace sur grille ; porte dans la gauche (n° 9229020f, 12e268c6), les deux panneaux au même nom
  enseigne sur la rue : drapeau rouge à droite
  signes distinctifs : « Best prices in Paris » à la main sur la glace de gauche, affiche « CABARETS » à droite, grilles de fer au pied

Le Fumoir (`v_fumoir`)
  police : « LE FUMOIR » en capitales Art déco noires grasses sans empattements, O rond, au milieu du lambrequin ; aucune ligne dessous
  couleurs : store orange sourd, lettres noires, bois brun presque noir, pierre blonde, laiton
  forme en gros : un seul grand store sur 14 m ; dessous fenêtre, large porte, fenêtre, entre deux piles de pierre
  enseigne sur la rue : aucune
  signes distinctifs : le store orange qui court sur toute la façade"""
from PIL import Image, ImageDraw

import grand_magasin as GM
from devantures_outils import Panneau, aplat, creux, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'colonnade'

PIERRE, FOND = (255, 238, 204), (30, 27, 26)
ORANGE, NOIR, BOIS = (226, 164, 110), (14, 10, 8), (48, 36, 28)
TOILE, PLI = (250, 196, 142), (150, 104, 68)
TAUPE, GRIS, BRUN = (168, 158, 147), (146, 137, 128), (74, 66, 60)
ROUGE, BLANC, MARINE = (196, 30, 52), (236, 234, 230), (28, 46, 78)

# « LE FUMOIR » à nous, Art déco gras, sans empattements : fûts de 0,24, barres de 0,13, O en cercle ; capitale de 1 ; (avance, formes)
# r : rectangle ; t : trait (points, épaisseur) ; o : anneau (centre, rayons, épaisseurs de côté et de dessus)
LETTRES = {
    'L': (0.55, [('r', 0, 0, 0.24, 1), ('r', 0, 0, 0.55, 0.14)]),
    'E': (0.54, [('r', 0, 0, 0.24, 1), ('r', 0, 0.86, 0.54, 1), ('r', 0, 0, 0.54, 0.14), ('r', 0, 0.45, 0.46, 0.57)]),
    'F': (0.52, [('r', 0, 0, 0.24, 1), ('r', 0, 0.86, 0.52, 1), ('r', 0, 0.45, 0.45, 0.57)]),
    'U': (0.72, [('r', 0, 0.34, 0.24, 1), ('r', 0.57, 0.34, 0.72, 1), ('t', ((0.12, 0.38), (0.17, 0.16), (0.36, 0.075), (0.56, 0.16), (0.645, 0.38)), 0.15)]),
    'M': (0.96, [('r', 0, 0, 0.14, 1), ('t', ((0.15, 0.9), (0.47, 0.2)), 0.23), ('t', ((0.49, 0.18), (0.78, 0.9)), 0.12), ('r', 0.72, 0, 0.96, 1)]),
    'O': (0.98, [('o', 0.49, 0.5, 0.49, 0.5, 0.25, 0.13)]),
    'I': (0.24, [('r', 0, 0, 0.24, 1)]),
    'R': (0.66, [('r', 0, 0, 0.24, 1), ('r', 0.2, 0.87, 0.4, 1), ('r', 0.2, 0.43, 0.4, 0.55), ('t', ((0.37, 0.935), (0.5, 0.88), (0.55, 0.71), (0.5, 0.55), (0.37, 0.49)), 0.16), ('t', ((0.38, 0.46), (0.56, 0.07)), 0.2)]),
    ' ': (0.3, [])}
ESP = 0.17


def fumoir_lettres(t, x, z, h, texte, c):
    """`texte` centré sur `x`, pied en `z`, capitale de `h` ; rend sa largeur."""
    l = sum(LETTRES[q][0] + ESP for q in texte) - ESP; x -= l * h / 2
    for q in texte:
        for f in LETTRES[q][1]:
            P = lambda u, v, x=x: t.P(x + u * h, z + v * h)
            if f[0] == 'r': t.d.rectangle([*P(f[1], f[4]), *P(f[3], f[2])], fill=c)
            elif f[0] == 't':
                w = round(f[2] * h * t.k); R = [P(*p) for p in f[1]]; t.d.line(R, fill=c, width=w, joint='curve'); [t.d.ellipse([u - w / 2, v - w / 2, u + w / 2, v + w / 2], fill=c) for u, v in (R[0], R[-1])] if len(R) > 2 else None
            else:
                _, cx, cz, rx, rz, ex, ez = f; m = Image.new('L', t.im.size, 0); d = ImageDraw.Draw(m)
                d.ellipse([*P(cx - rx, cz + rz), *P(cx + rx, cz - rz)], fill=255); d.ellipse([*P(cx - rx + ex, cz + rz - ez), *P(cx + rx - ex, cz - rz + ez)], fill=0); t.im.paste(c, (0, 0), m)
        x += (LETTRES[q][0] + ESP) * h
    return l * h


def mot(t, x, z, h, texte, c, l=None, e=0.19, esp=0.3):
    """Capitales bâton centrées sur `x`, de `l` mètres (sinon à leur chasse)."""
    l = l or large(texte, esp) * h; t.baton(x - l / 2, x + l / 2, z, h, texte, c, e=e, esp=esp)


def images():
    """Les plaques des trois devantures."""
    r = {f'coligny006-{n}': uni(c) for n, c in (('pierre', PIERRE), ('bois', BOIS), ('brun', BRUN), ('gris', GRIS), ('noir', NOIR), ('marine', MARINE), ('orange', ORANGE), ('toile', TOILE), ('pli', PLI), ('fond', FOND))}
    # le lambrequin du Fumoir : le nom au milieu, avec une marge de toile tout autour que la façade ne montre pas (sinon la feuille cerne la plaque)
    t = Panneau(3.6, 0.8, 90, ORANGE); fumoir_lettres(t, 1.8, 0.23, 0.34, 'LE FUMOIR', NOIR); r['coligny006-fumoir'] = t.fini()
    # Paris Tourisme : panneau, pastille « i », lambrequin, drapeau, affiches, grille
    p = Panneau(1.95, 0.48, 120, TAUPE); p.d.ellipse([*p.P(0.07, 0.37), *p.P(0.33, 0.11)], fill=ROUGE)
    p.d.ellipse([*p.P(0.178, 0.335), *p.P(0.222, 0.291)], fill=BLANC); p.rect(0.178, 0.145, 0.222, 0.265, BLANC); mot(p, 1.13, 0.13, 0.23, 'PARIS TOURISME', BLANC, 1.46, 0.16, 0.36); r['coligny006-paris'] = p.fini()
    s = Panneau(1.95, 0.45, 100, GRIS)
    M = (('F', 0.085, 0.009), ('RANCE', 0.063, 0.05), ('T', 0.085, 0.009), ('OURISME', 0.063, 0.0)); x = 0.975 - sum(large(q, 0.3) * h + e for q, h, e in M) / 2
    for texte, h, e in M: s.baton(x, x + large(texte, 0.3) * h, 0.17, h, texte, BLANC, e=0.14); x += large(texte, 0.3) * h + e
    s.rect(0, 0, 1.95, 0.025, BRUN); r['coligny006-france'] = s.fini()
    d = Panneau(0.5, 0.56, 110, ROUGE); d.d.ellipse([*d.P(0.17, 0.52), *d.P(0.33, 0.36)], fill=BLANC); d.rect(0.235, 0.38, 0.265, 0.45, ROUGE); d.rect(0.235, 0.47, 0.265, 0.5, ROUGE)
    mot(d, 0.25, 0.21, 0.1, 'PARIS', BLANC); mot(d, 0.25, 0.07, 0.09, 'TOURISME', BLANC, 0.42); r['coligny006-drapeau'] = d.fini()
    # écrit à la main sur la glace : posé derrière elle, sur un fond de la même teinte peinte, il n'a pas de rectangle à lui
    b = Panneau(1.3, 1.2, 100, FOND)
    for texte, x, z, h in (('Best', 0.48, 0.8, 0.22), ('prices', 0.68, 0.54, 0.25), ('in', 0.53, 0.36, 0.15), ('Paris', 0.76, 0.16, 0.22)):
        ecrire(b.d, *b.P(x - large(texte, 0.12) * h / 2, z), h * b.k, texte, BLANC, 0.068, 0.12, 'main', 0.25)
    r['coligny006-prices'] = b.fini()
    c = Panneau(0.62, 0.52, 100, (126, 34, 40)); mot(c, 0.31, 0.3, 0.13, 'CABARETS', BLANC, 0.54)
    for z, l in ((0.18, 0.46), (0.09, 0.36)): c.rect(0.05, z, 0.05 + l, z + 0.04, BLANC)
    r['coligny006-cabarets'] = c.fini()
    g = Panneau(1.0, 0.5, 60, FOND)
    for k in range(10): g.rect(0.04 + 0.1 * k, 0, 0.065 + 0.1 * k, 0.5, (96, 90, 86))
    for z in (0.02, 0.45): g.rect(0, z, 1.0, z + 0.035, (96, 90, 86))
    r['coligny006-grille'] = g.fini()
    y = Panneau(3.0, 0.6, 100, MARINE); mot(y, 1.5, 0.22, 0.28, 'CAFPY', BLANC, 1.3); mot(y, 1.5, 0.07, 0.085, 'CRÉDIT IMMOBILIER', BLANC, 1.3, 0.14); r['coligny006-cafpy'] = y.fini()
    return r


def baie(F, a, b, z0, z1, montant, pas=()):
    """Une glace en retrait, son cadre et ses meneaux (`pas`, en parts de la largeur)."""
    creux(F, a, b, z0, z1, 0.25, {'coligny006-marine': MARINE, 'coligny006-brun': BRUN, 'coligny006-bois': BOIS}[montant], FOND); F.verre(a, b, z0, z1, 0.0, False)
    for x in (a, b - 0.07, *(a + (b - a) * q - 0.025 for q in pas)): aplat(F, x, x + (0.07 if x in (a, b - 0.07) else 0.05), z0, z1, 0.03, montant)
    aplat(F, a, b, z1 - 0.08, z1, 0.035, montant); aplat(F, a, b, z0, z0 + 0.08, 0.035, montant)


def pile(F, a, b, H, d=0.06):
    aplat(F, a, b, 0, H, d, 'coligny006-pierre'); F.joue(a, -0.02, d, 0, H, PIERRE, -1); F.joue(b, -0.02, d, 0, H, PIERRE, 1)


def cafpy(F, s0, s1, H):
    """Courtier sans photo : devanture sobre bleu marine, grande glace, porte à droite."""
    k = (s1 - s0) / 4.6; X = lambda m: s0 + m * k
    pile(F, s0, X(0.25), H); pile(F, X(4.35), s1, H); aplat(F, X(0.25), X(4.35), 3.45, H, 0.04, 'coligny006-pierre')
    aplat(F, X(0.25), X(4.35), 2.7, 3.45, 0.07, 'coligny006-marine'); F.mur(X(0.8), X(3.8), 2.78, 3.38, 0.075, 'coligny006-cafpy')
    baie(F, X(0.25), X(3.0), 0.55, 2.7, 'coligny006-marine'); aplat(F, X(0.25), X(3.0), 0, 0.55, 0.05, 'coligny006-marine')
    baie(F, X(3.1), X(4.35), 0.08, 2.7, 'coligny006-marine'); aplat(F, X(3.0), X(3.1), 0, 2.7, 0.05, 'coligny006-marine')


def tourisme(F, s0, s1, H):
    """Deux travées de pierre : panneau taupe, petit store droit, glace sur grille ; porte à gauche et drapeau rouge."""
    k = (s1 - s0) / 4.6; X = lambda m: s0 + m * k
    pile(F, s0, X(0.08), H); pile(F, X(2.03), X(2.53), H); pile(F, X(4.48), s1, H)
    for i, (a, b) in enumerate(((0.08, 2.03), (2.53, 4.48))):
        aplat(F, X(a), X(b), 3.62, H, 0.04, 'coligny006-pierre'); F.mur(X(a), X(b), 3.14, 3.62, 0.09, 'coligny006-paris'); F.plat(X(a), X(b), 0.0, 0.09, 3.62, TAUPE)
        F.mur(X(a), X(b), 2.62, 3.07, 0.26, 'coligny006-france'); F.plat(X(a), X(b), 0.0, 0.26, 3.07, GRIS); aplat(F, X(a), X(b), 3.07, 3.14, 0.05, 'coligny006-brun')
        aplat(F, X(a), X(b), 0, 0.08, 0.05, 'coligny006-brun')
        if i:
            baie(F, X(a), X(b), 0.62, 2.7, 'coligny006-brun'); F.mur(X(a), X(b), 0.08, 0.62, 0.04, 'coligny006-grille')
            aplat(F, X(a), X(b), 0.62, 2.7, -0.22, 'coligny006-fond'); F.mur(X(a + 0.33), X(b - 0.32), 1.05, 2.25, -0.2, 'coligny006-prices')
        else:
            baie(F, X(a), X(b), 0.62, 2.7, 'coligny006-brun', (0.3, 0.7)); F.mur(X(a), X(a + 0.55), 0.08, 0.62, 0.04, 'coligny006-grille'); F.mur(X(b - 0.55), X(b), 0.08, 0.62, 0.04, 'coligny006-grille')
            aplat(F, X(a + 0.58), X(b - 0.58), 0.08, 0.62, 0.035, 'coligny006-brun'); aplat(F, X(a), X(b), 2.2, 2.28, 0.04, 'coligny006-brun'); F.mur(X(b - 0.6), X(b - 0.04), 0.72, 1.22, 0.045, 'coligny006-cabarets')
    drapeau(F, X(4.55), 3.0, 'coligny006-drapeau', 0.5, 0.56, ROUGE, 0.16)


def fumoir(F, s0, s1, H):
    """Un seul store orange sur toute la façade, le nom au milieu de son lambrequin ; dessous fenêtre, porte, fenêtre entre piles de pierre."""
    k = (s1 - s0) / 14.0; X = lambda m: s0 + m * k
    for a, b in ((0, 0.6), (4.1, 4.9), (9.1, 9.9), (13.4, 14.0)): pile(F, X(a), X(b), H)
    aplat(F, s0, s1, 3.96, H, 0.08, 'coligny006-pierre'); aplat(F, s0, s1, 3.66, 3.96, 0.1, 'coligny006-noir')
    for a, b in ((0.6, 4.1), (9.9, 13.4)):
        baie(F, X(a), X(b), 0.55, 3.0, 'coligny006-bois', (0.333, 0.667)); aplat(F, X(a), X(b), 0, 0.55, 0.05, 'coligny006-bois'); aplat(F, X(a), X(b), 3.0, 3.66, 0.05, 'coligny006-bois')
    baie(F, X(4.9), X(9.1), 0.08, 3.0, 'coligny006-bois', (0.2, 0.36, 0.64, 0.8)); aplat(F, X(4.9), X(9.1), 0, 0.08, 0.05, 'coligny006-bois'); aplat(F, X(4.9), X(9.1), 3.0, 3.66, 0.05, 'coligny006-bois')
    for x in (6.3, 7.62): F.pan(X(x), X(x + 0.08), 0.1, 2.9, 0.045, GM.OR)
    # le store : sa pente, ses deux joues, puis le lambrequin en trois pièces pour que le nom garde ses proportions
    a, b, zt, zb, zv, d0, d1 = X(0.1), X(13.9), 3.82, 3.08, 2.6, 0.1, 1.15; u0, u1, v0, v1 = F.R.uv('coligny006-toile', 0.25, 0.75, 0.25, 0.75); uv = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    F.E._verser(F.E.rasant, [F.q(a, d1, zb), F.q(b, d1, zb), F.q(b, d0, zt), F.q(a, d0, zt)], (*F.jour, 0), None, uv=uv)
    for s, g in ((a, -1), (b, 1)): F.E._verser(F.E.rasant, [F.q(s, d0, zv), F.q(s, d1, zv), F.q(s, d1, zb), F.q(s, d0, zt)], (F.t[0] * g, F.t[1] * g, 0), None, uv=uv)
    m = (s0 + s1) / 2
    aplat(F, a, m - 1.5, zv, zb, d1, 'coligny006-orange'); F.mur(m - 1.5, m + 1.5, zv, zb, d1, 'coligny006-fumoir', (1 / 12, 11 / 12), (0.2, 0.8)); aplat(F, m + 1.5, b, zv, zb, d1, 'coligny006-orange')
    aplat(F, a, b, zb - 0.035, zb, d1 + 0.008, 'coligny006-pli')


FACADES = {'v_cafpy': cafpy, 'v_paristourisme': tourisme, 'v_fumoir': fumoir}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'v_cafpy': ((0.0, 2.7, -0.05, FOND), (2.7, 3.45, 0.02, MARINE), (3.45, None, 0.02, PIERRE)),
        'v_paristourisme': ((0.0, 2.65, -0.05, BRUN), (2.65, 3.1, 0.02, GRIS), (3.14, 3.62, 0.02, TAUPE), (3.62, None, 0.02, PIERRE)),
        'v_fumoir': ((0.0, 2.6, -0.05, BOIS), (2.6, 3.66, 0.02, ORANGE), (3.66, None, 0.02, PIERRE))}
