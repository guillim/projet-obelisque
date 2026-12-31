"""Le voisin vu de loin quand il n'est pas là, pour une chaîne sans murs (T499, contrat : docs/lieux/moteur.md, « Chained zones »).

Les triangles sortent du paquet même du voisin, à leur place et avec leurs matériaux : à l'ouverture de la porte rien ne change de forme ni de
teinte. Seuls ceux qu'on voit d'une des `poses` y sont, et ses images sont réduites `k` fois (de loin, un point d'image par pixel d'écran).
Construire le voisin d'abord ; `loin-*`, `repli-*` et `porte*` du voisin ne sont jamais repris : deux constructions croisées se posent en un tour."""
import io, json, math, os

import numpy as np
from PIL import Image

import voisin as V
from jardin import ARC_M
from zones_tuileries_feuil import BANDES
from zones_outils import VERS_SOLEIL, Maille, trancher


FE_BANDES = dict(BANDES)                                                             # celles du jardin : `carrousel` pose les siennes dans le module


def _reduite(P, t, k, nom, peints=()):
    """La texture `t` du paquet `P`, `k` fois plus petite ; `peints` : carrés de teinte (`_peindre`)."""
    l, h = max(2, t['l'] // k), max(2, t['h'] // k); r = {**{a: b for a, b in t.items() if a != 'o'}, 'nom': nom, 'l': l, 'h': h}
    if t['type']:
        im = Image.open(io.BytesIO(P.octets(t))); s = io.BytesIO(); [im.paste(tuple(int(round(v)) for v in c) + (255,) * (im.mode == 'RGBA'), (x - 22, 0, x + 22, 44)) for x, c in peints]; im.resize((l, h), Image.LANCZOS).save(s, 'WEBP', quality=72, method=6, exact=im.mode == 'RGBA'); return {**r, 'data': s.getvalue()}
    a = P.image(t); C = [np.asarray(Image.fromarray(a[..., i]).resize((l, h), Image.BOX)) for i in range(a.shape[2])]; return {**r, 'data': np.stack(C, 2).tobytes()}


def _point(P, mat, rgb, mate=False):
    """Le point (u, v) de l'image du matériau `mat` de `P` le plus proche de la teinte `rgb`, sur un carré uni de 16 texels ; `mate` (B1070) :
    jamais sur du métal ou du verre (le vert sombre des lampadaires du pont tombait sur une vitre, noire et luisante)."""
    F = next(m for m in P.doc['mats'] if m['nom'] == mat)['tex']; t = next(t for t in P.doc['tex'] if t['nom'] == F['map']); a = np.asarray(Image.open(io.BytesIO(P.octets(t))).convert('RGB'), float); h, l = a.shape[0] // 16, a.shape[1] // 16
    b = a[:h * 16, :l * 16].reshape(h, 16, l, 16, 3); e = np.abs(b.mean((1, 3)) - rgb).sum(-1) + 2 * b.std((1, 3)).sum(-1)
    if mate: m = P.image(next(t for t in P.doc['tex'] if t['nom'] == F['metalnessMap']))[..., 2]; m = np.asarray(Image.fromarray(m).resize((l * 16, h * 16), Image.NEAREST)); e[m.reshape(h, 16, l, 16).max((1, 3)) > 8] = np.inf
    i, j = np.unravel_index(e.argmin(), e.shape); return ((j + 0.5) / l * (l * 16 / a.shape[1]), (i + 0.5) / h * (h * 16 / a.shape[0]))


def _ombres(P, mat, en, A, idx):
    """Des faces à l'ombre portée (`mat`, « -ombre », gain sous 1) versées dans le matériau au dos du soleil `en` (gain 3,2) : le point qui leur garde leur clarté. Sur leur propre
    image elles sortaient blanches (B1056 : le tour des arches vers le quai)."""
    D = {m['nom']: m for m in P.doc['mats']}; a = np.asarray(Image.open(io.BytesIO(P.octets(next(t for t in P.doc['tex'] if t['nom'] == D[mat]['tex']['map'])))).convert('RGB'), float); u = A['uv'][idx].mean(1) % 1
    return _point(P, en, _srgb(_lin(a[(u[:, 1] * a.shape[0]).astype(int), (u[:, 0] * a.shape[1]).astype(int)].mean(0)) * D[mat]['coul'] / D[en]['coul']))


def _lin(c): c = np.asarray(c, float) / 255; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def _srgb(v): return 255 * np.where(v <= 0.0031308, v * 12.92, 1.055 * np.maximum(v, 0) ** (1 / 2.4) - 0.055)


def _teintes(P, mat, rgb, mate=False):
    """Les deux points de `rgb` : à l'ombre et au soleil. Un matériau de façades au dos du soleil porte un gain (`coul`, 3,2) : une face au soleil sur la même feuille sortait blanche (B1052)."""
    return _point(P, mat, rgb, mate), _point(P, mat, _srgb(_lin(rgb) / (next(m for m in P.doc['mats'] if m['nom'] == mat).get('coul') or (1, 1, 1))), mate)


def _peindre(P, mat, rgb, peints):
    """B1070 : le point de `rgb`, peint dans la bande grise et unie du haut de la feuille de `mat` (48 lignes, rugueuse, sans métal), depuis la droite : le vert-de-gris du pont n'est nulle part sur
    des façades, au plus près il sortait brun. Seule la copie du lieu lointain porte ces carrés : `peints`, liste de (milieu en x, teinte), à passer à `_reduite` ; un carré à moins de 16 niveaux sert encore."""
    F = next(m for m in P.doc['mats'] if m['nom'] == mat)['tex']; t = next(t for t in P.doc['tex'] if t['nom'] == F['map']); x = next((x for x, c in peints if np.abs(c - rgb).sum() <= 16), None)
    if x is not None: return x / t['l'], 22 / t['h']
    x = t['l'] - 24 - 48 * len(peints)
    b = np.asarray(Image.open(io.BytesIO(P.octets(t))).convert('RGB'), float)[:48, max(0, x - 24):x + 24]; assert x > 24 and np.ptp(b, axis=(0, 1)).max() < 16, 'bande de teintes prise'
    peints.append((x, np.clip(rgb, 0, 255))); return x / t['l'], 22 / t['h']


def _propres(P, mat, A, idx, peints, garde, pas=24):
    """B1066 : chaque triangle à sa propre teinte, au pas près, prise sur la feuille de `mat` (une seule teinte pour tout rendait la chaussée du pont aussi pâle que son parapet).
    Une teinte vaut à l'ombre comme au soleil, son gain ôté : la normale fait le reste (prise telle quelle à l'ombre, la culée sortait blanche).
    Une teinte absente de la feuille (plus de 24 niveaux en tout, ou moins verte de plus de 5) y est peinte (`_peindre`) ; `garde` : les triangles qui seront dessinés, seuls à compter. Rend les sommets un par coin et les rangs, car un sommet partagé étalerait la feuille entière entre deux teintes."""
    i = idx.reshape(-1); A = {k: v[i] for k, v in A.items()}; n = len(i); c = _srgb(np.clip(A['color'][:, :3].reshape(-1, 3, 3).mean(1), 0, 1)); q = np.minimum(np.round(c / pas) * pas, 255)
    N = A['normal'] if 'normal' in A else np.tile(np.array([[0, 1, 0]], 'f4'), (n, 1)); uv = np.zeros((len(c), 2), 'f4')
    d = next(m for m in P.doc['mats'] if m['nom'] == mat); a = np.asarray(Image.open(io.BytesIO(P.octets(next(t for t in P.doc['tex'] if t['nom'] == d['tex']['map'])))).convert('RGB'), float)
    for t in np.unique(q[garde], axis=0):
        g = garde & (q == t).all(1); voulu = _srgb(_lin(c[g].mean(0)) / d['coul']); u, v = _teintes(P, mat, c[g].mean(0), True)[1]; y, x = int(v * a.shape[0]), int(u * a.shape[1])
        e = a[max(0, y - 7):y + 7, max(0, x - 7):x + 7].mean((0, 1)) - np.clip(voulu, 0, 255); uv[g] = _peindre(P, mat, voulu, peints) if np.abs(e).sum() > 24 or e[1] - e[0] < -5 else (u, v)
    return {'position': A['position'], 'normal': N, 'uv': np.repeat(uv, 3, 0), 'aFen': np.zeros((n, 4), 'f4')}, np.arange(n).reshape(-1, 3)


def au_soleil(N):
    """Les normales `N` (n, 3) tournées vers le soleil : le dessus d'un volume, ou sa face au soleil."""
    return (N[:, 1] > 0.5) | (N[:, 0] * VERS_SOLEIL[0] - N[:, 2] * VERS_SOLEIL[1] > 0.2)


def _au_pied(T, pieds):
    """Les triangles tout entiers à moins de 0,85 m d'un des points `pieds` [(x, y)]."""
    if not len(pieds): return np.zeros(len(T), bool)
    D = T[:, :, None, :2] - np.asarray(pieds, float)[None, None]; return (np.hypot(D[..., 0], D[..., 1]) < 0.85).all(1).any(1)


def vus(T, poses, murs=()):
    """Pour chaque triangle, ses pixels à la pose qui le montre le mieux, rapportés à ce qu'elle demande : gardé à 1 ou plus. `poses` :
    [(x, y, cap en degrés, pixels)] ; `murs` : quadrilatères (quatre points) d'ici, qui cachent."""
    M = np.array([t for a, b, c, d in murs for t in ((a, b, c), (a, c, d))], float).reshape(-1, 3, 3); n0 = len(M); Q = np.concatenate([M, T]); part = np.zeros(len(T))
    for x, y, cap, px in poses:
        c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap)); D = Q - np.array([x, y, 2.9])
        part = np.maximum(part, V._voir(np.stack([D[..., 0] * s - D[..., 1] * c, D[..., 0] * c + D[..., 1] * s, D[..., 2]], 2), [(0, 0, 0)], n0)[n0:] / px)
    return part


def poser(mailles, textures, mats, nom, pre, poses, k=4, murs=(), sans=(), zone=None, sol=None, k_sol=4, modeles=(), plus=None, en='', uni=None, entiers=(), tout=None, a_part=(), au_dela=None, pieds=(), fins=()):
    """Ajoute aux listes du paquet d'ici la vue du voisin `nom`, en maillages `<pre>-*`. `sans` : débuts des noms de maillages laissés ; `zone` :
    (x0, y0, x1, y1) à prendre ; `sol` : (x0, x1), le sol du voisin entre ces deux plans ; `modeles` : [(modèle, copies)] cuits à leur place, sans
    leur matériau ; `en` : un matériau qui prend aussi les faces des siens de même image (un appel au lieu de trois), chacune à la clarté qui domine, et avec `uni` (u, v) les volumes, à la teinte de ce point (ou { matériau : point }, ou 'propre' : chaque face à sa teinte, `_propres`) ; `plus` : volumes joints ;
    `entiers` : maillages gardés tels quels (deux verres au même plan se cachent l'un l'autre) ; `tout` (x0, y0, x1, y1) : là, chaque triangle est gardé, vu ou non (on y marche autour) ;
    `pieds` [(x, y)] : les triangles tout entiers à moins de 0,85 m de là sont gardés (le tronc d'un arbre dont l'image est posée : quatre triangles trop fins pour `px`, B1066) ;
    `fins` [(x, y, rayon, pixels)] : là, un triangle est gardé dès ce nombre de pixels (une lanterne, une statue : de petites faces dont l'ensemble se voit, B1070) ;
    `a_part` : matériaux que `en` ne prend pas (leur teinte est la leur) ;
    `au_dela` : { maillage `loin-*` du voisin : matériau du voisin de même image }, les fronts du lieu d'après, vus par l'ouverture (T689). Rend le nombre de triangles."""
    P = V.Paquet(nom); L, T = [], []; ici = {m['nom']: m for m in P.doc['mats']}; tex = {t['nom']: t for t in P.doc['tex']}; lots = {}; total = 0; peints = []
    for m in P.doc['mailles']:
        n = m['nom']
        if n in (au_dela or {}): m = {**m, 'mat': au_dela[n]}
        elif m.get('modele') or n.endswith('-sol') or 'bordures' in n or n.startswith(('loin-', 'repli', 'porte', *sans)): continue
        A, idx = P.maille(n); p = A['position'].astype(float); t = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)[idx].reshape(-1, 3, 3); g = np.arange(len(t))
        if zone: c = t.mean(1); g = np.flatnonzero((c[:, 0] > zone[0]) & (c[:, 0] < zone[2]) & (c[:, 1] > zone[1]) & (c[:, 1] < zone[3]) | _au_pied(t, pieds))
        if len(g): L.append((m, A, idx.reshape(-1, 3)[g])); T.append(t[g])
    for n, lot in modeles:
        i = next(q for q in P.doc['inst'] if q['nom'] == lot); A, idx = P.maille(n)
        for a, z, b, rot, e in P.lire(*i['poses'], '<f4', 0).reshape(-1, 5).astype(float):
            c, s = math.cos(rot), math.sin(rot); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); B = {**A, 'position': A['position'] @ R * e + (a, z, b), 'normal': A['normal'] @ R}; p = B['position']
            L.append(({'nom': n, 'mat': 'vcFlat', 'ordre': 0}, B, idx.reshape(-1, 3))); T.append(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)[idx].reshape(-1, 3, 3))
    if plus: lots['vcFlat'] = [plus, 0]
    v = vus(np.concatenate(T), poses, murs); o = 0
    if tout: c = np.concatenate(T).mean(1); v[(c[:, 0] > tout[0]) & (c[:, 1] > tout[1]) & (c[:, 0] < tout[2]) & (c[:, 1] < tout[3])] = 1.0
    v[_au_pied(np.concatenate(T), pieds)] = 1.0
    for x, y, r, p in fins: c = np.concatenate(T)[..., :2] - (x, y); v[(np.hypot(c[..., 0], c[..., 1]).max(1) < r) & (v * min(q[3] for q in poses) >= p)] = 1.0
    def verser(mat, A, idx, ordre):
        s, inv = np.unique(idx.reshape(-1), return_inverse=True); q = Maille({a: b.shape[1] for a, b in A.items()}); q.a = {a: b[s].reshape(-1).tolist() for a, b in A.items()}; q.idx = [int(i) for i in inv.reshape(-1)]
        V.joindre(lots.setdefault(mat, [Maille(q.attrs), ordre])[0], q)
    for m, A, idx in L:
        teinte = uni.get(m['mat']) if isinstance(uni, dict) else uni if m['mat'] in ('vcFlat', 'vcFlatP') else None
        propre = teinte == 'propre' and 'color' in A
        if propre: (A, idx), m, teinte = _propres(P, en, A, idx, peints, v[o:o + len(idx)] >= 1), {**m, 'mat': en}, None
        if teinte and np.ndim(teinte) == 2 and 'color' in A: c = A['color'][:, :3]; fonce = c.max(1) < 0.2
        else: fonce = None
        if en and en.endswith('-dos') and m['mat'].endswith('-ombre'): A = {**A, 'uv': np.full_like(A['uv'], 0) + np.array(_ombres(P, m['mat'], en, A, idx), 'f4')}
        if teinte: n = len(A['position']); A, m = {'position': A['position'], 'normal': A['normal'] if 'normal' in A else np.tile(np.array([[0, 1, 0]], 'f4'), (n, 1)), 'uv': np.full((n, 2), teinte[0] if np.ndim(teinte) == 2 else teinte, 'f4'), 'aFen': np.zeros((n, 4), 'f4')}, {**m, 'mat': en}
        if teinte and np.ndim(teinte) == 2: A['uv'][au_soleil(A['normal'])] = teinte[1]
        # la fonte et le bronze (lampadaires) ne prennent pas la teinte de la pierre
        if fonce is not None and fonce.any(): d = _teintes(P, en, _srgb(c[fonce].mean(0))); A['uv'][fonce] = d[0]; A['uv'][fonce & au_soleil(A['normal'])] = d[1]
        g = idx if m['nom'] in entiers else idx[v[o:o + len(idx)] >= 1]; o += len(idx); total += len(g)
        if en and m['mat'].endswith('-ombre') and not en.endswith(('-dos', '-ombre')): A = {**A, 'normal': np.tile(np.array([[-VERS_SOLEIL[0], 0, VERS_SOLEIL[1]]], 'f4'), (len(A['position']), 1))}     # à l'ombre dans un matériau au soleil : dos au soleil
        if len(g): verser('vcFlat' if m['mat'] == 'vcFlatP' else en if en and m['mat'] not in a_part and ici.get(m['mat'], {}).get('tex') == ici[en]['tex'] else m['mat'], A, g, m['ordre'])
    if sol:
        A, idx = P.maille(nom + '-sol'); m = Maille({a: b.shape[1] for a, b in A.items()}); m.a = {a: b.reshape(-1).tolist() for a, b in A.items()}; m.idx = idx.tolist()
        lots['z-sol'] = [trancher(trancher(m, 'x', sol[0])[1], 'x', sol[1])[0], 0]
    la = {t['nom'] for t in textures}
    for mat, (m, ordre) in lots.items():
        if mat not in ici: mailles.append(dict(nom=pre + '-volumes', mat=mat, m=m, plans=1)); continue
        d, court = ici[mat], mat[2:]; noms = {}
        for u, t in d['tex'].items():
            noms[u] = '%s-%s' % (pre, t)
            if noms[u] not in la: la.add(noms[u]); textures.append(_reduite(P, tex[t], (k_sol if mat == 'z-sol' else k) if tex[t]['l'] > 64 else 1, noms[u], peints if t == ici.get(en, {'tex': {}})['tex'].get('map') else ()))
        mats.append({**d, 'nom': 'z-%s-%s' % (pre, court), 'tex': noms}); mailles.append(dict(nom='%s-%s' % (pre, court), mat='z-%s-%s' % (pre, court), m=m, plans=1, ordre=ordre, **({'ombre': 1} if mat == 'z-sol' else {})))
    return total


def obelisque():
    """L'obélisque de la place aux cotes de `decor/monuments.ts`, sans gravure : l'axe se ferme dessus à 700 m et plus."""
    from jardin import Volumes
    m = Volumes(); m.bloc(-4.6, -4.6, 4.6, 4.6, 0, 1.0, (190, 186, 175), 'hsnoe'); m.bloc(-2.1, -2.1, 2.1, 2.1, 1.0, 5.7, (158, 153, 146), 'hsnoe')
    m.prisme(0, 0, 1.78, 1.08, 5.7, 27.7, 4, (196, 160, 134)); m.prisme(0, 0, 1.08, 0.02, 27.7, 29.6, 4, (222, 178, 78)); return m


def foire(m):
    """La grande roue et le haut du grand huit du jardin (`foire_loin.json`, relevé du jeu par `t505-foire-loin.test.mjs`), à deux faces, versés dans `m` : à 350 m et
    plus, seul dépasse des bosquets ce qui est à plus de 5 m."""
    d = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'foire_loin.json'))); q = d['roue']; X, Y, Z, R, n = q['x'], q['y'], q['z'], q['r'], q['n']; creme, rouge, or_ = (245, 236, 214), (217, 36, 60), (240, 180, 41)
    def lame(a, b, e, c, n_):
        for s in (-1, 1): m.plan([tuple(p[i] + k * e[i] for i in range(3)) for p, k in ((a, -1), (b, -1), (b, 1), (a, 1))], c, tuple(s * v for v in n_))
    P = lambda k, r: (X + r * math.sin(2 * math.pi * k / n), Y, Z - r * math.cos(2 * math.pi * k / n))
    for k in range(n):
        a, b = P(k, R), P(k + 1, R); lame(a, b, (0, 1.35, 0), creme, ((a[0] + b[0]) / 2 - X, 0, (a[2] + b[2]) / 2 - Z)); a, b = P(k, R - 1), P(k + 1, R - 1); u = ((a[0] + b[0]) / 2 - X, 0, (a[2] + b[2]) / 2 - Z); h = math.hypot(u[0], u[2]); lame(a, b, (u[0] / h * 0.9, 0, u[2] / h * 0.9), rouge, (0, 1, 0))
        if k % 2 == 0: a = P(k, R - 1); w = ((a[2] - Z) / (R - 1) * 0.13, 0, -(a[0] - X) / (R - 1) * 0.13); lame((X, Y, Z), a, w, creme, (0, 1, 0))
        a = P(k, R); m.bloc(a[0] - 0.95, Y - 0.75, a[0] + 0.95, Y + 0.75, a[2] - q['pend'], a[2] - q['pend'] + 0.85, creme, 'snoeb'); m.bloc(a[0] - 1.1, Y - 0.9, a[0] + 1.1, Y + 0.9, a[2] - 0.35, a[2], or_ if k % 2 else rouge, 'hsnoe')
    for s in (-1, 1): [lame((X + c * 9, Y + s * 3, 0), (X, Y + s * 2.1, Z), (0.38, 0, 0), creme, (0, 1, 0)) for c in (-1, 1)]
    for a, b in zip(d['voie'], d['voie'][1:] + d['voie'][:1]):
        if max(a[2], b[2]) > 5: h = math.dist(a[:2], b[:2]) or 1.0; nx, ny = (b[1] - a[1]) / h, (a[0] - b[0]) / h; lame(a, b, (0, 0, 0.28), rouge, (nx, ny, 0)); lame(a, b, (nx * 0.6, ny * 0.6, 0), creme, (0, 0, 1))
    for x, y, z in d['pieds']:
        if z > 6: lame((x, y, 4), (x, y, z), (0.2, 0, 0), creme, (0, 1, 0)); lame((x, y, 4), (x, y, z), (0, 0.2, 0), creme, (1, 0, 0))
    return m


def _arceaux(A, h):
    """B1054 : les arceaux des pelouses ont leur matière dans le jardin (B909, `z-fer`) ; vus d'ici ils reprennent la bande `arceaux` des feuillages, sans appel de plus.
    `jardin.Arceaux.pan` : quatre sommets par face, l'endroit puis l'envers, d'un ton plus sombre."""
    y0, l, tour = FE_BANDES['arceaux']; uv = A['uv'].astype(float); envers = np.arange(len(uv)) // 4 % 2
    return {**A, 'uv': np.stack([uv[:, 0] * ARC_M / tour, (y0 + 1.5 + uv[:, 1] * (l - 3)) / h], 1), 'color': np.outer(1 - 0.2 * envers, [1.1, 1.15, 1.0])}


def jardin(poses, bandes, haut, m):
    """Les bosquets taillés du jardin vus du Carrousel : leurs triangles mêmes, posés sur l'atlas d'ici (`bandes`, `haut` : ses rangs et sa hauteur ; mêmes images que là-bas) ;
    murets et mobilier versés dans `m`. Rend la maille des feuillages."""
    P = V.Paquet('tuileries'); L, T = [], []; h_atlas = next(t['h'] for t in P.doc['tex'] if t['nom'] == 'atlas')
    for n in ('tuileries-feuillage', 'tuileries-feuillage-est', 'tuileries-pierre', 'tuileries-pierre-est', 'tuileries-mobilier-est', 'tuileries-arceaux'):
        A, idx = P.maille(n)
        if n == 'tuileries-arceaux': A = _arceaux(A, h_atlas)
        p = A['position'].astype(float); idx = idx.reshape(-1, 3); L.append((n, A, idx)); T.append(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)[idx])
    v = vus(np.concatenate(T), poses); o = 0; G = None; H0 = h_atlas
    for n, A, idx in L:
        g = idx[v[o:o + len(idx)] >= 1]; o += len(idx); feuille = 'color' in A and 'uv' in A
        if feuille:
            y = A['uv'][g].mean(1)[:, 1] * H0; ici = np.zeros(len(g), int) - 1; noms = list(FE_BANDES)
            for k, b in enumerate(noms): ici[(y >= FE_BANDES[b][0]) & (y < FE_BANDES[b][0] + FE_BANDES[b][1])] = k
            garde = np.array([k >= 0 and noms[k] in bandes for k in ici]); g, ici = g[garde], ici[garde]
        q = Maille({a: b.shape[1] for a, b in A.items()}); q.a = {a: b[g.reshape(-1)].reshape(-1).tolist() for a, b in A.items()}
        if feuille:
            uv = A['uv'][g].astype(float)
            for k, b in enumerate(noms):
                w = ici == k
                if w.any(): y0, h, _ = FE_BANDES[b]; y1, h1, _ = bandes[b]; uv[w, :, 1] = (y1 + 1.5 + np.clip((uv[w, :, 1] * H0 - y0 - 1.5) / (h - 3), 0, 1) * (h1 - 3)) / haut
            uv[..., 0] -= np.floor(uv[..., 0].min(1))[:, None]; q.a['uv'] = uv.reshape(-1).tolist()
        # sommets communs réunis
        M = np.concatenate([np.round(np.array(q.a[a]).reshape(-1, q.attrs[a]) * 2048) for a in q.a], 1); _, i, inv = np.unique(M, axis=0, return_index=True, return_inverse=True); q.a = {a: np.array(b).reshape(-1, q.attrs[a])[i].reshape(-1).tolist() for a, b in q.a.items()}; q.idx = [int(k) for k in inv.reshape(-1)]
        if feuille: G = q if G is None else (V.joindre(G, q), G)[1]
        else: V.joindre(m, q)
    return G


def porche(x, y, nx, ny, demi, haut):
    """Quatre écrans autour d'une ouverture de `demi` m de part et d'autre de (x, y) et de `haut` m : ce qu'on voit au travers seulement."""
    P = lambda a, z: (x - ny * a, y + nx * a, z); Q = lambda a, b, z0, z1: [P(a, z0), P(b, z0), P(b, z1), P(a, z1)]
    # par bandes de 3 m : un écran dont un coin est derrière l'œil n'est pas dessiné
    return [Q(-demi, demi, haut + z, haut + z + 3) for z in range(0, 42, 3)] + [Q(k * demi + min(0, k) * 3 + k * a, k * demi + max(0, k) * 3 + k * a, z, z + 3) for k in (-1, 1) for a in range(0, 90, 3) for z in range(0, 48, 3)]


class Baies(V.Porte):
    """Une rangée de guichets (T504) : origine au bout des passages, y vers le voisin ; `arches` [(x, demi-largeur)] dans ce repère."""
    def __init__(self, repere, v, passages, sens):
        u = sum(a for a, _ in passages) / len(passages); x, y = repere.jeu(u, v); cap = math.degrees(repere.a) + (90.0 if sens > 0 else -90.0)
        V.RepereLieu.__init__(self, x, y, cap); self.retour = V.RepereLieu(*self.lieu(0, 0), 90.0 - math.degrees(self.a)); self.cap = cap; self.arches = sorted((self.lieu(*repere.jeu(a, v))[0], r) for a, r in passages)

    def ecran(self, y, haut, large=30.0):
        """Le mur percé des passages, en écrans de 3 m (un écran dont un coin est derrière l'œil n'est pas dessiné)."""
        P = lambda x, z: (*self.jeu(x, y), z); r = []; b = [self.arches[0][0] - large] + [v for x, d in self.arches for v in (x - d, x + d)] + [self.arches[-1][0] + large]
        for a, c in zip(b[::2], b[1::2]):
            n = max(1, math.ceil((c - a) / 3)); X = [a + (c - a) * i / n for i in range(n + 1)]; r += [[P(p, z), P(q, z), P(q, z + 3), P(p, z + 3)] for p, q in zip(X, X[1:]) for z in range(0, 24, 3)]
        return r + [[P(x - d, z), P(x + d, z), P(x + d, z + 3), P(x - d, z + 3)] for x, d in self.arches for z in np.arange(haut, haut + 21, 3)]

    def poses(self, prof, px):
        """Où l'on se tient pour voir au travers : devant la barrière, au fond du passage, puis sur la place, dans l'axe et de biais.
        Contre la barrière, où l'on n'attend qu'un chantier en retard, seules les grandes pièces comptent."""
        return [(*self.jeu(x + e, -d), self.cap - a, px * (4 if d < 4 else 1)) for x, _ in self.arches for d, e, A in ((3.5, 0, (-35, 0, 35)), (prof, 0, (0,)), (prof + 14, 0, (0,)), (prof + 16, 8, (20,)), (prof + 16, -8, (-20,)), (prof + 40, 0, (0,))) for a in A]


def par_les_guichets(mailles, textures, mats, nom, pre, q, prof, haut, zone, en, uni, k, px, sans=(), nez=0.0, fond=0.0, **plus):
    """Le lieu `nom` vu au travers des guichets `q` (`Baies`) : façades et volumes d'un appel (`en`, `uni` { matériau : teinte }), sol d'un autre, sa feuille coupée à ce qu'on en voit.
    `zone` [x0, y0, x1, y1] dans le repère des guichets ; `fond` : les façades vues plus loin, jusqu'à ce y ; `nez` : façades avancées d'autant vers nous, devant le même front du lointain de la place ; `plus` : réglages de `poser`."""
    C = [q.jeu(x, y) for x in (zone[0] - fond / 6, zone[2] + fond / 6) for y in (zone[1], max(zone[3], fond))]; X, Y = [c[0] for c in C], [c[1] for c in C]; n0 = len(mailles)
    n = poser(mailles, textures, mats, nom, pre, q.poses(prof, px), k, q.ecran(0.0, haut) + q.ecran(-prof, haut + 1.0), (nom + '-peinture', *sans), (min(X), min(Y), max(X), max(Y)), en=en, uni={m: c if c == 'propre' else _teintes(V.Paquet(nom), en, c) for m, c in uni.items()}, **plus)
    for e in mailles[n0:]:
        P = np.array(e['m'].a['position']).reshape(-1, 3); d = q.jeu(0, 0), q.jeu(0, 1); P += [(d[0][0] - d[1][0]) * nez, 0, -(d[0][1] - d[1][1]) * nez]; e['m'].a['position'] = P.reshape(-1).tolist()
    sol, tex, mat = V._feuille(V.Paquet(nom), q, zone, [0, 0, 0, 0], pre + '-')
    for t in tex:                                                                # à demi-finesse : de la place, ce sol est vu rasant à 20 m et plus
        a = np.frombuffer(t['data'], np.uint8).reshape(t['h'], t['l'], -1); a = np.stack([np.asarray(Image.fromarray(a[..., i]).resize((t['l'] // 2, t['h'] // 2), Image.BOX)) for i in range(a.shape[2])], 2); t.update(l=a.shape[1], h=a.shape[0], data=a.tobytes())
    textures += tex; mats.append(mat); mailles.append(dict(nom=pre + '-sol', mat=mat['nom'], m=sol, plans=1, ombre=1)); return n + sol.tri()


def arbres_loin(nom, lot, pre, boite=None):
    """Les arbres du voisin en images entières (`arbre-loin`), à leur place ; `boite` [x0, x1, y0, y1] (mètres du jeu) : ceux-là seuls."""
    P = V.Paquet(nom); i = next(q for q in P.doc['inst'] if q['nom'] == lot); p = [round(float(v), 4) for v in P.lire(*i['poses'], '<f4', 0)]
    if boite: p = [v for k in range(0, len(p), 5) if boite[0] <= p[k] <= boite[1] and boite[2] <= -p[k + 2] <= boite[3] for v in p[k:k + 5]]
    return dict(nom=pre, modele='arbre-loin', poses=p)
