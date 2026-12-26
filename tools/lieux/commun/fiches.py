"""Fiches des lieux (T362, docs/lieux/fiche.md) : lecture, catalogue généré (shared/lieux/) et empreinte des paquets.

LIEUX_RACINE (variable d'environnement) : un autre arbre de travail que le dépôt, pour essayer un lieu sans le mettre dans le jeu."""
import glob, hashlib, json, os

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


def _js(v):
    return json.dumps(v, ensure_ascii=False, separators=(', ', ': '))


def verifier_chaine(tous):
    """T381 : une fiche dont `catalogue.parent` nomme un autre lieu s'ouvre derrière lui (docs/domaines/zones.md, « Chained zones »)."""
    for nom, f in tous.items():
        c = f['catalogue']; p = c.get('parent')
        for b in c['aire']:
            if len(b) not in (4, 5): raise SystemExit('%s : une boîte de `aire` a 4 nombres, ou 5 avec son angle en degrés : %s' % (nom, b))
        if not (c.get('carte') or {}).get('noms'): raise SystemExit('%s : `catalogue.carte.noms` manque : le vrai nom du lieu et son point, écrits sur la carte du joueur' % nom)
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
