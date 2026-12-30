"""9, boulevard Montmartre (lieu `montmartre`, T882). `qui_est_la.py` : Mezzencore (restauration rapide) et le restaurant en wagon, tous deux dans OpenStreetMap
(2026-08-30) et sur les photos Panoramax du 29 oct. 2026, regardées seulement ; rien de plus récent contre eux. Sur place, le wagon porte la plaque 11 et Mezzencore
est à sa gauche (n° 9) : les clefs `mon9-*` et leurs places dans `LISTE` sont gardées.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir, sur une hauteur de référence de 4,75 m (ramenée à H), mesurés sur les photos redressées.

Le wagon (`mon9-wagon`, « Victoria Nation » : nom de jeu de la marque)
  police : « VICTORIA NATION » en capitales étroites à empattements, néon bleu, 0,55 m, sur 4 m, au milieu d'un panneau gris tacheté qu'encadrent des volutes de néon rouge ;
           « PIZZA-GRILLADES-FEU DE BOIS » en bâton rouge (0,3), « WAGON-RESTAURANT » en bâton bleu (0,22), « ENTRÉE » jaune sur la porte
  couleurs : bleu nuit presque noir, filets dorés, néons bleu et rouge, lampes orange derrière les vitres
  forme en gros : front de wagon : quatre baies hautes à bas arrondi cernées d'or, soubassement plein, porte de bois à droite, enseignes en étages qui avancent
  enseigne sur la rue : médaillon ovale à locomotive, cerclé de néon violet et rouge, qui dépasse en haut à gauche
  signes distinctifs : la locomotive, les baies en U, les trois étages de néon ; petit « PIZZA » rouge sous le médaillon

Mezzencore (`mon9-rapide`, petit indépendant : son vrai nom)
  police : « MEZZENCORE » en capitales bâton moyennes blanches, deux fois : en grand au milieu du bandeau crème, en petit à gauche sur le lambrequin
  couleurs : boiseries crème, store bleu roi à deux bandes avec un filet blanc
  forme en gros : bandeau haut, store incliné et profond sur toute la largeur, baies à petits montants à gauche, porte vitrée aux deux tiers droits
  enseigne sur la rue : aucune potence
  signes distinctifs : le store bleu, la corniche crème, une applique allumée à droite de la porte, une lueur de néon bleu dedans"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
NUIT, OR, BOIS = (22, 26, 46), (204, 170, 96), (70, 40, 28)
CREME, BLEU, BLANC = (226, 213, 184), (36, 92, 176), (246, 246, 244)
GRIS = (92, 90, 90)
REF = 4.75

# capitales étroites à empattements, à nous : hauteur 1, (avance, traits) ; un trait : (points, épaisseur)
G_, F_ = 0.17, 0.07


def _serif(x, z): return (((x - 0.09, z), (x + 0.09, z)), 0.07)


LETTRES = {
    'V': (0.6, [(((0.07, 0.98), (0.27, 0.03)), G_), (((0.27, 0.03), (0.5, 0.98)), F_), _serif(0.09, 0.96), _serif(0.49, 0.96)]),
    'I': (0.28, [(((0.14, 0.02), (0.14, 0.98)), G_), _serif(0.14, 0.04), _serif(0.14, 0.96)]),
    'C': (0.56, [(((0.48, 0.84), (0.38, 0.96), (0.26, 0.97), (0.12, 0.84), (0.09, 0.5), (0.12, 0.16), (0.26, 0.03), (0.38, 0.04), (0.48, 0.18)), F_ * 1.5), (((0.11, 0.66), (0.1, 0.34)), G_)]),
    'T': (0.54, [(((0.04, 0.96), (0.50, 0.96)), F_), (((0.27, 0.02), (0.27, 0.96)), G_), (((0.06, 0.96), (0.06, 0.8)), F_), (((0.48, 0.96), (0.48, 0.8)), F_), _serif(0.27, 0.04)]),
    'O': (0.62, [(((0.31, 0.96), (0.15, 0.84), (0.09, 0.5), (0.15, 0.16), (0.31, 0.04), (0.47, 0.16), (0.53, 0.5), (0.47, 0.84), (0.31, 0.96)), F_ * 1.4), (((0.11, 0.66), (0.1, 0.34)), G_), (((0.51, 0.66), (0.52, 0.34)), G_)]),
    'R': (0.6, [(((0.12, 0.02), (0.12, 0.98)), G_), (((0.12, 0.96), (0.36, 0.96), (0.48, 0.85), (0.48, 0.68), (0.36, 0.53), (0.12, 0.52)), F_ * 1.4), (((0.45, 0.82), (0.46, 0.7)), G_ * 0.8), (((0.3, 0.52), (0.52, 0.04)), G_), _serif(0.12, 0.04), _serif(0.52, 0.04)]),
    'A': (0.62, [(((0.09, 0.02), (0.31, 0.98)), F_), (((0.31, 0.98), (0.52, 0.02)), G_), (((0.18, 0.32), (0.45, 0.32)), F_), _serif(0.09, 0.04), _serif(0.52, 0.04)]),
    'N': (0.64, [(((0.11, 0.02), (0.11, 0.98)), F_), (((0.13, 0.96), (0.51, 0.04)), G_), (((0.53, 0.02), (0.53, 0.98)), F_), _serif(0.11, 0.04), _serif(0.11, 0.96), _serif(0.53, 0.96)])}


def capitales(t, x, z, h, texte, l, c, gras=1.0):
    """`texte` de `x` à `x + l`, pied en `z`, capitale de `h` ; les lettres se serrent ou s'étirent pour tenir `l`."""
    A = [LETTRES[q][0] if q != ' ' else 0.34 for q in texte]; k = l / (sum(A) * h)
    for q, a in zip(texte, A):
        if q != ' ':
            for P, e in LETTRES[q][1]:
                w = e * h * t.k * gras; R = [t.P(x + u * h * k, z + v * h) for u, v in P]
                t.d.line(R, fill=c, width=max(1, round(w)), joint='curve')
        x += a * h * k


def lueur(t, liste, flou):
    """Ajoute des halos ronds (x, z, rayon, teinte) au fond de la plaque."""
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, r, c in liste: d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def neon(t, dessin, coeur, halo, flou=0.035):
    """Un néon : halo flou de `halo`, puis le trait `coeur` net. `dessin(plaque, teinte, gras)`."""
    L = Image.new('RGB', t.im.size, 0); tenu, t.im = t.im, L; t.d = ImageDraw.Draw(L); dessin(t, halo, 1.9)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(tenu, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im); dessin(t, coeur, 1.0)


SIGNE_L, SIGNE_H = 4.9, 0.98                                                       # le panneau du nom : s 1,45 à 6,35, z 3,76 à 4,74
PIZZA_L, PIZZA_H = 7.2, 0.4
WAGON_L, WAGON_H = 3.3, 0.32


def panneau_nom():
    t = Panneau(SIGNE_L, SIGNE_H, 28, GRIS)
    for x, z, c in ((0.8, 0.75, 112), (1.9, 0.3, 76), (2.7, 0.8, 108), (3.6, 0.25, 118), (4.3, 0.7, 74)): t.d.ellipse([*t.P(x - 0.4, z + 0.16), *t.P(x + 0.4, z - 0.16)], fill=(c, c - 3, c - 6))
    def volutes(t, c, g):
        e = round(0.035 * g * t.k)
        for sens, x0 in ((1, 0.06), (-1, SIGNE_L - 0.06)):
            P = lambda u, v: t.P(x0 + sens * u, v)
            t.d.line([P(u, v) for u, v in ((0.22, 0.1), (0.06, 0.18), (0.18, 0.32), (0.03, 0.45), (0.19, 0.55), (0.05, 0.68), (0.2, 0.8), (0.12, 0.93), (0.3, 0.9))], fill=c, width=e, joint='curve')
            t.d.line([P(u, v) for u, v in ((0.3, 0.9), (0.7, 0.8), (1.2, 0.86), (1.6, 0.77), (2.0, 0.83), (2.45, 0.9))], fill=c, width=e, joint='curve')
            for cx in (1.25, 1.55, 1.85): t.d.ellipse([*P(cx - 0.08 if sens > 0 else cx + 0.08, 0.95), *P(cx + 0.08 if sens > 0 else cx - 0.08, 0.8)], outline=c, width=max(1, e - 1))
    neon(t, volutes, (255, 108, 90), (150, 24, 20))
    neon(t, lambda t, c, g: capitales(t, 0.44, 0.14, 0.56, 'VICTORIA NATION', SIGNE_L - 0.88, c, g * 1.15), (100, 140, 255), (16, 34, 190), 0.045)
    capitales(t, 0.44, 0.14, 0.56, 'VICTORIA NATION', SIGNE_L - 0.88, (206, 224, 255), 0.34)
    return t.fini()


def panneau_pizza():
    t = Panneau(PIZZA_L, PIZZA_H, 22, (58, 56, 62))
    texte, h, a, b = 'PIZZA-GRILLADES-FEU DE BOIS', 0.29, 1.62, 5.58
    def d(t, c, g):
        t.baton(a, b, 0.05, h, texte, c, e=0.1 * g)
        for x0, x1 in ((0.15, a - 0.18), (b + 0.18, PIZZA_L - 0.15)): t.d.line([t.P(x0, 0.2), t.P(x1, 0.2)], fill=c, width=round(0.025 * g * t.k))
    neon(t, d, (255, 120, 92), (150, 30, 18))
    return t.fini()


def panneau_wagon():
    t = Panneau(WAGON_L, WAGON_H, 30, NUIT)
    neon(t, lambda t, c, g: t.baton(0.08, WAGON_L - 0.08, 0.05, 0.22, 'WAGON-RESTAURANT', c, e=0.11 * g), (108, 150, 255), (20, 36, 170), 0.03)
    return t.fini()


def baies():
    """Deux baies en U côte à côte (chacune 1,2 × 1,75 m) : or, lampes à abat-jour orange, reflets ; aucun meuble."""
    t = Panneau(2.4, 1.75, 18, NUIT)
    def forme(x0, m=0.0):
        P = [(x0 + 0.04 + m, 1.71 - m)]; P += [(x0 + 1.16 - m, 1.71 - m), (x0 + 1.13 - m, 0.72)]
        P += [(x0 + 0.6 + (0.52 - m) * np.cos(a), 0.72 + (0.66 - m) * np.sin(a)) for a in np.linspace(0, -np.pi, 14)]; P += [(x0 + 0.07 + m, 0.72)]
        return [t.P(*p) for p in P]
    for x0 in (0.0, 1.2):
        t.d.polygon(forme(x0), fill=OR); t.d.polygon(forme(x0, 0.07), fill=(30, 18, 16))
    lueur(t, [(0.42, 1.05, 0.2, (150, 70, 20)), (0.82, 1.35, 0.13, (90, 44, 16)), (1.62, 0.95, 0.25, (100, 50, 18)), (2.02, 1.25, 0.16, (160, 66, 18))], 0.08)
    for x, z, l in ((0.42, 1.12, 0.15), (0.86, 1.34, 0.09), (1.98, 1.18, 0.14)):   # abat-jour : trapèzes orange
        t.d.polygon([t.P(x - l * 0.6, z + l), t.P(x + l * 0.6, z + l), t.P(x + l, z - l), t.P(x - l, z - l)], fill=(238, 132, 60))
    for x0, x1 in ((0.2, 0.62), (1.4, 1.75)): t.d.line([t.P(x0, 0.35), t.P(x1, 1.65)], fill=(52, 46, 58), width=round(0.03 * t.k))
    return t.fini()


def medaillon():
    """La locomotive (à nous) sur fond clair, cerclée de néon violet et rouge."""
    t = Panneau(1.0, 1.15, 22, NUIT)
    t.d.rounded_rectangle([*t.P(0.02, 1.13), *t.P(0.98, 0.02)], radius=0.38 * t.k, fill=(66, 40, 190))
    t.d.rounded_rectangle([*t.P(0.09, 1.06), *t.P(0.91, 0.09)], radius=0.32 * t.k, fill=(240, 66, 80))
    t.d.rounded_rectangle([*t.P(0.14, 1.01), *t.P(0.86, 0.14)], radius=0.27 * t.k, fill=(214, 208, 200))
    noir, vert = (26, 28, 30), (38, 100, 66)
    t.rect(0.22, 0.42, 0.78, 0.5, noir); t.rect(0.28, 0.5, 0.64, 0.72, vert); t.rect(0.58, 0.5, 0.78, 0.86, noir); t.rect(0.62, 0.66, 0.74, 0.8, (214, 208, 200))
    t.rect(0.32, 0.72, 0.4, 0.9, noir); t.rect(0.29, 0.86, 0.43, 0.93, noir); t.rect(0.46, 0.72, 0.53, 0.8, noir); t.d.polygon([t.P(0.28, 0.5), t.P(0.16, 0.36), t.P(0.3, 0.38)], fill=noir)
    for x, r in ((0.34, 0.085), (0.52, 0.085), (0.7, 0.1)): t.d.ellipse([*t.P(x - r, 0.36 + r), *t.P(x + r, 0.36 - r)], fill=noir)
    return t.fini()


def petite(l, h, px, texte, fond, c, esp=0.3):
    t = Panneau(l, h, px, fond); u = min((l - 0.08) / large(texte, esp, 0.17), h * 0.66)
    ecrire(t.d, *t.P((l - large(texte, esp, 0.17) * u) / 2, (h - u) / 2), u * t.k, texte, c, 0.17, esp)
    return t.fini()


# Mezzencore
NOM_L, NOM_H, LAMB_L, LAMB_H = 2.45, 0.36, 1.75, 0.27


def nom_creme():
    t = Panneau(NOM_L, NOM_H, 34, (196, 182, 156)); u = min(0.26, (NOM_L - 0.1) / large('MEZZENCORE', 0.2, 0.15))
    x = (NOM_L - large('MEZZENCORE', 0.2, 0.15) * u) / 2
    ecrire(t.d, *t.P(x + 0.03, 0.03), u * t.k, 'MEZZENCORE', (70, 62, 52), 0.19, 0.2); ecrire(t.d, *t.P(x, 0.06), u * t.k, 'MEZZENCORE', (255, 255, 255), 0.15, 0.2)
    return t.fini()


def lambrequin():
    t = Panneau(LAMB_L, LAMB_H, 38, BLEU); u = (LAMB_L - 0.08) / large('MEZZENCORE', 0.2, 0.16)
    ecrire(t.d, *t.P(0.04, (LAMB_H - u) / 2), u * t.k, 'MEZZENCORE', BLANC, 0.16, 0.2)
    return t.fini()


def baies_creme():
    """La glace de Mezzencore, 5,4 × 2,5 : sombre et chaud, lueurs inégales, un néon bleu ; boiseries crème peintes (montants, petits bois, impostes) et porte vitrée."""
    t = Panneau(5.4, 2.55, 12, (42, 28, 20))
    lueur(t, [(0.5, 1.9, 0.3, (120, 62, 18)), (1.75, 1.3, 0.2, (90, 42, 10)), (2.6, 2.0, 0.22, (100, 56, 18)), (3.9, 1.8, 0.35, (80, 46, 20)), (4.6, 0.9, 0.3, (60, 36, 18))], 0.1)
    for x, z, r in ((0.45, 1.95, 0.08), (1.7, 1.3, 0.05), (2.55, 2.02, 0.07), (4.2, 1.95, 0.05)): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=(255, 200, 112))
    t.d.arc([*t.P(1.0, 1.8), *t.P(1.4, 1.4)], 20, 320, fill=(64, 120, 255), width=round(0.05 * t.k)); t.rect(3.95, 0.55, 4.3, 1.45, (46, 96, 190))
    ombre = (178, 164, 138)
    def bois(x0, z0, x1, z1): t.rect(x0, z0, x1, z1, CREME); t.d.rectangle([*t.P(x0, z1), *t.P(x1, z0)], outline=ombre, width=2)
    for x in (0.0, 1.0, 1.95, 2.85): bois(x, 0.0, x + 0.13, 2.55)
    bois(0.0, 0.0, 3.0, 0.62); bois(0.0, 1.92, 3.0, 2.0); bois(0.0, 2.3, 5.4, 2.55)
    for x in (0.55, 1.5, 2.4): bois(x, 2.0, x + 0.05, 2.3)
    for x in (3.3, 4.02, 4.1, 4.82): bois(x, 0.0, x + 0.1, 2.3)                    # la porte à deux battants
    bois(3.3, 1.9, 4.92, 2.0); bois(3.3, 0.0, 4.92, 0.55)
    bois(2.98, 0.0, 3.3, 2.3); bois(4.92, 0.0, 5.4, 2.55)
    for x0, x1 in ((0.2, 0.9), (1.2, 1.85), (2.1, 2.75)): t.d.rectangle([*t.P(x0, 0.48), *t.P(x1, 0.14)], outline=ombre, width=2)
    return t.fini()


def images():
    return {'mon009-nuit': uni(NUIT), 'mon009-or': uni(OR), 'mon009-bois': uni(BOIS), 'mon009-gris': uni(GRIS), 'mon009-creme': uni(CREME), 'mon009-ombre': uni((196, 182, 156)),
            'mon009-bleu': uni(BLEU), 'mon009-blanc': uni(BLANC), 'mon009-neon': uni((88, 130, 255)), 'mon009-lampe': uni((255, 206, 120)), 'mon009-sombre': uni((34, 22, 18)),
            'mon009-nom': panneau_nom(), 'mon009-pizza': panneau_pizza(), 'mon009-wagon': panneau_wagon(), 'mon009-baies': baies(), 'mon009-medaillon': medaillon(),
            'mon009-entree': petite(0.95, 0.25, 32, 'ENTRÉE', NUIT, (255, 204, 60)), 'mon009-mini': petite(0.56, 0.24, 32, 'PIZZA', (50, 14, 16), (255, 96, 78)),
            'mon009-mezz': nom_creme(), 'mon009-lamb': lambrequin(), 'mon009-glace': baies_creme()}


def pente(F, nom, a, b, za, zb, da, db, u=(0, 1), v=(0.25, 0.75)):
    """Un pan texturé, de (`za`, `da`) en bas à (`zb`, `db`) en haut."""
    u0, u1, v0, v1 = F.R.uv(nom, *u, *v)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def octogone(F, nom, a, b, z0, z1, d, k=0.24):
    """La plaque taillée à pans coupés (trois trapèzes) : le médaillon n'a pas de coins."""
    w, h = b - a, z1 - z0; u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0, 1)
    for p, q, bas, haut in ((0.0, k, (k, 1 - k), (0.0, 1.0)), (k, 1 - k, (0.0, 1.0), (0.0, 1.0)), (1 - k, 1.0, (0.0, 1.0), (k, 1 - k))):
        P = [(bas[0], p), (bas[1], p), (haut[1], q), (haut[0], q)]
        F.E._verser(F.E.rasant, [F.q(a + w * x, d, z0 + h * y) for x, y in P], (*F.jour, 0), None, uv=[(u0 + (u1 - u0) * x, v0 + (v1 - v0) * y) for x, y in P])


def wagon(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 7.2; Z = lambda z: z * k
    # corps bleu nuit, soubassement, filets dorés
    pa, pb = X(5.8), X(6.85)
    for a, b in ((s0, pa), (pb, s1)): aplat(F, a, b, 0.0, Z(3.4), 0.12, 'mon009-nuit')
    aplat(F, pa, pb, Z(2.62), Z(3.4), 0.12, 'mon009-nuit'); aplat(F, s0, s1, Z(3.4), H - 0.02, 0.03, 'mon009-sombre')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.12, 0.0, H - 0.02, NUIT, g)
    for z, e in ((0.82, 0.045), (2.8, 0.04)): aplat(F, X(0.05), X(5.7), Z(z), Z(z + e), 0.135, 'mon009-or')
    # quatre baies à bas arrondi : une plaque de deux, posée deux fois
    for i, a in enumerate((0.46, 1.78, 3.1, 4.42)):
        F.mur(X(a), X(a + 1.2), Z(0.93), Z(2.7), 0.14, 'mon009-baies', (0.0, 0.5) if i % 2 == 0 else (0.5, 1.0))
    # porte de bois en retrait à droite, sa baie, sa poignée ; « ENTRÉE »
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.32, 0.12, 0.0, Z(2.62), BOIS, g)
    F.plat(pa, pb, -0.32, 0.12, Z(2.62), NUIT, False)
    aplat(F, pa, pb, 0.0, Z(2.62), -0.32, 'mon009-bois'); aplat(F, X(5.98), X(6.67), Z(0.95), Z(2.4), -0.31, 'mon009-sombre'); aplat(F, X(6.02), X(6.08), Z(1.0), Z(1.5), -0.3, 'mon009-or')
    F.mur(X(5.86), X(6.81), Z(2.66), Z(2.91), 0.15, 'mon009-entree')
    # étage « WAGON-RESTAURANT » entre deux traits de néon bleu
    F.mur(X(1.9), X(5.2), Z(3.04), Z(3.36), 0.16, 'mon009-wagon')
    for a, b in ((0.1, 1.75), (5.35, 7.05)): aplat(F, X(a), X(b), Z(3.17), Z(3.23), 0.15, 'mon009-neon')
    # étage « PIZZA » : caisson qui avance
    F.mur(s0, s1, Z(3.38), Z(3.78), 0.42, 'mon009-pizza'); F.plat(s0, s1, 0.12, 0.42, Z(3.38), (38, 36, 40), False); F.plat(s0, s1, 0.0, 0.42, Z(3.78), (112, 108, 108))
    # panneau du nom
    F.mur(X(1.42), X(1.42 + SIGNE_L), Z(3.79), Z(3.79 + SIGNE_H), 0.36, 'mon009-nom'); F.plat(X(1.42), X(1.42 + SIGNE_L), 0.0, 0.36, Z(3.79 + SIGNE_H), GRIS)
    for s, g in ((X(1.42), -1), (X(1.42 + SIGNE_L), 1)): F.joue(s, 0.0, 0.36, Z(3.78), Z(3.79 + SIGNE_H), GRIS, g)
    # médaillon à la locomotive, en avant de tout, et son petit « PIZZA »
    octogone(F, 'mon009-medaillon', X(0.22), X(1.4), Z(3.66), Z(5.0), 0.56)
    F.mur(X(0.44), X(1.08), Z(3.06), Z(3.36), 0.17, 'mon009-mini')


def rapide(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.4; Z = lambda z: z * k
    # boiseries et glace peinte, d'un seul tenant
    pa, pb = 3.3, 4.92
    for a, b, d in ((0.0, pa, 0.06), (pa, pb, -0.32), (pb, 5.4, 0.06)): F.mur(X(a), X(b), 0.0, Z(2.55) if d < 0 else Z(2.75), d, 'mon009-glace', (a / 5.4, b / 5.4))
    for s, g in ((X(pa), 1), (X(pb), -1)): F.joue(s, -0.32, 0.06, 0.0, Z(2.55), CREME, g)
    F.plat(X(pa), X(pb), -0.32, 0.06, Z(2.55), (150, 138, 116), False); aplat(F, X(pa), X(pb), Z(2.55), Z(2.75), 0.06, 'mon009-creme')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.14, 0.0, H - 0.04, CREME, g)
    aplat(F, s0, s1, Z(2.75), H - 0.02, 0.08, 'mon009-creme')
    # bandeau au nom, corniche
    F.mur(X(2.7 - NOM_L / 2), X(2.7 + NOM_L / 2), Z(3.86), Z(3.86 + NOM_H), 0.095, 'mon009-mezz')
    aplat(F, s0, s1, Z(3.77), Z(3.8), 0.095, 'mon009-ombre'); F.bloc(s0, s1, 0.0, 0.2, Z(4.42), Z(4.52), CREME, 'fhb')
    # store : toile bleue inclinée et profonde, filet blanc, lambrequin au nom
    zl, zh, zt, da, dn = Z(2.78), Z(3.1), Z(3.68), 1.05, 0.09
    for u, v, nom in ((0.0, 0.44, 'mon009-bleu'), (0.44, 0.56, 'mon009-blanc'), (0.56, 1.0, 'mon009-bleu')):
        pente(F, nom, X(0.05), X(5.35), zh + (zt - zh) * u, zh + (zt - zh) * v, da + (dn - da) * u, da + (dn - da) * v)
    pente(F, 'mon009-lamb', X(0.2), X(0.2 + LAMB_L), zl, zh, da, da, (0, 1), (0, 1))
    for a, b in ((0.05, 0.2), (0.2 + LAMB_L, 5.35)): pente(F, 'mon009-bleu', X(a), X(b), zl, zh, da, da)
    for s, g in ((X(0.05), -1), (X(5.35), 1)):
        F.E.rel([F.q(s, dn, zl), F.q(s, da, zl), F.q(s, dn, zt)], (F.t[0] * g, F.t[1] * g, 0), (34, 76, 150))
    # applique allumée à droite de la porte
    aplat(F, X(5.05), X(5.25), Z(2.12), Z(2.3), 0.09, 'mon009-lampe')


FACADES = {'mon9-wagon': wagon, 'mon9-rapide': rapide}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon9-wagon': ((0.0, 2.7, -0.05, NUIT), (2.7, 3.7, 0.3, (60, 70, 130)), (3.7, None, 0.05, GRIS)),
        'mon9-rapide': ((0.0, 2.7, -0.05, (150, 134, 108)), (2.7, 3.5, 0.3, BLEU), (3.5, None, 0.02, CREME))}
