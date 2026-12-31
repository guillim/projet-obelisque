"""T570 : les triangles bâtis qu'on ne voit de nulle part dans un lieu (dos d'un monument, noyau d'immeuble, bord d'un objet caché par son voisin de vitrine).

    python3 tools/lieux/commun/caches.py <lieu>        à refaire quand le bâti du lieu change ; puis les deux constructions d'usage

Bâtit le lieu entier (au-dessus du plafond peut-être : l'échec de `lieu.py` ne compte pas ici), dessine ses maillages de tous les endroits où peut être la caméra (toute l'aire et 4 m autour, un œil tous les 3 m à quatre hauteurs jusqu'à
7,5 m, et `YEUX_PLUS`, la rue du voisin ; T855 : `style.caches.vus_de`, les lieux d'où l'on voit aussi celui-ci, yeux et murs : sans eux, ce que seul le voisin voit part, c'est ainsi que Marigny a perdu son côté ouest ; T663 : `style.caches` de la fiche change le pas, les hauteurs, la marge, la finesse du dessin, ajoute les aires des voisins et une contre-épreuve ; B1066 : `dessin.SEUIL` tient pour jamais vu ce qui ne couvre pas plus de ce nombre de pixels d'une image), et note dans `<lieu>/caches.txt` la clef de chaque triangle jamais vu. `retirer` les ôte à la construction. Une clef est
celle des neuf coordonnées : une pièce déplacée ne correspond plus et reste dessinée, donc un fichier périmé coûte des triangles, jamais un trou. Demande `cc`.
Une part du dessin par cœur libre, toutes sur le même fichier des triangles vus ; ce qui ne peut plus rien apprendre n'est pas dessiné (T717, caches_dessin.h) : le résultat est celui du dessin entier."""
import base64, math, os, subprocess, sys, tempfile, zlib

import numpy as np

import fiches
import natif

ICI = os.path.dirname(os.path.abspath(__file__)); GRAIN = 128
BATI = ('vcFlat', 'z-mur', 'z-monument', 'z-boutique', 'z-palais')
YEUX_PLUS = {'augustin': (-25, -120, 25, 0), 'champs': (-104, -70, -40, 60), 'galerie': (-54, 518, -6, 830)}      # galerie (T827) : le quai jusqu'au pont des Arts, où ouvrira `arts`


def fichier(nom): return os.path.join(ICI, '..', nom, 'caches.txt')


def bati(e, aussi=()): return e['mat'].startswith((*BATI, *aussi)) and not e.get('modele') and not e['nom'].startswith(('repli', 'loin', 'porte'))


def clefs(p, idx):
    q = np.round(np.asarray(p, float).reshape(-1, 3) * GRAIN).astype('<i4')[np.asarray(idx, int)].reshape(-1, 9); return np.array([zlib.crc32(t.tobytes()) for t in q], '<u4')


def retirer(nom, mailles, sauf=(), garde=(), modeles=None, aussi=()):
    """`sauf` (T663) : préfixes de matériaux qu'on ne touche pas. `garde` (T668) : boîtes [x0, y0, x1, y1] du jeu où rien n'est retiré : là, ce qui cachait
    au moment du relevé n'y est plus (une rue ouverte depuis), en attendant un relevé neuf. `modeles` (B1070) : { modèle posé une seule fois : son échelle }, élagué aussi, à une clef deux fois plus fine
    (au pas des clefs du bâti, ses coordonnées tombaient juste entre deux et 55 triangles sur 541 seulement se retrouvaient).
    `aussi` (T827) : débuts de matériaux de plus à élaguer, les mêmes que `style.caches.aussi` au relevé."""
    if not os.path.exists(fichier(nom)): return mailles
    K = np.frombuffer(base64.b64decode(open(fichier(nom)).read()), '<u4'); gardes = 0
    for e in mailles:
        ech = (modeles or {}).get(e['nom'], 0)
        if not ech and (not bati(e, aussi) or e['mat'].startswith(tuple(sauf))): continue
        m = e['m']; idx = np.array(m.idx).reshape(-1, 3); c = np.asarray(m.a['position'], float).reshape(-1, 3)[idx].mean(1); tenu = np.zeros(len(idx), bool)
        for x0, y0, x1, y1 in garde: tenu |= (c[:, 0] > x0) & (c[:, 0] < x1) & (-c[:, 2] > y0) & (-c[:, 2] < y1)
        cache = np.isin(clefs(np.asarray(m.a['position'], float) * (2 * ech or 1), idx.reshape(-1)), K); gardes += int((tenu & cache).sum()); g = idx[tenu | ~cache]; s, inv = np.unique(g, return_inverse=True); n = m.n()
        m.idx = [int(i) for i in inv.reshape(-1)]; m.a = {k: np.asarray(v, float).reshape(n, -1)[s].reshape(-1).tolist() for k, v in m.a.items()}
    if garde: print('%s : %d triangles du relevé gardés par `garde`' % (nom, gardes))
    return [e for e in mailles if e['m'].tri()]


def yeux(aire, plus, pas=3.0, hauteurs=(1.3, 3.0, 5.2, 7.5), marge=4.0):
    E = set()
    for a, b, c, d, *r in aire:
        r = math.radians(r[0]) if r else 0.0; x, y = (a + c) / 2, (b + d) / 2; u, v = (c - a) / 2 + marge, (d - b) / 2 + marge
        E |= {(round((x + s * math.cos(r) - t * math.sin(r)) / pas), round((y + s * math.sin(r) + t * math.cos(r)) / pas)) for s in np.arange(-u, u + 0.1, pas) for t in np.arange(-v, v + 0.1, pas)}
    if plus: E |= {(round(x / pas), round(y / pas)) for x in np.arange(plus[0], plus[2] + 0.1, pas) for y in np.arange(plus[1], plus[3], 2 * pas)}
    return np.array([(x * pas, y * pas, z) for x, y in sorted(E) for z in hauteurs], '<f4')


def yeux_voisins(F, noms, R, pas=4.0, hauteurs=(1.3, 2.35, 5.2, 8.0)):
    """T663 : les yeux des lieux voisins qui montrent celui-ci (aires du catalogue, repère du jeu), rendus dans le repère `R` du lieu."""
    E = set()
    for x, y, u, v, *r in (q for k in noms for q in F[k]['catalogue']['aire']):
        r = math.radians(r[0]) if r else 0.0
        for s in np.arange(-u, u + 0.1, pas):
            for t in np.arange(-v, v + 0.1, pas): a, b = R.lieu(x + s * math.cos(r) - t * math.sin(r), y + s * math.sin(r) + t * math.cos(r)); E.add((round(a / pas), round(b / pas)))
    return np.array([(x * pas, y * pas, z) for x, y in sorted(E) for z in hauteurs], '<f4')


def murs_voisins(noms, R, creux):
    """T855 : les murs des lieux `noms` (paquets livrés, sans leurs vues lointaines, leurs portes ni ce qui s'efface au-delà d'une portée), dans le repère `R` : ils cachent, ils ne sont pas triés."""
    import voisin
    L = []
    for P in map(voisin.Paquet, noms):
        for e in P.doc['mailles']:
            if e.get('modele') or e.get('portee') or e['mat'].startswith(creux) or e['nom'].startswith(('repli', 'loin', 'porte')): continue
            A, i = P.maille(e['nom']); p = A['position'][i]; x, y = R.lieu(p[:, 0].astype(float), -p[:, 2].astype(float)); L.append(np.stack([x, y, p[:, 1]], 1).reshape(-1, 9))
    return np.concatenate(L).astype('<f4')


def dessiner(d, programme, T, yeux, vu, reglages=()):
    """T717 : compile `programme`.c dans `d` et complète `vu` (un booléen par triangle) de ce que montrent les `yeux`. Les triangles déjà vus au départ ne sont pas cherchés."""
    f = lambda q: os.path.join(d, q); n = fiches.coeurs(); exe = f(programme); natif.compiler(programme, exe, *reglages)
    for q, v in (('t', T), ('e', yeux)): open(f(q), 'wb').write(np.int32(len(v)).tobytes() + v.tobytes())
    vu.astype('<i4').tofile(f('vu'))
    L = [subprocess.Popen([exe, f('t'), f('e'), str(k), str(n), f('vu')]) for k in range(n)]
    if any([q.wait() for q in L]): raise SystemExit('caches : échec du dessin (%s)' % programme)
    return np.fromfile(f('vu'), '<i4') > 0


def du_catalogue(F, R):
    """L'aire d'un lieu (catalogue, repère du jeu) dans le repère `R` : [x0, y0, x1, y1, tour en degrés]."""
    return [[x - u, y - v, x + u, y + v, (r[0] if r else 0) - math.degrees(R.a)] for (x, y), u, v, *r in ((R.lieu(b[0], b[1]), *b[2:]) for b in F['catalogue']['aire'])]


def cameras(aire, nb, graine):
    """T663 : contre-épreuve. `nb` caméras tirées au sort dans l'aire (repère du lieu), hors de la grille des yeux : quatre sur dix à la hauteur de la caméra à pied,
    les autres de 0,5 à 9,5 m, cap quelconque, site de -35 à 25 degrés ; image de 1 688 x 780 (caches_epreuve.c). Les triangles vus sont gardés."""
    rng = np.random.default_rng(graine); surf = np.array([(c - a) * (e - b) for a, b, c, e, *r in aire]); C = []
    for k in rng.choice(len(aire), nb, p=surf / surf.sum()):
        a, b, c, e, *r = aire[k]; r = math.radians(r[0]) if r else 0.0; s, t = rng.uniform(-(c - a) / 2, (c - a) / 2), rng.uniform(-(e - b) / 2, (e - b) / 2)
        C.append(((a + c) / 2 + s * math.cos(r) - t * math.sin(r), (b + e) / 2 + s * math.sin(r) + t * math.cos(r), 2.35 if rng.random() < 0.4 else rng.uniform(0.5, 9.5), rng.uniform(0, 2 * math.pi), math.radians(rng.uniform(-35, 25))))
    return np.array(C, '<f4')


def main(nom):
    sys.path[:0] = [ICI, os.path.join(ICI, '..'), os.path.join(ICI, '..', '..', 'map')]
    import voisin
    from repere import RepereLieu
    if os.path.exists(fichier(nom)): os.remove(fichier(nom))
    subprocess.run([sys.executable, os.path.join(ICI, '..', 'lieu.py'), nom], stdout=subprocess.DEVNULL)
    FF = fiches.fiches(); F = FF[nom]; st = F['paquet']['style']; o = st.get('caches') or {}; P = voisin.Paquet(nom); R = RepereLieu(*st.get('repere', (0, 0, 90))); T, K = [], []      # T575 : un lieu droit, dans le repère du jeu
    aire = st.get('aire') or du_catalogue(F, R)      # T580 : dans le repère du lieu
    creux = ('z-feuilles', 'z-vitrine', 'z-verre', *o.get('creux', ()))                                # `creux` (T580) : autres débuts de noms ou de matériaux qui ne cachent rien (ajouré, eau, vue d'un voisin qui s'efface)
    for n in o.get('modeles', ()):                                                                     # B1070 : modèles posés une seule fois (le noyau de toutes les statues), relevés à leur place
        A, i = P.maille(n); p = A['position'].astype(float); a, z, b, r, e = P.lire(*next(q for q in P.doc['inst'] if q['modele'] == n)['poses'], '<f4', 0).astype(float); K.append(clefs(p * e * 2, i)); p = p[i] * e
        x, y = R.lieu(a + p[:, 0] * math.cos(r) + p[:, 2] * math.sin(r), p[:, 0] * math.sin(r) - p[:, 2] * math.cos(r) - b); T.append(np.stack([x, y, p[:, 1] + z], 1).reshape(-1, 9))
    for e in P.doc['mailles']:
        if e.get('modele') or e['mat'].startswith(creux) or e['nom'].startswith(creux[3:] or ('\n',)): continue      # ce qui laisse voir au travers ne cache rien
        A, i = P.maille(e['nom']); p = A['position'][i]; x, y = R.lieu(p[:, 0].astype(float), -p[:, 2].astype(float)); T.append(np.stack([x, y, p[:, 1]], 1).reshape(-1, 9)); K.append(clefs(A['position'], i) if bati(e, o.get('aussi', ())) and not e['mat'].startswith(tuple(o.get('sauf', ()))) else np.zeros(len(T[-1]), '<u4'))
    T, K, E = np.concatenate(T).astype('<f4'), np.concatenate(K), yeux(aire, YEUX_PLUS.get(nom), o.get('pas', 3.0), o.get('hauteurs', (1.3, 3.0, 5.2, 7.5)), o.get('marge', 4.0))
    c = T.reshape(-1, 3, 3).mean(1); tenus = np.zeros(len(T), bool)                                    # B1066 : `tenus` [[x0, y0, x1, y1]] : gardé, vu ou non (deux murs dans le même plan : le jeu montre l'autre)
    for x0, y0, x1, y1 in o.get('tenus', ()): tenus |= (c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 1] > y0) & (c[:, 1] < y1)
    if o.get('sommets'): E = np.concatenate([E, np.array(o['sommets'], '<f4')])                    # T580 : yeux de plus [x, y, z], là où l'on grimpe
    if o.get('voisins'): E = np.concatenate([E, yeux_voisins(FF, o['voisins'], R)])                # T663
    partout = aire                                                                                    # T827 : `partout` vrai : la contre-épreuve se fait aussi de `YEUX_PLUS` et de l'aire des voisins
    if o.get('partout'): partout = aire + ([[*YEUX_PLUS[nom], 0.0]] if nom in YEUX_PLUS else []) + [q for k in o.get('voisins', ()) for q in du_catalogue(FF[k], R)]
    reglages = ['-D%s=%s' % (k, v) for k, v in o.get('dessin', {}).items()]
    S = T.reshape(-1, 3, 3); fines = np.linalg.norm(np.cross(S[:, 1] - S[:, 0], S[:, 2] - S[:, 0]), axis=1) / 2 < o.get('fines', 0)      # T855 : `fines` (m²) : `SEUIL` ne juge pas une face plus petite, une statue en est faite et se trouerait
    def voir(d, Z, yeux, vu):
        gros = dessiner(d, 'caches', Z, yeux, vu, reglages)
        if not fines.any(): return gros
        f = np.append(fines, np.zeros(len(Z) - len(T), bool)); return np.where(f, dessiner(d, 'caches', Z, yeux, vu | ~f, [q for q in reglages if 'SEUIL' not in q]), gros)
    with tempfile.TemporaryDirectory() as d:
        vu = voir(d, T, E, (K == 0) | tenus)                                             # clef nulle : rien à décider
        if o.get('vus_de'):                                                                            # T855
            avant = vu; M = murs_voisins(o['vus_de'], R, creux); vu = voir(d, np.concatenate([T, M]), yeux_voisins(FF, o['vus_de'], R), np.append(vu, np.ones(len(M), bool)))[:len(T)]
            print('%s : les yeux de %s gardent %d triangles de plus' % (nom, ', '.join(o['vus_de']), int((vu & ~avant).sum())))
        if o.get('epreuve'):
            avant = vu; nb, graine, *px = o['epreuve']; fin = ['-DSEUIL=%d' % px[0]] if px else [r for r in reglages if 'SEUIL' in r]; vu = dessiner(d, 'caches_epreuve', T, cameras(partout, nb, graine), vu, fin)      # T855 : `epreuve` [caméras, graine, pixels] : ne rend que ce qui couvre plus de pixels
            if o.get('vus_de'):                                                                        # T855 : la même épreuve depuis les aires des voisins, derrière leurs murs
                vu = dessiner(d, 'caches_epreuve', np.concatenate([T, M]), cameras([q for k in o['vus_de'] for q in du_catalogue(FF[k], R)], nb, graine), np.append(vu, np.ones(len(M), bool)), fin)[:len(T)]
            print('%s : la contre-épreuve garde %d triangles de plus' % (nom, int((vu & ~avant).sum())))
    r = np.setdiff1d(K[~vu], np.append(K[vu], 0)).astype('<u4'); open(fichier(nom), 'w').write(base64.b64encode(r.tobytes()).decode() + '\n'); print('%s : %d triangles jamais vus sur %d, de %d yeux' % (nom, len(r), len(T), len(E)))


if __name__ == '__main__': main(sys.argv[1])
