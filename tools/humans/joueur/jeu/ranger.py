"""T1451 : range les têtes du palier léger (leger.py) en fichiers du jeu : client/public/match/tete-<fichier>-<version>.txt.

    python3 tools/humans/joueur/jeu/ranger.py <dossier de travail> <nom de tête> [<nom> ...] [--sortie <dossier>] [--commun]

Lit dans le dossier de travail, par tête : <nom>-tete, <nom>-poils (.json et .bin), <nom>-teinte0/1, -relief0/1, -calque0/1 et iris-<nom> (.ktx2),
<nom>-reglages.json ({peau: {diffus, huile, force}, oeil: {pupille, intensite}, brins: {famille: {teinte, pointe, brille, epais, racine, gros, ras}}}) ;
et, avec --commun : commun, maillot (.json, .bin), blanc et maille (.ktx2).
Écrit tete-commun (une fois), tete-forme-<nom> (formes, brins, réglages) et tete-peau-<nom> (cartes). La version et la table des joueurs : client/src/match/tetes-table.ts.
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


def main():
    a = argparse.ArgumentParser()
    a.add_argument('dossier', type=pathlib.Path)
    a.add_argument('tetes', nargs='+')
    a.add_argument('--sortie', type=pathlib.Path, default=RACINE / 'client/public/match')
    a.add_argument('--commun', action='store_true')
    o = a.parse_args()
    d = o.dossier
    o.sortie.mkdir(parents=True, exist_ok=True)
    if o.commun:
        r = Rangement()
        r.doc['visage'] = r.tableaux(d / 'commun')['visage']
        r.tableaux(d / 'maillot', lambda n: 'm' + n[0].upper() + n[1:])
        r.carte('blanc', d / 'blanc.ktx2')
        r.carte('maille', d / 'maille.ktx2')
        r.ecrire(o.sortie, 'commun')
    for n in o.tetes:
        g = json.loads((d / f'{n}-reglages.json').read_text())
        r = Rangement()
        r.doc['globes'] = r.tableaux(d / f'{n}-tete')['globes']
        familles = r.tableaux(d / f'{n}-poils')['brins']
        r.doc.update(peau=g['peau'], oeil=g['oeil'], brins={k: {**v, **g['brins'][k.replace('2', '')]} for k, v in familles.items()})
        r.ecrire(o.sortie, f'forme-{n}')
        r = Rangement()
        for c in ('teinte', 'relief', 'calque'):
            for k in '01':
                r.carte(c + k, d / f'{n}-{c}{k}.ktx2')
        r.carte('iris', d / f'iris-{n}.ktx2')
        r.ecrire(o.sortie, f'peau-{n}')


main()
