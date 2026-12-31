"""B1056 : le passage de l'Horloge tel que `carree` le dessine, cuit dans la place libre de l'atlas `palais` de `louvre`.

Porte fermée, `louvre` montre sa propre copie du passage (`louvre.py`, `horloge`) : pierre pâle, plafond noir et plat, quand le vrai est doré sous une voûte à
caissons. Le mur, une bande de voûte et la façade du fond de la cour sont relevés ici au rayon dans le paquet `carree` (vestibule et ses colonnes compris),
avec le gain de chacun de ses matériaux, puis divisés par celui du matériau qui les portera : mêmes tons, sans appel ni texture de plus.
`carree` rebâti : reconstruire `louvre` (ou retoucher son paquet, PROGRESS.md « B1056 »)."""
import io, math
import numpy as np
from PIL import Image
import atlas_louvre as AL
import fiches
import voisin as VO

JOUR = (206, 198, 178)                                                       # la place du Louvre au soleil, vue par la voûte de la Colonnade
DEBUT, FIN, NAIS, RAYON, FLECHE = -2.97, 17.85, 5.3, 2.42, 2.05               # mètres après la porte (dos de la façade de Napoléon, seuil de la cour) ; naissance, demi-largeur et flèche de la voûte
COUR, LARGE, HAUT = 148.5, 28.0, 31.2                                         # façade du fond : recul de sa toile (entre ses murs et l'image du jour sous son porche), demi-largeur et hauteur vues par l'arche
DOS, SOLEIL = np.array([2.752, 2.49, 2.0405]), np.array([0.86, 0.83, 0.77])   # gains de `z-palais-dos` et de `z-palais`
OMBRE = 0.125                                                                 # ce que reçoit un mur dos au soleil, mur au soleil = 1 (relevé dans le jeu : passage contre façade)
SUR = 3                                                                       # rayons par point, en long et en large
PAVE = (102, 96, 86)                                                           # le pavé sombre du passage, relevé dans le jeu
SOL = 0.02                                                                    # le pavé sombre, à la hauteur de celui de `carree` au-dessus du dallage
lin = lambda v: np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - 0.055)


def scene(aile, borne, gain):
    """Les triangles d'une aile de `carree` dans `borne` (deux coins), au repère de la porte (après elle, à gauche, haut), leurs images et `gain(matériau, coul)`."""
    P, c = VO.Paquet('carree'), fiches.fiches()['carree']['catalogue']; x0, y0, nx, ny = (c[k] for k in ('x', 'y', 'nx', 'ny')); lots = []; bas, haut = np.array(borne, float)
    M = {m['nom']: m for m in P.doc['mats']}; T = {t['nom']: t for t in P.doc['tex']}; im = {}
    for m in P.doc['mailles']:
        t = M.get(m['mat'], {}).get('tex', {}).get('map')
        if not m['nom'].startswith('carree-' + aile) or not t: continue
        A, i = P.maille(m['nom']); i = i.reshape(-1, 3); p = A['position']; X, Y = p[:, 0] - x0, -p[:, 2] - y0; Q = np.stack([X * nx + Y * ny, Y * nx - X * ny, p[:, 1]], 1)[i]; k = ((Q.max(1) > bas) & (Q.min(1) < haut)).all(1)
        if t not in im: im[t] = lin(np.asarray(Image.open(io.BytesIO(P.octets(T[t]))).convert('RGB'), float) / 255)
        lots.append((Q[k], A['uv'][i[k]], im[t], gain(m['mat'], M)))
    return lots


def rayons(lots, O, D, axe):
    """Couleur linéaire (gain compris) de ce que voit chaque rayon, et sa distance. Les rayons n'avancent pas selon `axe` : un triangle n'est essayé que sur ceux de sa tranche."""
    loin, C = np.full(len(O), 1e9), np.zeros((len(O), 3)); rang = np.argsort(O[:, axe], kind='stable'); trie = O[rang, axe]
    for Q, U, im, g in lots:
        h, l = im.shape[:2]
        for (a, b, c), u in zip(Q, U):
            ok = rang[np.searchsorted(trie, min(a[axe], b[axe], c[axe])):np.searchsorted(trie, max(a[axe], b[axe], c[axe]), 'right')]
            e, f = b - a, c - a; n = np.cross(e, f); de = -(D[ok] @ n); k = np.abs(de) > 1e-9; ok, de = ok[k], de[k]
            s = O[ok] - a; t = (s @ n) / de; q = np.cross(s, D[ok]); v = (q @ f) / de; w = -(q @ e) / de; k = (t > 1e-3) & (t < loin[ok]) & (v >= 0) & (w >= 0) & (v + w <= 1); r = ok[k]
            if not len(r): continue
            p = u[0] + np.outer(v[k], u[1] - u[0]) + np.outer(w[k], u[2] - u[0]); loin[r] = t[k]
            C[r] = im[np.clip(((p[:, 1] % 1) * h).astype(int), 0, h - 1), np.clip(((p[:, 0] % 1) * l).astype(int), 0, l - 1)] * g
    return C, loin


def grille(l, h): return np.meshgrid((np.arange(l * SUR) + 0.5) / (l * SUR), 1 - (np.arange(h * SUR) + 0.5) / (h * SUR))


def image(lots, O, D, axe, l, h, gain, vide=0.0):
    """Moyenne des rayons de chaque point ; ce qui ne touche rien prend `vide` (linéaire)."""
    C, t = rayons(lots, O.reshape(-1, 3), np.broadcast_to(D, O.shape).reshape(-1, 3), axe); C /= gain; C[t > 1e8] = vide
    return np.round(np.clip(srgb(C.reshape(h, SUR, l, SUR, 3).mean((1, 3))), 0, 1) * 255).astype(np.uint8)


def cuire(mur, voute, cour):
    """Trois images (largeur, hauteur) : le mur et une bande de voûte, la gauche côté Napoléon, et la façade du fond de la cour."""
    # les pilastres du passage, rangés au soleil, le reçoivent dans le jeu : ici au gain de l'ombre, plus clair
    P = scene('ouest', ((DEBUT, -8.5, 0), (FIN, 8.5, 8.5)), lambda m, M: np.array(M['z-carree-dos' if m == 'z-carree' else m]['coul'])); out = []
    U, V = grille(*mur); X = DEBUT + U * (FIN - DEBUT); out.append(image(P, np.stack([X, X * 0, V * NAIS], -1), np.array([0.0, 1.0, 0.0]), 0, *mur, DOS))
    U, V = grille(*voute); X = DEBUT + U * (FIN - DEBUT); a = math.pi / 6 * (1 + V); out.append(image(P, np.stack([X, X * 0, X * 0 + NAIS], -1), np.stack([X * 0, RAYON * np.cos(a), FLECHE * np.sin(a)], -1), 0, *voute, DOS))
    E = scene('est', ((130, -LARGE, 0), (160, LARGE, HAUT)), lambda m, M: np.array(M[m]['coul']) * (1 if m == 'z-carree' else OMBRE))
    U, V = grille(*cour); Y = LARGE * (1 - 2 * U); fond = image(E, np.stack([Y * 0 + 125, Y, V * HAUT], -1), np.array([1.0, 0.0, 0.0]), 1, *cour, SOLEIL)
    # la voûte de la Colonnade est ouverte (T823) : au bout, la place au soleil et non le noir d'un rayon perdu
    h, l = fond.shape[:2]; bas = np.zeros((h, l), bool); bas[int(h * (1 - 9 / HAUT)):, l // 2 - l // 12:l // 2 + l // 12] = True; fond[bas & (fond.max(-1) < 12)] = JOUR
    out.append(fond); return out


def poser(L, F, c):
    """La copie, dans les maillages que `carree` remplace (`F` : la façade, `c` : milieu de l'arche) : deux murs, six pans de voûte, le pavé sombre,
    la lanterne du vestibule et, derrière la vue lointaine de la cour (coupée pour l'ancien plafond plat : le ciel passait au-dessus et entre ses baies), la façade du fond."""
    a, b = -2.9, -2.9 - (FIN - DEBUT); V = [(c + RAYON * math.cos(math.pi * k / 6), NAIS + FLECHE * math.sin(math.pi * k / 6)) for k in range(7)]
    for k in (-1, 1): L.flanc(F, c + RAYON * k, a, b, 0, NAIS, -k, 'passage', lum='dos')
    for k, (p, q) in enumerate(zip(V, V[1:])):
        t = math.pi * (k + 0.5) / 6; L.face([F.P(*p, a), F.P(*p, b), F.P(*q, b), F.P(*q, a)], F.v(-math.cos(t), 0, -math.sin(t)), [AL.uv('voute', *w) for w in ((0, 0), (1, 0), (1, 1), (0, 1))], 'dos')
    p = lambda d: a - (d - DEBUT); k = AL.uv('pave', 0.5, 0.5); L.face([F.P(c - RAYON, SOL, p(2.55)), F.P(c + RAYON, SOL, p(2.55)), F.P(c + RAYON, SOL, b), F.P(c - RAYON, SOL, b)], F.v(0, -1), [k] * 4, 'dos')
    # lanterne : tige et chapeau sombres, tournés vers la cour Napoléon, puis quatre vitres claires
    k, v = AL.uv('sombre', 0.5, 0.5), AL.uv('nu', 0.5, 0.52); y = p(15.05)
    for r, z, q, w in ((0.03, 5.8, 0.03, 7.3), (0.32, 5.45, 0.06, 5.8)): L.face([F.P(c - r, z, y), F.P(c + r, z, y), F.P(c + q, w, y), F.P(c - q, w, y)], F.v(0, 1), [k] * 4, 'dos')
    for i in range(4): u, t = ((math.cos(math.pi / 2 * (i + j)), math.sin(math.pi / 2 * (i + j))) for j in (0, 1)); L.face([F.P(c + r * q[0], z, y + r * q[1]) for q, r, z in ((u, 0.16, 4.7), (t, 0.16, 4.7), (t, 0.26, 5.45), (u, 0.26, 5.45))], F.v(u[0] + t[0], u[1] + t[1]), [v] * 4, 'dos')
    # façade du fond : les ailes, puis le fronton du milieu
    T = [(-LARGE, 0), (LARGE, 0), (LARGE, 27.4), (-LARGE, 27.4)], [(-9.4, 27.4), (9.4, 27.4), (0, 31.0)]; g = F.v(1, 0); e = -1 if g[0] * F.v(0, 1)[1] - g[1] * F.v(0, 1)[0] > 0 else 1
    for Q in T: L.face([F.P(c + s, z, p(COUR)) for s, z in Q], F.v(0, 1), [AL.uv('cour', 0.5 + e * s / LARGE / 2, z / HAUT) for s, z in Q], 'soleil')
