"""T1351 : la vue lointaine qu'un lieu garde d'une rue suit ce que cette rue dessine. Les photos des devantures (`simple_pres`) ôtent de la rue les joues, les sols et
les plafonds de ses vitrines ; un voisin bâti avant elles les gardait, cachés derrière sa glace peinte de loin, et ne montrait plus de vrais triangles de l'autre lieu
(`t556`). Un triangle ne part d'un maillage `repli-<rue>*` ou `loin-<rue>*` que s'il remplit trois conditions : il est dans la rue d'avant ses photos et plus dans la
rue livrée, il tient dans la vitrine d'une de ses boutiques, et la vue du voisin a une face devant lui. Tout se lit dans les paquets publiés : un voisin rebâti seul le
refait de lui-même."""
import os, re, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import annexe as AN, avant_photos, fiches

PLACE, TEINTE = 0.005, 0.015                                                     # mètres et couleur : les tolérances de `t556`
FOND, DEVANT, BORD = 1.2, 0.1, 0.1                                               # le volume d'une vitrine : profondeur, avancée devant la façade, jeu aux bouts et en haut
MASQUE = 1.5                                                                     # la face qui cache est au plus à cette distance devant


def chemin(nom, F): return os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, F[nom]))


def triangles(b, m):
    """Les triangles d'un maillage coloré : (rangs des sommets, neuf coordonnées et couleurs de chacun)."""
    def lire(o, n, c): return AN.tableau(b, o, n, '<f4', 4 * c if m.get('plans') else 0).reshape(-1, c)
    o, n = m['idx']; I = AN.tableau(b, o, n, '<u4' if m['u32'] else '<u2', (4 if m['u32'] else 2) if m.get('plans') else 0).reshape(-1, 3)
    return I, np.concatenate([lire(*m['att']['position']), lire(*m['att']['color'])[:, :3]], 1)[I]


def cle(q): return tuple(sorted(tuple(int(v) for v in np.round(s[:3] / PLACE)) for s in q))
def teintes(q): return np.array(sorted((*np.round(s[:3] / PLACE), *s[3:]) for s in q))[:, 3:]
def parmi(q, l): return next((x for x in l if np.abs(teintes(q) - x[0]).max() < TEINTE), None)


def vitrine(pres, q):
    """La façade (normale, dans le repère dessiné) de la boutique de `pres` dont la vitrine tient tout ce triangle, sinon None. Les photos ôtent aussi des pans
    d'immeuble cachés derrière les glaces : la vue d'un voisin, qui les regarde d'ailleurs, les garde."""
    for p in pres:
        x, y = q[:, 0] - p['x'], -q[:, 2] - p['y']; s = y * p['nx'] - x * p['ny'] + p['demi']; d = x * p['nx'] + y * p['ny']
        if s.min() > -BORD and s.max() < 2 * p['demi'] + BORD and d.min() > -FOND and d.max() < DEVANT and q[:, 1].max() < p['haut'] + BORD: return np.array((p['nx'], 0.0, -p['ny']))


def otes_par_les_photos(nom, F):
    """{place : [(couleurs, normale de la façade)]} des triangles de vitrine que les photos ont ôtés de la rue `nom` ; vide sans photos."""
    ici, pres = chemin(nom, F), F[nom]['paquet'].get('pres', [])
    if not pres or not os.path.exists(ici) or not os.path.exists(avant_photos.source(nom)): return {}
    doc, b = AN.lire(ici)
    if not doc.get('simple'): return {}
    restes, otes = {}, {}
    for m in doc['mailles']:
        if 'color' in m['att']:
            for q in triangles(b, m)[1]: restes.setdefault(cle(q), []).append((teintes(q),))
    doc, b = avant_photos.lire(nom, ici)
    for m in doc['mailles']:
        if 'color' in m['att']:
            for q in triangles(b, m)[1]:
                if parmi(q, restes.get(k := cle(q), ())) is None and (n := vitrine(pres, q)) is not None: otes.setdefault(k, []).append((teintes(q), n))
    return otes


def cache(q, n, T):
    """Depuis quatre points de `q`, vers la rue (`n`), une face de `T` (triangles de la même vue) à moins de `MASQUE` mètres."""
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; h = np.cross(n, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-9; f = np.where(ok, 1 / np.where(ok, a, 1), 0)
    for p in (q.mean(0), *(0.5 * (q.mean(0) + s) for s in q)):
        s = p - T[:, 0]; u = f * (s * h).sum(1); w = np.cross(s, e1); v = f * (w @ n); t = f * (e2 * w).sum(1)
        if not (ok & (u >= -1e-3) & (v >= -1e-3) & (u + v <= 1.001) & (t > 0.005) & (t < MASQUE)).any(): return False
    return True


def a_oter(nom, doc, b, F=None, seule=None):
    """{maillage : triangles gardés (booléens)} pour les vues lointaines du lieu `nom` qui en portent de trop."""
    F = F or fiches.fiches(); vues, sortie = {}, {}
    for m in doc['mailles']:
        x = re.match(r'(?:repli|loin)-([a-z0-9]+)(?:-|$)', m['nom'])
        if x and x[1] != nom and seule in (None, x[1]) and 'color' in m['att'] and F.get(x[1], {}).get('paquet'): vues.setdefault(x[1], []).append(m)
    for rue, mailles in vues.items():
        if not (otes := otes_par_les_photos(rue, F)): continue
        Q = [triangles(b, m)[1] for m in mailles]
        de_trop = [[(i, x[1]) for i, q in enumerate(l) if (x := parmi(q, otes.get(cle(q), ()))) is not None] for l in Q]
        if not any(de_trop): continue
        restent = np.concatenate([np.delete(l, [i for i, _ in d], 0) for l, d in zip(Q, de_trop)])[:, :, :3]
        for m, l, d in zip(mailles, Q, de_trop):
            garde = np.ones(len(l), bool)
            for i, n in d: garde[i] = not cache(l[i, :, :3], n, restent)
            if not garde.all(): sortie[m['nom']] = garde
    return sortie


def oter(nom, doc, b):
    """Le paquet (doc, tableaux) du lieu `nom` sans les triangles de `a_oter`, et leur nombre. Les sections `coupes`, en queue de chaque maillage, suivent."""
    import json, tempfile
    trop = a_oter(nom, doc, b)
    if not trop: return doc, b, 0
    neuf, neufs = json.loads(json.dumps(doc)), {}
    for m in neuf['mailles']:
        if (garde := trop.get(m['nom'])) is None: continue
        I = triangles(b, m)[0]; debut = len(I) - sum(n for _, n in m.get('coupes', []))
        if 'coupes' in m:
            queue, i = [], debut
            for c, n in m['coupes']: queue.append([c, int(garde[i:i + n].sum())]); i += n
            m['coupes'] = [x for x in queue if x[1]]
        J = I[garde]; pris, J = np.unique(J, return_inverse=True); A = {}
        for k, (o, n, c) in m['att'].items(): A[k] = AN.tableau(b, o, n, '<f4', 4 * c if m.get('plans') else 0).reshape(-1, c)[pris]
        neufs[m['nom']] = (A, J.reshape(-1, 3))
    with tempfile.TemporaryDirectory() as d: AN.ecrire(neuf, b, neufs, os.path.join(d, 'x')); doc, b = AN.lire(os.path.join(d, 'x'))
    n = sum(int((~g).sum()) for g in trop.values()); print('%s : %d triangles de vitrine ôtés de ses vues lointaines (%s)' % (nom, n, ', '.join(trop))); return doc, bytes(b), n


def voisins_a_recouper(rue):
    """Les lieux dont une vue lointaine de `rue` porte encore de ces triangles : `pres_paquets.construire` les recoupe après les photos."""
    F = fiches.fiches()
    return [n for n, f in F.items() if n != rue and f.get('paquet') and os.path.exists(chemin(n, F)) and a_oter(n, *AN.lire(chemin(n, F)), F, rue)]
