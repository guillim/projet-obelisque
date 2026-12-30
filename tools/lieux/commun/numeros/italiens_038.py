"""38, boulevard des Italiens (lieu `capucines`, T898). `qui_est_la.py` (29 déc. 2026) : Boggi (habillement) et Calzedonia (habillement), OpenStreetMap du
2025-08-26, rien contre eux. Le musée (fanions magenta) : OSM le donne au n° 30, à moins de 12 m ; il est dessiné ici, à confirmer. Noms du jeu (`commerces.md`) :
Bogi, Paradoxe Museum, Calzédonio. Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (23 à 26 m). Le mur est en pierre très claire.
Mètres depuis l'ouest (bord gauche vu de la rue) et depuis le trottoir. Arcs tassés sous l'entablement du jeu (3,6 à 4,2 m ; sur la photo environ 4,9 m).

Habillement (`ita38-vetements`, trois baies)
  police : capitales à empattements grasses, blanc cassé, sur un panneau plat bleu marine ; petite ligne « MILANO » espacée dessous
  couleurs : pierre très claire, panneau et stores bleu marine, vitrines noires, rayons blancs des impostes en éventail
  forme en gros : trois arcs à éventail, sous chacun le panneau puis un store profond ; entre les baies, porte étroite et petite fenêtre
  enseigne sur la rue : aucune
  signes distinctifs : les trois éventails et les trois stores marine identiques
Musée et lingerie (`ita38-musee` : la clef était à la place du front noir)
  police : fanion : capitales bâton grasses blanches sur deux lignes ; bandeau noir : capitales bâton grasses blanches, larges
  couleurs : magenta vif et jaune, bandeau noir, vitrine verdâtre, pierre claire
  forme en gros : deux arcades blanches à éventail : fanion magenta sur l'entrée à gauche, bandeau noir entre deux piliers à droite
  enseigne sur la rue : aucune
  signes distinctifs : le fanion magenta et le rideau jaune de l'entrée, à côté du bandeau noir
Le premier fanion magenta (trait illisible), l'affiche et le passage (y 140 à 146) ne sont pas dessinés.
Vitrines : silhouettes peintes (habillement, entrée du musée) ou lueurs rondes, pas de salle."""
import math

from PIL import ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

PIERRE, JOINT, MARINE, TOILE, MAGENTA, NOIR, VITRE = (232, 224, 208), (186, 176, 158), (38, 52, 92), (176, 180, 190), (232, 30, 140), (24, 21, 18), (36, 31, 28)
BLANC = (244, 240, 230)
PILIER, VERT = (250, 247, 238), (44, 70, 60)

# le relevé ferme les murs de ce numéro de y 124,3 (rue de la Chaussée-d'Antin) à 158,2 ; les places vues sur les photos, décalées d'environ 8 m par
# leur géolocalisation, s'y rangent ; la maison change à y 146, aucune devanture n'est à cheval
# le relevé ferme les murs de ce numéro de y 124,3 (rue de la Chaussée-d'Antin) à 158,2 ; les places vues sur les photos, décalées d'environ 8 m par
# leur géolocalisation, s'y rangent. La maison change à y 146 et la liste du lieu a deux clefs (38 devantures en tout, t853) : la seconde porte le second fanion
# et le front noir ; le premier fanion et le passage (y 140 à 146) restent le mur ordinaire.
LIGNES = {'ita38-vetements': ('N', 132.1, 14.2, 'ita38-vetements', '', 'homme', 'T', 'noir', {}),
          'ita38-musee': ('N', 152.2, 11.7, 'ita38-musee', '', 'ecran', 'T', 'clair', {})}


def plaque(l, h, fond, lignes, PX=110):
    """Lignes centrées (texte, pied, hauteur, largeur, trait, écart, genre, teinte), en mètres."""
    p = Panneau(l, h, PX, fond)
    for texte, z, ht, w, e, esp, genre, c in lignes:
        nat = large(texte, esp, e) * ht
        im = Panneau(nat + 0.2, ht * 1.6, PX, fond); ecrire(im.d, *im.P(0.1, ht * 0.25), ht * im.k, texte, c, e, esp, genre)
        bb = im.im.crop((round(0.1 * im.k - e * ht * im.k), 0, round((0.1 + nat) * im.k + e * ht * im.k), im.im.height))
        g = bb.resize((round(w * p.k), round(bb.height * p.k / im.k)))
        p.im.paste(g, (round((p.im.width - g.width) / 2), round(p.P(0, z + ht * 1.35)[1])))
    return p.fini()


def images():
    r = {'italiens038-' + n: uni(c) for n, c in (('pierre', PIERRE), ('joint', JOINT), ('marine', MARINE), ('toile', TOILE), ('magenta', MAGENTA),
                                                  ('noir', NOIR), ('vitre', VITRE), ('pilier', PILIER), ('vert', VERT))}
    r['italiens038-bogi'] = plaque(2.3, 0.52, MARINE, (('BOGI', 0.17, 0.27, 1.45, 0.2, 0.2, 'plume', BLANC), ('MILANO', 0.04, 0.085, 0.7, 0.14, 0.5, 'baton', BLANC)), 82)
    r['italiens038-musee'] = plaque(2.3, 0.52, MAGENTA, (('PARADOXE', 0.25, 0.19, 2.05, 0.22, 0.24, 'baton', BLANC), ('MUSEUM', 0.03, 0.18, 1.5, 0.22, 0.3, 'baton', BLANC)), 82)
    r['italiens038-calz'] = plaque(2.3, 0.52, NOIR, (('CALZÉDONIO', 0.06, 0.3, 2.18, 0.28, 0.2, 'baton', BLANC),), 82)
    for i in range(3): r[f'italiens038-vit{i}'] = vitrine(i)
    r['italiens038-entree'] = entree()
    return r


def peinture(l, h, fond, px, formes):
    """Silhouettes peintes en mètres (x depuis la gauche, z depuis le sol), adoucies puis réduites à `px` texels par mètre."""
    p = Panneau(l, h, 3 * px, fond)
    for genre, c, pts in formes:
        if genre == 'o':
            x, z, rx, rz = pts; p.d.ellipse([*p.P(x - rx, z + rz), *p.P(x + rx, z - rz)], fill=c)
        else:
            p.d.polygon([p.P(x, z) for x, z in pts], fill=c)
    p.t = (round(l * px), round(h * px)); p.im = p.im.filter(ImageFilter.GaussianBlur(1.6))
    return p.fini()


def mannequin(x, haut, bas, tete=(214, 184, 160)):
    """Un mannequin habillé, debout sur son socle : jambes, veste épaulée, tête."""
    return [('o', (70, 60, 52), (x, 0.14, 0.3, 0.06)),
            ('p', bas, [(x - 0.14, 0.18), (x - 0.03, 0.18), (x, 0.75), (x + 0.03, 0.18), (x + 0.14, 0.18), (x + 0.15, 0.98), (x - 0.15, 0.98)]),
            ('p', haut, [(x - 0.19, 0.9), (x + 0.19, 0.9), (x + 0.27, 1.45), (x + 0.1, 1.6), (x - 0.1, 1.6), (x - 0.27, 1.45)]),
            ('p', (232, 228, 220), [(x - 0.05, 1.6), (x + 0.05, 1.6), (x, 1.34)]),
            ('o', tete, (x, 1.76, 0.095, 0.125))]


def portant(x0, x1, z, teintes):
    """Des vestes et chemises pendues à une barre, chacune de sa teinte et de sa longueur."""
    f = [('p', (150, 130, 104), [(x0, z), (x1, z), (x1, z + 0.035), (x0, z + 0.035)])]
    w = (x1 - x0) / len(teintes)
    for i, c in enumerate(teintes):
        x = x0 + w * i; b = z - (0.62, 0.74, 0.55, 0.68)[i % 4]
        f.append(('p', c, [(x + 0.01, b), (x + w - 0.01, b), (x + w, z - 0.14), (x + w / 2, z), (x, z - 0.14)]))
    return f


def vitrine(i):
    """Les trois vitrines d'habillement, chacune la sienne : mannequins clair à veste orangée et brun, portants, lueurs."""
    lampes = (((0.4, 1.95, 0.12, 0.08), (1.75, 1.85, 0.09, 0.07)), ((1.1, 1.95, 0.14, 0.08), (0.3, 1.8, 0.08, 0.06)), ((1.9, 1.95, 0.11, 0.09), (0.8, 2.0, 0.08, 0.06)))[i]
    f = [('o', (96, 76, 54), ((1.55, 0.7, 1.2)[i], 1.15, 0.75, 0.8))] + [('o', (238, 204, 146), q) for q in lampes]
    orange, brun, clair = (226, 132, 58), (146, 96, 60), (222, 218, 206)
    if i == 0:
        f += portant(1.45, 2.2, 1.5, ((84, 96, 130), (176, 164, 144), (120, 82, 58), (60, 68, 92))) + mannequin(0.55, orange, clair) + mannequin(1.12, brun, (108, 90, 72))
    elif i == 1:
        f += portant(0.15, 1.2, 1.55, ((196, 190, 178), (92, 70, 52), (70, 82, 116), (158, 128, 96), (210, 204, 192))) + mannequin(1.7, brun, (196, 188, 170))
        f += [('p', (104, 80, 56), [(0.2, 0.2), (1.1, 0.2), (1.1, 0.55), (0.2, 0.55)]), ('o', (180, 160, 130), (0.5, 0.64, 0.2, 0.09))]
    else:
        f += portant(0.75, 1.55, 1.35, ((160, 152, 136), (66, 76, 108), (150, 104, 70))) + mannequin(0.4, (74, 84, 118), (150, 144, 132)) + mannequin(1.87, clair, (112, 92, 74))
    return peinture(2.3, 2.1, (38, 31, 27), 28, f)


def entree():
    """Sous le fanion du musée : panneau magenta à gauche, rideau jaune à plis à droite, taches rondes dans le passage sombre."""
    f = [('p', (222, 36, 136), [(0.08, 0.25), (0.62, 0.25), (0.62, 1.95), (0.08, 1.95)]), ('o', (248, 150, 200), (0.34, 1.45, 0.2, 0.26)),
         ('o', (246, 206, 60), (0.3, 0.7, 0.14, 0.17)), ('o', (164, 40, 112), (1.05, 1.35, 0.3, 0.42)), ('o', (236, 92, 168), (1.22, 0.62, 0.17, 0.2)),
         ('p', (240, 196, 36), [(1.55, 0.0), (2.16, 0.0), (2.2, 2.2), (1.66, 2.2), (1.74, 1.15)])]
    f += [('p', (188, 140, 24), [(x, 0.0), (x + 0.07, 0.0), (x + 0.14, 2.2), (x + 0.09, 2.2)]) for x in (1.7, 1.9)]
    return peinture(2.3, 2.2, (40, 24, 36), 24, f)


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens038-' + nom)


def disque(F, s, z, rx, rz, d, c, k=1.0, n=6, biais=0.3):
    """Lueur ronde, un peu irrégulière, à demi fondue dans la vitre sombre."""
    c = tuple((3 * v + 2 * w) // 5 for v, w in zip(c, VITRE))
    P = [F.q(s + rx * math.cos(2 * math.pi * i / n + biais) * (1.0, 0.82, 1.12)[i % 3], d, z + rz * math.sin(2 * math.pi * i / n + biais)) for i in range(n)]
    F.E.rel(P, (*F.n, 0), c, k, lampe=True)


def arc(F, c, r, zb, zh, d=0.03):
    """Imposte en éventail : demi-disque de vitre sombre, cinq rayons et l'appui blancs."""
    rz = zh - zb; Q = lambda t, q=1.0: (c + r * q * math.cos(t), zb + rz * q * math.sin(t))
    T = [math.pi * i / 6 for i in range(7)]
    F.E.rel([F.q(u, d, z) for u, z in map(Q, T)], (*F.n, 0), (52, 62, 66), 1.0)
    for i in (1, 2, 3, 4, 5):
        t = math.pi * i / 6; u, z = Q(t, 0.96); nx, nz = -math.sin(t) * 0.04, math.cos(t) * 0.04
        F.E.rel([F.q(c - nx, d + 0.01, zb - nz), F.q(u - nx, d + 0.01, z - nz), F.q(u + nx, d + 0.01, z + nz), F.q(c + nx, d + 0.01, zb + nz)], (*F.n, 0), BLANC, 1.5, lampe=True)
    a(F, c - r - 0.05, c + r + 0.05, zb - 0.07, zb, d + 0.015, 'pierre')


def pierre(F, s0, s1, H, trous):
    """Le mur de pierre claire, découpé autour des baies, à joints horizontaux sur les trumeaux."""
    x = s0
    for u, v, z in trous + [(s1, s1, 0)]:
        if u - x > 0.02:
            a(F, x, u, 0.0, H, 0.0, 'pierre')
            for h in (0.6, 1.4, 2.2): a(F, x, u, h, h + 0.025, 0.006, 'joint')
        if v > u: a(F, u, v, z, H, 0.0, 'pierre')
        x = v


def store(F, s0, s1, z0, z1, d, toile, joue):
    """Store profond : toile inclinée du mur (z1) au bord (z0, saillie d), retombée et joues."""
    u0, u1, v0, v1 = F.R.uv('italiens038-' + toile, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(s0, d, z0), F.q(s1, d, z0), F.q(s1, 0.05, z1), F.q(s0, 0.05, z1)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    a(F, s0, s1, z0 - 0.16, z0, d, 'marine')
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.05, z1), F.q(s, d, z0), F.q(s, d, z0 - 0.16), F.q(s, 0.05, z1 - 0.42)], (F.t[0] * g, F.t[1] * g, 0), joue, 1.1)


def vetements(F, s0, s1, H):
    """Trois baies : éventail, bandeau marine au nom, store gris-bleu profond, vitrine peinte ; entre elles une porte étroite sous une petite fenêtre."""
    L = s1 - s0; pas = L / 3; baies = [s0 + pas * (i + 0.5) for i in range(3)]; zr = H - 0.02
    portes = [s0 + pas, s0 + 2 * pas]
    trous = sorted([(c - 1.15, c + 1.15, 3.07) for c in baies] + [(p - 0.4, p + 0.4, 2.35) for p in portes])
    pierre(F, s0, s1, H, trous)
    for i, c in enumerate(baies):
        F.mur(c - 1.15, c + 1.15, 0.0, 2.1, -0.16, f'italiens038-vit{i}')
        a(F, c - 1.15, c + 1.15, 2.1, 2.55, -0.16, 'vitre')
        for s in (c - 1.15, c + 0.01 + 0.2 * (i - 1), c + 1.09): a(F, s, s + 0.06, 0.0, 2.1, -0.04, 'noir')
        arc(F, c, 1.1, 3.14, zr)
        F.mur(c - 1.15, c + 1.15, 2.55, 3.07, 0.06, 'italiens038-bogi')
        store(F, c - 1.15, c + 1.15, 2.1, 2.55, 1.05, 'toile', TOILE)
    for p in portes:
        a(F, p - 0.4, p + 0.4, 0.0, 2.35, -0.25, 'noir')
        a(F, p - 0.32, p + 0.32, 2.65, 3.25, 0.012, 'vitre')
        a(F, p - 0.025, p + 0.025, 2.65, 3.25, 0.018, 'pierre')


def musee(F, s0, s1, H):
    """Deux arcades blanches pareilles, sous un éventail entier : l'entrée du musée sous son fanion magenta ; le bandeau noir entre deux piliers, vitrine
    verdâtre dessous. Entre elles et à droite, une porte étroite sous sa petite fenêtre."""
    m, c = s0 + 2.3, s0 + 7.1; portes = (s0 + 4.7, s0 + 9.7)
    pierre(F, s0, s1, H, sorted([(x - 1.15, x + 1.15, 2.72) for x in (m, c)] + [(p - 0.4, p + 0.4, 2.15) for p in portes]))
    for x in (m, c):
        arc(F, x, 1.15, 2.8, H - 0.01)
        for g in (-1, 1): a(F, x + g * 1.27 - 0.12, x + g * 1.27 + 0.12, 0.0, 2.74, 0.06, 'pilier')
    F.mur(m - 1.15, m + 1.15, 0.0, 2.2, -0.16, 'italiens038-entree')
    F.mur(m - 1.15, m + 1.15, 2.2, 2.72, 0.07, 'italiens038-musee')
    a(F, c - 1.15, c + 1.15, 0.0, 2.2, -0.2, 'vert')
    for x, z, rx, rz, col in ((-0.6, 1.2, 0.17, 0.3, (172, 190, 156)), (0.15, 1.65, 0.2, 0.17, (214, 206, 164)), (0.68, 0.85, 0.15, 0.22, (150, 176, 150))):
        disque(F, c + x, z, rx, rz, -0.19, col, 0.9, n=8, biais=x)
    for x in (-1.15, -0.4, 1.09): a(F, c + x, c + x + 0.06, 0.0, 2.2, -0.04, 'noir')
    F.mur(c - 1.15, c + 1.15, 2.2, 2.72, 0.07, 'italiens038-calz')
    for p in portes:
        a(F, p - 0.4, p + 0.4, 0.0, 2.15, -0.25, 'vitre')
        a(F, p - 0.3, p + 0.3, 2.45, 3.0, 0.012, 'vitre')
        a(F, p - 0.025, p + 0.025, 2.45, 3.0, 0.018, 'pierre')


FACADES = {'ita38-vetements': vetements, 'ita38-musee': musee}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita38-vetements': ((0.0, 2.1, -0.05, VITRE), (2.1, 3.07, 0.05, (60, 70, 104)), (3.07, None, 0.02, (214, 206, 190))),
        'ita38-musee': ((0.0, 2.2, -0.05, VITRE), (2.2, 2.72, 0.05, (90, 52, 76)), (2.72, None, 0.02, (214, 206, 190)))}
