"""Atlas de façade de la rue Royale (T260) : notre dessin d'après le relevé `docs/details-royale-tuileries.md` (§ 2.3),
aucune enseigne, aucun texte. Un atlas de 23 × 46 m (1024 × 2048, 2,25 cm par texel, celui des palais de la place) en
rangées qui se répètent le long de la rue :

  0 – 24 m     immeubles du nord de la rue et de la place de la Madeleine (rangée provisoire : l'atlas de T191 resserré)
  24 – 40,2 m  rue au sud du carrefour : une seule ordonnance de 150 m, module de 23 m (six travées de 3,83 m : un arc une
               travée sur deux, une devanture droite sous une petite fenêtre d'entresol entre deux arcs, étage noble à
               hautes fenêtres à garde-corps de fer, second étage, corniche à denticules à 16 m)
  40,2 – 43,9  brisis d'ardoise avec une lucarne de pierre à fronton par travée
  43,9 – 45    zinc à joints debout (brisis des immeubles du nord, terrassons)
  45 – 46      garde-corps de fonte des balcons filants
"""
import math
from zones_outils import Toile, atlas_facade

AL, AH = 23.0, 46.0
Z_NORD, Z_SUD, Z_ARDOISE, Z_ZINC, Z_FER = 0.0, 24.0, 40.2, 43.9, 45.0
TRAVEE = AL / 6                      # 3,83 m
H_SUD, H_ARDOISE, H_ZINC = 16.0, 3.7, 1.1
PIERRE_S = (225, 216, 198)
CLAIR, OMB, FER = (240, 235, 224), (134, 128, 120), (30, 31, 35)
MENUISERIE, VOILAGE = (226, 222, 212), (188, 188, 186)
VITRE = [(70, 68, 66), (84, 80, 76), (60, 58, 58)]
VITRE_CIEL = (168, 166, 162)
BOIS = [(26, 27, 31), (88, 26, 32), (28, 54, 44), (40, 64, 72), (214, 206, 188)]     # noir, bordeaux, vert bouteille, bleu-vert des portes, crème


def _vitre(T, x0, z0, x1, z1, c):
    T.R(x0, z0, x1, z1, c, T.VERRE); h = z1 - z0
    T.R(x0, z1 - h * 0.3, x1, z1, tuple(min(255, v + 12) for v in c), T.VERRE)


def _etalage(T, x0, z0, x1, z1):
    """Vitrine : verre sombre, étalage éclairé au pied, sans rien de lisible."""
    r = T.r; _vitre(T, x0, z0, x1, z1, (32, 32, 36)); h = 0.5 + 0.35 * r.rand()
    T.R(x0 + 0.05, z0 + 0.03, x1 - 0.05, z0 + h, (112, 96, 74), T.VERRE)
    n = max(1, int((x1 - x0) / 0.45))
    for k in range(n):
        xa = x0 + 0.08 + (x1 - x0 - 0.16) * k / n; w = (x1 - x0 - 0.16) / n * (0.45 + 0.35 * r.rand())
        T.R(xa, z0 + 0.08, xa + w, z0 + 0.12 + (h - 0.2) * (0.4 + 0.6 * r.rand()), [(178, 152, 110), (150, 118, 96), (196, 184, 160), (120, 132, 140)][r.randint(4)], T.VERRE)


def _fer(T, x0, z0, x1, z1, pas=0.11):
    """Garde-corps de fer : lisses, barreaux, croisillons."""
    T.R(x0, z1 - 0.04, x1, z1, FER, T.PEINT); T.R(x0, z0, x1, z0 + 0.035, FER, T.PEINT); T.R(x0, z0 + 0.16, x1, z0 + 0.185, FER, T.PEINT)
    n = max(2, int(round((x1 - x0) / pas)))
    for k in range(n + 1): T.trait(x0 + (x1 - x0) * k / n, z0, x0 + (x1 - x0) * k / n, z1, FER, 1, T.PEINT)
    m = max(1, int(round((x1 - x0) / 0.35)))
    for k in range(m):
        xa, xb = x0 + (x1 - x0) * k / m, x0 + (x1 - x0) * (k + 1) / m
        T.trait(xa, z0 + 0.2, xb, z1 - 0.05, FER, 2); T.trait(xa, z1 - 0.05, xb, z0 + 0.2, FER, 2)


def _fenetre(T, cx, z0, z1, w, lignes, garde=0.0, corniche=False):
    """Fenêtre à la française : chambranle, appui, tableau à l'ombre, menuiserie claire à petits carreaux ; `garde` : hauteur du
    garde-corps de fer ; `corniche` : corniche droite sur deux consoles."""
    r = T.r
    T.R(cx - w - 0.17, z0 - 0.08, cx + w + 0.17, z1 + 0.17, CLAIR, T.PIERRE)
    T.R(cx - w - 0.24, z0 - 0.17, cx + w + 0.24, z0 - 0.02, (244, 240, 230), T.PIERRE); T.R(cx - w - 0.24, z0 - 0.2, cx + w + 0.24, z0 - 0.17, OMB, T.PIERRE)
    T.voile(cx - w - 0.2, z0 - 0.95, cx + w + 0.2, z0 - 0.2, 1.0, 0.9)
    if corniche:
        T.R(cx - w - 0.34, z1 + 0.33, cx + w + 0.34, z1 + 0.5, (244, 240, 230), T.PIERRE); T.R(cx - w - 0.3, z1 + 0.29, cx + w + 0.3, z1 + 0.33, OMB, T.PIERRE)
        for s in (-1, 1): T.R(cx + s * (w + 0.1) - 0.07, z1 + 0.02, cx + s * (w + 0.1) + 0.07, z1 + 0.3, (206, 199, 186), T.PIERRE)
    T.R(cx - w, z0, cx + w, z1, (104, 100, 96), T.PIERRE)                                          # tableau dans l'ombre
    T.R(cx - w + 0.035, z0, cx + w - 0.035, z1 - 0.08, MENUISERIE, T.MAT)
    c = VITRE_CIEL if r.rand() < 0.14 else VITRE[r.randint(3)]; t = r.rand()
    for s in (-1, 1):
        xa, xb = (cx - w + 0.1, cx - 0.035) if s < 0 else (cx + 0.035, cx + w - 0.1)
        _vitre(T, xa, z0 + 0.1, xb, z1 - 0.16, c)
        if t < 0.28 or (t < 0.42 and s < 0): T.R(xa if s < 0 else xa + 0.14, z0 + 0.1, xb - 0.14 if s < 0 else xb, z1 - 0.16, VOILAGE, T.MAT)
        if 0.42 <= t < 0.5: T.R(xa, z1 - 0.16 - (z1 - z0) * 0.4, xb, z1 - 0.16, (212, 204, 186), T.MAT)
        for k in range(1, lignes + 1):
            zb = z0 + 0.1 + (z1 - z0 - 0.26) * k / (lignes + 1); T.R(xa, zb - 0.014, xb, zb + 0.014, MENUISERIE, T.MAT)
        T.trait((xa + xb) / 2, z0 + 0.1, (xa + xb) / 2, z1 - 0.16, MENUISERIE, 1, T.MAT)
    if garde: _fer(T, cx - w - 0.06, z0 - 0.02, cx + w + 0.06, z0 + garde)


def rangee_sud(T, Z0):
    """Les 23 m de l'ordonnance du sud de la rue, posés à la hauteur Z0 de l'atlas."""
    r = T.r; L = AL
    T.appareil(0, Z0, L, Z0 + H_SUD + 0.2, PIERRE_S, 0.44)
    R = lambda x0, z0, x1, z1, c, m=None: T.R(x0, Z0 + z0, x1, Z0 + z1, c, m)
    V = lambda x0, z0, x1, z1, c: _vitre(T, x0, Z0 + z0, x1, Z0 + z1, c)
    E = lambda x0, z0, x1, z1: _etalage(T, x0, Z0 + z0, x1, Z0 + z1)
    # soubassement, refends fins du rez-de-chaussée et de l'entresol
    R(0, 0, L, 0.6, (186, 181, 172), T.PIERRE); R(0, 0.6, L, 0.66, (240, 236, 226), T.PIERRE)
    z = 1.1
    while z < 6.6: R(0, z, L, z + 0.025, (168, 162, 152), T.PIERRE); R(0, z - 0.02, L, z, (238, 233, 222), T.PIERRE); z += 0.44
    for b in range(6):
        cx = (b + 0.5) * TRAVEE
        if b % 2 == 0:
            # --- arc en plein cintre : 2,6 m de large, sommet à 5,8 m
            ray, zs = 1.3, 4.5
            T.demi(cx, Z0 + zs, ray + 0.26, (240, 236, 226), T.PIERRE); R(cx - ray - 0.26, 0.66, cx - ray, zs, (236, 231, 220), T.PIERRE); R(cx + ray, 0.66, cx + ray + 0.26, zs, (236, 231, 220), T.PIERRE)
            for k in range(1, 11):
                an = math.pi * k / 11; T.trait(cx + math.cos(an) * ray, Z0 + zs + math.sin(an) * ray, cx + math.cos(an) * (ray + 0.26), Z0 + zs + math.sin(an) * (ray + 0.26), (172, 166, 156), 1)
            R(cx - 0.17, zs + ray - 0.04, cx + 0.17, zs + ray + 0.42, (244, 240, 230), T.PIERRE); R(cx - 0.2, zs + ray + 0.42, cx + 0.2, zs + ray + 0.48, (236, 231, 220), T.PIERRE)
            T.demi(cx, Z0 + zs, ray, (58, 56, 56), T.PIERRE); R(cx - ray, 0, cx + ray, zs, (58, 56, 56), T.PIERRE)       # tableau à l'ombre
            e = 0.08; bois = BOIS[3] if b == 2 else BOIS[0] if b == 0 else BOIS[1]
            T.demi(cx, Z0 + zs, ray - e, bois, T.PEINT); R(cx - ray + e, 0, cx + ray - e, zs, bois, T.PEINT)
            T.demi(cx, Z0 + zs + 0.06, ray - 0.2, (40, 42, 46), T.VERRE)                                            # imposte en demi-lune
            for k in range(1, 5):
                an = math.pi * k / 5; T.trait(cx, Z0 + zs + 0.06, cx + math.cos(an) * (ray - 0.2), Z0 + zs + 0.06 + math.sin(an) * (ray - 0.2), bois if b != 2 else FER, 2, T.PEINT)
            R(cx - ray + e, zs - 0.1, cx + ray - e, zs + 0.07, tuple(int(v * 0.8) for v in bois), T.PEINT)
            if b == 2:                                                                                               # porte cochère à deux vantaux
                for s in (-1, 1):
                    xa, xb = (cx - ray + 0.2, cx - 0.06) if s < 0 else (cx + 0.06, cx + ray - 0.2)
                    for k in range(4):
                        za = 0.22 + k * 1.05; zb = za + (0.9 if k else 0.8)
                        R(xa, za, xb, zb, tuple(int(v * 0.7) for v in bois), T.PEINT); R(xa + 0.09, za + 0.09, xb - 0.09, zb - 0.09, tuple(min(255, int(v * 1.22)) for v in bois), T.PEINT)
                R(cx - 0.025, 0, cx + 0.025, zs - 0.1, tuple(int(v * 0.5) for v in bois), T.PEINT)
                for s in (-1, 1): R(cx + s * 0.16 - 0.035, 1.22, cx + s * 0.16 + 0.035, 1.32, (196, 164, 92), T.PEINT)
                R(cx - ray + e, 0, cx + ray - e, 0.16, tuple(int(v * 0.55) for v in bois), T.PEINT)
            else:                                                                                                    # boutique sous l'arc : allège, vitrine, porte, bandeau nu
                R(cx - ray + e, 3.3, cx + ray - e, 3.72, tuple(int(v * 0.82) for v in bois), T.PEINT)
                V(cx - ray + 0.2, 3.78, cx + ray - 0.2, zs - 0.14, (40, 42, 46))
                for k in (1, 2): T.trait(cx - ray + 0.2 + (2 * ray - 0.4) * k / 3, Z0 + 3.78, cx - ray + 0.2 + (2 * ray - 0.4) * k / 3, Z0 + zs - 0.14, bois, 2, T.PEINT)
                if b == 0:
                    E(cx - ray + 0.2, 0.6, cx - 0.5, 3.22); V(cx - 0.42, 0.14, cx + 0.42, 3.22, (30, 30, 34)); E(cx + 0.5, 0.6, cx + ray - 0.2, 3.22)
                    R(cx + 0.3, 1.05, cx + 0.34, 1.4, (196, 164, 92), T.PEINT)
                else:
                    E(cx - ray + 0.2, 0.7, cx + 0.2, 3.22); V(cx + 0.3, 0.14, cx + ray - 0.2, 3.22, (30, 30, 34))
                    R(cx + 0.36, 1.05, cx + 0.4, 1.4, (196, 164, 92), T.PEINT)
        else:
            # --- devanture droite de 2,2 m sous une fenêtre d'entresol presque carrée
            w, zh = 1.1, 3.55; bois = [BOIS[2], BOIS[4], BOIS[0]][b // 2]
            R(cx - w - 0.14, 0.66, cx + w + 0.14, zh + 0.14, (238, 233, 222), T.PIERRE); R(cx - w, 0, cx + w, zh, (58, 56, 56), T.PIERRE)
            R(cx - w + 0.06, 0, cx + w - 0.06, zh - 0.05, bois, T.PEINT)
            R(cx - w + 0.06, 3.0, cx + w - 0.06, zh - 0.05, tuple(int(v * 0.84) for v in bois), T.PEINT)             # bandeau sans enseigne
            R(cx - w + 0.06, 2.96, cx + w - 0.06, 3.0, tuple(min(255, int(v * 1.3) + 8) for v in bois), T.PEINT)
            if b == 3:
                V(cx - 0.45, 0.14, cx + 0.45, 2.88, (30, 30, 34)); E(cx - w + 0.16, 0.62, cx - 0.55, 2.88); E(cx + 0.55, 0.62, cx + w - 0.16, 2.88)
            else:
                porte = cx - w + 0.16 if b == 1 else cx + w - 0.16 - 0.85
                V(porte, 0.14, porte + 0.85, 2.88, (30, 30, 34))
                if b == 1: E(porte + 0.95, 0.62, cx + w - 0.16, 2.88)
                else: E(cx - w + 0.16, 0.62, porte - 0.1, 2.88)
            _fenetre(T, cx, Z0 + 4.15, Z0 + 5.2, 0.5, 1)
        # --- étage noble, second étage
        _fenetre(T, cx, Z0 + 7.5, Z0 + 10.6, 0.7, 4, garde=0.9, corniche=True)
        _fenetre(T, cx, Z0 + 12.15, Z0 + 14.15, 0.65, 2)
    # bandeau plat à 6,8 m, appui filant du second, frise, denticules, corniche
    R(0, 6.7, L, 6.95, (242, 238, 228), T.PIERRE); R(0, 6.66, L, 6.7, OMB, T.PIERRE); T.voile(0, Z0 + 5.9, L, Z0 + 6.66, 1.0, 0.86)
    R(0, 11.62, L, 11.74, (240, 236, 226), T.PIERRE); R(0, 11.59, L, 11.62, OMB, T.PIERRE)
    R(0, 14.95, L, 15.45, (234, 229, 218), T.PIERRE); R(0, 14.91, L, 14.95, OMB, T.PIERRE)
    k = 0.0
    while k < L: R(k + 0.03, 15.45, k + 0.15, 15.6, (182, 176, 166), T.PIERRE); k += 0.21
    R(0, 15.6, L, H_SUD + 0.2, (244, 240, 230), T.PIERRE); T.voile(0, Z0 + 14.6, L, Z0 + 15.45, 1.0, 0.86)
    # mitoyen : joint et descente d'eau pâle, tous les 23 m ; coulures grises sous les appuis et la corniche ; pied sali
    R(0, 0, 0.03, H_SUD, (150, 144, 134), T.PIERRE); R(0.07, 0.3, 0.19, 15.5, (200, 202, 198), T.MAT); R(0.07, 0.3, 0.1, 15.5, (164, 166, 164), T.MAT)
    for _ in range(70):
        x = r.rand() * L; z1 = [6.66, 7.3, 11.59, 14.9, 15.4][r.randint(5)]; ln = 0.5 + 1.6 * r.rand(); w = 0.03 + 0.08 * r.rand()
        T.voile(x, Z0 + z1 - ln, x + w, Z0 + z1, 1.0, 0.88 + 0.07 * r.rand())
    T.voile(0, Z0, L, Z0 + 1.4, 0.84, 1.0)


def bande_ardoise(T, Z0):
    """Brisis d'ardoise bleu-gris en rangs, bavette et membron de zinc, et par travée une lucarne de pierre à fronton (elle est
    aussi posée en relief devant le brisis : de loin le dessin suffit)."""
    r = T.r; L = AL
    T.R(0, Z0, L, Z0 + H_ARDOISE, (93, 102, 116), T.PEINT)
    x = 0.0
    while x < L:
        w = 0.6 + 1.4 * r.rand(); c = 93 + int(8 * r.randn()); T.R(x, Z0, min(L, x + w), Z0 + H_ARDOISE, (c, c + 9, c + 23), T.PEINT); x += w
    z = 0.12
    while z < H_ARDOISE - 0.2: T.R(0, Z0 + z, L, Z0 + z + 0.022, (70, 78, 92), T.PEINT); z += 0.17
    T.R(0, Z0, L, Z0 + 0.12, (150, 156, 162), T.ZINC); T.R(0, Z0 + H_ARDOISE - 0.2, L, Z0 + H_ARDOISE, (160, 165, 170), T.ZINC)
    for b in range(6):
        cx = (b + 0.5) * TRAVEE
        T.R(cx - 0.78, Z0 + 0.14, cx + 0.78, Z0 + 2.2, (232, 226, 212), T.PIERRE)
        T.poly([(cx - 0.95, Z0 + 2.2), (cx + 0.95, Z0 + 2.2), (cx, Z0 + 2.78)], (240, 235, 224), T.PIERRE)
        T.poly([(cx - 0.62, Z0 + 2.27), (cx + 0.62, Z0 + 2.27), (cx, Z0 + 2.62)], (214, 207, 194), T.PIERRE)
        T.R(cx - 0.95, Z0 + 2.14, cx + 0.95, Z0 + 2.2, OMB, T.PIERRE)
        T.R(cx - 0.5, Z0 + 0.3, cx + 0.5, Z0 + 2.0, (100, 96, 92), T.PIERRE); T.R(cx - 0.46, Z0 + 0.3, cx + 0.46, Z0 + 1.94, MENUISERIE, T.MAT)
        c = VITRE[r.randint(3)]
        for s in (-1, 1): _vitre(T, cx - 0.4 if s < 0 else cx + 0.03, Z0 + 0.38, cx - 0.03 if s < 0 else cx + 0.4, Z0 + 1.86, c)
        for zb in (0.9, 1.4): T.R(cx - 0.4, Z0 + zb, cx + 0.4, Z0 + zb + 0.025, MENUISERIE, T.MAT)


def bande_zinc(T, Z0):
    T.R(0, Z0, AL, Z0 + H_ZINC, (140, 146, 152), T.ZINC); x = 0.0
    while x < AL:
        T.R(x, Z0, x + 0.035, Z0 + H_ZINC, (108, 114, 122), T.ZINC); T.R(x + 0.035, Z0, x + 0.07, Z0 + H_ZINC, (168, 173, 178), T.ZINC); x += AL / 46


def atlas_rue():
    """Rend (image RVB, masque demi-résolution), ligne 0 = pied de l'atlas."""
    T = Toile(AL, AH, 1024, 2048, PIERRE_S, graine=11)
    vieux, vm, val, vah = atlas_facade()                              # 12,72 × 25,6 m : quatre travées, 24 m de façade puis le garde-corps
    h24 = int(round(24.0 / vah * vieux.shape[0])); hm = int(round(24.0 / vah * vm.shape[0]))
    for k in (0, 1): T.coller(k * AL / 2, Z_NORD, (k + 1) * AL / 2, Z_NORD + 24.0, vieux[:h24], vm[:hm])
    rangee_sud(T, Z_SUD); bande_ardoise(T, Z_ARDOISE); bande_zinc(T, Z_ZINC)
    T.R(0, Z_FER, AL, AH, (150, 146, 140), T.PEINT); _fer(T, 0, Z_FER + 0.02, AL, Z_FER + 0.97, 0.106)
    return T.rendre()
