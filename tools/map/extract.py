#!/usr/bin/env python3
"""Place de la Concorde : extraction hors ligne depuis OpenStreetMap.

Lit un extrait OSM (XML, API 0.6), le projette en mètres dans le repère de simulation du jeu
et écrit ce dont le jeu a besoin :
  - tools/map/concorde.json   (lisible, pour relecture)
  - shared/map-data.ts        (généré, ne pas modifier à la main)
  - tools/map/preview.png     (avec --preview, nécessite matplotlib)

Repère : origine = centre de l'obélisque ; y = grand axe de la place (fontaine des Mers → fontaine
des Fleuves → rue Royale), x = perpendiculaire vers le jardin des Tuileries. Ce « nord de la place »
est tourné d'environ 26° vers l'est par rapport au nord géographique (valeur exacte : ROT_DEG).

Données : © les contributeurs d'OpenStreetMap, licence ODbL. Le fichier brut n'est pas versionné :
  python3 extract.py --fetch        # télécharge tools/map/data/concorde.osm
  python3 extract.py [--preview]    # régénère les sorties
Le fichier téléchargé est traité comme de la donnée pure : seuls les nombres et quelques étiquettes
connues sont lus.
"""
import json, math, os, sys, urllib.request
import xml.etree.ElementTree as ET

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'data', 'concorde.osm')
URL = 'https://www.openstreetmap.org/api/0.6/map?bbox=2.3170,48.8632,2.3255,48.8680'
# Emprise utile autour de l'obélisque (m, repère du jeu) : la place et ses abords immédiats.
HALF_W, HALF_H = 112, 172
CITIES = ['Brest', 'Rouen', 'Lille', 'Strasbourg', 'Lyon', 'Marseille', 'Bordeaux', 'Nantes']


def load(path):
    root = ET.parse(path).getroot()
    nodes, ntags, ways, rels = {}, {}, {}, {}
    for n in root.iter('node'):
        nodes[n.get('id')] = (float(n.get('lat')), float(n.get('lon')))
        t = {x.get('k'): x.get('v') for x in n.findall('tag')}
        if t: ntags[n.get('id')] = t
    for w in root.iter('way'):
        ways[w.get('id')] = ([x.get('ref') for x in w.findall('nd') if x.get('ref') in nodes], {x.get('k'): x.get('v') for x in w.findall('tag')})
    for r in root.iter('relation'):
        rels[r.get('id')] = ([(m.get('type'), m.get('ref'), m.get('role')) for m in r.findall('member')], {x.get('k'): x.get('v') for x in r.findall('tag')})
    return nodes, ntags, ways, rels


def centroid(pts):
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def rings(members, ways):
    """Assemble les chemins « outer » d'un multipolygone en anneaux fermés (listes d'identifiants de nœuds)."""
    segs = [list(ways[ref][0]) for ty, ref, role in members if ty == 'way' and role != 'inner' and ref in ways and len(ways[ref][0]) > 1]
    out = []
    while segs:
        cur = segs.pop(0)
        while cur[0] != cur[-1]:
            for i, s in enumerate(segs):
                if s[0] == cur[-1]: cur += s[1:]; segs.pop(i); break
                if s[-1] == cur[-1]: cur += s[-2::-1]; segs.pop(i); break
            else: break
        if cur[0] == cur[-1] and len(cur) > 3: out.append(cur)
    return out


def inside(poly, x, y):
    c = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[i - 1]
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1): c = not c
    return c


def simplify(pts, tol):
    """Douglas-Peucker sur un anneau fermé (premier point non répété)."""
    def dp(a):
        if len(a) < 3: return a
        (x1, y1), (x2, y2) = a[0], a[-1]; L = math.hypot(x2 - x1, y2 - y1) or 1e-9
        best, bi = 0, 0
        for i in range(1, len(a) - 1):
            d = abs((a[i][0] - x1) * (y2 - y1) - (a[i][1] - y1) * (x2 - x1)) / L
            if d > best: best, bi = d, i
        return a if best <= tol and len(a) <= 2 else (dp(a[:bi + 1])[:-1] + dp(a[bi:]) if best > tol else [a[0], a[-1]])
    k = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
    return dp(pts[:k + 1])[:-1] + dp(pts[k:] + pts[:1])[:-1]


def extract(path):
    nodes, ntags, ways, rels = load(path)
    wpts = lambda wid: [nodes[i] for i in ways[wid][0]]
    by = lambda k, v: [w for w, (nd, t) in ways.items() if t.get(k) == v and nd]
    # Origine et orientation
    ob = by('man_made', 'obelisk')[0]
    lat0, lon0 = centroid(wpts(ob))
    ky = 111132.92 - 559.82 * math.cos(2 * math.radians(lat0)) + 1.175 * math.cos(4 * math.radians(lat0))
    kx = 111412.84 * math.cos(math.radians(lat0)) - 93.5 * math.cos(3 * math.radians(lat0))
    en = lambda ll: ((ll[1] - lon0) * kx, (ll[0] - lat0) * ky)
    named = lambda name: next(w for w, (nd, t) in ways.items() if t.get('name') == name and nd)
    fn, fs = en(centroid(wpts(named('Fontaine des Fleuves')))), en(centroid(wpts(named('Fontaine des Mers'))))
    rot = math.pi / 2 - math.atan2(fn[1] - fs[1], fn[0] - fs[0])
    cr, sr = math.cos(rot), math.sin(rot)
    def P(ll):
        e, n = en(ll); return (e * cr - n * sr, e * sr + n * cr)
    W = lambda wid: [P(nodes[i]) for i in ways[wid][0]]
    R = lambda v: round(v, 2)
    box = lambda pts: [R(min(p[0] for p in pts)), R(max(p[0] for p in pts)), R(min(p[1] for p in pts)), R(max(p[1] for p in pts))]
    near = lambda p, mx=0, my=0: abs(p[0]) <= HALF_W + mx and abs(p[1]) <= HALF_H + my

    out = {'source': '© les contributeurs d\'OpenStreetMap (ODbL)', 'origin': [round(lat0, 7), round(lon0, 7)], 'rotDeg': round(math.degrees(rot), 2)}
    out['obelisk'] = {'box': box(W(ob))}
    out['obeliskFence'] = next(box(W(w)) for w in by('barrier', 'fence') if ways[w][0][0] == ways[w][0][-1] and math.hypot(*centroid(W(w))) < 3)
    fts = []
    for name in ('Fontaine des Fleuves', 'Fontaine des Mers'):
        pts = W(named(name))[:-1]; c = centroid(pts)
        fts.append({'name': name, 'x': R(c[0]), 'y': R(c[1]), 'r': R(sum(math.hypot(p[0] - c[0], p[1] - c[1]) for p in pts) / len(pts))})
    out['fountains'] = fts
    # Aires piétonnes : terre-plein central (contient l'origine) et huit anciens fossés aux angles
    island, blocks = None, []
    for rid, (mem, t) in rels.items():
        if t.get('type') != 'multipolygon' or t.get('highway') != 'pedestrian': continue
        for ring in rings(mem, ways):
            pts = [P(nodes[i]) for i in ring[:-1]]; c = centroid(pts)
            if inside(pts, 0, 0): island = pts
            elif abs(c[0]) < 95 and abs(c[1]) < 135 and math.hypot(*c) > 40: blocks.append(pts)
    blocks.sort(key=lambda b: -math.atan2(centroid(b)[1], centroid(b)[0]))
    out['island'] = [[R(x), R(y)] for x, y in simplify(island, 0.25)]
    out['islandBox'] = box(island)
    out['blocks'] = [[[R(x), R(y)] for x, y in simplify(b, 0.25)] for b in blocks]
    # Autres aires piétonnes fermées (relevées comme surfaces) : refuges et terre-pleins entièrement dans l'emprise du jeu,
    # et grandes promenades du quai, dont le bord nord donne la bordure réelle du trottoir sud.
    areas = [[P(nodes[i]) for i in nd[:-1]] for w, (nd, t) in ways.items() if t.get('highway') == 'pedestrian' and t.get('area') == 'yes' and len(nd) > 3 and nd[0] == nd[-1]]
    areas += [[P(nodes[i]) for i in ring[:-1]] for rid, (mem, t) in rels.items() if t.get('type') == 'multipolygon' and t.get('highway') == 'pedestrian' for ring in rings(mem, ways)]
    quay = [a for a in areas if min(p[1] for p in a) < -160 and -150 < max(p[1] for p in a) < -140 and max(p[0] for p in a) - min(p[0] for p in a) > 50]
    islets = [a for a in areas if all(abs(p[0]) < 106 and abs(p[1]) < 172 for p in a) and a not in quay and not inside(a, 0, 0) and not any(inside(b, *centroid(a)) for b in blocks)]
    islets.sort(key=lambda a: (-centroid(a)[1], centroid(a)[0]))
    out['islets'] = [[[R(x), R(y)] for x, y in simplify(a, 0.2)] for a in islets]
    tops = sorted(p[1] for a in quay for p in a if p[1] > max(q[1] for q in a) - 1.5)
    # Pavillons d'angle (statues des villes)
    st = []
    for w, (nd, t) in ways.items():
        if t.get('artwork_type') == 'statue' and t.get('name') in CITIES:
            c = centroid(W(w)[:-1]); b = box(W(w)); st.append({'name': t['name'], 'x': R(c[0]), 'y': R(c[1]), 'half': R((b[1] - b[0] + b[3] - b[2]) / 4)})
    st.sort(key=lambda s: CITIES.index(s['name'])); out['pavilions'] = st
    # Balustrades (clôtures droites le long des anciens fossés)
    bal = []
    for w in by('barrier', 'fence'):
        pts = W(w)
        if ways[w][0][0] == ways[w][0][-1] or not all(abs(p[0]) < 95 and abs(p[1]) < 130 for p in pts): continue
        if math.hypot(*centroid(pts)) < 40: continue
        bal.append([R(pts[0][0]), R(pts[0][1]), R(pts[-1][0]), R(pts[-1][1])])
    out['balustrades'] = sorted(bal)
    # Chevaux de Marly, entrée des Champs-Élysées
    out['horses'] = sorted([[R(v) for v in centroid(W(w)[:-1])] for w, (nd, t) in ways.items() if t.get('name') == 'Chevaux de Marly' and nd])
    # Mobilier ponctuel
    def pts_of(pred, mx=0, my=0):
        r = [P(nodes[i]) for i, t in ntags.items() if pred(t)]
        return sorted([R(p[0]), R(p[1])] for p in r if near(p, mx, my))
    out['rostral'] = pts_of(lambda t: 'rostral' in t.get('artwork_type', ''))
    ros = out['rostral']
    out['lamps'] = [p for p in pts_of(lambda t: t.get('highway') == 'street_lamp') if all(math.hypot(p[0] - q[0], p[1] - q[1]) > 1.5 for q in ros)]
    out['benches'] = pts_of(lambda t: t.get('amenity') == 'bench')
    out['signals'] = pts_of(lambda t: t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals')
    out['trees'] = pts_of(lambda t: t.get('natural') == 'tree', 150, 110)
    # Lignes de façade au nord, rue Royale, quai et pont au sud, terrasses et jardins à l'est et à l'ouest
    north = [W(w) for w, (nd, t) in ways.items() if nd and nd[0] == nd[-1] and ('building' in t or any(m[1] == w for mem, rt in rels.values() if 'building' in rt for m in mem))]
    north = [b for b in north if min(p[1] for p in b) > 150 and max(abs(p[0]) for p in b) < 125 and (max(p[0] for p in b) - min(p[0] for p in b)) > 15]
    fac = [b for b in north if min(p[1] for p in b) < 185]
    out['north'] = {
        'facadeY': R(sorted(min(p[1] for p in b) for b in fac)[len(fac) // 2]),
        'westPalace': [R(min(p[0] for b in fac for p in b if p[0] < 0)), R(max(p[0] for b in fac for p in b if p[0] < 0))],
        'eastPalace': [R(min(p[0] for b in fac for p in b if p[0] > 0)), R(max(p[0] for b in fac for p in b if p[0] > 0))],
    }
    br = W(next(w for w, (nd, t) in ways.items() if t.get('man_made') == 'bridge' and nd))
    road = W(next(w for w, (nd, t) in ways.items() if t.get('bridge') == 'yes' and t.get('highway') == 'primary' and nd))
    out['south'] = {'bankY': R(max(p[1] for p in br)), 'farBankY': R(min(p[1] for p in br)), 'bridgeX': R(centroid(road)[0]),
                    'bridgeHalfW': R(sorted(abs(p[0] - centroid(road)[0]) for p in br)[len(br) // 2])}
    walls = [W(w) for w in by('barrier', 'retaining_wall')]
    east = [p for wl in walls for p in wl if 100 < p[0] < 125 and abs(p[1]) < 150]
    gate = [abs(p[1]) for wl in walls for p in wl if 105 < p[0] < 112 and abs(p[1]) < 40]
    out['east'] = {'terraceX': R(min(p[0] for p in east)), 'gateHalf': R(min(gate))}
    gardens = [pts for rid, (mem, t) in rels.items() if t.get('leisure') == 'garden' for ring in rings(mem, ways) for pts in [[P(nodes[i]) for i in ring]] if centroid(pts)[0] < -100]
    out['west'] = {'gardenX': R(max(p[0] for g in gardens for p in g)), 'avenueHalf': R(min(abs(p[1]) for g in gardens for p in g if p[0] > -200))}
    sq = W(next(w for w, (nd, t) in ways.items() if t.get('place') == 'square' and nd))
    out['squareBox'] = box(sq)
    # Bordures de trottoir : au sud, bord nord des promenades du quai (la voie sur berge passe en dessous, en tunnel) ;
    # à l'est, aucune surface relevée : la bordure est prise 0,9 m devant la file de candélabres du trottoir des Tuileries.
    out['kerbs'] = {'south': R(tops[len(tops) // 2]), 'east': R(min(p[0] for p in out['lamps'] if 100 < p[0] < HALF_W and abs(p[1]) < 150) - 0.9)}
    out['fountainSpacing'] = R(fts[0]['y'] - fts[1]['y'])
    # Chaussées ouvertes aux voitures (axes relevés, hors tunnels) : base des trajets de la circulation automatique (T15).
    # Depuis 2024, la moitié est de la place est piétonne : il n'y passe plus aucune voie ouverte aux voitures.
    roads = {}
    for w, (nd, t) in ways.items():
        if t.get('highway') not in MOTOR or t.get('tunnel') == 'yes' or t.get('area') == 'yes' or len(nd) < 2: continue
        pts = W(w)
        if not any(abs(p[0]) < ROAD_BOX[0] and abs(p[1]) < ROAD_BOX[1] for p in pts): continue
        lanes = int(t['lanes']) if t.get('lanes', '').isdigit() else 4
        roads[w] = {'name': t.get('name', ''), 'lanes': lanes, 'oneway': t.get('oneway') == 'yes',
                    'restricted': t.get('motor_vehicle', '') != '' or t.get('access', '') != '',
                    'pts': [[R(x), R(y)] for x, y in pts]}
    out['roads'] = dict(sorted(roads.items(), key=lambda kv: int(kv[0])))
    out['plaza'] = plaza(roads, out['kerbs'])
    return out


MOTOR = ('primary', 'primary_link', 'secondary', 'tertiary', 'residential', 'unclassified', 'service')
ROAD_BOX = (112, 176)   # emprise du jeu + marge : on garde les chemins qui la touchent, en entier
LANE_W = 3.2


def plaza(roads, kerbs):
    """Demi-place est piétonne : de la bordure est (trottoir des Tuileries) jusqu'au bord est des chaussées ouvertes à la
    circulation générale, entre la bordure sud et le bord sud de la voie de desserte nord (accès réservé vers la rue de
    Rivoli). Le bord ouest est calculé ligne par ligne : chaque axe est épaissi de sa demi-largeur (voies × LANE_W / 2)."""
    general = [r for r in roads.values() if not r['restricted']]
    north = min(p[1] for r in roads.values() if r['restricted'] and r['name'] == 'Place de la Concorde' for p in r['pts'] if p[0] > 0) - 6.0
    south, east = kerbs['south'], kerbs['east']
    samples = []
    for r in general:
        hw = r['lanes'] * LANE_W / 2
        for (x1, y1), (x2, y2) in zip(r['pts'], r['pts'][1:]):
            n = max(1, int(math.hypot(x2 - x1, y2 - y1) / 0.25))
            samples += [(x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n, hw) for k in range(n + 1)]
    edge = []
    y = south
    while y <= north + 1e-6:
        xs = [px + math.sqrt(hw * hw - (py - y) ** 2) for px, py, hw in samples if abs(py - y) < hw and px < 60]
        edge.append((max(xs), y)); y += 0.5
    ring = [(east, south), (east, north)] + edge[::-1]
    return [[round(x, 2), round(y, 2)] for x, y in simplify(ring, 0.3)]


def write_ts(d, path):
    L = ['// GÉNÉRÉ par tools/map/extract.py à partir d\'OpenStreetMap — ne pas modifier à la main.',
         '// Données © les contributeurs d\'OpenStreetMap, licence ODbL (https://www.openstreetmap.org/copyright).',
         '// Repère : mètres, origine = obélisque, y = grand axe de la place vers la rue Royale, x = vers les Tuileries.',
         '// Ce repère est tourné de ROT_DEG degrés par rapport au nord géographique.', '']
    J = lambda v: json.dumps(v, separators=(',', ':'), ensure_ascii=False)
    L.append(f'export const ROT_DEG = {d["rotDeg"]};')
    L.append(f'export const OSM_ISLAND: [number, number][] = {J(d["island"])};')
    L.append(f'export const OSM_BLOCKS: [number, number][][] = {J(d["blocks"])};')
    L.append(f'export const OSM_ISLETS: [number, number][][] = {J(d["islets"])};   // refuges et terre-pleins secondaires')
    L.append(f'export const OSM_FOUNTAINS: [number, number, number][] = {J([[f["x"], f["y"], f["r"]] for f in d["fountains"]])};   // x, y, rayon du bassin')
    L.append(f'export const OSM_PAVILIONS: [number, number][] = {J([[p["x"], p["y"]] for p in d["pavilions"]])};   // {", ".join(p["name"] for p in d["pavilions"])}')
    L.append(f'export const OSM_BALUSTRADES: [number, number, number, number][] = {J(d["balustrades"])};   // x0, y0, x1, y1')
    L.append(f'export const OSM_ROSTRAL: [number, number][] = {J(d["rostral"])};')
    L.append(f'export const OSM_LAMPS: [number, number][] = {J(d["lamps"])};')
    L.append(f'export const OSM_BENCHES: [number, number][] = {J(d["benches"])};')
    L.append(f'export const OSM_SIGNALS: [number, number][] = {J(d["signals"])};')
    L.append(f'export const OSM_HORSES: [number, number][] = {J(d["horses"])};')
    L.append(f'export const OSM_TREES: [number, number][] = {J([[round(x, 1), round(y, 1)] for x, y in d["trees"]])};')
    L.append(f'export const OSM_REF = {J({k: d[k] for k in ("obelisk", "obeliskFence", "islandBox", "squareBox", "north", "south", "east", "west", "kerbs")})};')
    L.append('// Axes des chaussées ouvertes aux voitures, par identifiant de chemin OSM (sens de saisie ; voies : 4 si non renseigné ;')
    L.append('// restricted : accès réservé, riverains ou ayants droit).')
    L.append(f'export const OSM_ROADS: Record<string, {{ name: string; lanes: number; oneway: boolean; restricted: boolean; pts: [number, number][] }}> = {J(d["roads"])};')
    L.append(f'export const OSM_PLAZA: [number, number][] = {J(d["plaza"])};   // demi-place est piétonne (depuis 2024)')
    open(path, 'w', encoding='utf-8').write('\n'.join(L) + '\n')


def preview(d, path):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import Polygon, Circle
    fig, ax = plt.subplots(figsize=(9, 13))
    ax.add_patch(Polygon(d['plaza'], fc='#cfd3d6', ec='#789', lw=0.6))
    for r in d['roads'].values(): ax.plot([p[0] for p in r['pts']], [p[1] for p in r['pts']], c='#c60' if r['restricted'] else '#e33', lw=1)
    ax.add_patch(Polygon(d['island'], fc='#e4d3ae', ec='k', lw=0.6))
    for b in d['blocks']: ax.add_patch(Polygon(b, fc='#d9c8a4', ec='k', lw=0.6))
    for b in d['islets']: ax.add_patch(Polygon(b, fc='#d9c8a4', ec='k', lw=0.6))
    for f in d['fountains']: ax.add_patch(Circle((f['x'], f['y']), f['r'], fc='#6aa'))
    for p in d['pavilions']: ax.plot(p['x'], p['y'], 's', c='#a53', ms=6); ax.annotate(p['name'], (p['x'], p['y']), fontsize=6)
    for x0, y0, x1, y1 in d['balustrades']: ax.plot([x0, x1], [y0, y1], c='#555', lw=2)
    for k, c, m, s in (('trees', '#4a4', '.', 3), ('lamps', '#f90', '.', 4), ('rostral', '#c00', '^', 5), ('benches', '#06c', '_', 4), ('signals', '#000', 'x', 4), ('horses', '#909', 'D', 5)):
        if d[k]: ax.plot([p[0] for p in d[k]], [p[1] for p in d[k]], m, c=c, ms=s, ls='', label=f'{k} ({len(d[k])})')
    n, s = d['north'], d['south']
    for a, b in (n['westPalace'], n['eastPalace']): ax.plot([a, b], [n['facadeY']] * 2, c='#840', lw=3)
    ax.axhline(s['bankY'], c='#36c', lw=1); ax.plot([s['bridgeX'] - s['bridgeHalfW']] * 2, [s['bankY'], s['bankY'] - 40], c='#36c'); ax.plot([s['bridgeX'] + s['bridgeHalfW']] * 2, [s['bankY'], s['bankY'] - 40], c='#36c')
    ax.axvline(d['east']['terraceX'], c='#840', lw=1); ax.axvline(d['west']['gardenX'], c='#480', lw=1)
    ax.plot([-HALF_W, HALF_W, HALF_W, -HALF_W, -HALF_W], [-HALF_H, -HALF_H, HALF_H, HALF_H, -HALF_H], 'k--', lw=0.5)
    ax.set_aspect('equal'); ax.set_xlim(-270, 270); ax.set_ylim(-290, 290); ax.grid(lw=0.3); ax.legend(fontsize=7, loc='lower right')
    ax.set_title('Place de la Concorde — repère du jeu (m). © les contributeurs d\'OpenStreetMap')
    fig.savefig(path, dpi=110, bbox_inches='tight')


if __name__ == '__main__':
    if '--fetch' in sys.argv:
        os.makedirs(os.path.dirname(SRC), exist_ok=True)
        urllib.request.urlretrieve(URL, SRC); print('téléchargé :', SRC, os.path.getsize(SRC), 'octets'); sys.exit(0)
    d = extract(SRC)
    json.dump(d, open(os.path.join(HERE, 'concorde.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    write_ts(d, os.path.join(HERE, '..', '..', 'shared', 'map-data.ts'))
    if '--preview' in sys.argv: preview(d, os.path.join(HERE, 'preview.png'))
    print({k: (len(v) if isinstance(v, (list, dict)) else v) for k, v in d.items() if k not in ('island', 'blocks')})
