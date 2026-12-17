#!/usr/bin/env python3
"""Place de la Concorde : marquages et bordures (T16 D-2), extraction hors ligne.

Lit :
  - le plan de voirie de la Ville de Paris (opendata.paris.fr, Licence Ouverte v2) : passages piétons
    (polygones) et îlots directionnels, dans la boîte de la place ;
  - tools/map/data-details/osm_points_in.csv (OpenStreetMap, ODbL) : nœuds de bordure abaissée (« bateaux »).
Écrit shared/marks-data.ts (généré, ne pas modifier à la main).

Même repère que tools/map/extract.py (origine et rotation lues dans tools/map/concorde.json).
Les fichiers bruts téléchargés vont dans tools/map/data/paris/ (ignoré par git) :
  python3 marks.py --fetch     # télécharge les deux jeux de données (boîte de la place seulement)
  python3 marks.py             # régénère shared/marks-data.ts
Le téléchargement est traité comme de la donnée pure : seules les coordonnées sont lues.
"""
import csv, json, math, os, sys, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'data', 'paris')
OUT = os.path.join(HERE, '..', '..', 'shared', 'marks-data.ts')
API = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/{}/records'
SETS = {'pietons': 'plan-de-voirie-passages-pietons', 'ilots': 'plan-de-voirie-ilots-directionnels'}
BBOX = (48.8640, 2.3185, 48.8675, 2.3245)
HALF_W, HALF_H = 106.5, 172          # aire jouable (shared/world.ts, WORLD)


def fetch():
    os.makedirs(RAW, exist_ok=True)
    for k, ds in SETS.items():
        q = urllib.parse.urlencode({'where': 'in_bbox(geo_point_2d,%s,%s,%s,%s)' % BBOX, 'limit': 100})
        with urllib.request.urlopen(API.format(ds) + '?' + q, timeout=60) as r: data = r.read()
        open(os.path.join(RAW, k + '.json'), 'wb').write(data)
        print(k, len(json.loads(data)['results']), 'objets')


def projector():
    ref = json.load(open(os.path.join(HERE, 'concorde.json')))
    lat0, lon0 = ref['origin']; rot = math.radians(ref['rotDeg']); cr, sr = math.cos(rot), math.sin(rot)
    ky = 111132.92 - 559.82 * math.cos(2 * math.radians(lat0)) + 1.175 * math.cos(4 * math.radians(lat0))
    kx = 111412.84 * math.cos(math.radians(lat0)) - 93.5 * math.cos(3 * math.radians(lat0))
    def P(lon, lat):
        e, n = (lon - lon0) * kx, (lat - lat0) * ky
        return (e * cr - n * sr, e * sr + n * cr)
    return P


def dp(pts, tol):
    """Douglas-Peucker sur une polyligne ouverte."""
    if len(pts) < 3: return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]; L = math.hypot(x2 - x1, y2 - y1) or 1e-9
    d = [abs((p[0] - x1) * (y2 - y1) - (p[1] - y1) * (x2 - x1)) / L for p in pts[1:-1]]
    i = max(range(len(d)), key=d.__getitem__) + 1
    return dp(pts[:i + 1], tol)[:-1] + dp(pts[i:], tol) if d[i - 1] > tol else [pts[0], pts[-1]]


def polys(name, P):
    out = []
    for r in json.load(open(os.path.join(RAW, name + '.json')))['results']:
        g = r['geo_shape']['geometry']
        if g['type'] != 'Polygon': continue
        ring = [P(float(c[0]), float(c[1])) for c in g['coordinates'][0]]
        if ring[0] == ring[-1]: ring = ring[:-1]
        cx, cy = sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)
        if abs(cx) > HALF_W or abs(cy) > HALF_H: continue
        k = max(range(len(ring)), key=lambda i: math.hypot(ring[i][0] - ring[0][0], ring[i][1] - ring[0][1]))
        ring = dp(ring[:k + 1], 0.05)[:-1] + dp(ring[k:] + ring[:1], 0.05)[:-1]   # anneau : deux moitiés
        out.append([[round(x, 2), round(y, 2)] for x, y in ring])
    out.sort(key=lambda p: (round(sum(q[1] for q in p) / len(p)), sum(q[0] for q in p) / len(p)))
    return out


def drops():
    out = []
    for r in csv.DictReader(open(os.path.join(HERE, 'data-details', 'osm_points_in.csv'), encoding='utf-8')):
        if r['category'] != 'kerb_node': continue
        if 'kerb=lowered' not in r['tags'].split(';'): continue
        x, y = float(r['x']), float(r['y'])
        if abs(x) <= HALF_W and abs(y) <= HALF_H: out.append([x, y, 1 if 'tactile_paving=yes' in r['tags'] else 0])
    return sorted(out)


def main():
    if '--fetch' in sys.argv: fetch()
    P = projector()
    cross, ilots, dr = polys('pietons', P), polys('ilots', P), drops()
    J = lambda v: json.dumps(v, separators=(',', ':'))
    L = ['// GÉNÉRÉ par tools/map/marks.py — ne pas modifier à la main.',
         '// Passages piétons et îlots directionnels : plan de voirie de la Ville de Paris, opendata.paris.fr, Licence Ouverte v2.',
         '// Bordures abaissées : © les contributeurs d\'OpenStreetMap, licence ODbL (https://www.openstreetmap.org/copyright).',
         '// Repère du jeu (mètres, origine = obélisque, y vers la rue Royale), comme shared/map-data.ts.', '',
         f'export const PARIS_CROSSINGS: [number, number][][] = {J(cross)};   // emprise peinte de chaque passage',
         f'export const PARIS_DIR_ISLETS: [number, number][][] = {J(ilots)};   // îlots directionnels',
         f'export const OSM_KERB_DROPS: [number, number, number][] = {J(dr)};   // x, y, bande podotactile (1) ou non (0)']
    open(OUT, 'w', encoding='utf-8').write('\n'.join(L) + '\n')
    print(len(cross), 'passages,', len(ilots), 'îlots,', len(dr), 'bateaux →', os.path.relpath(OUT))


if __name__ == '__main__':
    main()
