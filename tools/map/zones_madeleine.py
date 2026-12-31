"""La rue Royale et la place de la Madeleine en deux lieux (T556, docs/lieux/madeleine.md). `zones_royale.construire` les dessine d'un seul
tenant, avec un seul soleil et un seul tirage ; `partager` en rend l'un ou l'autre, coupés à `PORTE_Y`, plus ce qu'on voit de l'autre quand
il n'est pas chargé : les mêmes triangles, la même feuille de sol, donc rien ne change de forme ni de teinte quand la porte s'ouvre."""
import math
import numpy as np
from PIL import Image
import fiches as F
import raccord as RA
import zones_royale_platanes as PL
import zones_royale_sculpture as U
from facades import RENVOI
from voisin import _voir, joindre
from zones_outils import Maille, ReliefRenvoi, trancher, webp

# entre deux platanes (438 et 444,5), avant les feux et le passage piéton de la place, à la limite de deux maisons à l'ouest ; à l'est la
# maison d'angle commence à 439 : elle est toute à la place. À plus de 210 m des deux autres portes (T550 : aucune n'attend l'autre)
PORTE_Y, MAISON_E, LARGE, RECOUVRE = 443.0, 439.0, 21.4, 3.0
COUPE_Y = 536.0                                                                  # T282 : plan qui sépare les blocs de mobilier et d'église (au nord de la caméra des vues de retour)
PRES = 34.0                                                                      # troncs du voisin en vraies copies jusque-là ; plus loin, des prismes
PIXELS = 14                                                                      # plus petit triangle gardé, toutes vues comprises
# rangs de l'atlas des façades (2048, du pied vers le haut : 24 à 40 m sur 46) où est l'ordonnance du sud de la rue : de la place, on ne la voit qu'à 95 m et plus
RANG_A, RANG_B, SERRE = 1064, 1784, 4


def morceau(m, garde):
    """Les triangles de `m` retenus par le masque `garde`."""
    idx = np.array(m.idx).reshape(-1, 3)[garde]; s, inv = np.unique(idx, return_inverse=True); q = Maille(m.attrs, m.fixes); q.idx = [int(i) for i in inv.reshape(-1)]
    q.a = {k: np.asarray(m.a[k], float).reshape(m.n(), -1)[s].reshape(-1).tolist() for k in m.attrs}; return q


def coins(m):
    """[n, 3, 3] : les triangles de `m` dans le repère du jeu (x, y, z)."""
    p = np.array(m.a['position'], float).reshape(-1, 3)[np.array(m.idx, int).reshape(-1, 3)]; return np.stack([p[..., 0], -p[..., 2], p[..., 1]], 2)


def deux(m, ouest=PORTE_Y, est=PORTE_Y):
    """`m` coupé à la porte : (rue, place) ; `ouest` et `est` : le plan de chaque côté de l'axe."""
    if ouest == est: return trancher(m, 'y', ouest)
    c = coins(m)[..., 0].mean(1) < 0; r = (Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes))
    for g, y in ((c, ouest), (~c, est)):
        for a, b in zip(r, trancher(morceau(m, g), 'y', y)): joindre(a, b)
    return r


def vus(murs, lots, vues, seuils):
    """Par maillage de `lots`, les triangles vus d'au moins une des `vues` (x, y, z, cap en degrés, 90 vers la Madeleine) ; `murs` cache.
    `seuils` : les pixels qu'il y faut, par maillage ; un seul suffit à l'église, dont on voit le fond des galeries de la Concorde."""
    T = [coins(m) for m in [*murs, *lots]]; n0 = sum(len(t) for t in T[:len(murs)]); G = np.concatenate(T); n = np.zeros(len(G), int)
    for x, y, z, cap in vues:
        a = math.radians(90 - cap); c, s = math.cos(a), math.sin(a); q = G - (x, y, z); n += _voir(np.stack([q[..., 0] * c - q[..., 1] * s, q[..., 0] * s + q[..., 1] * c, q[..., 2]], 2), [(0.0, 0.0, 0.0)], n0)
    r, o = [], n0
    for t in T[len(murs):]: r.append(n[o:o + len(t)] >= seuils[len(r)]); o += len(t)
    return r


# d'où l'on regarde l'autre lieu : de la rue (et de la place de la Concorde) vers l'église ; de la place vers la rue
VERS_PLACE = [(x, y, z, 90 + c) for y, z, X, C in ((15, 2.9, (0,), (0,)), (60, 2.6, (-8, 8), (0,)), (104, 2.9, (3,), (0,)), (180, 2.6, (-9, 0, 9), (0,)), (290, 2.4, (-12, 0, 12), (0,)), (372, 2.4, (-18, 0, 18), (0,)), (412, 2.4, (-19, -7, 7, 19), (0,)), (436, 2.4, (-20, -8, 8, 20), (-38, 0, 38)), (441, 3.4, (-19, 0, 19), (-30, 30))) for x in X for c in C]
VERS_RUE = [(x, y, z, -90 + c) for y, z, X, C in ((442, 3.4, (-19, 0, 19), (-30, 30)), (447, 2.4, (-20, -8, 8, 20), (-35, 0, 35)), (463, 2.4, (-45, -18, 0, 18, 45), (0,)), (490, 2.8, (-26, -9, 9, 26), (0,)), (560, 2.6, (-40, -26, 26, 40), (0,)), (640, 2.6, (-44, -30, 30, 44), (0,))) for x in X for c in C]


def lointain(brut, nom, moi, autre, vues, pre, poses):
    """Les maillages `pre-*` : ce qu'on voit de `autre` (ses maillages) depuis ici, `moi` (les miens) cachant le reste."""
    lots = [e for e in autre if e['mat'] not in ('z-sol', 'z-bordure', 'z-peinture')]; gardes = vus([e['m'] for e in moi if e['mat'] not in ('z-sol', 'z-bordure', 'z-peinture', 'z-feuilles')], [e['m'] for e in lots], vues, [1 if 'eglise' in e['mat'] else PIXELS for e in lots])
    V, L = ReliefRenvoi(brut['O'], (1, 1, 1), RENVOI, 0.4), {}
    fondre = {} if nom == 'royale' else {'z-mur-ombre': 'z-mur-dos', 'z-mur-b': 'z-mur'}     # quarante-sept triangles à 60 m et plus ne valent pas deux appels
    for e, g in zip(lots, gardes):
        k = fondre.get(e['mat'], e['mat'])
        if g.any(): joindre(V if k in ('vcFlat', 'vcFlatP') else L.setdefault(k, Maille(e['m'].attrs)), morceau(e['m'], g), 'ombre' in e['mat'] and k.endswith('-dos') and L[k].n() > 0)
    for x, y, ech in poses: V.prisme(x, y, 0.24 * ech, 0.16 * ech, 0, 5.6 * ech, 4 if nom != 'royale' else 8, (158, 150, 130))
    P = ReliefRenvoi(brut['O'], (1, 1, 1), RENVOI, 0.4); RA.barriere(P, -LARGE, LARGE, PORTE_Y + 0.45 if nom == 'royale' else PORTE_Y - RECOUVRE - 0.45)
    au_sol = [dict(e, nom=pre + '-' + e['mat'][2:]) for e in autre if e['mat'] in ('z-sol', 'z-bordure', 'z-peinture')]
    if nom != 'royale':                                                          # la tranche des trottoirs de la rue, dans son sol : un appel de moins
        b = next(e['m'] for e in au_sol if e['mat'] == 'z-bordure'); au_sol = [e for e in au_sol if e['mat'] != 'z-bordure']
        t = Maille({'position': 3, 'normal': 3, 'uv': 2}); t.idx = list(b.idx); t.a = {'position': list(b.a['position']), 'normal': list(b.a['normal']), 'uv': [v for i in range(b.n()) for v in brut['Fe'].uv(b.a['position'][i * 3], -b.a['position'][i * 3 + 2])]}
        s = Maille(t.attrs); joindre(s, au_sol[0]['m']); joindre(s, t); au_sol[0]['m'] = s
    return au_sol + [dict(nom=pre + '-' + k[2:], mat=k, m=m, **(dict(plans=1) if k == 'z-feuilles' else {})) for k, m in L.items()] + [dict(nom=pre + '-volumes', mat='vcFlat', m=V), dict(nom='porte-madeleine' if nom == 'royale' else 'porte', mat='vcFlat', m=P)]


def serrer(v):
    """L'ordonnée d'un texel de l'atlas des façades (0 à 1) dans l'atlas de la place, où les rangs du sud de la rue sont serrés."""
    r = v * 2048.0; e = (RANG_B - RANG_A) * (1 - 1 / SERRE); return np.where(r <= RANG_A, r, np.where(r >= RANG_B, r - e, RANG_A + (r - RANG_A) / SERRE)) / (2048.0 - e)


def facades(FA, serre):
    """Textures `facade` et `facade-m`, telles quelles pour la rue, rangs du sud serrés pour la place (2,9 Mio de moins)."""
    T = FA.textures()
    if not serre: return T
    rgb, _ = FA.atlas()
    def court(a, k): m = a[RANG_A // k:RANG_B // k].astype(float); h, l, c = m.shape; return np.concatenate([a[:RANG_A // k], m.reshape(h // SERRE, SERRE, l, c).mean(1).round().astype(np.uint8), a[RANG_B // k:]])
    m = court(np.frombuffer(T[1]['data'], np.uint8).reshape(T[1]['h'], T[1]['l'], 4), 4); a = court(np.asarray(rgb), 1)
    return [dict(T[0], h=a.shape[0], data=webp(a)), dict(T[1], h=m.shape[0], data=m.tobytes())]


def eglise(demi):
    """L'atlas de l'église ; `demi` : à moitié, pour la rue, qui n'en est jamais à moins de 55 m."""
    a = U.atlas_eglise(); l, h = U.L, U.H
    if demi: l, h = l // 2, h // 2; a = np.asarray(Image.fromarray(np.asarray(a, np.uint8)).resize((l, h), Image.BOX))
    return dict(nom='eglise', l=l, h=h, c=0, data=webp(a, 90), rep=0, aniso=8, srgb=1, type='image/webp')


def dallage(poly, y, sens):
    """Un trottoir (polygone convexe) coupé à y ; `sens` 1 : garde le nord. None s'il n'en reste rien."""
    r = []
    for (ax, ay), (bx, by) in zip(poly, poly[1:] + poly[:1]):
        da, db = (ay - y) * sens, (by - y) * sens
        if da >= 0: r.append((ax, ay))
        if da * db < 0: t = da / (da - db); r.append((ax + (bx - ax) * t, y))
    return [[round(x, 2), round(v, 2)] for x, v in r] if len(r) > 2 else None


def deboucher(trottoirs, debouches):
    """T678 : les trottoirs ouverts aux débouchés `[x, y0, y1]` de la fiche (une rue qui sort par un front est ou ouest) : celui que traverse
    le plan x perd sa bande de y0 à y1. Sans cela `garer` range des voitures le long de sa bordure, en travers de la rue qui débouche."""
    for x, y0, y1 in debouches:
        trottoirs = [q for p in trottoirs for q in ((dallage(p, y0, -1), dallage(p, y1, 1)) if min(c[0] for c in p) < x < max(c[0] for c in p) else (p,)) if q]
    return trottoirs


def partager(nom, brut):
    """(solides, trottoirs, mailles, textures, matériaux, mobilier, copies) de `royale` ou de `madeleine`."""
    rue = nom == 'royale'; moi, lui = (0, 1) if rue else (1, 0); parts = ([], [])
    def verser(k, m, mat, **q):
        for i, (l, p) in enumerate(zip(parts, m)):
            if p.tri(): l.append(dict(nom=('royale-', 'madeleine-')[i] + k, mat=mat, m=p, **q))
    verser('sol', deux(brut['sol']), 'z-sol', ombre=1); verser('bordures', deux(brut['bord']), 'z-bordure', ombre=1); verser('peinture', deux(brut['peint']), 'z-peinture', ombre=1, ordre=-5)
    for e in brut['FA'].mailles('royale'): verser(e['nom'][7:], deux(e['m'], PORTE_Y, MAISON_E), e['mat'])
    # T282 (B580) : mobilier en blocs taillés au plan y = COUPE_Y (et x = 0 au nord) : dos à la place de la Madeleine, ce qui est derrière la
    # caméra n'est plus dessiné. L'église est d'un seul tenant depuis T556 (deux appels de moins)
    vide = lambda m: Maille(m.attrs, m.fixes); FS, FN = trancher(brut['F'], 'y', COUPE_Y); FNO, FNE = trancher(FN, 'x', 0.0)
    verser('eglise', (vide(brut['E'].soleil), brut['E'].soleil), 'z-eglise'); verser('eglise-dos', (vide(brut['E'].dos), brut['E'].dos), 'z-eglise-dos')
    verser('mobilier', deux(FS), 'vcFlat'); verser('mobilier-no', (vide(FN), FNO), 'vcFlat'); verser('mobilier-ne', (vide(FN), FNE), 'vcFlat')
    H = brut['HOUP']; g = np.zeros(H[''].tri(), bool)
    for y, a, b in brut['RANGS']: g[a:b] = y < PORTE_Y
    verser('platanes', (morceau(H[''], g), morceau(H[''], ~g)), 'z-feuilles', plans=1)
    for k in ('-no', '-ne'): verser('platanes' + k, (vide(H[k]), H[k]), 'z-feuilles', plans=1)

    # T566 : les commerces, chacun déjà dans son lieu ; leur relief rejoint le mobilier, taillé aux mêmes plans, l'autre lieu n'en garde que des aplats
    for i, n in enumerate(('royale', 'madeleine')):
        sud, nord = trancher(brut['BQ'][n].V, 'y', COUPE_Y)
        for k, m in zip(('', '-no', '-ne'), (sud, *trancher(nord, 'x', 0.0))):
            if m.n(): joindre(next(e['m'] for e in parts[i] if e['nom'] == n + '-mobilier' + k), m)
    bq_mailles, bq_textures, bq_mats = brut['BQ'][nom].rendre(nom); autre = 'madeleine' if rue else 'royale'
    A = np.array(brut['poses']).reshape(-1, 5); y = -A[:, 2]; d = (y - PORTE_Y) * (-1 if rue else 1); poses = A[d > -PRES]      # les miens, et ceux du voisin tout près de la porte
    mailles = parts[moi] + bq_mailles + lointain(brut, nom, parts[moi], parts[lui] + [dict(nom=autre + '-commerces', mat='vcFlat', m=brut['BQ'][autre].loin)], VERS_PLACE if rue else VERS_RUE, 'loin-madeleine' if rue else 'repli-royale', [(a[0], -a[2], a[4]) for a in A[d <= -PRES]])
    if not rue: mailles += brut['LOIN']
    mailles += [dict(nom=n, mat='z-platane', m=m, modele=True) for n, m in brut['BOIS']]
    textures, mats = facades(brut['FA'], not rue), brut['FA'].mats()
    if not rue:
        for e in mailles:
            if e['mat'].startswith('z-mur'): uv = np.array(e['m'].a['uv'], float).reshape(-1, 2); uv[:, 1] = serrer(uv[:, 1]); e['m'].a['uv'] = uv.reshape(-1).tolist()
    Fe, (plein, demi, masq) = brut['Fe'], brut['sheet']
    textures = [dict(nom='sol', l=Fe.W, h=Fe.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=Fe.W // 2, h=Fe.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                dict(nom='sol-m', l=Fe.W // 2, h=Fe.H // 2, c=4, data=masq.tobytes(), rep=1, aniso=1), *textures, eglise(rue),
                dict(nom='pierre-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1),
                dict(nom='feuilles', l=PL.L_AT, h=PL.H_AT, c=0, data=PL.atlas()[0], rep=0, aniso=4, srgb=1, type='image/webp'),
                # T302 (B636) : écorce de platane tirée d'une photo CC0, lue par le bois de la place à la place de sa tuile de sillons
                *bq_textures, dict(nom='ecorce-platane', l=PL.COTE_EC, h=PL.COTE_EC, c=1, data=PL.ecorce(), rep=1, aniso=4)]
    gris = {'map': 'eglise', 'roughnessMap': 'pierre-m', 'metalnessMap': 'pierre-m'}
    # `sel` : un champ que la page ne lit pas ; le changer quand le base64 du paquet contient par hasard un nom que docs.mjs interdit
    mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=F.fiches()[nom]['paquet'].get('sel', 1)), *bq_mats,
            dict(nom='z-bordure', base='bordure', tex={'solCarte': 'sol'}), dict(nom='z-peinture', base='peinture', tex={'solCarte': 'sol', 'matMask': 'sol-m'}), *mats,
            dict(nom='z-eglise', base='t38-vitres', tex=dict(gris), coul=[1.22, 1.19, 1.14]), dict(nom='z-eglise-dos', base='t38-vitres', tex=dict(gris), coul=list(RENVOI)),
            dict(nom='z-feuilles', base='ajoure', tex={'map': 'feuilles'}), dict(nom='z-platane', base='bois-arbre', tex={'uEcorce': 'ecorce-platane'}, uni={'uEcHaut': PL.HAUT_EC})]
    bord = lambda s, k: s['y'] + k * (s['r'] if 'r' in s else s['hh'])
    solides = [s for s in brut['solides'] if (bord(s, -1) < PORTE_Y if rue else bord(s, 1) > PORTE_Y - RECOUVRE)]
    trottoirs = [q for q in (dallage(p, PORTE_Y if rue else PORTE_Y - RECOUVRE, -1 if rue else 1) for p in brut['dallages']) if q]
    trottoirs = deboucher(trottoirs, F.fiches()[nom]['paquet'].get('style', {}).get('debouches', []))
    mobilier = [m for m in brut['mobilier'] if (m[2] < PORTE_Y) == rue]
    return solides, trottoirs, mailles, textures, mats, mobilier, [dict(nom='platanes', modele='platane', mat='z-platane', niveaux=PL.NIVEAUX, poses=poses.reshape(-1).tolist())]
