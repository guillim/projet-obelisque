"""Place Vendôme (T659) : les pièces peintes de l'ordonnance et la liste des commerces. Tout tient dans la moitié basse de l'atlas des murs
(0 à 24 m) : seuls les bouts de façade isolés la lisent ici, `tasser` réduit leur dessin de moitié dans un coin et `Ordonnance.tasser` fait
suivre leurs coordonnées. Donc aucune texture ni aucun appel de plus :
six fonds d'arcade (menuiserie vernie sombre, baie fermée de six façons depuis T690, châssis de l'entresol à petits bois dans le cintre),
refends fins, enseignes, chapiteau corinthien, agrafe, garde-corps de fer, œil-de-bœuf, tympan sculpté, plaque. Les noms des marques sont déformés
(docs/details-vendome-commerces.md ; les vrais noms ne sont écrits que là) ; les lettres sont dessinées ici, sans logo ni motif."""
import math
import unicodedata

from PIL import Image, ImageDraw, ImageFont

import zones_royale_facades as A

ECH = 1.25                                                                          # les fonds d'arcade sont peints 1,25 fois plus grands que le mur
BAIE = (0.22, 0.5, 2.48, 3.3)                                                      # la baie de la vitrine dans la pièce peinte : les commerces y ouvrent leur niche (T690)
L_ARC, H_ARC = 2.7, 6.3                                                            # l'arcade de la place, pour laquelle le fond est peint
Z_FOND, Z_REFEND, H_REFEND, H_NOM, L_NOM = 12.05, 20.0, 2.52, 0.68, 5.6
NOM_MUR = (2.6, 0.32)                                                              # une enseigne sur le mur : petite et sobre
# pièces : (u0, z0, largeur, hauteur) en mètres d'atlas ; le coin (0 à 11,5 ; 0 à 12) garde la rangée nord réduite
TYMPAN, CHAPITEAU, FER, OEIL, AGRAFE, PLAQUE = (11.6, 0.05, 11.0, 2.4), (20.6, 16.15, 1.7, 1.4), (20.45, 14.85, 2.5, 1.2), (20.6, 12.05, 1.8, 2.7), (20.5, 17.65, 0.9, 1.4), (21.5, 17.65, 1.3, 0.9)
PIERRE, CLAIR, CREUXP = (221, 214, 199), (236, 230, 214), (150, 142, 126)          # la matière des murs les réchauffe (`MIEL`)
OR, ARGENT, BLANC, NOIR, CREME = (214, 182, 112), (204, 206, 210), (240, 238, 232), (26, 25, 27), (232, 224, 204)
# fonds d'arcade : menuiserie, verre de la baie, fermeture peinte pour une arcade sans commerce (T690 ; un commerce y ouvre sa niche)
FONDS = [((30, 28, 28), (34, 40, 70), 'voilage ivoire'), ((62, 40, 28), (168, 120, 66), 'volets de chêne'), ((26, 44, 36), (30, 66, 50), 'store baissé'),
         ((58, 58, 60), (122, 112, 122), 'rideaux ouverts'), ((78, 40, 28), (74, 46, 32), 'voilage gris-bleu'), ((44, 38, 34), (62, 60, 58), 'voilages sombres')]
METIERS = {'joaillerie': 0, 'joaillerie claire': 1, 'montres': 2, 'mode': 3, 'chemises': 3, 'parfums': 4, 'maroquinerie': 4, 'chocolat': 4, 'opticien': 2, 'chaussures': 3}
STORE_BLANC, STORE_ROUGE = (244, 234, 212), (124, 22, 30)                          # blanc cassé chaud : à l'ombre, un blanc pur vire au bleu du ciel

# (x, y du jeu, nom du jeu, métier, rang, fond de l'enseigne, lettres, genre de lettres, store) ; rang P : deux arcades, store, enseigne sur chacune
B = lambda x, y, nom, metier, rang, fond, lettres, genre='fines', store=None: dict(x=x, y=y, nom=nom, metier=metier, rang=rang, fond=fond, lettres=lettres, genre=genre, store=store)
BOUTIQUES = [
    B(375, 414, 'Courbette', 'joaillerie claire', 'M', CREME, (150, 118, 60)), B(379, 423, 'Relax', 'montres', 'P', (22, 52, 40), OR, 'grasses', STORE_BLANC),
    B(384, 413, 'Jaeger-LeCoudre', 'montres', 'M', NOIR, ARGENT, 'espacees'), B(391, 404, 'Grand Seika', 'montres', 'M', (22, 30, 56), ARGENT),
    B(393, 525, 'Agraffe', 'joaillerie', 'M', NOIR, BLANC), B(401, 535, 'Lorenz Baume', 'joaillerie claire', 'M', (230, 222, 204), (120, 90, 54)),
    B(409, 540, 'Damiano', 'joaillerie', 'M', (20, 34, 70), OR), B(423, 542, 'Dubaï', 'joaillerie', 'M', NOIR, OR),
    B(437, 540, 'Quartier', 'joaillerie', 'P', (110, 16, 26), OR, 'penchees', STORE_ROUGE), B(450, 553, 'Bulgarie', 'joaillerie claire', 'P', (226, 220, 208), (140, 104, 52), 'espacees', STORE_BLANC),
    B(481, 565, 'Charret', 'chemises', 'M', (236, 234, 228), NOIR), B(482, 535, 'Bûcheron', 'joaillerie', 'P', NOIR, (220, 200, 150), 'espacees', STORE_BLANC),
    B(502, 532, 'Van Clef & Arpels', 'joaillerie claire', 'P', (196, 212, 190), (140, 110, 54), 'fines', STORE_BLANC), B(519, 519, 'Blancbain', 'montres', 'M', BLANC, (110, 114, 122), 'minuscules'),
    B(523, 489, 'Chenal', 'joaillerie', 'P', BLANC, NOIR, 'grasses', STORE_BLANC), B(520, 478, 'Piageot', 'joaillerie', 'M', (24, 50, 130), OR),
    B(515, 432, 'Calumet', 'joaillerie', 'P', (22, 30, 56), OR, 'espacees', STORE_BLANC), B(515, 411, 'KARAT Diamant Gemme', 'joaillerie', 'M', NOIR, ARGENT),
    B(513, 416, 'Patak Philippe', 'montres', 'P', (232, 222, 200), (84, 54, 34), 'grasses', STORE_BLANC), B(511, 406, 'Hulot', 'montres', 'M', (34, 34, 36), BLANC, 'grasses'),
    B(506, 395, 'Mikimoko', 'joaillerie claire', 'M', (196, 196, 194), (70, 70, 74)), B(497, 389, "D'or", 'mode', 'P', (150, 150, 152), BLANC, 'grasses', STORE_BLANC),
    B(477, 388, 'Briquet', 'montres', 'M', (92, 40, 28), OR, 'penchees'), B(455, 376, 'Louis Huitton', 'maroquinerie', 'P', (58, 38, 26), OR, 'espacees', STORE_BLANC),
    B(467, 358, 'Guerlaine', 'parfums', 'P', NOIR, BLANC, 'espacees', STORE_BLANC), B(481, 354, 'Avidis', 'mode', 'M', CREME, (60, 52, 46)),
    B(489, 352, 'Goyave', 'maroquinerie', 'M', (26, 56, 40), (222, 190, 80), 'grasses'), B(497, 350, 'Ex Nihilou', 'parfums', 'M', BLANC, NOIR),
    B(505, 349, 'Pommelato', 'joaillerie', 'M', (92, 40, 76), BLANC, 'minuscules'), B(424, 364, 'Léopard', 'joaillerie claire', 'P', BLANC, (150, 118, 60), 'espacees', STORE_BLANC),
    B(412, 344, 'Agraffe', 'joaillerie', 'M', NOIR, BLANC), B(448, 329, 'Glucci', 'mode', 'P', (214, 204, 184), (120, 92, 56), 'espacees', STORE_BLANC),
    B(410, 276, 'E B Meyerowitz', 'opticien', 'M', (92, 40, 28), OR), B(473, 334, 'Goyave', 'maroquinerie', 'M', (26, 56, 40), (222, 190, 80), 'grasses'),
    B(484, 332, 'Giuseppe Zenotti', 'chaussures', 'M', NOIR, OR), B(492, 311, 'Jean-Paul Levain', 'chocolat', 'M', (74, 48, 32), CREME, 'penchees'),
    B(492, 330, 'Lydia Corneille', 'joaillerie', 'M', (56, 30, 70), (220, 210, 226)),
]
HOTEL = dict(nom='Grand Hôtel Vauclerc', fond=(40, 38, 40), lettres=OR, genre='espacees')
CHANCELLERIE = dict(nom='Chancellerie', fond=(28, 30, 36), lettres=OR, genre='espacees')    # plaque publique : le nom du métier, sans rien d'autre
CASE = {}                                                                          # nom → (u, z) de son enseigne dans l'atlas : celles qui ont une arcade seulement
PLACES = [(11.6 + (k % 2) * 5.7, 2.55 + (k // 2) * 0.7) for k in range(26)] + [(0.05 + (k % 4) * 5.72, 22.58 + (k // 4) * 0.7) for k in range(8)]


def poser(noms):
    """Donne une case de l'atlas à chaque nom posé sur un mur ; à appeler avant de bâtir les fronts."""
    noms = sorted(set(noms))
    if len(noms) > len(PLACES): raise SystemExit('vendome : %d enseignes pour %d cases de l\'atlas' % (len(noms), len(PLACES)))
    CASE.clear(); CASE.update(zip(noms, PLACES))


def uv_nom(nom): u, z = CASE[nom]; return u, z, u + L_NOM, z + H_NOM


def tasser(T):
    """Réduit de moitié la rangée nord (0 à 24 m, toute la largeur) dans le coin bas de la feuille : image, masque, salissures et ombres."""
    y0 = T.Z(24.0); y0 += (T.PH - y0) % 2; H, W = T.PH - y0, T.PW
    for nom, mode, vide in (('img', Image.LANCZOS, PIERRE), ('msk', Image.NEAREST, T.PIERRE)):
        im = getattr(T, nom); q = im.crop((0, y0, W, T.PH)).resize((W // 2, H // 2), mode); ImageDraw.Draw(im).rectangle([0, y0, W - 1, T.PH - 1], fill=vide); im.paste(q, (0, T.PH - H // 2))
    for a in (T.sal, T.omb): q = a[y0:].reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3)); a[y0:] = 1.0; a[T.PH - H // 2:, :W // 2] = q


def fond_de(b, cle=0):
    """Le fond peint d'une arcade : celui du métier ; sans commerce, l'un des six fonds fermés, tournant de cinq en cinq (deux voisines diffèrent),
    ou celui que fixe `clos` (hôtel, Chancellerie : les mêmes voilages d'un bout à l'autre)."""
    if b and b.get('metier'): return METIERS.get(b['metier'], 0)
    return b['clos'] if b and b.get('clos') is not None else (cle * 5) % len(FONDS)


def _lettres(T, u, z, nom, fond, lettres, genre):
    """Une enseigne : plaque unie, filet, lettres dessinées (capitales sans accent fines, grasses, espacées, penchées, ou minuscules)."""
    x0, y0, x1, y1 = T.X(u), T.Z(z + H_NOM), T.X(u + L_NOM), T.Z(z); w, h = x1 - x0, y1 - y0; k = 3
    im = Image.new('RGB', (w * k, h * k), fond); d = ImageDraw.Draw(im); f = ImageFont.load_default(h * k * 0.72)
    d.rectangle([k, k, w * k - k - 1, h * k - k - 1], outline=tuple((a * 2 + b) // 3 for a, b in zip(fond, lettres)), width=k)
    t = nom if genre == 'minuscules' else ''.join(c for c in unicodedata.normalize('NFD', nom.upper()) if not unicodedata.combining(c)); pas = {'espacees': 0.34, 'fines': 0.14, 'minuscules': 0.1}.get(genre, 0.06) * h * k
    L = sum(d.textlength(c, font=f) + pas for c in t) - pas; x = (w * k - L) / 2
    if L > w * k * 0.92: f = ImageFont.load_default(h * k * 0.72 * w * k * 0.92 / L); pas *= w * k * 0.92 / L; L = sum(d.textlength(c, font=f) + pas for c in t) - pas; x = (w * k - L) / 2
    for c in t:
        for dx in ((0, k * 0.5, k) if genre == 'grasses' else (0, k * 0.4)): d.text((x + dx, h * k / 2), c, fill=lettres, font=f, anchor='lm')
        x += d.textlength(c, font=f) + pas
    if genre == 'penchees': im = im.transform(im.size, Image.AFFINE, (1, 0.22, -0.11 * h * k, 0, 1, 0), Image.BICUBIC, fillcolor=fond)
    T.img.paste(im.resize((w, h), Image.LANCZOS), (x0, y0)); T.dm.rectangle([x0, y0, x1 - 1, y1 - 1], fill=T.PEINT)


def _clos(T, P, k):
    """Ce qu'on voit dans la baie d'une arcade sans commerce (2,26 × 2,8 m, de (0,22 ; 0,5)) : six fermetures, une par fond. Les commerces y
    ouvrent une niche en volume (vendome_vitrines.py) : plus aucun objet peint (T690, les bustes et sacs en rang se lisaient comme des pictogrammes)."""
    x0, z0, x1, z1 = BAIE
    plis = lambda a, b, bas, haut, c0, c1, pas=0.14: [P(a + i * pas, bas, min(b, a + (i + 1) * pas), haut, c1 if i % 2 else c0) for i in range(int(math.ceil((b - a) / pas - 1e-6)))]
    if k == 0: plis(x0, x1, z0 + 0.1, z1, (228, 220, 200), (206, 198, 178)); P(x0, z0 + 0.1, x1, z0 + 0.16, (186, 178, 158))                       # voilage ivoire plissé
    elif k == 1:                                                                                                                              # volets intérieurs de chêne, à panneaux
        for i in range(4):
            a = x0 + i * 0.565; P(a + 0.01, z0 + 0.04, a + 0.555, z1 - 0.04, (146, 108, 70))
            for bas, haut in ((z0 + 0.14, 1.75), (1.87, z1 - 0.14)): P(a + 0.07, bas, a + 0.495, haut, (118, 84, 52)); P(a + 0.1, bas + 0.03, a + 0.465, haut - 0.03, (136, 100, 64))
        P(1.33, z0 + 0.04, 1.37, z1 - 0.04, (70, 48, 30))
    elif k == 2:                                                                                                                              # store crème baissé à mi-hauteur, reflet sur le verre sombre
        T.poly([P.q(0.5, z0), P.q(0.95, z0), P.q(1.6, 1.7), P.q(1.15, 1.7)], (52, 76, 62), A.VITRINE); P(x0, 1.7, x1, z1, (226, 218, 196))
        for i in range(1, 13): P(x0, 1.7 + i * 0.125, x1, 1.725 + i * 0.125, (200, 192, 170))
        P(x0, 1.66, x1, 1.72, (150, 142, 124))
    elif k == 3:                                                                                                                              # rideaux taupe ouverts sur une pièce sombre, une lampe allumée
        P(x0, z0, x1, z1, (40, 38, 42)); P(0.95, 1.22, 1.75, 1.27, (96, 70, 46)); P(1.33, 1.27, 1.37, 1.6, (150, 124, 80))
        T.poly([P.q(1.13, 1.6), P.q(1.57, 1.6), P.q(1.47, 1.95), P.q(1.23, 1.95)], (250, 222, 160), T.PEINT); plis(x0, 0.86, z0 + 0.06, z1, (154, 142, 126), (128, 116, 102), 0.128); plis(1.84, x1, z0 + 0.06, z1, (128, 116, 102), (154, 142, 126), 0.128)
    elif k == 4: plis(x0, x1, z0 + 0.16, z1, (152, 162, 172), (132, 142, 154)); P(x0, 2.9, x1, z1, (108, 118, 132)); P(x0, z0 + 0.1, x1, z0 + 0.16, (176, 148, 92))     # voilage gris-bleu sous un lambrequin, tringle de laiton
    else: plis(x0, x1, z0 + 0.12, 3.1, (100, 95, 87), (118, 112, 102), 0.2825)                                                                   # voilages sombres (T659)


def fonds(T):
    """Les six fonds d'arcade, dans leur boîte de 2,7 × 6,3 m : plinthe, vitrine, frise, impostes, traverse, châssis de l'entresol dans le cintre."""
    for k, (bois, fond, _) in enumerate(FONDS):
        u0 = 0.05 + k * (L_ARC * ECH + 0.02)

        def P(x0, z0, x1, z1, c, m=None, u0=u0): T.R(u0 + x0 * ECH, Z_FOND + z0 * ECH, u0 + x1 * ECH, Z_FOND + z1 * ECH, c, m or T.PEINT)
        P.q = lambda x, z, u0=u0: (u0 + x * ECH, Z_FOND + z * ECH)
        P.px = lambda x, z, u0=u0: (T.X(u0 + x * ECH), T.Z(Z_FOND + z * ECH))
        clair = tuple(min(255, int(v * 1.5 + 14)) for v in bois); P(0, 0, L_ARC, H_ARC, bois)
        P(0.14, 0.08, 2.56, 0.42, clair); P(0.2, 0.12, 2.5, 0.38, bois)                             # plinthe à panneau
        P(0.22, 0.5, 2.48, 3.3, fond, A.VITRINE)
        for j in range(5): P(0.22, 2.0 + j * 0.26, 2.48, 2.26 + j * 0.26, tuple(min(255, int(v * (1.0 + 0.09 * (j + 1)))) for v in fond), A.VITRINE)     # la lumière tombe du haut
        _clos(T, P, k)
        P(0.14, 3.36, 2.56, 3.7, clair); P(0.18, 3.4, 2.52, 3.66, bois); P(0.3, 3.52, 2.4, 3.535, (176, 148, 92))     # frise à filet doré
        for j in range(3): P(0.22 + j * 0.77, 3.78, 0.91 + j * 0.77, 4.5, (70, 76, 84), A.VITRINE); P(0.22 + j * 0.77, 4.2, 0.91 + j * 0.77, 4.5, (96, 100, 104), A.VITRINE)
        r = L_ARC / 2 - 0.12; zs = H_ARC - L_ARC / 2                                                 # le châssis de l'entresol : verre, voilage, petits bois
        T.demi(u0 + L_ARC / 2 * ECH, Z_FOND + zs * ECH, r * ECH, (64, 70, 78), A.VITRINE); T.demi(u0 + L_ARC / 2 * ECH, Z_FOND + zs * ECH, r * ECH * 0.985, (150, 142, 124) if k % 2 else (88, 92, 98), A.VITRINE, 180, 360)
        P(0.12, zs, 2.58, zs + 0.5, (182, 174, 156) if k != 3 else (120, 122, 126), A.VITRINE)
        for x in (0.58, 1.02, 1.35, 1.68, 2.12): P(x - 0.02, zs, x + 0.02, H_ARC, bois)
        for z in (zs + 0.44, zs + 0.86): P(0.0, z - 0.02, L_ARC, z + 0.02, bois)
        P(1.35 - 0.035, zs, 1.35 + 0.035, H_ARC, bois); P(0, zs - 0.06, L_ARC, zs + 0.05, bois)
        T.ombre(u0, Z_FOND + (H_ARC - 0.5) * ECH, u0 + L_ARC * ECH, Z_FOND + H_ARC * ECH, 1.0, 0.6); T.ombre(u0, Z_FOND, u0 + 0.16 * ECH, Z_FOND + H_ARC * ECH, 0.72); T.ombre(u0, Z_FOND + 3.3 * ECH, u0 + L_ARC * ECH, Z_FOND + 3.36 * ECH, 0.6)


def refends(T):
    """Refends fins : six assises de 0,42 m, la gorge horizontale creusée (ombre dessus, lèvre claire dessous), peu de joints montants, discrets."""
    T.appareil(0, Z_REFEND, T.AL, Z_REFEND + H_REFEND, PIERRE, H_REFEND / 6, (1.5, 2.6), 0.018, 0.975)
    for k in range(6):
        z = Z_REFEND + k * H_REFEND / 6; T.ombre(0, z + H_REFEND / 6 - 0.045, T.AL, z + H_REFEND / 6, 0.7, 0.86); T.ombre(0, z, T.AL, z + 0.03, 1.07)


def haut(T):
    """Tympan, chapiteau corinthien, garde-corps de fer, œil-de-bœuf, agrafe, plaque : relief peint en clair et en creux, aucune figure ni armoirie."""
    u, z, l, h = TYMPAN; T.R(u, z, u + l, z + h, (192, 183, 164), T.PIERRE); m = u + l / 2; e = l / h / 2
    for q in range(26):                                                                # rinceaux : deux rangs d'enroulements qui s'effacent vers les pointes
        for sg in (-1, 1):
            x = m + sg * (0.9 + q * 0.19); zz = z + 0.34 + 0.24 * math.sin(q * 0.9); r = 0.2 * max(0.25, 1 - q / 28); haut_ici = h - abs(x - m) / e
            if zz + r < z + haut_ici - 0.12: T.demi(x, zz, r, CLAIR, T.PIERRE, 0, 360); T.demi(x + sg * 0.03, zz - 0.03, r * 0.62, CREUXP, T.PIERRE, 0, 360); T.demi(x + sg * 0.05, zz - 0.02, r * 0.3, CLAIR, T.PIERRE, 0, 360)
    for a in range(18):                                                                # gloire : rayons derrière le cartouche
        t = math.pi * a / 17; T.trait(m + 0.5 * math.cos(t), z + 0.9 + 0.5 * math.sin(t), m + 1.25 * math.cos(t), z + 0.9 + 1.2 * math.sin(t), CLAIR if a % 2 else CREUXP, 2, T.PIERRE)
    T.d.ellipse([T.X(m - 0.62), T.Z(z + 1.75), T.X(m + 0.62), T.Z(z + 0.25)], fill=CREUXP); T.d.ellipse([T.X(m - 0.54), T.Z(z + 1.68), T.X(m + 0.54), T.Z(z + 0.34)], fill=CLAIR); T.d.ellipse([T.X(m - 0.36), T.Z(z + 1.48), T.X(m + 0.36), T.Z(z + 0.54)], fill=(128, 121, 108))
    for fx, fz in ((-0.17, 1.18), (0.17, 1.18), (0.0, 0.8)):                           # armes de France (domaine public) : trois fleurs de lis, deux et une
        x, c = m + fx, z + fz; T.poly([(x, c + 0.15), (x + 0.05, c), (x, c - 0.13), (x - 0.05, c)], CLAIR, T.PIERRE); T.R(x - 0.09, c - 0.055, x + 0.09, c - 0.02, CLAIR, T.PIERRE)
        for sg in (-1, 1): T.poly([(x + sg * 0.03, c - 0.02), (x + sg * 0.13, c + 0.09), (x + sg * 0.11, c - 0.03), (x + sg * 0.05, c - 0.1)], CLAIR, T.PIERRE)
    T.poly([(m - 0.36, z + 1.74), (m + 0.36, z + 1.74), (m + 0.46, z + 2.02), (m + 0.22, z + 1.9), (m, z + 2.1), (m - 0.22, z + 1.9), (m - 0.46, z + 2.02)], CLAIR, T.PIERRE); T.R(m - 0.36, z + 1.7, m + 0.36, z + 1.77, CREUXP, T.PIERRE)
    for sg in (-1, 1): T.poly([(m + sg * 0.62, z + 0.3), (m + sg * 2.3, z + 0.12), (m + sg * 2.2, z + 0.3), (m + sg * 0.7, z + 0.62)], CLAIR, T.PIERRE); T.trait(m + sg * 0.66, z + 0.3, m + sg * 2.25, z + 0.14, CREUXP, 1, T.PIERRE)
    T.ombre(u, z, u + l, z + 0.1, 0.8)
    u, z, l, h = CHAPITEAU; T.R(u, z, u + l, z + h, PIERRE, T.PIERRE); T.R(u, z + h * 0.88, u + l, z + h, CLAIR, T.PIERRE); T.R(u, z, u + l, z + h * 0.06, CLAIR, T.PIERRE)
    for rang, (z0, z1, n) in enumerate(((0.06, 0.4, 5), (0.3, 0.64, 4))):                 # deux rangs de feuilles d'acanthe, puis les volutes d'angle
        for i in range(n):
            x = u + l * (i + 1) / (n + 1) if rang else u + l * (i + 0.5) / n; w = l / n * 0.46
            T.poly([(x - w, z + h * z0), (x + w, z + h * z0), (x + w * 0.8, z + h * (z1 - 0.06)), (x, z + h * z1), (x - w * 0.8, z + h * (z1 - 0.06))], CLAIR, T.PIERRE); T.trait(x, z + h * z0, x, z + h * (z1 - 0.04), CREUXP, 1, T.PIERRE); T.ombre(x - w, z + h * z0, x + w, z + h * (z0 + 0.05), 0.78)
    for sg in (-1, 1): x = u + l / 2 + sg * l * 0.36; T.demi(x, z + h * 0.74, l * 0.12, CLAIR, T.PIERRE, 0, 360); T.demi(x, z + h * 0.74, l * 0.07, CREUXP, T.PIERRE, 0, 360); T.demi(x - sg * 0.01, z + h * 0.74, l * 0.03, CLAIR, T.PIERRE, 0, 360)
    T.demi(u + l / 2, z + h * 0.76, l * 0.06, CLAIR, T.PIERRE, 0, 360); T.ombre(u, z + h * 0.82, u + l, z + h * 0.88, 0.7)
    u, z, l, h = FER; T.R(u, z, u + l, z + h, (168, 160, 144), T.PIERRE); T.R(u + 0.45, z, u + l - 0.45, z + h, (52, 56, 62), A.VITRINE); fer = (24, 24, 26)      # le fer devant le bas de la croisée : main courante, barreaux, un enroulement par panneau
    T.R(u, z + h - 0.09, u + l, z + h, fer, T.MAT); T.R(u, z, u + l, z + 0.08, fer, T.MAT); T.R(u, z + h * 0.74, u + l, z + h * 0.78, fer, T.MAT)
    for i in range(21): x = u + l * i / 20; T.trait(x, z, x, z + h, fer, 1, T.MAT)
    for i in range(4): x = u + l * (i + 0.5) / 4; [T.d.ellipse([T.X(x - r), T.Z(z + h * 0.4 + r), T.X(x + r), T.Z(z + h * 0.4 - r)], outline=fer, width=1) for r in (0.2, 0.11)]
    T.demi(u + l / 2, z + h * 0.42, 0.17, OR, T.MAT, 0, 360); T.demi(u + l / 2, z + h * 0.42, 0.09, (240, 214, 140), T.MAT, 0, 360)      # le soleil doré au milieu de chaque balcon (photo)
    u, z, l, h = OEIL; T.R(u, z, u + l, z + h, PIERRE, T.PIERRE); m = u + l / 2; c = z + h * 0.52
    for rx, rz, col, mk in ((0.74, 1.0, CLAIR, T.PIERRE), (0.62, 0.88, CREUXP, T.PIERRE), (0.56, 0.82, CLAIR, T.PIERRE), (0.46, 0.72, (62, 66, 74), T.VERRE)): b = [T.X(m - rx), T.Z(c + rz), T.X(m + rx), T.Z(c - rz)]; T.d.ellipse(b, fill=col); T.dm.ellipse(b, fill=mk)
    T.trait(m, c - 0.72, m, c + 0.72, (226, 222, 212), 2, T.MAT); T.trait(m - 0.46, c, m + 0.46, c, (226, 222, 212), 2, T.MAT); T.R(m - 0.2, c + 1.0, m + 0.2, c + 1.22, CLAIR, T.PIERRE); T.ombre(u, z + h - 0.2, u + l, z + h, 0.8)
    u, z, l, h = AGRAFE; T.R(u, z, u + l, z + h, PIERRE, T.PIERRE); m = u + l / 2                 # agrafe : console à volute et feuille, sans visage
    T.poly([(m - 0.4, z + h), (m + 0.4, z + h), (m + 0.26, z + 0.1), (m - 0.26, z + 0.1)], CLAIR, T.PIERRE); T.demi(m, z + h * 0.72, 0.26, CREUXP, T.PIERRE, 0, 360); T.demi(m, z + h * 0.72, 0.17, CLAIR, T.PIERRE, 0, 360); T.demi(m, z + h * 0.72, 0.07, CREUXP, T.PIERRE, 0, 360)
    T.poly([(m - 0.2, z + h * 0.5), (m + 0.2, z + h * 0.5), (m, z + 0.14)], PIERRE, T.PIERRE); T.trait(m, z + h * 0.5, m, z + 0.16, CREUXP, 1, T.PIERRE); T.ombre(u, z, u + l, z + 0.12, 0.78)
    u, z, l, h = PLAQUE; T.R(u, z, u + l, z + h, (36, 36, 40), T.MAT); T.d.rectangle([T.X(u) + 2, T.Z(z + h) + 2, T.X(u + l) - 3, T.Z(z) - 3], outline=(170, 150, 100))
    for j in range(4): T.R(u + 0.25 + 0.1 * (j % 2), z + 0.16 + j * 0.16, u + l - 0.25 - 0.1 * (j % 2), z + 0.2 + j * 0.16, (170, 150, 100), T.MAT)      # plaque neutre : des lignes, aucun texte


def peindre(T):
    tasser(T); fonds(T); refends(T); haut(T); tous = {b['nom']: b for b in BOUTIQUES + [HOTEL, CHANCELLERIE]}
    for nom, (u, z) in CASE.items(): b = tous[nom]; _lettres(T, u, z, nom, b['fond'], b['lettres'], b['genre'])
