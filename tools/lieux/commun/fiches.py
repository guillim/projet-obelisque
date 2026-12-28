"""Fiches des lieux (T362, docs/lieux/fiche.md) : lecture, catalogue généré (shared/lieux/) et empreinte des paquets.

LIEUX_RACINE (variable d'environnement) : un autre arbre de travail que le dépôt, pour essayer un lieu sans le mettre dans le jeu."""
import base64, glob, hashlib, json, os, zlib

DEPOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
RACINE = os.path.abspath(os.environ.get('LIEUX_RACINE') or DEPOT)
LIEUX = os.path.join(RACINE, 'tools', 'lieux')
CATALOGUE = os.path.join(RACINE, 'shared', 'lieux')
SORTIE = os.path.join(RACINE, 'client', 'public', 'zones')
ENTETE = "// Fichier généré par `python3 tools/lieux/lieu.py` depuis %s : ne pas modifier à la main.\n"


def fiches():
    """{nom: fiche}, dans l'ordre du catalogue (`rang`, puis le nom)."""
    lues = {os.path.basename(os.path.dirname(f)): json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(LIEUX, '*', 'fiche.json'))}
    return {n: lues[n] for n in sorted(lues, key=lambda n: (lues[n]['rang'], n))}


def nom_paquet(nom, fiche):
    return '%s-v%d.txt' % (nom, fiche['paquet']['version'])


def engins(nom, fiche):
    """T563 : les places des vélos et des scooters du paquet construit (`vie.velos`, `vie.scooters`), pour le catalogue : le jeu les connaît dès le départ."""
    f = os.path.join(SORTIE, nom_paquet(nom, fiche))
    if not os.path.exists(f): return {}
    d = zlib.decompress(base64.b64decode(open(f, 'rb').read())[4:])
    vie = json.loads(d[8:8 + int.from_bytes(d[4:8], 'little')])['vie']
    return {cle: vie[cle] for cle in ('velos', 'scooters') if vie.get(cle)}


def _js(v):
    return json.dumps(v, ensure_ascii=False, separators=(', ', ': '))


def verifier_chaine(tous):
    """T381 : une fiche dont `catalogue.parent` nomme un autre lieu s'ouvre derrière lui (docs/domaines/zones.md, « Chained zones »)."""
    rangs = [f['rang'] for f in tous.values()]
    if len(set(rangs)) < len(rangs): raise SystemExit('deux lieux ont le même `rang` : %s' % ', '.join('%s %d' % (n, f['rang']) for n, f in tous.items() if rangs.count(f['rang']) > 1))
    for nom, f in tous.items():
        c = f['catalogue']; p = c.get('parent')
        for b in c['aire']:
            if len(b) not in (4, 5): raise SystemExit('%s : une boîte de `aire` a 4 nombres, ou 5 avec son angle en degrés : %s' % (nom, b))
        if not (c.get('carte') or {}).get('noms'): raise SystemExit('%s : `catalogue.carte.noms` manque : le vrai nom du lieu et son point, écrits sur la carte du joueur' % nom)
        # T500 : les liens, portes de plus vers d'autres lieux ; une seule par paire, déclarée d'un seul côté
        for l in c.get('liens', []):
            a = l.get('avec')
            if set(l) != {'avec', 'x', 'y', 'nx', 'ny'}: raise SystemExit('%s : un lien a les champs avec, x, y, nx, ny : %s' % (nom, l))
            if a not in tous or a == nom: raise SystemExit('%s : lien vers un lieu inconnu : %s' % (nom, a))
            if a == p or tous[a]['catalogue'].get('parent') == nom or any(e['avec'] == nom for e in tous[a]['catalogue'].get('liens', [])) or sum(e.get('avec') == a for e in c['liens']) > 1:
                raise SystemExit("%s : plus d'une porte avec %s" % (nom, a))
            if abs(l['nx'] ** 2 + l['ny'] ** 2 - 1) > 1e-4: raise SystemExit('%s : lien vers %s : direction non normée' % (nom, a))
            if not f.get('horsJeu') and tous[a].get('horsJeu'): raise SystemExit('%s : lien vers %s, qui est hors du jeu' % (nom, a))
        # T631 : lieu trop loin pour une porte, atteint en métro (shared/metro.ts)
        if (c.get('fermeture') == 'metro') != (c.get('porte') == -3): raise SystemExit('%s : `fermeture` "metro" va avec `porte` -3' % nom)
        if c.get('fermeture') == 'metro':
            v = (c.get('acces') or {}).get('vers')
            if p is not None or c.get('liens') or not (isinstance(v, list) and len(v) == 3): raise SystemExit('%s : lieu en métro : sans parent ni lien, `acces.vers` [x, y, cap]' % nom)
            # au-delà de la ligne de veille (client/src/zones/cycle.ts, VEILLE 30 m) dès la sortie : la place s'endort ; serveur d'au moins T631
            if (v[0] - c['x']) * c['nx'] + (v[1] - c['y']) * c['ny'] < 35 or c.get('proto', 0) < 9: raise SystemExit('%s : lieu en métro : `acces.vers` à 35 m au moins au-delà de la porte, `proto` 9 au moins' % nom)
        if p is None: continue
        if p not in tous: raise SystemExit('%s : parent inconnu : %s' % (nom, p))
        if f['rang'] <= tous[p]['rang']: raise SystemExit('%s : `rang` doit suivre celui de son parent %s (%d)' % (nom, p, tous[p]['rang']))
        if c.get('fermeture') != 'barriere' or c.get('porte') != -2: raise SystemExit('%s : derrière un parent, `fermeture` "barriere" et `porte` -2' % nom)


def generer():
    """Écrit shared/lieux/<nom>.ts (un par fiche) et index.ts, et retire ceux qui n'ont plus de fiche."""
    os.makedirs(CATALOGUE, exist_ok=True)
    tous = fiches()
    verifier_chaine(tous)
    for nom, f in tous.items():
        zone = {'nom': nom, 'version': f['paquet']['version'], **f['catalogue']}
        zone.update(engins(nom, f))
        t = ENTETE % ('tools/lieux/%s/fiche.json' % nom) + "import type { ZoneCat } from '../zones';\n\n"
        for cle, e in f.get('exports', {}).items():
            t += '/** %s */\nexport const %s: %s = %s;\n' % (e['note'], cle, e['type'], _js(e['valeur']))
        t += 'export const lieu: { rang: number; zone: ZoneCat } = { rang: %d, zone: {\n' % f['rang']
        t += ''.join('  %s: %s,\n' % (k, _js(v)) for k, v in zone.items()) + '} };\n'
        open(os.path.join(CATALOGUE, nom + '.ts'), 'w', encoding='utf-8').write(t)
    noms = sorted(tous)
    ids = {n: n.replace('-', '_') for n in noms}
    t = ENTETE % 'les fiches de tools/lieux/' + "import type { ZoneCat } from '../zones';\n"
    t += ''.join("import { lieu as %s } from './%s';\n" % (ids[n], n) for n in noms)
    # une ligne par lieu : deux lieux ajoutés en parallèle se fusionnent par union (.gitattributes)
    # T385 : `horsJeu` (la raison), un lieu construit et contrôlé que le jeu n'ouvre pas encore : le catalogue livré l'ignore
    for nom, l in (('LIEUX', [n for n in noms if not tous[n].get('horsJeu')]), ('HORS_JEU', [n for n in noms if tous[n].get('horsJeu')])):
        if l or nom == 'LIEUX': t += '\nexport const %s: ZoneCat[] = [\n' % nom + ''.join('  %s,\n' % ids[n] for n in l) + '].sort((a, b) => a.rang - b.rang).map(l => l.zone);\n'
    open(os.path.join(CATALOGUE, 'index.ts'), 'w', encoding='utf-8').write(t)
    for f in glob.glob(os.path.join(CATALOGUE, '*.ts')):
        n = os.path.basename(f)[:-3]
        if n != 'index' and n not in tous: os.remove(f)


def empreinte(nom, fiche):
    """Note, à côté de la fiche, de quoi le paquet a été construit : la vérification (client/test/lieux.test.mjs) la compare."""
    octets = open(os.path.join(SORTIE, nom_paquet(nom, fiche)), 'rb').read()
    open(os.path.join(LIEUX, nom, 'empreinte.json'), 'w', encoding='utf-8').write(
        json.dumps({'paquet': fiche['paquet'], 'sha256': hashlib.sha256(octets).hexdigest()}, ensure_ascii=False, indent=1) + '\n')
