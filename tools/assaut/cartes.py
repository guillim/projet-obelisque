"""Décor de l'Assaut (T1433) : encodage WebP des cartes et des textures. `cartes.py <dossier>` lit liste.json : [{ nom, l, h, n (canaux), fichier brut ou png, q, prefixe }]."""
import json, os, sys
import numpy as np
from PIL import Image

D = sys.argv[1]
for c in json.load(open(os.path.join(D, 'liste.json'))):
    if c['source'].endswith('.png'): im = Image.open(os.path.join(D, c['source'])).convert('L')
    else:
        a = np.fromfile(os.path.join(D, c['source']), 'u1').reshape(c['h'], c['l'], c['n']); im = Image.fromarray(a[..., 0] if c['n'] == 1 else a)
    im.save(os.path.join(D, c['nom'] + '.webp'), quality=c['q'], method=6, **({'lossless': True} if c['q'] > 100 else {}))
    print(c['nom'], os.path.getsize(os.path.join(D, c['nom'] + '.webp')))
