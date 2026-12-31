#!/usr/bin/env python3
"""Zones au-delà de la place (T190) : extraction hors ligne depuis OpenStreetMap, une zone par commande.

  python3 zones.py royale --fetch      # télécharge tools/map/data/royale.osm (brut, jamais versionné)
  python3 zones.py royale              # écrit client/public/zones/royale-v3.txt et affiche le relevé du catalogue
                                       # (numpy et pillow avec WebP : pip install numpy pillow)

Repère : celui de la place (tools/map/concorde.json : origine = obélisque, y vers la rue Royale). Le paquet
contient tout ce qu'une zone apporte hors de la page : aire de jeu, solides, trottoirs, emplacements de vie,
textures, matériaux dérivés de ceux de la place et maillages cuits (zones_outils.py, zones_royale.py), que la
page ne fait que décoder (client/src/zones/). Format : docs/domaines/zones.md.

Données : © les contributeurs d'OpenStreetMap, licence ODbL. Seuls des nombres et l'étiquette « building » sont lus.
La place de la Madeleine lit l'extrait de la rue Royale (`releve_de`, T556).
Les murs de la rue lus ici sont aussi ceux du lointain de la place (ROYALE_MURS, fiche de la rue Royale) : la commande
les affiche, à recopier si le relevé change. La place de la Madeleine et l'église suivent les volumes que le
lointain dessine déjà (client/src/lointain.ts), pas le relevé.
"""
import base64, json, math, os, struct, sys, urllib.request, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import extract as E  # noqa: E402  (chargement de l'extrait, anneaux)

sys.path.insert(0, os.path.join(HERE, '..', 'lieux', 'commun'))
import fiches as F  # noqa: E402  (les fiches des lieux : version, relevé, catalogue)

# --- constantes de la place, lues dans shared/world.ts et client/src/lointain.ts (ne pas les changer ici seulement) ---
BORD_PLACE = 172.0          # WORLD.halfH
RECOUVRE = 3.0              # une boîte étroite avance d'autant dans sa voisine plus large (plus de deux rayons de voiture)
FOND_RUE = 12.0             # profondeur jouable dans les rues transversales, jusqu'à leur fermeture


def projection():
    c = json.load(open(os.path.join(HERE, 'concorde.json'), encoding='utf-8'))
    lat0, lon0 = c['origin']; rot = math.radians(c['rotDeg'])
    ky = 111132.92 - 559.82 * math.cos(2 * math.radians(lat0)) + 1.175 * math.cos(4 * math.radians(lat0))
    kx = 111412.84 * math.cos(math.radians(lat0)) - 93.5 * math.cos(3 * math.radians(lat0))
    cr, sr = math.cos(rot), math.sin(rot)
    def P(ll):
        e, n = (ll[1] - lon0) * kx, (ll[0] - lat0) * ky
        return (e * cr - n * sr, e * sr + n * cr)
    return P


def batiments(src, P):
    nodes, _, ways, rels = E.load(src)
    out = []
    for nd, t in ways.values():
        if 'building' in t and len(nd) > 3: out.append([P(nodes[i]) for i in nd])
    for mem, t in rels.values():
        if 'building' in t:
            for ring in E.rings(mem, ways): out.append([P(nodes[i]) for i in ring])
    return out


def aire_poly(p):
    return abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2


def murs_rue(bats, y0, y1):
    """Par côté, les tronçons [ya, yb, x] du front bâti le long de l'axe (x = 0) : balayage tous les 0,5 m."""
    res = {}
    for s in (-1, 1):
        front = []
        y = y0
        while y <= y1:
            best = None
            for p in bats:
                if aire_poly(p) < 60: continue
                for i in range(len(p)):
                    (xa, ya), (xb, yb) = p[i], p[i - 1]
                    if (ya > y) != (yb > y):
                        x = xa + (y - ya) * (xb - xa) / (yb - ya)
                        if 5 < s * x < 40 and (best is None or s * x < best): best = s * x
            front.append((y, best)); y += 0.5
        runs, cur = [], None
        for y, x in front:
            if x is None or (cur and abs(x - cur[2] / cur[3]) > 1.2):
                if cur: runs.append(cur)
                cur = None
                if x is None: continue
            if cur is None: cur = [y, y, 0.0, 0]
            cur[1] = y; cur[2] += x; cur[3] += 1
        if cur: runs.append(cur)
        # un tronçon de moins de 6 m est un décrochement : écarté, le balayage des coupes le rattache à son voisin
        res[s] = [[round(a, 1), round(b, 1), round(s * sx / n, 1)] for a, b, sx, n in runs if b - a >= 6]
    return res


def royale(src, P, nom='royale'):
    """Relevé de la rue (murs, carrefour, fin du bâti) → aire de jeu ; l'aspect est cuit par zones_royale.py (T191), partagé entre la rue et
    la place de la Madeleine par zones_madeleine.py (T556)."""
    import zones_madeleine as M, zones_royale as R
    bats = batiments(src, P)
    murs = murs_rue(bats, 176, 462)
    w, e = murs[-1], murs[1]
    fin = round(min(w[-1][1], e[-1][1]), 1)                         # fin du bâti : la place commence
    trous = [(a[1], b[0]) for a, b in zip(w, w[1:]) if b[0] - a[1] > 6]
    trous_e = [(a[1], b[0]) for a, b in zip(e, e[1:]) if b[0] - a[1] > 6]
    assert len(trous) == 1 and len(trous_e) == 1, (w, e)            # une seule rue transversale : Saint-Honoré
    t0, t1 = max(trous[0][0], trous_e[0][0]), min(trous[0][1], trous_e[0][1])
    def front(runs, y):
        # le front à l'ordonnée y ; dans un décrochement écarté, celui du tronçon le plus proche
        return min(runs, key=lambda r: 0 if r[0] <= y <= r[1] else min(abs(y - r[0]), abs(y - r[1])))[2]
    coupes = sorted({BORD_PLACE, t0, t1, fin} | {r[0] for r in w + e if BORD_PLACE + 8 < r[0] < fin and not t0 - 1 < r[0] < t1 + 1})
    brut = []
    for ya, yb in zip(coupes, coupes[1:]):
        ym = (ya + yb) / 2
        if t0 - 0.1 <= ym <= t1 + 0.1: brut.append([front(w, t0 - 2) - FOND_RUE, ya, front(e, t0 - 2) + FOND_RUE, yb])   # carrefour
        else: brut.append([front(w, ym), ya, front(e, ym), yb])
    brut.append([-R.PLACE_X[0], fin, R.PLACE_X[1], R.PY])                # place de la Madeleine : d'un front bâti à l'autre (T260)
    # recouvrement : une boîte contenue en largeur dans sa voisine y avance de RECOUVRE (jamais l'inverse : elle entrerait dans le bâti)
    aire = [b[:] for b in brut]
    for i, b in enumerate(brut):
        if i == 0: aire[i][1] -= RECOUVRE                           # vers la place, plus large
        if i > 0 and brut[i - 1][0] <= b[0] and b[2] <= brut[i - 1][2]: aire[i][1] -= RECOUVRE
        if i + 1 < len(brut) and brut[i + 1][0] <= b[0] and b[2] <= brut[i + 1][2]: aire[i][3] += RECOUVRE
    y = M.PORTE_Y; aire = [[a, b, c, min(d, y)] for a, b, c, d in aire if b < y] if nom == 'royale' else [[a, max(b, y - M.RECOUVRE), c, d] for a, b, c, d in aire if d > y]
    boites = [[round((a + c) / 2, 2), round((b + d) / 2, 2), round((c - a) / 2, 2), round((d - b) / 2, 2)] for a, b, c, d in aire]
    y1 = coupes[1]
    S = dict(y1=y1, t0=t0, t1=t1, fin=fin, sw=-front(w, t0 - 2), se=front(e, t0 - 2), nw=-front(w, fin - 2), ne=front(e, fin - 2))
    solides, trott, mailles, textures, mats, mobilier, inst = M.partager(nom, R.construire(S))
    boites += [list(b) for b in F.fiches()[nom]['catalogue']['aire'][len(boites):]]                                  # T709 : les boîtes de plus, écrites dans la fiche (le coin de la rue de Sèze)
    sim = {'aire': boites, 'solides': solides, 'trottoirs': trott}
    vie = {'gens': [], 'garees': [], 'mobilier': mobilier}
    for cle, places in (('velos', R.VELOS), ('scooters', R.SCOOTERS)):
        if ici := [v for v in places if (v[1] < M.PORTE_Y) == (nom == 'royale')]: vie[cle] = ici
    return sim, vie, mailles, textures, mats, {'ouest': w, 'est': e, 'carrefour': [t0, t1], 'fin': fin}, inst


def madeleine(src, P): return royale(src, P, 'madeleine')


def tuileries(src, P):
    """Jardin des Tuileries (T192) : tout vient du relevé de releves.py et de zones_tuileries.py."""
    import zones_tuileries as J
    sim, vie, mailles, textures, mats, inst, comptes = J.construire(J.charger())
    return sim, vie, mailles, textures, mats, comptes, inst


def paquet(nom, version, sim, vie, mailles, textures, mats, inst=(), plus=None):
    """ZON1 : « ZON1 », longueur du JSON (u32), JSON UTF-8 bourré à 4 octets, tableaux binaires ; le tout en zlib, précédé de sa
    taille décodée (u32) ; base64 (l'hôte de l'artefact refuse les fichiers binaires, comme pour tex/). Version 2 du contenu
    (T191) : attributs de sommet libres par maillage, textures (brutes ou images) et matériaux dérivés de ceux de la place.
    T192 : `inst`, des copies instanciées (cinq flottants par pose : x, hauteur, -y, rotation, échelle) d'un modèle de la place ou
    d'un maillage du paquet marqué `modele`, qui n'est alors jamais dessiné seul. T741 : `plus`, d'autres champs du JSON."""
    binaire, decr, dtex = b'', [], []
    def bloc(fmt, vals, c=0):
        """`c` (T271) : octets rangés en `c` plans (remis par `entrelacer`, paquet.ts) : un maillage se comprime bien mieux ainsi."""
        nonlocal binaire
        o = len(binaire); v = struct.pack('<%d%s' % (len(vals), fmt), *vals); binaire += b''.join(v[k::c] for k in range(c)) if c else v; binaire += b'\0' * (-len(binaire) % 4)
        return [o, len(vals)]
    def octets(data):
        nonlocal binaire
        o = len(binaire); binaire += data; binaire += b'\0' * (-len(binaire) % 4)
        return [o, len(data)]
    for d in mailles:
        m = d['m']; nv = m.n(); pl = bool(d.get('plans'))
        decr.append({'nom': d['nom'], 'mat': d['mat'], 'att': {n: bloc('f', m.a[n], 4 * t if pl else 0) + [t] for n, t in m.attrs.items()},
                     'idx': bloc('H' if nv < 65536 else 'I', m.idx, (2 if nv < 65536 else 4) if pl else 0), 'u32': nv >= 65536, 'tri': m.tri(), 'ombre': d.get('ombre', 0), 'ordre': d.get('ordre', 0)})
        if d.get('modele'): decr[-1]['modele'] = True
        if pl: decr[-1]['plans'] = 1
        if d.get('coupes'): decr[-1]['coupes'] = d['coupes']                      # T854 : bouts rangés à la fin des indices, que le moteur ôte (`limite.rendre`)
        if d.get('haut'): decr[-1]['haut'] = d['haut']                            # T1283 : selon la hauteur de la caméra (client/src/zones/hauteur.ts)
        if d.get('portee'): decr[-1]['portee'] = d['portee']                      # T283 : n'est plus dessiné au-delà (m du joueur à sa boîte)
    for t in textures:
        if not (t['l'] > 0 and t['h'] > 0 and len(t['data'])): raise SystemExit('%s : texture vide : %s (%d × %d)' % (nom, t['nom'], t['l'], t['h']))      # T706 : une feuille coupée à côté de sa voisine donnait un sol bleu, sans rien dire
        dtex.append({'nom': t['nom'], 'l': t['l'], 'h': t['h'], 'c': t['c'], 'o': octets(b''.join(t['data'][k::t['c']] for k in range(t['c'])) if t.get('plans') else t['data']), 'rep': t.get('rep', 0), 'aniso': t.get('aniso', 1), 'srgb': t.get('srgb', 0), 'type': t.get('type', '')})
        if t.get('plans'): dtex[-1]['plans'] = 1                                   # T271 : canaux rangés l'un après l'autre (un quart de moins une fois comprimé)
    doc = {'v': 2, 'nom': nom, 'version': version, 'source': "© les contributeurs d'OpenStreetMap (ODbL)", 'sim': sim, 'vie': vie, 'tex': dtex, 'mats': mats, 'mailles': decr, **(plus or {})}
    dinst = []
    for i in inst:
        e = {'nom': i['nom'], 'modele': i['modele'], 'poses': bloc('f', i['poses'])}
        if i.get('mat'): e['mat'] = i['mat']
        if i.get('ombre'): e['ombre'] = 1
        if i.get('niveaux'): e['niveaux'] = i['niveaux']
        if i.get('teinte'): e['teinte'] = i['teinte']                       # T282 : teinte du dessous du houppier et du bois
        if i.get('tons'): e['tons'] = i['tons']                              # T283 : clarté tirée par copie, de tant à tant
        if i.get('large'): e['large'] = i['large']                         # T271 : arbres élancés (largeur / échelle)
        if i.get('haut'): e['haut'] = i['haut']                            # T1283 : comme pour un maillage
        if i.get('penche'): e['penche'] = i['penche']                      # T825 : inclinaison la plus forte des arbres du lot (m par m de haut)
        dinst.append(e)
    if dinst: doc['inst'] = dinst
    j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8'); j += b' ' * (-len(j) % 4)
    brut = b'ZON1' + struct.pack('<I', len(j)) + j + binaire
    return base64.b64encode(struct.pack('<I', len(brut)) + zlib.compress(brut, 9)), len(brut)


def main():
    nom = next((a for a in sys.argv[1:] if not a.startswith('-')), None)
    zones = F.fiches()
    if nom not in zones: sys.exit('usage : zones.py <%s> [--fetch]' % '|'.join(zones))
    z = zones[nom]['paquet']; src = os.path.join(HERE, 'data', z.get('releve_de', nom) + '.osm')
    if '--fetch' in sys.argv and 'osm_bbox' not in z: sys.exit('relevé de cette zone : python3 tools/map/releves.py %s --dossier tools/map/data --fetch' % nom)
    if '--fetch' in sys.argv:
        os.makedirs(os.path.dirname(src), exist_ok=True)
        req = urllib.request.Request('https://www.openstreetmap.org/api/0.6/map?bbox=' + z['osm_bbox'], headers={'User-Agent': 'map-extract/1.0'})
        open(src, 'wb').write(urllib.request.urlopen(req, timeout=120).read()); print('téléchargé :', src); return
    # un lieu sans construction à lui (brouillon de `lieu.py --nouveau`) ne passe que par la bibliothèque commune
    if nom not in globals():
        if 'repere' in z.get('style', {}):                                        # T385 : lieu dessiné dans son repère tourné
            import zones_outils; from repere import RepereLieu
            zones_outils.tourner_soleil(RepereLieu(*z['style']['repere']).a)
            if 'rasant' in z['style']: zones_outils.raser(z['style']['rasant'])       # T602 : rue dans l'axe du soleil
        import importlib; module = importlib.import_module(z.get('constructeur', 'brouillon'))   # `brouillon`, ou `croisee` (T387)
        globals()[nom] = lambda s, P: module.construire(nom, zones[nom])
    sim, vie, mailles, textures, mats, releve, *reste = globals()[nom](src, projection())
    inst = reste[0] if reste else []
    from pignons import degager
    print('pignons nus ôtés devant une façade : %.0f m²' % degager(nom, mailles, mats))
    sol = F.relief(nom, zones[nom])
    if sol: sim['relief'] = sol                                                    # T1241 (B1645) : sans la clé, le paquet ne change pas d'un octet
    b64, brut = paquet(nom, z['version'], sim, vie, mailles, textures, mats, inst)
    os.makedirs(F.SORTIE, exist_ok=True); dest = os.path.join(F.SORTIE, F.nom_paquet(nom, zones[nom]))
    F.ecrire(dest, b64); F.empreinte(nom, zones[nom])
    gpu = sum(t['l'] * t['h'] * (t['c'] or 4) * 4 / 3 for t in textures)
    print('écrit : %s (%d octets, %d décodés, %d maillages, %d triangles, textures %.1f Mo en mémoire graphique)' % (os.path.normpath(dest), len(b64), brut, len(mailles), sum(d['m'].tri() for d in mailles), gpu / 1048576))
    for d in mailles: print('  %-18s %-12s %6d triangles%s' % (d['nom'], d['mat'], d['m'].tri(), ' (modèle)' if d.get('modele') else ''))
    par = {d['nom']: d['m'].tri() for d in mailles}
    for i in inst: print('  instances %-18s %-12s %5d × %d triangles' % (i['nom'], i['modele'], len(i['poses']) // 5, par.get(i['modele'], 0)))
    if inst: print('  triangles du paquet, instances comprises : %d' % (sum(d['m'].tri() for d in mailles if not d.get('modele')) + sum(len(i['poses']) // 5 * par.get(i['modele'], 0) for i in inst)))
    for t in textures: print('  texture %-10s %4d × %4d, %d octets dans le paquet' % (t['nom'], t['l'], t['h'], len(t['data'])))
    print('relevé (à recopier dans la fiche si changé) :', json.dumps(releve))
    print('aire :', json.dumps(sim['aire']))
    print('solides :', len(sim['solides']), '; trottoirs :', len(sim['trottoirs']))


if __name__ == '__main__':
    main()
