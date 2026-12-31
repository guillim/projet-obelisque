"""Les allées plantées du Rond-Point (T701) : quels arbres du relevé forment les rangs taillés en rideau (`rideau_taille.py`), et le
sable qui va sous eux. Le relevé donne 811 arbres, quatre fois le budget : on éclaircit le long de chaque rang, jamais en travers, pour
que les rangs restent des rangs ; ailleurs, dans les jardins, un arbre sur plusieurs garde son houppier ordinaire."""
import math

import rideau_taille as RT

AVENUE = 56.0                                                                    # demi-largeur des allées le long de l'avenue
MINI, LONG = 3, 14.0                                                             # un rang : au moins trois arbres sur 14 m
BANDE, JOINT = 7.0, 8.0                                                          # sable : largeur sous un rang ; entre deux rangs à moins de deux fois `JOINT`, il est d'un seul tenant


def chaines(pts):
    """Les suites d'arbres qui se suivent dans un même rang (`rideau_taille.rangs`), des plus longues aux plus courtes."""
    prec, suiv, _ = RT.rangs(pts, 14.0); lien = {i: {j for j in (prec[i], suiv[i]) if j >= 0} for i in range(len(pts))}; vus, r = set(), []
    for i in sorted(lien, key=lambda i: (len(lien[i]) != 1, i)):                 # d'un bout à l'autre ; les anneaux ensuite
        if i in vus: continue
        c = [i]; vus.add(i)
        while (j := next((j for j in sorted(lien[c[-1]]) if j not in vus), -1)) >= 0: c.append(j); vus.add(j)
        r.append(c)
    return sorted(r, key=lambda c: (-sum(math.dist(pts[a], pts[b]) for a, b in zip(c, c[1:])), c[0]))


def en_allee(pts, c):
    """Un rang des allées court le long de l'avenue (x du lieu)."""
    a, b = pts[c[0]], pts[c[-1]]; L = sum(math.dist(pts[i], pts[j]) for i, j in zip(c, c[1:]))
    if len(c) < MINI or L < LONG: return False
    return abs(b[0] - a[0]) > 0.95 * math.dist(a, b) and abs(pts[c[len(c) // 2]][1]) < AVENUE


def choisir(arbres, pas_rang, entre_rangs, pas_jardin):
    """`arbres` : ceux du relevé à portée. Rend (les gardés, dans l'ordre du relevé ; les taillés {(x, y)} ; les lignes des rangs)."""
    pts = [tuple(a['p']) for a in arbres]; tailles, lignes = [], []; libre = lambda q, m, P: all(math.dist(q, pts[k]) >= m for k in P)
    for c in chaines(pts):
        if not en_allee(pts, c): continue
        rang = []
        for i in c:
            if libre(pts[i], entre_rangs, tailles) and (not rang or math.dist(pts[i], pts[rang[-1]]) >= pas_rang): rang.append(i)
        if len(rang) < 2: continue
        tailles += rang; lignes.append([pts[i] for i in rang])
    pris = list(tailles)
    for i in sorted(range(len(pts)), key=lambda i: pts[i][::-1]):
        if i not in tailles and libre(pts[i], pas_jardin, pris): pris.append(i)
    return [arbres[i] for i in sorted(pris)], {pts[i] for i in tailles}, lignes


def sable(p, lignes):
    """Le masque du sable : sous les rangs et entre deux rangs voisins, hors des chaussées, de leur trottoir et des chemins de dalles."""
    m = p.ruban([([a, b], BANDE) for l in lignes for a, b in zip(l, l[1:]) if math.dist(a, b) <= 16.0]); m = ~p.elargir(~p.elargir(m, JOINT), JOINT)
    return m & ~p.elargir(p.chaussee, 4.0) & ~p.ruban([(a['l'], 3.2) for a in p.d.get('allees', []) if 'l' in a]) & ~p.elargir(p.bati, 1.0) & ~p.elargir(p.eau, 3.0)
