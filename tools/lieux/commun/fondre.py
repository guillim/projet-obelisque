"""Mailles plates à moindre frais (T1455) : ôte les sommets qui ne portent rien. Un sommet part quand ses faces sont dans un même plan et que tous leurs attributs (couleur, dessin, normale) s'y prolongent : le dessin est le même, au millimètre et
à la valeur près. Au bord, il faut en plus que ses deux voisins soient alignés avec lui et que nulle autre face du lieu n'ait un sommet là : sinon un jour s'ouvrirait entre les deux. Coûte du calcul, jamais une image."""
import numpy as np

JEU, ECART = 0.002, 0.003      # m ; valeur d'attribut, sur 1


def affine(P, V, t, k):
    """Le sommet `k` est dans le plan du triangle `t`, et ses attributs sont ceux que `t` y donne."""
    u = P[list(t)]; M = np.c_[u[1] - u[0], u[2] - u[0]]; l = np.linalg.lstsq(M, P[k] - u[0], rcond=None)[0]
    return np.abs(M @ l - (P[k] - u[0])).max() < JEU and np.abs(V[t[0]] + l[0] * (V[t[1]] - V[t[0]]) + l[1] * (V[t[2]] - V[t[0]]) - V[k]).max() < ECART


def croix(P, a, b, c, n): return float(np.cross(P[b] - P[a], P[c] - P[a]) @ n)


def oreilles(P, l, n):
    """Le polygone simple `l` en triangles, l'oreille la moins mince d'abord ; None si aucune ne va."""
    l, r = list(l), []
    while len(l) > 2:
        mieux = None
        for i in range(len(l)):
            a, b, c = l[i - 1], l[i], l[(i + 1) % len(l)]; s = croix(P, a, b, c, n)
            if s < 1e-4 or any(min(croix(P, a, b, q, n), croix(P, b, c, q, n), croix(P, c, a, q, n)) > -1e-6 for q in l if q not in (a, b, c)): continue
            f = s / max(np.sum((P[a] - P[b]) ** 2), np.sum((P[b] - P[c]) ** 2), np.sum((P[c] - P[a]) ** 2))
            if f > 1e-4 and (mieux is None or f > mieux[0]): mieux = (f, i)
        if mieux is None: return None
        i = mieux[1]; r.append((l[i - 1], l[i], l[(i + 1) % len(l)])); del l[i]
    return r


def place(p): return tuple(np.round(np.asarray(p, float) / 0.005).astype(int).tolist())


def fondre(A, I, ailleurs=()):
    """(attributs, indices) de la maille allégée. `ailleurs` : les places (`place`) des sommets des autres mailles du lieu."""
    noms = sorted(A); n = len(A['position']); P0 = np.asarray(A['position'], float).reshape(n, -1)[:, :3]; V0 = np.concatenate([np.asarray(A[k], float).reshape(n, -1) for k in noms if k != 'position'], 1)
    ids, garde, J = {}, [], []
    for i in range(n):
        c = (*A['position'][i].tolist(), *V0[i].tolist())
        if c not in ids: ids[c] = len(garde); garde.append(i)
        J.append(ids[c])
    P, V = P0[garde], V0[garde]; T = {k: tuple(J[q] for q in t) for k, t in enumerate(np.asarray(I).reshape(-1, 3).tolist())}; de = {}; lieux = {}
    for k, t in T.items(): [de.setdefault(q, set()).add(k) for q in t]
    for q in de: lieux[place(P[q])] = lieux.get(place(P[q]), 0) + 1
    suivant, change = len(T), True
    while change:
        change = False
        for v in sorted(de):
            F = [T[k] for k in sorted(de[v])]
            if not F: continue
            suite = {t[(t.index(v) + 1) % 3]: t[(t.index(v) + 2) % 3] for t in F}
            if len(suite) != len(F): continue
            debuts = [a for a in suite if a not in suite.values()]
            if len(debuts) > 1: continue
            tour = [debuts[0] if debuts else min(suite)]
            while tour[-1] in suite and len(tour) <= len(F): tour.append(suite[tour[-1]])
            if len(tour) != len(F) + 1 or not debuts and tour[0] != tour[-1]: continue
            if not debuts: tour.pop()
            elif lieux[place(P[v])] > 1 or place(P[v]) in ailleurs or np.linalg.norm(np.cross(P[tour[0]] - P[v], P[tour[-1]] - P[v])) > JEU / 2 * np.linalg.norm(P[tour[0]] - P[tour[-1]]) or (P[tour[0]] - P[v]) @ (P[tour[-1]] - P[v]) >= 0: continue
            grand = max(F, key=lambda t: np.linalg.norm(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]))); norm = np.cross(P[grand[1]] - P[grand[0]], P[grand[2]] - P[grand[0]])
            if np.linalg.norm(norm) < 1e-4: continue
            norm = norm / np.linalg.norm(norm)
            if any(croix(P, *t, norm) < 0 for t in F) or not all(affine(P, V, grand, k) for k in {*tour, v}): continue
            neufs = oreilles(P, tour, norm)
            if neufs is None or len(neufs) >= len(F): continue
            aire = lambda l: sum(croix(P, *t, norm) for t in l)
            if abs(aire(neufs) - aire(F)) > 0.01: continue
            for k in list(de[v]):
                for q in T.pop(k): de[q].discard(k)
            for t in neufs: T[suivant] = t; [de[q].add(suivant) for q in t]; suivant += 1
            lieux[place(P[v])] -= 1; change = True
    t = np.array([T[k] for k in sorted(T)]); sert, tout = np.unique(t, return_inverse=True); garde = np.array(garde)[sert]
    return {k: np.asarray(A[k])[garde] for k in A}, tout.reshape(-1, 3)


def lieu(nom, doc, b):
    """Les mailles que la fiche demande (`paquet.fondre`), dans le paquet du lieu `nom`. Rend (doc, tableaux, triangles ôtés). Une deuxième fois, il ne reste rien à ôter."""
    import json, os, tempfile, annexe as AN, fiches, pres_auto as PA
    voulues = fiches.fiches()[nom]['paquet'].get('fondre', [])
    if not voulues: return doc, b, 0
    doc = json.loads(json.dumps(doc)); M = {m['nom']: m for m in doc['mailles']}; neufs, ote = {}, 0
    for v in voulues:
        m = M[v]
        if m.get('coupes') or m.get('haut') or m.get('modele'): raise SystemExit('%s : « %s » a des morceaux rangés, `fondre` les mêlerait' % (nom, v))
        ailleurs = {place(p) for k, q in M.items() if k != v and not q.get('modele') for p in PA.tableaux(q, b)[0]['position'][:, :3]}
        A, I = PA.tableaux(m, b); X, J = fondre(A, I, ailleurs); n = len(I) - len(J)
        if n: neufs[v] = (X, J); ote += n; print('%s : %s, %d triangles au lieu de %d, même dessin' % (nom, v, len(J), len(I)))
    if not neufs: return doc, b, 0
    with tempfile.TemporaryDirectory() as d: AN.ecrire(doc, b, neufs, os.path.join(d, 'x')); doc, b = AN.lire(os.path.join(d, 'x'))
    return doc, bytes(b), ote
