"""Fiches des lieux (T362, docs/lieux/fiche.md) : lecture, catalogue généré (shared/lieux/) et empreinte des paquets.

LIEUX_RACINE (variable d'environnement) : un autre arbre de travail que le dépôt, pour essayer un lieu sans le mettre dans le jeu."""
import ast, base64, glob, hashlib, json, math, os, re, subprocess, time, zlib

DEPOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
RACINE = os.path.abspath(os.environ.get('LIEUX_RACINE') or DEPOT)
LIEUX = os.path.join(RACINE, 'tools', 'lieux')
METIERS = os.path.join(LIEUX, 'commun', 'metiers.json')
CATALOGUE = os.path.join(RACINE, 'shared', 'lieux')
SORTIE = os.path.join(RACINE, 'client', 'public', 'zones')
ENTETE = "// Fichier généré par `python3 tools/lieux/lieu.py` depuis %s : ne pas modifier à la main.\n"


if os.environ.get('LIEUX_JOURNAL'): import tournee; tournee.noter(os.environ['LIEUX_JOURNAL'])      # T717 : posé par lieu.py sur chaque construction


def ecrire(chemin, contenu):
    """T717 : remplace un fichier d'un coup : une construction qui tourne à côté lit l'ancien ou le nouveau, jamais un morceau."""
    p = '%s.%d.provisoire' % (chemin, os.getpid())
    with open(p, 'wb') as f: f.write(contenu if isinstance(contenu, bytes) else contenu.encode('utf-8'))
    os.replace(p, chemin)


def coeurs():
    """T717 : combien de calculs de front : les cœurs que rien n'occupe à cet instant, un au moins (tous, là où /proc manque). LIEUX_COEURS=<n> l'impose."""
    if os.environ.get('LIEUX_COEURS'): return max(1, int(os.environ['LIEUX_COEURS']))
    pris = []
    for _ in range(5 if os.path.exists('/proc/loadavg') else 0): pris.append(int(open('/proc/loadavg').read().split()[3].split('/')[0]) - 1); time.sleep(0.02)
    return max(1, (os.cpu_count() or 1) - (sorted(pris)[2] if pris else 0))


def fiches():
    """{nom: fiche}, dans l'ordre du catalogue (`rang`, puis le nom)."""
    lues = {os.path.basename(os.path.dirname(f)): json.load(open(f, encoding='utf-8')) for f in glob.glob(os.path.join(LIEUX, '*', 'fiche.json'))}
    return {n: lues[n] for n in sorted(lues, key=lambda n: (lues[n]['rang'], n))}


def fiche(nom):
    """La fiche d'un seul lieu, sans lire les autres."""
    return json.load(open(os.path.join(LIEUX, nom, 'fiche.json'), encoding='utf-8'))


def nom_paquet(nom, fiche):
    return '%s-v%d.txt' % (nom, fiche['paquet']['version'])


def noms_annexes(nom, fiche):
    """T600 : les fichiers des paquets annexes d'un lieu."""
    return ['%s-%s%s-v%d.txt' % (nom, a['voisin'], '-' + a['porte'] if a.get('porte') else '', a['version']) for a in fiche['paquet'].get('annexes', [])]


def prises(nom, feuilles):
    """T758 : (feuille, lieu, règle) pour chacune de ces feuilles du paquet de `nom` qu'un autre lieu prend ou compare place par place (`facades`, `atlas_ici`
    de sa vue du voisin) : la changer ici déferait l'autre, à son prochain bâti ou dans test/t664. Une annexe se vérifie dans son paquet (`simple_pres.peindre`)."""
    def vues(o):
        if isinstance(o, dict): yield o
        for v in o.values() if isinstance(o, dict) else o if isinstance(o, list) else (): yield from vues(v)
    return [(c, n, k) for n, f in fiches().items() if n != nom for v in vues(f['paquet'].get('style', {})) if v.get('nom') == nom
            for k in ('facades', 'atlas_ici') if v.get(k) for c in feuilles if c in ('facade', 'facade-m')]


CHAMPS_PRES = ('cle', 'version', 'x', 'y', 'nx', 'ny', 'demi', 'octetsMax', 'metier')


def noms_pres(nom, fiche):
    """T736 (docs/lieux/devantures-hd.md) : les fichiers des devantures en haute définition d'un lieu."""
    return ['%s-pres-%s-v%d.txt' % (nom, p['cle'], p['version']) for p in fiche['paquet'].get('pres', [])]


def metiers():
    """T741 : {métier : version, empreinte et poids de son paquet}, commun à tous les lieux."""
    return {n: m for n, m in json.load(open(METIERS, encoding='utf-8')).items() if n != '//'}


def ecrire_metiers(tous):
    """T776 : une ligne par métier, chacune finie par une virgule : deux métiers ajoutés en parallèle se fusionnent par union (.gitattributes)."""
    lignes = ''.join(' %s: %s,\n' % (json.dumps(n), json.dumps(m, ensure_ascii=False)) for n, m in sorted(tous.items()))
    ecrire(METIERS, '{\n' + lignes + ' "//": "une ligne par métier (lieu.py --metier)"\n}\n')


def modules_metiers():
    """T776 : les métiers qui ont leur module, cuits ou pas encore : aucune liste à tenir."""
    return sorted(os.path.basename(f)[len('metier_'):-3] for f in glob.glob(os.path.join(LIEUX, 'commun', 'metier_*.py')))


def nom_metier(m, version): return 'metier-%s-v%d.txt' % (m, version)


def en_ligne(f, sans_git=True):
    """T749 : le paquet `f` tel que les téléphones ont pu le garder : celui d'`origin/main`, d'où le jeu est publié ; None s'il n'y est pas.
    Sans Git ni `origin/main` pour le dire, celui qui est là compte comme publié (`sans_git=False` : on ne sait pas, donc None)."""
    git = lambda *a: subprocess.run(['git', '-C', RACINE, *a], capture_output=True)
    haut = git('rev-parse', '--show-toplevel').stdout.decode().strip()
    if haut and os.path.realpath(haut) == os.path.realpath(RACINE) and not git('rev-parse', '--verify', '--quiet', 'origin/main^{commit}').returncode:
        q = git('show', 'origin/main:client/public/zones/' + f); return None if q.returncode else q.stdout
    f = os.path.join(SORTIE, f); return open(f, 'rb').read() if sans_git and os.path.exists(f) else None


def change_en_ligne(f, octets):
    """T758 : le paquet `f` d'`origin/main` n'est pas celui-ci : les téléphones garderaient l'ancien, il faut une version de plus."""
    return en_ligne(f, sans_git=False) not in (None, octets)


def monter(nom, cle=None):
    """T758 : une version de plus au lieu, à sa devanture `cle`, ou (`nom` seul, inconnu des lieux) au métier ; le reste du fichier ne bouge pas. Rend la nouvelle version."""
    lieu = os.path.join(LIEUX, nom, 'fiche.json'); f = lieu if os.path.exists(lieu) else METIERS; t = open(f, encoding='utf-8').read(); qui = lambda d: d['paquet'] if f == lieu and not cle else next(p for p in d['paquet']['pres'] if p['cle'] == cle) if cle else d[nom]
    but = json.loads(t); v = qui(but)['version'] + 1; qui(but)['version'] = v
    for m in re.finditer(r'("version"\s*:\s*)%d\b' % (v - 1), t):                # celle des `version` du texte qui donne la fiche voulue, et elle seule
        neuf = t[:m.start()] + m[1] + str(v) + t[m.end():]
        if json.loads(neuf) == but: ecrire(f, neuf); print('VERSION : %s%s passe de v%d à v%d (la v%d est en ligne)' % (nom, ' ' + cle if cle else '', v - 1, v, v - 1)); return v
    raise SystemExit('%s : `version` introuvable' % f)


def versions():
    """{ce qui a une version : sa version} : lieux, devantures, métiers."""
    l = fiches(); return {**{'métier ' + n: m['version'] for n, m in metiers().items()}, **{n: f['paquet']['version'] for n, f in l.items()}, **{'%s, devanture %s' % (n, p['cle']): p['version'] for n, f in l.items() for p in f['paquet'].get('pres', [])}}


def adresses_du_metier(nom):
    """(lieu, entrée) de chaque devanture qui se sert du métier ; un intérieur à part n'en est pas."""
    return [(n, p) for n, l in fiches().items() for p in l['paquet'].get('pres', []) if p.get('metier') == nom and 'aPart' not in p]


def verifier_versions(nom):
    """T749 : une adresse déjà bâtie pour une autre version du métier change de paquet, donc de version : sinon les téléphones gardent l'ancien sous le même nom."""
    v, vieilles = metiers()[nom]['version'], []
    for n, p in adresses_du_metier(nom):
        f = os.path.join(SORTIE, '%s-pres-%s-v%d.txt' % (n, p['cle'], p['version']))
        if not os.path.exists(f): continue
        d = zlib.decompress(base64.b64decode(open(f, 'rb').read())[4:]); m = json.loads(d[8:8 + int.from_bytes(d[4:8], 'little')]).get('metier')
        if m and (m['nom'], m['version']) != (nom, v): vieilles.append('%s : %s (v%d, faite pour %s v%d)' % (n, p['cle'], p['version'], m['nom'], m['version']))
    if vieilles: raise SystemExit('métier %s v%d : rien n\'est écrit ; monter d\'abord `version` de ces adresses dans leur fiche, et effacer leur ancien paquet : %s ; ou tout d\'un coup : `python3 tools/lieux/lieu.py --metier %s`' % (nom, v, ' ; '.join(vieilles), nom))


def verifier_pres(tous):
    connus = metiers()
    for nom, f in tous.items():
        l = f['paquet'].get('pres', [])
        if len({p.get('cle') for p in l}) < len(l): raise SystemExit('%s : deux `paquet.pres` ont la même `cle`' % nom)
        for p in l:
            if not set(CHAMPS_PRES[:-2]) <= set(p) or not re.fullmatch(r'[a-z0-9]+', p['cle']) or p['demi'] <= 0 or abs(p['nx'] ** 2 + p['ny'] ** 2 - 1) > 1e-4:
                raise SystemExit('%s : une entrée de `paquet.pres` a cle (a-z, 0-9), version, x, y, nx, ny (normée), demi > 0 : %s' % (nom, p))
            if 'aPart' in p and 'metier' in p: raise SystemExit('%s : %s est un intérieur à part (`aPart`) et a encore `metier` : le retirer, tout doit être dans son paquet' % (nom, p['cle']))
            if p.get('auto') and 'aPart' in p: raise SystemExit('%s : %s est un intérieur à part : la pose automatique (`auto`) n\'y touche pas' % (nom, p['cle']))
            if 'aPart' in p and not (p['aPart'].get('demande') and p['aPart'].get('date')): raise SystemExit('%s : %s : `aPart` dit la demande du propriétaire (`demande`) et sa date (`date`)' % (nom, p['cle']))
            if p.get('metier', next(iter(connus))) not in connus: raise SystemExit('%s : métier inconnu : %s (tools/lieux/commun/metiers.json)' % (nom, p['metier']))


def chemin_verrou(nom, cle): return os.path.join(LIEUX, nom, 'a-part-%s.json' % cle)


def verrou(nom, p):
    """B1109, B1115 : ce avec quoi le paquet d'un intérieur à part a été bâti (`fiche` : son entrée ; `sources` : empreintes du code qui le
    dessine), ou None tant qu'il n'a pas été bâti."""
    f = chemin_verrou(nom, p['cle'])
    return json.load(open(f, encoding='utf-8')) if p['aPart'].get('sha256') and os.path.exists(f) else None


def sources(nom):
    """B1109 : {fichier : empreinte} du code qui dessine les devantures d'un lieu : ce que sa recette importe, de proche en proche, dans
    `tools/lieux/commun` et `tools/map`. La recette elle-même n'y est pas : c'est elle que l'on change sur demande."""
    recette = os.path.join(DEPOT, 'tools', 'lieux', nom, 'pres.py'); dossiers = [os.path.join(DEPOT, 'tools', 'lieux', 'commun'), os.path.join(DEPOT, 'tools', 'map')]
    vus, reste = {}, [recette]
    while reste:
        for n in ast.walk(ast.parse(open(reste.pop(), 'rb').read())):
            for m in [a.name for a in n.names] if isinstance(n, ast.Import) else [n.module] if isinstance(n, ast.ImportFrom) and n.module else []:
                for d in dossiers:
                    f = os.path.join(d, m.split('.')[0] + '.py'); r = os.path.relpath(f, DEPOT).replace(os.sep, '/')
                    if r not in vus and os.path.exists(f): vus[r] = hashlib.sha256(open(f, 'rb').read()).hexdigest(); reste.append(f)
    return dict(sorted(vus.items()))


def verifier_place(nom, p):
    """B1115 : tant que son paquet n'est pas rebâti, l'entrée d'un intérieur à part ne change en rien : le jeu la place et coupe le lieu d'après elle."""
    v = verrou(nom, p)
    if not v: return
    avant, ici = v['fiche'], {k: x for k, x in p.items() if k != 'aPart'}
    bouge = ['%s : %s à la construction, %s dans la fiche' % (k, *(json.dumps(d[k], ensure_ascii=False) if k in d else 'absent' for d in (avant, ici))) for k in sorted({*avant, *ici}) if avant.get(k) != ici.get(k)]
    if bouge: raise SystemExit('%s : intérieur à part %s : son paquet n\'a pas été bâti pour cette fiche (%s) : remettre ces valeurs, ou, à la demande du propriétaire, `--pres --refaire-a-part %s` (monter d\'abord `version` s\'il est en ligne)' % (nom, p['cle'], ' ; '.join(bouge), p['cle']))


def verifier_a_part(nom, fiche, refaire=(), accepter=False):
    """T749 : les intérieurs à part (`aPart`) sont figés. Refuse tout si le paquet de l'un manque, n'est plus celui de sa marque ou si sa fiche a
    changé ; rend les clés à ne pas rebâtir. `refaire` : les boutiques que l'ordre `--refaire-a-part` nomme ; l'ordre s'arrête si le code qui les
    dessine a changé depuis leur paquet, sauf `accepter` (`--accepter-les-changements`)."""
    verifier_pres({nom: fiche}); l = [p for p in fiche['paquet'].get('pres', []) if 'aPart' in p]; inconnues = sorted(set(refaire) - {p['cle'] for p in l})
    if inconnues: raise SystemExit('%s : --refaire-a-part %s : aucune boutique à part de ce nom' % (nom, ', '.join(inconnues)))
    gardees = [p for p in l if p['cle'] not in refaire]
    for p in l:
        if p['cle'] not in refaire or accepter or not p['aPart'].get('sha256'): continue
        v = verrou(nom, p); g = os.path.relpath(chemin_verrou(nom, p['cle']), RACINE)
        if not v: raise SystemExit('%s : intérieur à part %s : %s manque, on ne sait pas avec quoi son paquet a été bâti : le reprendre dans Git, ou ajouter `--accepter-les-changements`' % (nom, p['cle'], g))
        ici = sources(nom); bouge = sorted(f for f in {*v['sources'], *ici} if v['sources'].get(f) != ici.get(f))
        if bouge: raise SystemExit('%s : intérieur à part %s : rien n\'est écrit ; ont changé depuis son paquet : %s. Le rebâtir les ferait entrer dans son dedans. Les regarder (`git log -p -- <fichier>`), puis, si le propriétaire les veut ici, ajouter `--accepter-les-changements`' % (nom, p['cle'], ', '.join(bouge)))
    for p in gardees:
        verifier_place(nom, p); f = os.path.join(SORTIE, '%s-pres-%s-v%d.txt' % (nom, p['cle'], p['version'])); sha = p['aPart'].get('sha256')
        if not os.path.exists(f): raise SystemExit('%s : intérieur à part %s : %s manque : le reprendre dans Git, ou, à la demande du propriétaire, `--pres --refaire-a-part %s`' % (nom, p['cle'], os.path.basename(f), p['cle']))
        if hashlib.sha256(open(f, 'rb').read()).hexdigest() != sha: raise SystemExit('%s : intérieur à part %s : %s n\'est pas le paquet de sa marque : le reprendre dans Git, ou, à la demande du propriétaire, `--pres --refaire-a-part %s`' % (nom, p['cle'], os.path.basename(f), p['cle']))
        if not verrou(nom, p): raise SystemExit('%s : intérieur à part %s : %s manque : le reprendre dans Git' % (nom, p['cle'], os.path.relpath(chemin_verrou(nom, p['cle']), RACINE)))
    return [p['cle'] for p in gardees]


def noter_verrou(nom, p):
    ecrire(chemin_verrou(nom, p['cle']), json.dumps({'fiche': {k: v for k, v in p.items() if k != 'aPart'}, 'sources': sources(nom)}, ensure_ascii=False, indent=1) + '\n')


def noter_a_part(nom, cle, sha):
    """Écrit l'empreinte dans la marque de la boutique `cle`, sans toucher au reste de la fiche."""
    f = os.path.join(LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read()
    for m in re.finditer(r'\{', t):
        try: o, fin = json.JSONDecoder().raw_decode(t, m.start())
        except ValueError: continue
        if o.get('cle') == cle and 'aPart' in o: break
    else: raise SystemExit('%s : pas de boutique à part %s' % (nom, cle))
    bout = t[m.start():fin]
    if 'sha256' in o['aPart']: bout = re.sub(r'("sha256"\s*:\s*)"[^"]*"', lambda q: q[1] + '"%s"' % sha, bout)
    else: bout = re.sub(r'("aPart"\s*:\s*\{\s*)', lambda q: q[1] + '"sha256": "%s", ' % sha, bout)
    ecrire(f, t[:m.start()] + bout + t[fin:])


def engins(nom, fiche):
    """T563 : les places des vélos et des scooters du paquet construit (`vie.velos`, `vie.scooters`), pour le catalogue : le jeu les connaît dès le départ."""
    f = os.path.join(SORTIE, nom_paquet(nom, fiche))
    if not os.path.exists(f): return {}
    d = zlib.decompress(base64.b64decode(open(f, 'rb').read())[4:])
    vie = json.loads(d[8:8 + int.from_bytes(d[4:8], 'little')])['vie']
    return {cle: vie[cle] for cle in ('velos', 'scooters') if vie.get(cle)}


def _js(v):
    return json.dumps(v, ensure_ascii=False, separators=(', ', ': '))


# T1241 : ce qu'un lieu sans rue ne déclare pas (la même liste que client/test/lieu/chaine.mjs)
RELIE = ('parent', 'liens', 'carrefour', 'repli', 'sansPlace', 'retourA', 'cedeA', 'prendA', 'rasante', 'aCote')


def verifier_chaine(tous):
    """T381 : une fiche dont `catalogue.parent` nomme un autre lieu s'ouvre derrière lui (docs/domaines/zones.md, « Chained zones »)."""
    rangs = [f['rang'] for f in tous.values()]
    if len(set(rangs)) < len(rangs): raise SystemExit('deux lieux ont le même `rang` : %s' % ', '.join('%s %d' % (n, f['rang']) for n, f in tous.items() if rangs.count(f['rang']) > 1))
    for nom, f in tous.items():
        c = f['catalogue']; p = c.get('parent')
        for b in c['aire']:
            if len(b) not in (4, 5): raise SystemExit('%s : une boîte de `aire` a 4 nombres, ou 5 avec son angle en degrés : %s' % (nom, b))
        if not (c.get('carte') or {}).get('noms'): raise SystemExit('%s : `catalogue.carte.noms` manque : le vrai nom du lieu et son point, écrits sur la carte du joueur' % nom)
        # T500 : les liens, portes de plus vers d'autres lieux ; T582 : plusieurs par paire, chacune après la première avec son `nom`
        for l in c.get('liens', []):
            a = l.get('avec')
            if set(l) - {'nom'} != {'avec', 'x', 'y', 'nx', 'ny'}: raise SystemExit('%s : un lien a les champs avec, x, y, nx, ny (et nom) : %s' % (nom, l))
            if a not in tous or a == nom: raise SystemExit('%s : lien vers un lieu inconnu : %s' % (nom, a))
            # toutes les portes de la paire : la parenté, puis les liens des deux côtés ; au plus une sans nom, des noms tous différents
            paire = [e.get('nom') for e in c['liens'] if e.get('avec') == a] + [e.get('nom') for e in tous[a]['catalogue'].get('liens', []) if e.get('avec') == nom]
            if a == p or tous[a]['catalogue'].get('parent') == nom: paire.append(None)
            if len(set(paire)) < len(paire): raise SystemExit("%s : plus d'une porte avec %s : la première sans `nom`, chacune des autres avec le sien" % (nom, a))
            if abs(l['nx'] ** 2 + l['ny'] ** 2 - 1) > 1e-4: raise SystemExit('%s : lien vers %s : direction non normée' % (nom, a))
            if tous[a]['catalogue'].get('sansRue'): raise SystemExit('%s : lien vers %s, un lieu sans rue' % (nom, a))
            if not f.get('horsJeu') and tous[a].get('horsJeu'): raise SystemExit('%s : lien vers %s, qui est hors du jeu' % (nom, a))
        # T582 : le carrefour, voisines qui chargent ensemble (une voisine pas encore construite est permise)
        g = c.get('carrefour', [])
        if not isinstance(g, list) or len(g) > 4 or len(set(g)) < len(g) or nom in g or not all(isinstance(x, str) for x in g):
            raise SystemExit('%s : `carrefour` est une liste de 4 noms de lieux voisins au plus : %s' % (nom, g))
        if c.get('fermeture') == 'aucune' and not c.get('sansRue'): raise SystemExit('%s : `fermeture` "aucune" : seulement pour un lieu sans rue (`sansRue`)' % nom)
        if c.get('sansRue'):                                                        # T1241 : on n'y vient que par un saut depuis la carte
            trop = [k for k in RELIE if k in c]
            if trop: raise SystemExit('%s : lieu sans rue : à retirer du catalogue : %s' % (nom, ', '.join(trop)))
            if c['fermeture'] != 'aucune' or c['porte'] != -2: raise SystemExit('%s : lieu sans rue : `fermeture` "aucune" et `porte` -2' % nom)
            continue
        if p is None: continue
        if p in tous and tous[p]['catalogue'].get('sansRue'): raise SystemExit('%s : son parent %s est un lieu sans rue' % (nom, p))
        if p not in tous: raise SystemExit('%s : parent inconnu : %s' % (nom, p))
        if f['rang'] <= tous[p]['rang']: raise SystemExit('%s : `rang` doit suivre celui de son parent %s (%d)' % (nom, p, tous[p]['rang']))
        if c.get('fermeture') != 'barriere' or c.get('porte') != -2: raise SystemExit('%s : derrière un parent, `fermeture` "barriere" et `porte` -2' % nom)


def generer():
    """Écrit shared/lieux/<nom>.ts (un par fiche) et index.ts, et retire ceux qui n'ont plus de fiche."""
    os.makedirs(CATALOGUE, exist_ok=True)
    tous = fiches()
    verifier_chaine(tous); verifier_pres(tous)
    # B1115 : le catalogue ne publie pas une place que le paquet d'un intérieur à part n'a pas
    for nom, f in tous.items():
        for p in f['paquet'].get('pres', []):
            if 'aPart' in p: verifier_place(nom, p)
    for nom, f in tous.items():
        zone = {'nom': nom, 'version': f['paquet']['version'], **f['catalogue']}
        zone.update(engins(nom, f))
        # T600 : les paquets annexes des passages, d'après la recette de la fiche
        if f['paquet'].get('annexes'): zone['annexes'] = [{k: a[k] for k in ('voisin', 'porte', 'version', 'portee') if k in a} for a in f['paquet']['annexes']]
        # T736 : une recette propre aux paquets peut suivre ces champs dans la fiche ; elle ne va pas au catalogue
        if f['paquet'].get('pres'): zone['pres'] = [{k: p[k] for k in CHAMPS_PRES if k in p} for p in f['paquet']['pres']]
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
    t = ENTETE % 'tools/lieux/commun/metiers.json' + '/** T741 (docs/lieux/devantures-hd.md) : la version du paquet de chaque métier, le dedans commun à ses devantures. */\nexport const METIERS: Record<string, number> = {\n' + ''.join("  %s: %d,\n" % (n, m['version']) for n, m in sorted(metiers().items())) + '};\n'
    open(os.path.join(CATALOGUE, 'metiers.ts'), 'w', encoding='utf-8').write(t)
    for f in glob.glob(os.path.join(CATALOGUE, '*.ts')):
        n = os.path.basename(f)[:-3]
        if n not in ('index', 'metiers') and n not in tous: os.remove(f)


def relief(nom, fiche):
    """T1241 (B1645) : la grille de hauteurs que `paquet.relief` nomme (fichier JSON du dossier du lieu, docs/lieux/fiche.md), contrôlée, à écrire
    telle quelle dans `sim.relief` ; None sans cette clé."""
    f = fiche['paquet'].get('relief')
    if f is None: return None
    if not isinstance(f, str) or not re.fullmatch(r'[A-Za-z0-9_-]+\.json', f): raise SystemExit('%s : `paquet.relief` nomme un fichier .json du dossier du lieu : %s' % (nom, f))
    chemin = os.path.join(LIEUX, nom, f)
    if not os.path.exists(chemin): raise SystemExit('%s : relief : %s manque' % (nom, os.path.relpath(chemin, RACINE)))
    g = json.load(open(chemin, encoding='utf-8')); nombre = lambda v: type(v) in (int, float) and math.isfinite(v)
    if not isinstance(g, dict) or set(g) - {'//'} != {'x0', 'y0', 'pas', 'nx', 'ny', 'cap', 'z'}: raise SystemExit('%s : relief : %s a les champs x0, y0, pas, nx, ny, cap, z' % (nom, f))
    if not all(nombre(g[k]) for k in ('x0', 'y0', 'cap', 'pas')) or g['pas'] <= 0 or not all(type(g[k]) is int and g[k] >= 2 for k in ('nx', 'ny')):
        raise SystemExit('%s : relief : x0, y0, cap finis, pas > 0, nx et ny entiers de 2 au moins' % nom)
    if not isinstance(g['z'], list) or len(g['z']) != g['nx'] * g['ny']: raise SystemExit('%s : relief : %d hauteurs attendues (nx × ny)' % (nom, g['nx'] * g['ny']))
    if not all(type(v) is int for v in g['z']): raise SystemExit('%s : relief : hauteurs en centimètres entiers' % nom)
    return {k: v for k, v in g.items() if k != '//'}


def empreinte_relief(nom, fiche):
    return hashlib.sha256(open(os.path.join(LIEUX, nom, fiche['paquet']['relief']), 'rb').read()).hexdigest()


def empreinte(nom, fiche):
    """Note, à côté de la fiche, de quoi le paquet a été construit : la vérification (client/test/lieux.test.mjs) la compare."""
    sha = lambda f: hashlib.sha256(open(os.path.join(SORTIE, f), 'rb').read()).hexdigest()
    annexes, pres = ({f: sha(f) for f in noms(nom, fiche) if os.path.exists(os.path.join(SORTIE, f))} for noms in (noms_annexes, noms_pres))
    ecrire(os.path.join(LIEUX, nom, 'empreinte.json'),
        json.dumps({'paquet': fiche['paquet'], 'sha256': sha(nom_paquet(nom, fiche)), **({'relief': empreinte_relief(nom, fiche)} if fiche['paquet'].get('relief') else {}), **({'annexes': annexes} if annexes else {}), **({'pres': pres} if pres else {})}, ensure_ascii=False, indent=1) + '\n')
