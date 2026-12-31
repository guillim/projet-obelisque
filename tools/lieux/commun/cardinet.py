"""Gare de Pont-Cardinet (`cardinet` v1, 145 rue Cardinet, 75017 Paris — docs/lieux/cardinet.md).

Repère local : origine au sud du quai A (côté tunnel des Batignolles, cap 158,56°),
+y vers Clichy-Levallois, +x vers la passerelle vitrée, le bâtiment voyageurs 1922 et le parvis rue Cardinet.
Niveaux réels :
- Quais en contrebas (Quai A marchable y = -2..48, Quai B décoratif) au niveau Z0 = SLAB_H (0,10 m), voies/ballast à Z_VOIE = -0,78 m.
- Escalier + escalator inox (y = 48..58, |x| ≤ 2,4) montant de +3,60 m vers Z_HAUT = 3,70 m (assorti à shared/pentes.ts).
- Passerelle vitrée (extension AREP 2024, x = -2,4..8,5), hall du bâtiment voyageurs 1922 (x = 8,5..21,5) et parvis rue Cardinet (x = 21,5..35,0) à Z_HAUT = 3,70 m.
Aucun programme de shader nouveau : `z-sol` (sol), `z-mur-dos` (t38-vitres), `z-verre` (nappe-eau), `vcFlat`, `vcMetal`.
Aucune marque réelle ni logo ferroviaire (`docs/lieux/enseignes.md`)."""
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from oeuvres import Metal
from repere import RepereLieu
from sol_lieu import FeuilleLieu
from zones_outils import SLAB_H, Maille, Ombres, Relief, webp

# --- Cotes principales (mètres, repère local) ---
Z0 = SLAB_H                   # niveau des quais en contrebas (0,10 m)
DZ_HAUT = 3.60                # montée vers le pont / passerelle / hall 1922 (assortie à PLATEAUX[1] dans shared/pentes.ts)
Z_HAUT = Z0 + DZ_HAUT         # niveau passerelle, hall 1922 et parvis rue Cardinet (3,70 m)
Z_VOIE = Z0 - 0.88            # lit de ballast sous les quais (-0,78 m)
Z_RAIL = Z_VOIE + 0.06        # sommet des rails (-0,72 m)

QUAI_HW = 2.55                # demi-largeur dessinée du quai A (5,10 m)
QUAI_AIRE_HW = 2.40           # demi-largeur marchable du quai A
Y_QUAI0 = -2.0                # début sud du quai A (porte de la zone en y = 0)
Y_ESC0 = 48.0                 # pied de l'escalier / escalator
Y_ESC1 = 58.0                 # sommet de l'escalier : entrée dans la passerelle vitrée
Y_HALL1 = 72.0                # mur nord de la passerelle et du hall 1922
Y_PARVIS1 = 82.0              # bord nord du parvis rue Cardinet

X_PASS0 = -2.40               # bord ouest de la passerelle vitrée
X_HALL0 = 8.50                # jonction passerelle 2024 / bâtiment voyageurs 1922
X_HALL1 = 21.50               # façade est 1922 ouvrant sur le parvis rue Cardinet
X_PARVIS1 = 35.00             # bord est du parvis (trottoir rue Cardinet)

H_PASS = Z_HAUT + 4.70        # plafond / verrière de l'extension vitrée 2024 (8,40 m)
H_HALL = Z_HAUT + 5.20        # sommet des voûtes en croix du hall 1922 (8,90 m)

# Axes des 4 voies en tranchée
VOIE_3 = -13.10
VOIE_1 = -4.25
VOIE_2 = 4.25
X_MUR_O = -16.20              # mur de soutènement ouest (côté Saussure)
X_MUR_E = 7.40                # mur de soutènement est (sous le bâtiment 1922)

# Palette architecturale (Pont-Cardinet 1922 + rénovation AREP 2024)
BRIQUE_CLAIRE = (218, 198, 168)
BRIQUE_OMBRE = (182, 162, 134)
PIERRE = (232, 226, 212)
PIERRE_OMBRE = (180, 174, 160)
MEULIERE = (152, 142, 126)
BETON = (196, 194, 188)
BETON_FONCE = (146, 146, 142)
ANTHRACITE = (62, 68, 76)
ACIER_CLAIR = (132, 142, 154)
INOX = (206, 212, 218)
CAOUTCHOUC = (34, 36, 40)
BOIS = (154, 112, 72)
BLEU_QUAI = (28, 52, 92)
JAUNE_QUAI = (234, 200, 58)
VERDURE = (84, 122, 74)
OR = (218, 176, 86)
HAUSS_PIERRE = (224, 216, 200)
HAUSS_TOIT = (96, 108, 122)

ATLAS_W, ATLAS_H = 1024, 1024
VERRE_W, VERRE_H = 256, 256

# Rectangles de l'atlas 1024×1024 (x0, y0, x1, y1 en pixels PIL)
BRIQUE_RECT = (0, 0, 512, 256)
MOSAIQUE_RECT = (512, 0, 1024, 128)
FRONTON_RECT = (512, 128, 1024, 256)
CAFE_RECT = (0, 256, 512, 480)
KIOSQUE_RECT = (512, 256, 1024, 480)
DEPART_RECT = (0, 480, 512, 688)
SIGN_RECT = (512, 480, 1024, 576)
ECRAN_RECT = (512, 576, 1024, 688)
CLOCK_RECT = (0, 688, 256, 944)
BALLAST_RECT = (256, 688, 512, 944)
MEULIERE_RECT = (512, 688, 768, 944)
HAUSS_RECT = (768, 688, 1024, 1024)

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


def _font(size, bold=True):
    k = (size, bold)
    if k not in _FONT_CACHE:
        for p in (_FONT_PATHS_BOLD if bold else _FONT_PATHS_REG):
            try:
                _FONT_CACHE[k] = ImageFont.truetype(p, size)
                break
            except OSError:
                pass
        else:
            _FONT_CACHE[k] = ImageFont.load_default()
    return _FONT_CACHE[k]


def _text_center(draw, box, txt, fill, size, bold=True):
    x0, y0, x1, y1 = box
    f = _font(size, bold)
    bb = draw.textbbox((0, 0), txt, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    draw.text((x0 + (x1 - x0 - tw) / 2 - bb[0], y0 + (y1 - y0 - th) / 2 - bb[1]), txt, fill=fill, font=f)


def _uv_rect(rect, px=2):
    x0, y0, x1, y1 = rect
    u0, u1 = (x0 + px) / ATLAS_W, (x1 - px) / ATLAS_W
    v0, v1 = 1.0 - (y1 - px) / ATLAS_H, 1.0 - (y0 + px) / ATLAS_H
    return (u0, v0), (u1, v0), (u1, v1), (u0, v1)


def _quad_tex(M, pts, n, rect, px=2):
    uv0, uv1, uv2, uv3 = _uv_rect(rect, px)
    M.face(pts, n, uv=[uv0, uv1, uv2, uv3])


def _quad_verre(G, pts, u1=1.0, v1=1.0):
    G.face(pts, (0, 0, 1), uv=[(0, 0), (u1, 0), (u1, v1), (0, v1)])
    G.face(list(reversed(pts)), (0, 0, 1), uv=[(0, 0), (0, v1), (u1, v1), (u1, 0)])


def _quad_verre_plafond(G, pts, u1=1.0, v1=1.0):
    """Verrière horizontale : face tournée vers le bas uniquement (évite le faux positif `marche-eau` sur `nappe-eau`)."""
    G.face(list(reversed(pts)), (0, 0, -1), uv=[(0, 0), (0, v1), (u1, v1), (u1, 0)])


def _solide_box(solides, x, y, hw, hh, tag, z):
    solides.append({'x': x, 'y': y, 'hw': hw, 'hh': hh, 'tag': tag, 'z': z})


def _boite(R, x0, y0, x1, y1, z0, z1, col, faces='hbeson'):
    R.bloc(x0, y0, x1, y1, z0, z1, col, faces)


def _metal_bloc(Mm, x0, y0, x1, y1, z0, z1, col, faces='hbeson', a=0.72):
    Mm.barre(x0, y0, x1, y1, z0, z1, col, a, faces.replace('n', ''))
    if 'n' in faces:
        Mm.quad(((x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)), [(0, 1, 0)] * 4, col, a)


def _z_rampe(y):
    if y <= Y_ESC0:
        return Z0
    if y >= Y_ESC1:
        return Z_HAUT
    return Z0 + DZ_HAUT * (y - Y_ESC0) / (Y_ESC1 - Y_ESC0)


# ------------------------------------------------------------------ textures
def _texture_atlas():
    rng = np.random.default_rng(202404)
    img = Image.new('RGB', (ATLAS_W, ATLAS_H), (196, 190, 180))
    d = ImageDraw.Draw(img)
    mask = Image.new('RGB', (ATLAS_W, ATLAS_H), (0, 215, 16))
    dm = ImageDraw.Draw(mask)

    # 1. Brique claire 1922 + joints fins + bandeau pierre
    x0, y0, x1, y1 = BRIQUE_RECT
    d.rectangle([x0, y0, x1, y1], fill=(216, 196, 166))
    bh, bw = 16, 36
    for row, yy in enumerate(range(y0, y1, bh)):
        off = (bw // 2) if row % 2 else 0
        for xx in range(x0 - off, x1, bw):
            dv = int(rng.integers(-11, 12))
            c = (max(0, min(255, 214 + dv)), max(0, min(255, 192 + dv)), max(0, min(255, 160 + dv)))
            d.rectangle([max(x0, xx + 1), yy + 1, min(x1 - 1, xx + bw - 1), min(y1 - 1, yy + bh - 1)], fill=c)
        d.line([(x0, yy), (x1, yy)], fill=(182, 166, 144), width=1)
    # Soubassement et corniche pierre
    d.rectangle([x0, y1 - 36, x1, y1], fill=(224, 218, 206))
    d.rectangle([x0, y0, x1, y0 + 22], fill=(230, 224, 210))

    # 2. Frise mosaïque 1922 (bleu, crème, ocre, or)
    x0, y0, x1, y1 = MOSAIQUE_RECT
    d.rectangle([x0, y0, x1, y1], fill=(232, 226, 212))
    d.rectangle([x0, y0 + 18, x1, y0 + 30], fill=(34, 64, 108))
    d.rectangle([x0, y1 - 30, x1, y1 - 18], fill=(34, 64, 108))
    for xx in range(x0 + 8, x1 - 8, 32):
        d.polygon([(xx + 12, y0 + 36), (xx + 24, (y0 + y1) // 2), (xx + 12, y1 - 36), (xx, (y0 + y1) // 2)], fill=(208, 164, 72))
        d.ellipse([xx + 8, (y0 + y1) // 2 - 5, xx + 16, (y0 + y1) // 2 + 5], fill=(36, 70, 118))
    dm.rectangle([x0, y0, x1, y1], fill=(0, 120, 48))

    # 3. Fronton extérieur « GARE DE PONT-CARDINET »
    x0, y0, x1, y1 = FRONTON_RECT
    d.rectangle([x0, y0, x1, y1], fill=(232, 226, 212))
    d.rectangle([x0 + 10, y0 + 14, x1 - 10, y1 - 14], fill=(26, 48, 86), outline=(204, 168, 82), width=4)
    _text_center(d, (x0 + 16, y0 + 18, x1 - 16, y1 - 18), 'GARE DE PONT-CARDINET', (246, 242, 232), 30, bold=True)
    dm.rectangle([x0, y0, x1, y1], fill=(0, 110, 40))

    # 4. Devanture « CAFÉ CARDINET » (hall 1922)
    x0, y0, x1, y1 = CAFE_RECT
    d.rectangle([x0, y0, x1, y1], fill=(236, 226, 206))
    d.rectangle([x0, y0, x1, y0 + 54], fill=(56, 42, 34))
    _text_center(d, (x0 + 12, y0 + 6, x1 - 12, y0 + 48), 'CAFÉ CARDINET', (242, 212, 134), 30, bold=True)
    # Vitrine chaude éclairée + comptoir
    d.rectangle([x0 + 20, y0 + 66, x1 - 20, y1 - 16], fill=(112, 86, 60), outline=(48, 38, 32), width=4)
    d.rectangle([x0 + 36, y0 + 116, x1 - 36, y1 - 24], fill=(198, 168, 126))
    for cx in range(x0 + 60, x1 - 60, 72):
        d.ellipse([cx - 18, y0 + 76, cx + 18, y0 + 108], fill=(248, 224, 152))
    dm.rectangle([x0 + 20, y0 + 66, x1 - 20, y1 - 16], fill=(0, 56, 10))

    # 5. Devanture « KIOSQUE DU PONT » (presse / relais)
    x0, y0, x1, y1 = KIOSQUE_RECT
    d.rectangle([x0, y0, x1, y1], fill=(228, 232, 236))
    d.rectangle([x0, y0, x1, y0 + 54], fill=(32, 62, 98))
    _text_center(d, (x0 + 12, y0 + 6, x1 - 12, y0 + 48), 'KIOSQUE DU PONT', (242, 246, 250), 28, bold=True)
    d.rectangle([x0 + 20, y0 + 66, x1 - 20, y1 - 16], fill=(92, 108, 124), outline=(42, 52, 64), width=4)
    cols = [(214, 72, 58), (64, 134, 186), (234, 184, 58), (82, 158, 96), (236, 232, 220)]
    for r_i, yy in enumerate(range(y0 + 84, y1 - 34, 34)):
        for c_i, xx in enumerate(range(x0 + 36, x1 - 52, 34)):
            d.rectangle([xx, yy, xx + 24, yy + 24], fill=cols[(r_i + c_i) % len(cols)])
    dm.rectangle([x0 + 20, y0 + 66, x1 - 20, y1 - 16], fill=(0, 62, 10))

    # 6. Grand tableau des départs (hall 1922)
    x0, y0, x1, y1 = DEPART_RECT
    d.rectangle([x0, y0, x1, y1], fill=(16, 24, 42))
    d.rectangle([x0, y0, x1, y0 + 42], fill=(26, 52, 98))
    _text_center(d, (x0 + 10, y0 + 4, x1 - 10, y0 + 38), 'DÉPARTS  —  PONT-CARDINET', (245, 246, 250), 22, bold=True)
    lignes = [
        ('08:02', 'PARIS SAINT-LAZARE', 'VOIE 2'),
        ('08:08', 'BÉCON-LES-BRUYÈRES', 'VOIE 1'),
        ('08:12', 'PARIS SAINT-LAZARE', 'VOIE 2'),
        ('08:17', 'VERSAILLES RIVE DR.', 'VOIE 1'),
        ('08:22', 'LA DÉFENSE', 'VOIE 3'),
    ]
    for i, (h, dest, v) in enumerate(lignes):
        yy = y0 + 50 + i * 30
        if i % 2:
            d.rectangle([x0 + 8, yy - 2, x1 - 8, yy + 24], fill=(24, 36, 60))
        d.text((x0 + 18, yy), h, fill=(248, 210, 74), font=_font(18, True))
        d.text((x0 + 96, yy), dest, fill=(238, 242, 248), font=_font(17, True))
        d.text((x1 - 92, yy), v, fill=(138, 216, 252), font=_font(17, True))
    dm.rectangle([x0, y0, x1, y1], fill=(0, 72, 16))

    # 7. Panneau de quai bleu nuit « PONT-CARDINET »
    x0, y0, x1, y1 = SIGN_RECT
    d.rectangle([x0, y0, x1, y1], fill=(22, 46, 88))
    d.rectangle([x0 + 8, y0 + 8, x1 - 8, y1 - 8], outline=(238, 242, 248), width=4)
    _text_center(d, (x0 + 16, y0 + 12, x1 - 16, y1 - 12), 'PONT-CARDINET', (248, 250, 252), 42, bold=True)
    dm.rectangle([x0, y0, x1, y1], fill=(0, 90, 24))

    # 8. Écran de quai « PROCHAIN TRAIN »
    x0, y0, x1, y1 = ECRAN_RECT
    d.rectangle([x0, y0, x1, y1], fill=(16, 24, 40))
    d.rectangle([x0 + 4, y0 + 4, x1 - 4, y0 + 36], fill=(32, 66, 122))
    _text_center(d, (x0 + 8, y0 + 6, x1 - 8, y0 + 34), 'VOIE 2  —  PARIS SAINT-LAZARE', (246, 248, 252), 20, bold=True)
    _text_center(d, (x0 + 8, y0 + 46, x1 - 8, y1 - 10), 'NAVETTE CADENCÉE  •  DIRECT', (248, 212, 76), 22, bold=True)
    dm.rectangle([x0, y0, x1, y1], fill=(0, 70, 20))

    # 9. Horloge d'angle 1922 (cadran ivoire, chiffres romains, aiguilles)
    x0, y0, x1, y1 = CLOCK_RECT
    cx, cy, rad = (x0 + x1) // 2, (y0 + y1) // 2, 114
    d.rectangle([x0, y0, x1, y1], fill=(64, 70, 78))
    d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(244, 240, 230), outline=(58, 64, 72), width=10)
    d.ellipse([cx - rad + 12, cy - rad + 12, cx + rad - 12, cy + rad - 12], outline=(188, 152, 74), width=3)
    for k in range(12):
        ang = math.radians(k * 30 - 90)
        p1 = (cx + math.cos(ang) * (rad - 24), cy + math.sin(ang) * (rad - 24))
        p2 = (cx + math.cos(ang) * (rad - 12), cy + math.sin(ang) * (rad - 12))
        d.line([p1, p2], fill=(28, 32, 40), width=5 if k % 3 == 0 else 3)
    d.line([(cx, cy), (cx + 46, cy - 38)], fill=(24, 28, 34), width=7)
    d.line([(cx, cy), (cx - 18, cy - 72)], fill=(24, 28, 34), width=5)
    d.ellipse([cx - 8, cy - 8, cx + 8, cy + 8], fill=(186, 44, 38))
    dm.rectangle([x0, y0, x1, y1], fill=(0, 88, 32))

    # 10. Ballast ferroviaire
    x0, y0, x1, y1 = BALLAST_RECT
    arr = rng.integers(88, 146, size=(y1 - y0, x1 - x0, 1), dtype=np.uint8)
    bal = np.concatenate([arr, (arr * 0.96).astype(np.uint8), (arr * 0.90).astype(np.uint8)], axis=2)
    img.paste(Image.fromarray(bal), (x0, y0))
    dm.rectangle([x0, y0, x1, y1], fill=(0, 245, 4))

    # 11. Mur de soutènement meulière / béton banché
    x0, y0, x1, y1 = MEULIERE_RECT
    d.rectangle([x0, y0, x1, y1], fill=(146, 138, 126))
    for yy in range(y0, y1, 20):
        for xx in range(x0, x1, 32):
            dv = int(rng.integers(-18, 18))
            c = (max(0, min(255, 148 + dv)), max(0, min(255, 138 + dv)), max(0, min(255, 124 + dv)))
            d.rectangle([xx + 1, yy + 1, xx + 30, yy + 18], fill=c)
    dm.rectangle([x0, y0, x1, y1], fill=(0, 238, 6))

    # 12. Façade immeuble Batignolles (fond rue Cardinet)
    x0, y0, x1, y1 = HAUSS_RECT
    d.rectangle([x0, y0, x1, y1], fill=(222, 214, 198))
    for row in range(5):
        wy = y0 + 24 + row * 60
        d.line([(x0, wy + 46), (x1, wy + 46)], fill=(186, 178, 162), width=3)
        for col in range(4):
            wx = x0 + 18 + col * 60
            d.rectangle([wx, wy, wx + 32, wy + 42], fill=(64, 76, 90), outline=(238, 234, 224), width=2)
            d.rectangle([wx - 2, wy + 34, wx + 34, wy + 44], fill=(48, 52, 58))
    dm.rectangle([x0, y0, x1, y1], fill=(0, 176, 20))

    img = img.filter(ImageFilter.SHARPEN)
    return (
        {'nom': 'atlas', 'l': ATLAS_W, 'h': ATLAS_H, 'c': 0, 'type': 'image/webp', 'data': webp(np.asarray(img), 86)},
        {'nom': 'atlas-m', 'l': ATLAS_W, 'h': ATLAS_H, 'c': 0, 'type': 'image/webp', 'data': webp(np.asarray(mask), 80)},
    )


def _texture_verre():
    img = Image.new('RGBA', (VERRE_W, VERRE_H), (172, 204, 224, 118))
    d = ImageDraw.Draw(img)
    for y in range(0, VERRE_H, 64):
        d.line([(0, y), (VERRE_W, y)], fill=(76, 88, 102, 185), width=4)
    for x in range(0, VERRE_W, 64):
        d.line([(x, 0), (x, VERRE_H)], fill=(76, 88, 102, 185), width=4)
    d.line([(12, 0), (VERRE_W, VERRE_H - 12)], fill=(238, 248, 255, 65), width=22)
    return {'nom': 'verre', 'l': VERRE_W, 'h': VERRE_H, 'c': 0, 'type': 'image/webp', 'data': webp(np.asarray(img), 86)}


# ------------------------------------------------------------------ sol (FeuilleLieu)
def _peindre_sol():
    from lazare import FeuilleLazare
    Fe = FeuilleLazare((-6.0, 38.0, -4.0, 86.0), (194.0, 192.0, 186.0), taille=(512, 512))

    def rect(x0, y0, x1, y1, col):
        m = (Fe.x >= x0) & (Fe.x <= x1) & (Fe.y >= y0) & (Fe.y <= y1)
        Fe.rgb[m] = col

    # Quai A (béton clair + dalles + bandes podotactiles jaunes/blanches)
    rect(-QUAI_HW, Y_QUAI0, QUAI_HW, Y_ESC1, (198.0, 196.0, 190.0))
    rect(-QUAI_HW + 0.05, Y_QUAI0, -QUAI_HW + 0.42, Y_ESC0, (236.0, 224.0, 168.0))
    rect(QUAI_HW - 0.42, Y_QUAI0, QUAI_HW - 0.05, Y_ESC0, (236.0, 224.0, 168.0))
    for yy in range(0, 58, 3):
        rect(-QUAI_HW, yy - 0.04, QUAI_HW, yy + 0.04, (166.0, 164.0, 158.0))

    # Passerelle vitrée 2024 (béton ciré gris clair)
    rect(X_PASS0, Y_ESC1, X_HALL0, Y_HALL1, (206.0, 208.0, 212.0))
    # Hall 1922 (carrelage crème / pierre claire à joints fins)
    rect(X_HALL0, Y_ESC1, X_HALL1, Y_HALL1, (226.0, 220.0, 206.0))
    for xx in range(9, 22, 2):
        rect(xx - 0.03, Y_ESC1, xx + 0.03, Y_HALL1, (204.0, 198.0, 184.0))
    for yy in range(58, 73, 2):
        rect(X_HALL0, yy - 0.03, X_HALL1, yy + 0.03, (204.0, 198.0, 184.0))

    # Parvis rue Cardinet (pavage parisien gris-beige clair)
    rect(X_HALL1, Y_ESC1, X_PARVIS1 + 2.0, Y_PARVIS1 + 2.0, (190.0, 186.0, 178.0))
    for yy in range(58, 84, 2):
        rect(X_HALL1, yy - 0.04, X_PARVIS1, yy + 0.04, (172.0, 168.0, 160.0))

    return Fe


def _mailler_sol(Fe):
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2})

    def dalle(x0, y0, x1, y1, z):
        sol.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], (0, 0, 1),
                 uv=[Fe.uv(x0, y0), Fe.uv(x1, y0), Fe.uv(x1, y1), Fe.uv(x0, y1)])

    # Quai A plat (z = Z0)
    dalle(-QUAI_HW, Y_QUAI0, QUAI_HW, Y_ESC0, Z0)
    # Rampe sous-jacente de l'escalier/escalator (y = 48..58)
    ny = (Z0 - Z_HAUT) / (Y_ESC1 - Y_ESC0)
    nz = 1.0 / math.hypot(ny, 1.0)
    ny *= nz
    sol.face(
        [(-QUAI_HW, Y_ESC0, Z0), (QUAI_HW, Y_ESC0, Z0), (QUAI_HW, Y_ESC1, Z_HAUT), (-QUAI_HW, Y_ESC1, Z_HAUT)],
        (0.0, ny, nz),
        uv=[Fe.uv(-QUAI_HW, Y_ESC0), Fe.uv(QUAI_HW, Y_ESC0), Fe.uv(QUAI_HW, Y_ESC1), Fe.uv(-QUAI_HW, Y_ESC1)],
    )
    # Passerelle vitrée + Hall 1922 (z = Z_HAUT)
    dalle(X_PASS0, Y_ESC1, X_HALL1, Y_HALL1, Z_HAUT)
    # Parvis rue Cardinet (z = Z_HAUT)
    dalle(X_HALL1, Y_ESC1, X_PARVIS1 + 1.5, Y_PARVIS1 + 1.5, Z_HAUT)
    return sol


# ------------------------------------------------------------------ rame banlieue stationnée (style cohérent avec lazare)
def _rame_statique(R, Mm, xv, y0, longueur=46.0):
    hw = 1.48
    z0, z1 = Z_RAIL + 0.34, Z_RAIL + 3.82
    y1 = y0 + longueur
    # Caisse principale gris argenté + bandeau bleu/blanc
    _boite(R, xv - hw, y0 + 0.8, xv + hw, y1 - 0.8, z0, z0 + 1.15, (218, 222, 228), 'eo')
    _boite(R, xv - hw, y0 + 0.8, xv + hw, y1 - 0.8, z0 + 1.15, z0 + 2.35, (44, 52, 66), 'eo')
    _boite(R, xv - hw, y0 + 0.8, xv + hw, y1 - 0.8, z0 + 2.35, z1, (226, 230, 236), 'heo')
    # Nez avant / arrière
    for yn, face in ((y0, 's'), (y1 - 0.8, 'n')):
        _boite(R, xv - hw + 0.08, yn, xv + hw - 0.08, yn + 0.8, z0 + 0.1, z1 - 0.1, (54, 62, 74), 'heo' + face)
    # Bandeau couleur ligne + toiture technique
    _boite(R, xv - hw - 0.02, y0 + 1.0, xv + hw + 0.02, y1 - 1.0, z0 + 0.88, z0 + 1.12, (74, 152, 212), 'eo')
    _boite(R, xv - 0.72, y0 + 2.0, xv + 0.72, y1 - 2.0, z1, z1 + 0.24, (148, 154, 162), 'heosn')
    # Bogies et roues
    for yb in (y0 + 4.5, y0 + 16.5, y0 + 29.5, y1 - 4.5):
        _metal_bloc(Mm, xv - 1.15, yb - 1.2, xv + 1.15, yb + 1.2, Z_RAIL + 0.06, z0 + 0.04, (58, 62, 68), 'eosn')


# ------------------------------------------------------------------ 1. tranchée, voies, quais en contrebas
def _tranchee_et_quais(R, M, Mm, G, solides, mobilier, rl, R_v2, Mm_v2):
    # Lit de ballast sur toute la tranchée (y = -18..96)
    for y0 in range(-18, 96, 18):
        y1 = min(96, y0 + 18)
        _quad_tex(M, [(X_MUR_O, y0, Z_VOIE), (X_MUR_E, y0, Z_VOIE), (X_MUR_E, y1, Z_VOIE), (X_MUR_O, y1, Z_VOIE)], (0, 0, 1), BALLAST_RECT)

    # Rails métalliques et traverses sur les 4 voies (Voies 3, 1, 2 + voie est de service)
    for xv in (VOIE_3, VOIE_1, VOIE_2):
        for s in (-0.72, 0.72):
            _metal_bloc(Mm, xv + s - 0.04, -18.0, xv + s + 0.04, 96.0, Z_VOIE, Z_RAIL, (124, 128, 134), 'heo')
        for yt in range(-16, 95, 2):
            _boite(R, xv - 1.15, yt - 0.12, xv + 1.15, yt + 0.12, Z_VOIE, Z_VOIE + 0.04, (96, 86, 76), 'h')

    # Flancs verticaux du Quai A (retombée sur le ballast)
    _boite(R, -QUAI_HW, Y_QUAI0, -QUAI_HW + 0.14, Y_ESC1, Z_VOIE, Z0, BETON_FONCE, 'o')
    _boite(R, QUAI_HW - 0.14, Y_QUAI0, QUAI_HW, Y_ESC1, Z_VOIE, Z0, BETON_FONCE, 'e')

    # Quai B décoratif (central, x = -11.4..-6.4, y = 2..82)
    _boite(R, -11.4, 2.0, -6.4, 82.0, Z_VOIE, Z0, BETON, 'heosn')
    # Abri moderne sur Quai B
    _boite(R, -10.8, 14.0, -7.0, 44.0, Z0 + 3.05, Z0 + 3.22, ANTHRACITE, 'hbeson')
    for yp in (16.0, 24.0, 32.0, 40.0):
        _metal_bloc(Mm, -9.05, yp - 0.12, -8.75, yp + 0.12, Z0, Z0 + 3.05, ANTHRACITE, 'eosn')
    # Panneaux PONT-CARDINET sur Quai B
    for yp in (20.0, 36.0):
        _quad_tex(M, [(-8.8, yp - 1.5, Z0 + 2.35), (-8.8, yp + 1.5, Z0 + 2.35), (-8.8, yp + 1.5, Z0 + 2.90), (-8.8, yp - 1.5, Z0 + 2.90)], (1, 0, 0), SIGN_RECT)

    # Murs de soutènement de la tranchée (meulière / béton banché)
    for y0 in range(-18, 92, 16):
        y1 = min(92, y0 + 16)
        _quad_tex(M, [(X_MUR_O, y1, Z_VOIE), (X_MUR_O, y0, Z_VOIE), (X_MUR_O, y0, Z_HAUT + 1.1), (X_MUR_O, y1, Z_HAUT + 1.1)], (1, 0, 0), MEULIERE_RECT)
        _quad_tex(M, [(X_MUR_E, y0, Z_VOIE), (X_MUR_E, y1, Z_VOIE), (X_MUR_E, y1, Z_HAUT), (X_MUR_E, y0, Z_HAUT)], (-1, 0, 0), MEULIERE_RECT)
    # Garde-corps au sommet du mur ouest
    _boite(R, X_MUR_O - 0.25, -18.0, X_MUR_O + 0.15, 92.0, Z_HAUT + 1.1, Z_HAUT + 1.35, PIERRE_OMBRE, 'heo')

    # Portail sud du tunnel des Batignolles (y = -18..-10)
    _boite(R, X_MUR_O, -18.0, X_MUR_E, -10.0, Z_HAUT + 1.4, Z_HAUT + 3.8, MEULIERE, 'hbeson')
    _boite(R, X_MUR_O, -18.0, X_MUR_E, -17.5, Z_VOIE, Z_HAUT + 1.4, (22, 24, 28), 'n')
    for xp in (-9.6, -0.5):
        _boite(R, xp - 0.65, -17.5, xp + 0.65, -10.0, Z_VOIE, Z_HAUT + 1.4, MEULIERE, 'eosn')

    # Passerelle piétonne Marcelle-Henry au loin au nord (y = 88..91)
    _boite(R, X_MUR_O - 2.0, 88.0, X_MUR_E + 6.0, 91.2, Z_HAUT + 1.6, Z_HAUT + 2.2, ACIER_CLAIR, 'hbeson')
    _boite(R, X_MUR_O - 2.0, 88.0, X_MUR_E + 6.0, 88.18, Z_HAUT + 2.2, Z_HAUT + 3.3, ANTHRACITE, 'sn')

    # Abri moderne du Quai A (y = 10..42, acier anthracite + verrière zénithale à +3,70 m, au-dessus de la caméra)
    _boite(R, -2.20, 10.0, -0.70, 42.0, Z0 + 3.62, Z0 + 3.78, ANTHRACITE, 'hbeson')
    _boite(R, 0.70, 10.0, 2.20, 42.0, Z0 + 3.62, Z0 + 3.78, ANTHRACITE, 'hbeson')
    _quad_verre_plafond(G, [(-0.70, 10.0, Z0 + 3.70), (0.70, 10.0, Z0 + 3.70), (0.70, 42.0, Z0 + 3.70), (-0.70, 42.0, Z0 + 3.70)], 1.0, 4.0)
    # Poteaux centraux de l'abri (espacés de 10 m, avec solides précis)
    for yp in (12.0, 22.0, 32.0, 40.0):
        _metal_bloc(Mm, -0.14, yp - 0.14, 0.14, yp + 0.14, Z0, Z0 + 3.62, ANTHRACITE, 'eosn')
        _solide_box(solides, 0.0, yp, 0.18, 0.18, 'zone-poteau', Z0 + 3.62)
        # Traverse supérieure de l'abri
        _boite(R, -2.15, yp - 0.08, 2.15, yp + 0.08, Z0 + 3.50, Z0 + 3.62, ANTHRACITE, 'bsn')

    # Panneaux bleu nuit PONT-CARDINET + écrans prochains départs suspendus haut (au-dessus de camHeight = 2,9 m)
    for yp in (16.5, 36.0):
        _boite(R, -0.06, yp - 1.45, 0.06, yp + 1.45, Z0 + 3.24, Z0 + 3.58, BLEU_QUAI, 'hbeson')
        _quad_tex(M, [(0.07, yp - 1.42, Z0 + 3.26), (0.07, yp + 1.42, Z0 + 3.26), (0.07, yp + 1.42, Z0 + 3.56), (0.07, yp - 1.42, Z0 + 3.56)], (1, 0, 0), SIGN_RECT)
        _quad_tex(M, [(-0.07, yp + 1.42, Z0 + 3.26), (-0.07, yp - 1.42, Z0 + 3.26), (-0.07, yp - 1.42, Z0 + 3.56), (-0.07, yp + 1.42, Z0 + 3.56)], (-1, 0, 0), SIGN_RECT)
    for yp in (26.5,):
        _boite(R, -0.95, yp - 0.08, 0.95, yp + 0.08, Z0 + 3.24, Z0 + 3.60, ANTHRACITE, 'hbeson')
        _quad_tex(M, [(-0.92, yp - 0.09, Z0 + 3.26), (0.92, yp - 0.09, Z0 + 3.26), (0.92, yp - 0.09, Z0 + 3.58), (-0.92, yp - 0.09, Z0 + 3.58)], (0, -1, 0), ECRAN_RECT)
        _quad_tex(M, [(0.92, yp + 0.09, Z0 + 3.26), (-0.92, yp + 0.09, Z0 + 3.26), (-0.92, yp + 0.09, Z0 + 3.58), (0.92, yp + 0.09, Z0 + 3.58)], (0, 1, 0), ECRAN_RECT)

    # Bancs sur Quai A (entre les poteaux, avec solides + mobilier)
    for yp in (17.0, 27.0, 36.0):
        _boite(R, -0.35, yp - 1.05, 0.35, yp + 1.05, Z0 + 0.42, Z0 + 0.50, BOIS, 'hbeson')
        _metal_bloc(Mm, -0.30, yp - 0.90, 0.30, yp - 0.78, Z0, Z0 + 0.42, ANTHRACITE, 'eosn')
        _metal_bloc(Mm, -0.30, yp + 0.78, 0.30, yp + 0.90, Z0, Z0 + 0.42, ANTHRACITE, 'eosn')
        _solide_box(solides, 0.0, yp, 0.38, 1.08, 'zone-banc', Z0 + 0.55)
        mx, my = rl.jeu(0.0, yp)
        mobilier.append(['banc', round(mx, 2), round(my, 2)])

    # Caténaire 25 kV : portiques métalliques + fils de contact
    for yp in (-6.0, 18.0, 42.0, 76.0):
        _metal_bloc(Mm, X_MUR_O + 0.1, yp - 0.16, X_MUR_O + 0.42, yp + 0.16, Z_VOIE, Z0 + 6.4, ACIER_CLAIR, 'eosn')
        _metal_bloc(Mm, X_MUR_E - 0.42, yp - 0.16, X_MUR_E - 0.1, yp + 0.16, Z_VOIE, Z0 + 6.4, ACIER_CLAIR, 'eosn')
        _metal_bloc(Mm, X_MUR_O + 0.1, yp - 0.12, X_MUR_E - 0.1, yp + 0.12, Z0 + 6.1, Z0 + 6.4, ACIER_CLAIR, 'hbeson')
    for xv in (VOIE_3, VOIE_1, VOIE_2):
        for y0, y1 in ((-18.0, Y_ESC1 - 0.6), (Y_HALL1 + 0.6, 92.0)):
            _metal_bloc(Mm, xv - 0.02, y0, xv + 0.02, y1, Z0 + 4.95, Z0 + 5.01, (72, 76, 82), 'heo')
            _metal_bloc(Mm, xv - 0.02, y0, xv + 0.02, y1, Z0 + 5.85, Z0 + 5.91, (72, 76, 82), 'heo')

    # Rames banlieue stationnées : Voie 1 fixe, Voie 2 dans maillages séparés (remplaçables par la navette en PR 5)
    _rame_statique(R, Mm, VOIE_1, 2.0, 46.0)
    _rame_statique(R_v2, Mm_v2, VOIE_2, 2.0, 46.0)


# ------------------------------------------------------------------ 2. escalier + escalator montant (+3,60 m)
def _escalier_montant(R, Mm, G, solides):
    n_marches = 24
    dy = (Y_ESC1 - Y_ESC0) / n_marches
    dz = DZ_HAUT / n_marches

    # Escalier côté ouest (x = -2.35..-0.18)
    for i in range(n_marches):
        y0 = Y_ESC0 + i * dy
        y1 = y0 + dy
        zt = Z0 + (i + 1) * dz
        zb = Z0 + i * dz - 0.15
        _boite(R, -2.35, y0, -0.18, y1, zb, zt, PIERRE if i % 2 == 0 else (222, 216, 204), 'hs')
        # Nez de marche antidérapant
        _boite(R, -2.33, y0, -0.20, y0 + 0.06, zt - 0.01, zt + 0.01, ANTHRACITE, 'h')

    # Escalator inox côté est (x = +0.18..+2.35)
    for i in range(n_marches):
        y0 = Y_ESC0 + i * dy
        y1 = y0 + dy
        zt = Z0 + (i + 1) * dz
        zb = Z0 + i * dz - 0.18
        _metal_bloc(Mm, 0.22, y0, 2.30, y1, zb, zt, INOX, 'hs')
        _boite(R, 0.24, y0, 2.28, y0 + 0.05, zt - 0.01, zt + 0.01, JAUNE_QUAI, 'h')

    # Séparateur central entre escalier et escalator (fin, 32 cm de large, solide précis)
    for i in range(10):
        ya = Y_ESC0 + i * 1.0
        yb = ya + 1.0
        za = _z_rampe((ya + yb) / 2)
        _metal_bloc(Mm, -0.16, ya, 0.16, yb, za - 0.3, za + 0.92, INOX, 'heosn')
        _boite(R, -0.14, ya, 0.14, yb, za + 0.92, za + 1.02, CAOUTCHOUC, 'heo')
    _solide_box(solides, 0.0, (Y_ESC0 + Y_ESC1) / 2, 0.20, (Y_ESC1 - Y_ESC0) / 2, 'zone-escalator', Z_HAUT + 1.0)

    # Garde-corps latéraux vitrés + main courante suivant la rampe (x = ±2.48)
    for sx in (-1.0, 1.0):
        xg = sx * 2.48
        for i in range(10):
            ya = Y_ESC0 + i * 1.0
            yb = ya + 1.0
            za = _z_rampe((ya + yb) / 2)
            _boite(R, xg - 0.08, ya, xg + 0.08, yb, za - 0.4, za + 0.22, ANTHRACITE, 'heosn')
            _quad_verre(G, [(xg, ya, za + 0.22), (xg, yb, za + 0.22), (xg, yb, za + 1.05), (xg, ya, za + 1.05)], 0.5, 0.5)
            _metal_bloc(Mm, xg - 0.06, ya, xg + 0.06, yb, za + 1.05, za + 1.14, INOX, 'heo')
        # Potelets de garde-corps
        for yp in range(48, 59, 2):
            zp = _z_rampe(yp)
            _metal_bloc(Mm, xg - 0.06, yp - 0.05, xg + 0.06, yp + 0.05, zp, zp + 1.12, ANTHRACITE, 'eosn')

    # Cage vitrée de l'ascenseur PMR (décorative, accolée à l'ouest de la trémie)
    _boite(R, -4.10, 54.6, -2.56, 58.0, Z0, Z_HAUT + 3.4, ANTHRACITE, 'h')
    for x0, y0, x1, y1 in ((-4.10, 54.6, -2.56, 54.6), (-4.10, 54.6, -4.10, 58.0)):
        _quad_verre(G, [(x0, y0, Z0 + 0.2), (x1, y1, Z0 + 0.2), (x1, y1, Z_HAUT + 3.2), (x0, y0, Z_HAUT + 3.2)], 1.0, 2.0)
    for cx, cy in ((-4.06, 54.66), (-2.62, 54.66), (-4.06, 57.94)):
        _metal_bloc(Mm, cx - 0.08, cy - 0.08, cx + 0.08, cy + 0.08, Z0, Z_HAUT + 3.4, ANTHRACITE, 'eosn')


# ------------------------------------------------------------------ 3. passerelle vitrée (extension AREP 2024)
def _passerelle_2024(R, Mm, G, solides):
    ys, yn, xo = Y_ESC1 + 0.02, Y_HALL1 + 0.05, X_PASS0 - 0.05
    # Tablier porteur enjambant les voies (retombée sous Z_HAUT)
    _boite(R, xo - 0.15, ys, X_HALL0, yn, Z_HAUT - 0.65, Z_HAUT, BETON_FONCE, 'beson')

    # Paroi vitrée panoramique sud (ouverte au droit de l'escalier x = -2.4..+2.4)
    _boite(R, 2.55, ys - 0.12, X_HALL0, ys + 0.06, Z_HAUT, Z_HAUT + 0.45, ANTHRACITE, 'heosn')
    _quad_verre(G, [(2.55, ys, Z_HAUT + 0.45), (X_HALL0, ys, Z_HAUT + 0.45), (X_HALL0, ys, H_PASS - 0.2), (2.55, ys, H_PASS - 0.2)], 2.0, 1.5)
    for xp in (2.60, 4.5, 6.5, 8.4):
        _metal_bloc(Mm, xp - 0.08, ys - 0.12, xp + 0.08, ys + 0.04, Z_HAUT, H_PASS, ANTHRACITE, 'eosn')

    # Paroi vitrée ouest (vue plongeante sur Quai B et les voies)
    _boite(R, xo - 0.14, ys, xo + 0.04, yn, Z_HAUT, Z_HAUT + 0.45, ANTHRACITE, 'heosn')
    _quad_verre(G, [(xo, ys, Z_HAUT + 0.45), (xo, yn, Z_HAUT + 0.45), (xo, yn, H_PASS - 0.2), (xo, ys, H_PASS - 0.2)], 3.0, 1.5)
    for yp in (58.0, 61.5, 65.0, 68.5, 72.0):
        _metal_bloc(Mm, xo - 0.14, yp - 0.08, xo + 0.02, yp + 0.08, Z_HAUT, H_PASS, ANTHRACITE, 'eosn')

    # Paroi vitrée nord (x = -2.45..8.5)
    _boite(R, xo, yn - 0.06, X_HALL0, yn + 0.14, Z_HAUT, Z_HAUT + 0.45, ANTHRACITE, 'heosn')
    _quad_verre(G, [(xo, yn, Z_HAUT + 0.45), (X_HALL0, yn, Z_HAUT + 0.45), (X_HALL0, yn, H_PASS - 0.2), (xo, yn, H_PASS - 0.2)], 3.0, 1.5)
    for xp in (0.2, 3.0, 5.8, 8.4):
        _metal_bloc(Mm, xp - 0.08, yn - 0.04, xp + 0.08, yn + 0.12, Z_HAUT, H_PASS, ANTHRACITE, 'eosn')

    # Toiture / verrière zénithale de l'extension 2024
    _boite(R, xo - 0.15, ys - 0.15, X_HALL0, ys + 1.8, H_PASS - 0.2, H_PASS + 0.18, ANTHRACITE, 'hbeson')
    _boite(R, xo - 0.15, yn - 1.8, X_HALL0, yn + 0.15, H_PASS - 0.2, H_PASS + 0.18, ANTHRACITE, 'hbeson')
    _quad_verre_plafond(G, [(xo, ys + 1.8, H_PASS), (X_HALL0, ys + 1.8, H_PASS), (X_HALL0, yn - 1.8, H_PASS), (xo, yn - 1.8, H_PASS)], 3.0, 2.0)
    for xp in (-2.4, 0.3, 3.0, 5.7, 8.4):
        _boite(R, xp - 0.10, ys, xp + 0.10, yn, H_PASS - 0.28, H_PASS + 0.05, ANTHRACITE, 'beo')


# ------------------------------------------------------------------ 4. bâtiment voyageurs 1922 (hall, voûtes, commerces, façade)
def _batiment_1922(R, M, Mm, G, solides):
    """Bâtiment voyageurs 1922 en brique claire, hall à voûtes en croix, mosaïques, 2 commerces, marquise et horloge d'angle."""
    ys, yn = Y_ESC1 + 0.02, Y_HALL1 + 0.05
    # Mur sud du hall (x = 8.5..21.5) en brique claire
    _boite(R, X_HALL0, ys - 0.35, X_HALL1, ys + 0.04, Z_HAUT, H_HALL + 0.6, BRIQUE_CLAIRE, 'hs')
    _quad_tex(M, [(X_HALL0, ys + 0.05, Z_HAUT), (X_HALL1, ys + 0.05, Z_HAUT), (X_HALL1, ys + 0.05, H_HALL - 0.8), (X_HALL0, ys + 0.05, H_HALL - 0.8)], (0, 1, 0), BRIQUE_RECT)
    _quad_tex(M, [(X_HALL1, ys - 0.36, Z_HAUT), (X_HALL0, ys - 0.36, Z_HAUT), (X_HALL0, ys - 0.36, H_HALL + 0.5), (X_HALL1, ys - 0.36, H_HALL + 0.5)], (0, -1, 0), BRIQUE_RECT)
    # Frise mosaïque intérieure (sud)
    _quad_tex(M, [(X_HALL0 + 0.1, ys + 0.07, H_HALL - 1.35), (X_HALL1 - 0.1, ys + 0.07, H_HALL - 1.35), (X_HALL1 - 0.1, ys + 0.07, H_HALL - 0.75), (X_HALL0 + 0.1, ys + 0.07, H_HALL - 0.75)], (0, 1, 0), MOSAIQUE_RECT)

    # Grand tableau des départs contre le mur sud du hall (au-dessus de camHeight)
    _boite(R, 12.2, ys + 0.06, 17.8, ys + 0.24, Z_HAUT + 3.25, Z_HAUT + 4.45, ANTHRACITE, 'hbeson')
    _quad_tex(M, [(12.3, ys + 0.25, Z_HAUT + 3.30), (17.7, ys + 0.25, Z_HAUT + 3.30), (17.7, ys + 0.25, Z_HAUT + 4.40), (12.3, ys + 0.25, Z_HAUT + 4.40)], (0, 1, 0), DEPART_RECT)

    # Automates de billets contre le mur sud (avec solides)
    for ax in (13.4, 15.0, 16.6):
        _boite(R, ax - 0.42, ys + 0.08, ax + 0.42, ys + 0.62, Z_HAUT, Z_HAUT + 1.85, (48, 86, 142), 'hbeson')
        _boite(R, ax - 0.30, ys + 0.62, ax + 0.30, ys + 0.65, Z_HAUT + 0.95, Z_HAUT + 1.55, (198, 226, 248), 'n')
        _solide_box(solides, ax, ys + 0.35, 0.45, 0.35, 'zone-automate', Z_HAUT + 1.9)

    # Mur nord du hall (x = 8.5..21.5) avec 2 commerces intégrés en renfoncement
    _boite(R, X_HALL0, yn - 0.04, X_HALL1, yn + 0.45, Z_HAUT, H_HALL + 0.6, BRIQUE_CLAIRE, 'hn')
    _quad_tex(M, [(X_HALL1, yn - 0.05, Z_HAUT), (X_HALL0, yn - 0.05, Z_HAUT), (X_HALL0, yn - 0.05, H_HALL - 0.8), (X_HALL1, yn - 0.05, H_HALL - 0.8)], (0, -1, 0), BRIQUE_RECT)
    _quad_tex(M, [(X_HALL1 - 0.1, yn - 0.07, H_HALL - 1.35), (X_HALL0 + 0.1, yn - 0.07, H_HALL - 1.35), (X_HALL0 + 0.1, yn - 0.07, H_HALL - 0.75), (X_HALL1 - 0.1, yn - 0.07, H_HALL - 0.75)], (0, -1, 0), MOSAIQUE_RECT)

    # Devanture 1 : CAFÉ CARDINET (x = 9.4..14.6) ; Devanture 2 : KIOSQUE DU PONT (x = 15.6..20.6)
    for x0, x1, rect in ((9.4, 14.6, CAFE_RECT), (15.6, 20.6, KIOSQUE_RECT)):
        _boite(R, x0 - 0.12, yn - 0.22, x0, yn - 0.04, Z_HAUT, Z_HAUT + 3.2, ANTHRACITE, 'bes')
        _boite(R, x1, yn - 0.22, x1 + 0.12, yn - 0.04, Z_HAUT, Z_HAUT + 3.2, ANTHRACITE, 'bos')
        _boite(R, x0 - 0.12, yn - 0.24, x1 + 0.12, yn - 0.04, Z_HAUT + 3.12, Z_HAUT + 3.32, ANTHRACITE, 'hbs')
        _quad_tex(M, [(x1, yn - 0.09, Z_HAUT + 0.05), (x0, yn - 0.09, Z_HAUT + 0.05), (x0, yn - 0.09, Z_HAUT + 3.12), (x1, yn - 0.09, Z_HAUT + 3.12)], (0, -1, 0), rect)

    # Ligne de portiques de validation (x = 10.2, largement ouverte au centre y = 61.5..68.5)
    for y0, y1 in ((58.3, 61.3), (68.7, 71.7)):
        _boite(R, 9.85, y0, 10.55, y1, Z_HAUT, Z_HAUT + 1.02, INOX, 'hbeson')
        _boite(R, 9.95, y0 + 0.1, 10.45, y1 - 0.1, Z_HAUT + 1.02, Z_HAUT + 1.08, (46, 134, 88), 'h')
        _solide_box(solides, 10.2, (y0 + y1) / 2, 0.40, (y1 - y0) / 2, 'zone-portique', Z_HAUT + 1.1)

    # Plafond à voûtes en croix du hall 1922 (nervures béton/pierre + caissons lumineux)
    _boite(R, X_HALL0, Y_ESC1 - 0.35, X_HALL1 + 0.35, Y_HALL1 + 0.45, H_HALL, H_HALL + 0.55, PIERRE, 'hbeson')
    for xp in (X_HALL0 + 0.2, 12.8, 17.2, X_HALL1 - 0.2):
        _boite(R, xp - 0.18, Y_ESC1, xp + 0.18, Y_HALL1, H_HALL - 0.55, H_HALL, PIERRE_OMBRE, 'beo')
    for yp in (Y_ESC1 + 0.2, 62.6, 67.4, Y_HALL1 - 0.2):
        _boite(R, X_HALL0, yp - 0.18, X_HALL1, yp + 0.18, H_HALL - 0.55, H_HALL, PIERRE_OMBRE, 'bsn')

    # Façade extérieure est 1922 (x = 21.5) ouvrant sur le parvis rue Cardinet
    # Ouverture centrale large : y = 62.0..68.0 (6 m libres !), flanquée de deux trumeaux en brique claire
    for y0, y1 in ((Y_ESC1 - 0.35, 62.0), (68.0, Y_HALL1 + 0.45)):
        _boite(R, X_HALL1 - 0.05, y0, X_HALL1 + 0.40, y1, Z_HAUT, H_HALL + 0.6, BRIQUE_CLAIRE, 'hsn')
        _quad_tex(M, [(X_HALL1 + 0.41, y0, Z_HAUT), (X_HALL1 + 0.41, y1, Z_HAUT), (X_HALL1 + 0.41, y1, H_HALL + 0.5), (X_HALL1 + 0.41, y0, H_HALL + 0.5)], (1, 0, 0), BRIQUE_RECT)
        _quad_tex(M, [(X_HALL1 - 0.06, y1, Z_HAUT), (X_HALL1 - 0.06, y0, Z_HAUT), (X_HALL1 - 0.06, y0, H_HALL - 0.8), (X_HALL1 - 0.06, y1, H_HALL - 0.8)], (-1, 0, 0), BRIQUE_RECT)
        _solide_box(solides, X_HALL1 + 0.18, (y0 + y1) / 2, 0.26, (y1 - y0) / 2, 'zone-facade', H_HALL + 0.6)
    # Linteau au-dessus de la grande entrée + fronton GARE DE PONT-CARDINET
    _boite(R, X_HALL1 - 0.05, 62.0, X_HALL1 + 0.42, 68.0, Z_HAUT + 3.4, H_HALL + 0.6, PIERRE, 'hb')
    _quad_tex(M, [(X_HALL1 + 0.43, 60.5, Z_HAUT + 3.95), (X_HALL1 + 0.43, 69.5, Z_HAUT + 3.95), (X_HALL1 + 0.43, 69.5, H_HALL + 0.45), (X_HALL1 + 0.43, 60.5, H_HALL + 0.45)], (1, 0, 0), FRONTON_RECT)

    # Marquise d'entrée métallique et vitrée (x = 21.9..24.8, y = 60.4..69.6, z = Z_HAUT + 3.55)
    _boite(R, X_HALL1 + 0.40, 60.4, X_HALL1 + 3.30, 69.6, Z_HAUT + 3.50, Z_HAUT + 3.68, ANTHRACITE, 'heosn')
    _quad_verre_plafond(G, [(X_HALL1 + 0.55, 60.6, Z_HAUT + 3.60), (X_HALL1 + 3.15, 60.6, Z_HAUT + 3.60), (X_HALL1 + 3.15, 69.4, Z_HAUT + 3.60), (X_HALL1 + 0.55, 69.4, Z_HAUT + 3.60)], 1.5, 3.0)
    for ym in (60.6, 63.6, 66.4, 69.4):
        _metal_bloc(Mm, X_HALL1 + 0.40, ym - 0.05, X_HALL1 + 3.25, ym + 0.05, Z_HAUT + 3.42, Z_HAUT + 3.54, ANTHRACITE, 'bsn')

    # Horloge d'angle iconique 1922 (à l'angle sud-est de la façade, visible depuis tout le parvis)
    hx, hy, hz = X_HALL1 + 0.85, Y_ESC1 - 0.15, Z_HAUT + 4.05
    _metal_bloc(Mm, X_HALL1 + 0.35, hy - 0.08, hx + 0.1, hy + 0.08, hz - 0.08, hz + 0.08, ANTHRACITE, 'hbeson')
    _boite(R, hx - 0.55, hy - 0.14, hx + 0.55, hy + 0.14, hz - 0.55, hz + 0.55, ANTHRACITE, 'hbeson')
    _quad_tex(M, [(hx - 0.52, hy + 0.15, hz - 0.52), (hx + 0.52, hy + 0.15, hz - 0.52), (hx + 0.52, hy + 0.15, hz + 0.52), (hx - 0.52, hy + 0.15, hz + 0.52)], (0, 1, 0), CLOCK_RECT)
    _quad_tex(M, [(hx + 0.52, hy - 0.15, hz - 0.52), (hx - 0.52, hy - 0.15, hz - 0.52), (hx - 0.52, hy - 0.15, hz + 0.52), (hx + 0.52, hy - 0.15, hz + 0.52)], (0, -1, 0), CLOCK_RECT)


# ------------------------------------------------------------------ 5. parvis rue Cardinet (sans Parc MLK pour l'instant)
def _parvis_cardinet(R, M, Mm, solides, mobilier, rl):
    # Retombée sud du pont Cardinet (y = 58.0, x = 21.5..36.0)
    _boite(R, X_HALL1, Y_ESC1 - 0.35, X_PARVIS1 + 1.5, Y_ESC1 + 0.05, Z_VOIE, Z_HAUT, BETON_FONCE, 's')
    # Garde-corps métallique du pont Cardinet côté sud (y = 58.0, surplombant la tranchée)
    _boite(R, X_HALL1 + 0.4, Y_ESC1 - 0.16, X_PARVIS1 + 0.2, Y_ESC1 + 0.04, Z_HAUT, Z_HAUT + 0.32, PIERRE_OMBRE, 'hsn')
    _boite(R, X_HALL1 + 0.4, Y_ESC1 - 0.12, X_PARVIS1 + 0.2, Y_ESC1, Z_HAUT + 1.04, Z_HAUT + 1.12, ANTHRACITE, 'hsn')
    for xp in np.arange(X_HALL1 + 0.8, X_PARVIS1 + 0.1, 1.2):
        _metal_bloc(Mm, xp - 0.04, Y_ESC1 - 0.10, xp + 0.04, Y_ESC1 - 0.02, Z_HAUT + 0.32, Z_HAUT + 1.04, ANTHRACITE, 'eosn')

    # Clôture / muret ouest entre le hall 1922 et le nord du parvis (x = 21.5, y = 72.4..82.2)
    _boite(R, X_HALL1 - 0.12, Y_HALL1 + 0.40, X_HALL1 + 0.32, Y_PARVIS1 + 0.30, Z_HAUT, Z_HAUT + 1.45, BRIQUE_CLAIRE, 'heosn')

    # Bord nord du parvis (y = 82.0, x = 21.5..35.2) : muret bas + jardinières végétalisées
    _boite(R, X_HALL1 + 0.2, Y_PARVIS1 - 0.05, X_PARVIS1 + 0.4, Y_PARVIS1 + 0.55, Z_HAUT, Z_HAUT + 0.95, PIERRE_OMBRE, 'hsn')
    for xp in (23.8, 27.4, 31.0, 33.8):
        _boite(R, xp - 1.1, Y_PARVIS1 - 0.02, xp + 1.1, Y_PARVIS1 + 0.52, Z_HAUT + 0.95, Z_HAUT + 1.55, VERDURE, 'heosn')

    # Bord est du parvis (x = 35.0, rue Cardinet) : muret/jardinières + potelets + immeubles Batignolles en décor
    _boite(R, X_PARVIS1, Y_ESC1, X_PARVIS1 + 0.50, Y_PARVIS1 + 0.55, Z_HAUT, Z_HAUT + 0.72, PIERRE_OMBRE, 'heosn')
    for yp in (61.0, 67.0, 73.0, 79.0):
        _boite(R, X_PARVIS1 + 0.05, yp - 1.4, X_PARVIS1 + 0.48, yp + 1.4, Z_HAUT + 0.72, Z_HAUT + 1.42, VERDURE, 'heosn')

    # Immeubles haussmanniens / Batignolles en décor de fond de l'autre côté de la rue Cardinet (x = 40..46)
    for y0, y1, h in ((52.0, 66.0, 18.0), (66.0, 80.0, 21.0), (80.0, 94.0, 17.5)):
        _boite(R, 41.0, y0, 47.0, y1, Z_HAUT, Z_HAUT + h, HAUSS_PIERRE, 'hsn')
        _quad_tex(M, [(40.98, y1, Z_HAUT), (40.98, y0, Z_HAUT), (40.98, y0, Z_HAUT + h), (40.98, y1, Z_HAUT + h)], (-1, 0, 0), HAUSS_RECT)
        _boite(R, 41.2, y0, 47.0, y1, Z_HAUT + h, Z_HAUT + h + 3.2, HAUSS_TOIT, 'heosn')

    # Bancs et lampadaires parisiens sur le parvis (avec solides + mobilier)
    for bx, by in ((28.0, 61.5), (28.0, 75.5), (32.0, 70.0)):
        _boite(R, bx - 1.05, by - 0.35, bx + 1.05, by + 0.35, Z_HAUT + 0.42, Z_HAUT + 0.50, BOIS, 'hbeson')
        _metal_bloc(Mm, bx - 0.85, by - 0.28, bx - 0.73, by + 0.28, Z_HAUT, Z_HAUT + 0.42, ANTHRACITE, 'eosn')
        _metal_bloc(Mm, bx + 0.73, by - 0.28, bx + 0.85, by + 0.28, Z_HAUT, Z_HAUT + 0.42, ANTHRACITE, 'eosn')
        _solide_box(solides, bx, by, 1.08, 0.38, 'zone-banc', Z_HAUT + 0.55)
        mx, my = rl.jeu(bx, by)
        mobilier.append(['banc', round(mx, 2), round(my, 2)])

    for lx, ly in ((25.5, 60.0), (32.5, 60.0), (25.5, 79.0), (32.5, 79.0)):
        _metal_bloc(Mm, lx - 0.12, ly - 0.12, lx + 0.12, ly + 0.12, Z_HAUT, Z_HAUT + 3.6, ANTHRACITE, 'eosn')
        _boite(R, lx - 0.22, ly - 0.22, lx + 0.22, ly + 0.22, Z_HAUT + 3.6, Z_HAUT + 4.1, (246, 236, 198), 'heosn')
        _solide_box(solides, lx, ly, 0.18, 0.18, 'zone-reverbere', Z_HAUT + 4.1)
        mx, my = rl.jeu(lx, ly)
        mobilier.append(['reverbere', round(mx, 2), round(my, 2)])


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

    _tranchee_et_quais(R, M, Mm, G, solides, mobilier, rl, R_v2, Mm_v2)
    _escalier_montant(R, Mm, G, solides)
    _passerelle_2024(R, Mm, G, solides)
    _batiment_1922(R, M, Mm, G, solides)
    _parvis_cardinet(R, M, Mm, solides, mobilier, rl)

    Fe = _peindre_sol()
    sol = _mailler_sol(Fe)
    tex_sol = Fe.rendre()
    tex_atlas, tex_mask = _texture_atlas()
    tex_verre = _texture_verre()

    mailles = [
        dict(nom=nom + '-sol', mat='z-sol', m=sol, ombre=1),
        dict(nom=nom + '-murs', mat='z-mur-dos', m=M, ombre=0),
        dict(nom=nom + '-charpente', mat='vcFlat', m=R, ombre=0),
        dict(nom=nom + '-metal', mat='vcMetal', m=Mm, ombre=0),
        dict(nom='rame-v2-brut', mat='vcFlat', m=R_v2, ombre=0),
        dict(nom='rame-v2-metal', mat='vcMetal', m=Mm_v2, ombre=0),
        dict(nom=nom + '-verre', mat='z-verre', m=G, ordre=1, ombre=0),
    ]
    for e in mailles:
        rl.maille(e['m'])
        if e['mat'] == 'z-verre':
            e['m'].a.pop('normal', None)
            e['m'].attrs.pop('normal', None)
        e['plans'] = 1

    mats = [
        dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, coul=[1, 1, 1], sel=1),
        dict(nom='z-mur-dos', base='t38-vitres', tex={'map': 'atlas', 'roughnessMap': 'atlas-m', 'metalnessMap': 'atlas-m'}, coul=[1.68, 1.62, 1.52]),
        dict(nom='z-verre', base='nappe-eau', tex={'map': 'verre'}, coul=[1, 1, 1]),
    ]
    textures = [*tex_sol, tex_atlas, tex_mask, tex_verre]

    # Aires marchables (3 boîtes raccordées : Quai A + escalier, Passerelle + Hall 1922, Parvis rue Cardinet)
    aire_local = [
        [0.0, 29.5, QUAI_AIRE_HW, 31.5],          # y = -2.0..61.0 (Quai A + escalier/escalator + raccord passerelle)
        [10.30, 65.0, 12.70, 7.0],                # x = -2.40..23.00, y = 58.0..72.0 (Passerelle vitrée + Hall 1922 + seuil parvis)
        [28.40, 70.0, 6.60, 12.0],                # x = 21.80..35.00, y = 58.0..82.0 (Parvis rue Cardinet, hors muret ouest)
    ]
    aire = [rl.boite(b) for b in aire_local]
    solides_jeu = [rl.solide(s) for s in solides]
    trottoirs = [
        [list(rl.jeu(-2.1, 2.0)), list(rl.jeu(2.1, 2.0)), list(rl.jeu(2.1, 16.0)), list(rl.jeu(-2.1, 16.0))],
        [list(rl.jeu(-2.1, 16.0)), list(rl.jeu(2.1, 16.0)), list(rl.jeu(2.1, 46.5)), list(rl.jeu(-2.1, 46.5))],
        [list(rl.jeu(-1.6, 59.5)), list(rl.jeu(20.6, 59.5)), list(rl.jeu(20.6, 70.5)), list(rl.jeu(-1.6, 70.5))],
        [list(rl.jeu(22.5, 59.5)), list(rl.jeu(34.0, 59.5)), list(rl.jeu(34.0, 80.5)), list(rl.jeu(22.5, 80.5))],
    ]

    gens = [
        [*[round(v, 2) for v in rl.jeu(lx, ly)], round(rl.a + h, 3)]
        for lx, ly, h in ((-1.1, 6.5, 0.0), (1.1, 10.0, math.pi), (-1.2, 14.5, 0.2), (1.2, 24.0, -0.3))
    ]
    sim = {'aire': aire, 'solides': solides_jeu, 'trottoirs': trottoirs}
    vie = {'gens': gens, 'garees': [], 'mobilier': mobilier, 'pelouses': []}
    releve = {'quai_a': '5.1x48m', 'passerelle': '10.9x14m', 'hall_1922': '13.0x14m', 'parvis': '13.5x24m', 'denivele': '+3.6m'}
    return sim, vie, mailles, textures, mats, releve, []
