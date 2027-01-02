"""T1451, T1453 : range les têtes du palier léger (page/d/l) en fichiers du jeu : client/public/match/tete-<fichier>-<version>.txt.

    python3 tools/humans/joueur/jeu/ranger.py <dossier de travail> [--sortie <dossier>] [--seulement <nom>,<nom>]

Lit joueurs.json (format : tools/humans/joueur/LISEZMOI.md ; la clé j<rang> donne le rang dans le match), puis par tête <nom>-tete et <nom>-poils (.json, .bin),
<nom>-calque0/1 (.ktx2) ; par carte partagée <x>-teinte0/1, <x>-relief0/1, iris-<x> ; et commun, maillot, blanc, maille.
Écrit tete-joueurs (la table), tete-commun, tete-forme-<nom> (formes, brins, calque), tete-teinte-<x>, tete-relief-<x>, tete-iris-<x>.
La version : client/src/match/tetes-table.ts. --seulement : ces têtes, la table toujours entière.
Fichier : base64 de [taille u32, zlib de « TET1 », longueur u32 du JSON, JSON, octets] ; lecteur : client/src/match/tetes-paquet.ts.

Les formes dérivent d'ICT-FaceKit, Copyright (c) 2020 USC Institute for Creative Technologies, licence MIT (texte : tools/humans/joueur/LISEZMOI.md).
"""
import argparse, base64, heapq, json, pathlib, re, struct, zlib

import numpy as np

RACINE = pathlib.Path(__file__).resolve().parents[4]
VERSION = re.search(r"VERSION = '(\w+)'", (RACINE / 'client/src/match/tetes-table.ts').read_text()).group(1)
TAILLE = {'u1': 1, 'i1': 1, 'u2': 2, 'i2': 2, 'f4': 4}
# cartes cuites : échelle de chacun des trois nombres (leger.js)
CUIT = {'cuit': [1 / 255, 2.55 / 255, 6 / 255], 'mCuit': [1 / 255, 1 / 255, 3 / 255]}


class Rangement:
    def __init__(self):
        self.doc, self.corps = {'tableaux': {}, 'cartes': {}}, bytearray()

    def poser(self, b):
        while len(self.corps) % 4:
            self.corps.append(0)
        o = len(self.corps)
        self.corps += b
        return o

    def tableaux(self, base, nommer=lambda n: n):
        d, b = json.loads(base.with_suffix('.json').read_text()), base.with_suffix('.bin').read_bytes()
        for nom, (o, n, genre, pas, echelle) in d['tableaux'].items():
            k = nommer(nom)
            self.doc['tableaux'][k] = [self.poser(b[o:o + n * TAILLE[genre]]), n, genre, pas, CUIT.get(k, echelle)]
        return d

    def carte(self, nom, fichier):
        b = fichier.read_bytes()
        self.doc['cartes'][nom] = [self.poser(b), len(b)]

    def ecrire(self, sortie, nom):
        j = json.dumps(self.doc, separators=(',', ':')).encode()
        j += b' ' * (-len(j) % 4)
        b = b'TET1' + struct.pack('<I', len(j)) + j + bytes(self.corps)
        t = base64.b64encode(struct.pack('<I', len(b)) + zlib.compress(b, 9))
        f = sortie / f'tete-{nom}-{VERSION}.txt'
        f.write_bytes(t)
        print(f'{f.name} : {len(t)} octets, {len(b)} une fois ouvert')


# têtes d'essai sans réglages dans joueurs.json : ceux de page/maquette.js
def poil(teinte, pointe, brille, epais, racine, gros=2.1):
    return {'teinte': teinte, 'pointe': pointe, 'brille': brille, 'epais': epais, 'racine': racine, 'gros': gros}


ESSAI = {
    'a': {'diffus': .75, 'huile': .93, 'force': 1.15, 'pupille': .40, 'iris': .36, 'poils': {
        'cheveux': poil([.0055, .0042, .0038], [.010, .0072, .006], .8, .9, .45, 2.9), 'barbe': poil([.012, .008, .007], [.022, .015, .011], .8, .6, .6, 1.6),
        'sourcils': poil([.010, .007, .006], [.014, .010, .008], .6, .35, .7, 1.25), 'cils': poil([.006, .005, .004], [.006, .005, .004], .5, .2, .8, 1)}},
    'b': {'diffus': .9, 'huile': 1.1, 'force': 1.5, 'pupille': .34, 'iris': .8, 'poils': {
        'cheveux': poil([.022, .0135, .0085], [.046, .028, .017], 1, .5, .45), 'barbe': poil([.035, .021, .014], [.06, .037, .023], .7, .7, .8, 1.3),
        'sourcils': poil([.034, .022, .014], [.058, .038, .024], .5, .3, .7, 1.1), 'cils': poil([.018, .012, .009], [.030, .020, .014], .4, .2, .8, 1)}},
}


# dessin allégé : triangles de la peau à la distance des plans de visage, puis de la coque qui porte ombre
ALLEGE = (9000, 3500)


def lire(base, nom):
    o, n, genre, pas, echelle = json.loads(base.with_suffix('.json').read_text())['tableaux'][nom]
    x = np.frombuffer(base.with_suffix('.bin').read_bytes(), '<' + genre, n, o)
    return x.reshape(-1, pas) * (echelle or 1) if genre == 'f4' or echelle else x


def alleger(P, yeux, I, visage):
    """Les mêmes triangles pour toutes les têtes, en moins grand nombre, sur les sommets d'origine (arêtes repliées, erreur quadrique moyenne sur les
    têtes P) : coutures, bords et paupières tiennent. Rend une liste (indices, longueur de la partie visage) par nombre de ALLEGE."""
    m, F = P.mean(0), I.reshape(-1, 3).astype(int).tolist()
    _, rang, compte = np.unique(np.round(m, 3), axis=0, return_inverse=True, return_counts=True)
    fixe = compte[rang.ravel()] > 1
    aretes = {}
    for f in F:
        for a, b in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0])):
            aretes[min(a, b), max(a, b)] = aretes.get((min(a, b), max(a, b)), 0) + 1
    for (a, b), n in aretes.items():
        if n == 1:
            fixe[a] = fixe[b] = True
    pres = np.min([np.linalg.norm(m - y, axis=1) for y in yeux], 0)
    poids = 1 + 11 * np.clip((3 - pres) / 1, 0, 1)
    f = np.array(F)
    n = np.cross(P[:, f[:, 1]] - P[:, f[:, 0]], P[:, f[:, 2]] - P[:, f[:, 0]])
    aire = np.linalg.norm(n, axis=2, keepdims=True)
    n = n / np.maximum(aire, 1e-9)
    q = np.concatenate([n, -(n * P[:, f[:, 0]]).sum(2, keepdims=True)], 2)
    K = (q[..., None] * q[..., None, :]) * aire[..., None]
    Q = np.zeros((len(P), P.shape[1], 4, 4))
    for c in range(3):
        for h in range(len(P)):
            np.add.at(Q[h], f[:, c], K[h])
    H1 = np.concatenate([P, np.ones((*P.shape[:2], 1))], 2)
    autour = [set() for _ in m]
    for k, t in enumerate(F):
        for v in t:
            autour[v].add(k)
    voisins = lambda u: {v for k in autour[u] for v in F[k]} - {u}
    etat = [0] * len(m)
    tas = []

    def proposer(u):
        if fixe[u] or not autour[u]:
            return
        V = list(voisins(u))
        x = H1[:, V]
        e = np.einsum('hvi,hij,hvj->v', x, Q[:, u], x) / len(P) + 2e-4 * ((m[V] - m[u]) ** 2).sum(1)
        for c, v in zip(e * poids[u], V):
            heapq.heappush(tas, (c, u, v, etat[u]))

    for u in range(len(m)):
        proposer(u)
    vifs, rendu = len(F), []
    for cible in ALLEGE:
        while vifs > cible and tas:
            _, u, v, e = heapq.heappop(tas)
            if e != etat[u] or not autour[u] or not autour[v]:
                continue
            communs = autour[u] & autour[v]
            if len(communs) != 2 or len(voisins(u) & voisins(v)) != 2:
                continue
            reste = [F[k] for k in autour[u] - communs]
            a = np.array(reste)
            b = np.where(a == u, v, a)
            na, nb = (np.cross(m[x[:, 1]] - m[x[:, 0]], m[x[:, 2]] - m[x[:, 0]]) for x in (a, b))
            la, lb = np.linalg.norm(na, axis=1), np.linalg.norm(nb, axis=1)
            if (lb < 1e-6).any() or ((na * nb).sum(1) < .5 * la * lb).any():
                continue
            for k in communs:
                for x in F[k]:
                    autour[x].discard(k)
            for k in list(autour[u]):
                F[k] = [v if x == u else x for x in F[k]]
                autour[v].add(k)
            autour[u] = set()
            vifs -= 2
            Q[:, v] += Q[:, u]
            for x in voisins(v) | {v}:
                etat[x] += 1
                proposer(x)
        garde = sorted({k for a in autour for k in a})
        r = np.array([F[k] for k in garde], '<u2').ravel()
        rendu.append((r, 3 * sum(3 * k < visage for k in garde)))
        print('allégé :', I.size // 3, '->', len(r) // 3, 'triangles')
    return rendu


# ton moyen visé de la peau (linéaire) : celui de la base, au gain du joueur (calque.py)
def cibles():
    d = RACINE / 'tools/humans/joueur'
    t = (d / 'peau.py').read_text()
    c = {k: [float(x) for x in v.split(',')] for k, v in re.findall(r"'?(\w)'?\]?\s*[:=]\s*dict\((?:TON\['\w'\],)?cible=\(([^)]+)\)", t)}
    return c, float(re.search(r'^MARGE=([\d.]+)', (d / 'calque.py').read_text(), re.M).group(1))


def main():
    a = argparse.ArgumentParser()
    a.add_argument('dossier', type=pathlib.Path)
    a.add_argument('--sortie', type=pathlib.Path, default=RACINE / 'client/public/match')
    a.add_argument('--seulement', default='')
    o = a.parse_args()
    d = o.dossier
    o.sortie.mkdir(parents=True, exist_ok=True)
    table = {}
    TON, MARGE = cibles()
    for cle, j in json.loads((d / 'joueurs.json').read_text()).items():
        n = j['nom']
        g = {**ESSAI.get(n, {}), **j}
        base = TON[g.get('teinte', n)]
        table[int(cle[1:])] = {
            'ton': [round(c * k / MARGE, 4) for c, k in zip(base, g['gain'])] if 'gain' in g else base,
            'forme': n, 'teinte': g.get('teinte', n), 'relief': g.get('relief', n), 'iris': g.get('oeil', n), 'gain': g.get('gain', [1, 1, 1]),
            'peau': {k: g[k] for k in ('diffus', 'huile', 'force')}, 'oeil': {'pupille': g['pupille'], 'intensite': g['iris']}, 'poils': g['poils']}
    r = Rangement()
    r.doc['joueurs'] = table
    r.ecrire(o.sortie, 'joueurs')
    r = Rangement()
    r.doc['visage'] = r.tableaux(d / 'commun')['visage']
    tetes = sorted({q['forme'] for q in table.values()})
    P = np.stack([lire(d / f'{n}-tete', 'pos') for n in tetes]).astype(float)
    yeux = np.mean([[g[:3] for g in json.loads((d / f'{n}-tete.json').read_text())['globes']] for n in tetes], 0)
    for (i, v), k in zip(alleger(P, yeux, lire(d / 'commun', 'ind'), r.doc['visage']), ('indL', 'indO')):
        r.doc['tableaux'][k] = [r.poser(i.tobytes()), len(i), 'u2', 1, 0]
        r.doc['visageL'] = r.doc.get('visageL', v)
    r.tableaux(d / 'maillot', lambda n: 'm' + n[0].upper() + n[1:])
    r.carte('blanc', d / 'blanc.ktx2')
    r.carte('maille', d / 'maille.ktx2')
    r.ecrire(o.sortie, 'commun')
    gardes = [q for q in table.values() if not o.seulement or q['forme'] in o.seulement.split(',')]
    for n in sorted({q['forme'] for q in gardes}):
        r = Rangement()
        r.doc['globes'] = r.tableaux(d / f'{n}-tete')['globes']
        r.doc['brins'] = r.tableaux(d / f'{n}-poils')['brins']
        for k in '01':
            r.carte('calque' + k, d / f'{n}-calque{k}.ktx2')
        if (d / f'{n}-blanc.ktx2').exists():
            r.carte('blanc', d / f'{n}-blanc.ktx2')
        r.ecrire(o.sortie, f'forme-{n}')
    for sorte in ('teinte', 'relief'):
        for x in sorted({q[sorte] for q in gardes}):
            r = Rangement()
            for k in '01':
                r.carte(sorte + k, d / f'{x}-{sorte}{k}.ktx2')
            r.ecrire(o.sortie, f'{sorte}-{x}')
    for x in sorted({q['iris'] for q in gardes}):
        r = Rangement()
        r.carte('iris', d / f'iris-{x}.ktx2')
        r.ecrire(o.sortie, f'iris-{x}')


main()
