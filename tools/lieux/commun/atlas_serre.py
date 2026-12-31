"""L'atlas des façades sans les rangs qu'aucun mur d'un lieu ne lit (T570, `style.atlas_vide` : [premier, dernier] rang sur 2048, du pied vers le haut) : la place
de la feuille des commerces dans la mémoire du téléphone. `serrer` : à la toute fin de la construction ; `rendre` : l'inverse, pour un lieu voisin qui relit ces murs."""
import io

import numpy as np
from PIL import Image

from zones_outils import webp

H, BORD = 2048, 4


def mur(mat): return mat.startswith('z-mur') and mat != 'z-mur-opera'


def serrer(mailles, textures, vide, qualite=80):
    a, b = vide; assert a % 8 == 0 and b % 8 == 0
    for e in mailles:
        if not mur(e['mat']): continue
        uv = np.array(e['m'].a['uv'], float).reshape(-1, 2); v = uv[:, 1] * H; T = v[np.array(e['m'].idx).reshape(-1, 3)]; assert ((T.max(1) < a - BORD) | (T.min(1) > b + BORD)).all(), (e['nom'], 'lit les rangs', vide)
        uv[:, 1] = np.round(np.where(v > b, v - (b - a), v) / (H - b + a) * H) / H; e['m'].a['uv'] = uv.reshape(-1).tolist()

    def couper(t):
        k = H // t['h']; n = lambda v: np.concatenate([v[:a // k], v[b // k:]]); h = t['h'] - (b - a) // k
        return dict(t, h=h, data=n(np.frombuffer(bytes(t['data']), np.uint8).reshape(t['h'], t['l'], t['c'])).tobytes()) if t['c'] else dict(t, h=h, data=webp(np.ascontiguousarray(n(np.asarray(Image.open(io.BytesIO(t['data'])).convert('RGB')))), qualite))
    return [couper(t) if t['nom'] in ('facade', 'facade-m') else t for t in textures]


def rendre(uv, vide):
    a, b = vide; v = uv[:, 1] * (H - b + a); return np.stack([uv[:, 0], np.where(v > a, v + (b - a), v) / H], 1).astype(uv.dtype)
