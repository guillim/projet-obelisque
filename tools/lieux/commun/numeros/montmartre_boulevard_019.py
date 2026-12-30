"""19, boulevard Montmartre (lieu `montmartre`, T907). `qui_est_la.py` : une enseigne de beignets, dans OpenStreetMap (2026-08-30), Sirene (actif) et la Ville, lue sur les
photos Panoramax du 29 oct. 2026 (regardées seulement). Le distributeur sans nom du 19-21 (fermé) n'est pas redessiné : il est à la banque voisine.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir, mesurés sur une photo redressée (front de 9,4 m, 6,5 m de haut).

Le café (`mon19-cafe`, « Dindin' » : nom de jeu de la marque)
  police : « DINDIN' » en capitales bâton très grasses et serrées, orange rouge à tranche sombre, 0,33 m de haut sur 1,6 m, sans panneau, deux fois : au milieu de chaque travée (2,3 et 7,1 m)
  couleurs : piliers et bandeau gris-brun sombre, lettres orange rouge, baies sombres à reflets, affiches orange et blanches, chaises orange
  forme en gros : deux niveaux vitrés, deux travées de 3,25 m entre trois piliers gris-brun ; en haut cinq carreaux par travée ; en bas à gauche vitre à comptoir blanc, à droite porte en retrait
  enseigne sur la rue : un disque blanc en potence, haut sur le pilier de droite (dessin à nous : un beignet)
  signes distinctifs : les deux noms orange, les spots noirs à ampoule sur les piliers, le disque"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni

LIEU = 'montmartre'
# la feuille et l'ombre tirent fort au bleu en jeu ((27, 27, 28) peint sortait (9, 15, 29)) : les sombres se peignent chauds pour sortir neutres
NOIR, CADRE = (119, 108, 84), (52, 49, 24)                                      # les piliers, gris-brun sombre une fois en jeu
# la feuille rend ce front à 0,57-0,70 de la peinture : le bandeau se peint plus clair pour sortir à la teinte de la photo, et l'orange
# plafonne vers 158 de rouge (photo : 238), sa teinte gardée
BANDEAU, ORANGE, TRANCHE = (146, 132, 94), (255, 118, 30), (132, 40, 10)
REF_L, HAUT = 9.4, 6.5


# capitales très grasses, à nous : hauteur 1 ; (avance, pleins, évidements)
def _d():
    arc = lambda cx, rx, ry: [(cx + rx * np.cos(a), 0.5 + ry * np.sin(a)) for a in np.linspace(np.pi / 2, -np.pi / 2, 14)]
    return 0.86, [[(0.0, 0.0), (0.0, 1.0)] + arc(0.38, 0.48, 0.5)], [[(0.27, 0.76)] + arc(0.4, 0.21, 0.26) + [(0.27, 0.24)]]


LETTRES = {'D': _d(), 'I': (0.32, [[(0.0, 0.0), (0.0, 1.0), (0.32, 1.0), (0.32, 0.0)]], []),
           'N': (0.84, [[(0.0, 0.0), (0.0, 1.0), (0.29, 1.0), (0.58, 0.45), (0.58, 1.0), (0.84, 1.0), (0.84, 0.0), (0.55, 0.0), (0.26, 0.55), (0.26, 0.0)]], []),
           "'": (0.24, [[(0.02, 0.58), (0.07, 1.04), (0.28, 1.04), (0.2, 0.58)]], [])}
BAS, DESSUS = 3.45, 4.2                                                          # le bandeau
NOMS = (2.395, 7.095)                                                            # le milieu de chaque travée


def chaud(a):
    """Les sombres d'une plaque, réchauffés comme les teintes unies (les clairs gardent les leurs)."""
    v = a[0].astype(float); k = np.clip((110 - v.max(2)) / 50, 0, 1)[..., None]
    return (np.minimum(255, v * (1 + k * (np.array([1.45, 1.4, 0.5]) - 1))).astype(np.uint8), *a[1:])


def bandeau():
    """Le bandeau entier et ses deux « DINDIN' » (1,62 × 0,33 m), capitales rondes à tranche rouge sombre ; une seule face, aucun panneau autour des noms."""
    t = Panneau(REF_L, DESSUS - BAS, 48, BANDEAU); texte, gap, h, gras = "DINDIN'", 0.19, 0.33, 0.007
    l = sum(LETTRES[q][0] for q in texte) + gap * (len(texte) - 1); kx = (1.62 - 2 * gras) / l
    for m in NOMS:
        for dx, dz, c in ((0.016, -0.024, TRANCHE), (0.0, 0.0, ORANGE)):
            x = m - 0.81 + gras + dx; z0 = 0.22 + dz
            for q in texte:
                a, pleins, vides = LETTRES[q]
                for P in pleins:
                    R = [t.P(x + u * kx, z0 + v * h) for u, v in P]; t.d.polygon(R, fill=c)
                    t.d.line(R + R[:2], fill=c, width=round(2 * gras * t.k), joint='curve')
                for P in vides: t.d.polygon([t.P(x + u * kx, z0 + v * h) for u, v in P], fill=BANDEAU)
                x += (a + gap) * kx
    return t.fini()


def flou(t, formes, rayon, force=1.0):
    """Des taches floues (ellipses x, z, rx, rz, teinte) mêlées au fond : reflets et lueurs, jamais deux pareilles."""
    L = t.im.copy(); d = ImageDraw.Draw(L)
    for x, z, rx, rz, c in formes: d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)
    t.im = Image.blend(t.im, L.filter(ImageFilter.GaussianBlur(rayon * t.k)), force); t.d = ImageDraw.Draw(t.im)


def haut():
    """Les deux baies de l'étage côte à côte (3,25 × 2,15 m chacune) : arbre reflété à gauche, immeuble d'en face à droite, cinq carreaux."""
    t = Panneau(6.5, 2.15, 11, (38, 40, 42)); h = np.random.default_rng(19)
    flou(t, [(0.6, 1.5, 0.6, 0.55, (146, 128, 72)), (1.9, 1.1, 0.8, 0.7, (128, 112, 66)), (2.6, 1.85, 0.5, 0.3, (170, 176, 180)), (1.1, 0.3, 0.7, 0.3, (156, 134, 80))], 0.1)
    t.rect(3.3, 0.0, 5.3, 1.75, (196, 176, 134))
    for z in (0.3, 0.95):
        for x in (3.55, 4.1, 4.65): t.rect(x, z, x + 0.2, z + 0.4, (78, 76, 74))
    flou(t, [(5.9, 1.2, 0.55, 0.8, (96, 82, 54)), (4.9, 1.9, 0.8, 0.3, (140, 150, 160))], 0.12)
    for x0, z0 in ((1.55, 0.0), (5.9, 0.1)):                                        # les troncs reflétés
        t.d.line([t.P(x0, z0), t.P(x0 - 0.05, z0 + 0.9), t.P(x0 + 0.25, z0 + 1.9)], fill=(42, 32, 24), width=round(0.11 * t.k))
        for _ in range(7):
            z = z0 + h.uniform(0.5, 1.5); t.d.line([t.P(x0, z), t.P(x0 + h.uniform(-0.8, 0.8), z + h.uniform(0.2, 0.6))], fill=(52, 40, 30), width=round(0.035 * t.k))
    for b in (0.0, 3.25):
        for i in range(6): t.rect(b + i * 0.64, 0.0, b + i * 0.64 + 0.075, 2.15, CADRE)
        t.rect(b, 0.0, b + 3.25, 0.07, CADRE); t.rect(b, 2.08, b + 3.25, 2.15, CADRE)
    return t.fini()


def impostes(t, reflet):
    """Les trois carreaux du haut d'une baie du bas (z 2,5 à 3,43)."""
    t.rect(0.0, 2.5, 3.25, 3.43, (112, 108, 100))
    flou(t, reflet, 0.09)
    for x in (0.0, 1.07, 2.14, 3.18): t.rect(x, 2.5, x + 0.07, 3.43, CADRE)
    t.rect(0.0, 2.45, 3.25, 2.55, CADRE); t.rect(0.0, 3.36, 3.25, 3.43, CADRE)


def gobelet(t, x, z, l, h, c):
    """Un gobelet : corps évasé, couvercle blanc bombé, paille."""
    t.d.line([t.P(x, z + h), t.P(x + l * 0.25, z + h * 1.3)], fill=(240, 236, 228), width=max(1, round(0.035 * t.k)))
    t.d.polygon([t.P(x - l / 2, z + h * 0.8), t.P(x + l / 2, z + h * 0.8), t.P(x + l * 0.32, z), t.P(x - l * 0.32, z)], fill=c)
    t.d.chord([*t.P(x - l * 0.55, z + h * 1.06), *t.P(x + l * 0.55, z + h * 0.56)], 180, 360, fill=(246, 244, 238))


def gauche():
    """Travée de gauche : salle chaude et rouge derrière la vitre, un client et le comptoir, panneau blanc en bas, chaises orange devant."""
    t = Panneau(3.25, 3.43, 17, (92, 62, 40))
    flou(t, [(1.6, 2.1, 1.3, 0.35, (214, 164, 96)), (1.5, 1.75, 0.55, 0.25, (190, 110, 40)), (2.75, 2.1, 0.3, 0.3, (112, 40, 30)), (1.35, 1.2, 0.3, 0.2, (108, 36, 26)), (2.3, 1.15, 0.4, 0.4, (76, 62, 50))], 0.09)
    for x, z, r, c in ((1.25, 2.2, 0.055, (255, 214, 140)), (1.72, 1.82, 0.04, (255, 188, 96)), (2.62, 2.28, 0.035, (255, 226, 176))): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    t.d.ellipse([*t.P(1.55, 1.58), *t.P(1.86, 1.24)], fill=(18, 14, 14)); t.d.rounded_rectangle([*t.P(1.4, 1.3), *t.P(2.04, 0.9)], radius=0.2 * t.k, fill=(18, 14, 14))
    t.rect(0.98, 1.0, 3.18, 1.22, (244, 232, 204)); t.rect(0.98, 0.95, 3.18, 1.02, (150, 100, 60))   # le long comptoir
    for x, c in ((2.05, (236, 108, 34)), (2.5, (214, 60, 90)), (2.95, (236, 108, 34))): gobelet(t, x, 1.22, 0.26, 0.4, c)
    impostes(t, [(0.55, 2.8, 0.5, 0.2, (170, 52, 50)), (1.7, 2.85, 0.6, 0.18, (156, 40, 44)), (2.7, 3.05, 0.4, 0.25, (190, 184, 170)), (0.9, 3.2, 0.7, 0.18, (182, 176, 160))])
    for x in (0.93, 2.3): t.rect(x, 0.95, x + 0.07, 2.5, CADRE)
    t.rect(0.0, 0.0, 0.93, 2.2, (30, 28, 28))                                        # la petite vitrine à tablettes
    for z, a, b, c in ((1.55, 0.12, 0.8, (188, 184, 176)), (1.05, 0.2, 0.62, (150, 148, 144)), (0.55, 0.14, 0.76, (172, 166, 158))):
        t.rect(a, z, b, z + 0.28, c); t.rect(0.05, z - 0.07, 0.88, z, (84, 80, 76))
    t.rect(0.95, 0.12, 2.32, 0.92, (212, 208, 202)); t.rect(2.42, 0.12, 3.2, 0.92, (178, 176, 174))
    for x, z in ((2.55, 0.7), (2.85, 0.68), (2.6, 0.45), (2.95, 0.42)): t.d.ellipse([*t.P(x - 0.07, z + 0.07), *t.P(x + 0.07, z - 0.07)], fill=(236, 234, 232))
    def chaise(x, c):
        e = round(0.07 * t.k)
        t.d.line([t.P(x, 0.92), t.P(x + 0.08, 0.45), t.P(x + 0.5, 0.45), t.P(x + 0.56, 0.02)], fill=c, width=e); t.d.line([t.P(x + 0.08, 0.45), t.P(x + 0.03, 0.02)], fill=c, width=e)
        t.d.polygon([t.P(x - 0.02, 0.96), t.P(x + 0.12, 0.96), t.P(x + 0.17, 0.62), t.P(x + 0.04, 0.62)], fill=c)
    chaise(1.05, (236, 108, 34)); chaise(1.85, (224, 96, 28)); chaise(0.22, (150, 150, 152))
    t.rect(0.0, 0.0, 3.25, 0.1, CADRE)
    return t.fini()


def beignet(t, x, z, r, pate, nappage, fond):
    for q, c in ((r, pate), (r * 0.8, nappage), (r * 0.3, fond)): t.d.ellipse([*t.P(x - q, z + q), *t.P(x + q, z - q)], fill=c)


# la porte, en mètres dans la travée de droite
P0, P1, PZ = 1.02, 2.34, 2.45


def droite():
    """Travée de droite : porte à deux battants au milieu, affiches à nous (sans un mot) de part et d'autre."""
    t = Panneau(3.25, 3.43, 17, (30, 25, 23))
    impostes(t, [(0.6, 2.9, 0.5, 0.4, (166, 148, 112)), (2.1, 3.0, 0.7, 0.3, (150, 140, 120)), (2.8, 3.25, 0.4, 0.2, (178, 184, 190))])
    flou(t, [(1.9, 1.05, 0.3, 0.22, (126, 72, 30)), (1.35, 1.9, 0.2, 0.15, (90, 56, 30))], 0.08)
    for x, z in ((1.42, 2.05), (2.02, 1.93)): t.d.ellipse([*t.P(x - 0.035, z + 0.035), *t.P(x + 0.035, z - 0.035)], fill=(255, 210, 138))
    for x in (P0, 1.65, P1 - 0.07): t.rect(x, 0.0, x + 0.07, PZ, (68, 64, 62))
    for z in (1.0, 1.45):
        for a in (P0 + 0.09, 1.76): t.rect(a, z, a + 0.52, z + 0.09, (196, 194, 190))
    t.rect(P0, 2.3, P1, PZ, (12, 12, 12))
    # à gauche : carré orange au beignet, puis une grande affiche de couleurs (boissons), sans visage
    t.rect(0.2, 1.65, 0.8, 2.15, (238, 112, 30)); beignet(t, 0.5, 1.9, 0.19, (246, 206, 140), (226, 74, 128), (238, 112, 30))
    t.rect(0.1, 0.18, 0.96, 1.52, (40, 80, 170)); t.d.polygon([t.P(0.1, 0.18), t.P(0.1, 1.2), t.P(0.62, 1.52), t.P(0.96, 0.9), t.P(0.96, 0.18)], fill=(232, 104, 36))
    for x, z, c in ((0.33, 0.95, (250, 196, 60)), (0.68, 0.72, (208, 40, 40))): t.d.polygon([t.P(x - 0.14, z + 0.26), t.P(x + 0.14, z + 0.26), t.P(x + 0.09, z - 0.26), t.P(x - 0.09, z - 0.26)], fill=c)
    # à droite : titre blanc en barres inégales, quatre gobelets, pastille rouge
    for z, a, b in ((2.02, 2.5, 3.05), (1.84, 2.46, 3.12), (1.66, 2.52, 3.0), (1.46, 2.48, 3.1)): t.rect(a, z, b, z + 0.12, (238, 236, 232))
    for i, c in enumerate(((214, 110, 40), (190, 72, 44), (226, 134, 52), (174, 92, 42))):
        gobelet(t, 2.44 + i * 0.21, 0.8, 0.19, 0.46, c)
    t.d.ellipse([*t.P(2.48, 0.68), *t.P(2.86, 0.3)], fill=(196, 34, 40)); t.rect(2.45, 0.1, 3.14, 0.2, (210, 208, 204))
    t.rect(0.0, 0.0, P0, 0.1, CADRE); t.rect(P1, 0.0, 3.25, 0.1, CADRE)
    return t.fini()


def rond():
    """L'enseigne ronde : fond blanc cerclé de noir, un beignet à nous."""
    t = Panneau(0.8, 0.8, 24, (236, 234, 230)); beignet(t, 0.4, 0.4, 0.23, (222, 150, 70), (232, 80, 128), (236, 234, 230))
    return t.fini()


def images():
    return {'mon019-noir': uni(NOIR), 'mon019-bandeau': bandeau(), 'mon019-lampe': uni((255, 208, 134)),
            'mon019-haut': chaud(haut()), 'mon019-gauche': chaud(gauche()), 'mon019-droite': chaud(droite()), 'mon019-rond': rond()}


def disque(F, s, d0, z, r):
    """L'enseigne en potence : un octogone perpendiculaire au mur, à deux faces, et sa patte."""
    k = 0.41
    u0, u1, v0, v1 = F.R.uv('mon019-rond', 0, 1, 0, 1)
    for g in (1, -1):
        for y0, y1, bas, haut_ in ((-1.0, -k, (-k, k), (-1.0, 1.0)), (-k, k, (-1.0, 1.0), (-1.0, 1.0)), (k, 1.0, (-1.0, 1.0), (-k, k))):
            P = [(bas[0], y0), (bas[1], y0), (haut_[1], y1), (haut_[0], y1)]
            F.E._verser(F.E.rasant, [F.q(s + g * 0.04, d0 + r * (1 + g * x), z + r * y) for x, y in P], (F.t[0] * g, F.t[1] * g, 0), None,
                        uv=[(u0 + (u1 - u0) * (1 + x) / 2, v0 + (v1 - v0) * (1 + y) / 2) for x, y in P])
    F.bloc(s - 0.03, s + 0.03, d0 - 0.02, d0 + 0.05, z - 0.06, z + 0.06, NOIR, 'gdb')


# l'étage vitré passe devant le balcon filant de la maison (0,72 m), que le vrai front n'a pas ; il est au-dessus des têtes
AVANT = 0.75


def cafe(F, s0, s1, H):
    X = lambda m: s0 + m * (s1 - s0) / REF_L
    A, B, C, D = 0.77, 4.02, 5.47, 8.72                                              # les deux travées
    # piliers, couronnement
    for a, b in ((0.0, A), (B, C), (D, REF_L)):
        aplat(F, X(a), X(b), 0.0, 3.45, 0.12, 'mon019-noir'); aplat(F, X(a), X(b), 4.2, 6.38, AVANT, 'mon019-noir')
    aplat(F, s0, s1, 6.38, HAUT, AVANT, 'mon019-noir')
    F.plat(s0, s1, 0.0, AVANT, HAUT, NOIR); F.plat(s0, s1, 0.0, AVANT, 4.2, NOIR, False)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.12, 0.0, 4.2, NOIR, g); F.joue(s, -0.03, AVANT, 4.2, HAUT, NOIR, g)
    # étage vitré
    for (a, b), u in (((A, B), (0.0, 0.5)), ((C, D), (0.5, 1.0))): F.mur(X(a), X(b), 4.2, 6.38, AVANT - 0.05, 'mon019-haut', u)
    F.mur(X(A), X(B), 0.0, 3.45, 0.05, 'mon019-gauche')
    # travée de droite, porte en retrait
    u = lambda m: m / (D - C); pa, pb, v = X(C + P0), X(C + P1), PZ / 3.43
    F.mur(X(C), pa, 0.0, PZ, 0.05, 'mon019-droite', (0.0, u(P0)), (0.0, v)); F.mur(pb, X(D), 0.0, PZ, 0.05, 'mon019-droite', (u(P1), 1.0), (0.0, v))
    F.mur(X(C), X(D), PZ, 3.45, 0.05, 'mon019-droite', (0.0, 1.0), (v, 1.0))
    F.mur(pa, pb, 0.0, PZ, -0.3, 'mon019-droite', (u(P0), u(P1)), (0.0, v))
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.3, 0.05, 0.0, PZ, (52, 50, 48), g)
    F.plat(pa, pb, -0.3, 0.05, PZ, NOIR, False)
    F.mur(s0, s1, BAS, DESSUS, 0.125, 'mon019-bandeau')                            # le bandeau et ses noms, une seule face
    # spots des piliers et leur ampoule
    for m in (0.38, 4.72, 9.06):
        aplat(F, X(m - 0.07), X(m + 0.07), 3.66, 4.02, 0.16, 'mon019-noir'); aplat(F, X(m - 0.055), X(m + 0.055), 3.66, 3.76, 0.17, 'mon019-lampe')
    disque(F, X(9.08), AVANT, 5.3, 0.4)


FACADES = {'mon19-cafe': cafe}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon19-cafe': ((0.0, 3.45, -0.05, (58, 40, 26)), (3.45, 3.62, 0.04, (150, 136, 100)), (3.62, 3.98, 0.05, (222, 108, 34)), (3.98, None, 0.02, NOIR))}
