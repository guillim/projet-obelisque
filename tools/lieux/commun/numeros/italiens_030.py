"""30, boulevard des Italiens (lieu `capucines`, T875). `qui_est_la.py` (29 déc. 2026) : Jōyō (pub) fermé le 1er juin 2026 (Sirene), son successeur Shinko Grill le remplace ; Le Paradis du Fruit reste (OpenStreetMap).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. La façade de Shinko porte « SHINKO VIBE » (indépendant, tel que sur la rue) ; l'autre est une chaîne : nom de la table des marques.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Restaurant de gauche (`ita30-restaurant1`, Shinko)
  police : « SHINKO VIBE » en capitales bâton très grasses, larges et serrées, blanches, centrées dans un bandeau (capitales à 60 % de la hauteur du bandeau, nom d'un tiers de sa largeur)
  couleurs : bandeau gris moyen neutre bordé d'un filet crème, store blanc, vitrine très sombre à lueurs chaudes
  forme en gros : bandeau plein toute largeur, long store blanc incliné et profond, grande baie sombre à montants
  enseigne sur la rue : aucune
  signes distinctifs : le contraste bandeau sombre / store blanc

Restaurant de droite (`ita30-restaurant2`, Paradis du Fruit)
  police : « LE PARADIS DU FRUIT » en capitales étroites et hautes, gris ardoise, posées à même la pierre blanche, fines, sur environ 40 % de la façade, à gauche du centre (marge 24 %)
  couleurs : pierre blanc crème, store vert d'eau vif à lambrequin crème, baie sombre
  forme en gros : nom sur la pierre, long store vert incliné, baie sombre ; parasols blancs fermés devant
  enseigne sur la rue : aucune
  signes distinctifs : le store vert, les parasols blancs repliés (peints sur la vitre : un volume serait traversé par les passants)
Les baies sont des fonds sombres unis à lueurs, sans salle."""
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

BANDEAU, FILET, BLANC, SOMBRE = (162, 156, 140), (214, 200, 164), (236, 236, 232), (30, 28, 26)
PIERRE, ARDOISE, VERT, CREME = (232, 228, 216), (104, 106, 116), (58, 208, 158), (240, 234, 212)


def mots(l, h, texte, cap, large_max, c, fond, e, esp, px):
    """`texte` bâton centré sur une plaque de `l` × `h` m, capitales de `cap`, resserré à `large_max` mètres au plus."""
    w = large(texte, esp, e) * cap
    im = Panneau(w + 0.4 * cap, h, px, (0, 0, 0))
    ecrire(im.d, *im.P(0.2 * cap, (h - cap) / 2), cap * im.k, texte, (255, 255, 255), e, esp)
    k = min(1.0, large_max / w)
    g = im.im.convert('L').resize((round(im.im.width * k), im.im.height))
    t = Panneau(l, h, px, fond); g = g.resize((round(g.width * t.k / im.k), t.im.height))
    t.im.paste(c, ((t.im.width - g.width) // 2, 0), g)
    return t.fini()


def images():
    r = {'italiens030-bandeau': uni(BANDEAU), 'italiens030-filet': uni(FILET), 'italiens030-blanc': uni(BLANC), 'italiens030-sombre': uni(SOMBRE), 'italiens030-vitre': uni((40, 34, 30)),
         'italiens030-retombee': uni((198, 198, 194)), 'italiens030-bois': uni((86, 62, 44)), 'italiens030-pierre': uni(PIERRE), 'italiens030-vert': uni(VERT), 'italiens030-creme': uni(CREME)}
    r['italiens030-shinko'] = mots(3.5, 0.6, 'SHINKO VIBE', 0.43, 3.3, (252, 252, 250), BANDEAU, 0.32, 0.08, 80)
    r['italiens030-paradis'] = mots(3.2, 0.48, 'LE PARADY DU FRUIT', 0.38, 3.0, ARDOISE, PIERRE, 0.16, 0.2, 80)
    # trois parasols blancs repliés devant la baie, sur le fond sombre de la vitre
    g = Panneau(0.3, 0.3, 64, (40, 34, 30))
    for d, c in ((0.28, (62, 46, 34)), (0.2, (112, 78, 44)), (0.12, (196, 142, 78)), (0.05, (255, 214, 150))): g.d.ellipse([g.P(0.15 - d / 2, 0.15 + d / 2), g.P(0.15 + d / 2, 0.15 - d / 2)], fill=c)
    r['italiens030-lueur'] = g.fini()
    # parasols fermés : hauteurs, penchants et écarts inégaux
    p = Panneau(6.6, 1.9, 24, (40, 34, 30))
    for x, h, t in ((0.3, 1.86, 0.06), (1.05, 1.62, -0.12), (2.75, 1.78, 0.02), (4.6, 1.5, 0.13), (6.2, 1.82, -0.05)):
        p.d.line([p.P(x, 0.0), p.P(x + t, h - 0.8)], fill=(170, 170, 168), width=2)
        p.d.polygon([p.P(x + 2 * t, h), p.P(x + t - 0.18, h - 0.75), p.P(x + t - 0.07, h - 1.05), p.P(x + t + 0.1, h - 1.0), p.P(x + t + 0.2, h - 0.7)], fill=BLANC)
    r['italiens030-parasols'] = p.fini()
    return r


def baie(F, s0, s1, montants, teinte):
    """Glace sombre à lueurs, soubassement, montants, piles aux deux bords."""
    zs, zh = 0.3, 2.45
    aplat(F, s0 + 0.15, s1 - 0.15, 0.05, 3.12, -0.12, 'italiens030-vitre')
    L = s1 - s0
    for f, z, l in ((0.07, 1.82, 0.26), (0.23, 1.62, 0.18), (0.45, 2.02, 0.3), (0.58, 1.3, 0.16), (0.86, 1.88, 0.22)): aplat(F, s0 + f * L, s0 + f * L + l, z, z + l, -0.11, 'italiens030-lueur')
    F.verre(s0 + 0.15, s1 - 0.15, zs, zh, 0.0, False)
    aplat(F, s0, s1, 0.0, zs, 0.08, 'italiens030-sombre')
    for i in range(1, montants): m = s0 + L * i / montants; aplat(F, m - 0.035, m + 0.035, zs, zh, 0.04, teinte)
    for a, b in ((s0, s0 + 0.18), (s1 - 0.18, s1)): aplat(F, a, b, zs, zh + 0.5, 0.1, teinte)


def store(F, a, b, haut, bas, d, toile, lambrequin, c):
    """Store incliné profond (mur `haut`, bord `bas`, saillie `d`), lambrequin droit, deux flancs."""
    u0, u1, v0, v1 = F.R.uv(toile, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, d, bas), F.q(b, d, bas), F.q(b, 0.1, haut), F.q(a, 0.1, haut)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for s, g in ((a, -1), (b, 1)): F.E.rel([F.q(s, 0.1, haut), F.q(s, d, bas), F.q(s, 0.1, bas)], (F.t[0] * g, F.t[1] * g, 0), c)
    aplat(F, a, b, bas - 0.24, bas, d, lambrequin)


def shinko(F, s0, s1, H):
    haut = min(H - 0.05, 3.95); m = (s0 + s1) / 2
    baie(F, s0, s1, 5, 'italiens030-sombre')
    aplat(F, s0, s1, haut, H, 0.02, 'italiens030-pierre')
    # le bandeau anthracite entre deux filets crème, le nom au milieu
    aplat(F, s0, s1, 3.1, haut, 0.12, 'italiens030-bandeau'); F.plat(s0, s1, 0.0, 0.12, haut, FILET)
    for z0, z1 in ((3.1, 3.17), (haut - 0.07, haut)): aplat(F, s0, s1, z0, z1, 0.14, 'italiens030-filet')
    z = (3.1 + haut) / 2; F.mur(m - 1.75, m + 1.75, z - 0.3, z + 0.3, 0.15, 'italiens030-shinko')
    store(F, s0 + 0.1, s1 - 0.1, 3.1, 2.38, 1.4, 'italiens030-blanc', 'italiens030-retombee', BLANC)


def paradis(F, s0, s1, H):
    m = (s0 + s1) / 2
    baie(F, s0, s1, 4, 'italiens030-bois')
    F.mur(s0 + 0.5, s1 - 0.5, 0.3, 2.2, 0.02, 'italiens030-parasols')
    aplat(F, s0, s1, 2.95, H, 0.05, 'italiens030-pierre')
    z = (3.1 + min(H, 3.95)) / 2; l = min(3.2, s1 - s0 - 0.3); m = s0 + 0.43 * (s1 - s0); F.mur(m - l / 2, m + l / 2, z - 0.24, z + 0.24, 0.07, 'italiens030-paradis')
    store(F, s0 + 0.1, s1 - 0.1, 3.08, 2.36, 1.45, 'italiens030-vert', 'italiens030-creme', VERT)


FACADES = {'ita30-restaurant1': shinko, 'ita30-restaurant2': paradis}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita30-restaurant1': ((0.0, 2.1, -0.05, SOMBRE), (2.1, 3.1, 0.2, BLANC), (3.1, None, 0.02, BANDEAU)),
        'ita30-restaurant2': ((0.0, 2.1, -0.05, SOMBRE), (2.1, 3.0, 0.2, VERT), (3.0, None, 0.02, PIERRE))}
