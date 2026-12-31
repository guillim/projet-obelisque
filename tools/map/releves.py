#!/usr/bin/env python3
"""Relevés d'un lieu entier (T259) : tout ce qu'OpenStreetMap et la Ville de Paris en savent, dans le repère du jeu.

  python3 releves.py tuileries --dossier <hors dépôt> --fetch   # télécharge <dossier>/tuileries.osm et tuileries-ville/*.json
  python3 releves.py tuileries --dossier <hors dépôt>           # écrit <dossier>/tuileries.json et affiche les comptes

Sert à dessiner une zone (zones.py) et à vérifier l'inventaire docs/details-royale-tuileries.md. Rien de ce que cet outil
télécharge ou écrit n'est versionné : le dossier doit être hors du dépôt. Repère : celui de la place (zones.projection :
origine = obélisque, x vers le jardin, y vers la Madeleine, mètres).

Chaque genre du JSON est une liste d'objets : `p` = [x, y] d'un point, `l` = ligne ouverte, `s` = contour fermé (premier
point non répété), puis les seules étiquettes utiles au dessin. Les commerces n'ont ni nom ni marque ; seuls les œuvres, les
bassins, les allées et les bâtiments publics gardent leur nom.

Données : © les contributeurs d'OpenStreetMap, licence ODbL ; Ville de Paris (opendata.paris.fr), licence ODbL.
"""
import argparse, collections, json, os, sys, time, urllib.error, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import extract as E  # noqa: E402  (chargement de l'extrait, anneaux, simplification)
from zones import projection  # noqa: E402
from fiches import fiches  # noqa: E402  (zones.py ajoute tools/lieux/commun au chemin)
import opencities as OC  # noqa: E402

# bbox du téléchargement (degrés) et cadre gardé (mètres du jeu : x0, x1, y0, y1) : dans la fiche de chaque lieu
LIEUX = {n: f['paquet']['releve'] for n, f in fiches().items() if 'releve' in f['paquet']}
# Louvre (T491) : relevés avant les fiches
for n, b, c in [('carrousel', [2.32687, 48.86003, 2.33452, 48.86483], [560, 1000, -190, 190]),
                ('louvre', [2.33141, 48.8583, 2.33973, 48.86374], [940, 1400, -210, 240]),
                ('carree', [2.33692, 48.85816, 2.34194, 48.86181], [1350, 1600, -130, 200]),
                ('rivoli', [2.32277, 48.85994, 2.34272, 48.8678], [90, 1600, 90, 330]),
                ('quai', [2.31874, 48.85662, 2.34004, 48.86467], [-40, 1600, -320, -120])]:
    LIEUX.setdefault(n, {'bbox': b, 'cadre': c})
API = 'https://api.openstreetmap.org/api/0.6/map?bbox='
# l'API refuse au-delà de 50 000 nœuds (rivoli, quai) : repli sur un miroir d'Overpass
OVERPASS = 'https://overpass.private.coffee/api/interpreter?data='
VILLE = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/%s/exports/json?where=%s'
# jeu de la Ville : (identifiant, champ de position)
JEUX = {
    'arbres': ('les-arbres', 'geo_point_2d'),
    'portes': ('plan-de-voirie-portes-cocheres', 'geo_point_2d'),
    'kiosques': ('plan-de-voirie-mobiliers-urbains-kiosques-toilettes-publiques-panneaux-publicita', 'geo_point_2d'),
    'murs': ('plan-de-voirie-murs', 'geo_point_2d'),
    'bordures': ('plan-de-voirie-trottoirs', 'geo_point_2d'),
    'volumes': ('volumesbatisparis', 'geom_x_y'),
}

# genre → (étiquettes qui le désignent, étiquettes gardées) ; le premier genre qui convient prend l'objet
def est(k, *v): return lambda t: t.get(k) in v if v else k in t
GENRES = [
    ('arbres', est('natural', 'tree'), ('species', 'genus', 'species:fr', 'taxon', 'height', 'circumference', 'diameter_crown', 'leaf_cycle', 'denotation')),
    ('alignements', est('natural', 'tree_row'), ('species', 'genus', 'height', 'leaf_cycle')),
    ('massifs', est('natural', 'shrub', 'shrubbery', 'scrub', 'wood'), ('natural', 'species', 'height')),
    ('haies', est('barrier', 'hedge'), ('height', 'width', 'species')),
    ('bassins', lambda t: t.get('natural') == 'water' or t.get('amenity') == 'fountain', ('name', 'height', 'depth', 'fountain')),
    ('oeuvres', lambda t: t.get('tourism') == 'artwork' or 'artwork_type' in t or t.get('historic') in ('memorial', 'monument'), ('name', 'artist_name', 'artwork_type', 'material', 'height', 'statue', 'start_date', 'direction')),
    ('bancs', est('amenity', 'bench'), ('backrest', 'material', 'seats', 'colour', 'direction', 'length')),
    ('corbeilles', est('amenity', 'waste_basket'), ()),
    ('lampes', est('highway', 'street_lamp'), ('height', 'lamp_mount', 'lamp_type', 'support', 'light:count', 'colour', 'material', 'model', 'design')),
    ('feux', est('highway', 'traffic_signals'), ('traffic_signals', 'direction')),
    ('traversees', est('highway', 'crossing'), ('crossing', 'crossing:markings', 'crossing:island', 'kerb')),
    ('passages', est('footway', 'crossing'), ('crossing', 'crossing:markings')),
    ('arrets', est('highway', 'bus_stop'), ('shelter', 'bench')),
    ('bouches', est('railway', 'subway_entrance'), ('name',)),
    ('potelets', est('barrier', 'bollard', 'block'), ('height', 'material', 'colour', 'bollard')),
    ('portails', est('barrier', 'gate', 'sally_port', 'lift_gate'), ('width', 'height', 'material', 'locked')),
    ('murs', est('barrier', 'wall', 'retaining_wall'), ('height', 'material', 'width')),
    ('grilles', est('barrier', 'fence', 'rope', 'handrail'), ('height', 'fence_type', 'material')),
    ('escaliers', est('highway', 'steps'), ('step_count', 'width', 'surface', 'handrail', 'incline', 'material')),
    ('fleurs', est('landuse', 'flowerbed'), ('height',)),
    ('pelouses', lambda t: t.get('landuse') == 'grass' or t.get('landcover') == 'grass' or t.get('leisure') == 'garden', ('name', 'height', 'access')),
    ('jeux', est('leisure', 'playground', 'pitch', 'park', 'square'), ('leisure', 'playground')),
    ('parties', est('building:part'), ('building:part', 'height', 'min_height', 'building:levels', 'roof:shape', 'roof:height', 'building:facade:colour', 'building:colour', 'roof:colour')),
    ('batiments', est('building'), ('building', 'height', 'building:levels', 'roof:levels', 'roof:shape', 'roof:material', 'roof:colour', 'building:material', 'building:colour', 'start_date')),
    ('mats', est('man_made', 'flagpole', 'mast', 'advertising', 'street_cabinet', 'water_tap', 'cross', 'monitoring_station'), ('man_made', 'height')),
    ('horloges', est('amenity', 'clock'), ('support',)),
    ('fontainettes', est('amenity', 'drinking_water'), ('fountain', 'colour')),
    ('toilettes', est('amenity', 'toilets'), ()),
    ('velos', est('amenity', 'bicycle_parking', 'bicycle_rental', 'motorcycle_parking'), ('amenity', 'capacity')),
    ('terrasses_cafe', lambda t: t.get('leisure') == 'outdoor_seating' or t.get('amenity') in ('cafe', 'restaurant', 'fast_food', 'ice_cream'), ('amenity', 'outdoor_seating')),
    ('boutiques', est('shop'), ('shop',)),
    ('aires', lambda t: 'highway' in t and (t.get('area') == 'yes' or t.get('type') == 'multipolygon'), ('name', 'highway', 'surface')),
    ('chaussees', est('highway', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'service'), ('name', 'highway', 'lanes', 'width', 'surface', 'oneway')),
    ('cyclables', est('highway', 'cycleway'), ('surface', 'width')),
    ('allees', est('highway', 'footway', 'path', 'pedestrian'), ('name', 'highway', 'surface', 'width', 'footway')),
]
NOMS_TUS = {'batiments', 'terrasses_cafe', 'boutiques'}


def lire(url, essais=5):
    for k in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'map-survey/1.0'}), timeout=120) as r: return r.read()
        except urllib.error.HTTPError as e:
            if e.code not in (429, 502, 503, 504) or k == essais - 1: raise
            time.sleep(int(e.headers.get('Retry-After') or 5 * 2 ** k))


def telecharger(lieu, dossier):
    o, s, e, n = LIEUX[lieu]['bbox']
    try: osm = lire(API + f'{o},{s},{e},{n}')
    except urllib.error.HTTPError as x:
        if x.code != 400: raise
        osm = lire(OVERPASS + urllib.parse.quote(f'[out:xml][timeout:100];(node({s},{o},{n},{e});way({s},{o},{n},{e});rel({s},{o},{n},{e}););(._;>;);out body;'))
    open(os.path.join(dossier, lieu + '.osm'), 'wb').write(osm)
    d = os.path.join(dossier, lieu + '-ville'); os.makedirs(d, exist_ok=True)
    for nom, (jeu, champ) in JEUX.items():
        ou = f'in_bbox({champ},{s},{o},{n},{e})'
        open(os.path.join(d, nom + '.json'), 'wb').write(lire(VILLE % (jeu, urllib.parse.quote(ou))))
    if LIEUX[lieu].get('opencities'): OC.telecharger(dossier)


def relever(lieu, dossier):
    P = projection(); x0, x1, y0, y1 = LIEUX[lieu]['cadre']
    R = lambda p: [round(p[0], 1), round(p[1], 1)]
    dedans = lambda pts: any(x0 <= x <= x1 and y0 <= y <= y1 for x, y in pts)
    nodes, ntags, ways, rels = E.load(os.path.join(dossier, lieu + '.osm'))
    out = collections.defaultdict(list); batis = []

    def ranger(t, forme, ident=None):
        if any(t.get(k) for k in ('indoor', 'tunnel')) or t.get('location') == 'underground' or t.get('layer', '0').startswith('-'): return
        for genre, test, garde in GENRES:
            if test(t):
                out[genre].append({**forme, **{k: t[k] for k in garde if k in t and not (k == 'name' and genre in NOMS_TUS)}})
                if genre == 'batiments': batis.append((out[genre][-1], ident))
                return

    for i, t in ntags.items():
        p = P(nodes[i])
        if dedans([p]): ranger(t, {'p': R(p)})
    for iw, (nd, t) in ways.items():
        if not t or len(nd) < 2: continue
        pts = [P(nodes[i]) for i in nd]
        if not dedans(pts): continue
        clos = nd[0] == nd[-1] and len(nd) > 3
        ranger(t, {'s': [R(p) for p in E.simplify(pts[:-1], 0.08)]} if clos else {'l': [R(p) for p in pts]}, 'w' + iw)
    for ir, (mem, t) in rels.items():
        if t.get('type') not in ('multipolygon', 'building'): continue
        for ring in E.rings(mem, ways):
            pts = [P(nodes[i]) for i in ring[:-1]]
            if dedans(pts): ranger(t, {'s': [R(p) for p in E.simplify(pts, 0.08)]}, 'r' + ir)
    # Ville de Paris
    ville = {}
    for nom, (_, champ) in JEUX.items():
        f = os.path.join(dossier, lieu + '-ville', nom + '.json')
        if not os.path.exists(f): continue
        l = []
        for r in json.load(open(f, encoding='utf-8')):
            g = r.get(champ)
            if not g: continue
            p = P((g['lat'], g['lon']))
            if not dedans([p]): continue
            if nom == 'arbres': l.append({'p': R(p), 'genre': r['genre'], 'espece': r['espece'], 'haut': r['hauteurenm'], 'circ': r['circonferenceencm']})
            elif nom == 'volumes': l.append({'p': R(p), 'niveaux': r['l_plan_h_i'], 'metres': r['h_et_max'], 'm2': round(r['m2'] or 0), 's': contour(r['geom'], P, R)})
            else: l.append({'p': R(p), 'genre': r.get('lib_classe') or r.get('lib_level'), 'l': contour(r['geo_shape'], P, R)})
        ville[nom] = l
    # T633 : `releve.opencities` dans la fiche (lieux neufs) : égout mesuré par immeuble, et liste des commerces hors dépôt
    oc = None
    if LIEUX[lieu].get('opencities'):
        if not OC.present(dossier): raise SystemExit('fichiers OpenCities absents : python3 tools/map/releves.py %s --dossier %s --fetch' % (lieu, dossier))
        scene, rue = OC.lire(dossier); oc = OC.joindre(batis, scene, P, LIEUX[lieu]['cadre'])
        L = OC.commerces(rue, P, LIEUX[lieu]['cadre']); OC.ecrire_commerces(lieu, dossier, L); oc['commerces'] = len(L)
    res = {'source': "© les contributeurs d'OpenStreetMap (ODbL) ; Ville de Paris, opendata.paris.fr (ODbL)" + (' ; ' + OC.CREDIT if oc else ''), 'lieu': lieu, 'cadre': LIEUX[lieu]['cadre'],
           'comptes': {k: len(v) for k, v in sorted(out.items())}, 'comptes_ville': {k: len(v) for k, v in ville.items()}, **({'opencities': oc} if oc else {}), **{k: out[k] for k in sorted(out)}, 'ville': ville}
    corps = ',\n'.join(f'{json.dumps(k)}: ' + ('[\n' + ',\n'.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in v) + '\n]' if isinstance(v, list) and v and isinstance(v[0], dict) else json.dumps(v, ensure_ascii=False)) for k, v in res.items())
    open(os.path.join(dossier, lieu + '.json'), 'w', encoding='utf-8').write('{\n' + corps + '\n}\n')
    return res


def contour(g, P, R):
    c = (g or {}).get('geometry', {}); c = c.get('coordinates') or []
    while c and isinstance(c[0][0], list): c = c[0]
    return [R(P((lat, lon))) for lon, lat, *_ in c] if c and isinstance(c[0], list) else []


if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('lieu', choices=LIEUX); a.add_argument('--dossier', required=True); a.add_argument('--fetch', action='store_true')
    o = a.parse_args(); os.makedirs(o.dossier, exist_ok=True)
    if o.fetch: telecharger(o.lieu, o.dossier)
    r = relever(o.lieu, o.dossier)
    print(o.lieu, r['comptes']); print('  Ville', r['comptes_ville'])
    if 'opencities' in r: print('  OpenCities', r['opencities'])
