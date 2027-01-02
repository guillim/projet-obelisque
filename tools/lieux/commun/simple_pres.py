"""T758 (docs/lieux/devantures-hd.md, « La devanture simple suit la HD ») : l'intérieur de la devanture simple est la photo de la HD.

Appelé par `lieu.py <nom> --pres` et par tout rebâti, après la coupe ; jamais à la main. Le paquet HD (et son métier) est relu tel qu'il est
livré, vu de la rue à `OEIL` m de la façade, projeté sur un plan à `PLAN` m derrière chaque glace (à la porte, juste derrière son verre), et
rangé dans la feuille `boutiques` du lieu, à la place des cartes dessinées à la main : ces cartes, l'huisserie de porte et les rampes
qu'elles accompagnaient s'en vont, l'enseigne et le relief du dehors restent. Les joues des baies sont aussi une photo, prise de biais, là où on les voit ;
le sol, le plafond et le relief peint prennent la teinte de la HD.

`paquet.pres_coupe.cede` (facultatif) : des feuilles du même paquet à trous, resserrées pour donner leurs rangées à `boutiques` : pas un texel de plus.
`paquet.pres_coupe.deplace` (facultatif, T1311) : `{feuille : [[x0, y0, x1, y1, à droite, vers y 0]]}`, des cartes seules d'une feuille de murs que `cede` nomme, passées dans le vide d'une bande lue (`deplacer`).
`paquet.pres_coupe.ciel` (facultatif, T1010) : les clés des boutiques sombres dont la photo prend aussi le reflet du ciel que la HD a dans le haut de ses glaces ;
`paquet.pres_coupe.bords` : 'glace' (facultatif, T901) : le sol et le plafond des baies prennent la teinte que la HD montre au ras de la glace, et non celle du bord de la photo ; une enseigne en drapeau ne passe pas sur le nom ;
le store, le drapeau et l'allège suivent la lumière de la HD (`deplier`, `unir`).
Une feuille répétée ne se resserre pas : ce que rien n'y lit est aplati, elle ne cède que des octets. De même une feuille de sol, avec sa couleur et
son masque : ce que rien n'y lit prend la valeur du texel lu voisin. Une feuille qu'un autre lieu prend dans ce paquet ne cède rien (`fiches.prises`).
Au soleil (B1087), la salle HD tourne le dos à la rue : ses photos vont dans la maille à l'ombre de la même feuille, dos tourné elles aussi. Une boutique `auto` (T1290) garde la sienne dans la maille de son trottoir, corrigée par `CLARTE_SOLEIL`.
Elles partent toujours du lieu d'avant ses photos (avant_photos.py), et jamais du paquet livré : refaire dix fois rend les mêmes octets.
`tools/lieux/<nom>/simple.json` garde les empreintes des paquets HD photographiés, les places et le poids du lieu sans photo (`avant`) ; client/test/t758-*.test.mjs les compare."""
import hashlib, io, json, math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import annexe as AN
import fiches
from devanture_pres import lin, srgb
from zones_outils import webp

TRACE = 3                                                                         # à monter quand ce fichier change l'image
TRACE_GLACE = 9                                                                   # de même, pour ce qui ne change que les lieux à `bords`
TRACE_CIEL = 2                                                                    # de même, pour les lieux à `ciel`
TRACE_AUTO = 1                                                                    # de même, pour les lieux à `autos`
OEIL, HAUT_OEIL, PLAN = 14.0, 2.1, 0.60
DENSITE, DENSITE_MINI, FIN = 42, 28, 3                                                              # texels par mètre au plus ; points par texel et par côté avant la moyenne
MARGE, PETIT, QUALITE, CEDEE = 4, 12, 82, 88
BANDE, MURS = 64, 90                                                              # la plus petite bande de rangées ôtée d'une feuille de murs ; sa qualité WebP, au-dessus de celle du départ
BORD, PRES = 0.16, 2.0                                                             # `bords` : passé le dos de la menuiserie ; l'œil qui voit un plafond
DEVANT, B_AUTO = -0.02, 0.002                                                      # les joues, sols et plafonds d'une `auto` partent du dos de sa glace ; recouvrement de deux morceaux
CLARTE = np.array((1.40, 1.44, 1.48))                                              # mesuré, texture blanche des deux côtés (T1290) : la salle HD, sans éclairage calculé (pres-lumiere.ts), est plus claire d'autant que la feuille du lieu
# au soleil, la photo d'une `auto` reste dans la maille de son trottoir, tournée vers la rue : dans celle de l'ombre, chaque vue de face dessinait une maille de plus.
# Ce gain, mesuré sur cinq boutiques, ôte ce que le soleil ajoute.
CLARTE_SOLEIL = np.array((0.38, 0.51, 1.28))
VANTAIL = 0.1                                                                      # la porte d'une `auto` est photographiée sans son vantail, reposé en relief
AUTO, AUTO_MINI = 28, 2                                                           # texels par mètre des boutiques `auto` : au plus, au moins (à 2, une vitrine n'a plus que les teintes de sa salle)
VERSION = 32                                                                      # octets laissés au numéro de version, posé après coup : il ne doit rien changer aux photos
BIAIS, SERRE = 8.84, 0.7                                                          # l'œil qui photographie une joue : à 45°, à 12,5 m du milieu ; ses texels sont serrés d'autant dans sa profondeur
DEHORS, FEUILLE = 0.07, 'boutiques'                                               # ce que la HD a devant cette profondeur est son dehors : le relief simple le porte


PORTE, AFFICHE = -0.06, 2.6                                                       # à une porte, le vantail HD entre dans la photo ; clarté d'une affiche (sans éclairage) dans l'unité des `coul`


def reflet(dessous, v):
    """Le reflet `v` (couleur, opacité) posé sur la photo comme l'écran le mélange : sur les couleurs affichées. En lumière, il éclaircirait bien plus une pièce sombre."""
    a = v[..., 3:]; return lin(255 * (srgb(np.nan_to_num(dessous) / AFFICHE) * (1 - a) + srgb(v[..., :3] / AFFICHE) * a)) * AFFICHE


def sha(f): return hashlib.sha256(open(os.path.join(fiches.SORTIE, f), 'rb').read()).hexdigest()
def tableaux(b, m):
    pl, size = bool(m.get('plans')), 4 if m['u32'] else 2
    return {k: AN.tableau(b, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c).copy() for k, (o, n, c) in m['att'].items()}, AN.tableau(b, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)
def image(doc, b, nom, mode='RGB'): t = next(t for t in doc['tex'] if t['nom'] == nom); return np.asarray(Image.open(io.BytesIO(b[t['o'][0]:sum(t['o'])])).convert(mode))
def repere(p):
    t, n = np.array((-p['ny'], p['nx'])), np.array((p['nx'], p['ny'])); a = np.array((p['x'], p['y'])) - t * p['demi']
    def vers(P): q = np.stack([P[:, 0], -P[:, 2]], 1) - a; return np.stack([q @ t, q @ n, P[:, 1]], 1)
    def depuis(R): R = np.asarray(R, float); q = a + R[:, :1] * t + R[:, 1:2] * n; return np.stack([q[:, 0], R[:, 2], -q[:, 1]], 1)
    return vers, depuis


def fichiers_hd(nom, p):
    f = ['%s-pres-%s-v%d.txt' % (nom, p['cle'], p['version'])]
    return f + ([fiches.nom_metier(p['metier'], fiches.metiers()[p['metier']]['version'])] if p.get('metier') else [])


def lire_hd(nom, p):
    """La devanture HD livrée : (triangles [n, 3, (s, d, z)], uv, rang de l'atlas), les atlas en lumière linéaire × `coul`, les voiles (coins, uv, image RVBA), et si la salle tourne le dos au soleil
    (B1087) le côté de la façade de chaque triangle."""
    vers, _ = repere(p); T, U, R, N, atlas, voiles = [], [], [], [], [], []; modeles, pieces = {}, []
    peints = 0
    for f in fichiers_hd(nom, p):
        doc, b = AN.lire(os.path.join(fiches.SORTIE, f)); mats = {m['nom']: m for m in doc['mats'] if m['base'] != 'nappe-eau'}
        for m in mats.values(): im = image(doc, b, m['tex']['map']); atlas.append((m['nom'], lin(im) * np.array(m['coul'])))
        pieces = pieces or doc.get('pieces', [])
        for m in doc['mailles']:
            A, idx = tableaux(b, m)
            if m['nom'].endswith('-voile'):
                q, im = vers(A['position'])[idx].reshape(-1, 6, 3), image(doc, b, next(x for x in doc['mats'] if x['nom'] == m['mat'])['tex']['map'], 'RGBA'); u = A['uv'][idx].reshape(-1, 6, 2); im = np.concatenate([lin(im[..., :3]) * AFFICHE, im[..., 3:] / 255], -1)
                voiles += [(a, c, im) for a, c in zip(q, u) if np.ptp(a[:, 1]) < 0.02]; continue
            if m.get('modele'): modeles[m['nom']] = (A, idx, m['mat'])
            elif 'uv' not in A:                                                    # le châssis d'une boutique `auto`, en `vcFlat` : une couleur par triangle, deux texels d'une feuille d'essai
                nom_ = 'peint-%d' % peints; peints += 1; c = A['color'][idx][..., :3].astype(float).mean(1); atlas.append((nom_, np.repeat(np.repeat(c, 2, 0)[None], 2, 0)))
                T.append(vers(A['position'])[idx]); N.append(A['normal'][idx[:, 0]] @ (p['nx'], 0, -p['ny'])); U.append(np.repeat(np.stack([(np.arange(len(idx)) + 0.5) / len(idx), np.full(len(idx), 0.5)], 1)[:, None], 3, 1)); R += [nom_] * len(idx)
            else: T.append(vers(A['position'])[idx]); U.append(A['uv'][idx]); N.append(A['normal'][idx[:, 0]] @ (p['nx'], 0, -p['ny'])); R += [m['mat']] * len(idx)
    for q in pieces:
        A, idx, mat = modeles[q[0]]; x = math.radians(q[4]); c, k = math.cos(x), math.sin(x); P = A['position']; u, v = P[:, 0], P[:, 2]      # comme `assembler` (client/src/zones/pres.ts)
        T.append(np.stack([q[1] + u * c + v * k, q[2] + v * c - u * k, q[3] + P[:, 1]], 1)[idx]); U.append(A['uv'][idx]); N.append(np.full(len(idx), np.nan)); R += [mat] * len(idx)
    noms = [n for n, _ in atlas]; T, N = np.concatenate(T), np.concatenate(N); dos = np.median(N[(T[..., 1].max(1) < -0.5) & (abs(N) > 0.5)]) < 0
    return T, np.concatenate(U), np.array([noms.index(r) for r in R]), [a for _, a in atlas], voiles, N > 0.5 if dos else None


def recul(d):
    """D'où part la photo d'un panneau à `d` de la façade : 2 m devant le mur, plus loin quand un long store porte le nom (T931)."""
    return max(2.0, d + 0.3)


def photo(hd, L, haut, plan, pas, devant=DEHORS, gain=None, oeil=OEIL, joue=None, bord=np.inf, ciel=False):
    """L'image de la HD sur le plan d = -`plan`, vue de l'œil ; rangées de bas en haut, `pas` points par mètre ; NaN où rien n'est vu.
    `gain` : ce que le soleil ajoute aux faces qui le reçoivent, quand la salle photographiée lui tourne le dos.
    `joue` (s, côté, avant, milieu) : le plan est la joue d'une baie, vue de biais ; `L` va de son avant vers le fond. `bord` : ce qui dépasse au-delà (un store) ne cache pas le plan. `ciel` (T1010) : ce que la glace renvoie de la rue est peint aussi."""
    T, U, R, atlas, voiles, soleil = hd; H, W = int(round(haut * pas)), int(round(L * pas)); E = np.array((L / 2, oeil, HAUT_OEIL)); prof = np.zeros((H, W)); D = T[..., 1]; quoi = np.full((H, W), -1); UV = np.zeros((H, W, 2)); clair = np.zeros((H, W), bool)
    if joue: s, c, a, milieu = joue; E = np.array((a - BIAIS, (milieu - s) * c + BIAIS, HAUT_OEIL)); T = np.stack([a - D, (T[..., 0] - s) * c, T[..., 2]], -1)
    colle = (D.min(1) >= -DEHORS) & (D.max(1) < -0.01) & (np.ptp(D, 1) < 0.02) & (np.ptp(T, 1)[:, ::2] > 0.18).all(1) & (np.ptp(T, 1)[:, ::2] < 1.3).all(1) & (not joue)      # une affiche contre la glace
    w = 1 / (E[1] - T[..., 1]); t = (E[1] + plan) * w; X = (E[0] + (T[..., 0] - E[0]) * t) * pas - 0.5; Y = (E[2] + (T[..., 2] - E[2]) * t) * pas - 0.5
    for i in np.nonzero(((D.min(1) < -devant) | colle) & (D.max(1) < bord) & (X.max(1) > 0) & (X.min(1) < W) & (Y.max(1) > 0) & (Y.min(1) < H) & (T[..., 1].max(1) < E[1]))[0]:      # T1396 : au-delà de 17,7 m de façade, le bout de la salle passe derrière l'œil d'une joue
        x, y = X[i], Y[i]; x0, x1, y0, y1 = max(0, math.ceil(x.min())), min(W - 1, math.floor(x.max())), max(0, math.ceil(y.min())), min(H - 1, math.floor(y.max())); a = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
        if x1 < x0 or y1 < y0 or abs(a) < 1e-9: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); b1 = ((gx - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (gy - y[0])) / a; b2 = ((x[1] - x[0]) * (gy - y[0]) - (gx - x[0]) * (y[1] - y[0])) / a; b0 = 1 - b1 - b2
        z = b0 * w[i, 0] + b1 * w[i, 1] + b2 * w[i, 2]; ici = prof[y0:y1 + 1, x0:x1 + 1]; bon = (b0 > -1e-6) & (b1 > -1e-6) & (b2 > -1e-6) & (z > ici) & (colle[i] | ((b0 * w[i, 0] * D[i, 0] + b1 * w[i, 1] * D[i, 1] + b2 * w[i, 2] * D[i, 2]) / np.maximum(z, 1e-9) < -devant))
        if not bon.any(): continue
        ici[bon] = z[bon]; clair[y0:y1 + 1, x0:x1 + 1][bon] = soleil is not None and soleil[i]; quoi[y0:y1 + 1, x0:x1 + 1][bon] = R[i]; uv = (b0[..., None] * w[i, 0] * U[i, 0] + b1[..., None] * w[i, 1] * U[i, 1] + b2[..., None] * w[i, 2] * U[i, 2]) / z[..., None]; UV[y0:y1 + 1, x0:x1 + 1][bon] = uv[bon]
    sortie = np.full((H, W, 3), np.nan)
    for k, A in enumerate(atlas):
        m = quoi == k; h, l = A.shape[:2]; q = UV[m] * (l, h) - 0.5; q = np.clip(q, 0, (l - 1.001, h - 1.001)); e = q.astype(int); f = q - e; x, y = e.T; fx, fy = f[:, :1], f[:, 1:]
        sortie[m] = (A[y, x] * (1 - fx) + A[y, x + 1] * fx) * (1 - fy) + (A[y + 1, x] * (1 - fx) + A[y + 1, x + 1] * fx) * fy
    if gain is not None: sortie[clair] *= gain
    for q, u, im in () if joue else voiles:                                                        # les affiches, opaques ; les reflets d'une vitrine restent ceux de la glace simple, sauf `ciel`
        d, lo, hi = q[0, 1], q.min(0), q.max(0); k = (E[1] - d) / (E[1] + plan)
        if d < -plan: continue
        i, j = q[:, 0].argmin(), q[:, 0].argmax(); a, c = q[:, 2].argmin(), q[:, 2].argmax(); x, y = E[0] + ((np.arange(W) + 0.5) / pas - E[0]) * k, E[2] + ((np.arange(H) + 0.5) / pas - E[2]) * k; X, Y = np.nonzero((x > lo[0]) & (x < hi[0]))[0], np.nonzero((y > lo[2]) & (y < hi[2]))[0]
        if not len(X) or not len(Y): continue
        l, h = im.shape[1], im.shape[0]; cu = np.clip(((u[i, 0] + (x[X] - lo[0]) / (hi[0] - lo[0]) * (u[j, 0] - u[i, 0])) * l).astype(int), 0, l - 1); cv = np.clip(((u[a, 1] + (y[Y] - lo[2]) / (hi[2] - lo[2]) * (u[c, 1] - u[a, 1])) * h).astype(int), 0, h - 1)
        v = im[np.ix_(cv, cu)]; ici = np.ix_(Y, X)
        if ciel and np.median(im[..., 3]) < 0.4: sortie[ici] = reflet(sortie[ici], v); continue
        m = v[..., 3:] > (0.5 if devant == PORTE else 0.75); sortie[ici] = np.where(m, np.nan_to_num(sortie[ici]) * (1 - v[..., 3:]) + v[..., :3] * v[..., 3:], sortie[ici])
    if ciel and joue:                                                              # une joue est vue par la même glace : la hauteur où l'œil la traverse donne le reflet, moyen sur sa largeur
        for q, u, im in voiles:
            lo, hi, f = q.min(0), q.max(0), a - q[0, 1]
            if not lo[0] - 0.1 < s < hi[0] + 0.1 or np.median(im[..., 3]) >= 0.4: continue
            i, j = q[:, 2].argmin(), q[:, 2].argmax(); x = (np.arange(W) + 0.5) / pas; z = E[2] + ((np.arange(H)[:, None] + 0.5) / pas - E[2]) * (f - E[0]) / np.maximum(x - E[0], 1e-6); m = (x > f) & (z > lo[2]) & (z < hi[2])
            v = im.mean(1)[np.clip((u[i, 1] + (z - lo[2]) / (hi[2] - lo[2]) * (u[j, 1] - u[i, 1])) * im.shape[0], 0, im.shape[0] - 1).astype(int)]; sortie[m] = reflet(sortie, v)[m]
    return sortie


def extrait(im, pas, s0, s1, z0, z1, l, h, filtre=Image.BOX):
    """Le morceau [s0, s1] × [z0, z1] de la photo, moyenné sur l × h texels."""
    b = (s0 * pas, z0 * pas, s1 * pas, z1 * pas); b = (max(0, b[0]), max(0, b[1]), min(im.shape[1], b[2]), min(im.shape[0], b[3]))
    return np.stack([np.asarray(Image.fromarray(im[..., c].astype(np.float32)).resize((l, h), filtre, box=b)) for c in range(3)], -1)


def grand(F, petit=PETIT):
    """Le plus grand rectangle libre : (aire, x0, y0, x1, y1)."""
    H, W = F.shape; h = np.zeros(W, int); mieux = (0, 0, 0, 0, 0)
    for y in range(H):
        h = np.where(F[y], h + 1, 0); pile = []
        for x, c in enumerate([*h.tolist(), 0]):
            s = x
            while pile and pile[-1][1] >= c:
                s, k = pile.pop(); a = k * (x - s)
                if a > mieux[0] and k >= petit and x - s >= petit: mieux = (a, s, y - k + 1, x, y + 1)
            pile.append((s, c))
    return mieux


def ranger(baies, libres, densite, tuiles_max, petit=PETIT):
    """Découpe les baies en morceaux qui tiennent dans les rectangles libres : [(baie, x0, y0, x1, y1 dans la baie en texels, X, Y)], ou None.
    `petit` (T1397, `pres_coupe.petit`) : le plus petit côté d'un morceau ; plus court, il remplit mieux une feuille presque pleine, sans changer un texel des photos."""
    libres = [list(r) for r in libres]; reste = [(i, 0, 0, max(1, round((b[1] - b[0]) * densite)), max(1, round((b[3] - b[2]) * densite))) for i, b in enumerate(baies)]; pose = []
    while reste:
        reste.sort(key=lambda r: (-(r[4] - r[2]), -(r[3] - r[1]), r)); i, x0, y0, x1, y1 = reste.pop(0); l, h = x1 - x0, y1 - y0; mieux = None
        for r in libres:
            w, k = min(l, r[2] - r[0] - 2), min(h, r[3] - r[1] - 2)
            if (w < petit and w < l) or (k < petit and k < h) or w < 1 or k < 1: continue
            if 0 < l - w < petit: w -= petit
            if 0 < h - k < petit: k -= petit
            if w < 1 or k < 1: continue
            note = (k == h, w * k / (l * h), -((r[2] - r[0]) * (r[3] - r[1])))
            if mieux is None or note > mieux[0]: mieux = (note, r, w, k)
        if mieux is None or len(pose) >= tuiles_max: return None
        _, r, w, k = mieux; pose.append((i, x0, y0, x0 + w, y0 + k, r[0] + 1, r[1] + 1)); libres.remove(r)
        if w < l: reste.append((i, x0 + w, y0, x1, y0 + k))
        if k < h: reste.append((i, x0, y0 + k, x1, y1))
        a, b = (r[2] - r[0] - w - 2) * k, (r[3] - r[1] - k - 2) * w                  # le reste du trou, coupé dans le sens qui garde le plus grand bout
        if a > b: libres += [[r[0] + w + 2, r[1], r[2], r[3]], [r[0], r[1] + k + 2, r[0] + w + 2, r[3]]]
        else: libres += [[r[0], r[1] + k + 2, r[2], r[3]], [r[0] + w + 2, r[1], r[2], r[1] + k + 2]]
        libres = [q for q in libres if q[2] - q[0] > petit and q[3] - q[1] > petit]
    return pose


def occupe(doc, M, tex, sauf=lambda m: ()):
    """Masque des texels de la feuille que lisent les triangles restants."""
    t = next(t for t in doc['tex'] if t['nom'] == tex); W, H = t['l'], t['h']; o = Image.new('L', (W, H)); D = ImageDraw.Draw(o); boites = []
    for m in mailles_de(doc, tex):
        A, idx = M[m['nom']][:2]; q = A['uv'][idx] * (W, H); boites += [(*np.floor(f.min(0)), *np.ceil(f.max(0))) for f in q]
        for f in q:
            f = f - np.floor(f.min(0) / (W, H) + 1e-6) * (W, H); n = np.maximum(1, np.ceil(f.max(0) / (W, H) - 1e-6)).astype(int)      # une feuille répétée se lit d'un bord à l'autre
            for i in range(n[0]):
                for j in range(n[1]): D.polygon([tuple(v - (i * W, j * H)) for v in f], fill=255, outline=255)
    return o, sorted({tuple(int(v) for v in b) for b in boites})
def mailles_de(doc, tex):
    if not tex: return []
    mats = {m['nom'] for m in doc['mats'] if m.get('tex', {}).get('map') == tex}; return [m for m in doc['mailles'] if m['mat'] in mats]


def resserrer(doc, b, M, neuves, nom, otees, cartes=()):
    """Remonte les cartes lues de la feuille `nom` (et de son masque) dans ses trous ; rend les octets de carte graphique gagnés."""
    if next(t for t in doc['tex'] if t['nom'] == nom)['c']: return aplatir(doc, b, M, nom)
    t, q = (next((t for t in doc['tex'] if t['nom'] == n), None) for n in (nom, nom + '-m')); W, H = t['l'], t['h']
    if any((M[m['nom']][0]['uv'][M[m['nom']][1]].max() > 1.001) or (M[m['nom']][0]['uv'][M[m['nom']][1]].min() < -0.001) for m in mailles_de(doc, nom)):
        if gain := bandes(doc, b, M, neuves, nom, otees, cartes): return gain
        libre = np.array(occupe(doc, M, nom)[0].filter(ImageFilter.MaxFilter(4 * MARGE + 1))) == 0; im = image(doc, b, nom).copy(); im[libre] = im[~libre].mean(0).astype(np.uint8); t['data'] = webp(im, CEDEE); return 0
    if q and q['l'] < 16: q = None                                               # un masque uni n'a pas de places
    r = t['l'] // q['l'] if q else 4; pas = 2 * r; l = [list(x) for x in occupe(doc, M, nom)[1]]; B = []
    for x in l:                                                                    # les cartes : ce que lisent des triangles qui se chevauchent
        x = list(x)
        while True:
            y = next((y for y in B if x[0] < y[2] and y[0] < x[2] and x[1] < y[3] and y[1] < x[3]), None)
            if y is None: break
            B.remove(y); x = [min(x[0], y[0]), min(x[1], y[1]), max(x[2], y[2]), max(x[3], y[3])]
        B.append(x)
    G = np.zeros((H // pas, W // pas), bool); places, lues = {}, {}                 # posées avec leur bord, sur une grille commune à la feuille et à son masque
    for q_ in B: lues[tuple(q_)] = (max(0, q_[0] - 2) // pas, max(0, q_[1] - 2) // pas, min(W // pas, -(-(q_[2] + 2) // pas)), min(H // pas, -(-(q_[3] + 2) // pas)))
    for x in sorted(set(lues.values()), key=lambda x: (x[1] - x[3], x[0] - x[2], x)):
        w, h = x[2] - x[0], x[3] - x[1]; places[x] = X, Y = next((X, Y) for Y in range(G.shape[0] - h + 1) for X in range(G.shape[1] - w + 1) if not G[Y:Y + h, X:X + w].any()); G[Y:Y + h, X:X + w] = True
    haut = max(Y + x[3] - x[1] for x, (_, Y) in places.items()) * pas; im = image(doc, b, nom); neuf = np.full((haut, W, 3), im.reshape(-1, 3).mean(0).astype(np.uint8))
    if q: masque = AN.tableau(b, *q['o'], '<u1', q['c'] if q.get('plans') else 0).reshape(q['h'], q['l'], q['c']); m2 = np.zeros((haut // r, W // r, q['c']), np.uint8); m2[:] = masque[0, 0]
    for x, (X, Y) in places.items():
        a, c, e, f = (v * pas for v in x); X, Y = X * pas, Y * pas; neuf[Y:Y + f - c, X:X + e - a] = im[c:f, a:e]
        if q: m2[Y // r:(Y + f - c) // r, X // r:(X + e - a) // r] = masque[c // r:f // r, a // r:e // r]
    for m in mailles_de(doc, nom):
        A, idx = M[m['nom']][:2]; uv = A['uv'] * (W, H); vu = np.zeros(len(uv), bool)
        for g in idx:
            c = uv[g]; x = next(lues[x] for x in lues if (c.min(0) > (x[0] - 0.01, x[1] - 0.01)).all() and (c.max(0) < (x[2] + 0.01, x[3] + 0.01)).all()); X, Y = places[x]
            for i in g:
                if not vu[i]: vu[i] = True; A['uv'][i] = (uv[i] + ((X - x[0]) * pas, (Y - x[1]) * pas)) / (W, haut)
        neuves.add(m['nom'])
    gain = (H - haut) * W * 4; t['data'], t['h'] = webp(neuf, CEDEE), haut
    if q: gain += (q['h'] - haut // r) * q['l'] * 4; q['data'] = b''.join(m2.tobytes()[k::q['c']] for k in range(q['c'])) if q.get('plans') else m2.tobytes(); q['h'] = haut // r
    return gain


def deplacer(doc, b, M, neuves, nom, cartes):
    """T1311, `deplace` de la fiche : dans une feuille de murs, une carte seule au milieu de rangées libres ([x0, y0, x1, y1, vers la droite, vers le haut de l'image], en texels, pas de 16)
    passe avec son bord dans le vide d'une bande gardée : `bandes` ôte alors ses rangées. Mêmes texels lus, même masque."""
    t, q = (next((t for t in doc['tex'] if t['nom'] == n), None) for n in (nom, nom + '-m')); W, H = t['l'], t['h']; r = W // q['l']; im = image(doc, b, nom).copy(); k = 2 * MARGE
    masque = AN.tableau(b, *q['o'], '<u1', q['c'] if q.get('plans') else 0).reshape(q['h'], q['l'], q['c']).copy()
    for x0, y0, x1, y1, dx, dy in cartes:
        if dx % 16 or dy % 16 or x0 % r or y0 % r or x1 % r or y1 % r: raise SystemExit('feuille %s : une carte se déplace par pas de 16 texels, et ses bords tombent sur ceux du masque' % nom)
        la = {}; l = mailles_de(doc, nom)
        for m in l: A, idx = M[m['nom']][:2]; uv = A['uv'] * (W, H); la[m['nom']] = np.unique(idx[((uv[idx] > (x0 - 0.01, y0 - 0.01)) & (uv[idx] < (x1 + 0.01, y1 + 0.01))).all((1, 2))])
        M2 = {m['nom']: [M[m['nom']][0], M[m['nom']][1][~np.isin(M[m['nom']][1], la[m['nom']]).any(1)]] for m in l}; pris = np.array(occupe(doc, M2, nom)[0]) > 0
        if not any(map(len, la.values())): raise SystemExit('feuille %s : plus rien ne lit la carte à déplacer, l\'ôter de la fiche' % nom)
        if pris[y0 - k:y1 + k, x0 - k:x1 + k].any() or pris[y0 - dy - k:y1 - dy + k, x0 + dx - k:x1 + dx + k].any(): raise SystemExit('feuille %s : la carte à déplacer ou sa place est lue par d\'autres murs' % nom)
        im[y0 - dy - k:y1 - dy + k, x0 + dx - k:x1 + dx + k] = im[y0 - k:y1 + k, x0 - k:x1 + k].copy(); a = lambda v: slice((v[0] - k) // r, (v[1] + k) // r); masque[a((y0 - dy, y1 - dy)), a((x0 + dx, x1 + dx))] = masque[a((y0, y1)), a((x0, x1))].copy()
        for n, s in la.items():
            if len(s): M[n][0]['uv'][s] += np.array((dx / W, -dy / H), M[n][0]['uv'].dtype); neuves.add(n)
    return im, masque


def bandes(doc, b, M, neuves, nom, otees, cartes=()):
    """T901 : une feuille répétée dans sa largeur (les murs) : ses cartes ne se déplacent pas de côté, mais ses bandes de rangées que plus rien ne lit s'ôtent
    d'un bord à l'autre, le reste remonte tel quel ; `otees[nom]` les garde ([début, fin] dans la feuille entière : les essais des murs relisent la bonne rangée). Rien si une carte se répète aussi en hauteur, ou sans bande de `BANDE` rangées."""
    t, q = (next((t for t in doc['tex'] if t['nom'] == n), None) for n in (nom, nom + '-m')); H = t['h']; r = H // q['h'] if q else 1; l = mailles_de(doc, nom)
    if any(M[m['nom']][0]['uv'][M[m['nom']][1]][..., 1].max() > 1 or M[m['nom']][0]['uv'][M[m['nom']][1]][..., 1].min() < 0 for m in l): return 0
    neuve = deplacer(doc, b, M, neuves, nom, cartes) if cartes else None
    lue = (np.array(occupe(doc, M, nom)[0].filter(ImageFilter.MaxFilter(4 * MARGE + 1))) > 0).any(1); garde = np.ones(H, bool); y = 0
    for y0, y1 in np.flatnonzero(np.diff(np.r_[0, (~lue).astype(int), 0])).reshape(-1, 2):
        a, c = -(-y0 // 16) * 16, y1 // 16 * 16                                    # au pas de 16 : le masque et les réductions de la carte graphique tombent juste
        if c - a >= BANDE: garde[a:c] = False; otees.setdefault(nom, []).append([int(a), int(c)])
    if garde.all():
        if neuve: raise SystemExit('feuille %s : carte déplacée sans une rangée à ôter' % nom)
        return 0
    rang = np.r_[0, np.cumsum(garde)]; haut = int(rang[-1]); t['data'] = webp(np.ascontiguousarray((neuve[0] if neuve else image(doc, b, nom))[garde]), MURS); t['h'] = haut; gain = (H - haut) * t['l'] * 4
    if q: m = (neuve[1] if neuve else AN.tableau(b, *q['o'], '<u1', q['c'] if q.get('plans') else 0).reshape(q['h'], q['l'], q['c']))[garde[::r]]; gain += (q['h'] - len(m)) * q['l'] * 4; q['h'] = len(m); q['data'] = (m.transpose(2, 0, 1) if q.get('plans') else m).tobytes()
    for m in l: uv = M[m['nom']][0]['uv']; v = uv[:, 1] * H; y = np.clip(np.floor(v), 0, H - 1).astype(int); uv[:, 1] = (v - y + rang[y]) / haut; neuves.add(m['nom'])
    return gain


def aplatir(doc, b, M, nom):
    """Une feuille de sol, en octets bruts : elle, sa couleur (`-c`) et son masque (`-m`) gardent leur taille et chaque texel lu, à 8 texels près (les réductions
    de la carte graphique) ; le reste répète le texel lu le plus proche de sa rangée. Ne rend que des octets."""
    lu = occupe(doc, M, nom)[0].filter(ImageFilter.MaxFilter(4 * MARGE + 1))
    for t in (t for t in doc['tex'] if t['nom'] in (nom, nom + '-c', nom + '-m')):
        v = np.frombuffer(b[t['o'][0]:sum(t['o'])], np.uint8); v = (v.reshape(t['c'], t['h'], t['l']) if t.get('plans') else v.reshape(t['h'], t['l'], t['c']).transpose(2, 0, 1)).copy()
        g = np.array(lu.resize((t['l'], t['h']), Image.BOX)) > 0; pleines = np.flatnonzero(g.any(1)); x = np.arange(t['l'])
        for y in pleines: k = np.flatnonzero(g[y]); v[:, y] = v[:, y][:, k[np.abs(x[:, None] - k).argmin(1)]]
        v = v[:, pleines[np.abs(np.arange(t['h'])[:, None] - pleines).argmin(1)]]; t['data'] = (v if t.get('plans') else v.transpose(1, 2, 0)).tobytes()
    return 0


def rogner(doc, b, M, neuves, nom):
    """T962, `rogne` de la fiche : une feuille de sol dont les cartes ne prennent que la gauche perd sa moitié droite, que rien ne lit, tant que 32 texels de marge restent ; de même sa couleur (`-c`) et son masque (`-m`).
    Pas un texel lu ne bouge ni ne change (moitiés exactes : les réductions de la carte graphique non plus). Rend les octets de carte graphique gagnés."""
    t = next(t for t in doc['tex'] if t['nom'] == nom); l = mailles_de(doc, nom); uv = np.concatenate([M[m['nom']][0]['uv'][M[m['nom']][1]].reshape(-1, 2) for m in l]); k = 1
    if uv.min() < 0 or uv.max() > 1 or not t['c']: raise SystemExit('la feuille %s ne se rogne pas : elle se répète, ou n\'est pas en octets bruts' % nom)
    while uv[:, 0].max() * t['l'] + 32 <= t['l'] / (2 * k) and not t['l'] // 2 % (2 * k * 8): k *= 2
    if k == 1: return 0
    avant = gpu(doc)
    for q in (q for q in doc['tex'] if q['nom'] in (nom, nom + '-c', nom + '-m')):
        v = np.frombuffer(q.get('data') or b[q['o'][0]:sum(q['o'])], np.uint8); w = q['l'] // k
        q['data'] = (v.reshape(q['c'], q['h'], q['l'])[:, :, :w] if q.get('plans') else v.reshape(q['h'], q['l'], q['c'])[:, :w]).tobytes(); q['l'] = w
    for m in l: M[m['nom']][0]['uv'][:, 0] *= k; neuves.add(m['nom'])
    for q in (q for q in doc['mats'] if q['base'] == 'sol' and q['tex'].get('map') == nom): q['uni'] = {**q.get('uni', {}), 'uGrainX': round(q.get('uni', {}).get('uGrainX', 1) / k, 6)}      # T971 : `sol.ts` compte le grain du dallage en parts de la feuille ; sans ce rapport, des dalles deux fois plus étroites (v30)
    return avant - gpu(doc)


def libres_d_annexes(nom, fiche, doc, feuilles):
    """Les murs d'une annexe lisent les feuilles du lieu : une feuille qu'on resserre ou qu'on rogne ne doit en servir aucune (T971 : `rogne` aussi, qu'elle soit ou non dans `cede`)."""
    for f in (x for x in fiches.noms_annexes(nom, fiche) if feuilles and os.path.exists(os.path.join(fiches.SORTIE, x))):
        lues = {m['mat'] for m in AN.lire(os.path.join(fiches.SORTIE, f))[0]['mailles']}; prises = [c for c in dict.fromkeys(feuilles) if any(m['nom'] in lues and c in (m.get('tex') or {}).values() for m in doc['mats'])]
        if prises: raise SystemExit('%s : l\'annexe %s lit %s, qui ne peut ni céder ni se rogner' % (nom, f, ', '.join(prises)))


AVANCE = 0.022                                                                     # T1398, `peint` : de quoi la salle peinte et le corps de la façade avancent vers la glace, moins de 10 cm derrière elle


def baies_de(R, idx, verre, peint=False):
    """Les baies d'une devanture : fonds verticaux de la feuille `boutiques`, fondus quand ils se touchent ; à une porte, le plan passe juste derrière son verre.
    `peint` (T1398, d'une ligne de la fiche) : une façade de `numeros/` n'a pas de pièce, sa salle est une image collée derrière la glace ; la baie est le fond qui tient dans sa glace.
    `expose` (T1456) : [r, v, b], ce que la photo garde de sa lumière ; sous un soleil rasant que la salle HD ne voit pas, elle sortait deux fois trop claire et jaune.
    `peint` en liste [s0, s1, z0, z1] (T1456) : pas même une image, un fond uni plus large que la glace, des lueurs collées dessus ; la fiche dit où poser la photo, juste devant lui."""
    if isinstance(peint, list):
        fonds = [R[f][:, 1].max() for f in idx if -0.5 < R[f][:, 1].min() and R[f][:, 1].max() < -0.1 and R[f][:, 0].min() < peint[0] + 0.05 and R[f][:, 0].max() > peint[1] - 0.05]
        return [[*map(float, peint), float(round(max(fonds) + 0.01, 3))]] if fonds else []
    B = []
    for f in idx:
        q = R[f]; lo, hi = q.min(0), q.max(0)
        if hi[1] > (-0.1 if peint else -0.5) or hi[1] - lo[1] > 0.05 or peint and not any(s0 < lo[0] + 0.05 and s1 > hi[0] - 0.05 for s0, s1, _ in verre): continue
        x = next((x for x in B if abs(x[4] - lo[1]) < 0.03 and abs(x[2] - lo[2]) < 0.05 and abs(x[3] - hi[2]) < 0.05 and lo[0] < x[1] + 0.03 and hi[0] > x[0] - 0.03), None)
        if x: x[0], x[1] = min(x[0], lo[0]), max(x[1], hi[0])
        else: B.append([lo[0], hi[0], lo[2], hi[2], lo[1]])
    B = [x for x in B if not any(y is not x and y[4] < x[4] and y[0] < x[0] + 0.03 and y[1] > x[1] - 0.03 for y in B)]      # un étal posé devant le fond n'est pas une baie
    for x in B:
        v = [d for s0, s1, d in verre if s0 > x[0] - 0.05 and s1 < x[1] + 0.05]; devant = max(v, default=0.0)
        x[4] = devant - 0.01 if devant < -0.2 else max(x[4] + 0.01, -PLAN)
    return sorted([float(round(v, 3)) for v in x] for x in B)


def etat(nom): return os.path.join(fiches.LIEUX, nom, 'simple.json')
def gpu(doc): return sum(t['l'] * t['h'] * (t['c'] or 4) for t in doc['tex'])


def peindre(nom, fiche, chemin, livre, neuf, bati):
    """Pose les photos sur `chemin`, le lieu coupé et sans photo, et écrit `neuf`. Ce lieu-là est la référence : ni octet (sauf `octets_en_plus` de sa coupe, accordé par le propriétaire, T962), ni triangle (`bati` : les siens avant la coupe), ni texture de plus ;
    s'il s'alourdit, on recommence avec moins de texels par mètre, en partant toujours de `DENSITE`. Si `livre`, le paquet en place, porte déjà ces photos-là, `neuf` est lui, et rend False."""
    regle, l, la = fiche['paquet']['pres_coupe'], *partage(fiche)
    cedes = [regle['cede']] if isinstance(regle.get('cede'), str) else regle.get('cede', [])
    for c, qui, regle_ in fiches.prises(nom, cedes): raise SystemExit('%s : la feuille %s ne peut pas céder, %s la prend dans ce paquet (`%s` de sa fiche)' % (nom, c, qui, regle_))
    hd = {p['cle']: {f: sha(f) for f in fichiers_hd(nom, p)} for p in l}; doc, b = AN.lire(chemin); places = [{k: p[k] for k in ('cle', 'x', 'y', 'nx', 'ny', 'demi', 'haut', 'clair', 'garde', 'expose') if k in p} for p in l]      # les réglages de la photo aussi : sans eux, changer `clair` ne la refaisait pas (T1396)
    marque = hashlib.sha256(json.dumps([(TRACE, TRACE_GLACE, *([TRACE_CIEL] if regle.get('ciel') else [])) if regle.get('bords') == 'glace' else TRACE, hd, regle, places, {k: v for k, v in doc.items() if k != 'version'}, *([TRACE_AUTO, hd_autos(nom, la), [{k: p[k] for k in ('cle', 'x', 'y', 'nx', 'ny', 'demi', 'haut')} for p in la]] if la else []), *([['peint', AVANCE]] if any(p.get('peint') for p in l) else []), *[p['peint'] for p in l if isinstance(p.get('peint'), list)]]).encode() + b).hexdigest()[:12]
    d2, b2 = AN.lire(livre)
    if d2.get('simple') == marque and os.path.exists(etat(nom)): AN.ecrire(d2, b2, {}, neuf, serre=AN.serree(regle)); print('%s : devantures simples à jour (%s)' % (nom, marque)); return False
    if not l and not la:                                                            # aucune faite à la main, ni `autos` : rien à photographier, la feuille ne bouge pas
        n = AN.ecrire({**doc, 'simple': marque}, b, {}, neuf, serre=AN.serree(regle)); tri = sum(m['tri'] for m in doc['mailles'])
        fiches.ecrire(etat(nom), json.dumps({'marque': marque, 'hd': {}, 'avant': {'octets': n, 'triangles': tri, 'coupe': tri - bati, 'textures': gpu(doc)}, 'densite': DENSITE, 'baies': [], 'joues': [], 'tuiles': [], 'enseignes': [], 'apres': {'octets': n, 'triangles': tri, 'textures': gpu(doc)}}, ensure_ascii=False) + '\n'); print('%s : aucune photo à prendre' % nom); return True
    vues, trop, plafond = {}, None, [AUTO]; essai = lambda densite: poser_photos(nom, fiche, chemin, neuf, bati, densite, cedes, hd, marque, vues, plafond[0])
    pris = essai(DENSITE)
    while la and pris['surplus'] > 0 and pris['auto'] > AUTO_MINI: plafond[0] = max(AUTO_MINI, pris['auto'] * 0.95); pris = essai(DENSITE)      # trop lourd : les `auto` cèdent leur finesse avant celles faites à la main
    while pris['surplus'] > 0 and pris['densite'] > DENSITE_MINI: trop = pris['densite']; pris = essai(max(DENSITE_MINI, trop * 0.95))
    for _ in range(3 if trop and pris['surplus'] <= 0 else 0):                     # entre le dernier essai trop lourd et le premier qui tient
        milieu = (trop + pris['densite']) / 2; q = essai(milieu); pris, trop = (q, trop) if q['surplus'] <= 0 and q['densite'] > pris['densite'] else (pris, milieu)
    fiches.ecrire(neuf, pris['octets']); fiches.ecrire(etat(nom), pris['etat']); print(pris['dit']); return True


def poser_photos(nom, fiche, chemin, neuf, bati, densite, cedes, hd, marque, tenues, plafond=AUTO):
    """Un essai à cette densité : son paquet (`octets`), son `simple.json` (`etat`), la densité trouvée et ce qui dépasse. `tenues` garde d'un essai à l'autre ce qui ne dépend pas de la densité."""
    regle, l, la = fiche['paquet']['pres_coupe'], *partage(fiche); doc, b = AN.lire(chemin); accorde = regle.get('octets_en_plus', 0) - regle.get('octets_en_moins', 0)
    avant = dict(octets=os.path.getsize(chemin), tri=sum(m['tri'] for m in doc['mailles']), gpu=gpu(doc)); M = {}; neuves = set(); bouts = {}
    if regle.get('serre'): accorde = min(accorde, fiche['catalogue'].get('octetsMax', 2097152) - avant['octets'])      # T1312 : la référence, non serrée comme partout, peut passer le plafond du lieu ; le lieu livré, jamais
    noms_cartes, noms_verre = ([m['nom'] for m in doc['mailles'] if m['nom'] in regle['entiers'] and next((q for q in doc['mats'] if q['nom'] == m['mat']), {}).get('tex', {}).get('map') == t] for t in (FEUILLE, 'vitrine'))
    decor = decor_des_autos(fiche, doc) if la else []
    petit = regle.get('petit', PETIT)
    for m in doc['mailles']:
        if m['nom'] in regle['entiers'] or m['nom'] in decor or m in mailles_de(doc, FEUILLE) or any(m in mailles_de(doc, c) for c in cedes):
            A, idx = tableaux(b, m); M[m['nom']] = [A, idx]; c = m.get('coupes', []); o = len(idx) - sum(n for _, n in c); bouts[m['nom']] = [['', idx[:o]]]
            for k, n in c: bouts[m['nom']].append([k, idx[o:o + n]]); o += n
    t = next(t for t in doc['tex'] if t['nom'] == FEUILLE); feuille = image(doc, b, FEUILLE)
    coul_de = lambda n: np.array(next(m['coul'] for m in doc['mats'] if m['nom'] == next(q['mat'] for q in doc['mailles'] if q['nom'] == n)))
    baies, joues, vues, enseignes = [], [], {}, []
    feuilles = {m['nom'] for m in mailles_de(doc, FEUILLE)}
    for p in l:
        vers, depuis = repere(p); cle = 'pres/' + p['cle']; bout = lambda n: next((x for x in bouts[n] if x[0] == cle), [cle, np.zeros((0, 3), int)]); R = {n: vers(M[n][0]['position']) for n in M if n in regle['entiers'] or n in feuilles}; cartes = max(noms_cartes, key=lambda n: len(bout(n)[1]))      # d'un trottoir à l'autre, les cartes changent de maille : à l'ombre ou au soleil (T901)
        siennes = baies_de(R[cartes], bout(cartes)[1], [(q[:, 0].min(), q[:, 0].max(), q[:, 1].max()) for n in noms_verre for q in R[n][bout(n)[1]]], p.get('peint'))
        if p.get('peint'): siennes = [(*x[:4], round(x[4] + AVANCE, 3)) for x in siennes]
        if isinstance(p.get('peint'), list):                                       # T1456 : les cartes collées à la glace (affiche, néon) sont dans la photo de la HD ; laissées devant elle, elles y dessinaient des carrés d'un autre ton
            x = bout(cartes); q = R[cartes][x[1]]; s0, s1, z0, z1 = p['peint']; collee = (q[..., 0] > s0 - 0.03).all(1) & (q[..., 0] < s1 + 0.03).all(1) & (q[..., 2] > z0 - 0.03).all(1) & (q[..., 2] < z1 + 0.03).all(1) & (q[..., 1] > 0).all(1) & (q[..., 1] < 0.1).all(1)
            if collee.any(): x[1] = x[1][~collee]; neuves.add(cartes)
        src = tenues.get(cle) or tenues.setdefault(cle, lire_hd(nom, p)); vue = lambda k, *a, cle=cle, src=src, **o: tenues[cle, k] if (cle, k) in tenues else tenues.setdefault((cle, k), photo(src, *a, **o)); pas = DENSITE * FIN; toile = cartes if src[5] is None else max((m['nom'] for m in mailles_de(doc, FEUILLE)), key=lambda n: coul_de(n)[0]); coul, gain = coul_de(toile), coul_de(toile) / coul_de(cartes) * p.get('clair', 1); face = np.array((p['nx'], 0, -p['ny'])) * (1 if src[5] is None else -1)
        ciel = p['cle'] in regle.get('ciel', ()); bords = regle.get('bords') == 'glace' and {o: vue(('glace', o), 2 * p['demi'], p['haut'], DEHORS, pas, BORD, gain, oeil=o) for o in (OEIL, PRES)}; plans = {x[4]: vue(x[4], 2 * p['demi'], p['haut'], -x[4], pas, PORTE if x[4] > -0.4 and not p.get('peint') else DEHORS, gain, ciel=ciel) for x in siennes}; vues[p['cle']] = dict(toile=toile, coul=coul, dehors=coul_de(cartes), face=face, plans=plans, pas=pas, p=p, vue=vue, bords=bords, plafonds=[], unis=[]); baies += [(p['cle'], x) for x in siennes]
        cotes = joues_de(R, {n: bout(n)[1] for n in regle['entiers'] if n not in feuilles and n not in noms_verre}, siennes); joues += [(p['cle'], x) for x in cotes]
        for x in cotes: s, c, a, d, z0, z1 = x; im = plans[tuple(x)] = vue(tuple(x), a - d, p['haut'], 0, pas, PORTE if d > -0.4 else DEHORS, gain, joue=(s, c, a, p['demi']), ciel=ciel)
        if densite == DENSITE: print('%s : %d baies, %d joues, %.1f m² de glace' % (p['cle'], len(siennes), len(cotes), sum((x[1] - x[0]) * (x[3] - x[2]) for x in siennes)))
        for im in plans.values():
            vide = np.isnan(im[..., 0]); im[vide] = np.nanmean(im.reshape(-1, 3), 0) if vide.any() and not vide.all() else 0
        if not p.get('garde'): dehors(p, src, M, R, bout, regle, neuves, tenues.setdefault((cle, 'dehors'), {}))      # T1396, `garde` : un voisin dessine aussi ce dehors, avec ses teintes d'origine ; c'est à la HD de les suivre
        if bords: deplier(p, src, M, R, bout, cartes, siennes, vues[p['cle']], neuves)
        enseignes += enseigne(p, M[cartes][0], R[cartes], bout(cartes)[1], t, vues[p['cle']].setdefault('cotes', []) if bords else None)      # un nom qui touche le bord de sa carte teindrait le bandeau de sa dernière lettre (Centrale d'Optique), et deux texels de WebP le teignaient de deux tons (Cosy, T934)
        for n in R:                                                                # ce que la photo remplace
            x = bout(n); q = R[n][x[1]]; dans = np.zeros(len(q), bool)
            for s0, s1, z0, z1, d in siennes: dans |= (q[..., 0] > s0 - 0.03).all(1) & (q[..., 0] < s1 + 0.03).all(1) & (q[..., 2] > z0 - 0.06).all(1) & (q[..., 2] < z1 + 0.03).all(1) & (q[..., 1].max(1) < (d if n in noms_verre else -0.1))
            if n not in noms_verre:
                for s, _, a, d, z0, z1 in cotes: dans |= joue_en(q, s, z0, z1) & ((q[..., 1].max(1) < a + 0.02) if n in feuilles else fond(q))
            if dans.any(): x[1] = x[1][~dans]; neuves.add(n)
        if p.get('peint'):                                                         # le corps noir de la façade, d'un bout à l'autre derrière la salle peinte, avance avec la photo : il ferme ses bords de biais
            q = R[cartes][bout(cartes)[1]]; lo, hi = q.min(1), q.max(1); v = np.unique(bout(cartes)[1][(lo[:, 1] > -0.2) & (hi[:, 1] < -0.1) & (hi[:, 0] - lo[:, 0] > 2 * p['demi'] - 0.1)]); R[cartes][v, 1] += AVANCE; M[cartes][0]['position'][v] = depuis(R[cartes][v]).astype(np.float32); neuves.add(cartes)
        for n in regle['entiers']:                                                 # la teinte de la HD sur le sol et le plafond des baies
            if 'color' in M[n][0]: x = bout(n); x[1] = teinter(M[n][0], R[n], x[1], siennes, vues[p['cle']], face); neuves.add(n)
    autos = [preparer_auto(nom, p, doc, M, bouts, [*regle['entiers'], *decor], noms_verre, coul_de, neuves, tenues) for p in la]
    tete = {n: np.concatenate([x[1] for x in v]) for n, v in bouts.items()}
    for n in M: M[n][1] = tete[n]
    libres_d_annexes(nom, fiche, doc, [*cedes, *regle.get('rogne', ())])
    rangees = {}; gain = sum(resserrer(doc, b, M, neuves, c, rangees, regle.get('deplace', {}).get(c, ())) for c in cedes); plus = gain // (t['l'] * 4) // 8 * 8
    o, _ = occupe(doc, M, FEUILLE); W, H = t['l'], t['h']; pris_ = np.array(o.filter(ImageFilter.MaxFilter(2 * MARGE + 1))) == 0; reserve = sum(rogner(doc, b, M, neuves, c) for c in regle.get('rogne', ())) // (W * 4) // 8 * 8
    def agrandie(plus):
        """La feuille avec `plus` rangées : ses places libres, et leurs plus grands rectangles."""
        libre = np.zeros((H + plus, W), bool); libre[:H] = pris_; libre[H + (MARGE if plus else 0):] = True; F, trous = libre.copy(), []
        while len(trous) < 60:
            r = grand(F)
            if r[0] < 400: break
            trous.append(r[1:]); F[r[2]:r[4], r[1]:r[3]] = False
        return plus, libre, trous
    plus, libre, trous = tenues.get('rangé') or tenues.setdefault('rangé', agrandie(plus))
    otees = avant['tri'] - sum(m['tri'] if m['nom'] not in bouts else len(tete[m['nom']]) for m in doc['mailles']); surfaces = [(c, x, None) for c, x in baies] + [(c, (0.0, x[2] - x[3], x[4], x[5], x[3]), tuple(x)) for c, x in joues]; boites = [(x[0], x[1] * SERRE if j else x[1], *x[2:]) for _, x, j in surfaces]; bas, haut = 8.0, float(densite); pose = ranger(boites, trous, haut, otees // 2, petit); d = haut
    if regle.get('rogne') and densite == DENSITE:                                 # la place rognée ailleurs : juste ce qu'il en faut aux photos, et une rangée de carrés pour les teintes d'`unir` ; le reste est rendu
        while pose is None and reserve >= 32: reserve -= 16; plus, libre, trous = agrandie(plus + 16); pose = ranger(boites, trous, haut, otees // 2, petit)
        if pose is not None and reserve >= 24: plus, libre, trous = agrandie(plus + 24)
        tenues['rangé'] = plus, libre, trous
    if pose is None:
        for _ in range(12): d = (bas + haut) / 2; q = ranger(boites, trous, d, otees // 2, petit); bas, haut, pose = (d, haut, q) if q is not None else (bas, d, pose)
        d = bas
    # la densité gardée est arrondie : si l'arrondi ôte un texel à une surface, son morceau en déborderait (T900, 37,04 noté 37,0) ; un texel de plus ne déborde pas, et on n'y touche pas (T901) ; avec `bords`, il laisse un jour d'un texel en haut d'une joue : on descend aussi (T931)
    tailles_ = lambda q: [(round((x[1] - x[0]) * q), round((x[3] - x[2]) * q)) for x in boites]
    deborde = lambda q: any(y < x or y > x and regle.get('bords') == 'glace' for u, v in zip(tailles_(q), tailles_(round(q, 1))) for x, y in zip(u, v))
    while pose and deborde(d): d = round(d - 0.05, 1); pose = ranger(boites, trous, d, otees // 2, petit)
    if pose is None: raise SystemExit('%s : la feuille `%s` n\'a pas la place des photos' % (nom, FEUILLE))
    feuille = np.concatenate([feuille, np.zeros((plus, W, 3), np.uint8)]); feuille[libre] = feuille[~libre].mean(0).astype(np.uint8); t['h'] = H + plus
    for m in mailles_de(doc, FEUILLE): M[m['nom']][0]['uv'][:, 1] *= H / (H + plus); neuves.add(m['nom'])
    for x in enseignes:                                                        # une carte lue ailleurs n'est pas repeinte : elle dirait le nom d'une autre
        x0, y0, x1, y1 = x['texels']; lus = [(k, uv) for n in noms_cartes for k, q in bouts[n] for uv in (M[n][0]['uv'][q] * (W, t['h']),)]
        if any(k != 'pres/' + x['cle'] and ((uv.min(1) < (x1 - 1, y1 - 1)) & (uv.max(1) > (x0 + 1, y0 + 1))).all(1).any() for k, uv in lus if len(uv)): print('  %s : enseigne partagée, laissée' % x['cle']); x['texels'] = None
    pris = {'densite': round(d, 1), 'enseignes': [x for x in enseignes if x['texels']], 'baies': [{'cle': c, 'baie': x} for c, x in baies], 'joues': [{'cle': c, 'joue': x} for c, x in joues], 'tuiles': [list(map(int, q)) for q in pose]}
    poser(M, bouts, l, surfaces, pris, t, vues); neuves |= {v['toile'] for v in vues.values()}
    feuille = feuille.copy(); d = pris['densite']; brule = []
    for i, x0, y0, x1, y1, X, Y in pris['tuiles']:
        c, (s0, s1, z0, z1, pl), j = surfaces[i]; v = vues[c]; ex, ez = mailles_photo(surfaces[i], d)
        im = extrait(v['plans'][j or pl], v['pas'], s0 + (x0 - 1) * ex, s0 + (x1 + 1) * ex, z0 + (y0 - 1) * ez, z0 + (y1 + 1) * ez, x1 - x0 + 2, y1 - y0 + 2) * np.array(v['p'].get('expose', 1)) / v['coul']; brule.append((im.max(-1) > 1).mean())
        feuille[Y - 1:Y - 1 + im.shape[0], X - 1:X - 1 + im.shape[1]] = np.round(srgb(np.clip(im, 0, 1)) * 255)
    for x in pris['enseignes']:
        v, (x0, y0, x1, y1), (s0, s1, z0, z1, d_) = vues[x['cle']], x['texels'], x['place']; im = v['vue'](('enseigne', d_), 2 * v['p']['demi'], v['p']['haut'] + 0.9, -d_, v['pas'], -recul(d_), **({'bord': d_ + 0.12} if v['bords'] else {})); vide = np.isnan(im[..., 0]); im[vide] = np.nanmedian(im[int(z0 * v['pas']):int(z1 * v['pas'])].reshape(-1, 3), 0)
        feuille[y0:y1, x0:x1] = carte = np.round(sans_moulure(srgb(np.clip(extrait(im, v['pas'], s0, s1, z0, z1, x1 - x0, y1 - y0) / v['dehors'], 0, 1))) * 255)
        v['a_teindre'] = v.get('a_teindre', []) + [(A, s, tuple(int(c) for c in np.median(carte[:, [0, 1, -2, -1]].reshape(-1, 3), 0))) for q, A, s in v.get('cotes', ()) if q == x['texels']]      # la toile du nom, telle qu'on vient de la peindre
    d_auto, tuiles = ranger_autos(nom, autos, libre, pris['tuiles'], min(plafond, d), (otees - 2 * len(pose)) // 6, tenues) if la else (0, []); poser_autos(M, bouts, autos, tuiles, d_auto, t, feuille, neuves)
    vide = np.zeros(feuille.shape[:2], bool); vide[:libre.shape[0]] = libre
    for _, x0, y0, x1, y1, X, Y in pris['tuiles'] + tuiles: vide[max(0, Y - 2):Y + y1 - y0 + 2, max(0, X - 2):X + x1 - x0 + 2] = False
    unir(M, vues, feuille, vide); t['data'] = webp(np.ascontiguousarray(feuille), QUALITE)
    for m in doc['mailles']:
        if m['nom'] in bouts and any(x[0] for x in bouts[m['nom']]): m['coupes'] = [[k, len(q)] for k, q in bouts[m['nom']] if k and len(q)]
    neufs = {}
    for n in neuves: q = np.concatenate([x[1] for x in bouts[n]]); sert, q = np.unique(q, return_inverse=True); neufs[n] = ({k: v[sert] for k, v in M[n][0].items()}, q.reshape(-1, 3))
    doc['simple'] = marque; octets = AN.ecrire(doc, b, neufs, neuf, serre=AN.serree(regle)); tri = sum(m['tri'] for m in doc['mailles'])
    dit = '%s : photos à %.1f texels/m en %d morceaux, %.1f %% de points trop clairs ; %d octets (%+d), %d triangles (%+d), textures %.3f Mio (%+d octets)' % (nom, d, len(pris['tuiles']), 100 * np.mean(brule or [0]), octets, octets - avant['octets'], tri, tri - avant['tri'], gpu(doc) / 786432, gpu(doc) - avant['gpu'])
    if la: dit += '\n%s : %d boutiques `auto`, photos à %.1f texels/m en %d morceaux%s' % (nom, len(la), d_auto, len(tuiles), ''.join(' ; %s : aucune baie, garde son dessin' % v['p']['cle'] for v in autos if not v['baies']))
    if octets > avant['octets'] + accorde - VERSION: print('%s : %+d octets à %.1f texels/m, moins fin' % (nom, octets - avant['octets'], d)); dit += '\nATTENTION %s : la devanture simple pèse plus que ce qu\'elle remplace%s' % (nom, ' et %d octets accordés' % accorde if accorde > 0 else '')
    etat_ = {'marque': marque, 'hd': hd, 'avant': {'octets': avant['octets'], 'triangles': avant['tri'], 'coupe': avant['tri'] - bati, 'textures': avant['gpu']}, **{k: pris[k] for k in ('densite', 'baies', 'joues', 'tuiles', 'enseignes')}, **({'otees': rangees} if rangees else {}), **({'autos': {'densite': d_auto, 'hd': hd_autos(nom, la), 'baies': [{'cle': v['p']['cle'], 'baie': x} for v in autos for x in v['baies']], 'tuiles': tuiles}} if la else {})}
    return {'auto': d_auto, 'octets': open(neuf, 'rb').read(), 'etat': json.dumps(etat_, ensure_ascii=False) + '\n', 'densite': d, 'surplus': max(octets - avant['octets'] - accorde + VERSION, tri - avant['tri']), 'dit': dit}      # T1312 : un triangle de trop compte aussi, 56 morceaux en coûtaient 36


def partage(fiche):
    """Les boutiques à photographier : celles faites à la main, et les `auto` si le lieu le demande (`pres_coupe.autos`, T1290)."""
    l = fiche['paquet']['pres']; return [p for p in l if not p.get('auto')], [p for p in l if p.get('auto')] if fiche['paquet']['pres_coupe'].get('autos') else []
def hd_autos(nom, la): return {p['cle']: {f: sha(f) for f in fichiers_hd(nom, p)} for p in la}
def decor_des_autos(fiche, doc):
    import pres_auto                                                               # qui importe lui-même les outils du lieu
    return pres_auto.regle_de(fiche, doc['mailles'])['decor']


def fonds_de_verre(baies, glaces):
    """T1303 : aux Champs-Élysées, le fond d'une vitrine est parfois une glace, sans carte peinte derrière, ou avec une carte qui n'en couvre qu'une part : cette glace-là est le fond de sa baie ; une porte sans carte se photographie
    juste derrière son verre, comme les autres. `glaces` : [(s0, s1, z0, z1, plan)] ; une baie que ses cartes couvrent déjà en entier ne bouge pas."""
    B = [list(x) for x in baies]
    for s0, s1, z0, z1, plan in sorted({tuple(float(round(v, 3)) for v in g) for g in glaces if (g[4] < -PLAN or -0.4 < g[4] < -0.2) and g[3] - g[2] > 1.5 and g[1] - g[0] > 0.3}):
        if sum(max(0.0, min(x[1], s1) - max(x[0], s0)) for x in B) < s1 - s0 - 0.1: B = [x for x in B if x[0] < s0 - 0.05 or x[1] > s1 + 0.05] + [[s0, s1, z0, z1, -PLAN if plan < -PLAN else round(plan - 0.01, 3)]]
    return sorted(B)


def cachees(q, baies, glaces):
    """T1303 : derrière une devanture dont chaque glace a sa photo, plus rien ne se voit : ces triangles-là (panneaux sombres d'un bout à l'autre de la boutique, aux Champs-Élysées) s'en vont. Une seule glace sans photo, et tout reste."""
    if not baies or any(sum(max(0.0, min(x[1], s1) - max(x[0], s0)) for x in baies) < s1 - s0 - 0.1 for s0, s1, *_ in glaces): return np.zeros(len(q), bool)
    return q[..., 1].max(1) < -0.35


def preparer_auto(nom, p, doc, M, bouts, noms, noms_verre, coul_de, neuves, tenues):
    """T1290 : une boutique `auto`. Rend ses baies et la photo de chacune ; ôte ce qu'elles remplacent : cartes peintes, rideaux, lampes, et, derrière une vitrine, le fond, les joues, le sol et le plafond (`poser_autos` les redonne).
    Son enseigne, ses piles et son châssis restent : l'outil les a taillés dans la HD sur ceux de la simple."""
    vers, _ = repere(p); cle = 'pres/' + p['cle']; feuilles = [m['nom'] for m in mailles_de(doc, FEUILLE)]; noms = [n for n in dict.fromkeys([*noms, *feuilles]) if n in M]; R = {n: vers(M[n][0]['position']) for n in noms}
    bout = lambda n: next((x for x in bouts[n] if x[0] == cle), [cle, np.zeros((0, 3), int)]); cartes = max(feuilles, key=lambda n: len(bout(n)[1])); L = 2 * p['demi']
    # T1351 : les plats vont au relief du pavé de la boutique, le premier qui porte un bout `pres/<cle>` ; dans un autre pavé ils seraient dessinés pour rien
    reliefs = [n for n in noms if n not in feuilles and n not in noms_verre and 'color' in M[n][0] and 'uv' not in M[n][0]]; relief = next((n for n in reliefs if len(bout(n)[1])), reliefs[0])
    verre = [(q[:, 0].min(), q[:, 0].max(), q[:, 1].max()) for n in noms_verre for _, i in bouts[n] for q in R[n][i] if (q[:, 0] > -0.05).all() and (q[:, 0] < L + 0.05).all() and (abs(q[:, 1]) < PLAN).all() and q[:, 2].max() < p['haut'] + 0.1]      # la glace de la rue reste au lieu, hors de la coupe
    glaces = [(q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max(), q[:, 1].max()) for n in noms_verre for k, i in bouts[n] for q in R[n][i] if k == cle or q[:, 0].min() > -0.05 and q[:, 0].max() < L + 0.05 and -0.4 < q[:, 1].min() and q[:, 1].max() < -0.2 and q[:, 2].max() < p['haut'] + 0.1]      # celle de sa porte reste au lieu
    baies = fonds_de_verre(baies_de(R[cartes], bout(cartes)[1], verre), glaces); src = tenues.get(cle) or tenues.setdefault(cle, lire_hd(nom, p)); coul = coul_de(cartes if src[5] is None else max(feuilles, key=lambda n: coul_de(n)[0])); plans = {}; pas = 2 * AUTO
    for x in baies:
        if (cle, x[4]) not in tenues:
            im = photo(src, L, p['haut'], -x[4], pas, VANTAIL if x[4] > -0.4 else DEHORS, coul / coul_de(cartes)); vide = np.isnan(im[..., 0]); im[vide] = np.nanmean(im.reshape(-1, 3), 0) if vide.any() and not vide.all() else 0; tenues[cle, x[4]] = im
        plans[x[4]] = tenues[cle, x[4]]
    for n in noms:
        x = bout(n); q = R[n][x[1]]; dans = np.zeros(len(q), bool)
        for s0, s1, z0, z1, d in baies: ici = (q[..., 0] > s0 - 0.03).all(1) & (q[..., 0] < s1 + 0.03).all(1) & (q[..., 2] > z0 - 0.06).all(1) & (q[..., 2] < z1 + 0.03).all(1); dans |= ici & ((q[..., 1].max(1) < d) if n in noms_verre else (q[..., 1].max(1) < -0.1) | ((q[..., 1].min(1) < -0.2) & (d < -0.4)))
        if n in feuilles or n.endswith('-relief'): dans |= cachees(q, baies, [*glaces, *((s0, s1) for s0, s1, _ in verre)])
        if dans.any(): x[1] = x[1][~dans]; neuves.add(n)
    T, U, H = src[0], src[1], src[2]; q, n, plats, teintes = T.min(1), T.max(1), [], []; larg = (n - q)[:, ::2]
    for s0, s1, z0, z1, d in (x for x in baies if x[4] > -0.4):                    # les plats du vantail HD (montants, traverses, panneau), tels quels : une photo à dix texels par mètre les noierait
        for i in np.nonzero((q[:, 0] > s0 - 0.06) & (n[:, 0] < s1 + 0.06) & (n[:, 1] - q[:, 1] < 0.005) & (q[:, 1] > -0.35) & (n[:, 1] < -0.01) & (n[:, 2] < p['haut']) & (larg.min(1) > 0.035) & (larg.prod(1) > 0.024))[0]:
            A = src[3][H[i]]
            if A.shape[0] == 2: plats.append(T[i]); teintes.append(A[0, int(U[i, 0, 0] * A.shape[1])])
    return dict(p=p, baies=baies, plans=plans, pas=pas, coul=coul, toile=cartes, clarte=CLARTE if src[5] is None else CLARTE_SOLEIL, relief=relief, plats=np.array(plats).reshape(-1, 3), teintes=np.repeat(np.array(teintes).reshape(-1, 3), 3, 0), face=np.array((p['nx'], 0, -p['ny'])))


def ranger_autos(nom, autos, libre, prises, plafond, tuiles_max, tenues):
    """La densité commune des photos `auto`, et leurs morceaux (comme `ranger`), dans ce que les photos faites à la main laissent libre."""
    boites = [x[:4] for v in autos for x in v['baies']]; cle = ('trous', json.dumps(prises))
    if cle not in tenues:
        F = libre.copy(); trous = []
        for _, x0, y0, x1, y1, X, Y in prises: F[Y - 1:Y + y1 - y0 + 1, X - 1:X + x1 - x0 + 1] = False
        H, W = F.shape[0] // 2, F.shape[1] // 2; F = F[:2 * H, :2 * W].reshape(H, 2, W, 2).all((1, 3))      # à deux texels près : quatre fois plus vite
        while len(trous) < 90 and (r := grand(F, PETIT // 2))[0] >= 60: trous.append([2 * v for v in r[1:]]); F[r[2]:r[4], r[1]:r[3]] = False
        tenues[cle] = trous
    essai = lambda d: ranger(boites, tenues[cle], d, tuiles_max); d = math.floor(plafond * 10) / 10; q = essai(d); bas, haut = AUTO_MINI, d
    while q is None and haut - bas > 0.06:
        d = round((bas + haut) / 2, 2); q = essai(d); bas, haut = (d, haut) if q is not None else (bas, d)
        if q is not None and haut - bas > 0.06: q = None
    d = d if q is not None else math.floor(bas * 10) / 10; q = q if q is not None else essai(d)
    while q is None and d > AUTO_MINI: d = round(d - 0.1, 1); q = essai(d)
    if q is None: raise SystemExit('%s : la feuille `%s` n\'a pas la place des photos des boutiques `auto`, même à %d texels/m' % (nom, FEUILLE, AUTO_MINI))
    return d, [list(map(int, x)) for x in q]


def poser_autos(M, bouts, autos, tuiles, d, t, feuille, neuves):
    """Peint et pose ces photos : deux triangles par morceau ; derrière une vitrine, ses joues, son sol et son plafond étirent le bord de la photo jusqu'à la glace : pas un texel de plus."""
    l = [(v, x) for v in autos for x in v['baies']]; W, H = t['l'], t['h']; neufs = {}
    for i, x0, y0, x1, y1, X, Y in tuiles:
        v, (s0, s1, z0, z1, pl) = l[i]; ex, ez = mailles_photo((None, (s0, s1, z0, z1, pl), None), d); w, h = x1 - x0, y1 - y0; e = B_AUTO
        im = extrait(v['plans'][pl], v['pas'], s0 + (x0 - 1) * ex, s0 + (x1 + 1) * ex, z0 + (y0 - 1) * ez, z0 + (y1 + 1) * ez, w + 2, h + 2, Image.LANCZOS) * v['clarte'] / v['coul']; feuille[Y - 1:Y + h + 1, X - 1:X + w + 1] = np.round(srgb(np.clip(im, 0, 1)) * 255)
        a, b, c, f = s0 + x0 * ex, s0 + x1 * ex, z0 + y0 * ez, z0 + y1 * ez; quads = [([(a - e, pl, c - e), (b + e, pl, c - e), (b + e, pl, f + e), (a - e, pl, f + e)], [(X, Y), (X + w, Y), (X + w, Y + h), (X, Y + h)])]
        if pl < -0.4:
            g, k = X + 0.5, X + w - 0.5; bas, haut = Y + 0.5, Y + h - 0.5
            if x0 == 0: quads.append(([(s0, DEVANT, c), (s0, pl, c), (s0, pl, f), (s0, DEVANT, f)], [(g, Y), (g, Y), (g, Y + h), (g, Y + h)]))
            if b > s1 - ex / 2: quads.append(([(s1, pl, c), (s1, DEVANT, c), (s1, DEVANT, f), (s1, pl, f)], [(k, Y), (k, Y), (k, Y + h), (k, Y + h)]))
            if y0 == 0: quads.append(([(a, pl, z0), (a, DEVANT, z0), (b, DEVANT, z0), (b, pl, z0)], [(X, bas), (X, bas), (X + w, bas), (X + w, bas)]))
            if f > z1 - ez / 2: quads.append(([(a, pl, z1), (b, pl, z1), (b, DEVANT, z1), (a, DEVANT, z1)], [(X, haut), (X + w, haut), (X + w, haut), (X, haut)]))
        neufs.setdefault(v['p']['cle'], []).extend(quads)
    def ajouter(v, n, P, champs):
        A = M[n][0]; cle = 'pres/' + v['p']['cle']; x = next((x for x in bouts[n] if x[0] == cle), None); k = len(A['position'])
        if x is None: bouts[n].append(x := [cle, np.zeros((0, 3), int)])
        plus = {a: np.zeros((len(P), *c.shape[1:])) for a, c in A.items()}; plus['position'] = repere(v['p'])[1](P)
        for a, c in champs.items(): plus[a][:] = c
        for a in A: A[a] = np.concatenate([A[a], plus[a].astype(np.float32)])
        neuves.add(n); return x, k
    for v in autos:
        if len(v['plats']): u, i = np.unique(np.concatenate([v['plats'].round(3), v['teintes'].round(2)], 1), axis=0, return_inverse=True); x, k = ajouter(v, v['relief'], u[:, :3], {'normal': (v['p']['nx'], 0, -v['p']['ny']), 'color': u[:, 3:]}); x[1] = np.concatenate([x[1], k + i.reshape(-1, 3)])
        if not (q := neufs.get(v['p']['cle'])): continue
        P = np.array([c for a, _ in q for c in a], float); x, k = ajouter(v, v['toile'], P, {'normal': v['face'], 'uv': np.array([c for _, a in q for c in a], float) / (W, H)})
        x[1] = np.concatenate([x[1], np.array([(j + a, j + b, j + c) for j in range(k, k + len(P), 4) for a, b, c in ((0, 1, 2), (0, 2, 3))], int)])


def dehors(p, src, M, R, bout, regle, neuves, plans):
    """Le relief peint du dehors prend, couleur par couleur, la teinte médiane de la HD au même endroit. Avec `peint` (T1398), sans ce qu'une image de la feuille couvre juste devant : une borne noire prenait la teinte de sa carte."""
    images = np.concatenate([R[n][bout(n)[1]] for n in M if n in R and 'uv' in M[n][0] and len(bout(n)[1])]) if p.get('peint') else np.zeros((0, 3, 3))
    def vue(d):                                                                  # un store avance parfois au-delà de 2 m (Village Madeleine)
        if round(d, 2) not in plans: plans[round(d, 2)] = photo(src, 2 * p['demi'], p['haut'] + 0.9, -d, 40, -recul(d), bord=d + 0.3)
        return plans[round(d, 2)]
    for n in regle['entiers']:
        A, idx = M[n][0], bout(n)[1]; q = R[n][idx]
        if 'color' not in A or not len(idx): continue
        lo, hi = q.min(1), q.max(1); face = (hi[:, 1] - lo[:, 1] < 0.02) & (lo[:, 1] > -0.02); teintes = np.round(A['color'][idx][:, 0] * 64).astype(int); vus = {}; bandeau = (regle.get('bords') == 'glace') & (lo[:, 2] > 2.2) & (hi[:, 0] - lo[:, 0] > 1.2 * p['demi'])      # un bandeau peint comme les piles a sa propre teinte en HD (Caramel)
        for i in np.nonzero(face & ((hi[:, 0] - lo[:, 0]) * (hi[:, 2] - lo[:, 2]) > 0.1))[0]:
            im = vue(lo[i, 1]).copy() if len(images) else vue(lo[i, 1])
            for g in images[(abs(images[..., 1] - lo[i, 1] - 0.03) < 0.03).all(1)]: u = [max(0, int(v * 40 + 0.5) + e) for v, e in zip((g[:, 0].min(), g[:, 0].max(), g[:, 2].min(), g[:, 2].max()), (-1, 1, -1, 1))]; im[u[2]:u[3], u[0]:u[1]] = np.nan
            a = [max(0, int(v * 40 + 0.5)) for v in (lo[i, 0], hi[i, 0], lo[i, 2], hi[i, 2])]; m = im[a[2]:max(a[3], a[2] + 1), a[0]:max(a[1], a[0] + 1)].reshape(-1, 3); m = m[~np.isnan(m[:, 0])]
            if len(m): vus.setdefault((*teintes[i], bandeau[i]), []).append((np.median(m, 0), len(m)))
        for c, l in vus.items():
            k = np.average([x for x, _ in l], 0, [n_ for _, n_ in l]); f = (teintes == c[:3]).all(1) & (bandeau == c[3]) & (q[..., 1].min(1) > -0.2); v = np.unique(idx[f]); A['color'][v, :3] = k; tourner(A, v, p); neuves.add(n)


def deplier(p, src, M, R, bout, cartes, baies, v, neuves):
    """Avec `bords`, ce que le relief simple dessine de côté ou par-dessous, et que la HD éclaire comme sa façade (elle n'a que cette normale-là) :
    le dessous, les flancs et le dos d'un store quittent `vcFlat`, qui les éteint, pour la feuille des boutiques (`unis`), à la teinte HD ; un drapeau prend la
    normale de la rue. L'allège, 2 cm derrière les piles, vient à leur nu : la fente se voyait de biais (T901). Au soleil, tout le devant de bois passe aussi dans la feuille des boutiques."""
    T, U, rang, atlas = src[:4]; W = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); aire = np.linalg.norm(W, axis=1); W = W / np.maximum(aire, 1e-9)[:, None]; C = T.mean(1)
    def teinte(q, w, d=0.16):
        lo, hi = q.min(0) - (0.1, 0.1, 0.2), q.max(0) + (0.1, 0.1, 0.2); k = np.flatnonzero((W @ w > 0.85) & (C > lo).all(1) & (C < hi).all(1) & (C[:, 1] > d)); x = []
        for i in k: im = atlas[rang[i]]; u = U[i].mean(0) % 1; x.append(im[int(u[1] * im.shape[0]), int(u[0] * im.shape[1])])
        return np.average(x, 0, aire[k]) if len(k) else None
    for n in M:
        if n not in R: continue
        x = bout(n); q = R[n][x[1]]
        if not len(q): continue
        w = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); a = np.linalg.norm(w, axis=1); w = w / np.maximum(a, 1e-9)[:, None]
        if 'color' in M[n][0]:
            for s0, s1, z0, z1, d in baies:                                        # (repère retourné : z vers le bas y est positif)
                f = (q[..., 0] > s0 - 0.01).all(1) & (q[..., 0] < s1 + 0.01).all(1) & (q[..., 2] < z0 + 0.03).all(1) & (q[..., 1] > -0.02).all(1) & (q[..., 1].max(1) > 0.03); k = np.unique(x[1][f]); k = k[(R[n][k, 1] > 0.03)]
                R[n][k, 1] += 0.02; M[n][0]['position'][k] = repere(p)[1](R[n][k]).astype(np.float32)
                f = (q[..., 0] > s0 - 0.01).all(1) & (q[..., 0] < s1 + 0.01).all(1) & (q[..., 2] < z0 + 0.03).all(1) & (abs(q[..., 1]) < 0.012).all(1) & (a > 0.02); k = np.unique(x[1][f])      # devanture de pierre : allège au nu de la glace, piles 2 cm devant (Kuiten, Cosy)
                R[n][k, 1] += 0.02; M[n][0]['position'][k] = repere(p)[1](R[n][k]).astype(np.float32)
            q = R[n][x[1]]
            devant = (w[:, 1] < -0.9) & (q[..., 1].min(1) > -0.05) if src[5] is not None else np.zeros(len(q), bool)      # au soleil, `vcFlat` rend la même teinte plus terne et plus orange que la matière des vitrines : les bois du devant y passent aussi
            store = (q[..., 1].max(1) > 0.5) & (q[..., 2].min(1) > 2.2) & (a > 0.08) & ((w[:, 2] > 0.3) | (abs(w[:, 0]) > 0.9) | (w[:, 1] > 0.9)); garde = ~devant; v['unis'] += [(q[i], M[n][0]['color'][x[1][i, 0], :3].astype(float)) for i in np.flatnonzero(devant)]
            pierre = (q[..., 1].max(1) > 0.05) & (q[..., 1].max(1) <= 0.5) & (q[..., 1].min(1) > -0.1) & (q[..., 2].min(1) > 2.2) & (a > 0.05) & (w[:, 2] > 0.9)      # dessous du bandeau et de sa moulure, olive dans `vcFlat`
            for i in np.flatnonzero(store | pierre):
                t = teinte(q[i], w[i], 0.16 if store[i] else 0.0)
                if t is not None: v['unis'].append((q[i], t)); garde[i] = False
            if not garde.all(): x[1] = x[1][garde]; neuves.add(n)
        elif n == cartes:
            f = (np.ptp(q[..., 0], 1) < 0.02) & (q[..., 1].min(1) > 0.16); M[n][0]['normal'][np.unique(x[1][f])] = (p['nx'], 0, -p['ny']); neuves.add(n)


def tourner(A, v, p):
    """Les faces du dehors, vers la rue comme celles de la HD : certaines tournaient le dos au soleil, et la même couleur y sortait éteinte."""
    f = np.array((p['nx'], 0, -p['ny'])); v = v[abs(A['normal'][v] @ f) > 0.8]; A['normal'][v] = f


def plaques(q, f, d, uv=None):
    """T1397 (`plaques` d'une ligne de la fiche) : une façade de `numeros/` pose plusieurs images au même plan (un M, puis un mot) ; prises ensemble, elles n'en feraient qu'une. Un groupe par suite de faces qui se touchent, le long du mur ou, l'une sur l'autre (T1398 : la tête d'une borne et sa carte), en hauteur.
    Avec `uv`, deux groupes qui lisent les mêmes texels (un nom répété, T1396) n'en font qu'un : `une_seule` choisit ensuite celui qu'on photographie."""
    ici = np.nonzero(f & (abs(q[:, 0, 1] - d) < 0.02))[0]; L = []; fin = -1e9
    for i in sorted(ici, key=lambda i: q[i, :, 0].min()):
        if q[i, :, 0].min() >= fin + 0.02: L.append(np.zeros(len(q), bool))
        L[-1][i] = True; fin = max(fin, q[i, :, 0].max())
    sortie = []
    for m in L:
        haut = -1e9
        for i in sorted(np.nonzero(m)[0], key=lambda i: q[i, :, 2].min()):
            if q[i, :, 2].min() > haut + 0.05: sortie.append(np.zeros(len(q), bool))
            sortie[-1][i] = True; haut = max(haut, q[i, :, 2].max())
    L = sortie
    if uv is None: return L
    lu = lambda g: np.concatenate([uv[g].min((0, 1)), uv[g].max((0, 1))]); S = []
    for g in L:
        m = next((m for x, m in S if abs(x - lu(g)).max() <= 0.5), None)
        if m is None: S.append((lu(g), g))
        else: m |= g
    return [m for _, m in S]


def une_seule(f, q, uv):
    """T1396 : une enseigne posée deux fois ou plus sur la même devanture lit chaque fois les mêmes texels ; c'est la première qu'on photographie, et toutes la montrent. Prises d'un bloc, la photo des deux noms
    entrait dans la carte d'un seul : quatre noms serrés. Une seule carte, ou des cartes différentes : `f` tel quel."""
    groupes = []
    for i in sorted(np.flatnonzero(f), key=lambda i: q[i, :, 0].min()):
        if groupes and q[i, :, 0].min() < groupes[-1][1] + 0.02: groupes[-1][0].append(i); groupes[-1][1] = max(groupes[-1][1], q[i, :, 0].max())
        else: groupes.append([[i], q[i, :, 0].max()])
    lus = [np.concatenate([uv[g].min((0, 1)), uv[g].max((0, 1))]) for g, _ in groupes]
    if len(lus) < 2 or any(abs(x - lus[0]).max() > 0.5 for x in lus): return f
    seule = np.zeros(len(f), bool); seule[groupes[0][0]] = True; return seule


def enseigne(p, A, R, idx, t, marge=None):
    """La carte de l'enseigne : [{cle, texels [x0, y0, x1, y1], place [s0, s1, z0, z1, d]}], ses texels entiers seulement. `marge` (lieux à `bords`) reçoit les sommets de chaque côté du nom, qu'`unir` teint."""
    q, uv = R[idx], A['uv'][idx] * (t['l'], t['h']); f = (np.ptp(q[..., 1], 1) < 0.02) & (q[..., 1].min(1) > -0.05) & (np.ptp(uv[..., 0], 1) > PETIT) & (np.ptp(uv[..., 1], 1) > 6); sortie = []
    toutes = f
    for d, f in [(d, m) for d in sorted(set(q[f][:, 0, 1].round(2).tolist())) for m in (plaques(q, f, d, uv) if p.get('plaques') else [f])]:
        P, U = (v[une_seule(f & (abs(q[:, 0, 1] - d) < 0.02), q, uv)].reshape(-1, k) for v, k in ((q, 3), (uv, 2))); a, b, c, e = P[:, 0].min(), P[:, 0].max(), P[:, 2].min(), P[:, 2].max(); u0, u1 = (U[abs(P[:, 0] - x) < 0.01][:, 0].mean() for x in (a, b)); v0, v1 = (U[abs(P[:, 2] - x) < 0.01][:, 1].mean() for x in (c, e))
        if u1 <= u0 or v1 <= v0: raise SystemExit('%s : enseigne retournée dans la feuille' % p['cle'])
        tourner(A, np.unique(idx[f & (abs(q[:, 0, 1] - d) < 0.02)]), p); x0, y0, x1, y1 = (int(v) for v in (np.floor(u0), np.floor(v0), np.ceil(u1), np.ceil(v1))); s, z = (lambda u: a + (u - u0) * (b - a) / (u1 - u0)), (lambda v: c + (v - v0) * (e - c) / (v1 - v0))
        dedans = np.unique(idx[f & (abs(q[:, 0, 1] - d) < 0.02)]); bord = (abs(q[..., 1] - d) < 0.03).all(1) & (q[..., 2] > c - 0.02).all(1) & (q[..., 2] < e + 0.02).all(1) & ~toutes      # le reste du bandeau, uni, de part et d'autre du nom : la toile de la HD au ras du nom
        for cote, x in ((q[..., 0].max(1) < a + 0.02, x0 + 2.5), (q[..., 0].min(1) > b - 0.02, x1 - 2.5)): v = np.setdiff1d(idx[bord & cote], dedans); A['uv'][v, 0] = x / t['l']; A['uv'][v, 1] = (min(v0, v1) + 2.5 if marge is not None else (v0 + v1) / 2) / t['h']; tourner(A, v, p); marge is None or marge.append(([x0, y0, x1, y1], A, v))
        sortie.append({'cle': p['cle'], 'texels': [x0, y0, x1, y1], 'place': [round(float(v), 4) for v in (s(x0), s(x1), z(y0), z(y1), d)]})
    return sortie


def sans_moulure(im):
    """L'enseigne vue de la rue sans la moulure qui la couvre en haut ou en bas : ces rangées-là prennent la teinte de la toile, un accent qui y monte reste."""
    n = len(im); cote = im[:, [0, 1, -2, -1]]; rang = np.median(cote, 1); toile = np.median(cote[n // 4:n - n // 4].reshape(-1, 3), 0); loin = abs(rang - toile).max(-1) > 0.04; im = im.copy()
    for suite in (range(n // 4), range(n - 1, n - 1 - n // 4, -1)):
        k = [y for y in suite if loin[y]]
        for y in (range(min(suite[0], k[-1]), max(suite[0], k[-1]) + 1) if k else ()): im[y][abs(im[y] - rang[y]).max(-1) < 0.15] = toile
    loin = abs(im - toile).max(-1, keepdims=True); part = np.clip((loin - 0.07) / 0.07, 0, 1); return toile + (im - toile) * part      # la toile unie, comme le reste du bandeau : ses nuances dessinaient un cadre autour du nom


def joue_en(q, s, z0, z1): return (abs(q[..., 0] - s) < 0.02).all(1) & (q[..., 2] > z0 - 0.06).all(1) & (q[..., 2] < z1 + 0.03).all(1)
def fond(q): return (q[..., 1].min(1) < -0.2) & (q[..., 1].max(1) > -0.1)
def joues_de(R, idx, baies):
    """Les joues des baies : [s, côté qu'elles regardent (1 : vers les s croissants), avant, plan de la photo, z0, z1]."""
    sortie = []
    for s0, s1, z0, z1, d in baies:
        for s, c in ((s0, 1), (s1, -1)):
            q = np.concatenate([R[n][f][joue_en(R[n][f], s, z0, z1) & fond(R[n][f])].reshape(-1, 3) for n, f in idx.items()])
            if len(q): sortie.append([float(round(v, 3)) for v in (q[:, 0].mean(), c, q[:, 1].max(), d, q[:, 2].min(), q[:, 2].max())])
    return sortie


def teinter(A, R, idx, baies, v, face):
    """Sols et plafonds des baies : la couleur de la photo au bord qu'ils touchent (unité de `vcFlat` : la couleur, sans feuille), et sa lumière : leur normale est celle de la photo.
    `vcFlat` recalcule pourtant sa normale (`flatShading`) : un plafond n'y reçoit que la lumière du sol, sable, et un blanc y sort ocre. Un sol y prend celle du ciel, et sort orangé. Avec `bords`, sols et plafonds quittent cette maille : `poser` les rend dans celle de la photo. Rend les faces gardées."""
    garde = np.ones(len(idx), bool)
    for s0, s1, z0, z1, d in baies:
        im, pas = v['plans'][d], v['pas']; q = R[idx]; dans = (q[..., 0] > s0 - 0.03).all(1) & (q[..., 0] < s1 + 0.03).all(1) & (q[..., 2] > z0 - 0.06).all(1) & (q[..., 2] < z1 + 0.03).all(1) & (q[..., 1].min(1) < -0.3) & (q[..., 1].max(1) > -0.1) & (np.ptp(q[..., 2], 1) < 0.02)
        for f in idx[dans]:
            A['normal'][f] = face; a = [int(max(0, x) * pas) for x in (s0, s1, z0, z1)]; bas = R[f][0, 2] < (z0 + z1) / 2; e = pas // 5
            if v['bords']:                                                         # ce que la HD montre là où l'œil voit ce sol, au ras de la glace ; un plafond ne se voit que de près
                o = OEIL if bas else PRES; im = v['bords'][o]; fond = np.ptp(R[f][:, 1]); e = max(3, int(fond * abs(HAUT_OEIL - (z0 if bas else z1)) / (o + fond) * pas))
                a = [[int(max(0, x) * pas) for x in y[:4]] for y in baies if abs(y[2] - z0) < 0.02 and abs(y[4] - d) < 0.02]      # les deux vitrines ensemble : un objet au bord de l'une ne teint pas son sol
                bande = np.concatenate([(im[q[2]:q[2] + e, q[0]:q[1]] if bas else im[q[3] - e:q[3], q[0]:q[1]]).reshape(-1, 3) for q in a])
            else: bande = im[a[2]:a[2] + e, a[0]:a[1]] if bas else im[a[3] - e:a[3], a[0]:a[1]]
            A['color'][f, :3] = teinte = (np.nanmedian if v['bords'] else np.median)(bande.reshape(-1, 3), 0)
            if v['bords']: v['plafonds'].append((R[f], teinte)); garde[(idx == f).all(1)] = False
    return idx[garde]


def texel(im, teinte, n=5):
    """Le carré de `n` texels le plus uni et le plus proche d'une teinte : (écart, x, y) de son centre."""
    if min(im.shape[:2]) < n: return np.inf, 0, 0
    q = np.lib.stride_tricks.sliding_window_view(im, (n, n), (0, 1)); e = abs(q.mean((-1, -2)) - teinte).max(-1) + 2 * q.std((-1, -2)).max(-1); y, x = np.unravel_index(e.argmin(), e.shape); return float(e[y, x]), x + n / 2, y + n / 2


def unir(M, vues, feuille, vide, cote=16):
    """Les pans unis (`deplier`) : chaque teinte HD est peinte dans un carré de la feuille que rien ne lit (un bloc de WebP : plus petit, il prenait du voisin), et tous ses pans lisent son milieu."""
    H, W = feuille.shape[0] // cote, feuille.shape[1] // cote; places = [(y * cote, x * cote) for y, x in np.argwhere(vide[:H * cote, :W * cote].reshape(H, cote, W, cote).all((1, 3)))]; prises = {}
    def carre(cle, c):
        """Le milieu du carré de la teinte `c`, peint s'il manque."""
        if c not in prises:
            if not places: raise SystemExit('%s : la feuille `%s` n\'a plus de place pour la teinte d\'un pan uni' % (cle, FEUILLE))
            y, x = prises[c] = places.pop(0); feuille[y:y + cote, x:x + cote] = c
        y, x = prises[c]; return (x + cote / 2) / feuille.shape[1], (y + cote / 2) / feuille.shape[0]
    for cle, v in vues.items():
        for i, (_, teinte) in enumerate(v['unis'] if 'a_unir' in v else ()): a = v['a_unir'] + 3 * i; M[v['toile']][0]['uv'][a:a + 3] = carre(cle, tuple(int(x) for x in np.round(srgb(np.clip(teinte / v['coul'], 0, 1)) * 255)))
    for cle, v in vues.items():                                                    # T934 : les deux côtés du nom, de sa toile ; deux texels de WebP les teignaient de deux tons
        for A, s, c in v.get('a_teindre', ()): A['uv'][s] = carre(cle, c)


def mailles_photo(x, d): _, (a, b, z0, z1, _), j = x; return (b - a) / max(1, round((b - a) * (SERRE if j else 1) * d)), (z1 - z0) / max(1, round((z1 - z0) * d))


def poser(M, bouts, l, surfaces, e, t, vues):
    """Les photos : deux triangles par morceau, dans la queue de leur devanture."""
    B, d = 0.002, e['densite']
    for p in l:
        n = vues[p['cle']]['toile']; A = M[n][0]
        x = next((x for x in bouts[n] if x[0] == 'pres/' + p['cle']), None)
        if x is None: bouts[n].append(x := ['pres/' + p['cle'], np.zeros((0, 3), int)])
        vers, depuis = repere(p); P, UV, T3, T3uv = [], [], [], []; modele = x[1][0][0] if len(x[1]) else 0
        for i, x0, y0, x1, y1, X, Y in e['tuiles']:
            c, (s0, s1, z0, z1, pl), j = surfaces[i]
            if c != p['cle']: continue
            ex, ez = mailles_photo(surfaces[i], d); q = [(s0 + a * ex + u * B, pl, z0 + b * ez + v * B) for a, b, u, v in ((x0, y0, -1, -1), (x1, y0, 1, -1), (x1, y1, 1, 1), (x0, y1, -1, 1))]
            if j: q = [(j[0], j[2] - a, z) for a, _, z in q]
            u, v = B / ex, B / ez; q_ = [((X - u) / t['l'], (Y - v) / t['h']), ((X + x1 - x0 + u) / t['l'], (Y - v) / t['h']), ((X + x1 - x0 + u) / t['l'], (Y + y1 - y0 + v) / t['h']), ((X - u) / t['l'], (Y + y1 - y0 + v) / t['h'])]; tour = -1 if j and j[1] < 0 else 1; P += q[::tour]; UV += q_[::tour]      # la joue tournée vers les s décroissants : même image, face retournée
        for R, teinte in vues[p['cle']]['plafonds']:                                   # un plafond, sur un seul texel de ces photos : même matière, même lumière
            if not P: break
            v = vues[p['cle']]; l_ = [(*texel(extrait(v['plans'][surfaces[i][2] or surfaces[i][1][4]], v['pas'], *(surfaces[i][1][0] + k * mailles_photo(surfaces[i], d)[0] for k in (x0, x1)), *(surfaces[i][1][2] + k * mailles_photo(surfaces[i], d)[1] for k in (y0, y1)), x1 - x0, y1 - y0), teinte), X, Y) for i, x0, y0, x1, y1, X, Y in e['tuiles'] if surfaces[i][0] == p['cle']]
            ecart, x_, y_, X, Y = min(l_); T3.append(R); T3uv += [((X + x_) / t['l'], (Y + y_) / t['h'])] * 3
        nu = len(T3); T3 += [R for R, _ in vues[p['cle']]['unis']]; T3uv += [(0, 0)] * (3 * (len(T3) - nu))      # leur texel : `unir`, la feuille finie
        if not P: print('  %s : aucune baie trouvée, la devanture simple garde son dessin' % p['cle']); continue
        k, c4 = len(A['position']), len(P); P = np.concatenate([np.array(P, float), *T3]); UV += T3uv; neuf = {q: np.repeat(v[modele][None], len(P), 0) for q, v in A.items()}; neuf['position'] = depuis(P).astype(np.float32); neuf['uv'] = np.array(UV, np.float32)
        if 'aFen' in neuf: neuf['aFen'][:] = 0                                         # la photo n'est pas une fenêtre qui s'allume : la salle est déjà peinte éclairée
        if 'normal' in neuf: neuf['normal'][:] = vues[p['cle']]['face']
        d_ = c4 + 3 * nu; vues[p['cle']]['a_unir'] = k + d_
        if 'normal' in neuf: neuf['normal'][d_:] = (p['nx'], 0, -p['ny'])
        for q in A: A[q] = np.concatenate([A[q], neuf[q].astype(np.float32)])
        T = [(k + j + a, k + j + b, k + j + c) for j in range(0, c4, 4) for a, b, c in ((0, 1, 2), (0, 2, 3))] + [(k + j, k + j + 1, k + j + 2) for j in range(c4, len(P), 3)]; x[1] = np.concatenate([x[1], np.array(T, int).reshape(-1, 3)])
