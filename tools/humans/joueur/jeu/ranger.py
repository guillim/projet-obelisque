"""T1451, T1453 : range les têtes du palier léger (page/d/l) en fichiers du jeu : client/public/match/tete-<fichier>-<version>.txt.

    python3 tools/humans/joueur/jeu/ranger.py <dossier de travail> [--sortie <dossier>] [--seulement <nom>,<nom>]

Lit joueurs.json (format : tools/humans/joueur/LISEZMOI.md ; la clé j<rang> donne le rang dans le match), puis par tête <nom>-tete et <nom>-poils (.json, .bin),
<nom>-calque0/1 (.ktx2) ; par carte partagée <x>-teinte0/1, <x>-relief0/1, iris-<x> ; et commun, maillot, blanc, maille.
Écrit tete-joueurs (la table), tete-commun, tete-forme-<nom> (formes, brins, calque), tete-teinte-<x>, tete-relief-<x>, tete-iris-<x>.
La version : client/src/match/tetes-table.ts. --seulement : ces têtes, la table toujours entière.
Fichier : base64 de [taille u32, zlib de « TET1 », longueur u32 du JSON, JSON, octets] ; lecteur : client/src/match/tetes-paquet.ts.

Les formes dérivent d'ICT-FaceKit, Copyright (c) 2020 USC Institute for Creative Technologies, licence MIT (texte : tools/humans/joueur/LISEZMOI.md).
"""
import argparse, base64, json, pathlib, re, struct, zlib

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


def main():
    a = argparse.ArgumentParser()
    a.add_argument('dossier', type=pathlib.Path)
    a.add_argument('--sortie', type=pathlib.Path, default=RACINE / 'client/public/match')
    a.add_argument('--seulement', default='')
    o = a.parse_args()
    d = o.dossier
    o.sortie.mkdir(parents=True, exist_ok=True)
    table = {}
    for cle, j in json.loads((d / 'joueurs.json').read_text()).items():
        n = j['nom']
        g = {**ESSAI.get(n, {}), **j}
        table[int(cle[1:])] = {
            'forme': n, 'teinte': g.get('teinte', n), 'relief': g.get('relief', n), 'iris': g.get('oeil', n), 'gain': g.get('gain', [1, 1, 1]),
            'peau': {k: g[k] for k in ('diffus', 'huile', 'force')}, 'oeil': {'pupille': g['pupille'], 'intensite': g['iris']}, 'poils': g['poils']}
    r = Rangement()
    r.doc['joueurs'] = table
    r.ecrire(o.sortie, 'joueurs')
    r = Rangement()
    r.doc['visage'] = r.tableaux(d / 'commun')['visage']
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
