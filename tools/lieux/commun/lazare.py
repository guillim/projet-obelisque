"""Intérieur de la gare Saint-Lazare (lieu `lazare` v3, enfant de `havre`, docs/details-lazare.md).

Repère local : origine à la porte centrale (travée 7, nu extérieur d = -1,25), x le long de la façade vers l'est (-36..+36),
y entrant vers les voies (-4..+116), z en hauteur.
Niveaux réels :
- Vestibule Cour de Rome (y = -4..2,4) au niveau rue Z0 = SLAB_H (0,10 m).
- Grand escalier monumental + deux escalators inox (y = 2,4..10,4, |x| ≤ 7) montant à Z_HAUT = 3,70 m (+3,60 m, assorti à shared/pentes.ts).
- Salle des pas perdus (y = 10,4..32,0), quai transversal (y = 32,0..45,0) et 3 quais banlieue marchables (voies 1 à 6, y = 45,0..108,0) à Z_HAUT = 3,70 m.
- Voies ferrées et ballast en contrebas de 92 cm (Z_VOIE = 2,78 m), rames à plancher affleurant les quais.
Aucun programme de shader nouveau : `z-sol` (sol), `z-mur-dos` (t38-vitres), `z-verre` (nappe-eau), `vcFlat`, `vcMetal`.
Aucune marque réelle ni logo ferroviaire (`docs/lieux/enseignes.md`, T722)."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

import raccord as RA
from oeuvres import Metal
from repere import Repere, RepereLieu
from sol_lieu import FeuilleLieu
from zones_outils import SLAB_H, Maille, Ombres, Relief, webp

# --- Cotes principales (mètres, repère local) ---
X_HALL = 35.4                 # demi-largeur intérieure de la salle des pas perdus
Y_SUD = 0.55                  # face intérieure du mur sud (alignée sur les embrasures de havre)
Y_ESC0 = 2.40                 # pied du grand escalier Cour de Rome (assorti à shared/pentes.ts)
Y_ESC1 = 10.40                # palier haut : entrée dans la Salle des pas perdus
Y_QUAI = 32.0                 # poutre de transition salle des pas perdus → quai transversal
Y_PORT = 45.0                 # ligne des portiques d'accès aux quais (3 passages ouverts vers voies 1-6)
Y_QUAI_FIN = 108.0            # bout des quais marchables
Y_FIN = 116.0                 # fond des halles voyageurs (pignon nord ouvert sur le ciel)

Z0 = SLAB_H                   # niveau rue Cour de Rome (0,10 m)
DZ_HAUT = 3.60                # montée du grand escalier (assortie à PLATEAUX[0].haut dans shared/pentes.ts)
Z_HAUT = Z0 + DZ_HAUT         # niveau Salle des pas perdus, quai transversal et quais (3,70 m)
Z_VOIE = Z_HAUT - 0.92        # niveau ballast / rail (2,78 m — quais hauts de 92 cm)

H_SUD = Z_HAUT + 12.4         # imposte / corniche basse des fermes Polonceau (16,10 m, alignée façade havre)
H_FAITE = Z_HAUT + 19.6       # faîtage de la grande verrière (23,30 m)
H_QUAI = Z_HAUT + 10.4        # plafond à caissons du quai transversal (14,10 m)
H_HALLE0 = Z_HAUT + 8.8       # naissance des halles voyageurs (12,50 m)
H_HALLE1 = Z_HAUT + 13.0      # faîtage des halles voyageurs (16,70 m)

# Travées de la façade sud (15 arcades identiques à facade_gare.py : c0=-119.5, c1=-44.4, mid=-81.95)
PAS_BAIE = 75.1 / 15.0        # 5,0067 m
BAIE_L = 3.5                  # largeur libre d'une arcade
BAIE_H = 5.55                 # sommet du cintre des portes

# Deux trémies vers le niveau -1 (escalators + cœur commercial éclairé en contrebas de Z_HAUT)
TREMIES = [(-22.0, 14.8, -8.5, 25.8), (8.5, 14.8, 22.0, 25.8)]
FOND_TREMIE = Z_HAUT - 4.6    # -0,90 m

# Quais marchables (voies 1-2, 3-4, 5-6) et décoratifs (7-10)
QUAIS_MARCHABLES = [-14.0, 0.0, 14.0]
QUAIS_TOUS = [-28.0, -14.0, 0.0, 14.0, 28.0]
QUAI_HW = 2.55                # demi-largeur dessinée d'un quai (5,10 m)
QUAI_AIRE_HW = 2.28           # demi-largeur marchable (marge de sécurité de 27 cm au bord)

# Palette architecturale (acier gris-bleu clair façon Saint-Lazare restaurée)
PIERRE = (228, 222, 209)
PIERRE_CLAIRE = (238, 233, 221)
PIERRE_OMBRE = (176, 169, 155)
PIERRE_MARCHE = (218, 212, 198)
ACIER = (84, 94, 106)
ACIER_CLAIR = (128, 138, 150)
FONTE = (68, 76, 86)
BOIS_BANC = (154, 110, 70)
BOIS_SOMBRE = (98, 70, 46)
INOX = (204, 210, 216)
CAOUTCHOUC = (32, 34, 38)
JAUNE_QUAI = (234, 200, 58)
ROUGE_BUTOIR = (182, 42, 38)
IVOIRE = (240, 236, 226)
OR = (224, 180, 88)

ATLAS_W, ATLAS_H = 1024, 1024
VERRE_W, VERRE_H = 256, 256

# Rectangles de l'atlas 1024×1024 (x0, y0, x1, y1 en pixels PIL, y=0 en haut)
SHOP_RECTS = [
    (0, 192, 256, 368), (256, 192, 512, 368), (512, 192, 768, 368), (768, 192, 1024, 368),
    (0, 368, 256, 544), (256, 368, 512, 544), (512, 368, 768, 544), (768, 368, 1024, 544),
]
KIOSQUE_RECTS = [(i * 128, 544, (i + 1) * 128, 672) for i in range(4)]
DEPART_RECT = (512, 544, 1024, 736)
SIGN_RECTS = [(i * 256, 736, (i + 1) * 256, 800) for i in range(4)]
CLOCK_RECT = (0, 800, 224, 1024)
BALLAST_RECT = (224, 800, 480, 1024)
QUAI_RECT = (480, 800, 736, 1024)
QUAI_ECRAN_RECT = (736, 800, 1024, 912)
HORIZON_RECT = (736, 912, 1024, 1024)

_FONT_CACHE = {}
_FONT_PATHS_BOLD = (
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
    '/usr/share/fonts/truetype/freefont/FreeSansBold.ttf',
)
_FONT_PATHS_REG = (
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf',
    '/usr/share/fonts/truetype/freefont/FreeSans.ttf',
)


# ------------------------------------------------------------------ outils de dessin
def _font(size, bold=True):
    key = (int(size), bool(bold))
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    paths = _FONT_PATHS_BOLD if bold else _FONT_PATHS_REG
    f = None
    for p in paths:
        try:
            f = ImageFont.truetype(p, int(size))
            break
        except OSError:
            continue
    if f is None:
        try:
            f = ImageFont.load_default(int(size))
        except TypeError:
            f = ImageFont.load_default()
    _FONT_CACHE[key] = f
    return f


def _fit_font(d, text, max_w, max_size, min_size=10, bold=True):
    """Choisit la plus grande police tenant proprement dans `max_w` pixels."""
    for sz in range(int(max_size), int(min_size) - 1, -1):
        f = _font(sz, bold=bold)
        if d.textlength(text, font=f) <= max_w:
            return f
    return _font(min_size, bold=bold)


def _quad(m, pts, n, uvs):
    """Ajoute un quad à une Maille `t38-vitres` (`aFen` nul)."""
    m.face(pts, n, uv=uvs)


def _m_barre(Mm, x0, y0, x1, y1, z0, z1, c, a, faces='hbsnoe'):
    """Boîte sur `vcMetal` incluant la face nord (`n`, absente d'`oeuvres.Metal.barre`)."""
    Mm.barre(x0, y0, x1, y1, z0, z1, c, a, faces.replace('n', ''))
    if 'n' in faces:
        Mm.quad(((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)), [(0, 1, 0)] * 4, c, a)


def _solid(solides, x, y, hw, hh, tag, z):
    solides.append({'x': round(float(x), 2), 'y': round(float(y), 2), 'hw': round(float(hw), 2), 'hh': round(float(hh), 2), 'tag': tag, 'z': round(float(z), 2)})


def _pane(m, pts, n, px0, py0, px1, py1, W=ATLAS_W, H=ATLAS_H, pad=1.5):
    """Plaque une zone de l'atlas en orientant automatiquement `u` dans le sens de lecture (droite du spectateur)."""
    u0, u1 = (px0 + pad) / W, (px1 - pad) / W
    v0, v1 = 1.0 - (py1 - pad) / H, 1.0 - (py0 + pad) / H
    if len(pts) == 4 and abs(n[2]) < 0.2:
        hx, hy = pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]
        if hx * (-n[1]) + hy * n[0] < 0:
            u0, u1 = u1, u0
        if pts[0][2] > pts[3][2]:
            v0, v1 = v1, v0
    _quad(m, pts, n, ((u0, v0), (u1, v0), (u1, v1), (u0, v1)))


class FeuilleLazare(FeuilleLieu):
    """Feuille de sol locale droite, d'un seul tenant (sans repli)."""
    def __init__(self, cadre, fond, taille=(256, 384)):
        x0, x1, y0, y1 = cadre
        self.repere, self.cote, self.pliee, self.tourne = None, None, False, False
        self.W, self.H = taille
        self.LX, self.LY = x1 - x0, y1 - y0
        self.X0, self.Y0 = x0, y0
        self.ech = max(self.LX / 213.0, self.LY / 344.0)
        self.x = np.broadcast_to(self.X0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.y = np.broadcast_to((self.Y0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3), np.float32)
        self.rgb[:] = fond
        self.masque = np.zeros((self.H, self.W, 4), np.uint8)
        self.masque[..., 2] = 255
        self.ombre = np.zeros((self.H, self.W), np.float32)

    def uv(self, x, y):
        return ((x - self.X0) / self.LX, (y - self.Y0) / self.LY)

    def rendre(self):
        plein, demi, masque = self.plans()
        self.plein, self.masq = plein, masque
        return self._cartes(plein, demi, masque, self.W, self.H)


# ------------------------------------------------------------------ textures
def _peindre_vitrine(d, x0, y0, w, h, bandeau, bg, fg, style, idx):
    """Devanture lumineuse dans l'atlas : enseigne nette auto-ajustée en haut, vitrine éclairée en bas, produits & profondeur."""
    d.rectangle([x0, y0, x0 + w, y0 + h], fill=(38, 42, 48))
    bh = max(28, int(h * 0.25))
    d.rectangle([x0 + 3, y0 + 3, x0 + w - 3, y0 + bh], fill=bg)
    d.rectangle([x0 + 3, y0 + bh - 3, x0 + w - 3, y0 + bh], fill=fg)
    f = _fit_font(d, bandeau, w - 20, int(bh * 0.54), min_size=10, bold=True)
    d.text((x0 + w // 2, y0 + (bh + 1) // 2), bandeau, fill=fg, font=f, anchor='mm')

    vx0, vy0, vx1, vy1 = x0 + 6, y0 + bh + 5, x0 + w - 6, y0 + h - 6
    cols = {
        'pain': ((134, 92, 52), (248, 214, 152), (206, 154, 80)),
        'cafe': ((58, 76, 64), (238, 218, 178), (156, 114, 74)),
        'beignet': ((238, 232, 222), (238, 146, 172), (128, 82, 56)),
        'pharma': ((226, 242, 236), (42, 170, 108), (248, 252, 250)),
        'livres': ((76, 64, 54), (248, 206, 78), (206, 92, 56)),
        'tel': ((44, 48, 56), (255, 146, 44), (226, 234, 242)),
        'bazar': ((234, 228, 218), (224, 68, 60), (58, 138, 194)),
        'papet': ((242, 240, 234), (66, 148, 134), (236, 174, 56)),
        'billet': ((38, 62, 102), (236, 242, 250), (88, 162, 224)),
        'presse': ((66, 72, 84), (242, 232, 204), (204, 60, 56)),
        'fleurs': ((82, 106, 76), (236, 128, 156), (246, 208, 82)),
        'bistro': ((98, 38, 44), (248, 218, 148), (194, 156, 98)),
    }[style]
    d.rectangle([vx0, vy0, vx1, vy1], fill=cols[0])
    ceil_h = max(12, int((vy1 - vy0) * 0.14))
    d.rectangle([vx0, vy0, vx1, vy0 + ceil_h], fill=(252, 246, 228))
    n_spots = 4 if w >= 200 else 2
    for k in range(n_spots):
        lx = vx0 + int((vx1 - vx0) * (k + 0.5) / n_spots)
        d.ellipse([lx - 9, vy0 + 4, lx + 9, vy0 + ceil_h - 2], fill=(255, 252, 238))
    n_rows = 2 if h < 140 else 3
    n_items = 7 if w >= 200 else 4
    span_y = max(24, vy1 - vy0 - ceil_h - 26)
    item_w = max(12, int((vx1 - vx0 - 24) / n_items) - 6)
    for r in range(n_rows):
        ry = vy0 + ceil_h + int(span_y * (r + 1) / (n_rows + 0.3))
        d.rectangle([vx0 + 4, ry, vx1 - 4, ry + 4], fill=(64, 60, 56))
        for j in range(n_items):
            px = vx0 + 10 + j * int((vx1 - vx0 - 20) / n_items)
            c = cols[1] if (j + r + idx) % 2 == 0 else cols[2]
            ih = 12 + ((j * 7 + r * 5) % 10)
            d.rectangle([px, ry - ih, min(vx1 - 6, px + item_w), ry], fill=c)
    if style == 'pharma':
        cx, cy = (vx0 + vx1) // 2, vy0 + ceil_h + int(span_y * 0.45)
        d.rectangle([cx - 22, cy - 7, cx + 22, cy + 7], fill=(28, 178, 96))
        d.rectangle([cx - 7, cy - 22, cx + 7, cy + 22], fill=(28, 178, 96))
    d.rectangle([vx0, vy1 - max(14, int(h * 0.11)), vx1, vy1], fill=(58, 54, 50))
    if w >= 200:
        for frac in (0.33, 0.67):
            mx = vx0 + int((vx1 - vx0) * frac)
            d.rectangle([mx - 2, vy0, mx + 2, vy1], fill=(42, 46, 52))
    else:
        mx = (vx0 + vx1) // 2
        d.rectangle([mx - 1, vy0, mx + 1, vy1], fill=(42, 46, 52))
    d.polygon([(vx0 + 10, vy0), (vx0 + 34, vy0), (vx0 + 8, vy1), (vx0, vy1)], fill=tuple(min(255, c + 24) for c in cols[0]))


def _texture_atlas():
    """Atlas 1024×1024 sRGB + masque 256×256 rugosité/métal (`t38-vitres`)."""
    im = Image.new('RGB', (ATLAS_W, ATLAS_H), PIERRE)
    d = ImageDraw.Draw(im)
    rng = np.random.RandomState(631)

    # 1) Pierre appareillée intérieure (x: 0..512, y: 0..192)
    d.rectangle([0, 0, 512, 192], fill=(228, 222, 210))
    for row in range(6):
        y0 = row * 32
        off = 32 if row % 2 else 0
        for col in range(-1, 9):
            x0 = col * 64 + off
            xa, xb = max(0, x0 + 1), min(511, x0 + 63)
            if xb < xa:
                continue
            tone = int(rng.randint(-7, 8))
            c = (228 + tone, 222 + tone, 210 + tone)
            d.rectangle([xa, y0 + 1, xb, y0 + 30], fill=c)
        d.line([(0, y0), (511, y0)], fill=(194, 186, 174), width=1)
    d.rectangle([0, 158, 511, 191], fill=(186, 180, 170))
    d.line([(0, 158), (511, 158)], fill=(148, 142, 132), width=2)

    # 2) Plafond à caissons ivoire lumineux du quai transversal (x: 512..1024, y: 0..192)
    d.rectangle([512, 0, 1023, 191], fill=(236, 232, 222))
    for cy in range(2):
        for cx in range(4):
            a, b = 512 + cx * 128 + 8, cy * 96 + 8
            d.rectangle([a, b, a + 112, b + 80], fill=(220, 214, 202), outline=(176, 168, 156), width=3)
            d.rectangle([a + 14, b + 12, a + 98, b + 68], fill=(246, 242, 234))
            d.rectangle([a + 24, b + 31, a + 88, b + 49], fill=(255, 250, 232))

    # 3) 8 grandes boutiques 256×176 (enseignes conformes T722)
    specs = [
        ('PAULO', (28, 24, 24), (248, 234, 202), 'pain'),
        ('STARBOCKS', (24, 88, 62), (246, 242, 228), 'cafe'),
        ('KRISPY CRÈME', (244, 240, 232), (20, 112, 72), 'beignet'),
        ('PHARMACIE', (242, 248, 244), (22, 148, 86), 'pharma'),
        ('FNAK', (26, 26, 28), (250, 218, 66), 'livres'),
        ('ORANJE', (24, 24, 28), (255, 142, 38), 'tel'),
        ('THÉMA', (28, 22, 24), (250, 76, 66), 'bazar'),
        ('FRYING TIGER', (244, 242, 236), (26, 28, 34), 'papet'),
    ]
    for i, (nom, bg, fg, st) in enumerate(specs):
        x0, y0, x1, y1 = SHOP_RECTS[i]
        _peindre_vitrine(d, x0, y0, x1 - x0, y1 - y0, nom, bg, fg, st, i)

    # 4) 4 kiosques / services (x: 0..512, y: 544..672, 128×128)
    kiosques = [
        ('BILLETTERIE', (26, 62, 116), (246, 248, 252), 'billet'),
        ('PRESSE', (42, 48, 58), (250, 216, 82), 'presse'),
        ('FLEURS', (44, 94, 58), (246, 242, 228), 'fleurs'),
        ('CAFÉ DU QUAI', (104, 30, 38), (248, 216, 130), 'bistro'),
    ]
    for i, (nom, bg, fg, st) in enumerate(kiosques):
        x0, y0, x1, y1 = KIOSQUE_RECTS[i]
        _peindre_vitrine(d, x0, y0, x1 - x0, y1 - y0, nom, bg, fg, st, i + 10)

    # Bandeau sous-sol chaleureux "GALERIE COMMERCIALE -1"
    d.rectangle([0, 672, 511, 735], fill=(32, 44, 62))
    d.text((256, 704), '←  MÉTRO  •  GALERIE COMMERCIALE  -1  →', fill=(246, 218, 108), font=_fit_font(d, '←  MÉTRO  •  GALERIE COMMERCIALE  -1  →', 480, 20), anchor='mm')

    # 5) Grand panneau numérique DÉPARTS (x: 512..1024, y: 544..736) — Pont-Cardinet en tête !
    bx0, by0, bx1, by1 = DEPART_RECT
    d.rectangle([bx0, by0, bx1, by1], fill=(16, 26, 44))
    d.rectangle([bx0 + 4, by0 + 4, bx1 - 4, by0 + 38], fill=(26, 68, 132))
    d.text((bx0 + 16, by0 + 21), 'DÉPARTS  •  PROCHAINS TRAINS', fill=(252, 240, 202), font=_font(18, True), anchor='lm')
    d.text((bx1 - 14, by0 + 21), 'VOIE', fill=(224, 236, 252), font=_font(15, True), anchor='rm')
    rows = [
        ('14:24', 'PONT-CARDINET', 'À QUAI', '02', (255, 218, 84)),
        ('14:28', 'VERSAILLES R.D.', "À L'HEURE", '01', (104, 238, 152)),
        ('14:31', 'NANTERRE U.', "À L'HEURE", '03', (104, 238, 152)),
        ('14:36', 'ROUEN R.D.', "À L'HEURE", '05', (104, 238, 152)),
        ('14:42', 'ST-GERMAIN', '5 MIN', '04', (255, 156, 74)),
        ('14:48', 'LE HAVRE', "À L'HEURE", '06', (104, 238, 152)),
    ]
    f_hr, f_dest, f_st, f_voie = _font(17, True), _font(17, True), _font(13, True), _font(16, True)
    for r, (hr, dest, st, voie, col) in enumerate(rows):
        ry = by0 + 44 + r * 24
        d.rectangle([bx0 + 6, ry, bx1 - 6, ry + 21], fill=(24, 36, 58) if r % 2 == 0 else (18, 28, 46))
        d.text((bx0 + 14, ry + 11), hr, fill=(255, 218, 86), font=f_hr, anchor='lm')
        d.text((bx0 + 82, ry + 11), dest, fill=(250, 252, 255), font=f_dest, anchor='lm')
        d.text((bx0 + 340, ry + 11), st, fill=col, font=f_st, anchor='lm')
        d.rectangle([bx1 - 50, ry + 2, bx1 - 12, ry + 19], fill=(244, 248, 255))
        d.text((bx1 - 31, ry + 11), voie, fill=(16, 30, 56), font=f_voie, anchor='mm')

    # 6) Signalétique directionnelle suspendue (y: 736..800, 4 panneaux de 256×64)
    signs = [
        ('← VOIES 1 – 6  •  PONT-CARDINET', (24, 62, 122), (248, 250, 254)),
        ('VOIES 7 – 12  •  NORMANDIE →', (24, 62, 122), (248, 250, 254)),
        ('↓ SORTIE COUR DE ROME', (30, 36, 44), (252, 218, 88)),
        ('M  MÉTRO  ↓', (24, 112, 82), (248, 250, 248)),
    ]
    for i, (txt, bg, fg) in enumerate(signs):
        sx0, sy0, sx1, sy1 = SIGN_RECTS[i]
        d.rectangle([sx0 + 2, sy0 + 2, sx1 - 2, sy1 - 2], fill=bg, outline=(206, 212, 220), width=2)
        d.text(((sx0 + sx1) // 2, (sy0 + sy1) // 2), txt, fill=fg, font=_fit_font(d, txt, 232, 19), anchor='mm')

    # 7) Cadran d'horloge monumentale (x: 0..224, y: 800..1024)
    cx0, cy0, cx1, cy1 = CLOCK_RECT
    cx, cy, R = (cx0 + cx1) // 2, (cy0 + cy1) // 2, 102
    d.rectangle([cx0, cy0, cx1 - 1, cy1 - 1], fill=(56, 64, 74))
    d.ellipse([cx - R - 8, cy - R - 8, cx + R + 8, cy + R + 8], fill=(196, 158, 82))
    d.ellipse([cx - R, cy - R, cx + R, cy + R], fill=(248, 244, 234), outline=(44, 42, 38), width=4)
    for k in range(60):
        ang = math.radians(k * 6 - 90)
        r0 = R * (0.76 if k % 5 == 0 else 0.88)
        w = 6 if k % 15 == 0 else (4 if k % 5 == 0 else 2)
        d.line([(cx + math.cos(ang) * r0, cy + math.sin(ang) * r0), (cx + math.cos(ang) * R * 0.94, cy + math.sin(ang) * R * 0.94)], fill=(26, 26, 28), width=w)
    f_num = _font(18, True)
    for lbl, deg in (('XII', 0), ('III', 90), ('VI', 180), ('IX', 270)):
        ang = math.radians(deg - 90)
        d.text((cx + math.cos(ang) * R * 0.62, cy + math.sin(ang) * R * 0.62), lbl, fill=(32, 30, 28), font=f_num, anchor='mm')
    for deg, lr, w in ((72, 0.50, 9), (132, 0.76, 5)):
        ang = math.radians(deg - 90)
        d.line([(cx - math.cos(ang) * 16, cy - math.sin(ang) * 16), (cx + math.cos(ang) * R * lr, cy + math.sin(ang) * R * lr)], fill=(22, 22, 24), width=w)
    d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=(196, 156, 72))

    # 8) Ballast & traverses des voies (x: 224..480, y: 800..1024)
    bx0, by0, bx1, by1 = BALLAST_RECT
    bw, bh = bx1 - bx0, by1 - by0
    b = np.full((bh, bw, 3), 116, np.int16)
    b += rng.randint(-26, 27, (bh, bw, 1))
    b[..., 0] += rng.randint(-6, 7, (bh, bw))
    b[..., 2] += rng.randint(-6, 7, (bh, bw))
    im.paste(Image.fromarray(b.clip(40, 210).astype(np.uint8), 'RGB'), (bx0, by0))
    for k in range(14):
        sy = by0 + k * 16 + 4
        d.rectangle([bx0 + 16, sy, bx1 - 16, sy + 7], fill=(86, 70, 56))

    # 9) Quais béton/granit à bande podotactile jaune et bordure claire (x: 480..736, y: 800..1024)
    qx0, qy0, qx1, qy1 = QUAI_RECT
    qw, qh = qx1 - qx0, qy1 - qy0
    q = np.full((qh, qw, 3), 184, np.int16)
    q += rng.randint(-7, 8, (qh, qw, 1))
    im.paste(Image.fromarray(q.clip(120, 232).astype(np.uint8), 'RGB'), (qx0, qy0))
    # Bordures granit + bande jaune podotactile
    d.rectangle([qx0, qy0, qx0 + 10, qy1 - 1], fill=(214, 210, 202))
    d.rectangle([qx1 - 10, qy0, qx1 - 1, qy1 - 1], fill=(214, 210, 202))
    d.rectangle([qx0 + 12, qy0, qx0 + 28, qy1 - 1], fill=(238, 204, 58))
    d.rectangle([qx1 - 28, qy0, qx1 - 12, qy1 - 1], fill=(238, 204, 58))
    for k in range(4):
        d.line([(qx0, qy0 + k * 56), (qx1 - 1, qy0 + k * 56)], fill=(154, 150, 144), width=2)
    d.line([(qx0 + qw // 2, qy0), (qx0 + qw // 2, qy1 - 1)], fill=(160, 156, 150), width=2)

    # 10) Écran de quai suspendu (x: 736..1024, y: 800..912)
    ex0, ey0, ex1, ey1 = QUAI_ECRAN_RECT
    d.rectangle([ex0, ey0, ex1 - 1, ey1 - 1], fill=(16, 26, 46))
    d.rectangle([ex0 + 3, ey0 + 3, ex1 - 4, ey0 + 34], fill=(24, 72, 142))
    d.text((ex0 + 12, ey0 + 18), 'PROCHAIN DÉPART', fill=(252, 236, 184), font=_font(14, True), anchor='lm')
    d.text((ex0 + 12, ey0 + 54), 'PONT-CARDINET', fill=(252, 252, 255), font=_font(20, True), anchor='lm')
    d.text((ex0 + 12, ey0 + 82), 'CLICHY • ASNIÈRES • VERSAILLES', fill=(158, 212, 252), font=_font(12, True), anchor='lm')
    d.rectangle([ex1 - 68, ey0 + 40, ex1 - 10, ey0 + 70], fill=(255, 214, 78))
    d.text((ex1 - 39, ey0 + 55), 'À QUAI', fill=(18, 28, 48), font=_font(14, True), anchor='mm')

    # 11) Bande d'horizon lointain claire (x: 736..1024, y: 912..1024)
    hx0, hy0, hx1, hy1 = HORIZON_RECT
    d.rectangle([hx0, hy0, hx1 - 1, hy1 - 1], fill=(214, 210, 202))
    for k in range(8):
        xx = hx0 + k * 36
        d.rectangle([xx + 4, hy0 + 20, xx + 30, hy1 - 1], fill=(202, 198, 190))

    # Masque rugosité/métal (RGBA)
    mk = np.zeros((256, 256, 4), np.uint8)
    mk[..., 0] = 255
    mk[..., 1] = 216
    mk[..., 2] = 0
    mk[..., 3] = 255
    mk[48:136, :, 1] = 108
    mk[136:184, :, 1] = 84
    mk[184:200, :, 1] = 96
    mk[200:256, 0:56, 1] = 90
    mk[200:228, 184:256, 1] = 72   # écrans de quai lisses

    t_atlas = dict(nom='atlas', l=ATLAS_W, h=ATLAS_H, c=0, data=webp(np.ascontiguousarray(np.asarray(im)[::-1]), 90), rep=0, aniso=8, srgb=1, type='image/webp')
    t_mask = dict(nom='atlas-m', l=256, h=256, c=4, data=np.ascontiguousarray(mk[::-1]).tobytes(), plans=1, rep=0, aniso=1, srgb=0)
    return t_atlas, t_mask


def _texture_verre():
    """Texture RGBA 256×256 pour `z-verre` (`nappe-eau`, double face, sans éclairage)."""
    im = Image.new('RGBA', (VERRE_W, VERRE_H), (206, 224, 236, 68))
    d = ImageDraw.Draw(im)
    yy, xx = np.mgrid[0:128, 0:256]
    grad = 0.78 + 0.22 * (1.0 - yy / 128.0)
    pane_x = ((xx % 64) < 3) | ((xx % 64) > 61)
    pane_y = ((yy % 64) < 3) | ((yy % 64) > 61)
    sky = np.zeros((128, 256, 4), np.uint8)
    sky[..., 0] = (220 * grad + 26).clip(0, 255)
    sky[..., 1] = (232 * grad + 20).clip(0, 255)
    sky[..., 2] = (244 * grad + 10).clip(0, 255)
    sky[..., 3] = 128
    sky[pane_x | pane_y] = (92, 102, 114, 225)
    im.paste(Image.fromarray(sky, 'RGBA'), (0, 0))

    y2, x2 = np.mgrid[0:128, 0:256]
    gl = np.exp(-(((x2 / 256.0 + 0.35 * y2 / 128.0) % 0.65 - 0.32) / 0.065) ** 2)
    bal = np.zeros((128, 256, 4), np.uint8)
    bal[..., 0] = (176 + 50 * gl).clip(0, 255)
    bal[..., 1] = (202 + 40 * gl).clip(0, 255)
    bal[..., 2] = (216 + 32 * gl).clip(0, 255)
    bal[..., 3] = (54 + 40 * gl).clip(0, 255)
    im.paste(Image.fromarray(bal, 'RGBA'), (0, 128))
    d.rectangle([0, 128, 255, 134], fill=(196, 204, 210, 225))
    return dict(nom='verre', l=VERRE_W, h=VERRE_H, c=0, data=webp(np.ascontiguousarray(np.asarray(im)[::-1]), 90), rep=1, aniso=4, srgb=1, type='image/webp')


# ------------------------------------------------------------------ sol (granit clair + soleil)
def _peindre_sol():
    """Granit beige-gris clair peint proprement (sans damier diagonal `grand`), bandes de guidage, ballast sombre, soleil d'après-midi."""
    cadre = (-40.0, 40.0, -6.0, 120.0)
    Fe = FeuilleLazare(cadre, (214, 208, 196), (512, 768))
    X, Y = Fe.x, Fe.y
    rng = np.random.RandomState(42)

    hall = Y <= Y_PORT + 0.8
    Fe.rgb[hall] = np.array([216.0, 210.0, 198.0])
    u_d, v_d = (X + 40.0) / 1.6, (Y + 6.0) / 0.8
    tx, ty = np.floor(u_d), np.floor(v_d)
    fu, fv = u_d - tx, v_d - ty
    h = np.sin(tx * 12.9898 + ty * 78.233) * 43758.5453
    h -= np.floor(h)
    Fe.rgb[hall] += ((h[hall] - 0.5) * 9.0)[..., None]
    joint = hall & ((fu < 0.045) | (fv < 0.065))
    Fe.rgb[joint] *= 0.91
    grain = rng.randint(-3, 4, (Fe.H, Fe.W, 1)).astype(np.float32)
    Fe.rgb[hall] += grain[hall]

    # Bandes architecturales structurant la circulation (axe central, grand escalier, pourtour trémies, quai transversal)
    bande = hall & (
        (np.abs(np.abs(X) - 7.0) < 0.42)
        | (np.abs(Y - Y_ESC1) < 0.45)
        | (np.abs(Y - Y_QUAI) < 0.60)
        | (np.abs(Y - 14.2) < 0.30)
        | (np.abs(Y - 26.4) < 0.30)
        | (np.abs(X) > X_HALL - 2.6)
    )
    Fe.rgb[bande] *= 0.84

    # Masque neutre (désactive le motif procédural diagonal `grand` de sol.ts)
    Fe.masque[:] = (0, 0, 255, 0)

    # Zone des voies : ballast gris-brun sombre
    voies = Y > Y_PORT + 0.8
    Fe.rgb[voies] = np.array([104.0, 100.0, 96.0]) + rng.randint(-10, 11, (voies.sum(), 1))

    # Ombres cuites : lumière douce sous la verrière, ombres des fermes, flaques de soleil chaud
    Fe.ombre[:] = 0.22
    sous_verr = (Y > Y_ESC1 - 0.5) & (Y < Y_QUAI - 0.5) & (np.abs(X) < X_HALL - 1.5)
    truss_sh = np.abs(((X + 2.5) % 5.0) - 2.5) < 0.48
    Fe.ombre[sous_verr] = np.where(truss_sh[sous_verr], 0.25, 0.03)
    for bx in (-PAS_BAIE, 0.0, PAS_BAIE):
        porte_sun = (Y > -5.0) & (Y < Y_ESC1 + 1.5) & (np.abs(X - bx - (Y * 0.18)) < 1.9)
        Fe.ombre[porte_sun] = 0.0
        Fe.rgb[porte_sun] *= np.array([1.05, 1.02, 0.96])
    quai = (Y >= Y_QUAI - 0.5) & (Y <= Y_PORT + 0.8)
    Fe.ombre[quai] = 0.28
    bord = (np.abs(X) > X_HALL - 2.4) & hall
    Fe.ombre[bord] = np.maximum(Fe.ombre[bord], 0.40)
    im_o = Image.fromarray((np.clip(Fe.ombre, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.0))
    Fe.ombre = np.asarray(im_o, np.float32) / 255.0
    return Fe


def _mailler_sol(Fe):
    """Vestibule bas (Z0), rampe du grand escalier (Z0→Z_HAUT), dalle Salle des pas perdus + quai transversal (Z_HAUT) et ballast (Z_VOIE)."""
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})

    def rect(x0, y0, x1, y1, z=Z0):
        if x1 - x0 < 0.05 or y1 - y0 < 0.05:
            return
        sol.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1), uv=[Fe.uv(x0, y0), Fe.uv(x1, y0), Fe.uv(x1, y1), Fe.uv(x0, y1)])

    # 1) Sas d'entrée et vestibule bas Cour de Rome (z = Z0 = 0,10 m)
    rect(-7.8, -4.2, 7.8, Y_ESC0, Z0)
    # Bas-côtés du vestibule (décoratifs sous les arcades latérales)
    rect(-X_HALL - 0.8, Y_SUD, -7.4, Y_ESC1, Z0)
    rect(7.4, Y_SUD, X_HALL + 0.8, Y_ESC1, Z0)

    # 2) Plan incliné sous le grand escalier & escalators (y = Y_ESC0..Y_ESC1, x = -7.4..+7.4)
    ny_r = -DZ_HAUT / math.hypot(Y_ESC1 - Y_ESC0, DZ_HAUT)
    nz_r = (Y_ESC1 - Y_ESC0) / math.hypot(Y_ESC1 - Y_ESC0, DZ_HAUT)
    sol.face(
        [(-7.4, Y_ESC0, Z0), (7.4, Y_ESC0, Z0), (7.4, Y_ESC1, Z_HAUT), (-7.4, Y_ESC1, Z_HAUT)],
        (0, ny_r, nz_r),
        uv=[Fe.uv(-7.4, Y_ESC0), Fe.uv(7.4, Y_ESC0), Fe.uv(7.4, Y_ESC1), Fe.uv(-7.4, Y_ESC1)],
    )

    # 3) Dalle haute Salle des pas perdus + Quai transversal (z = Z_HAUT = 3,70 m) percée des 2 trémies
    xs = [-X_HALL - 0.8, -22.0, -8.5, 8.5, 22.0, X_HALL + 0.8]
    ys = [Y_ESC1, 14.8, 25.8, Y_PORT + 0.6]
    trous = {(1, 1), (3, 1)}
    for j, (ya, yb) in enumerate(zip(ys, ys[1:])):
        for i, (xa, xb) in enumerate(zip(xs, xs[1:])):
            if (i, j) not in trous:
                rect(xa, ya, xb, yb, Z_HAUT)

    # 4) Fond des voies / ballast (z = Z_VOIE = 2,78 m)
    rect(-X_HALL - 1.5, Y_PORT + 0.4, X_HALL + 1.5, Y_FIN + 2.0, Z_VOIE)
    return sol


# ------------------------------------------------------------------ grand escalier Cour de Rome
def _grand_escalier(R, M, Mm, G, solides):
    """Grand escalier monumental Cour de Rome + 2 escalators inox montant de Z0 (0,10 m) à Z_HAUT (3,70 m)."""
    # 1) 20 marches en pierre claire (volée centrale x = -4,6..+4,6) avec nez de marche laiton discret
    n_marches = 20
    dy = (Y_ESC1 - Y_ESC0) / n_marches
    dz = DZ_HAUT / n_marches
    for k in range(n_marches):
        ya = Y_ESC0 + k * dy
        yb = ya + dy
        za = Z0 + k * dz
        zb = za + dz
        # Contremarche (face sud) et giron (dessus) — relief ≤ 0,18 m autour de la rampe
        R.plan([(-4.6, ya, za), (4.6, ya, za), (4.6, ya, zb), (-4.6, ya, zb)], PIERRE_OMBRE, (0, -1, 0))
        R.plan([(-4.6, ya, zb), (4.6, ya, zb), (4.6, yb, zb), (-4.6, yb, zb)], PIERRE_MARCHE, (0, 0, 1))
        # Filet nez de marche doré/sombre tous les bords
        R.plan([(-4.55, ya + 0.01, zb + 0.005), (4.55, ya + 0.01, zb + 0.005), (4.55, ya + 0.06, zb + 0.005), (-4.55, ya + 0.06, zb + 0.005)], (146, 134, 112), (0, 0, 1))

    # 2) Deux escalators latéraux inox (x = -6,85..-4,85 et +4,85..+6,85)
    for sg in (-1, 1):
        xa, xb = (sg * 4.85, sg * 6.85) if sg > 0 else (sg * 6.85, sg * 4.85)
        for k in range(n_marches):
            ya = Y_ESC0 + k * dy
            yb = ya + dy
            za = Z0 + k * dz
            zb = za + dz
            Mm.quad([(xa, ya, za), (xb, ya, za), (xb, ya, zb), (xa, ya, zb)], [(0, -1, 0)] * 4, (58, 62, 68), 0.25)
            Mm.quad([(xa, ya, zb), (xb, ya, zb), (xb, yb, zb), (xa, yb, zb)], [(0, 0, 1)] * 4, (74, 78, 84), 0.30)
            # Bande jaune de sécurité sur chaque marche d'escalator
            Mm.quad([(xa + 0.06, ya + 0.02, zb + 0.004), (xb - 0.06, ya + 0.02, zb + 0.004), (xb - 0.06, ya + 0.06, zb + 0.004), (xa + 0.06, ya + 0.06, zb + 0.004)], [(0, 0, 1)] * 4, JAUNE_QUAI, 0.15)
        # Limon inox + garde-corps vitré + main courante caoutchouc entre escalier central et escalator (x = sg * 4,72)
        xl = sg * 4.72
        _solid(solides, xl, (Y_ESC0 + Y_ESC1) / 2, 0.16, (Y_ESC1 - Y_ESC0) / 2 + 0.32, 'zone-borne', Z_HAUT + 1.1)
        for s_face in (-1, 1):
            xx = xl + s_face * 0.11
            Mm.quad([(xx, Y_ESC0, Z0), (xx, Y_ESC1, Z_HAUT), (xx, Y_ESC1, Z_HAUT + 0.42), (xx, Y_ESC0, Z0 + 0.42)], [(s_face, 0, 0)] * 4, INOX, 0.85)
        G.face([(xl, Y_ESC0, Z0 + 0.42), (xl, Y_ESC1, Z_HAUT + 0.42), (xl, Y_ESC1, Z_HAUT + 1.02), (xl, Y_ESC0, Z0 + 1.02)], (sg, 0, 0), uv=[(0, 0.05), (3, 0.05), (3, 0.45), (0, 0.45)])
        Mm.quad([(xl - 0.09, Y_ESC0, Z0 + 1.02), (xl + 0.09, Y_ESC0, Z0 + 1.02), (xl + 0.09, Y_ESC1, Z_HAUT + 1.02), (xl - 0.09, Y_ESC1, Z_HAUT + 1.02)], [(0, 0, 1)] * 4, CAOUTCHOUC, 0.1)
        # Potelet lumineux départ/arrivée d'escalator
        _m_barre(Mm, xl - 0.12, Y_ESC0 - 0.28, xl + 0.12, Y_ESC0 + 0.04, Z0, Z0 + 1.05, INOX, 0.85, 'hsnoe')
        _m_barre(Mm, xl - 0.12, Y_ESC1 - 0.04, xl + 0.12, Y_ESC1 + 0.28, Z_HAUT, Z_HAUT + 1.05, INOX, 0.85, 'hsnoe')

    # 3) Murs de soutènement et balustrades surplombant le vestibule Cour de Rome (|x| > 7,0, y = Y_ESC1)
    for sg in (-1, 1):
        xa, xb = (7.0, X_HALL) if sg > 0 else (-X_HALL, -7.0)
        # Mur pierre soutenant le plateau haut de Z0 à Z_HAUT
        _pane(M, [(xa, Y_ESC1, Z0), (xb, Y_ESC1, Z0), (xb, Y_ESC1, Z_HAUT), (xa, Y_ESC1, Z_HAUT)], (0, -1, 0), 0, 0, 512, 160)
        # Mur latéral fermant les joues du grand escalier (x = sg * 7,0, y = Y_ESC0..Y_ESC1)
        xj = sg * 7.05
        R.plan([(xj, Y_ESC0, Z0), (xj, Y_ESC1, Z0), (xj, Y_ESC1, Z_HAUT + 1.05), (xj, Y_ESC0, Z0 + 1.05)], PIERRE_CLAIRE, (-sg, 0, 0))
        Mm.quad([(xj - 0.08, Y_ESC0, Z0 + 1.05), (xj + 0.08, Y_ESC0, Z0 + 1.05), (xj + 0.08, Y_ESC1, Z_HAUT + 1.05), (xj - 0.08, Y_ESC1, Z_HAUT + 1.05)], [(0, 0, 1)] * 4, INOX, 0.85)
        # Garde-corps vitré au bord sud du plateau haut (y = Y_ESC1 + 0.05) surplombant le vestibule
        G.face([(xa, Y_ESC1 + 0.05, Z_HAUT + 0.08), (xb, Y_ESC1 + 0.05, Z_HAUT + 0.08), (xb, Y_ESC1 + 0.05, Z_HAUT + 1.04), (xa, Y_ESC1 + 0.05, Z_HAUT + 1.04)], (0, 1, 0), uv=[(0, 0.04), (6, 0.04), (6, 0.46), (0, 0.46)])
        _m_barre(Mm, xa, Y_ESC1, xb, Y_ESC1 + 0.10, Z_HAUT + 1.02, Z_HAUT + 1.10, INOX, 0.88, 'hsn')
        _m_barre(Mm, xa, Y_ESC1, xb, Y_ESC1 + 0.12, Z_HAUT, Z_HAUT + 0.10, ACIER, 0.5, 'hsn')
        # Corniche pierre sous le rebord du balcon
        R.bloc(xa, Y_ESC1 - 0.25, xb, Y_ESC1 + 0.05, Z_HAUT - 0.35, Z_HAUT, PIERRE_CLAIRE, 'bs')


# ------------------------------------------------------------------ géométrie de la gare
def _salle_des_pas_perdus(R, M, Mm, G, solides):
    """Mur sud percé des 15 travées (3 ouvertes), boutiques en vrai relief (0,38 m), mezzanines +1, kiosques détaillés, charpente Polonceau."""
    # --- 1) Mur sud (face intérieure des 15 travées) ---
    ouvertes = {6, 7, 8}
    x_start = -7.5 * PAS_BAIE
    for i in range(15):
        xc = x_start + (i + 0.5) * PAS_BAIE
        xl, xr = xc - PAS_BAIE / 2, xc + PAS_BAIE / 2
        bl, br = xc - BAIE_L / 2, xc + BAIE_L / 2
        _pane(M, [(xl, Y_SUD, Z0), (bl, Y_SUD, Z0), (bl, Y_SUD, 6.4), (xl, Y_SUD, 6.4)], (0, 1, 0), 0, 0, 128, 192)
        _pane(M, [(br, Y_SUD, Z0), (xr, Y_SUD, Z0), (xr, Y_SUD, 6.4), (br, Y_SUD, 6.4)], (0, 1, 0), 0, 0, 128, 192)
        _pane(M, [(bl, Y_SUD, BAIE_H), (br, Y_SUD, BAIE_H), (br, Y_SUD, 6.4), (bl, Y_SUD, 6.4)], (0, 1, 0), 0, 0, 128, 64)
        if i in ouvertes:
            for s, xb in ((-1, bl), (1, br)):
                R.plan([(xb, 0.0, Z0), (xb, Y_SUD, Z0), (xb, Y_SUD, BAIE_H), (xb, 0.0, BAIE_H)], PIERRE, (-s, 0, 0))
            R.plan([(bl, 0.0, BAIE_H), (br, 0.0, BAIE_H), (br, Y_SUD, BAIE_H), (bl, Y_SUD, BAIE_H)], PIERRE_OMBRE, (0, 0, -1))
            R.bloc(bl, Y_SUD - 0.14, br, Y_SUD, 3.32, 3.44, ACIER, 'hbno')
            _pane(G, [(bl, Y_SUD - 0.06, 3.44), (br, Y_SUD - 0.06, 3.44), (br, Y_SUD - 0.06, BAIE_H), (bl, Y_SUD - 0.06, BAIE_H)], (0, 1, 0), 0, 132, 256, 256, VERRE_W, VERRE_H)
            for xb in (bl + 0.06, br - 0.06):
                R.bloc(xb - 0.05, Y_SUD - 0.12, xb + 0.05, Y_SUD, Z0, 3.32, ACIER, 'oe')
        else:
            _pane(G, [(bl, Y_SUD - 0.08, Z0 + 0.1), (br, Y_SUD - 0.08, Z0 + 0.1), (br, Y_SUD - 0.08, BAIE_H), (bl, Y_SUD - 0.08, BAIE_H)], (0, 1, 0), 0, 132, 256, 256, VERRE_W, VERRE_H)
            for xb in (bl + 0.06, xc, br - 0.06):
                R.bloc(xb - 0.05, Y_SUD - 0.06, xb + 0.05, Y_SUD + 0.02, Z0, BAIE_H, ACIER, 'no')
            R.bloc(bl, Y_SUD - 0.06, br, Y_SUD + 0.02, 2.75, 2.86, ACIER, 'hn')
        # Étage galerie haut (z: 6.4..H_SUD = 16.1) : grandes baies cintrées vitrées + pilastres moulurés
        _pane(M, [(xl, Y_SUD, 6.4), (xr, Y_SUD, 6.4), (xr, Y_SUD, 8.2), (xl, Y_SUD, 8.2)], (0, 1, 0), 0, 0, 256, 64)
        _pane(M, [(xl, Y_SUD, 13.6), (xr, Y_SUD, 13.6), (xr, Y_SUD, H_SUD), (xl, Y_SUD, H_SUD)], (0, 1, 0), 0, 0, 256, 80)
        _pane(M, [(xl, Y_SUD, 8.2), (xc - 1.55, Y_SUD, 8.2), (xc - 1.55, Y_SUD, 13.6), (xl, Y_SUD, 13.6)], (0, 1, 0), 0, 0, 96, 152)
        _pane(M, [(xc + 1.55, Y_SUD, 8.2), (xr, Y_SUD, 8.2), (xr, Y_SUD, 13.6), (xc + 1.55, Y_SUD, 13.6)], (0, 1, 0), 0, 0, 96, 152)
        _pane(G, [(xc - 1.55, Y_SUD - 0.05, 8.2), (xc + 1.55, Y_SUD - 0.05, 8.2), (xc + 1.55, Y_SUD - 0.05, 13.6), (xc - 1.55, Y_SUD - 0.05, 13.6)], (0, 1, 0), 0, 0, 256, 128, VERRE_W, VERRE_H)
        R.bloc(xc - 0.05, Y_SUD - 0.02, xc + 0.05, Y_SUD + 0.06, 8.2, 13.6, ACIER, 'n')
        R.bloc(xc - 1.55, Y_SUD - 0.02, xc + 1.55, Y_SUD + 0.06, 10.8, 10.92, ACIER, 'hn')
        # Pilastre pierre avec base & chapiteau
        R.bloc(xl - 0.36, Y_SUD, xl + 0.36, Y_SUD + 0.30, 6.4, H_SUD, PIERRE_CLAIRE, 'noeh')
        R.bloc(xl - 0.46, Y_SUD, xl + 0.46, Y_SUD + 0.42, H_SUD - 0.85, H_SUD - 0.45, PIERRE_CLAIRE, 'hbnoe')
    R.bloc(-X_HALL - 0.5, Y_SUD, X_HALL + 0.5, Y_SUD + 0.56, 6.3, 6.78, PIERRE_CLAIRE, 'hbn')
    R.bloc(-X_HALL - 0.5, Y_SUD, X_HALL + 0.5, Y_SUD + 0.48, H_SUD - 0.55, H_SUD, PIERRE_CLAIRE, 'bn')
    for sx in (-PAS_BAIE / 2, PAS_BAIE / 2):
        _solid(solides, sx, 0.32, 0.76, 0.55, 'zone-mur', 6.0)
    for sg in (-1, 1):
        R.bloc(min(sg * 37.55, sg * (X_HALL + 1.0)), 0.0, max(sg * 37.55, sg * (X_HALL + 1.0)), Y_SUD, Z0, H_SUD, PIERRE, 'noeh')

    # --- 2) Murs est et ouest : boutiques en vrai relief (renfoncement 0,38 m), mezzanine +1 vitrée ---
    west_shops = [(11.4, 18.8, 0), (19.6, 27.0, 1), (27.8, 34.8, 2), (36.0, 43.2, 3)]
    east_shops = [(11.4, 18.8, 4), (19.6, 27.0, 5), (27.8, 34.8, 6), (36.0, 43.2, 7)]
    for side, shops in ((-1, west_shops), (1, east_shops)):
        xw = side * X_HALL
        nx = -side
        # Mur pierre de fond (reculé de 0,30 m au niveau boutiques pour créer les vraies alcôves)
        xw_fond = xw - nx * 0.30
        _pane(M, [(xw_fond, Y_SUD, Z0), (xw_fond, Y_QUAI, Z0), (xw_fond, Y_QUAI, H_SUD), (xw_fond, Y_SUD, H_SUD)], (nx, 0, 0), 0, 0, 512, 192)
        _pane(M, [(xw_fond, Y_QUAI, Z0), (xw_fond, Y_PORT + 0.8, Z0), (xw_fond, Y_PORT + 0.8, H_QUAI), (xw_fond, Y_QUAI, H_QUAI)], (nx, 0, 0), 0, 0, 256, 192)
        # Devantures commerciales en vrai relief : fond reculé + vitre avant + encadrement saillant + pilastres pierre
        for y0, y1, idx in shops:
            rx0, ry0, rx1, ry1 = SHOP_RECTS[idx]
            z_b0, z_b1 = Z_HAUT, Z_HAUT + 4.85
            # Fond de vitrine reculé de 0,38 m
            _pane(M, [(xw_fond + nx * 0.04, y0 + 0.15, z_b0), (xw_fond + nx * 0.04, y1 - 0.15, z_b0), (xw_fond + nx * 0.04, y1 - 0.15, z_b1), (xw_fond + nx * 0.04, y0 + 0.15, z_b1)], (nx, 0, 0), rx0, ry0, rx1, ry1)
            # Plafond et joues de l'alcôve (profondeur 0,38 m)
            R.bloc(min(xw_fond, xw), y0 - 0.24, max(xw_fond, xw) + (0.14 if side < 0 else 0), y0 + 0.18, z_b0, z_b1 + 0.35, PIERRE_CLAIRE, 'ns' + ('e' if nx > 0 else 'o'))
            R.bloc(min(xw_fond, xw), y1 - 0.18, max(xw_fond, xw) + (0.14 if side < 0 else 0), y1 + 0.24, z_b0, z_b1 + 0.35, PIERRE_CLAIRE, 'ns' + ('e' if nx > 0 else 'o'))
            # Bandeau/corniche acier saillant de 0,16 m au-dessus de la boutique
            R.bloc(min(xw_fond, xw + nx * 0.16), y0 - 0.22, max(xw_fond, xw + nx * 0.16), y1 + 0.22, z_b1, z_b1 + 0.36, ACIER, 'hbns' + ('e' if nx > 0 else 'o'))
            # Soubassement granit & comptoir intérieur en relief
            R.bloc(min(xw_fond, xw - nx * 0.06), y0 + 0.18, max(xw_fond, xw - nx * 0.06), y1 - 0.18, z_b0, z_b0 + 0.42, (62, 58, 54), 'h' + ('e' if nx > 0 else 'o'))
            # Glace avant sur `z-verre` (double plan vitré devant l'alcôve)
            _pane(G, [(xw - nx * 0.04, y0 + 0.18, z_b0 + 0.42), (xw - nx * 0.04, y1 - 0.18, z_b0 + 0.42), (xw - nx * 0.04, y1 - 0.18, z_b1 - 1.15), (xw - nx * 0.04, y0 + 0.18, z_b1 - 1.15)], (nx, 0, 0), 0, 132, 256, 256, VERRE_W, VERRE_H)
            # Fines huisseries métalliques verticales
            for frac in (0.33, 0.67):
                ym_h = y0 + (y1 - y0) * frac
                _m_barre(Mm, xw - nx * 0.08, ym_h - 0.04, xw, ym_h + 0.04, z_b0 + 0.42, z_b1 - 1.15, ACIER, 0.5, 'ns' + ('e' if nx > 0 else 'o'))
        # Mezzanine niveau +1 (coursive vitrée de y = Y_ESC1 à Y_QUAI, z = Z_HAUT + 5,4..5,85)
        xm = xw + nx * 3.1
        zm = Z_HAUT + 5.45
        R.bloc(min(xw_fond, xm), Y_ESC1, max(xw_fond, xm), Y_QUAI, zm, zm + 0.42, PIERRE_CLAIRE, 'hbsn' + ('e' if nx > 0 else 'o'))
        _pane(G, [(xm, Y_ESC1 + 0.3, zm + 0.42), (xm, Y_QUAI - 0.3, zm + 0.42), (xm, Y_QUAI - 0.3, zm + 1.52), (xm, Y_ESC1 + 0.3, zm + 1.52)], (nx, 0, 0), 0, 132, 256, 256, VERRE_W, VERRE_H)
        Mm.barre(xm - 0.06, Y_ESC1 + 0.3, xm + 0.06, Y_QUAI - 0.3, zm + 1.50, zm + 1.58, INOX, 0.85, 'hsn' + ('e' if nx > 0 else 'o'))
        # Potelets fins de garde-corps mezzanine
        for py_m in np.arange(Y_ESC1 + 1.5, Y_QUAI - 0.5, 3.2):
            _m_barre(Mm, xm - 0.04, py_m - 0.04, xm + 0.04, py_m + 0.04, zm + 0.42, zm + 1.50, ACIER_CLAIR, 0.6, 'snoe')
        # Boutiques niveau +1
        for k in range(3):
            ya, yb = 11.4 + k * 6.8, 17.4 + k * 6.8
            rx0, ry0, rx1, ry1 = SHOP_RECTS[k + (4 if side > 0 else 0)]
            _pane(M, [(xw_fond + nx * 0.08, ya, zm + 0.42), (xw_fond + nx * 0.08, yb, zm + 0.42), (xw_fond + nx * 0.08, yb, zm + 4.6), (xw_fond + nx * 0.08, ya, zm + 4.6)], (nx, 0, 0), rx0, ry0, rx1, ry1)
        # Bandeaux lumineux sous mezzanine
        for k in range(4):
            ya = 12.0 + k * 5.2
            _m_barre(Mm, min(xw, xm - nx * 0.6), ya, max(xw, xm - nx * 0.6), ya + 2.4, zm - 0.06, zm, (255, 244, 214), 2.2, 'b')
        # Tympan est/ouest triangulaire vitré sous la verrière Polonceau
        R.plan([(xw_fond, Y_SUD, H_SUD), (xw_fond, Y_QUAI, H_SUD), (xw_fond, (Y_SUD + Y_QUAI) / 2, H_FAITE)], PIERRE_CLAIRE, (nx, 0, 0))
        _pane(G, [(xw_fond + nx * 0.14, Y_SUD + 2.5, H_SUD + 0.4), (xw_fond + nx * 0.14, Y_QUAI - 2.5, H_SUD + 0.4), (xw_fond + nx * 0.14, (Y_SUD + Y_QUAI) / 2, H_FAITE - 0.6)], (nx, 0, 0), 0, 0, 256, 128, VERRE_W, VERRE_H)

    # --- 3) Deux kiosques détaillés adossés aux flancs de la nef (évite tout passage étroit derrière) ---
    kiosque_pos = [(-32.3, 20.3, 0, 1), (32.3, 20.3, 2, 3)]
    for kx, ky, tex_f, tex_b in kiosque_pos:
        hw, hh, hk = 2.25, 2.20, 3.45
        _solid(solides, kx, ky, hw + 0.14, hh + 0.14, 'zone-kiosque', Z_HAUT + hk + 0.3)
        # Socle granit + comptoir saillant
        R.bloc(kx - hw - 0.10, ky - hh - 0.10, kx + hw + 0.10, ky + hh + 0.10, Z_HAUT, Z_HAUT + 0.18, PIERRE_OMBRE, 'hsnoe')
        R.bloc(kx - hw - 0.14, ky - hh - 0.14, kx + hw + 0.14, ky + hh + 0.14, Z_HAUT + 0.96, Z_HAUT + 1.04, BOIS_BANC, 'hbsnoe')
        # Poteaux d'angle acier sombre
        for sx in (-hw, hw):
            for sy in (-hh, hh):
                _m_barre(Mm, kx + sx - 0.11, ky + sy - 0.11, kx + sx + 0.11, ky + sy + 0.11, Z_HAUT, Z_HAUT + hk - 0.35, ACIER, 0.5, 'snoe')
        # Auvent / bandeau acier débordant + soffite lumineux chaud
        R.bloc(kx - hw - 0.42, ky - hh - 0.42, kx + hw + 0.42, ky + hh + 0.42, Z_HAUT + hk - 0.38, Z_HAUT + hk, ACIER, 'hbsnoe')
        R.bloc(kx - hw - 0.46, ky - hh - 0.46, kx + hw + 0.46, ky + hh + 0.46, Z_HAUT + hk - 0.08, Z_HAUT + hk + 0.02, OR, 'snoe')
        _m_barre(Mm, kx - hw - 0.25, ky - hh - 0.25, kx + hw + 0.25, ky + hh + 0.25, Z_HAUT + hk - 0.42, Z_HAUT + hk - 0.38, (255, 246, 214), 2.2, 'b')
        # 4 faces texturées
        kf, kb = KIOSQUE_RECTS[tex_f], KIOSQUE_RECTS[tex_b]
        z_top = Z_HAUT + hk - 0.38
        _pane(M, [(kx - hw, ky - hh, Z_HAUT + 0.18), (kx + hw, ky - hh, Z_HAUT + 0.18), (kx + hw, ky - hh, z_top), (kx - hw, ky - hh, z_top)], (0, -1, 0), *kf)
        _pane(M, [(kx + hw, ky + hh, Z_HAUT + 0.18), (kx - hw, ky + hh, Z_HAUT + 0.18), (kx - hw, ky + hh, z_top), (kx + hw, ky + hh, z_top)], (0, 1, 0), *kb)
        _pane(M, [(kx - hw, ky + hh, Z_HAUT + 0.18), (kx - hw, ky - hh, Z_HAUT + 0.18), (kx - hw, ky - hh, z_top), (kx - hw, ky + hh, z_top)], (-1, 0, 0), *kb)
        _pane(M, [(kx + hw, ky - hh, Z_HAUT + 0.18), (kx + hw, ky + hh, Z_HAUT + 0.18), (kx + hw, ky + hh, z_top), (kx + hw, ky - hh, z_top)], (1, 0, 0), *kf)

    # --- 4) Charpente métallique Polonceau restaurée + Grande verrière zénithale ---
    ym = (Y_SUD + Y_QUAI) / 2
    def _barre_diag(p0, p1, e, c):
        dx, dy, dz = p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]
        L = math.sqrt(dx * dx + dy * dy + dz * dz) or 1.0
        ny, nz = -dz / L * e, dy / L * e
        for s in (-1, 1):
            R.plan([(p0[0] + s * e, p0[1] - ny, p0[2] - nz), (p0[0] + s * e, p0[1] + ny, p0[2] + nz),
                    (p1[0] + s * e, p1[1] + ny, p1[2] + nz), (p1[0] + s * e, p1[1] - ny, p1[2] - nz)], c, (s, 0, 0))
        R.plan([(p0[0] - e, p0[1] - ny, p0[2] - nz), (p0[0] + e, p0[1] - ny, p0[2] - nz),
                (p1[0] + e, p1[1] - ny, p1[2] - nz), (p1[0] - e, p1[1] - ny, p1[2] - nz)], c, (0, -ny, -nz))

    xs_fermes = [x_start + i * PAS_BAIE for i in range(1, 15)]
    for x in xs_fermes:
        a, b, c = (x, Y_SUD, H_SUD), (x, Y_QUAI, H_SUD), (x, ym, H_FAITE)
        _barre_diag(a, c, 0.22, ACIER)
        _barre_diag(b, c, 0.22, ACIER)
        ml = (x, (Y_SUD + ym) / 2, (H_SUD + H_FAITE) / 2)
        mr = (x, (Y_QUAI + ym) / 2, (H_SUD + H_FAITE) / 2)
        pl = (x, ml[1] + 1.5, ml[2] - 2.8)
        pr = (x, mr[1] - 1.5, mr[2] - 2.8)
        mc = (x, ym, H_SUD + 1.8)
        _barre_diag(ml, pl, 0.13, ACIER)
        _barre_diag(mr, pr, 0.13, ACIER)
        for u, v in ((a, pl), (pl, c), (b, pr), (pr, c), (pl, mc), (pr, mc)):
            _barre_diag(u, v, 0.08, ACIER_CLAIR)
        _barre_diag(c, mc, 0.10, ACIER)
    for t in (0.0, 0.35, 0.7, 1.0):
        z = H_SUD + (H_FAITE - H_SUD) * t
        for y in ({Y_SUD + (ym - Y_SUD) * t, Y_QUAI - (Y_QUAI - ym) * t}):
            R.bloc(-X_HALL, y - 0.10, X_HALL, y + 0.10, z - 0.15, z + 0.06, ACIER, 'bns')
    for y0, n in ((Y_SUD, (0, 0.45, -0.89)), (Y_QUAI, (0, -0.45, -0.89))):
        pts = [(-X_HALL, y0, H_SUD + 0.25), (X_HALL, y0, H_SUD + 0.25), (X_HALL, ym, H_FAITE + 0.25), (-X_HALL, ym, H_FAITE + 0.25)]
        G.face(pts, n, uv=[(0, 0.52), (10, 0.52), (10, 0.98), (0, 0.98)])


def _tremies(R, Mm, G, M, solides):
    """Deux puits de lumière vers le niveau -1 (métro / galerie basse) en contrebas de Z_HAUT."""
    for x0, y0, x1, y1 in TREMIES:
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        hw, hh = (x1 - x0) / 2, (y1 - y0) / 2
        _solid(solides, cx, cy, hw, hh, 'zone-pavillon', Z_HAUT + 1.15)
        R.plan([(x0, y0, FOND_TREMIE), (x1, y0, FOND_TREMIE), (x1, y1, FOND_TREMIE), (x0, y1, FOND_TREMIE)], (188, 184, 174), (0, 0, 1))
        for k in range(1, 4):
            yk = y0 + (y1 - y0) * k / 4
            R.plan([(x0, yk - 0.12, FOND_TREMIE + 0.02), (x1, yk - 0.12, FOND_TREMIE + 0.02), (x1, yk + 0.12, FOND_TREMIE + 0.02), (x0, yk + 0.12, FOND_TREMIE + 0.02)], (146, 142, 134), (0, 0, 1))
        for k_side, (p0, p1, n) in enumerate((((x0, y0), (x1, y0), (0, 1, 0)), ((x1, y1), (x0, y1), (0, -1, 0)), ((x0, y1), (x0, y0), (1, 0, 0)), ((x1, y0), (x1, y1), (-1, 0, 0)))):
            R.plan([(*p0, Z_HAUT - 0.55), (*p1, Z_HAUT - 0.55), (*p1, Z_HAUT), (*p0, Z_HAUT)], (158, 156, 152), n)
            if k_side in (0, 1):
                _pane(M, [(*p0, Z_HAUT - 1.35), (*p1, Z_HAUT - 1.35), (*p1, Z_HAUT - 0.55), (*p0, Z_HAUT - 0.55)], n, 0, 672, 512, 736)
                z_top_shop = Z_HAUT - 1.35
            else:
                z_top_shop = Z_HAUT - 0.55
            idx = (4 if cx < 0 else 1) if k_side % 2 == 0 else (5 if cx < 0 else 2)
            _pane(M, [(*p0, FOND_TREMIE), (*p1, FOND_TREMIE), (*p1, z_top_shop), (*p0, z_top_shop)], n, *SHOP_RECTS[idx])
        for px in (x0 + 0.18, x1 - 0.18):
            for py in (y0 + 0.18, y1 - 0.18):
                _m_barre(Mm, px - 0.22, py - 0.22, px + 0.22, py + 0.22, FOND_TREMIE, Z_HAUT + 1.1, ACIER, 0.45, 'snoe')
        for (ax, ay), (bx, by), n in (((x0, y0), (x1, y0), (0, -1, 0)), ((x0, y1), (x1, y1), (0, 1, 0)), ((x0, y0), (x0, y1), (-1, 0, 0)), ((x1, y0), (x1, y1), (1, 0, 0))):
            G.face([(ax, ay, Z_HAUT + 0.08), (bx, by, Z_HAUT + 0.08), (bx, by, Z_HAUT + 1.02), (ax, ay, Z_HAUT + 1.02)], n, uv=[(0, 0.04), (3, 0.04), (3, 0.46), (0, 0.46)])
            _m_barre(Mm, min(ax, bx) - 0.05, min(ay, by) - 0.05, max(ax, bx) + 0.05, max(ay, by) + 0.05, Z_HAUT + 1.0, Z_HAUT + 1.08, INOX, 0.88, 'hsnoe')
            _m_barre(Mm, min(ax, bx) - 0.07, min(ay, by) - 0.07, max(ax, bx) + 0.07, max(ay, by) + 0.07, Z_HAUT, Z_HAUT + 0.10, ACIER, 0.5, 'hsnoe')
        for off, sens in ((-2.4, 1), (2.4, -1)):
            ex0, ex1 = cx + off - 0.68, cx + off + 0.68
            ey_haut = y0 + 0.6 if sens > 0 else y1 - 0.6
            ey_bas = y1 - 0.8 if sens > 0 else y0 + 0.8
            for k in range(12):
                t0, t1 = k / 12, (k + 1) / 12
                ya, yb = ey_haut + (ey_bas - ey_haut) * t0, ey_haut + (ey_bas - ey_haut) * t1
                za = Z_HAUT - (Z_HAUT - FOND_TREMIE) * t0
                Mm.quad([(ex0, ya, za), (ex1, ya, za), (ex1, yb, za), (ex0, yb, za)], [(0, 0, 1)] * 4, (64, 68, 72), 0.2)
            for sx in (ex0 - 0.12, ex1):
                Mm.quad([(sx, ey_haut, Z_HAUT), (sx, ey_bas, FOND_TREMIE), (sx, ey_bas, FOND_TREMIE + 1.0), (sx, ey_haut, Z_HAUT + 1.0)], [(1, 0, 0)] * 4, INOX, 0.85)
                Mm.quad([(sx + 0.12, ey_haut, Z_HAUT), (sx + 0.12, ey_bas, FOND_TREMIE), (sx + 0.12, ey_bas, FOND_TREMIE + 1.0), (sx + 0.12, ey_haut, Z_HAUT + 1.0)], [(-1, 0, 0)] * 4, INOX, 0.85)
                Mm.quad([(sx - 0.02, ey_haut, Z_HAUT + 0.96), (sx + 0.14, ey_haut, Z_HAUT + 0.96), (sx + 0.14, ey_bas, FOND_TREMIE + 0.96), (sx - 0.02, ey_bas, FOND_TREMIE + 0.96)], [(0, 0, 1)] * 4, CAOUTCHOUC, 0.08)


def _banc(R, Mm, solides, mobilier, rl, bx, by, orient='x'):
    """Banc d'attente en lattes de bois + piètement acier, jouable via assis.ts."""
    if orient == 'x':
        hw, hh = 1.65, 0.36
        _solid(solides, bx, by, hw, hh + 0.08, 'zone-banc', Z_HAUT + 0.92)
        R.bloc(bx - hw, by - 0.32, bx + hw, by + 0.32, Z_HAUT + 0.42, Z_HAUT + 0.48, BOIS_BANC, 'hbsnoe')
        R.bloc(bx - hw, by + 0.24, bx + hw, by + 0.32, Z_HAUT + 0.56, Z_HAUT + 0.88, BOIS_BANC, 'hbsnoe')
        for lx in (bx - hw + 0.22, bx, bx + hw - 0.22):
            _m_barre(Mm, lx - 0.06, by - 0.26, lx + 0.06, by + 0.28, Z_HAUT, Z_HAUT + 0.42, ACIER, 0.55, 'snoe')
        cap = rl.a + math.pi / 2
    else:
        hw, hh = 0.36, 1.50
        _solid(solides, bx, by, hw + 0.08, hh, 'zone-banc', Z_HAUT + 0.92)
        R.bloc(bx - 0.32, by - hh, bx + 0.32, by + hh, Z_HAUT + 0.42, Z_HAUT + 0.48, BOIS_BANC, 'hbsnoe')
        R.bloc(bx - 0.05, by - hh, bx + 0.05, by + hh, Z_HAUT + 0.56, Z_HAUT + 0.88, BOIS_BANC, 'hbsnoe')
        for ly in (by - hh + 0.22, by, by + hh - 0.22):
            _m_barre(Mm, bx - 0.26, ly - 0.06, bx + 0.26, ly + 0.06, Z_HAUT, Z_HAUT + 0.42, ACIER, 0.55, 'snoe')
        cap = rl.a
    wx, wy = rl.jeu(bx, by)
    mobilier.append(['banc', round(wx, 2), round(wy, 2), round(cap, 3)])


def _quai_transversal(R, M, Mm, G, solides, mobilier, rl):
    """Poutre portique, plafond lumineux, grande horloge centrale, tableaux de départs, piano, bancs, bornes et portiques ouverts vers quais 1–6."""
    R.bloc(-X_HALL - 0.5, Y_QUAI - 0.36, X_HALL + 0.5, Y_QUAI + 0.36, H_QUAI - 0.38, H_QUAI + 1.55, ACIER, 'bsn')
    _pane(G, [(-X_HALL, Y_QUAI - 0.1, H_QUAI + 1.55), (X_HALL, Y_QUAI - 0.1, H_QUAI + 1.55), (0, Y_QUAI - 0.1, H_FAITE)], (0, -1, 0), 0, 0, 256, 128, VERRE_W, VERRE_H)

    _pane(M, [(-X_HALL, Y_QUAI, H_QUAI), (X_HALL, Y_QUAI, H_QUAI), (X_HALL, Y_PORT + 1.4, H_QUAI), (-X_HALL, Y_PORT + 1.4, H_QUAI)], (0, 0, -1), 512, 0, 1024, 192)
    for y in (36.2, 40.6, Y_PORT + 0.4):
        R.bloc(-X_HALL, y - 0.18, X_HALL, y + 0.18, H_QUAI - 0.38, H_QUAI, ACIER_CLAIR, 'bsn')
    for y in (34.0, 38.4, 42.8):
        for x in (-24, -12, 0, 12, 24):
            _m_barre(Mm, x - 3.6, y - 0.22, x + 3.6, y + 0.22, H_QUAI - 0.08, H_QUAI - 0.02, (255, 248, 228), 2.8, 'b')

    # Poteaux du portique quai transversal (avec socles pierre moulurés)
    for px in (-24.0, -12.0, 12.0, 24.0):
        _m_barre(Mm, px - 0.30, Y_QUAI - 0.30, px + 0.30, Y_QUAI + 0.30, Z_HAUT, H_QUAI - 0.35, ACIER, 0.45, 'snoe')
        _m_barre(Mm, px - 0.44, Y_QUAI - 0.44, px + 0.44, Y_QUAI + 0.44, Z_HAUT, Z_HAUT + 0.40, PIERRE_OMBRE, 0.0, 'hsnoe')
        _solid(solides, px, Y_QUAI, 0.48, 0.48, 'zone-borne', H_QUAI)

    # Grande horloge monumentale ronde double face (16 pans, axe central entièrement dégagé depuis le grand escalier)
    hx, hy, hz, hr = 0.0, Y_QUAI + 0.2, Z_HAUT + 7.2, 1.62
    for sx in (-0.36, 0.36):
        _m_barre(Mm, hx + sx - 0.05, hy - 0.05, hx + sx + 0.05, hy + 0.05, hz + hr - 0.08, H_QUAI - 0.35, ACIER_CLAIR, 0.65, 'snoe')
    N_SEG = 16
    r_out, dy_c = hr + 0.09, 0.26
    for k in range(N_SEG):
        a0, a1 = 2.0 * math.pi * k / N_SEG, 2.0 * math.pi * (k + 1) / N_SEG
        am = 0.5 * (a0 + a1)
        x0_c, z0_c = hx + math.cos(a0) * r_out, hz + math.sin(a0) * r_out
        x1_c, z1_c = hx + math.cos(a1) * r_out, hz + math.sin(a1) * r_out
        nx_c, nz_c = math.cos(am), math.sin(am)
        Mm.quad([(x0_c, hy - dy_c, z0_c), (x1_c, hy - dy_c, z1_c), (x1_c, hy + dy_c, z1_c), (x0_c, hy + dy_c, z0_c)], [(nx_c, 0, nz_c)] * 4, (74, 82, 92), 0.7)
    ccx, ccy = (CLOCK_RECT[0] + CLOCK_RECT[2]) / 2.0, (CLOCK_RECT[1] + CLOCK_RECT[3]) / 2.0
    cr_px = 109.0
    for sy, ny in ((hy - dy_c - 0.01, -1), (hy + dy_c + 0.01, 1)):
        for k in range(N_SEG):
            a0, a1 = 2.0 * math.pi * k / N_SEG, 2.0 * math.pi * (k + 1) / N_SEG
            p0 = (hx + math.cos(a0) * r_out, sy, hz + math.sin(a0) * r_out)
            p1 = (hx + math.cos(a1) * r_out, sy, hz + math.sin(a1) * r_out)
            pc = (hx, sy, hz)
            def _cuv(ang):
                return ((ccx + math.cos(ang) * cr_px * (-ny)) / ATLAS_W, 1.0 - (ccy - math.sin(ang) * cr_px) / ATLAS_H)
            _quad(M, [pc, p0, p1], (0, ny, 0), ((ccx / ATLAS_W, 1.0 - ccy / ATLAS_H), _cuv(a0), _cuv(a1)))

    # Grands tableaux de départs suspendus
    for px in (-13.5, 13.5):
        bw, bh, bz, by = 4.1, 1.54, Z_HAUT + 4.9, 36.2
        for sx in (-bw + 0.6, bw - 0.6):
            _m_barre(Mm, px + sx - 0.04, by - 0.04, px + sx + 0.04, by + 0.04, bz + bh, H_QUAI - 0.35, ACIER_CLAIR, 0.65, 'snoe')
        R.bloc(px - bw - 0.09, by - 0.18, px + bw + 0.09, by + 0.18, bz - bh - 0.09, bz + bh + 0.09, (34, 42, 54), 'hboe')
        _pane(M, [(px - bw, by - 0.19, bz - bh), (px + bw, by - 0.19, bz - bh), (px + bw, by - 0.19, bz + bh), (px - bw, by - 0.19, bz + bh)], (0, -1, 0), *DEPART_RECT, pad=2)
        _pane(M, [(px + bw, by + 0.19, bz - bh), (px - bw, by + 0.19, bz - bh), (px - bw, by + 0.19, bz + bh), (px + bw, by + 0.19, bz + bh)], (0, 1, 0), *DEPART_RECT, pad=2)

    # Signalétique directionnelle suspendue
    for px, py, s_idx in ((-16.5, Y_QUAI, 0), (16.5, Y_QUAI, 1), (-28.5, 27.0, 3)):
        sw, sh, sz = 2.6, 0.58, Z_HAUT + 4.7
        for sx in (-sw + 0.5, sw - 0.5):
            _m_barre(Mm, px + sx - 0.03, py - 0.03, px + sx + 0.03, py + 0.03, sz + sh, H_QUAI - 0.35 if py >= Y_QUAI else Z_HAUT + 8.6, ACIER_CLAIR, 0.65, 'snoe')
        R.bloc(px - sw, py - 0.08, px + sw, py + 0.08, sz - sh, sz + sh, (42, 50, 60), 'hboe')
        _pane(M, [(px - sw, py - 0.09, sz - sh), (px + sw, py - 0.09, sz - sh), (px + sw, py - 0.09, sz + sh), (px - sw, py - 0.09, sz + sh)], (0, -1, 0), *SIGN_RECTS[s_idx], pad=2)
        _pane(M, [(px + sw, py + 0.09, sz - sh), (px - sw, py + 0.09, sz - sh), (px - sw, py + 0.09, sz + sh), (px + sw, py + 0.09, sz + sh)], (0, 1, 0), *SIGN_RECTS[s_idx], pad=2)

    # Panneau SORTIE COUR DE ROME face nord (visible en sortant vers l'escalier)
    sw_e, sh_e, sz_e, sy_e = 3.1, 0.66, 6.2, Y_SUD + 0.54
    R.bloc(-sw_e - 0.06, sy_e - 0.16, sw_e + 0.06, sy_e + 0.06, sz_e - sh_e - 0.06, sz_e + sh_e + 0.06, (34, 40, 48), 'hbsoe')
    _pane(M, [(sw_e, sy_e + 0.07, sz_e - sh_e), (-sw_e, sy_e + 0.07, sz_e - sh_e), (-sw_e, sy_e + 0.07, sz_e + sh_e), (sw_e, sy_e + 0.07, sz_e + sh_e)], (0, 1, 0), *SIGN_RECTS[2], pad=2)

    # Bancs d'attente (salle des pas perdus + quai transversal)
    for bx, by in ((-26.0, 29.0), (26.0, 29.0), (-25.0, 39.0), (-8.0, 39.5), (8.0, 39.5), (25.0, 39.0)):
        _banc(R, Mm, solides, mobilier, rl, bx, by, 'x')

    # Piano droit public + tabouret
    px, py = 30.8, 35.8
    _solid(solides, px, py, 0.82, 0.48, 'zone-pavillon', Z_HAUT + 1.35)
    R.bloc(px - 0.78, py - 0.38, px + 0.78, py + 0.38, Z_HAUT, Z_HAUT + 1.24, (34, 30, 30), 'hsnoe')
    R.bloc(px - 0.74, py - 0.52, px + 0.74, py - 0.34, Z_HAUT + 0.68, Z_HAUT + 0.76, (34, 30, 30), 'hsnoe')
    R.bloc(px - 0.66, py - 0.51, px + 0.66, py - 0.36, Z_HAUT + 0.76, Z_HAUT + 0.79, (244, 242, 236), 'hsn')
    R.bloc(px - 0.24, py - 0.92, px + 0.24, py - 0.66, Z_HAUT, Z_HAUT + 0.48, BOIS_SOMBRE, 'hsnoe')
    _solid(solides, px, py - 0.79, 0.26, 0.16, 'zone-banc', Z_HAUT + 0.5)

    # Bornes libre-service billetterie contre les flancs du quai transversal
    for sx in (-1, 1):
        for ky in (36.8, 38.8, 40.8):
            kx = sx * (X_HALL - 0.85)
            _solid(solides, kx, ky, 0.42, 0.52, 'zone-borne', Z_HAUT + 1.9)
            R.bloc(kx - 0.38, ky - 0.46, kx + 0.38, ky + 0.46, Z_HAUT, Z_HAUT + 1.85, (38, 66, 114), 'hsnoe')
            _m_barre(Mm, kx - sx * 0.39, ky - 0.32, kx - sx * 0.36, ky + 0.32, Z_HAUT + 1.0, Z_HAUT + 1.56, (176, 214, 244), 3.0, 'eo')

    # --- Ligne de portiques automatiques (y = Y_PORT) : 3 passages ouverts devant les quais 1-2, 3-4, 5-6 ---
    def _dans_passage(x):
        return any(abs(x - qx) < 2.15 for qx in QUAIS_MARCHABLES)

    for x in np.arange(-X_HALL + 0.9, X_HALL - 0.6, 1.35):
        if _dans_passage(x):
            continue
        _m_barre(Mm, x - 0.14, Y_PORT - 0.55, x + 0.14, Y_PORT + 0.55, Z_HAUT, Z_HAUT + 0.96, INOX, 0.85, 'hsnoe')
        _m_barre(Mm, x - 0.15, Y_PORT - 0.56, x + 0.15, Y_PORT - 0.48, Z_HAUT + 0.82, Z_HAUT + 0.92, (46, 218, 118), 2.5, 's')
        if x + 1.35 < X_HALL - 0.6 and not _dans_passage(x + 1.35):
            G.face([(x + 0.16, Y_PORT, Z_HAUT + 0.18), (x + 1.19, Y_PORT, Z_HAUT + 0.18), (x + 1.19, Y_PORT, Z_HAUT + 0.88), (x + 0.16, Y_PORT, Z_HAUT + 0.88)], (0, -1, 0), uv=[(0, 0.05), (0.6, 0.05), (0.6, 0.45), (0, 0.45)])

    # Portiques d'entrée lumineux au-dessus de chacun des 3 passages ouverts vers les quais
    for qx in QUAIS_MARCHABLES:
        for sx in (-2.28, 2.28):
            _m_barre(Mm, qx + sx - 0.14, Y_PORT - 0.55, qx + sx + 0.14, Y_PORT + 0.55, Z_HAUT, Z_HAUT + 0.98, INOX, 0.85, 'hsnoe')
            _m_barre(Mm, qx + sx - 0.15, Y_PORT - 0.56, qx + sx + 0.15, Y_PORT - 0.48, Z_HAUT + 0.82, Z_HAUT + 0.94, (46, 224, 122), 2.8, 's')
        # Écran d'accès de quai suspendu au-dessus du passage
        ew, eh, ez = 1.65, 0.65, Z_HAUT + 3.65
        for sx in (-1.2, 1.2):
            _m_barre(Mm, qx + sx - 0.03, Y_PORT - 0.03, qx + sx + 0.03, Y_PORT + 0.03, ez + eh, H_QUAI - 0.35, ACIER_CLAIR, 0.65, 'snoe')
        R.bloc(qx - ew - 0.06, Y_PORT - 0.12, qx + ew + 0.06, Y_PORT + 0.12, ez - eh - 0.06, ez + eh + 0.06, (28, 36, 48), 'hboe')
        _pane(M, [(qx - ew, Y_PORT - 0.13, ez - eh), (qx + ew, Y_PORT - 0.13, ez - eh), (qx + ew, Y_PORT - 0.13, ez + eh), (qx - ew, Y_PORT - 0.13, ez + eh)], (0, -1, 0), *QUAI_ECRAN_RECT, pad=2)
        _pane(M, [(qx + ew, Y_PORT + 0.13, ez - eh), (qx - ew, Y_PORT + 0.13, ez - eh), (qx - ew, Y_PORT + 0.13, ez + eh), (qx + ew, Y_PORT + 0.13, ez + eh)], (0, 1, 0), *QUAI_ECRAN_RECT, pad=2)


def _rame(R, Mm, x_voie, y0, longueur, livree):
    """Rame banlieue moderne inspirée Z 50000 (originale, sans marque ni logo) : plancher aligné à Z_HAUT, bogies sur rails Z_VOIE."""
    hw = 1.48
    z_rail = Z_VOIE + 0.14
    z_plancher = Z_HAUT + 0.04
    z_bande = Z_HAUT + 0.72
    z_toit = Z_HAUT + 2.86
    c_haut, c_bande = livree
    y1 = y0 + longueur

    # Bogies / bas de caisse sombres posés sur les rails
    R.bloc(x_voie - hw + 0.18, y0 + 0.5, x_voie + hw - 0.18, y1 - 0.5, z_rail, z_plancher, (42, 45, 50), 'oe')
    # Carrosserie principale (3 voitures avec soufflets noirs d'intercirculation)
    n_voit = 3
    l_voit = (longueur - 0.8 * (n_voit - 1)) / n_voit
    for k in range(n_voit):
        ya = y0 + k * (l_voit + 0.8)
        yb = ya + l_voit
        _m_barre(Mm, x_voie - hw, ya, x_voie + hw, yb, z_plancher, z_toit, c_haut, 0.36, 'hsoe')
        _m_barre(Mm, x_voie - hw - 0.02, ya + 0.15, x_voie + hw + 0.02, yb - 0.15, z_bande, z_bande + 0.44, c_bande, 0.38, 'oe')
        # Boîtier climatisation & carénage de toit
        R.bloc(x_voie - 0.92, ya + 2.2, x_voie + 0.92, yb - 2.2, z_toit, z_toit + 0.32, (164, 170, 178), 'hsnoe')
        # Baies panoramiques & doubles portes coulissantes
        for w_y in np.arange(ya + 1.8, yb - 3.0, 4.4):
            for sg in (-1, 1):
                wx = x_voie + sg * (hw + 0.02)
                Mm.quad([(wx, w_y, Z_HAUT + 1.25), (wx, w_y + 2.8, Z_HAUT + 1.25), (wx, w_y + 2.8, Z_HAUT + 2.22), (wx, w_y, Z_HAUT + 2.22)], [(sg, 0, 0)] * 4, (64, 82, 98), 0.68)
                Mm.quad([(wx + sg * 0.005, w_y + 0.35, Z_HAUT + 1.40), (wx + sg * 0.005, w_y + 2.45, Z_HAUT + 1.40), (wx + sg * 0.005, w_y + 2.45, Z_HAUT + 1.72), (wx + sg * 0.005, w_y + 0.35, Z_HAUT + 1.72)], [(sg, 0, 0)] * 4, (242, 220, 166), 2.0)
        # Double porte centrale de voiture (encadrement sombre + voyant vert)
        yp = (ya + yb) / 2
        for sg in (-1, 1):
            wx = x_voie + sg * (hw + 0.025)
            Mm.quad([(wx, yp - 0.96, z_plancher + 0.04), (wx, yp + 0.96, z_plancher + 0.04), (wx, yp + 0.96, Z_HAUT + 2.28), (wx, yp - 0.96, Z_HAUT + 2.28)], [(sg, 0, 0)] * 4, (196, 204, 212), 0.45)
            Mm.quad([(wx + sg * 0.008, yp - 0.80, Z_HAUT + 1.24), (wx + sg * 0.008, yp - 0.08, Z_HAUT + 1.24), (wx + sg * 0.008, yp - 0.08, Z_HAUT + 2.15), (wx + sg * 0.008, yp - 0.80, Z_HAUT + 2.15)], [(sg, 0, 0)] * 4, (54, 70, 86), 0.72)
            Mm.quad([(wx + sg * 0.008, yp + 0.08, Z_HAUT + 1.24), (wx + sg * 0.008, yp + 0.80, Z_HAUT + 1.24), (wx + sg * 0.008, yp + 0.80, Z_HAUT + 2.15), (wx + sg * 0.008, yp + 0.08, Z_HAUT + 2.15)], [(sg, 0, 0)] * 4, (54, 70, 86), 0.72)
            Mm.quad([(wx + sg * 0.01, yp - 0.14, Z_HAUT + 2.34), (wx + sg * 0.01, yp + 0.14, Z_HAUT + 2.34), (wx + sg * 0.01, yp + 0.14, Z_HAUT + 2.44), (wx + sg * 0.01, yp - 0.14, Z_HAUT + 2.44)], [(sg, 0, 0)] * 4, (62, 232, 128), 3.0)
        # Soufflet d'intercirculation sombre entre voitures
        if k < n_voit - 1:
            R.bloc(x_voie - hw + 0.18, yb, x_voie + hw - 0.18, yb + 0.8, z_plancher + 0.08, z_toit - 0.12, (46, 48, 54), 'hoe')

    # Nez face sud (vers le quai transversal) : pare-brise sombre, girouette LED ambre, phares
    Mm.quad([(x_voie - hw + 0.18, y0 - 0.02, Z_HAUT + 1.20), (x_voie + hw - 0.18, y0 - 0.02, Z_HAUT + 1.20), (x_voie + hw - 0.24, y0 - 0.02, Z_HAUT + 2.28), (x_voie - hw + 0.24, y0 - 0.02, Z_HAUT + 2.28)], [(0, -1, 0)] * 4, (28, 38, 50), 0.75)
    Mm.quad([(x_voie - 0.88, y0 - 0.03, Z_HAUT + 2.36), (x_voie + 0.88, y0 - 0.03, Z_HAUT + 2.36), (x_voie + 0.88, y0 - 0.03, Z_HAUT + 2.60), (x_voie - 0.88, y0 - 0.03, Z_HAUT + 2.60)], [(0, -1, 0)] * 4, (252, 206, 78), 3.0)
    for fx in (-0.98, 0.98):
        Mm.quad([(x_voie + fx - 0.20, y0 - 0.03, Z_HAUT + 0.36), (x_voie + fx + 0.20, y0 - 0.03, Z_HAUT + 0.36), (x_voie + fx + 0.20, y0 - 0.03, Z_HAUT + 0.58), (x_voie + fx - 0.20, y0 - 0.03, Z_HAUT + 0.58)], [(0, -1, 0)] * 4, (255, 248, 224), 3.0)
    # Pantographe plié sur le toit de la voiture centrale
    yp_pan = y0 + longueur * 0.5
    _m_barre(Mm, x_voie - 0.65, yp_pan - 0.08, x_voie + 0.65, yp_pan + 0.08, z_toit + 0.32, z_toit + 0.92, ACIER_CLAIR, 0.7, 'hsnoe')


def _halles_et_voies(R, M, Mm, G, solides, mobilier, rl, R_v2, Mm_v2):
    """Quais banlieue 1-6 marchables (Z_HAUT = 3,70 m), 10 voies (Z_VOIE = 2,78 m), colonnes fonte, caténaires, signaux, 4 rames et 4 halles vitrées."""
    y0, y1 = Y_PORT + 0.5, Y_FIN
    # Fond ballast texturé à Z_VOIE
    for xa in np.arange(-X_HALL, X_HALL, 18.0):
        xb = min(X_HALL, xa + 18.0)
        _pane(M, [(xa, y0, Z_VOIE + 0.02), (xb, y0, Z_VOIE + 0.02), (xb, y1, Z_VOIE + 0.02), (xa, y1, Z_VOIE + 0.02)], (0, 0, 1), *BALLAST_RECT, pad=2)

    # 5 quais béton/granit (3 centraux marchables jusqu'à Y_QUAI_FIN = 108 m + 2 latéraux décoratifs)
    for qx in QUAIS_TOUS:
        hw = QUAI_HW
        marchable = qx in QUAIS_MARCHABLES
        y_deb = Y_PORT + 0.1 if marchable else y0 + 0.8
        R.bloc(qx - hw, y_deb, qx + hw, y1, Z_VOIE, Z_HAUT, (172, 170, 164), 'soe')
        # Surface du quai (découpée en 4 tronçons pour garder une texture nette)
        for ya in np.arange(y_deb, y1, 18.0):
            yb = min(y1, ya + 18.0)
            _pane(M, [(qx - hw, ya, Z_HAUT + 0.01), (qx + hw, ya, Z_HAUT + 0.01), (qx + hw, yb, Z_HAUT + 0.01), (qx - hw, yb, Z_HAUT + 0.01)], (0, 0, 1), *QUAI_RECT, pad=2)
        # Colonnes de fonte moulurées soutenant les halles métalliques
        for cy in range(52, int(y1), 16):
            _m_barre(Mm, qx - 0.16, cy - 0.16, qx + 0.16, cy + 0.16, Z_HAUT, H_HALLE0, FONTE, 0.5, 'snoe')
            _m_barre(Mm, qx - 0.24, cy - 0.24, qx + 0.24, cy + 0.24, Z_HAUT, Z_HAUT + 0.36, FONTE, 0.35, 'hsnoe')
            _m_barre(Mm, qx - 0.26, cy - 0.26, qx + 0.26, cy + 0.26, H_HALLE0 - 0.45, H_HALLE0, FONTE, 0.45, 'bsnoe')
            if marchable and cy < Y_QUAI_FIN:
                _solid(solides, qx, cy, 0.26, 0.26, 'zone-borne', H_HALLE0)
        # Mobilier de quai marchable : bancs dos-à-dos + écrans de desserte suspendus + potelet bout de quai
        if marchable:
            for by in (60.0, 76.0, 92.0):
                _banc(R, Mm, solides, mobilier, rl, qx, by, 'y')
            # Écran suspendu en milieu de quai
            for sy_e in (68.0, 96.0):
                ew, eh, ez = 1.45, 0.56, Z_HAUT + 3.45
                R.bloc(qx - ew - 0.05, sy_e - 0.10, qx + ew + 0.05, sy_e + 0.10, ez - eh - 0.05, ez + eh + 0.05, (28, 36, 48), 'hboe')
                _pane(M, [(qx - ew, sy_e - 0.11, ez - eh), (qx + ew, sy_e - 0.11, ez - eh), (qx + ew, sy_e - 0.11, ez + eh), (qx - ew, sy_e - 0.11, ez + eh)], (0, -1, 0), *QUAI_ECRAN_RECT, pad=2)
                _pane(M, [(qx + ew, sy_e + 0.11, ez - eh), (qx - ew, sy_e + 0.11, ez - eh), (qx - ew, sy_e + 0.11, ez + eh), (qx + ew, sy_e + 0.11, ez + eh)], (0, 1, 0), *QUAI_ECRAN_RECT, pad=2)
            # Garde-corps de sécurité en bout de quai marchable (y = Y_QUAI_FIN) et courts garde-corps de tête (y = 45,5..48,8)
            _m_barre(Mm, qx - hw + 0.15, Y_QUAI_FIN, qx + hw - 0.15, Y_QUAI_FIN + 0.10, Z_HAUT + 0.92, Z_HAUT + 1.02, INOX, 0.85, 'hsnoe')
            for px_g in (qx - hw + 0.25, qx, qx + hw - 0.25):
                _m_barre(Mm, px_g - 0.05, Y_QUAI_FIN, px_g + 0.05, Y_QUAI_FIN + 0.10, Z_HAUT, Z_HAUT + 0.95, ACIER, 0.5, 'snoe')
            for sg_q in (-1, 1):
                gx = qx + sg_q * (hw - 0.08)
                for y_ga, y_gb in ((Y_PORT + 0.4, 49.0), (104.2, Y_QUAI_FIN)):
                    _m_barre(Mm, gx - 0.04, y_ga, gx + 0.04, y_gb, Z_HAUT + 0.88, Z_HAUT + 0.96, INOX, 0.85, 'hsnoe')
                    for py_g in (y_ga + 0.2, (y_ga + y_gb) / 2, y_gb - 0.2):
                        _m_barre(Mm, gx - 0.04, py_g - 0.04, gx + 0.04, py_g + 0.04, Z_HAUT, Z_HAUT + 0.90, ACIER, 0.5, 'snoe')

    # Voies (10 voies) : rails acier, butoirs hydrauliques rouges, fils caténaires et signaux lumineux
    voies_x = [-32.4, -23.6, -18.4, -9.6, -4.4, 4.4, 9.6, 18.4, 23.6, 32.4]
    for i_v, vx in enumerate(voies_x):
        for rx in (-0.72, 0.72):
            _m_barre(Mm, vx + rx - 0.05, y0 + 1.2, vx + rx + 0.05, y1, Z_VOIE + 0.04, Z_VOIE + 0.18, (124, 128, 134), 0.75, 'hoe')
        # Butoir hydraulique rouge en tête de voie
        R.bloc(vx - 1.15, y0 + 1.4, vx + 1.15, y0 + 2.35, Z_VOIE + 0.15, Z_VOIE + 1.28, ROUGE_BUTOIR, 'hsnoe')
        R.bloc(vx - 1.22, y0 + 1.25, vx + 1.22, y0 + 1.42, Z_VOIE + 0.88, Z_VOIE + 1.18, (42, 46, 52), 'hs')
        # Fil de contact caténaire 25 kV à Z_VOIE + 4,9 m
        _m_barre(Mm, vx - 0.02, y0 + 2.0, vx + 0.02, y1, Z_VOIE + 4.90, Z_VOIE + 4.95, (72, 78, 86), 0.6, 'b')
        # Signal lumineux en bout de voie (feu vert sur voie 2 Pont-Cardinet, carré rouge ailleurs)
        if i_v in (2, 3, 4, 5, 6, 7):
            sx = vx + (1.75 if i_v % 2 == 0 else -1.75)
            sy = Y_QUAI_FIN + 2.5
            _m_barre(Mm, sx - 0.07, sy - 0.07, sx + 0.07, sy + 0.07, Z_VOIE, Z_VOIE + 4.1, ACIER, 0.5, 'snoe')
            R.bloc(sx - 0.22, sy - 0.14, sx + 0.22, sy + 0.14, Z_VOIE + 3.2, Z_VOIE + 4.2, (24, 26, 30), 'hsnoe')
            c_feu = (56, 240, 124) if i_v == 3 else (244, 58, 52)
            _m_barre(Mm, sx - 0.11, sy - 0.16, sx + 0.11, sy - 0.13, Z_VOIE + 3.55, Z_VOIE + 3.77, c_feu, 3.0, 's')

    # 6 rames modernes à quai le long des 3 quais marchables (voies 1 à 6 ; livrées originales sans logo ni marque)
    _rame(R, Mm, -18.4, 48.8, 56.0, ((232, 234, 238), (34, 74, 148)))         # Voie 1 : blanche / bleu nuit
    _rame(R_v2, Mm_v2, -9.6, 48.4, 56.0, ((236, 238, 242), (32, 118, 188)))   # Voie 2 : remplacée en jeu par la rame visitable (PR 2)
    _rame(R, Mm, -4.4, 49.0, 56.0, ((222, 226, 232), (172, 38, 54)))          # Voie 3 : argent / carmin
    _rame(R, Mm, 4.4, 48.6, 56.0, ((234, 236, 240), (34, 74, 148)))       # Voie 4 : blanche / bleu nuit
    _rame(R, Mm, 9.6, 48.8, 56.0, ((234, 236, 238), (38, 132, 98)))       # Voie 5 : blanche / émeraude
    _rame(R, Mm, 18.4, 49.0, 56.0, ((226, 230, 236), (196, 116, 42)))     # Voie 6 : argent / ambre

    # 4 grandes halles voyageurs en berceau brisé (acier clair + verrière claire)
    halles = [(-35.4, -14.0), (-14.0, 0.0), (0.0, 14.0), (14.0, 35.4)]
    for hx0, hx1 in halles:
        hm = (hx0 + hx1) / 2
        for hy in range(48, int(y1) + 1, 16):
            R.plan([(hx0, hy - 0.16, H_HALLE0), (hm, hy - 0.16, H_HALLE1), (hm, hy + 0.16, H_HALLE1), (hx0, hy + 0.16, H_HALLE0)], ACIER, (0, 0, -1))
            R.plan([(hm, hy - 0.16, H_HALLE1), (hx1, hy - 0.16, H_HALLE0), (hx1, hy + 0.16, H_HALLE0), (hm, hy + 0.16, H_HALLE1)], ACIER, (0, 0, -1))
            R.bloc(hx0, hy - 0.06, hx1, hy + 0.06, H_HALLE0 - 0.1, H_HALLE0 + 0.06, ACIER_CLAIR, 'bsn')
        for xa, xb, n in ((hx0, hm, (0.35, 0, -0.94)), (hm, hx1, (-0.35, 0, -0.94))):
            za, zb = (H_HALLE0, H_HALLE1) if xa == hx0 else (H_HALLE1, H_HALLE0)
            G.face([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], n, uv=[(0, 0.52), (3, 0.52), (3, 0.98), (0, 0.98)])

    # Murs latéraux et sortie nord ouverte sur le ciel parisien
    for sg in (-1, 1):
        R.bloc(sg * X_HALL, y0, sg * (X_HALL + 0.5), y1, Z_VOIE, H_HALLE0 + 0.4, PIERRE_OMBRE, 'e' if sg < 0 else 'o')
    _pane(M, [(-X_HALL, y1, Z_VOIE), (X_HALL, y1, Z_VOIE), (X_HALL, y1, Z_VOIE + 2.2), (-X_HALL, y1, Z_VOIE + 2.2)], (0, -1, 0), *HORIZON_RECT, pad=2)
    R.bloc(-X_HALL, y1 - 0.25, X_HALL, y1 + 0.25, H_HALLE0 - 0.15, H_HALLE0 + 0.25, ACIER_CLAIR, 'bsn')


# ------------------------------------------------------------------ repli (vue cour de Rome depuis la porte)
def _repli(Fe):
    """Sol et façade lointaine de la cour de Rome / hôtel vus par les portes ouvertes si `havre` n'est pas chargé."""
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})
    sol.face([(-45, -60, Z0), (45, -60, Z0), (45, -4.0, Z0), (-45, -4.0, Z0)], (0, 0, 1), uv=[Fe.uv(-20, -2), Fe.uv(20, -2), Fe.uv(20, 4), Fe.uv(-20, 4)])
    V = Relief(Ombres())
    V.plan([(-45, -46, 0), (45, -46, 0), (45, -46, 22), (-45, -46, 22)], (216, 208, 192), (0, 1, 0))
    V.plan([(-45, -46, 22), (45, -46, 22), (45, -50, 26), (-45, -50, 26)], (98, 108, 118), (0, 1, 0.6))
    return sol, V


# ------------------------------------------------------------------ point d'entrée de zones.py
def construire(nom, fiche):
    st = fiche['paquet']['style']
    rl = RepereLieu(*st['repere'])
    solides, mobilier = [], []

    R = Relief(Ombres())
    Mm = Metal()
    R_v2 = Relief(Ombres())
    Mm_v2 = Metal()
    M = Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)})
    G = Maille({'position': 3, 'normal': 3, 'uv': 2})

    _grand_escalier(R, M, Mm, G, solides)
    _salle_des_pas_perdus(R, M, Mm, G, solides)
    _tremies(R, Mm, G, M, solides)
    _quai_transversal(R, M, Mm, G, solides, mobilier, rl)
    _halles_et_voies(R, M, Mm, G, solides, mobilier, rl, R_v2, Mm_v2)

    B = Relief(Ombres())
    RA.barriere(Repere(B, 0.0, -3.45, 0.0), -7.0, 7.0, 0.0)

    Fe = _peindre_sol()
    sol = _mailler_sol(Fe)
    tex_sol = Fe.rendre()
    tex_atlas, tex_mask = _texture_atlas()
    tex_verre = _texture_verre()
    repli_sol, repli_vol = _repli(Fe)

    mailles = [
        dict(nom=nom + '-sol', mat='z-sol', m=sol, ombre=1),
        dict(nom=nom + '-murs', mat='z-mur-dos', m=M, ombre=0),
        dict(nom=nom + '-charpente', mat='vcFlat', m=R, ombre=0),
        dict(nom=nom + '-metal', mat='vcMetal', m=Mm, ombre=0),
        dict(nom='rame-v2-brut', mat='vcFlat', m=R_v2, ombre=0),
        dict(nom='rame-v2-metal', mat='vcMetal', m=Mm_v2, ombre=0),
        dict(nom=nom + '-verre', mat='z-verre', m=G, ordre=1, ombre=0),
        dict(nom='repli-sol', mat='z-sol', m=repli_sol, ombre=1),
        dict(nom='repli-volumes', mat='vcFlat', m=repli_vol, ombre=0),
        dict(nom='porte', mat='vcFlat', m=B, ombre=0),
    ]
    for e in mailles:
        rl.maille(e['m'])
        if e['mat'] == 'z-verre':
            e['m'].a.pop('normal', None)
            e['m'].attrs.pop('normal', None)
        e['plans'] = 1

    mats = [
        dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, coul=[1, 1, 1], sel=1),
        dict(nom='z-mur-dos', base='t38-vitres', tex={'map': 'atlas', 'roughnessMap': 'atlas-m', 'metalnessMap': 'atlas-m'}, coul=[1.72, 1.65, 1.54]),
        dict(nom='z-verre', base='nappe-eau', tex={'map': 'verre'}, coul=[1, 1, 1]),
    ]
    textures = [*tex_sol, tex_atlas, tex_mask, tex_verre]

    # Aires marchables : sas + escalier, salle des pas perdus + quai transversal (arrêté devant les portiques à y=44,3), et 3 quais banlieue
    aire_local = [
        [0.0, 4.7, 7.0, 8.7],               # y = -4.0..13.4 (sas Cour de Rome + grand escalier/escalators)
        [0.0, 27.35, 34.8, 16.95],          # y = 10.4..44.3 (Salle des pas perdus + quai transversal devant les portiques)
        [-14.0, 74.65, QUAI_AIRE_HW, 33.35],  # y = 41.3..108.0 (Quai Voies 1-2, recouvre le quai transversal de 3 m)
        [0.0, 74.65, QUAI_AIRE_HW, 33.35],    # y = 41.3..108.0 (Quai Voies 3-4)
        [14.0, 74.65, QUAI_AIRE_HW, 33.35],   # y = 41.3..108.0 (Quai Voies 5-6)
    ]
    aire = [rl.boite(b) for b in aire_local]
    solides_jeu = [rl.solide(s) for s in solides]
    trottoirs = [
        [list(rl.jeu(-34.6, 10.8)), list(rl.jeu(34.6, 10.8)), list(rl.jeu(34.6, 45.2)), list(rl.jeu(-34.6, 45.2))],
        *[[list(rl.jeu(qx - QUAI_AIRE_HW, 45.0)), list(rl.jeu(qx + QUAI_AIRE_HW, 45.0)), list(rl.jeu(qx + QUAI_AIRE_HW, Y_QUAI_FIN)), list(rl.jeu(qx - QUAI_AIRE_HW, Y_QUAI_FIN))] for qx in QUAIS_MARCHABLES],
    ]

    sim = {'aire': aire, 'solides': solides_jeu, 'trottoirs': trottoirs}
    vie = {'gens': [], 'garees': [], 'mobilier': mobilier, 'pelouses': []}
    releve = {'salle': '69.2x21.6', 'quai': '69.2x13.0', 'quais_ouverts': '3x63m', 'denivele': '+3.6m', 'fermes': 14}
    return sim, vie, mailles, textures, mats, releve, []
