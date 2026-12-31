"""20, boulevard Montmartre (lieu `montmartre`, T906). `qui_est_la.py` : Chipotle, KFC et McDonald's, les trois dans OpenStreetMap (2026), à dessiner ; rien de plus récent
contre eux. Ici les deux clefs de `LISTE` : « Chipotla » à gauche, « KFD » à droite, la porte verte de l'immeuble entre les deux (le troisième n'a pas de clef).
Photos Panoramax du 29 oct. 2026 (24 et 26 m, redressées) et du 19 fév. 2025 (échafaudage), regardées seulement : les deux noms s'y lisent au bon numéro, dans cet ordre.
Mètres depuis le trottoir sur une hauteur de référence de 4,2 m (ramenée à H) ; en travers, en part de la largeur de `LISTE`.

Chipotla (`mon20-rapide1`, 10,4 m)
  police : capitales bâton demi-grasses blanches, très espacées, sans empattement, capitale de 0,42 m ; le nom sur 58 % du front, un peu à gauche du milieu
  couleurs : front noir, toile de store gris sombre, soubassement gris bleu, petite plaque rouge à lettres blanches
  forme en gros : bandeau noir haut, store incliné sur presque tout le front, larges baies, porte en retrait tout à droite
  enseigne sur la rue : plaque rouge en avant du store, au-dessus de la porte
  signes distinctifs : les lettres très écartées, la petite plaque rouge ; un pilier clair derrière la glace (l'emblème rond à gauche du nom n'est pas repris)

KFD (`mon20-rapide2`, 6 m)
  police : « KFD » en bâton gras blanc légèrement penché, deux fois : sur le lambrequin rouge et, plus à droite, sur le noir
  couleurs : rouge vif, noir, affiches orange et jaunes derrière les vitres
  forme en gros : store-banne rouge sur les deux tiers gauches, affiches entre montants noirs, soubassement plein, porte sombre à droite, entresol vitré à garde-corps
  enseigne sur la rue : rien de lisible (le petit panneau rouge tout en haut, hors du front, n'est pas dessiné)
  signes distinctifs : la banne rouge et le nom deux fois"""
from PIL import ImageDraw, ImageFilter
import numpy as np
from PIL import Image

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
NOIR, TOILE, VOLANT, ROUGE, BLANC, BOIS = (24, 25, 27), (98, 100, 92), (38, 40, 40), (188, 28, 30), (248, 248, 246), (52, 56, 58)
SOUBASSE = (54, 60, 72)
REF = 4.2


def lettres(l, h, px, texte, fond, cap, esp, e, pente=0.0, c=BLANC):
    """`texte` au milieu d'une plaque de `l` × `h`, capitale de `cap` ; `esp` écarte les lettres, serré au besoin pour tenir."""
    t = Panneau(l, h, px, fond); u = min(cap, (l - 0.06) / (large(texte, esp, e) + pente))
    ecrire(t.d, *t.P((l - large(texte, esp, e) * u - pente * u) / 2, (h - u) / 2), u * t.k, texte, c, e, esp, pente=pente)
    return t.fini()


def lueur(t, liste, flou=0.07):
    """Halos ronds (x, z, rayon, teinte) ajoutés à la plaque."""
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, r, c in liste: d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def silhouette(t, x, z, h, c):
    t.d.ellipse([*t.P(x - 0.1, z + h), *t.P(x + 0.1, z + h - 0.24)], fill=c)
    t.d.rounded_rectangle([*t.P(x - 0.2, z + h - 0.25), *t.P(x + 0.2, z)], radius=0.14 * t.k, fill=c)


# la glace de Chipotla : de 0,02 à 0,83 du front, du trottoir au store
GLACE_L, GLACE_H = 8.4, 2.6


def glace():
    """Sombre, comptoir et silhouettes devinés, pilier clair, deux affichettes blanches, soubassement, montants noirs."""
    t = Panneau(GLACE_L, GLACE_H, 16, (30, 32, 34))
    lueur(t, [(0.9, 1.75, 0.28, (52, 36, 18)), (2.55, 2.05, 0.16, (96, 66, 30)), (3.9, 1.5, 0.35, (34, 34, 30)), (6.0, 1.9, 0.25, (70, 52, 30)), (7.6, 1.2, 0.3, (40, 40, 40))])
    for x, z, r in ((2.5, 2.08, 0.05), (2.78, 2.02, 0.035), (5.95, 2.1, 0.05), (1.0, 2.18, 0.03)): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=(238, 190, 118))
    t.rect(0.3, 0.55, 3.3, 1.05, (48, 40, 34)); t.rect(0.3, 1.05, 3.3, 1.11, (112, 100, 82))           # le comptoir
    for x, z, h in ((1.3, 1.0, 0.8), (2.15, 1.02, 0.7), (4.35, 0.6, 1.15)): silhouette(t, x, z, h, (12, 13, 15))
    t.rect(6.0, 0.62, 6.42, 2.45, (168, 164, 150)); t.rect(6.32, 0.62, 6.42, 2.45, (116, 112, 102))    # le pilier
    for x, z in ((5.15, 1.05), (7.2, 1.25)): t.rect(x, z, x + 0.34, z + 0.46, (196, 198, 196))
    for x0, x1 in ((0.5, 1.15), (4.7, 5.5)): t.d.line([t.P(x0, 0.75), t.P(x1, 2.35)], fill=(56, 62, 70), width=round(0.07 * t.k))
    t.rect(3.4, 0.6, GLACE_L, 0.68, NOIR)
    for x in (0.0, 1.7, 3.4, 4.75, 5.6, 6.9, GLACE_L - 0.1): t.rect(x, 0.0, x + 0.1, GLACE_H, NOIR)
    t.rect(0.0, 0.0, 3.4, 0.14, NOIR)
    return t.fini()


def porte():
    t = Panneau(1.4, 2.55, 18, (20, 22, 24))
    lueur(t, [(0.5, 1.7, 0.18, (64, 46, 24))])
    for x in (0.04, 0.66, 1.3): t.rect(x, 0.0, x + 0.06, 2.55, BOIS)
    t.rect(0.04, 2.06, 1.36, 2.12, BOIS); t.rect(0.56, 0.9, 0.62, 1.35, (176, 178, 176)); t.rect(0.86, 1.15, 1.14, 1.5, (188, 190, 188))
    t.d.line([t.P(0.18, 0.5), t.P(0.5, 1.9)], fill=(48, 54, 62), width=round(0.05 * t.k))
    return t.fini()


# KFD
VITRE_L, VITRE_H = 3.9, 2.45


def affiche(t, x, z, l, h, fond, taches):
    """Une affiche sans un mot ni produit reconnaissable : un fond et des taches rondes."""
    t.rect(x, z, x + l, z + h, fond)
    for u, v, r, c in taches: t.d.ellipse([*t.P(x + u * l - r, z + v * h + r), *t.P(x + u * l + r, z + v * h - r)], fill=c)
    t.rect(x + 0.06, z + h - 0.16, x + l * 0.7, z + h - 0.09, (248, 236, 214))


def vitre():
    t = Panneau(VITRE_L, VITRE_H, 20, (26, 24, 24))
    lueur(t, [(1.35, 1.9, 0.22, (92, 56, 20)), (3.6, 1.75, 0.18, (60, 40, 22))])
    silhouette(t, 1.45, 0.7, 0.9, (10, 10, 12))
    affiche(t, 0.18, 0.95, 0.82, 1.1, (232, 168, 34), ((0.4, 0.55, 0.24, (196, 52, 30)), (0.65, 0.3, 0.2, (236, 204, 96)), (0.3, 0.25, 0.15, (150, 60, 24))))
    affiche(t, 1.78, 0.78, 0.72, 1.48, (216, 62, 28), ((0.5, 0.45, 0.26, (240, 154, 40)), (0.35, 0.2, 0.17, (246, 208, 110)), (0.7, 0.62, 0.13, (130, 36, 20))))
    affiche(t, 2.78, 0.82, 0.8, 1.4, (228, 214, 186), ((0.55, 0.62, 0.22, (222, 148, 36)), (0.35, 0.36, 0.2, (200, 56, 32)), (0.7, 0.2, 0.14, (232, 178, 58))))
    for x in (0.0, 1.08, 1.66, 2.62, VITRE_L - 0.1): t.rect(x, 0.0, x + 0.1, VITRE_H, NOIR)
    t.rect(0.0, 0.0, VITRE_L, 0.68, NOIR); t.rect(0.12, 0.68, VITRE_L - 0.12, 0.72, (78, 80, 82))
    return t.fini()


def droite():
    """La porte sombre et la baie à droite de la banne."""
    t = Panneau(2.0, 2.5, 14, (18, 19, 21))
    lueur(t, [(0.45, 1.55, 0.2, (46, 34, 20)), (1.55, 1.85, 0.14, (88, 60, 26))])
    for x in (0.08, 0.86, 1.1, 1.9): t.rect(x, 0.0, x + 0.06, 2.5, BOIS)
    t.rect(0.08, 2.1, 1.96, 2.16, BOIS); t.rect(0.72, 0.9, 0.78, 1.3, (160, 162, 160)); silhouette(t, 1.5, 0.3, 1.0, (8, 9, 11))
    t.d.line([t.P(1.25, 0.6), t.P(1.75, 2.0)], fill=(44, 50, 60), width=round(0.05 * t.k))
    return t.fini()


def entresol():
    """Baies hautes et garde-corps de métal au-dessus de la banne."""
    t = Panneau(6.0, 0.8, 14, (44, 50, 56))
    lueur(t, [(1.1, 0.5, 0.2, (40, 34, 24)), (4.3, 0.45, 0.25, (30, 36, 42))])
    for x in (0.0, 1.0, 2.05, 3.0, 4.0, 4.95, 5.9): t.rect(x, 0.0, x + 0.1, 0.8, NOIR)
    for k in range(22): t.rect(0.14 + k * 0.27, 0.04, 0.18 + k * 0.27, 0.34, (112, 116, 120))
    t.rect(0.0, 0.33, 6.0, 0.39, (138, 142, 146))
    return t.fini()


def chaud(plaque):
    """Le jeu tire les sombres vers le bleu (noir peint (24, 25, 27) vu (7, 15, 28), mesuré) : les teintes sombres sont réchauffées d'avance, les claires gardées."""
    a = plaque[0].astype(int); k = np.clip((130 - a.max(axis=2)) / 40, 0, 1)[..., None]
    return (np.clip(a + k * (8, 1, -10), 0, 255).astype(np.uint8), *plaque[1:])


def images():
    return {n: chaud(v) for n, v in _images().items()}


def _images():
    return {'mon020-noir': uni(NOIR), 'mon020-toile': uni(TOILE), 'mon020-volant': uni(VOLANT), 'mon020-rouge': uni(ROUGE), 'mon020-soubasse': uni(SOUBASSE),
            'mon020-nom': lettres(6.0, 0.52, 46, 'CHIPOTLA', NOIR, 0.45, 0.9, 0.17),
            'mon020-plaque': lettres(1.5, 0.34, 40, 'CHIPOTLA', ROUGE, 0.2, 0.22, 0.2),
            'mon020-kfd': lettres(1.3, 0.38, 46, 'KFD', ROUGE, 0.32, 0.12, 0.27, 0.18),
            'mon020-kfd-noir': lettres(1.2, 0.36, 46, 'KFD', NOIR, 0.29, 0.12, 0.27, 0.18),
            'mon020-glace': glace(), 'mon020-porte': porte(), 'mon020-vitre': vitre(), 'mon020-droite': droite(), 'mon020-entresol': entresol()}


def pente(F, nom, a, b, za, zb, da, db):
    """Un pan d'une teinte, de (`za`, `da`) en bas à (`zb`, `db`) en haut."""
    u0, u1, v0, v1 = F.R.uv(nom, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def joues_store(F, s0, s1, zb, zt, d0, d1, c):
    for s, g in ((s0, -1), (s1, 1)): F.E.rel([F.q(s, d0, zb), F.q(s, d1, zb), F.q(s, d0, zt)], (F.t[0] * g, F.t[1] * g, 0), c)


def chipotla(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda f: s0 + f * L; Z = lambda z: z * k
    pa, pb = X(0.835), X(0.975)
    # front noir, porte en retrait à droite
    aplat(F, s0, s1, Z(2.55), H - 0.02, 0.05, 'mon020-noir')
    for a, b in ((s0, X(0.02)), (X(0.828), pa), (pb, s1)): aplat(F, a, b, 0.0, Z(2.55), 0.05, 'mon020-noir')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.05, 0.0, H - 0.02, NOIR, g)
    # les baies en retrait de 0,32 m, un pilier noir entre les deux
    for f0, f1, u in ((0.02, 0.41, (0.0, 0.47)), (0.43, 0.828, (0.51, 1.0))):
        F.mur(X(f0), X(f1), 0.0, Z(2.55), -0.32, 'mon020-glace', u)
        for x, g in ((X(f0), 1), (X(f1), -1)): F.joue(x, -0.32, 0.05, 0.0, Z(2.55), BOIS, g)
    aplat(F, X(0.41), X(0.43), 0.0, Z(2.55), 0.05, 'mon020-noir')
    # seuil à gauche, soubassement plein à droite, au nu du mur
    aplat(F, X(0.02), X(0.41), 0.0, Z(0.16), 0.02, 'mon020-noir'); aplat(F, X(0.43), X(0.828), 0.0, Z(0.64), 0.02, 'mon020-soubasse')
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.4, 0.05, 0.0, Z(2.55), BOIS, g)
    F.plat(pa, pb, -0.4, 0.05, Z(2.55), NOIR, False); F.mur(pa, pb, 0.0, Z(2.55), -0.4, 'mon020-porte')
    # le nom, sur le noir même
    F.mur(X(0.52) - 3.0, X(0.52) + 3.0, Z(3.43), Z(3.95), 0.065, 'mon020-nom')
    # store gris, incliné, et son volant
    a, b, zb, zt, da = X(0.01), X(0.985), Z(2.66), Z(3.28), 1.0
    pente(F, 'mon020-toile', a, b, zb, zt, da, 0.06); F.mur(a, b, Z(2.48), zb, da, 'mon020-volant', (0.25, 0.75), (0.25, 0.75))
    joues_store(F, a, b, zb, zt, 0.06, da, VOLANT)
    # la plaque rouge au-dessus de la porte, en avant du store
    c = X(0.985) - 0.85
    F.mur(c - 0.75, c + 0.75, Z(2.55), Z(2.89), da + 0.04, 'mon020-plaque'); F.plat(c - 0.75, c + 0.75, da - 0.04, da + 0.04, Z(2.89), ROUGE)


def kfd(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda f: s0 + f * L; Z = lambda z: z * k
    b = X(0.665)
    aplat(F, s0, s1, Z(2.45), H - 0.02, 0.04, 'mon020-noir')
    F.mur(s0 + 0.05, s1 - 0.05, Z(3.3), Z(4.1), 0.055, 'mon020-entresol')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.06, 0.0, H - 0.02, NOIR, g)
    F.mur(s0, b, 0.0, Z(2.45), 0.05, 'mon020-vitre')
    F.mur(b, s1, 0.0, Z(2.5), -0.12, 'mon020-droite')
    for s, g in ((b, 1), (s1, -1)): F.joue(s, -0.12, 0.05, 0.0, Z(2.5), NOIR, g)
    F.plat(b, s1, -0.12, 0.05, Z(2.5), NOIR, False)
    # la banne rouge, profonde, et son lambrequin au nom
    zl, zb, zt, da = Z(2.4), Z(2.78), Z(3.24), 0.95
    pente(F, 'mon020-rouge', s0 + 0.02, b, zb, zt, da, 0.06)
    c = X(0.43)
    F.mur(c - 0.65, c + 0.65, zl, zb, da, 'mon020-kfd')
    for u, v in ((s0 + 0.02, c - 0.65), (c + 0.65, b)): aplat(F, u, v, zl, zb, da, 'mon020-rouge')
    joues_store(F, s0 + 0.02, b, zb, zt, 0.06, da, (150, 22, 24))
    # le second nom, sur le noir
    F.mur(X(0.85) - 0.6, X(0.85) + 0.6, Z(2.62), Z(2.98), 0.06, 'mon020-kfd-noir')


FACADES = {'mon20-rapide1': chipotla, 'mon20-rapide2': kfd}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon20-rapide1': ((0.0, 2.55, -0.05, (30, 32, 36)), (2.55, 3.2, 0.4, TOILE), (3.2, None, 0.02, NOIR)),
        'mon20-rapide2': ((0.0, 2.45, -0.05, (32, 28, 28)), (2.45, 3.2, 0.35, ROUGE), (3.2, None, 0.02, NOIR))}
