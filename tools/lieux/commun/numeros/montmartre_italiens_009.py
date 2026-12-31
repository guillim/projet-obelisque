"""9, boulevard des Italiens (lieu `montmartre`, T911). `qui_est_la.py` : Villa Maasaï (restaurant ; vu sur la photo du 29 oct. 2026, même nom dans Sirene et à la
Ville), à dessiner ; la banque (Société Générale sur la photo, absente d'OpenStreetMap, « à confirmer ») prend le nom de métier « Banque » ; Bistrot Romain fermé
(2020), pas dessiné. Sirene donne le n° 9 au restaurant, la photo le montre au droit du n° 7 : les clefs `mita9-*` et leurs places dans `LISTE` sont gardées.
Photos Panoramax du 29 oct. 2026, regardées seulement ; pas d'emblème ni de logo (ni les silhouettes blanches du store, ni le carré de la banque).
Mètres depuis le bord gauche vu de la rue ; hauteurs pour une hauteur H de 3,73 m.

La banque (`mita9-banque`, « Banque »)
  police : « BANQUE » en capitales bâton grasses noires, sur une plaque gris clair au-dessus de la porte, 0,32 m de haut, les trois quarts de la plaque
  couleurs : pierre crème, grands panneaux de contreplaqué crème sur les baies (travaux à la date de la photo, provisoire), porte sombre
  forme en gros : un grand panneau à droite, un à gauche, la porte étroite en retrait et son panneau, un petit guichet noir
  enseigne sur la rue : aucune potence ni store
  signes distinctifs : la plaque claire, les panneaux de bois aux baies, les joints de pierre

Villa Maasaï (`mita9-restaurant`, petit indépendant : son vrai nom)
  police : « VILLA MAASAÏ » en capitales bâton blanches fines et très espacées (0,148 m), sur le lambrequin après la place de la figure de gauche ; « RESTAURANT » très petit dessous (à confirmer)
  couleurs : store noir neutre, pilastres de marbre rose-brun, arc mauve sur pierre crème, porte aux montants noirs
  forme en gros : une arche à imposte vitrée et clé sculptée, un store noir incliné, la porte à quatre vantaux étroits vitrés en retrait entre deux larges pilastres
  enseigne sur la rue : aucune potence ; une petite lanterne de fer à gauche du store
  signes distinctifs : l'arche, le marbre rose, le store noir à lettres blanches"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
REF = 3.73
PIERRE, JOINT, PLINTHE, BOIS, CADRE = (214, 201, 174), (184, 172, 148), (150, 142, 126), (224, 207, 170), (192, 188, 176)
# à l'ombre du côté sud la feuille tire au bleu (mesuré : (19, 19, 20) rendu (7, 14, 30)) : le noir se peint chaud pour sortir neutre
PLAQUE, NOIR, SOMBRE, MARBRE, MAUVE = (208, 208, 204), (33, 28, 8), (34, 30, 14), (134, 82, 60), (158, 124, 122)
TOILE, ECOINCON = (49, 43, 22), (142, 130, 104)
BLANC = (246, 240, 222)


def lisse(p, pas=8):
    """La plaque aux teintes arrondies : les fondus pèsent moitié moins dans le paquet."""
    a = p[0].astype(int); return (np.minimum(255, (a + pas // 2) // pas * pas).astype(np.uint8), *p[1:])


# ---------------------------------------------------------------- la banque
def plaque_banque():
    """La plaque grise de la banque, 2,2 × 0,6, et son nom."""
    t = Panneau(2.2, 0.6, 62, PLAQUE)
    t.baton(0.27, 1.93, 0.14, 0.32, 'BANQUE', (22, 22, 24), e=0.17, esp=0.25)
    return t.fini()


def contreplaque():
    t = Panneau(1.6, 2.75, 12, BOIS)
    for x, c in ((0.3, (216, 198, 160)), (0.7, (232, 216, 182)), (1.15, (217, 200, 162))): t.rect(x, 0.0, x + 0.12, 2.75, c)
    t.d.line([t.P(0.0, 1.95), t.P(1.6, 1.95)], fill=(186, 168, 132), width=round(0.04 * t.k)); t.d.line([t.P(0.8, 0.0), t.P(0.8, 1.95)], fill=(190, 172, 136), width=round(0.035 * t.k))
    return lisse(t.fini())


def porte_banque():
    """La porte vitrée sombre, son cadre noir, un reflet et un petit autocollant clair."""
    t = Panneau(0.95, 2.55, 20, (24, 28, 28))
    t.d.polygon([t.P(0.14, 1.1), t.P(0.46, 1.1), t.P(0.8, 2.35), t.P(0.5, 2.35)], fill=(46, 58, 56))
    for x0, x1 in ((0.0, 0.08), (0.87, 0.95)): t.rect(x0, 0.0, x1, 2.55, (14, 14, 14))
    t.rect(0.0, 0.0, 0.95, 0.25, (14, 14, 14)); t.rect(0.0, 2.12, 0.95, 2.2, (14, 14, 14))
    t.rect(0.22, 1.2, 0.46, 1.5, (184, 186, 180)); t.rect(0.76, 1.0, 0.8, 1.4, (170, 170, 164))
    return lisse(t.fini())


# ---------------------------------------------------------------- Villa Maasaï
def marbre():
    """Un pilastre de marbre rose-brun : veines et deux panneaux moulurés."""
    t = Panneau(1.15, 2.75, 16, MARBRE)
    rng = np.random.default_rng(9)
    for _ in range(26):
        x, z = rng.uniform(0, 1.15), rng.uniform(0, 2.75); l = rng.uniform(0.1, 0.3); c = ((158, 100, 72), (100, 56, 44), (150, 106, 86), (116, 66, 46))[rng.integers(4)]
        t.d.polygon([t.P(x, z), t.P(x + l, z + l * 0.3), t.P(x + l * 0.7, z + l), t.P(x - l * 0.2, z + l * 0.6)], fill=c)
    for _ in range(34):
        x, z = rng.uniform(0, 1.15), rng.uniform(0, 2.75); l = rng.uniform(0.1, 0.4); c = ((190, 150, 128), (80, 44, 36), (176, 128, 104))[rng.integers(3)]
        g = rng.choice((-1, 1)); t.d.line([t.P(x, z), t.P(x + g * l * 0.4, z + l * 0.6), t.P(x + g * l * 0.6, z + l * 1.1)], fill=c, width=max(1, round(0.035 * t.k)))
    for z0, z1 in ((0.3, 1.0), (1.15, 2.55)):
        for c, pts in (((200, 164, 140), ((0.2, z0), (0.2, z1), (0.95, z1))), ((66, 36, 30), ((0.2, z0), (0.95, z0), (0.95, z1)))): t.d.line([t.P(*q) for q in pts], fill=c, width=round(0.07 * t.k))
    t.rect(0.0, 0.0, 1.15, 0.2, (80, 50, 42)); t.rect(0.0, 0.0, 0.06, 2.75, (186, 140, 116)); t.rect(1.09, 0.0, 1.15, 2.75, (74, 42, 34))
    return lisse(t.fini())


ARC_H = 1.13


def arche():
    """L'imposte en arc sur la pierre : anneau mauve, petits bois noirs rayonnants, verre aux reflets, clé sculptée sombre."""
    t = Panneau(5.4, ARC_H, 24, ECOINCON)
    cx = 2.7; rx, rz = 2.0, 1.02
    def demi(a, b, fill): t.d.pieslice([*t.P(cx - a, b), *t.P(cx + a, -b)], 180, 360, fill=fill)
    for z in (0.3, 0.68, 1.06): t.d.line([t.P(0.0, z), t.P(5.4, z)], fill=(112, 102, 84), width=round(0.05 * t.k))
    demi(rx + 0.3, rz + 0.1, MAUVE); demi(rx + 0.06, rz - 0.04, (112, 84, 86)); demi(rx - 0.1, rz - 0.14, (20, 20, 21)); demi(rx - 0.2, rz - 0.22, (84, 92, 80))
    for pts, c in (([(1.15, 0.1), (1.75, 0.75), (2.15, 0.1)], (176, 164, 128)), ([(3.05, 0.1), (3.6, 0.72), (4.1, 0.15)], (132, 140, 112)), ([(2.3, 0.1), (2.55, 0.6), (2.8, 0.1)], (110, 118, 96))):
        t.d.polygon([t.P(*p) for p in pts], fill=c)
    for a in (28, 55, 80, 100, 125, 152):
        r = np.radians(a); t.d.line([t.P(cx, 0.0), t.P(cx + (rx - 0.14) * np.cos(r), (rz - 0.18) * np.sin(r))], fill=(20, 20, 21), width=round(0.06 * t.k))
    for dx, z, r in ((0.0, 0.98, 0.15), (-0.2, 1.02, 0.09), (0.2, 1.02, 0.09), (0.0, 0.83, 0.08)): t.d.ellipse([*t.P(cx + dx - r, z + r), *t.P(cx + dx + r, z - r)], fill=(40, 38, 34))
    return lisse(t.fini())


def porte_maasai():
    """Quatre vantaux vitrés étroits aux montants noirs, verre pâle à reflets inégaux, le fond sombre ; aucun meuble."""
    t = Panneau(2.9, 2.45, 18, NOIR)
    tons = ((104, 108, 100), (130, 132, 122), (118, 120, 108), (96, 100, 94))
    for k, c in enumerate(tons):
        x = 0.1 + k * 0.7; t.rect(x, 0.24, x + 0.56, 2.3, c)
        t.d.polygon([t.P(x, 0.24), t.P(x + 0.56, 0.24), t.P(x + 0.56, 0.7 + 0.14 * k), t.P(x, 0.55 + 0.2 * (k % 2))], fill=(58, 62, 56))
    for x, z, rx, rz, c in ((0.34, 1.62, 0.07, 0.19, (158, 160, 148)), (1.74, 1.1, 0.09, 0.11, (150, 146, 132)), (2.52, 1.88, 0.05, 0.22, (146, 150, 140))): t.d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)
    for x in (1.08, 1.78): t.d.line([t.P(x - 0.1, 1.9), t.P(x + 0.04, 1.8), t.P(x + 0.18, 1.92)], fill=BLANC, width=round(0.045 * t.k))
    for x in (1.32, 1.56): t.rect(x, 1.0, x + 0.04, 1.35, (178, 156, 100))
    return lisse(t.fini())


NOM_L, NOM_H, NOM_X = 3.25, 0.47, 1.3


def nom_maasai():
    """Le nom sur le noir du lambrequin : capitales fines très espacées, qui remplissent le bandeau après la place (laissée vide) de la figure de gauche."""
    t = Panneau(NOM_L, NOM_H, 110, NOIR)
    t.baton(0.05, 3.19, 0.21, 0.148, 'VILLA MAASAI', BLANC, e=0.145, esp=1.35)
    # le tréma à part, plus écarté que celui du caractère : serré, il se fond à l'écran et le Ï se lit T
    for x in (3.148, 3.21): t.rect(x - 0.012, 0.39, x + 0.012, 0.418, BLANC)
    t.baton(0.71, 2.69, 0.05, 0.07, 'RESTAURANT', (214, 210, 198), e=0.15, esp=1.4)
    return t.fini()


def images():
    return {'mit009-pierre': uni(PIERRE), 'mit009-joint': uni(JOINT), 'mit009-plinthe': uni(PLINTHE), 'mit009-cadre': uni(CADRE), 'mit009-noir': uni(NOIR), 'mit009-toile': uni(TOILE),
            'mit009-plaque': plaque_banque(), 'mit009-bois': contreplaque(), 'mit009-porte': porte_banque(),
            'mit009-marbre': marbre(), 'mit009-arche': arche(), 'mit009-vantaux': porte_maasai(), 'mit009-nom': nom_maasai()}


def pente(F, nom, a, b, za, zb, da, db, u=(0.25, 0.75), v=(0.25, 0.75)):
    """Un pan texturé, de (`za`, `da`) en bas à (`zb`, `db`) en haut."""
    u0, u1, v0, v1 = F.R.uv(nom, *u, *v)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def banque(F, s0, s1, H):
    k = H / REF; L = s1 - s0; X = lambda m: s0 + m * L / 8.4; Z = lambda z: z * k
    pa, pb = X(4.3), X(5.25)
    g1, d1, g2, d2 = X(0.12), X(1.85), X(5.45), X(8.2)
    for a, b in ((s0, g1), (d1, pa), (pb, g2), (d2, s1)): aplat(F, a, b, 0.0, H, 0.03, 'mit009-pierre')
    for a, b in ((g1, d1), (g2, d2)): aplat(F, a, b, Z(3.22), H, 0.03, 'mit009-pierre')
    aplat(F, pa, pb, Z(2.55), H, 0.03, 'mit009-pierre')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.03, 0.0, H, PIERRE, g)
    # joints de la pierre, plinthe, corniche
    for z in (0.95, 1.65, 2.35):
        for a, b in ((0.0, 0.12), (1.85, 3.05), (8.25, 8.4)): aplat(F, X(a), X(b), Z(z), Z(z + 0.035), 0.04, 'mit009-joint')
    for a, b in ((s0, pa), (pb, s1)): aplat(F, a, b, 0.0, Z(0.32), 0.05, 'mit009-plinthe')
    F.bloc(s0, s1, 0.0, 0.14, Z(3.4), Z(3.5), PIERRE, 'fhb')
    # les baies bouchées : contreplaqué en retrait, tableaux et linteau
    for a, b in ((g1, d1), (g2, d2)):
        for s, g in ((a, 1), (b, -1)): F.joue(s, -0.37, 0.05, Z(0.32), Z(3.22), CADRE, g)
        F.plat(a, b, -0.37, 0.03, Z(3.22), JOINT, False); F.plat(a, b, -0.37, 0.05, Z(0.32), PLINTHE, True); F.mur(a, b, Z(0.32), Z(3.22), -0.37, 'mit009-bois')
    # le petit guichet noir, le panneau clair et la porte en retrait, sous la plaque
    aplat(F, X(2.4), X(2.85), Z(0.85), Z(1.4), 0.05, 'mit009-noir')
    aplat(F, X(3.1), pa, 0.0, Z(2.62), 0.06, 'mit009-cadre'); F.mur(X(3.22), X(4.18), Z(0.32), Z(2.55), 0.075, 'mit009-bois', (0.1, 0.7))
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.37, 0.06, 0.0, Z(2.55), CADRE, g)
    F.plat(pa, pb, -0.37, 0.06, Z(2.55), JOINT, False); F.mur(pa, pb, 0.0, Z(2.55), -0.37, 'mit009-porte')
    aplat(F, pb, X(5.35), 0.0, Z(2.62), 0.06, 'mit009-cadre')
    F.mur(X(3.08), X(5.28), Z(2.62), Z(3.22), 0.11, 'mit009-plaque')


def restaurant(F, s0, s1, H):
    k = H / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.4; Z = lambda z: z * k
    pa, pb = X(1.25), X(4.15)
    # pilastres de marbre, l'arche, la porte en retrait
    F.mur(s0, pa, 0.0, Z(2.6), 0.1, 'mit009-marbre'); F.mur(pb, s1, 0.0, Z(2.6), 0.1, 'mit009-marbre', (1.0, 0.0))
    F.mur(s0, s1, Z(2.6), H, 0.06, 'mit009-arche')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, H, PIERRE, g)
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.27, 0.1, 0.0, Z(2.45), SOMBRE, g)
    F.mur(pa, pb, 0.0, Z(2.45), -0.27, 'mit009-vantaux'); F.plat(pa, pb, -0.27, 0.1, Z(2.45), SOMBRE, False)
    aplat(F, pa, pb, Z(2.45), Z(2.6), 0.1, 'mit009-noir')
    # store : toile noire inclinée et profonde, lambrequin au nom
    a, b = X(0.5), X(4.9); zl, zh, zt, da, dn = Z(2.06), Z(2.53), Z(3.02), 1.0, 0.08
    pente(F, 'mit009-toile', a, b, zh, zt, da, dn)
    na, nb = X(NOM_X), X(NOM_X + NOM_L)
    pente(F, 'mit009-nom', na, nb, zl, zh, da, da, (0, 1), (0, 1))
    for u, v in ((a, na), (nb, b)): pente(F, 'mit009-noir', u, v, zl, zh, da, da)
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, dn, zh), F.q(s, da, zh), F.q(s, dn, zt)], (F.t[0] * g, F.t[1] * g, 0), (38, 30, 18))
    # la lanterne de fer, à gauche du store
    F.bloc(X(0.22), X(0.36), 0.06, 0.24, Z(2.62), Z(2.95), NOIR, 'fgdh')


FACADES = {'mita9-banque': banque, 'mita9-restaurant': restaurant}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mita9-banque': ((0.0, 2.6, -0.02, BOIS), (2.6, 3.2, 0.03, PLAQUE), (3.2, None, 0.0, PIERRE)),
        'mita9-restaurant': ((0.0, 2.1, -0.05, (96, 72, 62)), (2.1, 3.0, 0.3, NOIR), (3.0, None, 0.02, MAUVE))}
