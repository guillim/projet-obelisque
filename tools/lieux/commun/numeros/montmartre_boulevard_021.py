"""21, boulevard Montmartre (lieu `montmartre`, T913). `qui_est_la.py` : Taqueria Nomás (restauration rapide, OpenStreetMap du 2026-05-29) et la banque (OpenStreetMap du 2026-08-30),
rien de plus récent contre eux ; vus sur les photos Panoramax du 29 oct. 2026, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir,
sur une hauteur de référence de 4,18 m (ramenée à H), mesurés sur les photos.

Taqueria Nomás (`mon21-rapide`, petit indépendant : son vrai nom)
  police : « TAQUERIA NOMÁS » en capitales bâton grasses (sans empattement), rouge clair et chaud, grotesque grasse un peu étroite, 0,42 m sur 4,4 m, 84 % du bandeau, au milieu, accent sur le A, large blanc entre les deux mots (O à flancs droits)
  couleurs : faïence blanche à carreaux, bandeau blanc cerné de gris, menuiseries blanches, rouge du nom et du menu, deux appliques orange
  forme en gros : bandeau large, imposte vitrée, porte-accordéon blanche à vantaux étroits, le vantail de gauche ouvert sur une salle sombre, en retrait ; piliers de faïence, le gauche plus large
  enseigne sur la rue : aucune potence
  signes distinctifs : le bandeau blanc à lettres rouges, la faïence, les appliques rondes, le menu en petites lignes rouges, deux tabourets rouges

Banque (`mon21-banque` : la marque et son emblème ne sont ni écrits ni imités, aucun rouge)
  police : « BANQUE » en capitales bâton grasses gris-vert clair sur les deux plaques grises, presque toute leur largeur, et en sombre sur l'enseigne en potence
  couleurs : pierre beige dorée, menuiseries gris-vert, vitres gris sombre à reflets clairs en haut, plaques grises, potence blanche cernée de gris-vert
  forme en gros : distributeur à petit auvent blanc sous une grille (vu sur la photo 2026-10-29-13m-2d6af463, et au nœud d'OpenStreetMap), baie à plaque, porte à imposte en retrait,
    baie à plaque, haute baie (les deux plaques et cet ordre : même photo)
  enseigne sur la rue : petite potence blanche au bout droit
  signes distinctifs : les hautes baies gris-vert, les deux plaques, les panneaux moulurés de la pierre, le boîtier crème entre les deux baies de droite, la petite plaque grise à gauche de la porte"""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, drapeau, uni

LIEU = 'montmartre'
FAIENCE, ROUGE, BLANC, NOIR = (222, 219, 210), (216, 46, 44), (236, 234, 228), (30, 26, 24)
ROUGE_NOM = (240, 80, 62)
PIERRE, VERT, PLAQUE, CLAIR = (198, 170, 130), (104, 108, 98), (116, 120, 112), (196, 210, 196)
REF = 4.18

NOM, NOM_L, NOM_H = 'TAQUERIA NOMAS', 5.3, 0.74


def arrondi(w, h, r, a=0.0):
    """Contour d'une lettre ronde de grotesque : flancs droits, coins courbes."""
    Q = []
    for cx, cy, d in ((w - r, h - r, 0), (r, h - r, 90), (r, r, 180), (w - r, r, 270)):
        Q += [(cx + r * np.cos(np.radians(d + k)), a + cy + r * np.sin(np.radians(d + k))) for k in (0, 30, 60, 90)]
    return Q + Q[:1]


# capitales étroites à la grotesque, dans une case de 1 de haut : (largeur, traits)
GROTESQUE = {
    'T': (0.52, [[(0, 1), (0.52, 1)], [(0.26, 1), (0.26, 0)]]),
    'A': (0.62, [[(0, 0), (0.25, 1), (0.37, 1), (0.62, 0)], [(0.11, 0.3), (0.51, 0.3)]]),
    'Q': (0.6, [arrondi(0.6, 1, 0.22), [(0.34, 0.24), (0.62, -0.06)]]),
    'U': (0.54, [[(0, 1), (0, 0.22), (0.07, 0.06), (0.2, 0), (0.34, 0), (0.47, 0.06), (0.54, 0.22), (0.54, 1)]]),
    'E': (0.46, [[(0.46, 1), (0, 1), (0, 0), (0.46, 0)], [(0, 0.52), (0.41, 0.52)]]),
    'R': (0.54, [[(0, 0), (0, 1), (0.34, 1), (0.48, 0.94), (0.54, 0.8), (0.54, 0.68), (0.48, 0.55), (0.34, 0.5), (0, 0.5)], [(0.32, 0.5), (0.5, 0.36), (0.54, 0)]]),
    'I': (0.02, [[(0.01, 0), (0.01, 1)]]),
    'N': (0.56, [[(0, 0), (0, 1), (0.56, 0), (0.56, 1)]]),
    'O': (0.6, [arrondi(0.6, 1, 0.22)]),
    'M': (0.68, [[(0, 0), (0, 1), (0.34, 0.2), (0.68, 1), (0.68, 0)]]),
    'S': (0.52, [[(0.5, 0.8), (0.42, 0.95), (0.27, 1), (0.14, 0.97), (0.02, 0.85), (0.02, 0.68), (0.12, 0.57), (0.4, 0.47), (0.52, 0.34), (0.52, 0.17), (0.4, 0.03), (0.25, 0), (0.1, 0.04), (0, 0.2)]]),
}


def nom_rouge():
    t = Panneau(NOM_L, NOM_H, 36, (232, 229, 221)); t.d.rectangle([*t.P(0.015, NOM_H - 0.015), *t.P(NOM_L - 0.015, 0.015)], outline=(150, 146, 138), width=round(0.035 * t.k))
    h, e, z, lettre, mot = 0.40, 0.20, 0.13, 0.30, 0.66                              # blancs : entre lettres, entre les deux mots (en hauteurs de capitale)
    l = NOM_L - 0.84; total = sum(GROTESQUE[c][0] for c in NOM if c != ' ') + lettre * (len(NOM) - 3) + mot
    kx = (l - e * h) / total; x = (NOM_L - l + e * h) / 2; trait = round(e * h * t.k); accent = 0.0
    for i, c in enumerate(NOM):
        if c == ' ': x += (mot - lettre) * kx; continue
        w, T = GROTESQUE[c]
        for Q in T:
            R = [t.P(x + u * kx, z + e * h / 2 + v * h * (1 - e)) for u, v in Q]
            t.d.line(R, fill=ROUGE_NOM, width=trait, joint='curve')
            for P_ in (R[0], R[-1]): t.d.rectangle([P_[0] - trait / 2 + 0.5, P_[1] - trait / 2 + 0.5, P_[0] + trait / 2 - 0.5, P_[1] + trait / 2 - 0.5], fill=ROUGE_NOM)
        if c == 'A' and i > NOM.index(' '): accent = x + w / 2 * kx                    # l'accent du A de NOMÁS
        x += (w + lettre) * kx
    t.d.line([t.P(accent - 0.02, z + h + 0.035), t.P(accent + 0.09, z + h + 0.135)], fill=ROUGE_NOM, width=round(0.065 * t.k))
    return t.fini()


def faience():
    """Carreaux blancs carrés de 0,2 m, joints fins."""
    t = Panneau(1.4, 3.2, 18, FAIENCE)
    for i in range(8): t.d.line([t.P(i * 0.2, 0), t.P(i * 0.2, 3.2)], fill=(188, 186, 178), width=round(0.018 * t.k))
    for j in range(17): t.d.line([t.P(0, j * 0.2), t.P(1.4, j * 0.2)], fill=(188, 186, 178), width=round(0.018 * t.k))
    return t.fini()


def menu():
    """Le menu peint sur la faïence : des lignes rouges de longueurs inégales, sans un mot."""
    t = Panneau(0.8, 1.0, 30, FAIENCE)
    for z, l, e in ((0.9, 0.6, 0.07), (0.78, 0.44, 0.03), (0.71, 0.55, 0.03), (0.55, 0.38, 0.06), (0.43, 0.6, 0.03), (0.36, 0.5, 0.03), (0.2, 0.56, 0.06), (0.08, 0.4, 0.03)):
        t.rect(0.1, z, 0.1 + l, z + e, ROUGE)
    return t.fini()


def lueur(t, liste, flou):
    L = Image.new('RGB', t.im.size, 0); d = ImageDraw.Draw(L)
    for x, z, rx, rz, c in liste: d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)
    L = L.filter(ImageFilter.GaussianBlur(flou * t.k)); t.im = Image.fromarray(np.minimum(255, np.asarray(t.im, int) + np.asarray(L, int)).astype(np.uint8)); t.d = ImageDraw.Draw(t.im)


def salle():
    """La salle vue par la porte ouverte : très sombre, une ardoise de menu éclairée en haut, deux lueurs chaudes."""
    t = Panneau(1.15, 2.5, 20, NOIR)
    lueur(t, [(0.7, 1.5, 0.3, 0.12, (90, 50, 18)), (0.3, 1.0, 0.14, 0.2, (40, 24, 12))], 0.09)
    t.rect(0.05, 2.02, 1.02, 2.42, (150, 122, 92))
    for z, x, l in ((2.3, 0.1, 0.34), (2.18, 0.1, 0.26), (2.3, 0.6, 0.3), (2.12, 0.6, 0.24)): t.rect(x, z, x + l, z + 0.035, (96, 40, 32))
    t.rect(0.1, 0.0, 1.0, 0.72, (52, 34, 26))
    return t.fini()


def vantaux():
    """La porte-accordéon repliée : cinq vantaux étroits à montants blancs, vitre sombre aux reflets inégaux."""
    L, H_ = 2.75, 2.5; t = Panneau(L, H_, 22, (38, 32, 30))
    lueur(t, [(0.35, 1.6, 0.12, 0.3, (60, 38, 20)), (1.45, 1.35, 0.2, 0.1, (96, 56, 20)), (2.35, 1.9, 0.1, 0.22, (48, 40, 36))], 0.07)
    for x0, z0, x1, z1, c in ((0.18, 0.2, 0.4, 2.35, (64, 62, 66)), (1.75, 0.5, 2.0, 2.3, (60, 56, 58))): t.d.line([t.P(x0, z0), t.P(x1, z1)], fill=c, width=round(0.05 * t.k))
    for i in range(6):
        x = i * (L - 0.11) / 5; t.rect(x, 0, x + 0.11, H_, BLANC)
    t.rect(0, 0, L, 0.16, BLANC); t.rect(0, H_ - 0.09, L, H_, BLANC)
    for i in range(5): t.rect((i + 0.5) * (L - 0.11) / 5 + 0.14, 1.0, (i + 0.5) * (L - 0.11) / 5 + 0.17, 1.22, (170, 168, 160))
    return t.fini()


def imposte():
    t = Panneau(3.9, 0.5, 18, (98, 92, 84))
    lueur(t, [(0.6, 0.32, 0.12, 0.06, (150, 140, 110)), (2.9, 0.3, 0.08, 0.05, (140, 120, 80))], 0.04)
    t.d.line([t.P(1.3, 0.04), t.P(1.7, 0.46)], fill=(106, 104, 102), width=round(0.08 * t.k))
    t.d.rectangle([*t.P(0.02, 0.48), *t.P(3.88, 0.02)], outline=BLANC, width=round(0.06 * t.k)); t.rect(1.1, 0, 1.2, 0.5, BLANC); t.rect(2.5, 0, 2.58, 0.5, BLANC)
    return t.fini()


def ciel(t, x0, z0, x1, z1, rnd):
    """Le haut d'une vitre : ciel et façades d'en face reflétés, pâles, en taches anguleuses."""
    L = Image.new('RGB', t.im.size, (112, 126, 128)); d = ImageDraw.Draw(L); l, h = x1 - x0, z1 - z0
    for c in ((164, 172, 170), (78, 92, 90), (186, 188, 178), (96, 104, 96), (150, 160, 164), (70, 84, 82), (176, 180, 172)):
        x, z = x0 + rnd.uniform(0, l), z0 + rnd.uniform(0, h)
        d.polygon([t.P(x + rnd.uniform(-0.3, 0.3) * l, z + rnd.uniform(-0.3, 0.3) * h) for _ in range(5)], fill=c)
    boite = [*t.P(x0, z1), *t.P(x1, z0)]; boite = [round(v) for v in boite]
    t.im.paste(L.filter(ImageFilter.GaussianBlur(0.012 * t.k)).crop(boite), boite[:2]); t.d = ImageDraw.Draw(t.im)


def fenetre(l, h, graine, plaque):
    """Une haute baie gris-vert : vitre grise aux reflets obliques, chacune les siens ; la plaque grise au nom au-dessus de `plaque`, sinon une imposte pâle."""
    t = Panneau(l, h, 18, (50, 62, 60)); rnd = np.random.default_rng(graine)
    haut = plaque or h - 0.95
    for _ in range(3):                                                             # traînées claires obliques en haut de la vitre
        x, z, e = rnd.uniform(0.08, l - 0.45), haut - rnd.uniform(0.1, 0.8), rnd.uniform(0.04, 0.16); b = rnd.uniform(0.2, 0.5); v = int(rnd.uniform(72, 104))
        t.d.polygon([t.P(x, z - e), t.P(x + b, z + rnd.uniform(0.02, 0.2)), t.P(x + b - 0.05, z + rnd.uniform(0.2, 0.3)), t.P(x, z)], fill=(v - 14, v, v - 2))
    for _ in range(3):
        x, z = rnd.uniform(0.1, l - 0.4), rnd.uniform(0.2, 1.3); v = int(rnd.uniform(58, 80)); t.rect(x, z, x + rnd.uniform(0.1, 0.3), z + rnd.uniform(0.03, 0.4), (v - 8, v + 2, v))
    if plaque:
        t.rect(0, plaque - 0.05, l, plaque + 0.03, VERT)
    else:
        ciel(t, 0, haut, l, h, rnd); t.rect(0, haut - 0.04, l, haut + 0.04, VERT)
    t.d.rectangle([*t.P(0.03, h - 0.03), *t.P(l - 0.03, 0.03)], outline=VERT, width=round(0.09 * t.k))
    return t.fini()


def plaque():
    """La plaque grise d'une baie et son mot, à sa propre finesse : les deux baies partagent l'image."""
    t = Panneau(1.4, 1.15, 48, PLAQUE); t.baton(0.07, 1.33, 0.36, 0.44, 'BANQUE', CLAIR, e=0.15, esp=0.36)
    t.d.rectangle([*t.P(0.03, 1.12), *t.P(1.37, 0.0)], outline=VERT, width=round(0.07 * t.k))
    return t.fini()


def imposte_porte():
    t = Panneau(1.4, 1.2, 18, (112, 126, 128)); ciel(t, 0, 0, 1.4, 1.2, np.random.default_rng(31))
    t.d.rectangle([*t.P(0.03, 1.17), *t.P(1.37, 0.03)], outline=VERT, width=round(0.09 * t.k))
    return t.fini()


def porte():
    t = Panneau(1.4, 2.75, 14, (46, 58, 56))
    t.d.polygon([t.P(0.12, 1.7), t.P(0.6, 2.3), t.P(0.6, 2.62), t.P(0.12, 2.15)], fill=(78, 94, 94)); t.d.polygon([t.P(0.74, 2.0), t.P(1.28, 2.45), t.P(1.28, 2.6), t.P(0.74, 2.25)], fill=(70, 84, 86))
    lueur(t, [(0.45, 1.0, 0.12, 0.08, (56, 48, 32))], 0.07)
    for x in (0.02, 0.62, 1.3): t.rect(x, 0, x + 0.09, 2.75, VERT)
    t.rect(0, 2.66, 1.4, 2.75, VERT); t.rect(0, 0, 1.4, 0.2, VERT); t.rect(0.78, 1.0, 0.82, 1.45, (188, 190, 180)); t.rect(0.2, 1.55, 0.44, 1.7, (80, 150, 108))
    return t.fini()


def pilier(l, objet=None):
    """Un trumeau de pierre, du trottoir à l'allège : joint, panneau mouluré (arête claire, ombre) et, selon la photo, la petite plaque grise ou le boîtier crème."""
    t = Panneau(l, 3.95, 20, PIERRE); ombre, jour, w = (150, 126, 94), (226, 202, 162), max(1, round(0.04 * t.k))
    t.d.line([t.P(0, 0.55), t.P(l, 0.55)], fill=ombre, width=w); t.d.line([t.P(0, 3.6), t.P(l, 3.6)], fill=ombre, width=w)
    if l > 0.4:
        t.d.rectangle([*t.P(0.09, 3.42), *t.P(l - 0.09, 0.75)], outline=ombre, width=w); t.d.line([t.P(0.11, 0.78), t.P(0.11, 3.39), t.P(l - 0.11, 3.39)], fill=jour, width=w)
    if objet == 'plaque': t.rect(0.14, 1.35, l - 0.14, 1.75, (158, 158, 150))
    if objet == 'boite':
        t.rect(0.04, 0.95, l - 0.04, 1.95, (228, 212, 174)); t.d.rectangle([*t.P(0.04, 1.95), *t.P(l - 0.04, 0.95)], outline=ombre, width=w)
        t.d.rectangle([*t.P(0.11, 1.84), *t.P(l - 0.11, 1.45)], outline=ombre, width=w); t.rect(0.14, 1.18, l - 0.14, 1.24, (84, 82, 74))
    return t.fini()


def linteau():
    t = Panneau(9.0, 0.24, 14, PIERRE); t.rect(0, 0.09, 9.0, 0.13, (150, 126, 94)); t.rect(0, 0.13, 9.0, 0.17, (226, 202, 162))
    return t.fini()


def distributeur():
    t = Panneau(1.1, 1.45, 18, (36, 38, 40))
    t.rect(0.1, 0.62, 1.0, 1.35, (16, 18, 22)); t.rect(0.24, 0.82, 0.78, 1.2, (60, 110, 170)); t.rect(0.3, 1.05, 0.66, 1.1, (200, 220, 240)); t.rect(0.14, 0.24, 0.96, 0.52, (150, 152, 148)); t.rect(0.28, 0.34, 0.56, 0.4, NOIR); t.rect(0.66, 0.34, 0.82, 0.4, (90, 180, 110))
    return t.fini()


def grille():
    t = Panneau(1.1, 0.8, 20, (96, 96, 90))
    for i in range(8): t.rect(0.05, 0.06 + i * 0.09, 1.05, 0.1 + i * 0.09, (46, 46, 44))
    return t.fini()


def potence():
    t = Panneau(0.62, 0.9, 30, (232, 232, 228)); t.d.rectangle([*t.P(0.015, 0.885), *t.P(0.605, 0.015)], outline=VERT, width=round(0.045 * t.k))
    t.baton(0.06, 0.56, 0.36, 0.17, 'BANQUE', (34, 36, 40), e=0.18, esp=0.2)
    return t.fini()


def globe():
    t = Panneau(0.4, 0.4, 40, FAIENCE)
    def rond(r, c): t.d.ellipse([*t.P(0.2 - r, 0.2 + r), *t.P(0.2 + r, 0.2 - r)], fill=c)
    rond(0.19, (240, 216, 170)); rond(0.14, (96, 70, 44)); rond(0.11, (255, 140, 40)); rond(0.055, (255, 232, 170))
    return t.fini()


def images():
    return {'mon021-nom': nom_rouge(), 'mon021-faience': faience(), 'mon021-menu': menu(), 'mon021-salle': salle(), 'mon021-vantaux': vantaux(), 'mon021-imposte': imposte(),
            'mon021-plaque': plaque(), 'mon021-f1': fenetre(1.4, 2.3, 3, 2.3), 'mon021-f2': fenetre(1.4, 2.3, 11, 2.3), 'mon021-f3': fenetre(1.25, 3.7, 23, 0),
            'mon021-pierre': uni(PIERRE), 'mon021-pilier': pilier(0.5), 'mon021-pilier-plaque': pilier(0.5, 'plaque'), 'mon021-pilier-boite': pilier(0.5, 'boite'), 'mon021-linteau': linteau(), 'mon021-haute': imposte_porte(),
            'mon021-porte': porte(), 'mon021-dab': distributeur(), 'mon021-grille': grille(), 'mon021-potence': potence(),
            'mon021-blanc': uni(BLANC), 'mon021-rouge': uni(ROUGE), 'mon021-applique': globe()}


def applique(F, s, z, H):
    """Une applique ronde qui sort de la faïence : globe orange au cœur clair, sur la plaque du carreau (sans bord visible)."""
    F.mur(s - 0.2, s + 0.2, z - 0.2 * H, z + 0.2 * H, 0.1, 'mon021-applique')


def rapide(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 6.0; Z = lambda z: z * k
    pa, pm, pb = 1.35, 2.45, 5.25
    # piliers de faïence et allège au-dessus du bandeau
    F.mur(X(0), X(pa), 0.0, Z(3.2), 0.08, 'mon021-faience', (0.0, 1.0), (0.0, 1.0)); F.mur(X(pb), X(6.0), 0.0, Z(3.2), 0.08, 'mon021-faience', (0.0, 0.55), (0.0, 1.0))
    F.mur(s0, s1, Z(3.2), Z(4.05), 0.08, 'mon021-faience', (0.0, 1.0), (0.7, 0.95)); aplat(F, s0, s1, Z(4.05), H - 0.02, 0.03, 'mon021-blanc')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.08, 0.0, H - 0.02, FAIENCE, g)
    # bandeau au nom, en saillie
    F.mur(X(0.35), X(0.35 + NOM_L), Z(3.2), Z(3.2 + NOM_H), 0.18, 'mon021-nom'); F.plat(X(0.35), X(0.35 + NOM_L), 0.08, 0.18, Z(3.2), (150, 146, 138), False)
    # imposte, porte ouverte en retrait, vantaux repliés
    F.mur(X(pa), X(pb), Z(2.56), Z(3.2), 0.05, 'mon021-imposte')
    F.mur(X(pa), X(pm), 0.0, Z(2.56), -0.32, 'mon021-salle')
    for s, g in ((X(pa), 1), (X(pm), -1)): F.joue(s, -0.32, 0.08, 0.0, Z(2.56), BLANC, g)
    F.plat(X(pa), X(pm), -0.32, 0.05, Z(2.56), (170, 166, 156), False)
    F.mur(X(pm), X(pb), 0.0, Z(2.56), 0.04, 'mon021-vantaux')
    # menu, appliques, deux tabourets
    F.mur(X(0.3), X(1.1), Z(0.8), Z(1.8), 0.09, 'mon021-menu')
    applique(F, X(0.85), Z(2.25), k); applique(F, X(5.62), Z(2.5), k)
    for m in (0.55, 4.9):
        aplat(F, X(m), X(m + 0.36), 0.5, 0.58, 0.5, 'mon021-rouge')
        for a in (m + 0.03, m + 0.28): aplat(F, X(a), X(a + 0.05), 0.0, 0.5, 0.5, 'mon021-rouge')


def banque(F, s0, s1, H):
    k = (H - 0.02) / REF; L = s1 - s0; X = lambda m: s0 + m * L / 9.0; Z = lambda z: z * k
    # la pierre : piliers, soubassement et allège, de la teinte de l'immeuble
    baies = ((0.3, 1.4), (1.8, 3.2), (3.7, 5.1), (5.6, 7.0), (7.5, 8.75))
    bords = [0.0, *[v for b in baies for v in b], 9.0]
    motifs = ('mon021-pierre', 'mon021-pilier', 'mon021-pilier-plaque', 'mon021-pilier', 'mon021-pilier-boite', 'mon021-pierre')
    for a, b, nom in zip(bords[::2], bords[1::2], motifs): F.mur(X(a), X(b), 0.0, Z(3.95), 0.06, nom)
    F.mur(s0, s1, Z(3.95), H - 0.02, 0.06, 'mon021-linteau')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.06, 0.0, H - 0.02, PIERRE, g)
    for a, b in baies[1:]:
        if a != 3.7: F.mur(X(a), X(b), 0.0, Z(0.25), 0.02, 'mon021-pierre')
    # distributeur sous sa grille, petit auvent blanc
    F.mur(X(0.3), X(1.4), Z(0.0), Z(0.8), 0.0, 'mon021-grille', (0.0, 1.0), (0.0, 0.1)); F.mur(X(0.3), X(1.4), Z(0.8), Z(2.3), 0.0, 'mon021-dab')
    F.mur(X(0.3), X(1.4), Z(2.3), Z(2.95), 0.02, 'mon021-pierre'); F.mur(X(0.3), X(1.4), Z(2.95), Z(3.75), 0.02, 'mon021-grille'); F.mur(X(0.3), X(1.4), Z(3.75), Z(3.95), 0.02, 'mon021-pierre')
    F.bloc(X(0.22), X(1.48), 0.0, 0.34, Z(2.36), Z(2.52), (226, 226, 220), 'fhb')
    # les fenêtres à plaque, la porte en retrait et son imposte, la haute fenêtre
    for a, b, nom in ((1.8, 3.2, 'mon021-f1'), (5.6, 7.0, 'mon021-f2')): F.mur(X(a), X(b), Z(0.25), Z(2.8), -0.06, nom); F.mur(X(a), X(b), Z(2.8), Z(3.95), -0.06, 'mon021-plaque')
    F.mur(X(7.5), X(8.75), Z(0.25), Z(3.95), -0.06, 'mon021-f3')
    F.mur(X(3.7), X(5.1), Z(2.75), Z(3.95), -0.06, 'mon021-haute'); F.mur(X(3.7), X(5.1), 0.0, Z(2.75), -0.28, 'mon021-porte')
    for s, g in ((X(3.7), 1), (X(5.1), -1)): F.joue(s, -0.28, 0.06, 0.0, Z(2.75), VERT, g)
    F.plat(X(3.7), X(5.1), -0.28, -0.06, Z(2.75), VERT, False)
    for a, b in baies[1:]:
        for s, g in ((X(a), 1), (X(b), -1)): F.joue(s, -0.06, 0.06, Z(2.75) if a == 3.7 else Z(0.25), Z(3.95), VERT, g)
    drapeau(F, X(8.9), Z(2.55), 'mon021-potence', 0.62, 0.9 * k, VERT, d0=0.16)


FACADES = {'mon21-rapide': rapide, 'mon21-banque': banque}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mon21-rapide': ((0.0, 2.6, -0.05, (120, 112, 104)), (2.6, 3.2, 0.02, (200, 198, 190)), (3.2, None, 0.05, FAIENCE)),
        'mon21-banque': ((0.0, 2.75, -0.05, (92, 94, 84)), (2.75, 3.9, -0.03, (110, 112, 100)), (3.9, None, 0.04, PIERRE))}
