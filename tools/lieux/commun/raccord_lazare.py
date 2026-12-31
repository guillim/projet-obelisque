"""Raccord de `havre` à l'intérieur de la gare, `lazare` (travées 6, 7, 8 de la cour de Rome).

Une étape de la construction de `havre` (`style.lazare` de sa fiche, `brouillon.py`), depuis T668b : la branche principale tirait
son paquet v14 du v13 déjà écrit, hors de la chaîne ; le lieu rebâti de sa fiche (rue d'Amsterdam ouverte) perdait donc ce raccord.
  - Les vitrages des travées 6, 7, 8 (21 triangles à d = -0,75) et le reflet d'immeuble derrière la façade (2 triangles à
    d = 17,50) passent de `havre-verre` à `loin-lazare-verre`, que `lazare` masque (`remplace`) dès son ouverture.
  - La barrière `porte-lazare` (3 barrières de 3,5 m à bandes rouges et blanches, 156 triangles, `vcFlat`) ferme les trois baies."""
import copy
import math

import numpy as np

# Repère local de `lazare` (porte centrale, travée 7, nu extérieur d = -1,25)
LAZ_X, LAZ_Y, LAZ_CAP = -229.74, 1189.756, 126.54
PAS_BAIE = 75.1 / 15.0
BAIE_L = 3.5


def _srgb_to_lin(rgb):
    out = []
    for v in rgb:
        s = v / 255.0
        out.append(s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4)
    return out


def _jeu_pos(lx, ly, lz):
    """Repère local `lazare` → repère Three.js du jeu (x, z, -y)."""
    a = math.radians(LAZ_CAP - 90.0)
    ca, sa = math.cos(a), math.sin(a)
    gx = LAZ_X + lx * ca - ly * sa
    gy = LAZ_Y + lx * sa + ly * ca
    return (gx, lz, -gy)


def _jeu_nor(nx, ny, nz):
    a = math.radians(LAZ_CAP - 90.0)
    ca, sa = math.cos(a), math.sin(a)
    gx = nx * ca - ny * sa
    gy = nx * sa + ny * ca
    return (gx, nz, -gy)


def _construire_porte_lazare():
    """3 barrières de 3,5 m (travées 6, 7, 8) rouges et blanches, 156 triangles au total (`vcFlat`)."""
    pos, nor, col, idx = [], [], [], []
    rouge = _srgb_to_lin((196, 36, 32))
    blanc = _srgb_to_lin((242, 240, 234))
    acier = _srgb_to_lin((82, 88, 96))

    def quad(pts, n, c):
        k = len(pos) // 3
        tn = _jeu_nor(*n)
        for p in pts:
            pos.extend(_jeu_pos(*p))
            nor.extend(tn)
            col.extend(c)
        idx.extend([k, k + 1, k + 2, k, k + 2, k + 3])

    y_bar = 0.08
    for bi in (-1, 0, 1):
        xc = bi * PAS_BAIE
        x0, x1 = xc - BAIE_L / 2.0, xc + BAIE_L / 2.0
        # 2 poteaux d'acier (4 faces × 2 tris = 8 tris chacun → 16 tris par travée)
        for px in (x0 + 0.08, x1 - 0.08):
            pw, pd, z0, z1 = 0.045, 0.045, 0.0, 1.08
            quad([(px - pw, y_bar - pd, z0), (px + pw, y_bar - pd, z0), (px + pw, y_bar - pd, z1), (px - pw, y_bar - pd, z1)], (0, -1, 0), acier)
            quad([(px + pw, y_bar + pd, z0), (px - pw, y_bar + pd, z0), (px - pw, y_bar + pd, z1), (px + pw, y_bar + pd, z1)], (0, 1, 0), acier)
            quad([(px - pw, y_bar + pd, z0), (px - pw, y_bar - pd, z0), (px - pw, y_bar - pd, z1), (px - pw, y_bar + pd, z1)], (-1, 0, 0), acier)
            quad([(px + pw, y_bar - pd, z0), (px + pw, y_bar + pd, z0), (px + pw, y_bar + pd, z1), (px + pw, y_bar - pd, z1)], (1, 0, 0), acier)
        # Planche horizontale à 6 bandes alternées rouge/blanc (3 faces × 2 tris = 6 tris par bande → 36 tris par travée)
        z_b, z_t, hd = 0.72, 1.04, 0.05
        n_seg = 6
        for k in range(n_seg):
            sa = x0 + (x1 - x0) * k / n_seg
            sb = x0 + (x1 - x0) * (k + 1) / n_seg
            c = rouge if k % 2 == 0 else blanc
            quad([(sa, y_bar - hd, z_b), (sb, y_bar - hd, z_b), (sb, y_bar - hd, z_t), (sa, y_bar - hd, z_t)], (0, -1, 0), c)
            quad([(sb, y_bar + hd, z_b), (sa, y_bar + hd, z_b), (sa, y_bar + hd, z_t), (sb, y_bar + hd, z_t)], (0, 1, 0), c)
            quad([(sa, y_bar - hd, z_t), (sb, y_bar - hd, z_t), (sb, y_bar + hd, z_t), (sa, y_bar + hd, z_t)], (0, 0, 1), c)

    return {
        'position': np.asarray(pos, dtype=np.float32).reshape(-1, 3),
        'normal': np.asarray(nor, dtype=np.float32).reshape(-1, 3),
        'color': np.asarray(col, dtype=np.float32).reshape(-1, 3),
    }, np.asarray(idx, dtype=np.uint16)


def raccorder(nom, mailles, neuf):
    """Les maillages de `nom` (repère du jeu, après l'arrondi), le vitrage des trois portes mis à part et la barrière ajoutée. `neuf` : un relief vide."""
    e = next(e for e in mailles if e['nom'] == nom + '-verre'); m = e['m']; n = m.n()
    idx = np.array(m.idx).reshape(-1, 3); A = {k: np.asarray(v, float).reshape(n, -1) for k, v in m.a.items()}; pos = A['position']
    # coordonnées dans le repère de la façade de la gare (s le long, d en profondeur)
    c0, b = math.radians(34.7), math.radians(1.84)
    dx, dy = pos[:, 0] + 43.0, -pos[:, 2] - 1063.0
    sx, sy = dx * math.cos(c0) + dy * math.sin(c0) - 0.5, dy * math.cos(c0) - dx * math.sin(c0) - 214.4
    s, dd, hz = (sx * math.cos(b) + sy * math.sin(b))[idx], (sy * math.cos(b) - sx * math.sin(b))[idx], pos[:, 1][idx]
    porte = (s.min(1) > -119.5 + 6 * PAS_BAIE - 0.15) & (s.max(1) < -119.5 + 9 * PAS_BAIE + 0.15) & (np.abs(dd.mean(1) + 0.75) < 0.15) & (hz.max(1) < 6.0)
    # le grand reflet de l'immeuble d'en face (d = 17,50) couperait l'intérieur de `lazare`
    reflet = (np.abs(dd.mean(1) - 17.50) < 0.25) & (s.min(1) < -80.0) & (s.max(1) > -80.0)
    part = porte | reflet
    assert int(part.sum()) == 23, 'attendu 23 triangles de vitrage pour `lazare`, trouvé %d' % part.sum()
    loin = copy.copy(m)
    for cible, garde in ((m, ~part), (loin, part)):
        k, inv = np.unique(idx[garde], return_inverse=True); cible.idx = [int(i) for i in inv.reshape(-1)]; cible.a = {a: v[k].reshape(-1).tolist() for a, v in A.items()}
    att, ix = _construire_porte_lazare(); B = neuf(); B.a = {k: [float(x) for x in v.reshape(-1)] for k, v in att.items()}; B.idx = [int(i) for i in ix]
    return mailles + [dict(e, nom='loin-lazare-verre', m=loin), dict(nom='porte-lazare', mat='vcFlat', m=B, plans=1)]
