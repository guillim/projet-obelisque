"""27, boulevard des Italiens (lieu `capucines`, T893). `qui_est_la.py` (29 déc. 2026) : « Quick » (restauration rapide, OpenStreetMap du 2026-09-10) et « Shinko » (restaurant,
2026-08-30), rien contre eux ; la marque est déformée (`commerces.md`, « Quik »), le petit indépendant garde son nom.
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (16 à 20 m ; le 27 est prouvé par la plaque, la porte cochère et la brasserie du 29 à sa droite).
De gauche à droite vu de la rue : Shinko, la porte cochère (à l'immeuble, pas dessinée ici), Quik ; la brasserie du 29 (`italiens_029.py`) vient ensuite et n'est pas redessinée.

Restauration rapide (`ita27-rapide`)
  police : bâton grasse, blanche, en bas de casse à capitale : « Burger Restaurant » serré à gauche, le nom plus grand et plus haut à droite au-dessus de la porte, Q ordinaire étroit, sur la tête de la verrière
  couleurs : bronze brun sombre (montants, bandeau), verre fumé bleu-noir, lettres blanches, rouge vif (enseigne et carré), affiches rouge et jaune ; pierre sculptée gris-brun au-dessus
  forme en gros : marquise de verre inclinée sur toute la largeur, dessous une suite de grandes vitres à montants fins, porte double à droite
  enseigne sur la rue : un drapeau rouge au nom blanc, à l'étage, vers le milieu
  signes distinctifs : le décor sculpté de vieille pierre gris-brun, à deux croisées, sur la moitié gauche, le burger et le cornet en néon blanc sur les vitres
  écart voulu : le premier mot de la petite ligne (un slogan de la marque) n'est pas repris ; son monogramme non plus, un burger à nous dans le carré rouge

Restaurant (`ita27-restaurant`)
  police : « SHINKO » en capitales bâton moyennes, blanches, petites (le quart de la largeur), centrées sur la retombée du store
  couleurs : tout noir (store, montants), pierre claire autour, porte à grand panneau vitré gris bleuté, petites lampes orange, une rouge à gauche
  forme en gros : long store noir incliné à haute retombée ; devanture sombre dessous, porte claire à droite
  enseigne sur la rue : aucune
  signes distinctifs : le noir uni, le nom petit et blanc, le chapelet de lampes sous le store
Les parasols gris de la terrasse et le second nom peint sur le store côté 25 ne sont pas dessinés. Vitrines : fond sombre à lueurs rondes, sans salle."""
import numpy as np

from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import glyphe

LIEU = 'capucines'

BRONZE, VERRE, SOMBRE, NOIR, TOILE, CLAIR, ORANGE, COEUR, ROUGE = (108, 88, 72), (70, 62, 46), (42, 32, 18), (42, 36, 18), (66, 58, 36), (150, 168, 184), (255, 144, 40), (255, 214, 140), (206, 30, 36)
PALE, BLANC_PUR, HALO = (214, 200, 170), (255, 255, 255), (104, 76, 36)
BLANC, PIERRE, MOULURE = (250, 248, 242), (92, 78, 58), (140, 122, 94)
NOM, LIGNE = 'Quik', 'Burger Restaurant'


def mot(l, z, fond, texte, w, h, e, pied=None, esp=0.17, px=90, q=0.0):
    """Une plaque au fond uni (celui de ce qu'elle couvre) : `texte` de `w` de large, capitales de `h`, gras et serré.
    `q` : la première lettre à part, de `q` de large (un Q ordinaire, étroit, à queue franche)."""
    p = Panneau(l, z, px, fond); x = (l - w) / 2; y = (z - h) / 2 if pied is None else pied; reste = texte
    if q:
        p.baton(x, x + q, y, h, texte[0], BLANC_PUR, e=e); x += q + 0.3 * e * h + 0.03; w -= q + 0.3 * e * h + 0.03; reste = texte[1:]
    p.baton(x, x + w, y, h, reste, BLANC_PUR, e=e, esp=esp)
    if 'i' in reste:   # le point du i se collait à son fût : on rouvre le jour, au fond de la plaque
        g = [glyphe(c)[0] + esp for c in reste]; kx = (w - e * h) / (sum(g) - esp); u = x + e * h / 2 + sum(g[:reste.index('i')]) * kx
        p.rect(u - e * h * 0.6, y + 0.62 * h, u + e * h * 0.6, y + 0.72 * h, fond)
    return p.fini()


def burger(d, k, cx, cy, t, c, e):
    """Notre burger au trait : deux pains et la garniture ; (cx, cy) en texels de la plaque."""
    w = round(e * k); L = lambda P: d.line([(cx + u * t * k, cy - v * t * k) for u, v in P], fill=c, width=w, joint='curve')
    L([(-0.46, 0.12), (-0.4, 0.34), (-0.18, 0.46), (0.18, 0.46), (0.4, 0.34), (0.46, 0.12), (-0.46, 0.12)])
    L([(-0.46, -0.06), (-0.22, -0.14), (0.0, -0.05), (0.22, -0.14), (0.46, -0.06)])
    L([(-0.44, -0.27), (0.44, -0.27), (0.36, -0.44), (-0.36, -0.44), (-0.44, -0.27)])


def images():
    r = {'italiens027-' + n: uni(c) for n, c in (('pale', PALE), ('bronze', BRONZE), ('sombre', SOMBRE), ('noir', NOIR), ('toile', TOILE), ('clair', CLAIR), ('orange', ORANGE), ('coeur', COEUR), ('rouge', ROUGE))}
    r['italiens027-ligne'] = mot(3.2, 0.44, BRONZE, LIGNE, 3.05, 0.34, 0.19, pied=0.05, esp=0.34, px=60)
    r['italiens027-nom'] = mot(1.45, 0.56, BRONZE, NOM, 1.35, 0.5, 0.24, pied=0.04, esp=0.3, px=64, q=0.4)
    r['italiens027-drapeau'] = mot(0.7, 0.8, ROUGE, NOM, 0.62, 0.3, 0.22, esp=0.3, px=64)
    r['italiens027-shinko'] = mot(1.75, 0.46, NOIR, 'SHINKO', 1.62, 0.34, 0.17, esp=0.3, px=64)
    # la verrière : verre fumé, reflet, chevrons clairs
    p = Panneau(4.2, 0.6, 24, VERRE); p.rect(0, 0.36, 4.2, 0.5, (100, 90, 68))
    for i in range(8): p.rect(i * 0.6, 0, i * 0.6 + 0.05, 0.6, (122, 112, 92))
    r['italiens027-verriere'] = p.fini()
    # le halo sourd de la salle : un rond fondu dans le noir
    d = np.hypot(*np.mgrid[-1:1:24j, -1:1:24j]); t = np.clip((1 - d) * 1.8, 0, 1)[..., None]
    r['italiens027-halo'] = (np.uint8(np.array(SOMBRE) + t * (np.array(HALO) - np.array(SOMBRE))), 1, 1, None)
    # le décor sculpté de l'étage, vieille pierre gris-brun : corniche, consoles, deux croisées, cartouche, panneaux creusés
    CREUX, BOIS = (58, 48, 34), (112, 92, 62)
    p = Panneau(3.0, 1.0, 34, PIERRE)
    for z0, z1, c in ((0.0, 0.06, CREUX), (0.06, 0.13, MOULURE), (0.13, 0.18, CREUX), (0.83, 0.87, CREUX), (0.87, 0.95, MOULURE), (0.95, 1.0, CREUX)): p.rect(0, z0, 3.0, z1, c)
    for x in (0.06, 0.46, 1.14, 1.76, 2.44, 2.84): p.rect(x, 0.03, x + 0.1, 0.2, MOULURE); p.rect(x + 0.06, 0.03, x + 0.1, 0.17, CREUX)
    for x in (0.54, 1.86):
        p.rect(x - 0.07, 0.2, x + 0.67, 0.81, MOULURE); p.rect(x, 0.24, x + 0.6, 0.76, CREUX); p.rect(x + 0.05, 0.27, x + 0.55, 0.73, BOIS)
        for u in (0.09, 0.33): p.rect(x + u, 0.3, x + u + 0.18, 0.7, (70, 66, 54)); p.rect(x + u, 0.52, x + u + 0.1, 0.7, (150, 138, 112))
    p.d.polygon([p.P(*c) for c in ((1.3, 0.72), (1.42, 0.8), (1.5, 0.75), (1.58, 0.8), (1.7, 0.72), (1.66, 0.36), (1.5, 0.2), (1.34, 0.36))], fill=MOULURE)
    p.d.ellipse([*p.P(1.39, 0.68), *p.P(1.61, 0.36)], fill=(112, 98, 74), outline=CREUX, width=2)
    for x in (0.1, 2.58): p.rect(x, 0.22, x + 0.32, 0.79, CREUX); p.rect(x + 0.04, 0.26, x + 0.28, 0.75, MOULURE); p.d.ellipse([*p.P(x + 0.07, 0.66), *p.P(x + 0.25, 0.36)], fill=PIERRE)
    for i in range(60): u, v = (i * 0.737) % 2.95, (i * 0.381) % 0.96; p.d.ellipse([*p.P(u, v + 0.04), *p.P(u + 0.05, v)], fill=CREUX if i % 2 else (116, 100, 76)) if not (0.45 < u < 1.2 or 1.77 < u < 2.52) else None
    r['italiens027-pierre'] = p.fini()
    # les néons blancs collés aux vitres
    for n in ('neon', 'cornet'):
        p = Panneau(0.9, 1.0, 32, SOMBRE); k = p.k
        if n == 'neon': burger(p.d, k, 0.45 * k, 0.5 * k, 0.82, BLANC, 0.06)
        else: p.d.line([p.P(*q) for q in ((0.2, 0.42), (0.45, 0.06), (0.7, 0.42), (0.16, 0.42), (0.14, 0.58), (0.28, 0.6), (0.28, 0.76), (0.44, 0.78), (0.5, 0.94), (0.62, 0.78), (0.72, 0.74), (0.7, 0.6), (0.78, 0.55), (0.74, 0.42))], fill=BLANC, width=round(0.055 * k), joint='curve')
        r['italiens027-' + n] = p.fini()
    # le carré rouge à notre burger, et l'affiche jaune et rouge
    p = Panneau(0.8, 0.8, 32, ROUGE); burger(p.d, p.k, 0.4 * p.k, 0.4 * p.k, 0.66, BLANC, 0.075); r['italiens027-carre'] = p.fini()
    p = Panneau(0.7, 1.1, 30, (238, 186, 40)); p.rect(0, 0.82, 0.7, 1.1, ROUGE); p.d.ellipse([*p.P(0.1, 0.66), *p.P(0.6, 0.42)], fill=(190, 110, 40)); p.rect(0.1, 0.36, 0.6, 0.44, (70, 130, 50)); p.rect(0.12, 0.28, 0.58, 0.36, (90, 40, 24))
    p.d.rounded_rectangle([*p.P(0.11, 0.28), *p.P(0.59, 0.16)], round(0.05 * p.k), fill=(200, 122, 46)); r['italiens027-affiche'] = p.fini()
    return r


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens027-' + nom)


def pente(F, s0, s1, d, zm, zb, nom, u=1.0, chant=BRONZE):
    """Un toit incliné du mur (`zm`) au bord (`d`, `zb`), et ses deux joues."""
    u0, u1, v0, v1 = F.R.uv('italiens027-' + nom, 0.0, u, 0.0, 1.0)
    F.E._verser(F.E.rasant, [F.q(s0, d, zb), F.q(s1, d, zb), F.q(s1, 0.06, zm), F.q(s0, 0.06, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.06, zm), F.q(s, d, zb), F.q(s, 0.06, zb)], (F.t[0] * g, F.t[1] * g, 0), chant, 1.0)


def lueur(F, s, z, r, d=-0.11):
    """Une lueur ronde : deux aplats en croix et le cœur."""
    a(F, s - r, s + r, z - r * 0.5, z + r * 0.5, d, 'orange'); a(F, s - r * 0.5, s + r * 0.5, z - r, z + r, d + 0.002, 'orange'); a(F, s - r * 0.45, s + r * 0.45, z - r * 0.45, z + r * 0.45, d + 0.004, 'coeur')


def rapide(F, s0, s1, H):
    """Grandes vitres à montants bronze sous la marquise de verre ; la petite ligne à gauche, le nom au-dessus de la porte ; la pierre sombre et le drapeau rouge à l'étage."""
    L = s1 - s0; X = lambda f: s0 + f * L
    D, ZB, ZF = 0.95, 3.12, 2.55
    a(F, s0, s1, 0.0, H, -0.12, 'sombre')
    for f, z, r in ((0.06, 1.55, 0.22), (0.27, 1.05, 0.28), (0.52, 1.3, 0.2), (0.74, 1.5, 0.3), (0.86, 1.1, 0.18)):   # les halos sourds de la salle
        F.mur(X(f) - r * 1.5, X(f) + r * 1.5, z - r * 1.2, z + r * 1.2, -0.113, 'italiens027-halo')
    for f, z, r in ((0.17, 2.1, 0.17), (0.29, 1.7, 0.09), (0.31, 2.35, 0.06), (0.46, 2.15, 0.19), (0.63, 1.85, 0.11), (0.72, 2.3, 0.07), (0.87, 1.55, 0.06), (0.94, 2.0, 0.15)):
        lueur(F, X(f), z, r)
    F.verre(s0 + 0.1, s1 - 0.1, 0.3, ZB, 0.0, False)
    for f in (0.0, 0.11, 0.22, 0.34, 0.46, 0.57, 0.68, 0.80, 0.91, 1.0):
        u = min(max(X(f), s0 + 0.06), s1 - 0.06); a(F, u - 0.06, u + 0.06, 0.0, ZB, 0.06, 'bronze')
    a(F, s0, s1, 0.0, 0.3, 0.05, 'bronze'); a(F, s0, s1, ZF - 0.12, ZF, 0.055, 'bronze')
    for f, g, z0, z1, n in ((0.015, 0.095, 0.55, 1.6, 'neon'), (0.125, 0.19, 0.8, 2.0, 'affiche'), (0.355, 0.43, 0.8, 1.75, 'carre'), (0.462, 0.572, 0.4, 2.2, 'cornet')):
        F.mur(X(f), X(g), z0, z1, 0.075, 'italiens027-' + n)
    # la tête de la marquise, bandeau bronze où tiennent les lettres
    a(F, s0, s1, ZF, ZB, D, 'bronze')
    pente(F, s0, s1, D, H, ZB, 'verriere')
    c = X(0.30); F.mur(c - 1.6, c + 1.6, ZF + 0.005, ZF + 0.445, D + 0.02, 'italiens027-ligne')
    c = X(0.80); F.mur(c - 0.725, c + 0.725, ZB - 0.56, ZB, D + 0.024, 'italiens027-nom')
    # à l'étage : la pierre sculptée sur la moitié gauche, et le drapeau rouge
    F.mur(X(0.03), X(0.5), H, H + 1.65, 0.2, 'italiens027-pierre')
    drapeau(F, X(0.555), H + 0.25, 'italiens027-drapeau', 0.7, 0.8, (150, 24, 30), d0=0.25)


def noir(F, s0, s1, H):
    """Tout noir dans la pierre claire : long store incliné à haute retombée, le nom centré, des lampes ; porte à grand panneau vitré à droite."""
    L = s1 - s0; X = lambda f: s0 + f * L
    D, ZB, ZF, ZM = 1.05, 3.05, 2.48, H - 0.14
    a(F, s0, s1, 0.0, H, -0.12, 'sombre')
    for f, z, r in ((0.08, 1.3, 0.16), (0.33, 1.15, 0.2), (0.47, 1.5, 0.13)):
        F.mur(X(f) - r * 1.6, X(f) + r * 1.6, z - r * 1.3, z + r * 1.3, -0.113, 'italiens027-halo')
    for f, z, r in ((0.1, 1.9, 0.09), (0.2, 2.2, 0.05), (0.27, 1.6, 0.06), (0.4, 2.05, 0.12), (0.5, 1.75, 0.05), (0.93, 1.8, 0.07)):
        lueur(F, X(f), z, r)
    F.verre(s0 + 0.3, X(0.55), 0.45, ZF, 0.0, False)
    for f, g in ((0.035, 0.07), (0.27, 0.3), (0.55, 0.62), (0.84, 0.89), (0.93, 0.965)):
        a(F, X(f), X(g), 0.0, ZF + 0.1, 0.06, 'noir')
    a(F, X(0.035), X(0.55), 0.0, 0.45, 0.05, 'noir'); a(F, X(0.89), X(0.965), 0.0, ZF, 0.04, 'noir')
    # la porte : un grand panneau vitré dans son cadre
    a(F, X(0.62), X(0.84), 0.0, 2.38, 0.065, 'noir'); a(F, X(0.645), X(0.815), 0.22, 2.26, 0.07, 'clair')
    # la pierre claire autour : deux jambages et le dessus
    a(F, s0, X(0.035), 0.0, H, 0.07, 'pale'); a(F, X(0.965), s1, 0.0, H, 0.07, 'pale'); a(F, X(0.035), X(0.965), ZM, H, 0.02, 'pale')
    g, d = X(0.03), X(0.97)
    a(F, g, d, ZF, ZB, D, 'noir')
    pente(F, g, d, D, ZM, ZB, 'toile', chant=TOILE)
    c = X(0.5); F.mur(c - 0.875, c + 0.875, ZF + 0.055, ZF + 0.515, D + 0.022, 'italiens027-shinko')
    for f, dz in ((0.12, 0.0), (0.21, 0.03), (0.3, 0.01), (0.43, 0.04), (0.52, 0.0)):
        a(F, X(f) - 0.05, X(f) + 0.05, ZF - 0.12 - dz, ZF - 0.02 - dz, D - 0.04, 'orange')
    a(F, X(0.045), X(0.075), ZF - 0.3, ZF - 0.08, D - 0.02, 'rouge')   # la lampe rouge à gauche


FACADES = {'ita27-rapide': rapide, 'ita27-restaurant': noir}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita27-rapide': ((0.0, 2.55, -0.05, (50, 44, 40)), (2.55, 3.12, 0.05, BRONZE), (3.12, None, 0.03, VERRE)),
        'ita27-restaurant': ((0.0, 2.48, -0.05, SOMBRE), (2.48, 3.05, 0.05, NOIR), (3.05, None, 0.03, TOILE))}
