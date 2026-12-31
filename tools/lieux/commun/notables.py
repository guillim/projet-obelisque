"""Édifices notables d'un lieu (T555, docs/lieux/notables.md) : les candidats du relevé OpenStreetMap brut, avec leur
distance à l'aire où l'on marche, leur façade visible ou non et un rang proposé.

  python3 tools/lieux/lieu.py <nom> --notables      # écrit tools/lieux/<nom>/candidats.json, complète notables.json, dit ce qui manque

`candidats.json` est écrit par l'outil ; `notables.json` est tenu à la main. `concorde` : la place elle-même.
Vue : calcul à plat sur les emprises, sans les hauteurs ni les arbres ; un dôme ou une tour au-dessus des toits lui échappe.
Données : © les contributeurs d'OpenStreetMap (ODbL)."""
import collections, glob, json, math, os

import numpy as np

import extract as E
import fiches as F
from zones import projection

DATA = os.path.join(F.RACINE, 'tools', 'map', 'data')
CONCORDE = {'aire': [[0, 0, 106, 170]], 'tuiles': ['2.3105,48.8595,2.3158,48.8640', '2.3158,48.8595,2.3206,48.8640', '2.3105,48.8640,2.3158,48.8685', '2.3158,48.8640,2.3206,48.8690']}
VOISINS = {'concorde': ['royale', 'tuileries']}
# portée de la vue ; en deçà de PRES, un édifice compte même caché ; portée d'un grand édifice ; d'une statue, d'une enseigne ou d'un hôtel
LOIN, PRES, LARGE, PETIT = 220.0, 25.0, 700.0, 35.0

CULTE = {'church', 'cathedral', 'chapel', 'temple', 'synagogue', 'mosque', 'basilica'}
GRANDS = CULTE | {'train_station', 'palace', 'government', 'theatre', 'museum', 'triumphal_arch', 'castle'}
PUBLIC = {'place_of_worship': 'culte', 'theatre': 'théâtre', 'townhall': 'mairie', 'embassy': 'ambassade', 'courthouse': 'justice', 'arts_centre': 'culture', 'cinema': 'cinéma', 'library': 'bibliothèque', 'fountain': 'fontaine', 'casino': 'casino', 'music_venue': 'salle'}
TOURISME = {'museum': 'musée', 'gallery': 'galerie', 'attraction': 'curiosité', 'artwork': 'œuvre', 'hotel': 'hôtel'}
HORS = ('highway', 'railway:position', 'public_transport', 'route', 'natural', 'boundary', 'waterway')


def genre(t):
    """Ce que l'objet a de notable, ou None. Une rue, un arbre, un arrêt, une plaque n'en sont pas."""
    if t.get('memorial') in ('plaque', 'stolperstein', 'blue_plaque') or t.get('information') or t.get('artwork_type') == 'graffiti': return None
    if t.get('historic') == 'memorial' and t.get('memorial') is None and 'building' not in t and 'wikidata' not in t and 'height' not in t: return None
    if any(k in t for k in ('disused:amenity', 'demolished:building', 'subway')) or t.get('indoor') == 'yes' or t.get('level', '0').startswith('-') or t.get('location') == 'underground': return None
    if t.get('place') == 'square': return 'place'
    if t.get('amenity') == 'fountain': return 'fontaine'
    if t.get('amenity') in ('bicycle_rental', 'taxi', 'parking') or t.get('landuse') in ('industrial', 'harbour', 'port') or 'harbour' in t or any(k in t for k in HORS) or t.get('railway') in ('subway_entrance', 'platform', 'stop', 'rail', 'subway', 'switch', 'signal'): return None
    b = t.get('building', t.get('building:part'))
    if b in CULTE: return 'culte'
    if t.get('railway') == 'station' and t.get('station') != 'subway' or b == 'train_station': return 'gare'
    if t.get('amenity') in PUBLIC: return PUBLIC[t['amenity']]
    if t.get('office') == 'diplomatic' or 'diplomatic' in t: return 'ambassade'
    if t.get('tourism') in TOURISME: return TOURISME[t['tourism']]
    if t.get('historic') and t['historic'] not in ('yes', 'building'): return 'monument'
    if any(k in t for k in ('heritage', 'ref:mhs', 'mhs:inscription_date')): return 'classé'
    if t.get('man_made') in ('tower', 'obelisk', 'bridge', 'column', 'water_tower', 'chimney'): return 'ouvrage'
    if b in ('palace', 'government', 'theatre', 'museum'): return 'palais'
    if t.get('shop') in ('department_store', 'mall'): return 'grand magasin'
    if 'wikidata' in t or 'wikipedia' in t:
        if t.get('leisure') in ('garden', 'park'): return 'jardin'
        if 'shop' in t or t.get('amenity') in ('bank', 'restaurant', 'cafe', 'bar', 'fast_food', 'pharmacy'): return 'enseigne'
        if any(k in t for k in ('building', 'amenity', 'office', 'leisure', 'bridge', 'military')): return 'connu'
    return None


METIERS = {'restaurant': 'restaurant', 'cafe': 'café', 'bar': 'bar', 'fast_food': 'restauration rapide', 'bank': 'banque', 'pharmacy': 'pharmacie', 'books': 'librairie', 'department_store': 'grand magasin', 'mall': 'galerie marchande', 'antiques': 'antiquaire',
           'hotel': 'hôtel', 'gallery': 'galerie', 'newspaper': 'journal'}


def commerce(t):
    """Son métier si c'est un commerce, None sinon. Le vrai nom d'un commerce ne va que dans les documents (docs/lieux/enseignes.md, T506) : ici, son métier et son adresse."""
    v = t.get('shop') or t.get('amenity') if t.get('shop') or t.get('amenity') in METIERS else t.get('tourism') if t.get('tourism') in METIERS else t.get('office') if t.get('office') in METIERS else None
    if not v and t.get('office') in ('financial', 'insurance'): return 'immeuble de bureaux'      # T945 : une banque d'affaires ou un assureur garde aussi son vrai nom pour les documents
    return v and METIERS.get(v, 'boutique')


def nom_de(t, g):
    m = commerce(t); ou = ' '.join(filter(None, (t.get('addr:housenumber'), t.get('addr:street'))))
    return m + (', ' + ou if ou else '') if m else t.get('name') or g


def sources(nom):
    return sorted(glob.glob(os.path.join(DATA, 'concorde-*.osm'))) + [os.path.join(DATA, n + '.osm') for n in VOISINS['concorde']] if nom == 'concorde' else [os.path.join(DATA, F.fiches()[nom]['paquet'].get('releve_de', nom) + '.osm')]


def releve(nom):
    """Retélécharge ce que la place voit autour d'elle ; les autres lieux passent par `--releve`."""
    from releves import API, lire
    for i, b in enumerate(CONCORDE['tuiles']): open(os.path.join(DATA, 'concorde-%d.osm' % (i + 1)), 'wb').write(lire(API + b))


def coins(b):
    x, y, a, c = b[:4]; r = math.radians(b[4] if len(b) > 4 else 0); u, v = math.cos(r), math.sin(r)
    return x, y, a, c, u, v


def distance(aires, x, y):
    """Mètres jusqu'à l'aire la plus proche (0 dedans)."""
    d = 1e9
    for b in aires:
        cx, cy, a, c, u, v = coins(b); p, q = (x - cx) * u + (y - cy) * v, -(x - cx) * v + (y - cy) * u
        d = min(d, math.hypot(max(abs(p) - a, 0), max(abs(q) - c, 0)))
    return d


def postes(aires, pas=9.0):
    """Où le joueur peut se tenir : une grille de points par boîte de l'aire."""
    out = []
    for b in aires:
        x, y, a, c, u, v = coins(b); n, m = max(1, math.ceil(2 * a / pas)), max(1, math.ceil(2 * c / pas))
        out += [(x + p * u - q * v, y + p * v + q * u) for p in np.linspace(-a, a, n + 1) for q in np.linspace(-c, c, m + 1)]
    return np.array(out)


def pas_de(contour, pas=5.0):
    """Points de façade tous les `pas` mètres, à 30 cm devant le mur, avec la longueur que chacun porte."""
    s = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(contour, contour[1:] + contour[:1])); out = []
    for p, q in zip(contour, contour[1:] + contour[:1]):
        l = math.dist(p, q)
        if l < 0.3: continue
        n = max(1, round(l / pas)); nx, ny = (q[1] - p[1]) / l, -(q[0] - p[0]) / l
        if s < 0: nx, ny = -nx, -ny
        out += [((p[0] + (q[0] - p[0]) * (i + .5) / n + nx * .3, p[1] + (q[1] - p[1]) * (i + .5) / n + ny * .3), l / n) for i in range(n)]
    return out


def grand(g, t):
    return 'wikidata' in t and (g in ('culte', 'gare', 'musée', 'palais') and 'building' in t or g in ('monument', 'curiosité', 'ouvrage', 'classé') and ('building' in t or 'height' in t))


def portee(g, t):
    return LARGE if grand(g, t) else PETIT if g in ('œuvre', 'enseigne', 'hôtel', 'galerie', 'ambassade', 'fontaine', 'casino') else LOIN


def libre(p, Q, S):
    """Pour chaque poste de Q, vrai si aucun mur de S (n, 4) ne coupe la ligne vers p."""
    if not len(Q): return np.zeros(0, bool)
    a, b = S[:, :2], S[:, 2:]; p = np.array(p)
    pres = (np.minimum(a, b) < np.maximum(p, Q.max(0))).all(1) & (np.maximum(a, b) > np.minimum(p, Q.min(0))).all(1); a, b = a[pres], b[pres]
    cr = lambda o, u, v: (u[..., 0] - o[..., 0]) * (v[..., 1] - o[..., 1]) - (u[..., 1] - o[..., 1]) * (v[..., 0] - o[..., 0])
    A, B, q = a[None], b[None], Q[:, None]
    d = (cr(A, B, p) * cr(A, B, q) < 0) & (cr(p, q, A) * cr(p, q, B) < 0)
    return ~d.any(1)


def rang(g, t, d, vu, m):
    """Proposition seulement : la main décide."""
    if vu == 'non': return 3
    b = t.get('building')
    if g == 'gare' or g == 'place' and d == 0 or 'wikidata' in t and b and m >= 60 and d <= 12 or g == 'culte' and (b in CULTE or 'wikidata' in t) or b in GRANDS and 'wikidata' in t or g == 'monument' and 'wikidata' in t and m > 20: return 1
    fort = any(k in t for k in ('heritage', 'ref:mhs', 'wikidata', 'wikipedia'))
    if g in ('hôtel', 'galerie', 'ambassade') and not (t.get('stars', '').startswith('5') or 'heritage' in t or 'ref:mhs' in t): return 3
    return 2 if fort or g in ('théâtre', 'musée', 'mairie', 'monument', 'fontaine', 'ouvrage', 'palais', 'grand magasin') or g == 'œuvre' and 'name' in t else 3


def les_aires():
    return {'concorde': CONCORDE['aire'], **{n: f['catalogue']['aire'] for n, f in F.fiches().items()}}


def emprise(aires):
    b = [(x, y, a * abs(u) + c * abs(v), a * abs(v) + c * abs(u)) for x, y, a, c, u, v in map(coins, aires)]
    return [round(min(x - w for x, _, w, _ in b)), round(min(y - h for _, y, _, h in b)), round(max(x + w for x, _, w, _ in b)), round(max(y + h for _, y, _, h in b))]


def candidats(nom):
    P = projection(); aires = les_aires()
    if nom not in aires: raise SystemExit('lieu inconnu : %s' % nom)
    objets, murs = {}, {}
    for src in sources(nom):
        if not os.path.exists(src): raise SystemExit('relevé brut absent : %s (lieu.py %s --releve)' % (src, nom))
        nodes, ntags, ways, rels = E.load(src)
        for i, t in ntags.items(): objets.setdefault('n' + i, (t, [P(nodes[i])]))
        for i, (nd, t) in ways.items():
            if len(nd) > 3 and nd[0] == nd[-1]:
                pts = [P(nodes[k]) for k in nd[:-1]]
                if 'building' in t: murs['w' + i] = pts
                if t: objets.setdefault('w' + i, (t, pts))
            elif t.get('man_made') == 'bridge' or 'wikidata' in t and t.get('building'): objets.setdefault('w' + i, (t, [P(nodes[k]) for k in nd]))
        for i, (mem, t) in rels.items():
            if t.get('type') not in ('multipolygon', 'building'): continue
            for k, r in enumerate(sorted(E.rings(mem, ways), key=len, reverse=True)):
                pts = [P(nodes[j]) for j in r[:-1]]
                if 'building' in t: murs['r%s-%d' % (i, k)] = pts
                if k == 0: objets.setdefault('r' + i, (t, pts))
    S = np.array([(*p, *q) for c in murs.values() for p, q in zip(c, c[1:] + c[:1])])
    Q = postes(aires[nom]); boites = {k: (min(p[0] for p in c), min(p[1] for p in c), max(p[0] for p in c), max(p[1] for p in c)) for k, c in murs.items()}

    def immeuble(x, y):
        return next((k for k, b in boites.items() if b[0] <= x <= b[2] and b[1] <= y <= b[3] and E.inside(murs[k], x, y)), None)

    groupes = collections.defaultdict(list)
    for ref, (t, pts) in objets.items():
        g = genre(t)
        if not g or not (t.get('name') or g in ('culte', 'gare', 'fontaine', 'monument', 'théâtre')): continue
        c = E.centroid(pts); im = ref if ref in murs else ref + '-0' if ref + '-0' in murs else immeuble(*c) if len(pts) == 1 else None
        forme = murs[im] if im else pts
        d = min(distance(aires[nom], *p) for p in forme + [c])
        if d > portee(g, t): continue
        if any(n != nom and min(distance(a, *p) for p in forme + [c]) < d - 1 or n != nom and d == 0 and min(distance(a, *p) for p in forme + [c]) == 0 and list(aires).index(n) < list(aires).index(nom) for n, a in aires.items()): continue
        # même immeuble, même fiche Wikidata : une seule ligne
        groupes[im or 'wd' + t.get('wikidata', ref)].append((ref, t, g, c, forme, d))
    vus, out = {}, []
    for k, l in groupes.items():
        c, forme, d = l[0][3:]; loin = max(portee(o[2], o[1]) for o in l)
        if len(forme) > 2:
            m = 0
            for p, long in pas_de(forme):
                q = Q[np.hypot(*(Q - p).T) < loin]
                if len(q) and libre(p, q, S).any(): m += long
        else: q = Q[np.hypot(*(Q - forme[0]).T) < loin]; m = 1 if libre(forme[0], q, S).any() else 0
        vu = 'oui' if m >= (0 if len(forme) < 3 else 8 if k in murs else 1) and m > 0 else 'non'
        if vu == 'non' and d > PRES: continue
        l.sort(key=lambda o: (rang(o[2], o[1], d, vu, m), -sum(w in o[1] for w in ('wikidata', 'heritage', 'ref:mhs', 'building')), o[2] == 'hôtel', o[0]))
        noms = list(dict.fromkeys(o[1].get('name') for o in l if o[1].get('name') and not commerce(o[1]))); ref, t, g = l[0][:3]
        o = {'osm': ref, 'nom': nom_de(t, g), 'genre': g, 'x': round(c[0]), 'y': round(c[1]), 'dist': round(d), 'vu': vu, 'facade': round(m), 'rang': rang(g, t, d, vu, m)}
        aussi = [n for n in noms if n != o['nom']]
        if aussi: o['aussi'] = aussi[:4]
        out.append(o)
    # deux moitiés d'un même édifice (même nom ou même Wikidata) : la plus visible
    par = {}; vrai = lambda o: objets[o['osm']][0].get('name') or o['genre']       # `nom` d'un commerce n'est que son métier : deux hôtels ne sont pas le même
    for o in sorted(out, key=lambda o: (o['nom'] == o['genre'], o['rang'], -o['facade'], o['osm'])):
        cle = objets[o['osm']][0].get('wikidata') or vrai(o)
        meme = next((v for v in par.values() if vrai(v) == vrai(o) and o['nom'] != o['genre'] and math.dist((v['x'], v['y']), (o['x'], o['y'])) < 150), None)
        # un sol, un enclos ou un corps sans nom du même édifice
        if o['nom'] == o['genre']: meme = next((v for v in par.values() if v['genre'] == o['genre'] and math.dist((v['x'], v['y']), (o['x'], o['y'])) < 40), None)
        if cle not in par and not meme: par[cle] = o
    return sorted(par.values(), key=lambda o: (o['rang'], o['dist'], -o['facade'], o['osm']))


def ecrire(f, l, tete):
    corps = ',\n'.join('  ' + json.dumps(o, ensure_ascii=False) for o in l)
    open(f, 'w', encoding='utf-8').write('{\n %s,\n "liste": [\n%s\n ]\n}\n' % (json.dumps(tete, ensure_ascii=False)[1:-1], corps))


def lancer(nom):
    l = candidats(nom); d = os.path.join(F.LIEUX, nom); os.makedirs(d, exist_ok=True)
    ecrire(os.path.join(d, 'candidats.json'), l, {'//': "Écrit par lieu.py %s --notables : ne pas modifier. © les contributeurs d'OpenStreetMap (ODbL)" % nom, 'emprise': emprise(les_aires()[nom])})
    f = os.path.join(d, 'notables.json'); a = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else {'//': 'Tenu à la main (docs/lieux/notables.md)', 'liste': []}
    refs = {o.get('osm') for o in a['liste']}; neufs = [o for o in l if o['osm'] not in refs]
    for o in neufs: a['liste'].append({'osm': o['osm'], 'nom': o['nom'], 'x': o['x'], 'y': o['y'], 'rang': o['rang'], 'etat': '', 'traits': [], 'sources': []})
    ecrire(f, a['liste'], {k: v for k, v in a.items() if k != 'liste'})
    for o in l: print('rang %d  %-14s (%5d, %5d)  à %3d m  vu %s, %3d m de façade  %s%s' % (o['rang'], o['genre'], o['x'], o['y'], o['dist'], o['vu'], o['facade'], o['nom'], ' [+ %s]' % ', '.join(o['aussi']) if 'aussi' in o else ''))
    print('%s : %d candidats, dont %d à remplir dans %s' % (nom, len(l), sum(not o['etat'] for o in a['liste']), os.path.relpath(f, F.RACINE)))
