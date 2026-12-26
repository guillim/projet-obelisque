#!/usr/bin/env python3
"""Les yeux des niveaux allégés (T437, B794) : vus de face, les yeux du modèle entier de chaque personne du paquet, peints dans une petite
vignette. Un niveau allégé a perdu ses globes et ses paupières : son triangle d'orbite lit l'intérieur sombre de l'atlas (deux trous). Le
nuanceur y lit donc la vignette, au même endroit du visage (z, y au repos), à tous les niveaux au-delà du plus proche.

Usage (depuis la racine ; mêmes dépendances que foule.py) : python3 tools/humans/yeux.py [planche.png] -> client/src/yeux-data.ts
À relancer quand un modèle du paquet change (t437-yeux.test.ts compare l'empreinte des géométries et échoue sinon)."""
import base64, io, json, os, sys, zlib
import numpy as np
from PIL import Image
from foule import ICI, RACINE, atlas, geo

LARGE, HAUT = 96, 32                              # texels d'une vignette
DZ, DY = 0.052, 0.0175                            # demi-fenêtre (m) autour du milieu des deux yeux
FIN = 6                                           # rayons par texel et par côté
OEIL = (0.1325, 0.975, 0.035, 0.0233)             # place du globe dans l'atlas de tous les modèles (clignement de proches.ts)
OMBRE = (0.5, 0.0022)                             # ombre de la paupière du haut sur le globe : force, portée (m)

def tirer(P, U, T, y0):
    """Lancer de rayons de face (vers -x) sur la fenêtre : uv du premier triangle touché, et profondeur."""
    w, h = LARGE * FIN, HAUT * FIN
    X = (P[:, 2] / DZ * 0.5 + 0.5) * w; Y = (0.5 - (P[:, 1] - y0) / DY * 0.5) * h
    prof = np.full((h, w), -9.0); uv = np.zeros((h, w, 2))
    for a, b, c in T:
        x, y = X[[a, b, c]], Y[[a, b, c]]; x0, x1, ya, yb = max(0, int(x.min())), min(w, int(np.ceil(x.max()))), max(0, int(y.min())), min(h, int(np.ceil(y.max())))
        if x1 <= x0 or yb <= ya: continue
        d = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if abs(d) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(ya, yb) + 0.5)
        k1 = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / d; k2 = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / d; k0 = 1 - k1 - k2
        z = k0 * P[a, 0] + k1 * P[b, 0] + k2 * P[c, 0]; m = (np.minimum(np.minimum(k0, k1), k2) >= -1e-6) & (z > prof[ya:yb, x0:x1])
        prof[ya:yb, x0:x1][m] = z[m]; uv[ya:yb, x0:x1][m] = (k0[..., None] * U[a] + k1[..., None] * U[b] + k2[..., None] * U[c])[m]
    return uv, prof

def vignette(C, P, U, T):
    dans = lambda uv: np.hypot((uv[..., 0] - OEIL[0]) / OEIL[2], (uv[..., 1] - OEIL[1]) / OEIL[3]) < 1
    g = dans(U) & (P[:, 1] > P[:, 1].max() - 0.3); y0 = float(P[g, 1].mean()); uv, prof = tirer(P, U, T, y0); H, W = C.shape[:2]
    c = C[np.clip((uv[..., 1] * H).astype(int), 0, H - 1), np.clip((uv[..., 0] * W).astype(int), 0, W - 1), :3]; globe = dans(uv)
    # ombre de la paupière du haut : distance, vers le haut, au premier point qui n'est pas du globe
    pas = 2 * DY / globe.shape[0]; d = np.zeros(globe.shape); l = np.zeros(globe.shape[1])
    for j in range(globe.shape[0]): l = np.where(globe[j], l + pas, 0); d[j] = l
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4) * np.where(globe, 1 - OMBRE[0] * np.exp(-d / OMBRE[1]), 1)[..., None]
    moy = lambda a: a.reshape(HAUT, FIN, LARGE, FIN, -1).mean(axis=(1, 3)); lin = moy(lin); peau = 1 - moy(globe.astype(float))
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-9) ** (1 / 2.4) - 0.055)
    return np.concatenate([s, peau], axis=2), y0, float(np.median(prof[prof > -9]))

def main():
    tex = os.path.join(RACINE, 'client', 'public', 'tex'); vues, meta = [], []; crc = 0
    for m in json.load(open(os.path.join(ICI, 'proches', 'modeles.json'))):
        base = os.path.join(tex, f"{m.get('version', 'p4')}-{m['nom']}"); crc = zlib.crc32(open(base + '-geo.txt', 'rb').read(), crc)
        _, P, U, _, _, listes = geo(base + '-geo.txt'); T = np.concatenate([i for coupe, i in listes if not coupe])
        v, y, x = vignette(atlas(base + '-c.ktx2.txt', True), P, U, T); vues.append(v); meta.append({'nom': m['nom'], 'y': round(y, 4), 'x': round(x, 4)})
    im = (np.clip(np.concatenate(vues), 0, 1) * 255 + 0.5).astype(np.uint8); o = io.BytesIO()
    # couleur, puis part de peau en gris à droite : une image sans alpha, que le navigateur ne prémultiplie pas
    deux = np.concatenate([im[..., :3], np.repeat(im[..., 3:], 3, axis=2)], axis=1); Image.fromarray(deux).save(o, 'WEBP', quality=88, method=6)
    if len(sys.argv) > 1: Image.fromarray(deux).resize((LARGE * 12, HAUT * 6 * len(vues)), Image.NEAREST).save(sys.argv[1])
    with open(os.path.join(RACINE, 'client', 'src', 'yeux-data.ts'), 'w') as f:
        f.write('// Produit par tools/humans/yeux.py (T437) : ne pas modifier à la main. Yeux de face des modèles du paquet, une vignette par modèle.\n')
        f.write(f"export const YEUX_META = {json.dumps({'large': LARGE, 'haut': HAUT, 'dz': DZ, 'dy': DY, 'crc': crc, 'modeles': meta}, separators=(',', ':'))};\n")
        f.write(f"export const YEUX_IMG = 'data:image/webp;base64,{base64.b64encode(o.getvalue()).decode()}';\n")
    print(len(o.getvalue()), 'octets', meta)

main()
