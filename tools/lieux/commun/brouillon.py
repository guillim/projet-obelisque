"""Premier jet d'un lieu neuf (T362, `lieu.py --nouveau`) : rien que des pièces de la bibliothèque posées sur le relevé
(tools/map/data/<nom>.json, releves.py). Sol, chaussées et bordures, immeubles sur leurs emprises, arbres, mobilier. Les passants
et les voitures garées sont tirés par le jeu de l'aire et des solides : rien à poser ici."""
import json, os

import pieces as P
from mobilier_rue import deux_roues, poseur, rue
from zones_outils import Ombres, ReliefRenvoi
from zones_tuileries import aire_s, dedans

DONNEES = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map', 'data')


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    d = json.load(open(f, encoding='utf-8'))
    x0, x1, y0, y1 = fiche['paquet']['releve']['cadre']
    style = fiche['paquet'].get('style', {})
    ici = lambda x, y, m=0.5: x0 + m <= x <= x1 - m and y0 + m <= y <= y1 - m
    solides, mobilier = [], []
    droit = poseur(solides)

    def solide(x, y, hw, hh, tag, z, ca=None, sa=None):
        droit(x, y, hw, hh, tag, z)
        if ca is not None: solides[-1].update(ca=ca, sa=sa)

    sol = P.Sol((x0, y0, x1, y1))
    for c in d.get('chaussees', []):
        if 'l' in c: sol.chaussee(c['l'], float(c.get('width') or 3.2 * float(c.get('lanes') or 2)))
    F = ReliefRenvoi(Ombres(), (1, 1, 1), P.RENVOI, 0.4)
    rangees, emprises = P.Rangees(F), []
    volumes = d.get('ville', {}).get('volumes', [])
    for b in d.get('batiments', []):
        s = b.get('s')
        if not s or len(s) < 3 or abs(aire_s(s)) < 60 or not any(ici(x, y) for x, y in s): continue
        # hauteur : l'étiquette du relevé, sinon le volume le plus haut de la Ville posé dans l'emprise, sinon le style
        haut = float(b.get('height') or 0) or max((v['metres'] for v in volumes if v.get('metres') and dedans(s, *v['p'])), default=0) or style.get('hauteur', 16.0)
        rangees.immeuble(s, haut, solide); emprises.append(s)
    pris = []

    def libre(x, y, ecart):
        if not ici(x, y) or any(dedans(e, x, y) for e in emprises) or any((x - a) ** 2 + (y - c) ** 2 < ecart ** 2 for a, c in pris): return False
        pris.append((x, y)); return True

    arbres = [tuple(a['p']) for a in d.get('arbres', []) if 'p' in a] + [tuple(a['p']) for a in d.get('ville', {}).get('arbres', [])]
    arbres = [p for p in arbres if libre(*p, 3.0)][:style.get('arbres_max', 150)]
    R, D2 = rue(F, droit, mobilier), deux_roues(F)
    poser = {'lampes': lambda x, y: R.reverbere(x, y), 'bancs': lambda x, y: R.banc(x, y, 2.0), 'corbeilles': R.corbeille, 'potelets': R.potelet,
             'velos': lambda x, y: (D2.arceau(x, y, False), droit(x, y, 0.4, 0.1, 'zone-borne', 0.9))}
    for genre, pose in poser.items():
        for o in d.get(genre, []):
            if 'p' in o and libre(*o['p'], 0.8): pose(*o['p'])

    mailles, textures, mats = sol.rendre(nom)
    copies = []
    for m, t, k, *i in ((rangees.rendre(nom)), P.platanes(nom, arbres, droit)):
        mailles += m; textures += t; mats += k
        for c in i: copies += c
    if F.tri(): mailles.append(dict(nom=nom + '-mobilier', mat='vcFlat', m=F))
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    sim = {'aire': [[cx, cy, (x1 - x0) / 2, (y1 - y0) / 2]], 'solides': solides, 'trottoirs': []}
    vie = {'gens': [], 'garees': [], 'mobilier': mobilier}
    comptes = {'immeubles': len(emprises), 'arbres': len(arbres), 'mobilier': len(mobilier)}
    return sim, vie, mailles, textures, mats, comptes, copies
