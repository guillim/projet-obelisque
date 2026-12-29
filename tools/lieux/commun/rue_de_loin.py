"""T702 : les réverbères et les voitures garées d'un lieu, dans la vue lointaine qu'en donne son voisin.

Tant qu'un lieu n'est pas ouvert, son voisin le montre en `loin-<lieu>-*` : façades, feuillages et sol, mais ni réverbère ni voiture, qui
paraissaient d'un coup à l'ouverture, à 60 m de la porte. `vue.silhouettes` { `zone` [x0, y0, x1, y1] : les copies prises (mètres du jeu),
`copies` [[modèle léger, lot]], `autos` [x0, y0, x1, y1] (la même pour les voitures) } les pose à leur vraie place, au cap et à la teinte des vraies, versés dans `<pre>-volumes` :
aucun appel de plus. À ajouter dans le lieu montré : `catalogue.gareesVues` 1 (ses vraies voitures sont là dès l'image de l'échange, sans
le fondu d'entrée de vie-zones.ts). La zone s'arrête à ce que le jeu dessine encore après l'échange : 170 m pour une voiture (au-delà elle
se dissout, `AUTO_M`), 220 m pour un réverbère ; plus loin, une silhouette disparaîtrait à l'ouverture."""
import math

import numpy as np

import vue_lointaine as VL

VERRE, PNEU = (0.012, 0.015, 0.018), (0.008, 0.008, 0.009)
# profil des deux modèles de la flotte (cars.ts : SUV, CITADINE), 3 cm en retrait : la vraie, pendant sa sortie en fondu, couvre la sienne.
# (demi-longueur, demi-largeur, dessous, ceinture, toit, vitrage : arrière bas, arrière haut, avant haut, avant bas)
MODELES = ((2.28, 0.92, 0.3, 1.26, 1.69, -2.0, -1.4, 0.2, 1.12), (1.96, 0.83, 0.22, 1.1, 1.53, -1.75, -1.35, 0.2, 0.88))


def voiture(m, x, y, h, modele, teinte):
    """30 triangles : caisse, vitrage, toit, roues. Dans le maillage `m`."""
    L, W, z0, z1, z2, ab, ah, vh, vb = MODELES[modele & 1]; c, s = math.cos(h), math.sin(h); w = W - 0.16
    P = lambda a, b, z: (x + a * c - b * s, y + a * s + b * c, z); N = lambda a, b, z: (a * c - b * s, a * s + b * c, z)
    rgb = tuple(float(v) for v in VL._lin([teinte >> 16 & 255, teinte >> 8 & 255, teinte & 255]))
    f = lambda pts, n, q: m.face([P(*p) for p in pts], N(*n), color=[q] * len(pts))
    for e in (-1, 1):
        f([(-L, e * W, z0), (L, e * W, z0), (L, e * W, z1 - 0.15), (-L, e * W, z1)], (0, e, 0), rgb)
        f([(e * L, -W, z0), (e * L, W, z0), (e * L, W, z1 - (0.15 if e > 0 else 0)), (e * L, -W, z1 - (0.15 if e > 0 else 0))], (e, 0, 0), rgb)
        f([(ab, e * W, z1), (vb, e * W, z1 - 0.05), (vh, e * w, z2), (ah, e * w, z2)], (0, 0.93 * e, 0.37), VERRE)
        for r in (-0.63 * L, 0.63 * L): f([(r - 0.33, e * (W + 0.01), 0.02), (r + 0.33, e * (W + 0.01), 0.02), (r + 0.33, e * (W + 0.01), 0.62), (r - 0.33, e * (W + 0.01), 0.62)], (0, e, 0), PNEU)
    f([(-L, -W, z1), (L, -W, z1 - 0.15), (L, W, z1 - 0.15), (-L, W, z1)], (0.03, 0, 1), rgb)
    f([(ab, -W, z1), (ab, W, z1), (ah, w, z2), (ah, -w, z2)], (-0.75, 0, 0.66), VERRE)
    f([(vb, -W, z1 - 0.05), (vb, W, z1 - 0.05), (vh, w, z2), (vh, -w, z2)], (0.5, 0, 0.87), VERRE)
    f([(ah, -w, z2), (vh, -w, z2), (vh, w, z2), (ah, w, z2)], (0, 0, 1), rgb)


def verser(m, nom, u):
    """Ajoute au maillage `m` (position, normal, color) ce que demande `u`. Rend (copies, voitures)."""
    P = VL.V.Paquet(nom); x0, y0, x1, y1 = u['zone']; dans = lambda x, y: x0 < x < x1 and y0 < y < y1; n = [0, 0]
    for modele, lot in u.get('copies', []):
        A, idx = P.maille(modele); i = next(q for q in P.doc['inst'] if q['nom'] == lot)
        for a, z, b, rot, e in P.lire(*i['poses'], '<f4', 0).reshape(-1, 5).astype(float):
            if not dans(a, -b): continue
            c, s = math.cos(rot), math.sin(rot); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); k = m.n(); n[0] += 1
            m.a['position'] += (A['position'] @ R * e + (a, z, b)).reshape(-1).tolist(); m.a['normal'] += (A['normal'] @ R).reshape(-1).tolist()
            m.a['color'] += A['color'].reshape(-1).tolist(); m.idx += (idx + k).reshape(-1).tolist()
    x0, y0, x1, y1 = u.get('autos', (0, 0, 0, 0))
    for x, y, h, q, t in P.doc['vie']['garees']:
        if dans(x, y): voiture(m, x, y, h, q, t); n[1] += 1
    return n
