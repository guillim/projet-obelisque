"""23, boulevard des Italiens (lieu `capucines`, T897). `qui_est_la.py` (29 déc. 2026) : « Le Vénitien » (bar), OpenStreetMap du 2025-11-19, petit indépendant : son vrai nom, écrit sans accent comme sur la rue ;
« Noodle inn » (restaurant), OpenStreetMap du 2026-08-30, mais les photos du 29 oct. 2026 montrent l'enseigne d'une chaîne de nouilles : nom proche « RED NODDLE » (`commerces.md`, « 23 I »), à confirmer.
Vu sur les photos Panoramax (14 à 18 m), regardées seulement. Le bar est à droite vu de la rue (à côté du 25), le restaurant à gauche.

Bar (`ita23-bar`)
  police : capitales bâton grasses, crème, sur un bandeau noir sous la corniche, les deux tiers de la largeur ; le même nom, plus petit et blanc, sur le lambrequin noir
  couleurs : noir franc, crème, rouge et noir rayés du store, corniche brun doré, lueurs ambrées à l'intérieur
  forme en gros : bandeau noir, long store incliné rayé à joues rouges, lambrequin noir, vitrage à montants noirs, porte en retrait au milieu, piles noires à affiches rouges
  enseigne sur la rue : aucune
  signes distinctifs : les rayures rouges et noires, les joues rouges, les chaises rouges de la terrasse

Restaurant (`ita23-restaurant`)
  police : bas de casse bâton grasses rouge vif sur un caisson rouge brique, précédées d'un rond blanc (bol dessiné par nous) ; petites capitales blanches penchées « HOMEMADE NOODLE » entre deux ronds sur le lambrequin
  couleurs : rouge brique du caisson, bordeaux du store, nom rouge-orangé éclairé, néons rouges dans la salle sombre
  forme en gros : caisson en saillie, auvent bordeaux court, montants rouges, porte en retrait à gauche, néons à droite
  enseigne sur la rue : aucune
  signes distinctifs : le caisson en saillie, les deux ronds blancs, les néons rouges
Vitrines : fonds sombres à lueurs rondes et inégales, sans salle. Les écrans publicitaires du montant ne sont pas dessinés."""
from PIL import ImageDraw, ImageFilter
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

NOIR, ROUGE, DORE, DORE_B, CREME, BLANC = (30, 16, 2), (176, 38, 32), (168, 128, 74), (104, 76, 44), (255, 232, 178), (250, 242, 228)
BRIQUE, BORDEAUX, VIF, MONTANT, PIERRE = (146, 74, 56), (92, 24, 24), (255, 56, 36), (118, 30, 30), (196, 184, 164)
MENU, SEUIL = (206, 78, 48), (70, 62, 56)


def nom(l, h, px, fond, texte, c, hc, x=None, e=0.2, esp=0.2, pente=0.0, halo=None):
    """Plaque de `l` × `h` m : `texte` centré, capitales de `hc` m, serré pour tenir ; même teinte que son fond."""
    p = Panneau(l, h, px, fond); w = large(texte, esp, e) * hc; k = min(1.0, (l - 0.1) / w); hc *= k; w *= k
    x = (l - w) / 2 if x is None else x; X, Y = p.P(x, (h - hc) / 2)
    if halo:
        g = Panneau(l, h, px, (0, 0, 0)); ecrire(g.d, X, Y, hc * g.k, texte, (255, 255, 255), e, esp, 'baton', pente)
        p.im.paste(halo, (0, 0), g.im.convert('L').filter(ImageFilter.GaussianBlur(0.025 * p.k)).point(lambda v: min(255, v * 2)))
    ecrire(p.d, X, Y, hc * p.k, texte, c, e, esp, 'baton', pente)
    return p


def rond(p, x, z, d, c=BLANC, f=BORDEAUX):
    """Rond blanc et son bol à baguettes, à nous."""
    k = p.k; e = p.d.ellipse; e([*p.P(x - d / 2, z + d / 2), *p.P(x + d / 2, z - d / 2)], fill=c)
    p.d.chord([*p.P(x - d * 0.3, z + d * 0.22), *p.P(x + d * 0.3, z - d * 0.3)], 0, 180, fill=f)
    for u in (-0.04, 0.1): p.d.line([p.P(x + d * u, z + d * 0.02), p.P(x + d * (u + 0.2), z + d * 0.36)], fill=f, width=max(1, round(d * 0.07 * k)))


def salle(l, h, px, fond, lueurs):
    """Fond sombre à lueurs rondes, floues et inégales : (x, z, diamètre, teinte)."""
    p = Panneau(l, h, px, fond)
    for x, z, d, c in lueurs: p.d.ellipse([*p.P(x - d / 2, z + d * 0.4), *p.P(x + d / 2, z - d * 0.4)], fill=c)
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.05 * p.k)); p.d = ImageDraw.Draw(p.im)
    return p


def images():
    r = {'italiens023-' + n: uni(c) for n, c in (('noir', NOIR), ('rouge', ROUGE), ('dore', DORE), ('doreb', DORE_B), ('brique', BRIQUE), ('bordeaux', BORDEAUX), ('montant', MONTANT),
                                                 ('pierre', PIERRE), ('menu', MENU), ('creme', CREME), ('seuil', SEUIL))}
    r['italiens023-nom-bar'] = nom(3.5, 0.5, 80, NOIR, 'LE VENITIEN', CREME, 0.38, e=0.2, esp=0.14).fini()
    r['italiens023-nom-lambrequin'] = nom(1.5, 0.24, 80, NOIR, 'LE VENITIEN', BLANC, 0.158, e=0.22, esp=0.14).fini()
    # la toile : rayures rouges et noires, en long de la pente
    p = Panneau(4.9, 0.1, 12, ROUGE)
    for i in range(8): p.rect(i * 0.6125 + 0.33, 0, i * 0.6125 + 0.6125, 0.1, (22, 16, 16))
    r['italiens023-raye'] = p.fini()
    p = salle(4.0, 2.3, 10, (32, 18, 6), ((0.5, 1.55, 0.2, (255, 190, 110)), (1.05, 1.0, 0.55, (92, 56, 30)), (1.55, 1.75, 0.12, (255, 214, 140)), (1.75, 1.7, 0.12, (240, 170, 80)), (2.3, 1.2, 0.3, (140, 88, 46)),
                                                               (2.75, 1.85, 0.18, (255, 200, 120)), (3.0, 0.7, 0.45, (70, 40, 28)), (3.45, 1.4, 0.22, (196, 120, 60)), (3.75, 1.75, 0.1, (255, 228, 170))))
    for x, z, n in ((1.2, 1.86, 5), (2.95, 1.7, 3)):           # deux lustres : des grappes de points chauds
        for i, (u, v) in enumerate(((0, 0), (-0.2, -0.08), (0.19, -0.05), (-0.09, 0.13), (0.11, 0.1))[:n]):
            q = 0.095 if i == 0 else 0.07; p.d.ellipse([*p.P(x + u - q, z + v + q), *p.P(x + u + q, z + v - q)], fill=(255, 230, 156))
    r['italiens023-salle-bar'] = p.fini()
    # les chaises rouges de la terrasse : dossiers ronds cannés, inégaux, pieds clairs
    p = Panneau(4.0, 0.86, 16, NOIR); k = p.k
    for x, z, w in ((0.3, 0.8, 0.44), (0.88, 0.7, 0.4), (1.38, 0.84, 0.46), (2.55, 0.74, 0.42), (3.1, 0.82, 0.46), (3.68, 0.68, 0.4)):
        p.d.rounded_rectangle([*p.P(x - w / 2, z), *p.P(x + w / 2, z - 0.46)], 0.18 * k, fill=(196, 46, 34))
        p.d.rounded_rectangle([*p.P(x - w / 2 + 0.08, z - 0.09), *p.P(x + w / 2 - 0.08, z - 0.34)], 0.08 * k, fill=(214, 130, 70))
        for u in (-0.3, 0.3): p.d.line([p.P(x + u * w, z - 0.4), p.P(x + u * w * 1.2, 0.02)], fill=(176, 134, 86), width=round(0.05 * k))
    r['italiens023-chaises'] = p.fini()
    # le caisson : bol blanc et nom rouge vif éclairé
    # lettres rondes et penchées, liseré de lumière claire puis cœur rouge vif
    p = Panneau(2.08, 0.5, 80, BRIQUE); hc = 1.5 / large('Red Noddle', 0.16, 0.2)
    for c, e in (((255, 196, 164), 0.29), (VIF, 0.18)): ecrire(p.d, *p.P(0.53, (0.5 - hc) / 2), hc * p.k, 'Red Noddle', c, e, 0.16 + (0.2 - e) * 0.8, 'baton', 0.18)
    rond(p, 0.25, 0.25, 0.4, f=BRIQUE)
    r['italiens023-nom-caisson'] = p.fini()
    p = nom(1.65, 0.26, 96, BORDEAUX, 'HOMEMADE NOODLE', BLANC, 1.18 / large('HOMEMADE NOODLE', 0.2, 0.16), e=0.16, esp=0.2)
    for x in (0.09, 1.56): rond(p, x, 0.13, 0.17)
    r['italiens023-nom-nouilles'] = p.fini()
    # une affiche claire : un bol, trois points, rien à lire
    p = Panneau(0.5, 0.7, 16, CREME); rond(p, 0.25, 0.44, 0.38, c=(196, 56, 34), f=CREME)
    for x in (0.12, 0.25, 0.38): p.d.ellipse([*p.P(x - 0.045, 0.19), *p.P(x + 0.045, 0.1)], fill=BORDEAUX)
    r['italiens023-affiche'] = p.fini()
    # la salle du restaurant : néons rouges en traits inégaux, lueurs chaudes
    p = salle(3.4, 2.4, 7, (34, 10, 10), ((0.6, 1.5, 0.3, (150, 46, 30)), (1.45, 1.9, 0.18, (255, 170, 100)), (2.2, 1.1, 0.5, (100, 40, 30)), (2.75, 1.7, 0.28, (196, 96, 60)), (3.1, 0.8, 0.2, (150, 60, 36))))
    for x0, z0, x1, z1 in ((1.7, 1.62, 2.45, 1.6), (2.55, 1.38, 3.3, 1.4), (1.55, 0.98, 2.1, 1.0), (2.35, 0.9, 3.15, 0.87), (0.2, 1.95, 0.62, 1.95)):
        p.d.line([p.P(x0, z0), p.P(x1, z1)], fill=(255, 62, 62), width=max(2, round(0.12 * p.k)))
    r['italiens023-salle-nouilles'] = p.fini()
    return r


def a(F, s0, s1, z0, z1, d, n):
    aplat(F, s0, s1, z0, z1, d, 'italiens023-' + n)


def toile(F, s0, s1, nom_, z0, z1, d0, d1, joue, bas=0.32):
    """Store incliné de `d0` (au mur, à `z0`) à `d1` (au bord, à `z1`), et ses deux joues."""
    u0, u1, v0, v1 = F.R.uv('italiens023-' + nom_, 0.01, 0.99, 0.2, 0.8)
    F.E._verser(F.E.rasant, [F.q(s0, d1, z1), F.q(s1, d1, z1), F.q(s1, d0, z0), F.q(s0, d0, z0)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, d0, z0), F.q(s, d1, z1), F.q(s, d1, z1 - bas), F.q(s, d0, z1 - bas + 0.02)], (F.t[0] * g, F.t[1] * g, 0), joue, 1.1)


def porte(F, p0, p1, zh, cadre):
    """Porte vitrée en retrait : joues sombres, cadre, poignée, seuil."""
    for u in (p0, p1): F.E.rel([F.q(u, -0.5, 0.02), F.q(u, 0.08, 0.02), F.q(u, 0.08, zh), F.q(u, -0.5, zh)], (F.t[0] * (1 if u == p0 else -1), F.t[1] * (1 if u == p0 else -1), 0), (36, 28, 24), 1.0)
    for u, w in ((p0 + 0.02, p0 + 0.11), (p1 - 0.11, p1 - 0.02)): a(F, u, w, 0.04, zh - 0.12, -0.38, cadre)
    a(F, p0 + 0.02, p1 - 0.02, zh - 0.12, zh, -0.38, cadre); a(F, p0, p1, 0.0, 0.06, -0.1, 'seuil')
    a(F, p1 - 0.24, p1 - 0.19, 0.95, 1.4, -0.36, 'dore')


def bar(F, s0, s1, H):
    """Bandeau noir lettré, store rayé à joues rouges, lambrequin noir lettré, vitrage à montants noirs, porte au milieu, piles à affiches rouges, chaises."""
    L = s1 - s0; X = lambda f: s0 + f * L; p0, p1 = X(0.38), X(0.62)
    for u, w in ((s0, p0), (p1, s1)):
        F.mur(u + 0.05, w - 0.05, 0.3, 2.7, -0.12, 'italiens023-salle-bar', ((u - s0) / L, (w - s0) / L))
        F.verre(u + 0.05, w - 0.05, 0.3, 2.45, 0.0, False)
    F.mur(p0, p1, 0.05, 2.7, -0.45, 'italiens023-salle-bar', (0.3, 0.55))
    porte(F, p0, p1, 2.45, 'noir')
    # piles des bouts, montants, traverse, soubassement
    for u, w in ((s0, X(0.11)), (X(0.9), s1)): a(F, u, w, 0.0, 2.45, 0.05, 'noir')
    for f in (0.245, 0.38, 0.62, 0.76): a(F, X(f) - 0.022, X(f) + 0.022, 0.0, 2.45, 0.06, 'noir')
    for u, w in ((X(0.11), p0), (p1, X(0.9))): a(F, u, w, 0.0, 0.34, 0.03, 'noir'); a(F, u, w, 1.95, 2.02, 0.055, 'noir')
    a(F, s0, s1, 2.4, 2.75, 0.04, 'noir')
    a(F, s0 + 0.08, X(0.11) - 0.06, 0.85, 1.55, 0.065, 'menu'); a(F, X(0.9) + 0.1, s1 - 0.12, 0.9, 1.7, 0.065, 'menu')
    F.mur(X(0.11), p0 - 0.05, 0.0, 0.86, 0.22, 'italiens023-chaises', (0.0, 0.42)); F.mur(p1 + 0.05, X(0.9), 0.0, 0.86, 0.22, 'italiens023-chaises', (0.6, 1.0))
    # bandeau et corniche
    a(F, s0, s1, 2.7, 3.68, 0.08, 'noir')
    F.mur(X(0.53) - 1.75, X(0.53) + 1.75, 3.14, 3.64, 0.085, 'italiens023-nom-bar')
    a(F, s0 - 0.05, s1 + 0.05, 3.68, 3.76, 0.11, 'doreb'); a(F, s0 - 0.08, s1 + 0.08, 3.76, 3.88, 0.17, 'dore')
    # le store incliné et son lambrequin
    toile(F, s0 + 0.04, s1 - 0.04, 'raye', 3.1, 2.68, 0.1, 1.1, ROUGE)
    a(F, s0 + 0.04, s1 - 0.04, 2.34, 2.68, 1.1, 'noir')
    F.mur(X(0.55) - 0.75, X(0.55) + 0.75, 2.39, 2.63, 1.108, 'italiens023-nom-lambrequin')
    for u, w in ((s0 + 0.04, s0 + 0.5), (s1 - 0.5, s1 - 0.04)): a(F, u, w, 2.2, 2.68, 1.115, 'rouge')     # les retours rouges des deux bouts


def nouilles(F, s0, s1, H):
    """Caisson brique en saillie, auvent bordeaux lettré, montants rouges, porte en retrait à gauche, néons à droite."""
    L = s1 - s0; X = lambda f: s0 + f * L; m = (s0 + s1) / 2; p0, p1 = X(0.2), X(0.5)
    F.mur(s0 + 0.05, p0, 0.3, 2.6, -0.12, 'italiens023-salle-nouilles', (0.0, 0.2)); F.mur(p0, p1, 0.05, 2.6, -0.45, 'italiens023-salle-nouilles', (0.1, 0.4))
    F.mur(p1, s1 - 0.05, 0.3, 2.6, -0.12, 'italiens023-salle-nouilles', (0.45, 1.0)); F.verre(p1, s1 - 0.05, 0.3, 2.6, 0.0, False)
    porte(F, p0, p1, 2.3, 'montant')
    for u, w in ((s0, s0 + 0.12), (p0 - 0.08, p0), (p1, p1 + 0.08), (X(0.74), X(0.74) + 0.06), (s1 - 0.12, s1)): a(F, u, w, 0.0, 2.6, 0.08, 'montant')
    a(F, p1 + 0.08, s1 - 0.12, 0.0, 0.34, 0.05, 'bordeaux'); a(F, s0, s1, 2.3, 2.6, 0.04, 'bordeaux')
    a(F, s0, s1, 2.6, H, 0.03, 'pierre')
    a(F, X(0.55), X(0.55) + 0.42, 0.8, 1.38, 0.0, 'affiche'); a(F, X(0.79), X(0.79) + 0.34, 1.1, 1.56, 0.0, 'affiche')
    # auvent court
    toile(F, s0 + 0.03, s1 - 0.03, 'bordeaux', 2.96, 2.68, 0.1, 1.05, (124, 36, 34), 0.5)
    a(F, s0 + 0.03, s1 - 0.03, 2.3, 2.68, 1.05, 'bordeaux')
    F.mur(s0 + 0.7, s0 + 2.35, 2.36, 2.62, 1.058, 'italiens023-nom-nouilles')
    # le caisson en saillie
    F.bloc(s0 + 0.02, s1 - 0.02, 0.0, 0.42, 2.99, 3.59, BRIQUE, 'gdhb')
    F.mur(s0 + 0.02, s1 - 0.02, 2.99, 3.59, 0.42, 'italiens023-brique')
    F.mur(s0 + 0.38, s0 + 2.46, 3.04, 3.54, 0.428, 'italiens023-nom-caisson')


FACADES = {'ita23-bar': bar, 'ita23-restaurant': nouilles}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita23-bar': ((0.0, 2.34, -0.05, NOIR), (2.34, 3.1, 0.3, (120, 30, 28)), (3.1, 3.7, 0.08, NOIR), (3.7, None, 0.02, DORE)),
        'ita23-restaurant': ((0.0, 2.3, -0.05, MONTANT), (2.3, 2.95, 0.25, BORDEAUX), (2.95, 3.6, 0.3, BRIQUE), (3.6, None, 0.02, PIERRE))}
