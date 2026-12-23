#!/usr/bin/env python3
"""Ciel photo du paquet chargé après le départ (T80, B174) : une photo CC0 de ciel d'été → client/public/tex/v1-ciel.jpg.txt.

Source CC0, à télécharger dans tools/tex/raw/ (ignoré par git, jamais commité) :
  Poly Haven « Kloofendal 48d Partly Cloudy (Pure Sky) »  https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
  (aperçu JPG 8k tone-mappé, 8192 × 4096 ; licence CC0 1.0 : https://polyhaven.com/license)

Ce que fait le script (le jeu ne fait plus que décoder, poser son soleil et son voile d'horizon, puis envoyer) :
  1. tourne la photo pour que son soleil (le pixel le plus clair) soit à l'azimut du soleil du jeu (colonne 0,064 × largeur,
     `skyTexture` de client/src/decor/ciel.ts) ; il est à 47° de hauteur, le nôtre à 30° ;
  2. garde l'hémisphère du haut, réduit à 2048 × 512 (la taille de la toile du ciel intégré) ;
  3. efface le soleil de la photo (le jeu dessine le sien, plus bas au même azimut : sans cela, deux soleils) : le disque brûlé
     et son éblouissement sont remplacés par la couleur de l'anneau qui les entoure ;
  4. ramène le bleu du ciel entre les nuages à celui du ciel intégré à 29° de hauteur (BLEU ci-dessous, la table `fond` de
     ciel.ts) par une courbe par canal (la photo est plus sombre et plus violette) : le blanc des nuages reste blanc ;
  5. écrit un JPEG d'au plus MAX octets une fois en base64 (l'hébergeur d'artefacts refuse les binaires : même règle que pack.py).

Usage : pip install pillow numpy ; python3 tools/tex/ciel.py [--bin]   (changer VERSION ici et CIEL_VERSION dans ciel-photo.ts ensemble)
"""
import base64, io, os, sys
import numpy as np
from PIL import Image

VERSION = 'v1'
ICI = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ICI, 'raw', 'kloofendal_48d_partly_cloudy_puresky.jpg')
PUB = os.path.join(ICI, '..', '..', 'client', 'public', 'tex')
W, H, SOLEIL_U = 2048, 512, 0.064
BLEU = (84, 140, 194)      # ciel intégré à 29° de hauteur (table `fond`, ligne 0.32)
MAX = 150_000              # octets envoyés (base64)

def main():
    src = np.asarray(Image.open(RAW).convert('RGB'), dtype=np.float32)
    h2 = src.shape[0] // 2
    lum = src[:h2].sum(axis=2)
    # le soleil : centre de masse des pixels brûlés (le pixel le plus clair seul hésite sur un plateau saturé)
    ys, xs = np.nonzero(lum >= lum.max() - 3)
    ang = xs / src.shape[1] * 2 * np.pi
    sx = (np.arctan2(np.sin(ang).mean(), np.cos(ang).mean()) % (2 * np.pi)) / (2 * np.pi) * src.shape[1]
    sy = ys.mean()
    print(f'soleil de la photo : colonne {sx:.0f} / {src.shape[1]}, hauteur {90 * (1 - sy / h2):.1f}°')
    src = np.roll(src, int(round(SOLEIL_U * src.shape[1] - sx)), axis=1)[:h2]
    im = Image.fromarray(src.astype(np.uint8)).resize((W, H), Image.LANCZOS)
    a = np.asarray(im, dtype=np.float32)
    # 3. soleil effacé : fondu vers la moyenne de l'anneau, sur un rayon de 12° (la toile se replie en azimut)
    cx, cy, R = SOLEIL_U * W, sy / h2 * H, 12 / 90 * H
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dx = np.abs(xx - cx); dx = np.minimum(dx, W - dx)
    d = np.hypot(dx, yy - cy)
    anneau = a[(d > R) & (d < R * 1.35)].mean(axis=0)
    t = np.clip((R - d) / (R * 0.5), 0, 1); t = (t * t * (3 - 2 * t))[..., None]
    a = a * (1 - t) + anneau * t
    # 4. bleu du ciel ramené à celui du jeu par une courbe (puissance par canal) : le bleu de référence devient BLEU, le blanc
    # reste blanc. Un gain par canal (premier essai : × 1,33, 1,67, 1,40) virait au cyan près de l'horizon, où la photo est déjà claire.
    mn, mx = a.min(axis=2), a.max(axis=2)
    bande = (yy > H * 0.6) & (yy < H * 0.72) & (dx > W * 0.17) & (mn / np.maximum(mx, 1) < 0.56)   # 25° à 36° de hauteur, loin du soleil, bleu franc
    ref = np.median(a[bande], axis=0)
    courbe = np.clip(np.log(np.array(BLEU) / 255) / np.log(ref / 255), 0.4, 1.2)
    print(f'bleu de la photo {ref.round(0)} → exposants {courbe.round(3)} ; {bande.sum()} pixels de référence')
    a = 255 * (a / 255) ** courbe
    im = Image.fromarray(a.round().astype(np.uint8))
    binaire = '--bin' in sys.argv
    for q in range(90, 40, -2):
        buf = io.BytesIO(); im.save(buf, 'JPEG', quality=q, optimize=True, progressive=True)
        data = buf.getvalue() if binaire else base64.b64encode(buf.getvalue())
        if len(data) <= MAX: break
    os.makedirs(PUB, exist_ok=True)
    nom = os.path.join(PUB, f'{VERSION}-ciel.jpg' + ('' if binaire else '.txt'))
    open(nom, 'wb').write(data)
    lin = (a / 255) ** 2.2
    e = (1 - (np.arange(H) + 0.5) / H) * np.pi / 2; p = (np.sin(e) * np.cos(e))[:, None, None]
    print(f'{os.path.relpath(nom)} : {len(data)} octets envoyés (JPEG qualité {q}, {len(buf.getvalue())} octets), moyenne linéaire pondérée {((lin * p).sum(axis=(0, 1)) / (p.sum() * W)).round(3)}')

main()
