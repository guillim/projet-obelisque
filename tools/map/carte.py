#!/usr/bin/env python3
"""T471 : le fond de la carte du joueur (Paris en gris) → client/src/jeu/carte-data.ts.

  python3 tools/map/carte.py --fetch    # télécharge les relevés dans tools/map/data/carte/ (hors de Git)
  python3 tools/map/carte.py            # simplifie, encode et écrit

Seul le fond vient d'ici. Les lieux jouables, leurs noms et leurs repères sont lus par la carte dans le catalogue
(shared/zones.ts) : un lieu ajouté s'y dessine sans relancer cet outil ; le relancer ne fait qu'étendre les pâtés de
maisons gris autour de lui.

Données : contour de Paris, jardin du Luxembourg et jardin des Plantes © les contributeurs d'OpenStreetMap (ODbL) ; voies,
voies d'eau, espaces verts et îlots : Ville de Paris, opendata.paris.fr (ODbL). Lues comme des nombres et des noms.

Repère : mètres autour de l'obélisque, x vers l'est, y vers le nord VRAI (le jeu, lui, est tourné de ROT_DEG).
"""
import glob, gzip, json, math, os, subprocess, sys, unicodedata

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.join(ICI, '..', '..')
DOSSIER = os.path.join(ICI, 'data', 'carte')
SORTIE = os.path.join(RACINE, 'client', 'src', 'jeu', 'carte-data.ts')
VILLE = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/%s/exports/geojson'
JARDIN = 'https://nominatim.openstreetmap.org/search?format=geojson&polygon_geojson=1&limit=1&q=%s'
SOURCES = {
    'contour.json': 'https://api.openstreetmap.org/api/0.6/relation/7444/full.json',
    'voie.json': VILLE % 'voie', 'eau.json': VILLE % 'plan-de-voirie-voies-deau', 'verts.json': VILLE % 'espaces_verts',
    'ilots.json': VILLE % 'plan-de-voirie-emprises-ilots-prives',
    'luxembourg.json': JARDIN % 'Jardin+du+Luxembourg,+Paris', 'plantes.json': JARDIN % 'Jardin+des+Plantes,+Paris',
}
# Les voies qui aident à se repérer à l'échelle de la ville (libellé court de la Ville, sans accents)
GRANDES = """AVENUE DES CHAMPS ELYSEES|AVENUE DE LA GRANDE ARMEE|AVENUE FOCH|AVENUE KLEBER|AVENUE D'IENA|AVENUE MARCEAU|AVENUE VICTOR HUGO
AVENUE GEORGE V|AVENUE MONTAIGNE|AVENUE DE FRIEDLAND|AVENUE HOCHE|AVENUE DE WAGRAM|AVENUE MAC MAHON|AVENUE DE L'OPERA|RUE DE RIVOLI
RUE SAINT ANTOINE|BOULEVARD HAUSSMANN|BOULEVARD MALESHERBES|BOULEVARD DE LA MADELEINE|BOULEVARD DES CAPUCINES|BOULEVARD DES ITALIENS
BOULEVARD MONTMARTRE|BOULEVARD POISSONNIERE|BOULEVARD DE BONNE NOUVELLE|BOULEVARD SAINT DENIS|BOULEVARD SAINT MARTIN
BOULEVARD DU TEMPLE|BOULEVARD DES FILLES DU CALVAIRE|BOULEVARD BEAUMARCHAIS|BOULEVARD DE SEBASTOPOL|BOULEVARD DE STRASBOURG
BOULEVARD DU PALAIS|BOULEVARD SAINT MICHEL|BOULEVARD SAINT GERMAIN|BOULEVARD RASPAIL|BOULEVARD DU MONTPARNASSE|BOULEVARD DES INVALIDES
BOULEVARD DE PORT ROYAL|BOULEVARD ARAGO|BOULEVARD SAINT MARCEL|BOULEVARD DE L'HOPITAL|BOULEVARD AUGUSTE BLANQUI|BOULEVARD SAINT JACQUES
BOULEVARD VINCENT AURIOL|BOULEVARD DE BERCY|BOULEVARD DE REUILLY|BOULEVARD DE PICPUS|BOULEVARD DE CHARONNE|BOULEVARD DE MENILMONTANT
BOULEVARD DE BELLEVILLE|BOULEVARD DE LA VILLETTE|BOULEVARD DE LA CHAPELLE|BOULEVARD MARGUERITE DE ROCHECHOUART|BOULEVARD DE CLICHY
BOULEVARD DES BATIGNOLLES|BOULEVARD DE COURCELLES|BOULEVARD PASTEUR|BOULEVARD GARIBALDI|BOULEVARD DE GRENELLE|BOULEVARD EDGAR QUINET
BOULEVARD DE VAUGIRARD|AVENUE DU MAINE|AVENUE DU GENERAL LECLERC|AVENUE D'ITALIE|AVENUE DE CHOISY|AVENUE D'IVRY|AVENUE DES GOBELINS
AVENUE DAUMESNIL|RUE DU FAUBOURG SAINT ANTOINE|BOULEVARD DIDEROT|COURS DE VINCENNES|BOULEVARD VOLTAIRE|AVENUE DE LA REPUBLIQUE
AVENUE GAMBETTA|AVENUE PARMENTIER|BOULEVARD RICHARD LENOIR|BOULEVARD JULES FERRY|AVENUE JEAN JAURES|AVENUE DE FLANDRE
AVENUE SIMON BOLIVAR|RUE LA FAYETTE|BOULEVARD DE MAGENTA|BOULEVARD BARBES|BOULEVARD ORNANO|AVENUE DE CLICHY|AVENUE DE SAINT OUEN
AVENUE DE VILLIERS|BOULEVARD PEREIRE|RUE DE VAUGIRARD|RUE DE LA CONVENTION|AVENUE EMILE ZOLA|RUE LECOURBE|AVENUE DE SUFFREN
AVENUE DE LA BOURDONNAIS|AVENUE BOSQUET|AVENUE RAPP|AVENUE DE LA MOTTE PICQUET|AVENUE DE BRETEUIL|AVENUE DE VERSAILLES|AVENUE MOZART
AVENUE HENRI MARTIN|AVENUE GEORGES MANDEL|AVENUE DU PRESIDENT KENNEDY|RUE DE RENNES|RUE DE TOLBIAC|RUE D'ALESIA|RUE DE CRIMEE
RUE DES PYRENEES|RUE DE BELLEVILLE|RUE DU FAUBOURG SAINT HONORE|RUE ROYALE|RUE DE CASTIGLIONE|RUE DE LA PAIX|AVENUE DE MARIGNY
AVENUE FRANKLIN D. ROOSEVELT|AVENUE WINSTON CHURCHILL|QUAI DES TUILERIES|QUAI D'ORSAY|COURS LA REINE|COURS ALBERT IER|AVENUE DE NEW YORK
RUE D'AMSTERDAM|RUE DE ROME|RUE SAINT LAZARE|RUE DE CHATEAUDUN|RUE DE MAUBEUGE|BOULEVARD LEFEBVRE|BOULEVARD BRUNE|BOULEVARD JOURDAN
BOULEVARD KELLERMANN|BOULEVARD MASSENA|BOULEVARD PONIATOWSKI|BOULEVARD SOULT|BOULEVARD DAVOUT|BOULEVARD MORTIER|BOULEVARD SERURIER
BOULEVARD MACDONALD|BOULEVARD NEY|BOULEVARD BESSIERES|BOULEVARD BERTHIER|BOULEVARD GOUVION SAINT CYR|BOULEVARD LANNES|BOULEVARD SUCHET
BOULEVARD EXELMANS|BOULEVARD VICTOR|BOULEVARD MURAT|PONT DE LA CONCORDE|PONT ALEXANDRE III|PONT DES INVALIDES|PONT ROYAL|PONT NEUF
PONT DE L'ALMA|PONT D'IENA|PONT D'AUSTERLITZ|PONT DE BERCY|PONT DU CARROUSEL""".replace('\n', '|').split('|')
# Repères gris : nom affiché, et d'où vient sa position (voie, espace vert ou jardin relevé)
REPERES = [('La Seine', 'voie', 'PONT DES INVALIDES'), ('La Seine', 'voie', 'PONT DE BERCY'), ('Arc de Triomphe', 'voie', 'PLACE CHARLES DE GAULLE'), ('Bastille', 'voie', 'PLACE DE LA BASTILLE'), ('République', 'voie', 'PLACE DE LA REPUBLIQUE'),
           ('Montmartre', 'voie', 'PARVIS DU SACRE COEUR'), ('Nation', 'voie', 'PLACE DE LA NATION'), ("Place d'Italie", 'voie', "PLACE D'ITALIE"),
           ('Notre-Dame', 'voie', 'PARVIS NOTRE DAME PLACE JEAN PAUL II'), ('Opéra', 'voie', "PLACE DE L'OPERA"), ('Louvre', 'voie', 'PLACE DU CARROUSEL'), ('Montparnasse', 'voie', 'PLACE DU 18 JUIN 1940'),
           ('Champ-de-Mars', 'vert', 'JARDIN DU CHAMP DE MARS'), ('Bois de Boulogne', 'vert', 'BOIS DE BOULOGNE'), ('Bois de Vincennes', 'vert', 'BOIS DE VINCENNES'),
           ('Champs-Élysées', 'voie', 'AVENUE DES CHAMPS ELYSEES'), ('Buttes-Chaumont', 'vert', 'PARC DES BUTTES CHAUMONT'), ('Père-Lachaise', 'vert', "CIMETIERE DE L'EST PARISIEN"), 
           ('Invalides', 'vert', 'ESPLANADE DES INVALIDES'), ('Luxembourg', 'jardin', 'luxembourg.json')]
AVEC_VERTS = 75000          # m² : espaces verts dessinés dans toute la ville
MARGE = 300                 # m : pâtés de maisons fins autour des lieux du catalogue
FORMAT = 2.17               # largeur sur hauteur d'un grand iPhone : à l'ouverture, les pâtés (plus grossiers) couvrent tout le cadre
# ni guillemet simple ni signe qui gêne une page ; pas d'arobase : test/docs.mjs y lirait une adresse
SURS = [chr(c) for c in range(33, 127) if chr(c) not in "@$<>\\`&'"][:86]


def telecharger():
    os.makedirs(DOSSIER, exist_ok=True)
    for nom, url in SOURCES.items():
        f = os.path.join(DOSSIER, nom)
        subprocess.run(['curl', '-sSf', '-m', '400', '-A', 'outil-carte/1.0', '-o', f, url], check=True)
        print(nom, os.path.getsize(f))


def lire(nom):
    b = open(os.path.join(DOSSIER, nom), 'rb').read()
    return json.loads(gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b)


def repere():
    r = json.load(open(os.path.join(ICI, 'concorde.json')))
    la, lo = r['origin']; a = math.radians(la)
    ky = 111132.92 - 559.82 * math.cos(2 * a) + 1.175 * math.cos(4 * a); kx = 111412.84 * math.cos(a) - 93.5 * math.cos(3 * a)
    return (lambda p: ((p[0] - lo) * kx, (p[1] - la) * ky)), math.radians(r['rotDeg'])


def simplifier(p, tol):
    """Douglas-Peucker, sans récursion."""
    if len(p) < 3: return p
    garde = [False] * len(p); garde[0] = garde[-1] = True; pile = [(0, len(p) - 1)]
    while pile:
        i, j = pile.pop(); (ax, ay), (bx, by) = p[i], p[j]; dx, dy = bx - ax, by - ay; l = math.hypot(dx, dy); dm, k = tol, -1
        for m in range(i + 1, j):
            d = abs((p[m][0] - ax) * dy - (p[m][1] - ay) * dx) / l if l > 1e-6 else math.hypot(p[m][0] - ax, p[m][1] - ay)
            if d > dm: dm, k = d, m
        if k > 0: garde[k] = True; pile += [(i, k), (k, j)]
    return [q for q, g in zip(p, garde) if g]


def anneau(p, tol):
    """Un anneau fermé est coupé à son point le plus éloigné du premier, sinon Douglas-Peucker l'écrase."""
    if p[0] == p[-1]: p = p[:-1]
    k = max(range(len(p)), key=lambda i: math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]))
    return simplifier(p[:k + 1], tol)[:-1] + simplifier(p[k:] + p[:1], tol)[:-1]


def chainer(lignes, colle=1.5):
    """Bouts d'une même voie mis bout à bout."""
    l = [list(x) for x in lignes if len(x) > 1]; pres = lambda a, b: math.hypot(a[0] - b[0], a[1] - b[1]) < colle
    i = 0
    while i < len(l):
        j = i + 1
        while j < len(l):
            a, b = l[i], l[j]
            if pres(a[-1], b[0]): l[i] = a + b[1:]
            elif pres(a[-1], b[-1]): l[i] = a + b[-2::-1]
            elif pres(a[0], b[-1]): l[i] = b + a[1:]
            elif pres(a[0], b[0]): l[i] = b[::-1] + a[1:]
            else: j += 1; continue
            l.pop(j); j = i + 1
        i += 1
    return l


def polygones(g):
    return [] if not g else [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []


def aire(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def encoder(formes, pas):
    """Formes en un texte : par forme son nombre de points, puis les écarts (x, y) en multiples de `pas`, en base 43 (deux moitiés de
    l'alphabet : la première finit un nombre, la seconde le continue), signe replié."""
    t, px, py = [], 0, 0
    def nombre(v):
        v = -2 * v - 1 if v < 0 else 2 * v; s = SURS[v % 43]; v //= 43
        while v: v -= 1; s = SURS[43 + v % 43] + s; v //= 43
        t.append(s)
    n = 0
    for f in formes:
        q = []
        for x, y in f:
            c = (round(x / pas), round(y / pas))
            if not q or c != q[-1]: q.append(c)
        if len(q) < 2: continue
        nombre(len(q)); n += len(q)
        for x, y in q: nombre(x - px); nombre(y - py); px, py = x, y
    return ''.join(t), n


def nu(s):
    return ' '.join(unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().upper().replace('-', ' ').split())


def principal():
    P, rot = repere(); cr, sr = math.cos(rot), math.sin(rot)
    # contour de Paris
    e = lire('contour.json')['elements']; nd = {x['id']: P((x['lon'], x['lat'])) for x in e if x['type'] == 'node'}
    w = {x['id']: [nd[i] for i in x['nodes']] for x in e if x['type'] == 'way'}
    bords = chainer([w[m['ref']] for r in e if r['type'] == 'relation' and r['id'] == 7444 for m in r['members'] if m['type'] == 'way' and m['role'] == 'outer'])
    contour = [anneau(b, 30) for b in bords if len(b) > 50]
    # eau : bords et îles, en règle pair-impair
    eau = [anneau([P(c) for c in a], 8) for f in lire('eau.json')['features'] for p in polygones(f['geometry']) for a in p]
    eau = [a for a in eau if len(a) > 2 and aire(a) > 2500]
    # espaces verts : dans la ville seulement (la Ville a des cimetières au-delà)
    jardins = {n: [anneau([P(c) for c in p[0]], 18) for p in polygones(lire(n)['features'][0]['geometry'])] for n in ('luxembourg.json', 'plantes.json')}
    dedans = lambda q: impair(q, contour)
    verts, places = [], {}
    for f in lire('verts.json')['features']:
        nom = nu(f['properties']['nom_ev'])
        for p in polygones(f['geometry']):
            a = [P(c) for c in p[0]]; c = (sum(x for x, _ in a) / len(a), sum(y for _, y in a) / len(a))
            for _, d, cle in REPERES:
                if d == 'vert' and nom.startswith(nu(cle)) and aire(a) > places.get(cle, (0,))[0]: places[cle] = (aire(a), c)
            if (aire(a) > AVEC_VERTS or (('CHAMPS ELYSEES' in nom or nom == 'ESPLANADE DES INVALIDES') and aire(a) > 5000)) and dedans(c): verts.append(anneau(a, 18))
    for l in jardins.values(): verts += [a for a in l if aire(a) > 5000]
    # voies
    voies = {}
    for f in lire('voie.json')['features']:
        g = f['geometry']; l = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        voies.setdefault(nu(f['properties']['l_longmin']), []).extend([P(c) for c in x] for x in l)
    absentes = [n for n in GRANDES if n not in voies]
    if absentes: raise SystemExit('voies introuvables : %s' % absentes)
    grandes = []
    for n in GRANDES:
        gardees = []
        for l in sorted(chainer(chainer(voies[n], 25), 160), key=longueur, reverse=True):
            # une voie à deux chaussées n'est tracée qu'une fois
            if not gardees or longueur(l) > 400 and not ( all(min(ecart(q, a, b) for x in gardees for a, b in zip(x, x[1:])) < 40 for q in l)): gardees.append(l)
        grandes += [simplifier(l, 16) for l in gardees]
    # pâtés de maisons autour des lieux
    boites = [[-106.5, 106.5, -172, 172]]
    for f in glob.glob(os.path.join(RACINE, 'tools', 'lieux', '*', 'fiche.json')):
        for b in json.load(open(f, encoding='utf-8'))['catalogue']['aire']: r = math.hypot(b[2], b[3]); boites.append([b[0] - r, b[0] + r, b[1] - r, b[1] + r])
    vers_jeu = lambda p: (p[0] * cr - p[1] * sr, p[0] * sr + p[1] * cr)
    pres = lambda p: any(x0 - MARGE < p[0] < x1 + MARGE and y0 - MARGE < p[1] < y1 + MARGE for x0, x1, y0, y1 in boites)
    coins = [(x * cr + y * sr, y * cr - x * sr) for x0, x1, y0, y1 in boites for x in (x0, x1) for y in (y0, y1)]
    ce, cn = ((min(c[k] for c in coins) + max(c[k] for c in coins)) / 2 for k in (0, 1))
    dn = (max(c[1] for c in coins) - min(c[1] for c in coins)) / 2 + 110; de = max(dn * FORMAT, (max(c[0] for c in coins) - min(c[0] for c in coins)) / 2 + 110)
    cadre = lambda q: abs(q[0] - ce) < de and abs(q[1] - cn) < dn
    ilots, loin = [], []
    for f in lire('ilots.json')['features']:
        for p in polygones(f['geometry']):
            a = [P(c) for c in p[0]]
            if aire(a) > 500 and any(pres(vers_jeu(q)) for q in a[::4]): ilots.append(anneau(a, 5.5))
            elif aire(a) > 5600 and any(cadre(q) for q in a[::4]): loin.append(anneau(a, 14))
    ilots, loin = ([a for a in l if len(a) > 2] for l in (ilots, loin))
    for l in (ilots, loin): l.sort(key=lambda a: (round(a[0][0] / 250), a[0][1]))
    reperes = []
    for nom, d, cle in REPERES:
        if d == 'voie': l = [q for x in voies[cle] for q in x]; c = ((min(x for x, _ in l) + max(x for x, _ in l)) / 2, (min(y for _, y in l) + max(y for _, y in l)) / 2)
        elif d == 'vert': c = places[cle][1]
        else: a = jardins[cle][0]; c = (sum(x for x, _ in a) / len(a), sum(y for _, y in a) / len(a))
        reperes.append([nom, round(c[0]), round(c[1])])
    t = "// Fichier généré par `python3 tools/map/carte.py` : ne pas modifier à la main. Fond gris de la carte du joueur (jeu/carte.ts).\n"
    t += "// Contour de Paris, Luxembourg, jardin des Plantes : © les contributeurs d'OpenStreetMap (ODbL) ; le reste : Ville de Paris,\n// opendata.paris.fr (ODbL). Mètres autour de l'obélisque, x vers l'est, y vers le nord vrai ; encodage : carte-plan.ts, `decoder`.\n"
    t += 'export const ALPHABET = %s;\n' % json.dumps(''.join(SURS))
    t += 'export const FOND: Record<string, [pas: number, formes: string]> = {\n'
    for nom, formes, pas in (('contour', contour, 20), ('eau', eau, 5), ('verts', verts, 12), ('avenues', grandes, 14), ('ilots', ilots, 3), ('loin', loin, 10)):
        s, n = encoder(formes, pas); print('%s : %d formes, %d points, %d octets' % (nom, len(formes), n, len(s))); t += "  %s: [%d, '%s'],\n" % (nom, pas, s)
    t += '};\n/** Noms gris pour se repérer : nom, est, nord. */\nexport const REPERES: [nom: string, e: number, n: number][] = ' + json.dumps(reperes, ensure_ascii=False) + ';\n'
    open(SORTIE, 'w', encoding='utf-8').write(t); print('carte-data.ts : %d octets' % len(t.encode()))


def longueur(l):
    return sum(math.hypot(a[0] - b[0], a[1] - b[1]) for a, b in zip(l, l[1:]))


def ecart(q, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; d2 = dx * dx + dy * dy; t = max(0, min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / d2)) if d2 else 0
    return math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy)


def impair(q, anneaux):
    c = False
    for p in anneaux:
        for (xi, yi), (xj, yj) in zip(p, p[-1:] + p[:-1]):
            if (yi > q[1]) != (yj > q[1]) and q[0] < xi + (q[1] - yi) * (xj - xi) / (yj - yi): c = not c
    return c


if __name__ == '__main__':
    if '--fetch' in sys.argv: telecharger()
    principal()
