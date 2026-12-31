"""23, rue d'Arcole (lieu `notredame`, T826). `qui_est_la.py` (29 déc. 2026) : Galerie Notre Dame et Aux Tours de Notre-Dame à dessiner (OpenStreetMap).
Vus sur les photos Panoramax des 25 et 28 juillet 2025, regardées seulement ; la porte en bois de l'immeuble, entre les deux, est dessinée en aplat.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Galerie Notre Dame (`galerie`)
  police : « GALERIE NOTRE DAME » en capitales bâton fines et espacées, blanches, sur le lambrequin ; aucune autre ligne
  couleurs : store rouge sombre, lambrequin plus foncé, deux rabats brun orangé aux bouts, menuiseries noires, montant gris à gauche
  forme en gros : store en pente sur toute la largeur ; dessous, deux glaces et la porte au milieu
  enseigne sur la rue : aucune
  signes distinctifs : les deux rabats brun orangé du store

Aux Tours de Notre-Dame (`tours`)
  police : « CAFE » en capitales bâton blanches très grasses sur la joue gauche du store ; « AUX TOURS DE NOTRE DAME » en petites capitales blanches fines sur le lambrequin
  couleurs : store rouge vif, lambrequin rouge plus sombre à feston clair, menuiseries noires, piles de pierre crème, porte d'immeuble en bois à gauche
  forme en gros : grand store profond ; dessous, baies sombres entre piles claires
  enseigne sur la rue : la joue « CAFE » du store
  signes distinctifs : la guirlande d'ampoules chaudes sous le lambrequin"""
import math

from devantures_outils import Panneau, aplat, uni

LIEU = 'notredame'

ROUGE, SOMBRE, RABAT = (192, 44, 32), (160, 32, 28), (206, 112, 60)            # Galerie : toile, lambrequin, rabats
VIF, VIFSOMBRE, FESTON = (252, 92, 44), (212, 46, 32), (240, 224, 208)        # le café : toile, lambrequin, feston
BLANC, NOIR, FOND, GRIS = (244, 240, 236), (30, 27, 26), (40, 30, 25), (162, 144, 116)
CREME, AMPOULE = (208, 196, 174), (255, 208, 130)
PALE = (218, 196, 188)                                                        # le petit nom du café, blanc passé
HL = 0.4                                                                      # hauteur des lambrequins
L_G, L_C, PORTE = 5.4, 6.6, 1.2                                             # `PORTE` : la porte de l'immeuble, à gauche du café
BOIS = (132, 82, 42)


def images():
    """Les plaques : lambrequins nommés, joue « CAFE », toiles et teintes peintes."""
    r = {}
    g = Panneau(L_G, HL, 110, SOMBRE); 
    for a, b, mot in ((0.36, 2.1, 'GALERIE'), (2.45, 3.75, 'NOTRE'), (4.1, 5.1, 'DAME')): g.baton(a, b, 0.11, 0.18, mot, BLANC, 0.09, 0.0, 0.42)
    r['arcole023-galerie'] = g.fini()
    l = L_C - PORTE; t = Panneau(l, HL, 110, VIFSOMBRE); t.baton(2.95, l - 0.3, 0.15, 0.13, 'AUX TOURS DE NOTRE DAME', PALE, 0.11, 0.0, 0.36)
    for k in range(round(l / 0.22)): x = 0.11 + k * 0.22; t.d.ellipse([*t.P(x - 0.11, 0.075), *t.P(x + 0.11, -0.075)], fill=FESTON)
    t.rect(0, 0.04, l, 0.075, FESTON); r['arcole023-tours'] = t.fini()
    c = Panneau(1.5, 0.9, 120, VIF); c.baton(0.14, 1.26, 0.07, 0.32, 'CAFE', BLANC, 0.155, 0.0, 0.46); r['arcole023-cafe'] = c.fini()
    # derrière les glaces : un fond brun et quelques lueurs chaudes, sans pièce de plus
    f = Panneau(1.2, 2.0, 16, FOND)
    for x, z, a, q in ((0.3, 1.55, 0.09, (150, 104, 58)), (0.85, 1.62, 0.07, (176, 128, 70)), (0.55, 0.95, 0.2, (76, 52, 36)), (0.95, 0.7, 0.13, (96, 64, 40))): f.d.ellipse([*f.P(x - a, z + 0.6 * a), *f.P(x + a, z - 0.6 * a)], fill=q)
    r['arcole023-fond'] = f.fini()
    for nom, q in (('rouge', ROUGE), ('rabat', RABAT), ('vif', VIF), ('gris', GRIS), ('creme', CREME), ('bois', BOIS), ('lueur', AMPOULE)): r['arcole023-' + nom] = uni(q)
    return r


def toile(F, nom, pts, uv=((0.3, 0.3), (0.7, 0.3), (0.7, 0.7), (0.3, 0.7)), vers=None):
    """Quatre coins (s, d, z) d'une toile ou d'une joue, peints ; `vers` : la normale, qui fixe aussi le côté vu (la façade sinon)."""
    a, b, c, e = F.R.uv(nom, 0, 1, 0, 1); F.E._verser(F.E.rasant, [F.q(*p) for p in pts], vers or (*F.jour, 0), None, uv=[(a + (b - a) * u, c + (e - c) * v) for u, v in uv])


def store(F, s0, s1, z, d, chute, nom, dessous):
    """La toile en pente, de `z` au mur à `z - chute` à `d` mètres, et son dessous ; son ombre au sol."""
    zb = z - chute; toile(F, nom, ((s0, d, zb), (s1, d, zb), (s1, 0.1, z), (s0, 0.1, z))); F.plat(s0, s1, 0.1, d, z - 0.04, dessous, False, z1=zb - 0.04)
    F.E.couverts.append([F.q(s, e, 0)[:2] for s, e in ((s0, 0), (s0, d), (s1, d), (s1, 0))])


def baie(F, a, b, z0, z1, porte=False):
    """Une glace noire devant son fond sombre ; `porte` : le montant du milieu et la poignée."""
    aplat(F, a, b, z0, z1, -0.06, ('arcole023-fond', (0, 1), (0, 1))); F.verre(a, b, z0, z1, 0.0, False)
    if porte:
        m = (a + b) / 2; F.pan(m - 0.04, m + 0.04, z0, z1, 0.015, (52, 50, 48)); F.pan(m + 0.09, m + 0.14, 0.95, 1.35, 0.02, (176, 172, 160))


def galerie(F, s0, s1, H):
    """Store rouge sombre à deux rabats brun orangé, le nom sur le lambrequin ; montant gris, deux glaces et la porte au milieu."""
    k = (s1 - s0) / L_G; X = lambda m: s0 + m * k; z = min(H - 0.05, 3.55); zl = z - 0.9; bas = zl - 0.02; dp = 1.15
    baie(F, X(0.52), X(1.9), 0.5, bas); F.pan(X(0.52), X(1.9), 0, 0.5, 0.06, NOIR); baie(F, X(2.02), X(3.45), 0.05, bas, True); baie(F, X(3.57), X(5.0), 0.5, bas); F.pan(X(3.57), X(5.0), 0, 0.5, 0.06, NOIR)
    aplat(F, X(0.0), X(0.52), 0, zl, 0.11, 'arcole023-gris')
    F.pan(X(5.0), s1, 0, zl, 0.1, (62, 66, 62)); F.joue(X(5.0), -0.02, 0.1, 0, zl, NOIR, -1)
    for a, b in ((1.9, 2.02), (3.45, 3.57)): F.pan(X(a), X(b), 0, zl, 0.1, NOIR)
    F.pan(s0, s1, zl, H, 0.02, (62, 34, 30))
    store(F, s0, s1, z, dp, z - zl - HL, 'arcole023-rouge', (92, 28, 26))
    F.mur(s0, s1, zl, zl + HL, dp, 'arcole023-galerie')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, 0.1, dp, zl, zl + HL, SOMBRE, g)
    # les rabats : un pan de toile brun orangé qui avance à chaque bout
    for a, b in ((0.0, 0.62), (L_G - 0.62, L_G)): toile(F, 'arcole023-rabat', ((X(a), dp + 0.14, zl + HL + 0.04), (X(b), dp + 0.14, zl + HL + 0.04), (X(b), 0.14, z + 0.05), (X(a), 0.14, z + 0.05)))


def tours(F, s0, s1, H):
    """Grand store rouge vif, « CAFE » sur sa joue gauche, le nom en petit sur le lambrequin à feston, guirlande ; glaces noires entre piles crème."""
    k = (s1 - s0) / L_C; X = lambda m: s0 + m * k; z = min(H - 0.05, 3.6); zl = z - 0.98; bas = zl - 0.05; dp = 1.5; zh = zl + HL
    baie(F, X(1.45), X(2.0), 0.05, bas, True); baie(F, X(2.05), X(3.1), 0.6, bas); baie(F, X(3.55), X(4.65), 0.6, bas); baie(F, X(4.8), X(6.3), 0.6, bas); F.pan(X(2.05), X(6.3), 0, 0.6, 0.06, NOIR)
    for a, b in ((PORTE, 1.45), (3.1, 3.55), (6.3, L_C)): aplat(F, X(a), X(b), 0, zl, 0.11, 'arcole023-creme')
    for x, g in ((3.1, -1), (3.55, 1)): F.joue(X(x), -0.06, 0.11, 0, zl, (178, 166, 146), g)
    F.pan(X(4.65), X(4.8), 0, zl, 0.1, NOIR)
    F.pan(s0, s1, zl, H, 0.02, CREME)
    # la porte de bois de l'immeuble dans sa pierre : le store du café commence après elle, sa joue reste dégagée
    g = X(PORTE); aplat(F, X(0.0), g, 0, zl, 0.11, 'arcole023-creme'); aplat(F, X(0.16), X(1.04), 0, 2.45, 0.12, 'arcole023-bois')
    store(F, g, s1, z, dp, z - zh, 'arcole023-vif', (110, 34, 26))
    F.mur(g, s1, zl, zh, dp, 'arcole023-tours'); F.joue(s1, 0.1, dp, zl, zh, VIFSOMBRE, 1)
    # la joue gauche : « CAFE » en grand, lu depuis le bout nord de la rue
    s = g - 0.02; toile(F, 'arcole023-cafe', ((s, 0.1, z), (s, dp + 0.01, zh + 0.04), (s, dp + 0.01, zl - 0.02), (s, 0.1, zl - 0.02)), ((0, 1), (1, (zh - zl + 0.06) / (z - zl + 0.02)), (1, 0), (0, 0)), (-F.t[0], -F.t[1], 0))
    # la guirlande
    for i in range(6): x = g + (s1 - g) * (i + 0.5) / 6; aplat(F, x - 0.06, x + 0.06, zl - 0.13, zl - 0.01, dp - 0.03, 'arcole023-lueur')


FACADES = {'galerie': galerie, 'tours': tours}
# vue d'un lieu voisin : (bas, haut, saillie, teinte)
LOIN = {'galerie': ((0.0, 2.6, -0.05, NOIR), (2.6, 3.5, 0.06, ROUGE)), 'tours': ((0.0, 2.9, -0.05, NOIR), (2.9, 3.55, 0.06, VIF))}
