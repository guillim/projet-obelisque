"""17, boulevard Montmartre (lieu `montmartre`, T908). `qui_est_la.py` (30 déc. 2026) : Au P'tit Paname et Ohayō à dessiner (OpenStreetMap, rien de plus récent contre eux) ;
La Tabatière est fermée dans Sirene depuis 2015, la société active au numéro (tabac, 2024) lui succède derrière la même enseigne, vue sur les photos : son nom de société
n'est jamais affiché, on dessine « La Tabatière » (« à confirmer »). Le local vacant n'est pas dessiné, ni les affiches « à louer » de l'étage, ni aucune marque.
Photos Panoramax du 29 oct. 2026 (12 à 15 m), regardées seulement, redressées pour mesurer. Mètres depuis le bord gauche vu de la rue et depuis le trottoir, hauteur
de référence de 4,5 m (ramenée à H).

Au P'tit Paname (`mon17-restaurant`)
  police : « AU P'TIT PANAME » en capitales à empattements, traits contrastés, blanc crème, 0,27 m, sur 95 % d'un panneau de 4 m ; dessous « BISTRO DE BOULEVARD » en petit bâton espacé ;
           aucune lumière
  couleurs : panneau vert-de-gris ardoise, store bleu canard à arches crème, façade gris foncé neutre, devanture presque noire, ampoules orange
  forme en gros : impostes à petits bois en haut, panneau au milieu gauche, store incliné et profond sur tout le front, devanture sombre ouverte sur la terrasse, porte en retrait
  enseigne sur la rue : aucune potence
  signes distinctifs : le store bleu canard à arches, la guirlande d'ampoules sous le store, le rond clair du store à droite, l'ardoise

La Tabatière (`mon17-tabac`)
  police : « LA TABATIÈRE » en capitales bâton grasses étroites, blanches, lumineuses, 0,22 m, 29 % du front, un peu à gauche du milieu ; « CAFÉ » au bord gauche
  couleurs : store rouge sombre à face plus vive, façade gris vert, vitrine noire
  forme en gros : store profond en caisson, lambrequin droit, vitrine basse à porte vitrée et présentoirs de cartes
  enseigne sur la rue : lame rouge verticale « TABAC » ; panneau jaune en pointe « CAVE À CIGARES » à gauche
  signes distinctifs : le store rouge, la lame rouge, la pointe jaune, les tourniquets de cartes

Ohayō (`mon17-japonais`)
  police : « Ohayō » en bâton rond brun noir à macron, à gauche ; « おはよう » au trait, à droite du milieu, et « Restaurant Japonais » dessous
  couleurs : bandeau de bois beige, menuiseries gris ardoise, lampions rouges, boules orange dedans
  forme en gros : bandeau haut, tablette, guirlande, porte en retrait à gauche, quatre baies à droite avec deux affiches blanches (menus)
  enseigne sur la rue : lame noire verticale « Ohayō » au-dessus du bandeau
  signes distinctifs : le bandeau de bois, les deux lampions rouges, les boules orange, la guirlande rose"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'montmartre'
REF = 4.5
# teintes peintes : la lumière d'ombre du jeu éteint et bleuit, d'où des tons plus chauds et plus clairs que sur la photo
GRIS, NOIR, CANARD, CREME, ARDOISE = (92, 88, 80), (34, 32, 28), (10, 108, 112), (236, 222, 186), (90, 92, 84)
ROUGE, ROUGE2, VERDATRE, BOIS = (170, 34, 26), (120, 30, 24), (110, 112, 100), (206, 172, 134)
BRUN = (44, 30, 24)


# capitales à empattements, à nous : (avance, traits (points, épaisseur)) sur une capitale de haut 1
G_, F_ = 0.165, 0.075


def _s(x, z, l=0.09): return (((x - l, z), (x + l, z)), 0.065)


SERIF = {
    'A': (0.7, [(((0.1, 0.02), (0.34, 0.98)), F_), (((0.34, 0.98), (0.6, 0.02)), G_), (((0.2, 0.31), (0.5, 0.31)), F_), _s(0.1, 0.04), _s(0.6, 0.04)]),
    'U': (0.7, [(((0.11, 0.98), (0.11, 0.3), (0.2, 0.08), (0.36, 0.04), (0.52, 0.1), (0.59, 0.32)), G_), (((0.59, 0.98), (0.59, 0.3)), F_), _s(0.11, 0.96), _s(0.59, 0.96)]),
    'P': (0.58, [(((0.14, 0.02), (0.14, 0.98)), G_), (((0.14, 0.96), (0.38, 0.96), (0.5, 0.84), (0.5, 0.66), (0.38, 0.52), (0.14, 0.51)), F_ * 1.4), _s(0.14, 0.04, 0.11), _s(0.14, 0.96)]),
    'T': (0.6, [(((0.04, 0.95), (0.56, 0.95)), F_ * 1.2), (((0.3, 0.02), (0.3, 0.95)), G_), (((0.06, 0.95), (0.06, 0.76)), F_), (((0.54, 0.95), (0.54, 0.76)), F_), _s(0.3, 0.04, 0.12)]),
    'I': (0.3, [(((0.15, 0.02), (0.15, 0.98)), G_), _s(0.15, 0.04), _s(0.15, 0.96)]),
    'N': (0.72, [(((0.12, 0.02), (0.12, 0.98)), F_), (((0.14, 0.96), (0.58, 0.04)), G_), (((0.6, 0.02), (0.6, 0.98)), F_), _s(0.12, 0.04), _s(0.12, 0.96), _s(0.6, 0.96)]),
    'M': (0.88, [(((0.11, 0.02), (0.15, 0.98)), F_), (((0.16, 0.96), (0.43, 0.1)), G_), (((0.43, 0.1), (0.72, 0.96)), F_), (((0.73, 0.98), (0.78, 0.02)), G_), _s(0.11, 0.04), _s(0.78, 0.04), _s(0.15, 0.96), _s(0.73, 0.96)]),
    'E': (0.62, [(((0.13, 0.02), (0.13, 0.98)), G_), (((0.13, 0.95), (0.53, 0.95), (0.54, 0.76)), F_), (((0.13, 0.5), (0.4, 0.5)), F_), (((0.13, 0.05), (0.54, 0.05), (0.56, 0.25)), F_), _s(0.13, 0.04), _s(0.13, 0.96)]),
    '’': (0.24, [(((0.14, 0.98), (0.12, 0.86), (0.08, 0.72)), G_ * 0.75)])}


def serif(t, x, z, h, texte, l, c):
    """`texte` de `x` à `x + l`, pied en `z`, capitale de `h`."""
    A = [SERIF[q][0] if q != ' ' else 0.3 for q in texte]; k = l / (sum(A) * h)
    for q, a in zip(texte, A):
        if q != ' ':
            for P, e in SERIF[q][1]:
                t.d.line([t.P(x + u * h * k, z + v * h) for u, v in P], fill=c, width=max(1, round(e * h * t.k)), joint='curve')
        x += a * h * k


def net(t, x, y, h, texte, c, e, esp):
    """Du bâton de `h` mètres, pied en (`x`, `y`)."""
    ecrire(t.d, *t.P(x, y), h * t.k, texte, c, e, esp)


def disque(t, x, z, r, c): t.d.ellipse([*t.P(x - r, z + r), *t.P(x + r, z - r)], fill=c)


# ---------------------------------------------------------------- Au P'tit Paname
PAN_L, PAN_H = 4.0, 0.72


def panneau_paname():
    fond = (112, 126, 112); t = Panneau(PAN_L, PAN_H, 54, fond)
    t.d.rectangle([*t.P(0.02, PAN_H - 0.02), *t.P(PAN_L - 0.02, 0.02)], outline=(150, 160, 146), width=round(0.025 * t.k))
    serif(t, 0.1, 0.3, 0.32, 'AU P’TIT PANAME', PAN_L - 0.2, (250, 242, 216))
    u = 0.145; w = large('BISTRO DE BOULEVARD', 0.34, 0.21) * u; u *= min(1.0, 2.4 / w); w = large('BISTRO DE BOULEVARD', 0.34, 0.21) * u
    net(t, (PAN_L - w) / 2, 0.075, u, 'BISTRO DE BOULEVARD', (255, 252, 240), 0.21, 0.34)
    return t.fini()


def impostes():
    """Deux groupes de petits bois au-dessus du panneau : reflets de feuillage irréguliers."""
    t = Panneau(8.2, 0.48, 12, GRIS); r = np.random.default_rng(17)
    for x0, x1 in ((0.45, 3.25), (4.55, 7.75)):
        t.rect(x0, 0.04, x1, 0.44, (60, 58, 52))
        x = x0 + 0.08
        while x < x1 - 0.4:
            w = r.uniform(0.5, 0.75); t.rect(x, 0.09, min(x + w, x1 - 0.08), 0.39, (86, 98, 106))
            for _ in range(5): disque(t, x + r.uniform(0.1, w - 0.1), r.uniform(0.14, 0.33), r.uniform(0.04, 0.11), [(150, 146, 112), (118, 122, 96), (176, 180, 184)][r.integers(3)])
            x += w + 0.1
    return t.fini()


def store_paname():
    """La toile bleu canard à arches crème pâle."""
    t = Panneau(8.2, 0.64, 20, CANARD); arche = (170, 182, 160); t.rect(0.0, 0.0, 8.2, 0.05, arche); t.rect(0.0, 0.56, 8.2, 0.64, (8, 78, 84))
    for x in (0.38, 1.66, 2.94, 4.22, 5.5, 6.78):
        t.rect(x, 0.0, x + 0.28, 0.46, arche); t.rect(x + 0.08, 0.0, x + 0.2, 0.34, CANARD)
    return t.fini()


def guirlande(l, fond, ampoules, halo_c):
    """Une file d'ampoules sur son fil : écarts et éclats inégaux."""
    t = Panneau(l, 0.13, 26, fond); r = np.random.default_rng(3); x = 0.2
    t.rect(0.0, 0.095, l, 0.115, (16, 14, 12))
    while x < l - 0.12:
        disque(t, x, 0.055, 0.075, halo_c); disque(t, x, 0.055, 0.042, ampoules[r.integers(len(ampoules))])
        x += r.uniform(0.44, 0.56)
    return t.fini()


def devanture_paname():
    """8,2 × 2,6 m presque noirs : menuiseries fines, lueurs chaudes rares, l'ardoise ; la porte est à part."""
    t = Panneau(8.2, 2.6, 11, (18, 17, 15)); r = np.random.default_rng(11)
    for x in (0.1, 1.45, 2.8, 4.1, 6.6, 7.95): t.rect(x, 0.0, x + 0.11, 2.6, (52, 56, 44))
    t.rect(0.0, 2.0, 8.2, 2.08, (52, 56, 44)); t.rect(0.0, 0.0, 4.1, 0.5, (30, 32, 24))
    for x, z, s in ((0.7, 1.75, 0.09), (2.2, 1.55, 0.06), (3.6, 1.85, 0.05), (7.3, 1.7, 0.08), (7.55, 1.3, 0.04)):
        disque(t, x, z, s * 2.1, (58, 36, 16)); disque(t, x, z, s, (255, 192, 108))
    for x in (0.55, 1.9, 3.2, 6.95, 7.5):
        for _ in range(4): x_ = x + r.uniform(0.0, 0.5); z = r.uniform(0.7, 1.35); t.rect(x_, z, x_ + r.uniform(0.04, 0.12), z + r.uniform(0.04, 0.16), [(70, 48, 26), (96, 70, 40), (44, 42, 38)][r.integers(3)])
    for x, w, hz, rotin in ((0.72, 0.25, 1.08, (132, 84, 40)), (2.45, 0.19, 0.9, (106, 70, 36)), (3.5, 0.23, 1.0, (146, 100, 52))):   # dossiers de rotin, aucun pareil
        t.d.chord([*t.P(x - w, hz), *t.P(x + w, hz - 0.52)], 180, 360, fill=rotin); t.rect(x - w, 0.3, x + w, hz - 0.3, (190, 172, 132)); t.rect(x - w, 0.44, x + w, 0.52, rotin); t.rect(x - w + 0.04, 0.0, x - w + 0.1, 0.3, rotin); t.rect(x + w - 0.1, 0.0, x + w - 0.04, 0.3, rotin)
    t.rect(1.6, 0.72, 2.12, 0.78, (120, 112, 96)); t.rect(1.83, 0.0, 1.89, 0.72, (70, 66, 58))                  # un guéridon
    t.rect(5.95, 0.35, 6.45, 1.9, (14, 16, 16))                          # ardoise : des traits de craie, aucun mot
    for z, a, b in ((1.7, 0.08, 0.4), (1.45, 0.12, 0.34), (1.3, 0.1, 0.42), (1.1, 0.14, 0.3), (0.85, 0.08, 0.4), (0.7, 0.12, 0.36)): t.d.line([t.P(5.95 + a, z), t.P(5.95 + b, z + 0.03)], fill=(190, 192, 184), width=round(0.035 * t.k))
    return t.fini()


def porte_paname():
    t = Panneau(1.2, 2.35, 20, (50, 54, 42))
    t.rect(0.1, 0.55, 0.56, 2.15, (30, 22, 14)); t.rect(0.64, 0.55, 1.1, 2.15, (30, 22, 14))
    for x in (0.33, 0.87): disque(t, x, 1.85, 0.13, (90, 56, 22)); disque(t, x, 1.85, 0.05, (255, 210, 130))
    t.rect(0.5, 1.0, 0.54, 1.4, (200, 170, 100)); t.rect(0.66, 1.0, 0.7, 1.4, (200, 170, 100))
    return t.fini()


# ---------------------------------------------------------------- La Tabatière
TAB_L, TAB_H = 4.0, 0.46


def lambrequin_tabac():
    t = Panneau(TAB_L, TAB_H, 48, ROUGE)
    t.rect(0.0, 0.0, TAB_L, 0.04, ROUGE2); h, e, esp = 0.29, 0.23, 0.22; nom = 'LA TABATIERE'; w = large(nom, esp, e) * h; l = 1.36
    k = 320; im = Image.new('L', (round((w + 0.1) * k), round((h + 0.14) * k)), 0); ecrire(ImageDraw.Draw(im), 0.05 * k, (h + 0.08) * k, h * k, nom, 255, e, esp)
    im = im.resize((round(l * t.k), round((h + 0.14) * t.k)), Image.LANCZOS).point(lambda v: min(255, v * 9 // 5)); x = 0.45 * TAB_L - l / 2; xy = t.P(x, h + 0.08 + 0.095)
    lueur = Image.new('L', t.im.size, 0); lueur.paste(im, (round(xy[0]), round(xy[1]))); lueur = lueur.filter(ImageFilter.GaussianBlur(0.04 * t.k))
    t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + (np.asarray(lueur, int)[..., None] * np.array((0.45, 0.3, 0.22)))).astype(np.uint8))
    t.im.paste((255, 255, 255), (round(xy[0]), round(xy[1])), im); t.d = ImageDraw.Draw(t.im)
    net(t, 0.14, 0.14, 0.17, 'CAFÉ', (214, 176, 166), 0.15, 0.14)
    return t.fini()


def pointe_cave():
    """Le panneau jaune en pointe, fond gris-vert de la façade autour."""
    t = Panneau(1.0, 0.62, 40, VERDATRE); t.d.polygon([t.P(*p) for p in ((0.02, 0.6), (0.62, 0.55), (0.99, 0.06), (0.04, 0.02))], fill=(246, 200, 56))
    for texte, z, u in (('CAVE À', 0.33, 0.17), ('CIGARES', 0.1, 0.14)):
        net(t, 0.1, z, u, texte, (28, 20, 10), 0.2, 0.18)
    return t.fini()


def lame(texte, fond, c, l, h, px):
    """Une lame verticale, lettres empilées."""
    t = Panneau(l, h, px, fond); n = len(texte); pas = (h - 0.06) / n; u = min(pas * 0.72, l * 0.66)
    for i, q in enumerate(texte):
        w = large(q, 0.0, 0.18) * u; net(t, (l - w) / 2, h - 0.03 - (i + 1) * pas + (pas - u) / 2, u, q, c, 0.18, 0.0)
    return t.fini()


def vitrine_tabac():
    """La glace du tabac : présentoirs de cartes en désordre, armoire fraîche, porte vitrée sombre, sans marque."""
    t = Panneau(4.0, 2.7, 16, (26, 24, 22)); r = np.random.default_rng(5)
    for x in (0.0, 1.55, 2.6, 3.86): t.rect(x, 0.0, x + 0.14, 2.7, (44, 40, 36))
    t.rect(0.0, 2.34, 4.0, 2.42, (44, 40, 36))
    t.rect(1.7, 0.1, 2.56, 2.3, (62, 58, 54)); t.rect(1.78, 0.18, 2.48, 2.22, (24, 28, 32))                     # porte vitrée sombre
    t.d.line([t.P(1.86, 1.1), t.P(2.16, 2.1)], fill=(62, 70, 78), width=round(0.07 * t.k)); t.rect(1.9, 0.55, 2.2, 0.72, (96, 78, 52))
    t.rect(2.4, 0.9, 2.45, 1.5, (210, 200, 180))
    t.rect(2.8, 0.25, 3.7, 2.25, (30, 46, 66)); [t.rect(2.88, z, 3.62, z + 0.05, (120, 160, 190)) for z in (0.7, 1.22, 1.74)]
    for z in (0.75, 1.27, 1.79):
        x = 2.9
        while x < 3.55: w = r.uniform(0.07, 0.15); t.rect(x, z, x + w, z + r.uniform(0.2, 0.38), [(220, 222, 226), (80, 130, 160), (200, 170, 80), (150, 60, 50)][r.integers(4)]); x += w + r.uniform(0.03, 0.08)
    for x0 in (0.28, 0.86):                                             # tourniquets de cartes postales
        t.rect(x0 + 0.2, 0.0, x0 + 0.26, 0.3, (150, 140, 130))
        z = 0.3
        while z < 1.75:
            x = x0 + r.uniform(0.0, 0.05)
            while x < x0 + 0.44: w = r.uniform(0.1, 0.17); t.rect(x, z, min(x + w, x0 + 0.5), z + r.uniform(0.12, 0.17), [(232, 228, 214), (188, 206, 214), (214, 176, 120), (168, 96, 76)][r.integers(4)]); x += w + 0.035
            z += r.uniform(0.2, 0.24)
    disque(t, 1.4, 2.05, 0.12, (206, 40, 36))
    for x, z in ((0.5, 2.1), (2.1, 2.55), (3.3, 2.55)): disque(t, x, z, 0.07, (255, 224, 170))
    return t.fini()


# ---------------------------------------------------------------- Ohayō
BAN_L, BAN_H = 5.6, 0.8


def _hira(t, x, z, h, c):
    """« おはよう » au trait, à nous : case de 1 × 1 par signe."""
    S = {'o': [[(0.08, 0.72), (0.62, 0.74)], [(0.34, 0.96), (0.33, 0.14), (0.24, 0.04), (0.12, 0.12), (0.16, 0.28), (0.34, 0.4), (0.6, 0.44), (0.8, 0.34), (0.82, 0.18), (0.68, 0.06), (0.5, 0.02)], [(0.66, 0.9), (0.86, 0.72)]],
         'ha': [[(0.16, 0.94), (0.11, 0.6), (0.12, 0.25), (0.18, 0.04), (0.24, 0.18)], [(0.4, 0.7), (0.96, 0.72)], [(0.68, 0.96), (0.68, 0.18), (0.58, 0.06), (0.44, 0.1), (0.44, 0.24), (0.58, 0.3), (0.78, 0.22), (0.96, 0.08)]],
         'yo': [[(0.52, 0.66), (0.86, 0.72)], [(0.52, 0.96), (0.52, 0.18), (0.42, 0.06), (0.24, 0.08), (0.22, 0.22), (0.36, 0.3), (0.58, 0.24), (0.88, 0.06)]],
         'u': [[(0.3, 0.94), (0.68, 0.86)], [(0.14, 0.62), (0.44, 0.72), (0.7, 0.7), (0.82, 0.56), (0.8, 0.36), (0.66, 0.16), (0.4, 0.02)]]}
    for q in ('o', 'ha', 'yo', 'u'):
        for Q in S[q]: t.d.line([t.P(x + u * h * 0.92, z + v * h) for u, v in Q], fill=c, width=round(0.1 * h * t.k), joint='curve')
        x += h * 1.03


def bandeau_ohayo():
    t = Panneau(BAN_L, BAN_H, 48, BOIS); r = np.random.default_rng(9)
    for _ in range(26): x, z = r.uniform(0, BAN_L), r.uniform(0.02, BAN_H - 0.02); t.d.line([t.P(x, z), t.P(x + r.uniform(0.3, 1.1), z)], fill=(186, 150, 112), width=round(0.016 * t.k))
    nom = 'Ohayo'; e, esp = 0.16, 0.14; u = 1.14 / large(nom, esp, e); w = 1.14; x = 0.42; y = 0.24
    net(t, x, y, u, nom, (32, 22, 16), e, esp)
    der = large('o', 0, e) * u; t.d.line([t.P(x + w - der * 0.85, y + u * 0.86), t.P(x + w - der * 0.15, y + u * 0.86)], fill=(32, 22, 16), width=round(0.04 * t.k))   # le macron du ō
    _hira(t, 3.1, 0.39, 0.35, (26, 16, 10))
    s = 'Restaurant Japonais'; u = 2.3 / large(s, 0.16, 0.17); u = min(u, 0.23); w = large(s, 0.16, 0.17) * u
    net(t, 3.88 - w / 2, 0.09, u, s, (26, 16, 10), 0.17, 0.16)
    return t.fini()


def vitrine_ohayo():
    """5,6 × 2,75 : porte à gauche (menu illustré), quatre baies, boules orange inégales dedans, deux menus blancs."""
    t = Panneau(5.6, 2.75, 14, (34, 28, 22)); r = np.random.default_rng(21)
    for x0, x1 in ((2.0, 2.78), (2.94, 3.72), (3.88, 4.66), (4.82, 5.5)): t.rect(x0, 0.35, x1, 2.62, (60, 40, 26))
    for x, z, s in ((2.3, 2.34, 0.2), (2.62, 2.02, 0.13), (3.2, 2.28, 0.24), (3.5, 1.92, 0.16), (4.14, 2.42, 0.14), (4.34, 2.06, 0.22), (5.04, 2.36, 0.19), (5.28, 2.02, 0.12)):
        disque(t, x, z, s, (240, 140, 34)); disque(t, x - s * 0.15, z + s * 0.1, s * 0.62, (255, 188, 76))
    for x, z, w in ((2.15, 0.7, 0.5), (3.1, 0.8, 0.42), (4.02, 0.65, 0.3), (5.0, 0.75, 0.4)): t.rect(x, z, x + w, z + 0.08, (120, 86, 54))
    for x in (1.84, 2.78, 3.72, 4.66, 5.5): t.rect(x, 0.0, x + 0.16, 2.75, ARDOISE)
    t.rect(1.84, 2.62, 5.6, 2.75, ARDOISE); t.rect(1.84, 0.0, 5.6, 0.35, ARDOISE)
    for x0 in (3.98, 4.9):                                              # les menus collés : des blocs, aucun mot
        t.rect(x0, 0.6, x0 + 0.6, 1.72, (240, 236, 224))
        for z in np.arange(0.72, 1.62, 0.17): t.rect(x0 + 0.08, z, x0 + 0.08 + r.uniform(0.2, 0.44), z + 0.05, [(120, 112, 104), (170, 60, 48)][int(r.random() < 0.25)])
    return t.fini()


def porte_ohayo():
    t = Panneau(1.84, 2.75, 16, (38, 30, 24))
    t.rect(0.0, 0.0, 0.14, 2.75, ARDOISE); t.rect(1.7, 0.0, 1.84, 2.75, ARDOISE); t.rect(0.14, 2.45, 1.7, 2.75, (28, 24, 22))
    t.rect(0.14, 0.0, 0.72, 2.45, (24, 22, 20))                          # le menu illustré
    t.rect(0.2, 1.2, 0.66, 1.9, (206, 190, 160))
    for x, z, s, c in ((0.32, 0.95, 0.11, (232, 120, 84)), (0.55, 0.66, 0.13, (238, 230, 210)), (0.3, 0.4, 0.12, (100, 150, 90)), (0.54, 0.24, 0.1, (232, 120, 84))): disque(t, x, z, s, c)
    t.rect(0.84, 0.0, 1.62, 2.4, ARDOISE); t.rect(0.94, 0.12, 1.52, 2.28, (86, 58, 36)); t.rect(1.0, 0.9, 1.04, 1.5, (220, 214, 200))
    disque(t, 1.24, 1.95, 0.14, (252, 170, 60))
    return t.fini()


def lampion():
    t = Panneau(0.34, 0.5, 40, ARDOISE)
    t.d.ellipse([*t.P(0.01, 0.44), *t.P(0.33, 0.06)], fill=(226, 44, 34)); t.d.ellipse([*t.P(0.07, 0.4), *t.P(0.22, 0.12)], fill=(255, 96, 60))
    t.rect(0.09, 0.42, 0.25, 0.49, (28, 20, 18)); t.rect(0.09, 0.01, 0.25, 0.08, (28, 20, 18))
    for z in (0.17, 0.25, 0.33): t.d.line([t.P(0.04, z), t.P(0.3, z)], fill=(150, 26, 20), width=max(1, round(0.012 * t.k)))
    return t.fini()


def images():
    return {'mon017-gris': uni(GRIS), 'mon017-noir': uni(NOIR), 'mon017-canard': uni(CANARD), 'mon017-creme': uni(CREME), 'mon017-ardoise': uni(ARDOISE),
            'mon017-rouge': uni(ROUGE), 'mon017-rouge2': uni(ROUGE2), 'mon017-verdatre': uni(VERDATRE), 'mon017-bois': uni(BOIS), 'mon017-laiton': uni((190, 158, 96)),
            'mon017-pan': panneau_paname(), 'mon017-impostes': impostes(), 'mon017-store': store_paname(),
            'mon017-ampoules': guirlande(8.2, (22, 20, 16), ((255, 186, 80), (255, 160, 60), (255, 208, 120)), (140, 62, 14)),
            'mon017-devant': devanture_paname(), 'mon017-porte': porte_paname(),
            'mon017-lamb': lambrequin_tabac(), 'mon017-cave': pointe_cave(), 'mon017-tabac': lame('TABAC', (206, 36, 30), (255, 244, 232), 0.34, 1.0, 44), 'mon017-glace': vitrine_tabac(),
            'mon017-ban': bandeau_ohayo(), 'mon017-vitres': vitrine_ohayo(), 'mon017-entree': porte_ohayo(), 'mon017-lampion': lampion(),
            'mon017-rose': guirlande(3.9, ARDOISE, ((255, 150, 140), (255, 196, 150), (255, 130, 170)), (170, 76, 76)),
            'mon017-lame': lame('Ohayo', (20, 20, 20), (236, 232, 224), 0.3, 1.05, 36)}


def pente(F, nom, a, b, za, zb, da, db, u=(0, 1), v=(0.0, 1.0)):
    """Un pan texturé, de (`za`, `da`) en bas à (`zb`, `db`) en haut."""
    u0, u1, v0, v1 = F.R.uv(nom, *u, *v)
    F.E._verser(F.E.rasant, [F.q(a, da, za), F.q(b, da, za), F.q(b, db, zb), F.q(a, db, zb)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def retrait(F, a, b, z1, prof, joue, nom):
    """Une porte en retrait : joues, linteau, fond."""
    for s, g in ((a, 1), (b, -1)): F.joue(s, -prof, 0.06, 0.0, z1, joue, g)
    F.plat(a, b, -prof, 0.06, z1, joue, False); F.mur(a, b, 0.0, z1, -prof, nom)


def paname(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 8.2; Z = lambda z: z * k
    pa, pb = X(4.35), X(5.55)
    for a, b in ((X(0.0), pa), (pb, X(8.2))): F.mur(a, b, 0.0, Z(2.6), 0.02, 'mon017-devant', ((a - s0) / L, (b - s0) / L))
    retrait(F, pa, pb, Z(2.35), 0.34, NOIR, 'mon017-porte'); aplat(F, pa, pb, Z(2.35), Z(2.6), 0.02, 'mon017-noir')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.12, 0.0, H - 0.02, GRIS, g)
    for a, b in ((0.0, 0.16), (8.04, 8.2)): aplat(F, X(a), X(b), 0.0, Z(3.15), 0.06, 'mon017-gris')
    # bandeau gris, impostes, moulure, corniche
    aplat(F, s0, s1, Z(2.6), H - 0.02, 0.025, 'mon017-gris'); F.mur(s0, s1, Z(3.9), Z(4.38), 0.04, 'mon017-impostes')
    F.bloc(s0, s1, 0.0, 0.16, Z(4.4), H - 0.02, GRIS, 'fhb')
    # panneau du nom, légèrement en saillie, et sa tranche
    a, b = X(3.85) - PAN_L / 2, X(3.85) + PAN_L / 2
    F.mur(a, b, Z(3.15), Z(3.15) + PAN_H, 0.14, 'mon017-pan'); F.plat(a, b, 0.0, 0.14, Z(3.15) + PAN_H, (70, 76, 70))
    for s, g in ((a, -1), (b, 1)): F.joue(s, 0.0, 0.14, Z(3.15), Z(3.15) + PAN_H, (60, 68, 60), g)
    # store incliné et profond, sa guirlande
    pente(F, 'mon017-store', X(0.05), X(8.15), Z(2.62), Z(3.14), 0.95, 0.1)
    for s, g in ((X(0.05), -1), (X(8.15), 1)): F.E.rel([F.q(s, 0.1, Z(2.62)), F.q(s, 0.95, Z(2.62)), F.q(s, 0.1, Z(3.14))], (F.t[0] * g, F.t[1] * g, 0), (8, 88, 92))
    F.mur(X(0.1), X(8.1), Z(2.49), Z(2.62), 0.93, 'mon017-ampoules')


def tabac(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 4.0; Z = lambda z: z * k
    pa, pb = X(1.62), X(2.62)
    for a, b in ((s0, pa), (pb, s1)): F.mur(a, b, 0.0, Z(2.7), 0.02, 'mon017-glace', ((a - s0) / L, (b - s0) / L))
    for s, g in ((pa, 1), (pb, -1)): F.joue(s, -0.34, 0.02, 0.0, Z(2.35), (44, 40, 36), g)
    F.plat(pa, pb, -0.34, 0.02, Z(2.35), (44, 40, 36), False); F.mur(pa, pb, 0.0, Z(2.35), -0.34, 'mon017-glace', ((pa - s0) / L, (pb - s0) / L), (0.0, 0.87)); aplat(F, pa, pb, Z(2.35), Z(2.7), 0.02, 'mon017-noir')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, H - 0.02, VERDATRE, g)
    aplat(F, s0, s1, Z(2.7), H - 0.02, 0.025, 'mon017-verdatre'); F.bloc(s0, s1, 0.0, 0.16, Z(4.4), H - 0.02, GRIS, 'fhb')
    # store en caisson : toile inclinée, lambrequin droit au nom, joues
    pente(F, 'mon017-rouge2', s0, s1, Z(3.08), Z(3.46), 0.92, 0.06, (0.25, 0.75), (0.25, 0.75))
    F.mur(s0, s1, Z(3.08) - TAB_H, Z(3.08), 0.92, 'mon017-lamb')
    for s, g in ((s0, -1), (s1, 1)):
        F.joue(s, 0.06, 0.92, Z(2.62), Z(3.08), ROUGE2, g); F.E.rel([F.q(s, 0.06, Z(3.08)), F.q(s, 0.92, Z(3.08)), F.q(s, 0.06, Z(3.46))], (F.t[0] * g, F.t[1] * g, 0), ROUGE2)
    F.plat(s0, s1, 0.02, 0.92, Z(2.62), (90, 26, 22), False)
    # la pointe jaune à gauche, la lame rouge à droite
    F.mur(X(0.1), X(1.1), Z(3.52), Z(4.14), 0.07, 'mon017-cave')
    drapeau(F, X(3.8), Z(3.3), 'mon017-tabac', 0.34, Z(1.0), (150, 26, 22), d0=0.62)


def japonais(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 5.6; Z = lambda z: z * k
    pa, pb = X(0.0), X(1.84)
    retrait(F, pa, pb, Z(2.75), 0.34, ARDOISE, 'mon017-entree'); F.mur(pb, s1, 0.0, Z(2.75), 0.03, 'mon017-vitres', ((pb - s0) / L, 1.0))
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.14, 0.0, H - 0.02, ARDOISE, g)
    aplat(F, s0, s1, Z(2.75), H - 0.02, 0.025, 'mon017-ardoise')
    # guirlande, tablette, bandeau de bois, haut de façade
    F.mur(X(0.6), X(4.5), Z(2.88), Z(3.01), 0.17, 'mon017-rose')
    F.bloc(s0, s1, 0.0, 0.24, Z(3.12), Z(3.24), ARDOISE, 'fhb')
    F.mur(s0, s1, Z(3.36), Z(3.36) + BAN_H, 0.13, 'mon017-ban'); F.plat(s0, s1, 0.0, 0.13, Z(3.36) + BAN_H, (150, 122, 92))
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, 0.0, 0.13, Z(3.36), Z(3.36) + BAN_H, BOIS, g)
    # les deux lampions, aux bouts
    for m in (0.06, 5.2): F.mur(X(m), X(m + 0.34), Z(2.62), Z(3.12), 0.3, 'mon017-lampion')
    drapeau(F, X(5.5), H - 0.02, 'mon017-lame', 0.3, 1.04, (26, 26, 26), d0=0.5)


FACADES = {'mon17-restaurant': paname, 'mon17-tabac': tabac, 'mon17-japonais': japonais}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon17-restaurant': ((0.0, 2.6, -0.05, (26, 24, 22)), (2.6, 3.2, 0.3, (20, 86, 92)), (3.2, 3.9, 0.05, (96, 108, 96)), (3.9, None, 0.02, GRIS)),
        'mon17-tabac': ((0.0, 2.6, -0.05, (34, 30, 28)), (2.6, 3.4, 0.4, ROUGE), (3.4, None, 0.02, VERDATRE)),
        'mon17-japonais': ((0.0, 3.2, -0.05, (76, 76, 68)), (3.2, 4.2, 0.1, BOIS), (4.2, None, 0.02, ARDOISE))}
