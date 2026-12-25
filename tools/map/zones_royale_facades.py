"""Atlas de façade de la rue Royale (T260) : notre dessin d'après le relevé `docs/details-royale-tuileries.md` (§ 2.3),
aucune enseigne, aucun texte. Un atlas de 23 × 46 m (1024 × 2048, 2,25 cm par texel, celui des palais de la place) en
rangées qui se répètent le long de la rue :

  0 – 24 m     immeubles du nord de la rue et de la place de la Madeleine : trois immeubles distincts côte à côte (`DESSINS`)
  24 – 40,2 m  rue au sud du carrefour : une seule ordonnance de 150 m, module de 23 m (six travées de 3,83 m : un arc une
               travée sur deux, une devanture droite sous une petite fenêtre d'entresol entre deux arcs, étage noble à
               hautes fenêtres à garde-corps de fer, second étage, corniche à denticules à 16 m)
  40,2 – 43,9  brisis d'ardoise avec une lucarne de pierre à fronton par travée
  43,9 – 45    zinc à joints debout (brisis des immeubles du nord, terrassons)
  45 – 46      garde-corps de fonte des balcons filants
"""
import math
import numpy as np
from PIL import Image
from zones_outils import Toile

AL, AH = 23.0, 46.0
Z_NORD, Z_SUD, Z_ARDOISE, Z_ZINC, Z_FER = 0.0, 24.0, 40.2, 43.9, 45.0
TRAVEE = AL / 6                      # 3,83 m
H_SUD, H_ARDOISE, H_ZINC = 16.0, 3.7, 1.1
# Teintes de pierre lues sur les photos de la rue au soleil de l'après-midi (T271) : calcaire blond, pas du papier blanc
PIERRE_S = (211, 200, 177)
CLAIR, CLAIR2, OMB, FER = (225, 215, 195), (231, 222, 203), (130, 122, 110), (30, 31, 35)
# Verre des boutiques : sombre et neutre, à peine brillant. Le verre miroir des fenêtres (`Toile.VERRE`) y renvoyait tout le ciel :
# une vitrine à l'ombre se lisait comme un aplat bleu vif.
VITRINE = (0, 50, 80)
MENUISERIE, VOILAGE = (226, 222, 212), (188, 188, 186)
VITRE = [(70, 74, 80), (84, 88, 94), (58, 62, 68)]
VITRE_CIEL = (168, 166, 162)
SOUS_CORNICHE = 0.5                  # ombre portée peinte sous une saillie (T271) : part de lumière gardée


class ToileOmbre(Toile):
    """Toile où l'ombre portée des saillies et des tableaux de fenêtre tombe sur tout ce qu'elle couvre (`ombre`), pas sur la
    seule pierre comme `voile`. L'atlas sert surtout aux façades de l'est, que le soleil de l'après-midi prend de face, un peu
    par la gauche (le sud) : l'ombre descend de 0,6 fois la saillie et part vers les u croissants."""
    def __init__(self, *a, **k): super().__init__(*a, **k); self.omb = np.ones((self.PH, self.PW))

    def ombre(self, x0, z0, x1, z1, bas, haut=None):
        """Multiplie tout le cadre, de `bas` (à z0) à `haut` (à z1)."""
        b = self.B(x0, z0, x1, z1); n = b[3] - b[1] + 1
        if n > 0 and b[2] >= b[0]: self.omb[max(0, b[1]):b[3] + 1, max(0, b[0]):b[2] + 1] *= np.linspace(bas if haut is None else haut, bas, n)[max(0, -b[1]):, None]

    def nuances(self):
        """Suie et chaleur de la pierre : taches de 1 à 4 m, claires ou grises, jaunes ou froides ; se referment sur la largeur."""
        t = np.zeros((self.PH, self.PW)); chaud = np.zeros((self.PH, self.PW))
        for pas, f, g in ((4.0, 0.075, 0.035), (1.5, 0.05, 0.02), (0.5, 0.025, 0.0)):
            w, h = int(round(self.AL / pas)), int(round(self.AH / pas))
            for m, k in ((t, f), (chaud, g)):
                if not k: continue
                q = self.r.rand(h, w); q = np.concatenate([q[:, -2:], q, q[:, :2]], 1); L = self.PW * 2 // w
                im = np.asarray(Image.fromarray((q * 255).astype(np.uint8)).resize((self.PW + 2 * L, self.PH), Image.BICUBIC), float)[:, L:L + self.PW]
                m += (im / 255 - 0.5) * 2 * k
        return 1 + t, chaud

    def rendre(self, grain=1.6):
        t, chaud = self.nuances(); self.sal *= t
        a = np.asarray(self.img, float); pierre = np.asarray(self.msk)[..., 1] == 235
        a = a * np.where(pierre[..., None], 1 + chaud[..., None] * np.array([0.8, 0.1, -1.0]), 1.0) * self.omb[..., None]
        self.img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
        return super().rendre(grain)
BOIS = [(28, 29, 32), (64, 30, 32), (30, 46, 40), (38, 54, 60), (206, 199, 184)]     # noir, bordeaux, vert bouteille, bleu-vert des portes, crème


def _vitre(T, x0, z0, x1, z1, c, m=None):
    """Verre neutre et sombre, un peu plus clair vers le haut (le ciel s'y reflète par le matériau des vitres)."""
    m = m or T.VERRE; T.R(x0, z0, x1, z1, c, m); h = z1 - z0
    for k in range(5): T.R(x0, z1 - h * (0.55 - 0.11 * k), x1, z1 - h * (0.44 - 0.11 * k), tuple(min(255, v + 7 * (k + 1)) for v in c), m)


VIT_E = (0, 70, 30)                  # verre d'une vitrine : moins de métal que les vitres des étages, on voit l'intérieur
CIEL_V = (150, 168, 190)


def _etalage(T, x0, z0, x1, z1):
    """Vitrine (T282) : une caisse vue à travers le verre, tiède et peu éclairée, plus claire au milieu sous sa rampe ; le ciel se
    reflète dans le haut du verre ; joues dans l'ombre, estrade basse et quelques objets sur des socles. Rien de lisible."""
    r = T.r; H = z1 - z0; W = x1 - x0
    for k in range(12):
        f = 0.5 + 0.5 * math.sin(math.pi * (k + 0.5) / 12) ** 2; q = max(0.0, (k - 6.5) / 5.5) * 0.62
        T.R(x0, z0 + H * k / 12, x1, z0 + H * (k + 1) / 12, tuple(int(v * f * (1 - q) + c * q) for v, c in zip((158, 134, 102), CIEL_V)), VIT_E)
    T.R(x0, z0, x0 + 0.08, z0 + H * 0.6, (58, 52, 46), VIT_E); T.R(x1 - 0.05, z0, x1, z0 + H * 0.6, (76, 68, 58), VIT_E)
    n = max(2, int(W / 0.45))
    for k in range(n): xs = x0 + W * (k + 0.5) / n; T.R(xs - 0.025, z1 - 0.21, xs + 0.025, z1 - 0.16, (255, 244, 220), VIT_E)
    zb = z0 + 0.26; T.R(x0 + 0.08, z0, x1 - 0.05, zb, (128, 116, 100), VIT_E); T.R(x0 + 0.08, zb - 0.03, x1 - 0.05, zb, (186, 174, 154), VIT_E)
    n = max(1, int(W / 0.55))
    for k in range(n):
        w = W / n * (0.3 + 0.25 * r.rand()); xa = x0 + 0.1 + (W - 0.2) * (k + 0.5) / n - w / 2
        c = [(196, 178, 146), (138, 70, 64), (222, 214, 200), (84, 102, 120), (62, 58, 58), (170, 134, 104)][r.randint(6)]
        hs = 0.22 + 0.4 * r.rand(); ht = (0.22 + 0.55 * r.rand()) * min(1.0, H / 2.4)
        T.R(xa - 0.04, zb, xa + w + 0.04, zb + hs, (112, 102, 90), VIT_E); T.R(xa - 0.04, zb + hs - 0.025, xa + w + 0.04, zb + hs, (176, 164, 146), VIT_E)
        T.R(xa, zb + hs, xa + w, zb + hs + ht, c, VIT_E); T.R(xa, zb + hs, xa + w * 0.35, zb + hs + ht, tuple(int(v * 0.7) for v in c), VIT_E)
        if ht > 0.45: T.demi(xa + w / 2, zb + hs + ht, w * 0.3, c, VIT_E, 0, 360)


def _ombre_arc(T, cx, zs, z0, ray):
    """Ombre de l'intrados et du piédroit de gauche dans une baie en plein cintre en retrait de 0,4 m : ce que l'arc, décalé de
    0,16 m vers la droite et de 0,26 m vers le bas, ne découvre pas."""
    b = T.B(cx - ray, z0, cx + ray, zs + ray); j = np.arange(b[0], b[2] + 1); i = np.arange(max(0, b[1]), b[3] + 1)
    X = (j + 0.5) / T.sx - cx; Z = (T.AH - (i + 0.5) / T.sz - zs)[:, None]
    dans = lambda x, z: (np.abs(x) < ray) & ((z < 0) | (x * x + z * z < ray * ray))
    T.omb[i[0]:i[-1] + 1, j[0]:j[-1] + 1] *= np.where(dans(X, Z) & ~dans(X - 0.16, Z + 0.26), 0.42, 1.0)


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
    T.R(cx - w - 0.24, z0 - 0.17, cx + w + 0.24, z0 - 0.02, CLAIR2, T.PIERRE); T.R(cx - w - 0.24, z0 - 0.2, cx + w + 0.24, z0 - 0.17, OMB, T.PIERRE)
    T.voile(cx - w - 0.2, z0 - 0.95, cx + w + 0.2, z0 - 0.2, 1.0, 0.86); T.ombre(cx - w - 0.2, z0 - 0.31, cx + w + 0.3, z0 - 0.2, 0.8, SOUS_CORNICHE)
    if corniche:
        T.R(cx - w - 0.34, z1 + 0.33, cx + w + 0.34, z1 + 0.5, CLAIR2, T.PIERRE); T.R(cx - w - 0.3, z1 + 0.29, cx + w + 0.3, z1 + 0.33, OMB, T.PIERRE)
        for s in (-1, 1): T.R(cx + s * (w + 0.1) - 0.07, z1 + 0.02, cx + s * (w + 0.1) + 0.07, z1 + 0.3, (196, 182, 158), T.PIERRE)
        T.ombre(cx - w - 0.26, z1 + 0.12, cx + w + 0.4, z1 + 0.31, 0.85, 0.48)
    T.R(cx - w, z0, cx + w, z1, (104, 100, 96), T.PIERRE)                                          # tableau dans l'ombre
    T.R(cx - w + 0.035, z0, cx + w - 0.035, z1 - 0.08, MENUISERIE, T.MAT)
    c = VITRE_CIEL if r.rand() < 0.2 else VITRE[r.randint(3)]; t = r.rand()
    for s in (-1, 1):
        xa, xb = (cx - w + 0.1, cx - 0.035) if s < 0 else (cx + 0.035, cx + w - 0.1)
        _vitre(T, xa, z0 + 0.1, xb, z1 - 0.16, c)
        if t < 0.28 or (t < 0.42 and s < 0): T.R(xa if s < 0 else xa + 0.14, z0 + 0.1, xb - 0.14 if s < 0 else xb, z1 - 0.16, VOILAGE, T.MAT)
        if 0.42 <= t < 0.5: T.R(xa, z1 - 0.16 - (z1 - z0) * 0.4, xb, z1 - 0.16, (212, 204, 186), T.MAT)
        for k in range(1, lignes + 1):
            zb = z0 + 0.1 + (z1 - z0 - 0.26) * k / (lignes + 1); T.R(xa, zb - 0.014, xb, zb + 0.014, MENUISERIE, T.MAT)
        T.trait((xa + xb) / 2, z0 + 0.1, (xa + xb) / 2, z1 - 0.16, MENUISERIE, 1, T.MAT)
    # baie en retrait de 0,35 m : l'ombre du linteau et du piédroit de gauche tombe sur la croisée, le piédroit de droite prend le soleil
    T.ombre(cx - w, z1 - 0.3, cx + w, z1, 0.62, 0.34); T.ombre(cx - w, z0, cx - w + 0.17, z1 - 0.3, 0.46); T.R(cx + w - 0.05, z0, cx + w, z1 - 0.3, (196, 182, 156), T.PIERRE)
    if garde: _fer(T, cx - w - 0.06, z0 - 0.02, cx + w + 0.06, z0 + garde)


def rangee_sud(T, Z0):
    """Les 23 m de l'ordonnance du sud de la rue, posés à la hauteur Z0 de l'atlas."""
    r = T.r; L = AL
    T.appareil(0, Z0, L, Z0 + H_SUD + 0.2, PIERRE_S, 0.44)
    R = lambda x0, z0, x1, z1, c, m=None: T.R(x0, Z0 + z0, x1, Z0 + z1, c, m)
    # T282 : portes et vitres des boutiques moins noires, un peu tièdes (on devine l'intérieur)
    V = lambda x0, z0, x1, z1, c: _vitre(T, x0, Z0 + z0, x1, Z0 + z1, (int(c[0] * 1.3) + 40, int(c[1] * 1.3) + 34, int(c[2] * 1.3) + 26), VIT_E)
    E = lambda x0, z0, x1, z1: _etalage(T, x0, Z0 + z0, x1, Z0 + z1)
    # soubassement, refends fins du rez-de-chaussée et de l'entresol
    R(0, 0, L, 0.6, (170, 158, 138), T.PIERRE); R(0, 0.6, L, 0.66, CLAIR, T.PIERRE)
    z = 1.1
    while z < 6.6: R(0, z, L, z + 0.03, (146, 134, 114), T.PIERRE); R(0, z - 0.025, L, z, CLAIR, T.PIERRE); z += 0.44
    for b in range(6):
        cx = (b + 0.5) * TRAVEE
        if b % 2 == 0:
            # --- arc en plein cintre : 2,6 m de large, sommet à 5,8 m
            ray, zs = 1.3, 4.5
            T.demi(cx, Z0 + zs, ray + 0.26, CLAIR, T.PIERRE); R(cx - ray - 0.26, 0.66, cx - ray, zs, CLAIR, T.PIERRE); R(cx + ray, 0.66, cx + ray + 0.26, zs, CLAIR, T.PIERRE)
            for k in range(1, 11):
                an = math.pi * k / 11; T.trait(cx + math.cos(an) * ray, Z0 + zs + math.sin(an) * ray, cx + math.cos(an) * (ray + 0.26), Z0 + zs + math.sin(an) * (ray + 0.26), (156, 144, 124), 1)
            R(cx - 0.17, zs + ray - 0.04, cx + 0.17, zs + ray + 0.42, CLAIR2, T.PIERRE); R(cx - 0.2, zs + ray + 0.42, cx + 0.2, zs + ray + 0.48, CLAIR, T.PIERRE); T.ombre(cx + 0.17, Z0 + zs + ray + 0.1, cx + 0.25, Z0 + zs + ray + 0.42, 0.62)
            T.demi(cx, Z0 + zs, ray, (58, 56, 56), T.PIERRE); R(cx - ray, 0, cx + ray, zs, (58, 56, 56), T.PIERRE)       # tableau à l'ombre
            e = 0.08; bois = BOIS[3] if b == 2 else BOIS[0] if b == 0 else BOIS[1]
            T.demi(cx, Z0 + zs, ray - e, bois, T.PEINT); R(cx - ray + e, 0, cx + ray - e, zs, bois, T.PEINT)
            if b != 2: T.demi(cx, Z0 + zs, ray - e - 0.09, (38, 37, 38), VITRINE); R(cx - ray + e + 0.09, 0.45, cx + ray - e - 0.09, zs, (38, 37, 38), VITRINE)
            T.demi(cx, Z0 + zs + 0.06, ray - 0.2, (92, 104, 120), VITRINE)                                            # imposte en demi-lune
            for k in range(1, 5):
                an = math.pi * k / 5; T.trait(cx, Z0 + zs + 0.06, cx + math.cos(an) * (ray - 0.2), Z0 + zs + 0.06 + math.sin(an) * (ray - 0.2), bois if b != 2 else FER, 2, T.PEINT)
            R(cx - ray + e, zs - 0.1, cx + ray - e, zs + 0.07, tuple(int(v * 0.8) for v in bois), T.PEINT)
            if b == 2:                                                                                               # porte cochère à deux vantaux
                for s in (-1, 1):
                    xa, xb = (cx - ray + 0.2, cx - 0.06) if s < 0 else (cx + 0.06, cx + ray - 0.2)
                    for k in range(4):
                        za = 0.22 + k * 1.05; zb = za + (0.9 if k else 0.8)
                        # T282 : panneau à table saillante. Moulure creuse (ombre en haut et à gauche, lumière en bas et à droite), puis la table
                        t = lambda k, d=0: tuple(min(255, int(v * k) + d) for v in bois)
                        R(xa, za, xb, zb, t(0.5), T.PEINT); R(xa + 0.035, za, xb, zb - 0.035, t(1.7, 14), T.PEINT); R(xa + 0.035, za + 0.035, xb - 0.035, zb - 0.035, t(0.82), T.PEINT)
                        R(xa + 0.11, za + 0.11, xb - 0.11, zb - 0.11, t(0.5), T.PEINT); R(xa + 0.11, za + 0.14, xb - 0.14, zb - 0.11, t(1.75, 16), T.PEINT); R(xa + 0.14, za + 0.14, xb - 0.14, zb - 0.14, t(1.2, 4), T.PEINT)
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
            R(cx - w - 0.14, 0.66, cx + w + 0.14, zh + 0.14, CLAIR, T.PIERRE); R(cx - w, 0, cx + w, zh, (58, 56, 56), T.PIERRE)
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
        _fenetre(T, cx, Z0 + 7.5, Z0 + 10.6, 0.7, 4, corniche=True)
        _fenetre(T, cx, Z0 + 12.15, Z0 + 14.15, 0.65, 2)
        if b % 2 == 0: _ombre_arc(T, cx, Z0 + 4.5, Z0, 1.3)
        else: T.ombre(cx - 1.1, Z0 + 3.2, cx + 1.1, Z0 + 3.55, 0.7, 0.4); T.ombre(cx - 1.1, Z0, cx - 0.93, Z0 + 3.2, 0.5)
    # bandeau plat à 6,8 m, appui filant du second, frise, denticules, corniche
    R(0, 6.7, L, 6.95, CLAIR2, T.PIERRE); R(0, 6.66, L, 6.7, OMB, T.PIERRE); T.voile(0, Z0 + 5.9, L, Z0 + 6.66, 1.0, 0.82); T.ombre(0, Z0 + 6.5, L, Z0 + 6.7, 0.9, 0.5)
    R(0, 11.62, L, 11.74, CLAIR, T.PIERRE); R(0, 11.59, L, 11.62, OMB, T.PIERRE); T.ombre(0, Z0 + 11.5, L, Z0 + 11.62, 0.9, 0.62)
    R(0, 14.95, L, 15.45, CLAIR, T.PIERRE); R(0, 14.91, L, 14.95, OMB, T.PIERRE)
    k = 0.0
    while k < L: R(k + 0.03, 15.45, k + 0.15, 15.6, (150, 138, 118), T.PIERRE); k += 0.21
    R(0, 15.6, L, H_SUD + 0.2, CLAIR2, T.PIERRE); T.voile(0, Z0 + 14.0, L, Z0 + 15.2, 1.0, 0.84); T.ombre(0, Z0 + 15.22, L, Z0 + 15.62, 0.5); T.ombre(0, Z0 + 15.1, L, Z0 + 15.22, 0.92, 0.5)
    # mitoyen : joint et descente d'eau pâle, tous les 23 m ; coulures grises sous les appuis et la corniche ; pied sali
    R(0, 0, 0.03, H_SUD, (132, 122, 104), T.PIERRE); R(0.07, 0.3, 0.19, 15.5, (172, 168, 156), T.MAT); R(0.07, 0.3, 0.1, 15.5, (128, 124, 114), T.MAT); T.ombre(0.19, Z0 + 0.3, 0.27, Z0 + 15.2, 0.6)
    for _ in range(110):
        x = r.rand() * L; z1 = [6.66, 7.3, 11.59, 14.9, 15.4][r.randint(5)]; ln = 0.5 + 2.4 * r.rand(); w = 0.03 + 0.1 * r.rand()
        T.voile(x, Z0 + z1 - ln, x + w, Z0 + z1, 1.0, 0.78 + 0.14 * r.rand())
    T.voile(0, Z0, L, Z0 + 1.4, 0.72, 1.0)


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
        T.R(cx - 0.78, Z0 + 0.14, cx + 0.78, Z0 + 2.2, CLAIR, T.PIERRE)
        T.poly([(cx - 0.95, Z0 + 2.2), (cx + 0.95, Z0 + 2.2), (cx, Z0 + 2.78)], CLAIR2, T.PIERRE)
        T.poly([(cx - 0.62, Z0 + 2.27), (cx + 0.62, Z0 + 2.27), (cx, Z0 + 2.62)], (190, 176, 152), T.PIERRE)
        T.R(cx - 0.95, Z0 + 2.14, cx + 0.95, Z0 + 2.2, OMB, T.PIERRE)
        T.R(cx - 0.5, Z0 + 0.3, cx + 0.5, Z0 + 2.0, (100, 96, 92), T.PIERRE); T.R(cx - 0.46, Z0 + 0.3, cx + 0.46, Z0 + 1.94, MENUISERIE, T.MAT)
        c = VITRE[r.randint(3)]
        for s in (-1, 1): _vitre(T, cx - 0.4 if s < 0 else cx + 0.03, Z0 + 0.38, cx - 0.03 if s < 0 else cx + 0.4, Z0 + 1.86, c)
        T.ombre(cx - 0.5, Z0 + 1.78, cx + 0.5, Z0 + 2.2, 0.45); T.ombre(cx - 0.5, Z0 + 0.3, cx - 0.36, Z0 + 1.78, 0.5); T.ombre(cx + 0.78, Z0 + 0.14, cx + 1.02, Z0 + 2.1, 0.62)
        for zb in (0.9, 1.4): T.R(cx - 0.4, Z0 + zb, cx + 0.4, Z0 + zb + 0.025, MENUISERIE, T.MAT)


def bande_zinc(T, Z0):
    T.R(0, Z0, AL, Z0 + H_ZINC, (140, 146, 152), T.ZINC); x = 0.0
    while x < AL:
        T.R(x, Z0, x + 0.035, Z0 + H_ZINC, (108, 114, 122), T.ZINC); T.R(x + 0.035, Z0, x + 0.07, Z0 + H_ZINC, (168, 173, 178), T.ZINC); x += AL / 46


# Rangée du nord : trois immeubles dessinés côte à côte (abscisse, travées, largeur de travée). Un mur de la zone lit l'un d'eux,
# répété sur sa largeur et coupé à sa hauteur entre deux étages : rez-de-chaussée de 4,3 m puis un étage tous les 3,1 m.
DESSINS = [(0.0, 3, AL * 0.4 / 3), (AL * 0.4, 2, AL * 0.15), (AL * 0.7, 2, AL * 0.15)]
RDC, ETAGE = 4.3, 3.1
TONS = [(214, 203, 180), (222, 216, 203), (205, 192, 166)]


def rangee_nord(T):
    """Trois immeubles distincts : haussmannien à arcades et balcons filants, immeuble blanc à persiennes et devanture de bois,
    immeuble 1900 à bossages, grandes baies et vitrine. Aucune enseigne."""
    r = T.r
    for d, (x0, nb, bay) in enumerate(DESSINS):
        x1 = x0 + nb * bay; ton = TONS[d]; clair = tuple(min(255, v + 14) for v in ton); sombre = tuple(int(v * 0.72) for v in ton)
        T.appareil(x0, Z_NORD, x1, Z_NORD + 24.0, ton, [0.42, 0.5, 0.38][d])
        if d == 2:                                                        # bossages du rez-de-chaussée
            z = 0.7
            while z < RDC - 0.3: T.R(x0, z, x1, z + 0.05, sombre, T.PIERRE); T.R(x0, z - 0.03, x1, z, clair, T.PIERRE); z += 0.5
        T.R(x0, 0, x1, 0.55, tuple(int(v * 0.84) for v in ton), T.PIERRE)
        for b in range(nb):
            cx = x0 + (b + 0.5) * bay
            # --- rez-de-chaussée
            if d == 0:                                                    # arcade en plein cintre, boutique sombre et imposte
                ray, zs = 1.12, 2.75; bois = BOIS[(b * 2 + 1) % 4]
                T.demi(cx, zs, ray + 0.2, clair, T.PIERRE); T.R(cx - ray - 0.2, 0.55, cx + ray + 0.2, zs, clair, T.PIERRE)
                T.demi(cx, zs, ray, (56, 54, 54), T.PIERRE); T.R(cx - ray, 0, cx + ray, zs, (56, 54, 54), T.PIERRE)
                T.demi(cx, zs, ray - 0.07, bois, T.PEINT); T.R(cx - ray + 0.07, 0, cx + ray - 0.07, zs, bois, T.PEINT)
                T.demi(cx, zs, ray - 0.15, (38, 37, 38), VITRINE); T.R(cx - ray + 0.15, 0.4, cx + ray - 0.15, zs, (38, 37, 38), VITRINE)
                T.demi(cx, zs + 0.05, ray - 0.2, (40, 41, 43), VITRINE)
                if b == 1: _vitre(T, cx - 0.5, 0.12, cx + 0.5, zs - 0.12, (30, 30, 34), VITRINE); T.R(cx - 0.02, 0.12, cx + 0.02, zs - 0.12, bois, T.PEINT)
                else: _etalage(T, cx - ray + 0.18, 0.6, cx + ray - 0.18, zs - 0.12)
                _ombre_arc(T, cx, zs, 0.0, ray)
            elif d == 1:                                                  # devanture de bois en applique, ou porte d'immeuble
                bois = BOIS[2] if b == 0 else BOIS[1]
                if b == 0:
                    T.R(cx - 1.45, 0, cx + 1.45, 3.5, bois, T.PEINT); T.R(cx - 1.45, 2.95, cx + 1.45, 3.5, tuple(int(v * 0.82) for v in bois), T.PEINT)
                    T.R(cx - 1.45, 3.5, cx + 1.45, 3.6, tuple(min(255, int(v * 1.3) + 10) for v in bois), T.PEINT)
                    _etalage(T, cx - 1.3, 0.6, cx - 0.1, 2.85); _vitre(T, cx + 0.05, 0.12, cx + 0.95, 2.85, (30, 30, 34), VITRINE)
                else:
                    T.R(cx - 0.95, 0.55, cx + 0.95, 3.5, clair, T.PIERRE); T.R(cx - 0.75, 0, cx + 0.75, 3.3, (56, 54, 54), T.PIERRE)
                    T.R(cx - 0.69, 0, cx + 0.69, 3.24, bois, T.PEINT); _vitre(T, cx - 0.55, 2.5, cx + 0.55, 3.1, (40, 42, 46))
                    for s in (-1, 1):
                        xa, xb = (cx - 0.6, cx - 0.04) if s < 0 else (cx + 0.04, cx + 0.6)
                        for za, zb in ((0.2, 1.05), (1.2, 2.35)): T.R(xa, za, xb, zb, tuple(int(v * 0.7) for v in bois), T.PEINT); T.R(xa + 0.08, za + 0.08, xb - 0.08, zb - 0.08, tuple(min(255, int(v * 1.2)) for v in bois), T.PEINT)
                    T.R(cx + 0.12, 1.15, cx + 0.16, 1.32, (196, 164, 92), T.PEINT)
            else:                                                         # grande vitrine sous linteau de fer
                T.R(cx - 1.5, 0.3, cx + 1.5, 3.55, (40, 40, 44), T.PEINT); T.R(cx - 1.5, 3.55, cx + 1.5, 3.75, FER, T.PEINT)
                if b == 0: _etalage(T, cx - 1.4, 0.55, cx + 0.3, 3.45); _vitre(T, cx + 0.4, 0.12, cx + 1.4, 3.45, (30, 30, 34), VITRINE)
                else: _etalage(T, cx - 1.4, 0.55, cx - 0.05, 3.45); _etalage(T, cx + 0.05, 0.55, cx + 1.4, 3.45)
            # --- étages : fenêtres selon l'immeuble
            for k in range(6):
                z0 = RDC + k * ETAGE
                if d == 0:
                    if k == 0: _fenetre(T, cx, z0 + 0.75, z0 + 2.35, 0.6, 1)
                    else: _fenetre(T, cx, z0 + 0.3, z0 + 2.55, 0.62, 3, garde=0.0 if k in (1, 4) else 0.85, corniche=k in (1, 2))
                elif d == 1:
                    _fenetre(T, cx, z0 + 0.55, z0 + 2.5, 0.6, 2, garde=0.8)
                    for s in (-1, 1):                                     # persiennes repliées
                        xa = cx + s * 0.78 - (0.5 if s < 0 else 0.0); T.R(xa, z0 + 0.55, xa + 0.5, z0 + 2.5, (206, 208, 204), T.MAT)
                        zz = z0 + 0.62
                        while zz < z0 + 2.45: T.R(xa + 0.04, zz, xa + 0.46, zz + 0.022, (168, 170, 168), T.MAT); zz += 0.09
                        T.ombre(xa + 0.5, z0 + 0.5, xa + 0.57, z0 + 2.45, 0.6)
                else:
                    w = 0.86 if k < 4 else 0.62
                    _fenetre(T, cx, z0 + 0.4, z0 + 2.5, w, 3, garde=0.0 if k in (1, 4) else 0.85, corniche=k == 3)
                    if k in (1, 2):                                       # trumeaux à refends entre les grandes baies
                        for zz in (z0 + 0.6, z0 + 1.2, z0 + 1.8, z0 + 2.4): T.R(cx + bay / 2 - 0.42, zz, cx + bay / 2 + 0.42, zz + 0.035, sombre, T.PIERRE)
        # bandeaux d'étage, descente d'eau et joint au mitoyen, coulures, pied sali
        for k in range(7):
            z = RDC + k * ETAGE
            if d == 1 and k not in (0, 6): continue
            T.R(x0, z - 0.1, x1, z + 0.08, clair, T.PIERRE); T.R(x0, z - 0.13, x1, z - 0.1, sombre, T.PIERRE); T.voile(x0, z - 0.7, x1, z - 0.13, 1.0, 0.86)
            # sous la dalle d'un balcon filant (0,55 m de saillie) ou sous un simple bandeau
            dalle = d != 1 and k in (1, 4); T.ombre(x0, z - (0.44 if dalle else 0.24), x1, z - 0.1, 0.52 if dalle else 0.85, 0.46 if dalle else 0.56)
        T.R(x0, 0, x0 + 0.03, 24.0, sombre, T.PIERRE); T.R(x0 + 0.06, 0.3, x0 + 0.17, 24.0, (198, 200, 196), T.MAT)
        for _ in range(60):
            x = x0 + r.rand() * (x1 - x0 - 0.1); z1 = RDC + ETAGE * r.randint(1, 7) - 0.13; ln = 0.5 + 2.0 * r.rand()
            T.voile(x, z1 - ln, x + 0.03 + 0.14 * r.rand(), z1, 1.0, 0.8 + 0.13 * r.rand())
        T.voile(x0, 0, x1, 1.3, 0.75, 1.0)


def atlas_rue():
    """Rend (image RVB, masque demi-résolution), ligne 0 = pied de l'atlas."""
    T = ToileOmbre(AL, AH, 1024, 2048, PIERRE_S, graine=11)
    rangee_nord(T)
    rangee_sud(T, Z_SUD); bande_ardoise(T, Z_ARDOISE); bande_zinc(T, Z_ZINC)
    # garde-corps des balcons filants, devant le mur à l'ombre de la dalle du dessus
    T.R(0, Z_FER, AL, AH, (188, 180, 164), T.PEINT); _fer(T, 0, Z_FER + 0.02, AL, Z_FER + 0.97, 0.09)
    return T.rendre()
