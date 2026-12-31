"""Quels commerces sont vraiment là aujourd'hui, pour ne dessiner que ceux-là (`docs/lieux/devantures.md`, « Qui est là »).

    python3 tools/lieux/qui_est_la.py "8 rue Godot-de-Mauroy 75009" [--vu "Tonegawa@2025-06-21, Le Beckett@2025-06-21"]

`--vu` : les noms lus à ce numéro sur les photos (`photo_devanture.py`), chacun avec la date de la photo.
Croise OpenStreetMap, Sirene (recherche-entreprises.api.gouv.fr) et, à Paris, les terrasses autorisées : la preuve datée la plus récente gagne.
N'affiche jamais le nom d'une société : Sirene y met celui des personnes. Bibliothèque standard seulement."""
import argparse, datetime, json, math, re, threading, time, unicodedata, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

SIRENE = 'https://recherche-entreprises.api.gouv.fr/search?'
VILLE = 'https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/terrasses-autorisations/records?'
METIERS = ('shop', 'amenity', 'office', 'craft', 'tourism', 'healthcare', 'leisure')
FERMES = ('disused:', 'was:', 'abandoned:', 'closed:', 'old_')
MOBILIER = {'bench', 'waste_basket', 'bicycle_parking', 'motorcycle_parking', 'parking', 'parking_space', 'parking_entrance', 'recycling', 'vending_machine', 'post_box', 'telephone', 'drinking_water', 'bicycle_rental', 'charging_station', 'toilets', 'fountain', 'taxi', 'artwork', 'information', 'loading_dock'}
# activités qui ont une devanture (le gros et la vente à distance, 46 et 47.9, n'en ont pas)
# genres de voie qu'une adresse écrit en toutes lettres (les abréviations de Sirene ne sont jamais écartées)
GENRES = set('RUE PLACE BOULEVARD AVENUE QUAI PASSAGE COURS IMPASSE SQUARE ROND VILLA CHEMIN ALLEE GALERIE PARVIS'.split())
DEVANTURE = tuple('45.3 45.4 47.1 47.2 47.3 47.4 47.5 47.6 47.7 55.1 56.1 56.3 64.19 66.22 68.31 79.1 93.13 95.2 96.0'.split())
NOMS_METIERS = {'56.10A': 'restaurant', '56.10C': 'restauration rapide', '56.30Z': 'bar', '55.10Z': 'hôtel', '96.02A': 'coiffeur', '96.02B': 'soins de beauté', '47.11B': 'alimentation', '47.11C': 'supérette', '47.71Z': 'habillement', '47.77Z': 'horlogerie, bijouterie', '64.19Z': 'banque'}
FRANCAIS = {'bank': 'banque', 'fast_food': 'restauration rapide', 'restaurant': 'restaurant', 'cafe': 'café', 'bar': 'bar', 'beauty': 'soins de beauté', 'convenience': 'supérette', 'hotel': 'hôtel', 'clothes': 'habillement', 'hairdresser': 'coiffeur', 'food': 'alimentation', 'furniture': 'meubles', 'shoes': 'chaussures'}
MOTS_VIDES = set('LE LA LES L DE DU DES D ET THE A AU AUX PARIS MADELEINE RESTAURANT CAFE BAR HOTEL SARL SAS SASU EURL STE SOC SOCIETE'.split())


def lire(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'qui-est-la'}), timeout=30) as r: return r.read()


def mots(texte):
    s = ''.join(c for c in unicodedata.normalize('NFD', texte.upper()) if not unicodedata.combining(c))
    return re.findall(r'[A-Z0-9]+', re.sub(r"[’'.]", ' ', s))


def meme(a, b, rue=(), mot_seul=True):
    """Deux noms d'une même boutique : accents, articles, pluriel, espaces et traits d'union ignorés."""
    A, B = ([m[:-1] if len(m) > 3 and m.endswith('S') else m for m in mots(x) if m not in MOTS_VIDES and m not in rue] or mots(x) for x in (a, b))
    court, long = sorted((''.join(A), ''.join(B)), key=len)
    return bool(court) and (court == long or len(court) >= 4 and court in long or mot_seul and any(len(m) >= 5 for m in set(A) & set(B)))


def porte(e, nom, rue):
    """La société d'une entrée de Sirene peut porter le nom d'une personne : un seul mot commun ne suffit pas."""
    return any(meme(nom, x, rue) for x in e['enseignes']) or meme(nom, e['societe'], rue, False)


def numeros(adresse, rue, genre=None):
    """Numéros d'une adresse sur cette rue (`rue` : les mots de son nom, sans type ni article), vide ailleurs.
    `genre` (« PLACE ») : écarte la rue homonyme d'un autre genre (B1322)."""
    M = [m for m in mots(adresse) if m not in MOTS_VIDES]
    for i in range(len(M)):
        autre = genre and i and M[i - 1] in GENRES - {genre}
        if M[i:i + len(rue)] == list(rue) and not autre: return [int(m) for m in M[:i] if m.isdigit()]
    return []


def decider(numero, osm, sirene, vu, ville, rue=()):
    """La règle des six cas, sans réseau. Rend une décision par boutique du numéro : dessiner, ne pas dessiner, neutre ou à confirmer."""
    pres = lambda ns: any(abs(n - numero) in (0, 2) for n in ns)
    S = [e for e in sirene if pres(e['numeros'])]
    ouverts = [o for o in osm if not o['ferme'] and pres(o['numeros'])]
    vu = sorted(vu, key=lambda v: v[1], reverse=True)
    vue = lambda nom: next((d for n, d in vu if meme(nom, n, rue)), None)
    boutiques = [o for o in ouverts if numero in o['numeros'] or vue(o['nom'])]
    photos = []
    for n, d in vu:
        if not any(meme(n, x, rue) for x in [o['nom'] for o in boutiques] + [p[0] for p in photos]): photos.append((n, d))
    connus = [o['nom'] for o in ouverts] + [n for n, _ in vu]
    res, pris = [], []
    dit = lambda decision, nom, metier, raison: res.append({'decision': decision, 'nom': nom, 'metier': metier, 'raison': raison})
    signe = lambda e: e['enseignes'][0] if e['enseignes'] else None
    metier = lambda e: NOMS_METIERS.get(e['code'], 'activité ' + e['code'])
    ici = [e for e in S if numero in e['numeros'] and e['code'].startswith(DEVANTURE)]
    libres = lambda L: [e for e in L if not any(porte(e, n, rue) for n in connus)]
    lu = lambda nom: next((metier(e) for e in sorted(S, key=lambda e: e['actif'], reverse=True) if porte(e, nom, rue)), 'métier à lire sur la photo')
    terrasse = lambda nom: any(pres(t['numeros']) and meme(nom, t['nom'], rue) for t in ville)

    def fermeture(nom, depuis):
        """(date, source) de la dernière fermeture de ce nom après `depuis`, et s'il n'y a eu qu'un changement de société."""
        F = [(e['ferme'], 'Sirene') for e in S if not e['actif'] and (e['ferme'] or '') > depuis and porte(e, nom, rue)]
        F += [(o['date'], 'OpenStreetMap') for o in osm if o['ferme'] and pres(o['numeros']) and o['date'] > depuis and meme(nom, o['nom'], rue)]
        if not F: return None, False
        date, source = max(F)
        if source == 'Sirene' and any(e['actif'] and porte(e, nom, rue) for e in S): return None, True
        return (date, source), False

    def disparu(nom, m, f, suite_de):
        date, source = f
        seuil = (datetime.date.fromisoformat(date) - datetime.timedelta(days=90)).isoformat()
        suite = [e for e in libres(ici) if e['actif'] and signe(e) and (e['ouvert'] or '') >= seuil and e not in pris]
        raison = f'fermé le {date} ({source}){suite_de}'
        if not suite: return dit('neutre', nom, m, raison + ' ; ne plus le dessiner, devanture sans nom')
        e = min(suite, key=lambda e: abs((datetime.date.fromisoformat(e['ouvert']) - datetime.date.fromisoformat(date)).days)); pris.append(e)
        dit('ne pas dessiner', nom, m, raison)
        tot = e['ouvert'] < date
        dit('à confirmer' if tot else 'dessiner', signe(e), metier(e), f"successeur de {nom} : ouvert le {e['ouvert']} (Sirene)" + (", avant la fermeture de l'ancien" if tot else ''))

    remplacables, fermes_photo = [], []
    for o in boutiques:
        f, societe = fermeture(o['nom'], o['date'])
        if f: disparu(o['nom'], o['metier'], f, f", après OpenStreetMap du {o['date']}")
        elif not vue(o['nom']) and numero in o['numeros']: remplacables.append(o)
        else:
            d = vue(o['nom'])
            dit('dessiner', o['nom'], o['metier'], f"OpenStreetMap du {o['date']}" + (f', photo du {d}' if d else '') + (', Sirene : changement de société, même enseigne active' if societe else ''))
    for n, d in photos:
        f, societe = fermeture(n, '')
        if f:
            fermes_photo.append(n)
            disparu(n, lu(n), f, f', après la photo du {d}' if f[0] > d else f' ; la photo du {d}, postérieure, le montre encore : à vérifier')
    restent = [(n, d) for n, d in photos if n not in fermes_photo]
    for n, d in restent:
        autres = [o for o in remplacables if o['date'] < d]
        paire = autres[0] if len(autres) == 1 and len(restent) == 1 else None
        actif = any(e['actif'] and porte(e, n, rue) for e in S)
        arrivees = [e for e in libres(ici) if e['actif'] and (e['ouvert'] or '') > d and e not in pris]
        departs = [e for e in libres(ici) if not e['actif'] and (e['ferme'] or '') > d]
        noms = [e for e in arrivees if signe(e)]
        if not actif and noms and len(restent) == 1:
            e = max(noms, key=lambda e: e['ouvert']); pris.append(e)
            dit('à confirmer', signe(e), metier(e), f"à la place de {n} (photo du {d}) : arrivé le {e['ouvert']} (Sirene)")
        elif paire:
            dit('dessiner', n, lu(n), f"photo du {d}, plus récente qu'OpenStreetMap ({paire['nom']}, {paire['date']})")
        else:
            appuis = [a for a, vrai in (('Sirene', actif), ('la Ville', terrasse(n))) if vrai]
            bouge = not actif and (arrivees or departs)
            dit('dessiner' if appuis and not bouge else 'à confirmer', n, lu(n), f"photo du {d}, absent d'OpenStreetMap" + (f", même nom : {' et '.join(appuis)}" if appuis else ', aucune autre source') + (', mais un mouvement à ce numéro depuis (Sirene)' if bouge else ''))
        if paire:
            remplacables.remove(paire)
            dit('ne pas dessiner', paire['nom'], paire['metier'], f"la photo du {d}, plus récente qu'OpenStreetMap ({paire['date']}), montre {n}")
    for o in remplacables:
        autre = next((f'{n} (photo du {d})' for n, d in restent if d > o['date']), None)
        dit('à confirmer' if autre else 'dessiner', o['nom'], o['metier'], f"OpenStreetMap du {o['date']}" + (f', mais non lu à côté de {autre}' if autre else ', rien de plus récent contre lui'))
    return res


def voie_seule(rue):
    """« Place du Pont Neuf - Christo et Jeanne-Claude » : Sirene et la Ville ne connaissent que ce qui précède le tiret."""
    return rue.split(' - ')[0]


def choisir_adresse(saisie, lieux):
    """Le premier résultat, sauf si l'adresse tapée dit un autre genre de voie (place, rue) qu'un des suivants porte sur le même nom."""
    tape = mots(saisie)
    genre = next((m for m in tape if m in GENRES), None)
    premier = lieux[0]['properties']
    for l in lieux:
        p = l['properties']; voie = mots(voie_seule(p.get('street', '')))
        if genre and voie[:1] == [genre] and p.get('housenumber') == premier.get('housenumber') and all(m in tape for m in voie[1:] if m not in MOTS_VIDES): return l
    return lieux[0]


def geocoder(adresse):
    lieu = choisir_adresse(adresse, json.loads(lire('https://data.geopf.fr/geocodage/search?limit=5&q=' + urllib.parse.quote(adresse)))['features'])
    return lieu['properties'], lieu['geometry']['coordinates']


def commerces(x, y, d=40):
    """Commerces d'OpenStreetMap à moins de `d` mètres, du plus proche au plus loin."""
    kx, ky = 111320 * math.cos(math.radians(y)), 111200
    E = json.loads(lire(f'https://api.openstreetmap.org/api/0.6/map.json?bbox={x - d / kx},{y - d / ky},{x + d / kx},{y + d / ky}'))['elements']
    noeuds = {e['id']: (e['lon'], e['lat']) for e in E if e['type'] == 'node'}; r = []
    for e in E:
        t = e.get('tags', {}); vu = [(k, t[k]) for k in METIERS if k in t and t[k] not in MOBILIER]
        mort = [(k, v) for k, v in t.items() if k.startswith(FERMES) and k.split(':')[-1] in METIERS + ('name',)]
        P = [noeuds[n] for n in e.get('nodes', ()) if n in noeuds] or ([noeuds[e['id']]] if e['type'] == 'node' else [])
        if not P or not (vu or mort): continue
        a, b = sum(q[0] for q in P) / len(P), sum(q[1] for q in P) / len(P)
        r.append({'metres': math.hypot((a - x) * kx, (b - y) * ky), 'lon': a, 'lat': b, 'numeros': [int(n) for n in re.findall(r'\d+', t.get('addr:housenumber', ''))], 'rue': t.get('addr:street'),
                  'nom': t.get('name') or dict(mort).get('old_name') or '(sans nom)', 'metier': FRANCAIS.get((vu or mort)[0][1], (vu or mort)[0][1]), 'ferme': t.get('shop') == 'vacant' or not vu,
                  'date': max(e['timestamp'][:10], t.get('check_date', t.get('survey:date', ''))[:10])})
    return sorted(r, key=lambda o: o['metres'])


def numeroter(osm, rue, genre=None):
    """La plupart des commerces d'OpenStreetMap n'ont pas de numéro : ceux des adresses officielles (BAN) les plus proches, à 2 m près, sur cette rue."""
    def chercher(c):
        F = json.loads(lire(f"https://data.geopf.fr/geocodage/reverse?type=housenumber&limit=5&lon={c['lon']}&lat={c['lat']}"))['features']
        P = [f['properties'] for f in F]
        P = [(q['distance'], int(re.match(r'\d+', q['housenumber'])[0]), q['street']) for q in P if q.get('distance', 99) <= 20]
        if P:
            best = min(P)
            c['numeros'], c['deduit'] = [n for m, n, r in sorted(P) if m <= best[0] + 2 and numeros('1 ' + r, rue, genre)], True

    with ThreadPoolExecutor(6) as p: list(p.map(chercher, [c for c in osm if not c['numeros'] and not c['rue']]))
    return osm


def sirene(voie, cp, rue, genre=None):
    """Établissements de la rue, ouverts et fermés ; au plus 7 requêtes par seconde."""
    verrou, dernier = threading.Lock(), [0.]

    def page(k):
        for essai in range(6):
            with verrou:
                time.sleep(max(0, dernier[0] + .18 - time.time())); dernier[0] = time.time()
            try: return json.loads(lire(SIRENE + urllib.parse.urlencode(k)))
            except OSError as err:
                if essai == 5 or isinstance(err, urllib.error.HTTPError) and err.code != 429 and err.code < 500: raise
                time.sleep(1 + essai)

    r = {}
    premieres = [dict(q=voie, code_postal=cp, section_activite_principale=s, per_page=25, limite_matching_etablissements=100, page=1) for s in 'GISCNR']
    with ThreadPoolExecutor(6) as p:
        D = list(p.map(page, premieres))
        D += p.map(page, [dict(k, page=i) for k, d in zip(premieres, D) for i in range(2, min(d['total_pages'], 40) + 1)])
    if any(d['total_pages'] > 40 for d in D): print('!! Sirene : rue trop longue, résultats coupés à 40 pages par section')
    for d in D:
        for societe in d['results']:
            for e in societe.get('matching_etablissements') or []:
                ns = numeros(e.get('adresse') or '', rue, genre)
                if ns and e.get('code_postal') == cp:
                    r[e['siret']] = {'numeros': ns, 'enseignes': list(dict.fromkeys((e.get('liste_enseignes') or []) + [x for x in [e.get('nom_commercial')] if x])), 'societe': societe.get('nom_complet') or '',
                                     'code': e.get('activite_principale') or '', 'actif': e['etat_administratif'] == 'A', 'ouvert': e.get('date_creation'), 'ferme': e.get('date_fermeture')}
    return list(r.values())


def terrasses(cp, rue, genre=None):
    r, debut = [], 0
    while True:
        d = json.loads(lire(VILLE + urllib.parse.urlencode({'where': f'adresse like "{max(rue, key=len)}" and arrondissement="{cp}"', 'limit': 100, 'offset': debut})))
        r += [{'numeros': numeros(t.get('adresse') or '', rue, genre), 'nom': t['nom_enseigne']} for t in d['results'] if t.get('nom_enseigne')]
        debut += 100
        if debut >= d['total_count']: return r


def jours_vus(texte):
    r = []
    for bout in filter(str.strip, texte.split(',')):
        nom, _, jour = bout.rpartition('@')
        datetime.date.fromisoformat(jour.strip())
        if not nom.strip(): raise ValueError(bout)
        r.append((nom.strip(), jour.strip()))
    return r


def main():
    p = argparse.ArgumentParser(); p.add_argument('adresse')
    p.add_argument('--vu', type=jours_vus, default=[], help='"Nom@AAAA-MM-JJ, …" lus à ce numéro sur les photos'); o = p.parse_args()
    a, (x, y) = geocoder(o.adresse)
    if 'housenumber' not in a: p.error(f"numéro introuvable : {a['label']}")
    numero, cp = int(re.match(r'\d+', a['housenumber'])[0]), a['postcode']
    voie = voie_seule(a['street']); genre = mots(voie)[0]
    rue = tuple(m for m in mots(voie)[1:] if m not in MOTS_VIDES)
    print(a['label'])
    manquent = []

    def source(nom, f):
        try: return f()
        except (OSError, ValueError, KeyError) as err:
            manquent.append(nom); print(f"!! {nom.upper()} N'A PAS RÉPONDU ({type(err).__name__}) : décision prise SANS cette source, à relancer")
            return []

    osm = [c for c in source('OpenStreetMap', lambda: commerces(x, y)) if not c['rue'] or numeros('1 ' + c['rue'], rue, genre)]
    source('Base adresse (numéros d\'OpenStreetMap)', lambda: numeroter(osm, rue, genre))
    etabs = source('Sirene', lambda: sirene(voie, cp, rue, genre))
    ville = source('Ville de Paris', lambda: terrasses(cp, rue, genre)) if cp.startswith('75') else []
    if not cp.startswith('75'): print('Terrasses de la Ville : Paris seulement, pas consultées ici.')
    print('\nDécisions' + (f" (SANS {', '.join(manquent)})" if manquent else '') + ' :')
    R = decider(numero, osm, etabs, o.vu, ville, rue)
    for r in R: print(f"  {r['decision'].upper()} : {r['nom']} ({r['metier']}) : {r['raison']}")
    if not R: print('  aucun commerce connu à ce numéro')
    for n in (numero, numero - 2, numero + 2):
        print(f'\nSources, n° {n}')
        for c in osm:
            place = '' if not c.get('deduit') else ' (numéro déduit de sa place)' if len(c['numeros']) == 1 else f" (place incertaine : n° {', '.join(map(str, c['numeros']))})"
            if n in c['numeros']: print(f"  OSM    {c['nom']}{place} | {c['metier']} | {'VACANT OU FERMÉ' if c['ferme'] else 'ouvert'} | {c['date']}")
        ici = [e for e in etabs if n in e['numeros']]
        utiles = sorted((e for e in ici if e['code'].startswith(DEVANTURE) and (e['actif'] or (e['ferme'] or '') >= '2023')), key=lambda e: e['ouvert'] or '')
        for e in utiles: print(f"  Sirene {', '.join(e['enseignes']) or 'sans enseigne'} | {NOMS_METIERS.get(e['code'], e['code'])} | {'actif' if e['actif'] else 'fermé ' + str(e['ferme'])} | créé {e['ouvert']}")
        if len(ici) > len(utiles): print(f'  Sirene : {len(ici) - len(utiles)} autres (bureaux, sans devanture, ou fermés avant 2023)')
        for nom in sorted({t['nom'] for t in ville if n in t['numeros']}): print(f'  Ville  {nom}')
    autour = [c for c in osm if c['metres'] < 12 and not {numero, numero - 2, numero + 2} & set(c['numeros'])]
    if autour: print('\nOSM à moins de 12 m, autre numéro : ' + ' ; '.join(f"{c['nom']} (n° {', '.join(map(str, c['numeros'])) or '?'}, {c['date']})" for c in autour))


if __name__ == '__main__': main()
