#!/usr/bin/env python3
"""Niveau fin des corps de foule (T371) : allège la liste de triangles la plus légère de chaque modèle du paquet des personnes proches
(client/public/tex/, lu par foule.py) sans toucher à ses sommets : chaque arête réduite range un sommet sur un voisin, et seule cette
table (rang du sommet gardé) est livrée dans client/src/foule-fin-data.ts, quelques octets par sommet retiré. La page refait la
liste à l'arrivée du modèle (client/src/personnages/foule-fine.ts), sur les sommets qu'elle a déjà en mémoire.

Ce qui fait qu'un corps se lit mal quand on le simplifie est gardé exprès : le contour des vêtements (un sommet d'ourlet ne glisse que
le long de l'ourlet), les coutures de texture (jamais traversées), la tête et les cheveux, les mains, les plis des articulations (deux
sommets aux os différents coûtent cher à réunir) et le bord des mèches découpées.

Usage (depuis la racine ; mêmes dépendances que foule.py) : python3 tools/humans/foule_fin.py [--corps 1120] [--meches 0.5]
À relancer quand un fichier de géométrie du paquet change (t371.test.ts le vérifie)."""
import argparse, base64, heapq, json, os, zlib
import numpy as np
from foule import AUTRE, BAS, CHEVEUX, FOULE, HAUT, ICI, PEAU, RACINE, atlas, geo, lire

LISTE = 2                                       # la troisième liste du paquet (20 %)
OS = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
POIDS = {'head': 6, 'neck_01': 2, 'hand_l': 5, 'hand_r': 5, 'clavicle_l': 2, 'clavicle_r': 2, 'upperarm_l': 2, 'upperarm_r': 2, 'foot_l': 2, 'foot_r': 2, 'ball_l': 2, 'ball_r': 2}

AILE, TETE = 0.09, OS.index('head')             # m, rang de l'os

def reduire(pos, nrmW, uv, tri, bord, cible, coupe):
    """Réduit les triangles `tri` (sommets du paquet) jusqu'à `cible`. nrmW : (poids par os, coût par sommet). bord(t) : classe de chaque
    triangle ; rend la table {sommet retiré: sommet gardé}."""
    W, cout = nrmW
    cle = {}; pt = {}                            # point = position soudée ; un point porte un ou plusieurs sommets du paquet (coutures)
    for v in np.unique(tri): pt[int(v)] = cle.setdefault(tuple(np.round(pos[v] * 1e4).astype(int)), len(cle))
    P = np.zeros((len(cle), 3)); rep = {}
    for v, q in pt.items(): P[q] = pos[v]; rep.setdefault(q, v)
    T = [list(map(int, t)) for t in tri]; vif = [len({pt[a] for a in t}) == 3 for t in T]
    de = [set() for _ in cle]                    # triangles autour d'un point
    for j, t in enumerate(T):
        if vif[j]: [de[pt[a]].add(j) for a in t]
    def plan(j):
        a, b, c = (P[pt[v]] for v in T[j]); n = np.cross(b - a, c - a); l = np.linalg.norm(n); return (n / l if l > 1e-12 else n), l / 2, a
    Q = np.zeros((len(cle), 4, 4)); aretes = {}
    for j in range(len(T)):
        if not vif[j]: continue
        n, s, a = plan(j); q = np.append(n, -n @ a); K = np.outer(q, q) * s
        for v in T[j]: Q[pt[v]] += K
        for k in range(3): aretes.setdefault(frozenset((pt[T[j][k]], pt[T[j][(k + 1) % 3]])), []).append(j)
    dur = set()                                  # arêtes de contour : bord ouvert, ou frontière de deux classes (ourlet, manche, encolure)
    for e, js in aretes.items():
        if len(js) == 2 and bord[js[0]] == bord[js[1]]: continue
        dur.add(e); a, b = (P[q] for q in e); l = np.linalg.norm(b - a)
        for j in js:
            n = np.cross(plan(j)[0], (b - a) / max(l, 1e-9)); q = np.append(n, -n @ a); K = np.outer(q, q) * l * l * (1.5 if coupe else 3)
            for q2 in e: Q[q2] += K
    durs = [0] * len(cle)
    for e in dur:
        for q in e: durs[q] += 1
    version = [0] * len(cle); tas = []; vers = {}; n = sum(vif); wed = [set() for _ in cle]
    for v, q in pt.items(): wed[q].add(v)
    vois = lambda p: {pt[v] for j in de[p] for v in T[j]} - {p}
    def prix(p, q):
        x = np.append(P[q], 1); e = float(x @ (Q[p] + Q[q]) @ x); l = float(np.linalg.norm(P[p] - P[q])); a, b = rep[p], rep[q]
        e += (0.02 * np.abs(W[a] - W[b]).sum() * l * l + 2e-4 * l * l) * (0.02 if coupe else 0.05)
        if coupe:
            # texture d'une mèche : écart de l'UV du sommet retiré à la droite qui relie ses voisins de part et d'autre
            for o in vois(p):
                if o != q and frozenset((o, p)) in dur:
                    d = P[q] - P[o]; t = float((P[p] - P[o]) @ d / max(d @ d, 1e-12)); e += float(((uv[a] - uv[rep[o]] - t * (uv[b] - uv[rep[o]])) ** 2).sum()) * l * l * 0.5
        return max(e, 0) * cout[a]
    def pousser(p):
        for q in vois(p): heapq.heappush(tas, (prix(p, q), p, q, version[p], version[q])); heapq.heappush(tas, (prix(q, p), q, p, version[q], version[p]))
    for p in range(len(cle)):
        for q in vois(p): heapq.heappush(tas, (prix(p, q), p, q, 0, 0))
    while n > cible and tas:
        c, p, q, vp, vq = heapq.heappop(tas)
        if version[p] != vp or version[q] != vq: continue
        if durs[p] and (durs[p] != 2 or frozenset((p, q)) not in dur): continue      # le contour ne se réduit que le long de lui-même
        com = {j for j in de[p] if q in [pt[v] for v in T[j]]}
        if not com or len(vois(p) & vois(q)) != len(com): continue
        ou = {}                                                                      # sommet du paquet de p → celui de q dans le même morceau de texture
        for j in com:
            a = next(v for v in T[j] if pt[v] == p); b = next(v for v in T[j] if pt[v] == q)
            if ou.setdefault(a, b) != b: ou = None; break
        if ou is None or any(v not in ou for j in de[p] for v in T[j] if pt[v] == p): continue
        ok = True
        for j in de[p] - com:
            n0, s0, _ = plan(j); a, b, d = (P[q] if pt[v] == p else P[pt[v]] for v in T[j]); m = np.cross(b - a, d - a); l = np.linalg.norm(m)
            if l < 1e-9 or (m / l) @ n0 < (0.3 if coupe else 0.5): ok = False; break
            g = max(np.linalg.norm(b - a), np.linalg.norm(d - a), np.linalg.norm(d - b))
            if l / (g * g) < 0.03: ok = False; break
        if not ok: continue
        # pas d'aile : aucun long bord neuf entre deux sommets que des os différents emmènent (aisselle, bras croisés : t262.test.ts), tête à part
        if not coupe and any(np.linalg.norm(P[q] - P[o]) > AILE and np.abs(W[rep[q]] - W[rep[o]]).sum() > 0.5 and max(W[rep[q], TETE], W[rep[o], TETE]) < 0.5 for o in vois(p) - vois(q) - {q}): continue
        for e in [e for e in dur if p in e]:
            dur.discard(e); (o,) = e - {p}
            if o != q: dur.add(frozenset((o, q)))
        for j in com: vif[j] = False; n -= 1; [de[pt[v]].discard(j) for v in T[j]]
        for j in list(de[p]): T[j] = [ou.get(v, v) if pt[v] == p else v for v in T[j]]; de[q].add(j)
        de[p] = set(); vers.update(ou); Q[q] += Q[p]
        for r in vois(q) | {q}: durs[r] = sum(1 for o in vois(r) if frozenset((r, o)) in dur)
        version[p] += 1; version[q] += 1; pousser(q)
    def fin(v):
        while v in vers: v = vers[v]
        return v
    return {v: fin(v) for v in vers}, n

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--corps', type=int, default=1120); ap.add_argument('--meches', type=float, default=0.5); o = ap.parse_args()
    tex = os.path.join(RACINE, 'client', 'public', 'tex'); modeles = json.load(open(os.path.join(ICI, 'proches', 'modeles.json'))); entrees, donnees = [], b''
    for nom, _ in FOULE:
        m = next(x for x in modeles if x['nom'] == nom); base = os.path.join(tex, f"{m.get('version', 'p4')}-{nom}")
        t, pos, uv, bi, bw, listes = geo(base + '-geo.txt', LISTE); R = atlas(base + '-r.ktx2.txt', False)
        W = np.zeros((len(pos), 22)); np.add.at(W, (np.arange(len(pos))[:, None], bi), bw); dom = W.argmax(axis=1); cout = np.array([POIDS.get(b, 1) for b in OS], float)[dom]
        tables = []; A = atlas(base + '-c.ktx2.txt', True)
        for coupe, tri in listes:
            nt = 0
            if coupe:
                # le paquet livre chaque mèche deux fois (endroit, envers) : une seule sert, le matériau est à deux faces (lireGeo, proches.ts,
                # fait le même tri) ; puis les triangles où l'atlas est transparent partout sont retirés : un bit par triangle
                vus = set(); tri = np.array([t2 for t2 in tri if (c := tuple(sorted(map(tuple, pos[t2].tolist())))) not in vus and not vus.add(c)]); opaque = np.zeros(len(tri))
                for a in np.linspace(0, 1, 9):
                    for b in np.linspace(0, 1 - a, 9): opaque = np.maximum(opaque, lire(A, a * uv[tri[:, 0]] + b * uv[tri[:, 1]] + (1 - a - b) * uv[tri[:, 2]])[:, 3])
                garde = opaque >= 0.45; donnees += np.packbits(garde, bitorder='little').tobytes(); nt = len(tri); tri = tri[garde]
            r = lire(R, uv[tri].mean(axis=1)); tete = uv[tri].mean(axis=1)[:, 1] >= 2 / 3
            k = np.zeros(len(tri), int) if coupe else np.where(tete, np.where(r[:, 0] > 0.5, CHEVEUX, PEAU), np.where(r[:, 0] > 0.5, HAUT, np.where(r[:, 3] > 0.5, BAS, np.where(r[:, 2] > 0.5, PEAU, AUTRE))))
            cible = int(len(tri) * o.meches) if coupe else max(o.corps, int(len(tri) * 0.6))      # f2, la plus fournie, perdait sa tête à 1 120
            table, n = reduire(pos, (W, cout), uv, tri, k, cible, coupe)
            # rang des sommets dans l'ordre où la liste les cite la première fois : c'est ainsi que la page les retrouve
            rang = {}; [rang.setdefault(int(v), len(rang)) for v in tri.ravel()]
            a = np.zeros(len(rang), np.int32)
            for v, w in table.items(): a[rang[v]] = rang[w] - rang[v]
            z = ((a << 1) ^ (a >> 31)).astype(np.uint16); donnees += (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes(); tables.append([nt, len(a)])
            print(nom, 'mèches' if coupe else 'corps', len(tri), '→', n, 'triangles ;', len(rang), '→', len(rang) - len(table), 'sommets')
        entrees.append({'nom': nom, 'l': tables, 'crc': zlib.crc32(open(base + '-geo.txt', 'rb').read())})
    co = zlib.compressobj(9, zlib.DEFLATED, -15); b64 = base64.b64encode(co.compress(donnees) + co.flush()).decode()
    with open(os.path.join(RACINE, 'client', 'src', 'foule-fin-data.ts'), 'w') as f:
        f.write('// Fichier généré par tools/humans/foule_fin.py — ne pas modifier à la main.\n// Niveau fin des corps de foule (T371) : par modèle et par liste du paquet (corps, mèches), le sommet gardé pour chaque sommet.\n'
                f'export const FIN_LOD = {json.dumps({"modeles": entrees, "taille": len(donnees)}, separators=(",", ":"))};\nexport const FIN_BIN = \'{b64}\';\n')
    print('octets', len(donnees), 'base64', len(b64))

if __name__ == '__main__': main()
