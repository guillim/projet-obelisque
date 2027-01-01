"""T1300 : une rue entière garnie d'une seule commande, sans reprise à la main (docs/lieux/devantures-hd.md, « Une rue entière : la commande »).

  python3 tools/lieux/commun/pres_auto.py <lieu> --rue

1. relève et trie ; 2. inscrit et bâtit tout ce qui est possible, et coupe le lieu ; 3. passe les boutiques aux essais du jeu (`ESSAIS`, les vrais, par vitest, sans navigateur) :
celle qui échoue essaie les autres garnitures de son métier (`variante`), et si aucune ne tient, elle est laissée de côté avec sa raison (`ecartee`, `devantures.json`) et la rue est recoupée d'où elle est
partie ; puis les murs des voisins, une seule fois, et les raccords de ces voisins ; 4. la vue de loin : `pres_coupe.autos` et la photo de chaque pièce ; 5. les essais encore, `t758` et `t666` avec eux ; 6. le compte. Aucune borne n'est écrite ici : seuls les essais jugent.
Une boutique déjà livrée ou faite à la main ne change jamais : si un essai la refuse, l'outil s'arrête et le dit."""
import collections, glob, hashlib, json, math, os, re, subprocess, tempfile, time

import annexe as AN
import fiches
import pres_auto as PA

CLIENT = os.path.join(PA.ICI, '..', '..', '..', 'client')
ESSAIS, ENSEMBLE = ('t743', 't995', 'b1108'), ('t758', 't666')
VARIANTES = 12                                                                    # au-delà, les garnitures reviennent (`Plan`, T1230b)
# Ce que l'essai mesurait, en clair ; le premier motif trouvé dans l'argument de son `expect` donne la raison.
RAISONS = [('A.lus', 'sommets lus'), ('A.pire', 'clarté'), ('g.attributes.color.array', 'étoile de soleil'), ('tri', 'triangles'), ('copies', 'garniture en double'), ('pieces', 'garniture'), ('gris', 'mur'), ('reste', 'mur'), ('hauts', 'coupe trop haute')]


# ---------------------------------------------------------------- les essais du jeu
def lancer(fichiers, filtre=None):
    """Ces essais, par vitest : [(fichier, titre, mesure, message, obtenu)] des refus. S'arrête s'ils ne tournent pas : un essai qui ne part pas ne dit rien de la rue."""
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, 'essais.json'); q = subprocess.run(['npx', 'vitest', 'run', *fichiers, *(['-t', filtre] if filtre else []), '--reporter=./test/pose-rapport.mjs'], cwd=CLIENT, env={**os.environ, 'POSE_RAPPORT': f}, capture_output=True, text=True)
        if not os.path.exists(f): raise SystemExit('essais %s : vitest n\'a rien rendu (`npm ci` dans client/ ?)\n%s' % (' '.join(fichiers), (q.stdout + q.stderr)[-1500:]))
        r = json.load(open(f, encoding='utf-8'))
    if r['arrets']: raise SystemExit('essais %s : arrêtés avant la fin : %s' % (' '.join(fichiers), ' ; '.join(r['arrets'])[:1500]))
    if manque := [x for x in fichiers if not any(e['fichier'].startswith(x) for e in r['essais'])]: raise SystemExit('essais %s : aucun n\'a tourné' % ' '.join(manque))
    return [(e['fichier'], e['titre'], x['mesure'], x['message'], x['obtenu']) for e in r['essais'] if not e['vert'] for x in e['erreurs'] or [{'mesure': '', 'message': 'refusé', 'obtenu': ''}]]
MURS = ('mur', 'coupe trop haute')
def pourquoi(mesure): return next((r for m, r in RAISONS if re.search(r'\b' + re.escape(m) + r'\b', mesure)), 'essai')
def essayer(nom, ensemble=False):
    """Les refus des essais pour cette rue. `t995` compare les boutiques entre elles : il tourne entier."""
    return lancer(['t743', 'b1108'], r'%s[ ,]' % nom) + lancer(['t995', *(ENSEMBLE if ensemble else ())])
def raccords(nom, versions):
    """Les refus des essais de raccord et de porte qui lisent la rue, ou un lieu que la pose a changé : une vue lointaine taillée n'a plus les sommets du paquet qu'elle représente (T1300)."""
    changes = [nom] + [n for n, v in fiches.versions().items() if n in fiches.fiches() and versions.get(n) != v]; motif = re.compile(r"['\"](%s)['\"]" % '|'.join(changes))
    l = [os.path.basename(f) for q in ('*raccord*', '*porte*') for f in glob.glob(os.path.join(CLIENT, 'test', q + '.test.mjs')) if motif.search(open(f, encoding='utf-8').read())]
    return ['%s, « %s » : %s' % (f.split('-')[0], titre, message.split('\n')[0]) for f, titre, _, message, _ in lancer(sorted(set(l)))] if l else []
def accorder(nom, l, loin, versions):
    """Un raccord refusé parce que la vue lointaine d'un voisin a été taillée pour des boutiques neuves (`loin`) : elles s'en vont, le raccord reste. Rend s'il y en a eu."""
    if not (refus := raccords(nom, versions)): return False
    if not loin: raise SystemExit('%s : un raccord ne tient plus, et aucune boutique neuve n\'y touche : %s' % (nom, ' ; '.join(refus)))
    for p in l:
        if p['cle'] in loin: PA.ecarter(nom, p, 'raccord', 'sa salle taille la vue lointaine de %s ; %s' % (', '.join(loin[p['cle']]), refus[0][:200]))
    return True
def lire_refus(nom, refus, cles):
    """{clé: (raison, détail, la garniture y peut quelque chose)} pour les boutiques `cles` que ces refus nomment, et les refus qui n'en nomment aucune."""
    fautes, seuls = {}, []
    for fichier, titre, mesure, message, obtenu in refus:
        tout = '\n'.join((titre, message, obtenu)); paires = re.findall(r'%s (\w+) et %s (\w+)' % (nom, nom), tout)
        if paires: ici = [b if b in cles else a for a, b in paires if a in cles or b in cles]      # la seconde change de garniture ; déjà livrée, c'est la première
        else: ici = [c for c in cles if re.search(r'\b%s,? %s\b' % (nom, c), tout) or re.search(r'^(\w*Error: )?%s: ' % c, message)]
        if not ici: seuls.append('%s, « %s » : %s' % (fichier.split('-')[0], titre, message[:300])); continue
        essai = fichier.split('-')[0]; raison = 'retour du mur' if essai == 'b1108' else 'garniture en double' if paires else pourquoi(mesure)
        detail = '%s, %s' % (essai, 'la même garniture que %s' % ', '.join(sorted({a if b == c else b for a, b in paires for c in ici if c in (a, b)})) if paires else '%s')
        for c in ici: fautes.setdefault(c, (raison, detail if paires else detail % dire(message, '[\n%s\n]' % '\n'.join(l) if (l := [x for x in obtenu.split('\n') if re.search(r'\b%s,? %s\b' % (nom, c), x)]) else obtenu), bool(paires) or raison not in ('retour du mur', *MURS, 'essai')))
    return fautes, seuls
def dire(message, obtenu=''):
    if l := re.findall(r'^ *"(.*?)",?$', obtenu, re.M) if obtenu[:1] == '[' else []: return '%s%s' % (l[0][:120], ' (et %d de plus)' % (len(l) - 1) if len(l) > 1 else '')      # une liste, telle que vitest l'écrit : une ligne par chaîne
    m = re.search(r'expected (-?[\d.]+)\S* to be (greater|less) than (or equal to )?(-?[\d.]+)', message)
    if re.search(r'expected (true|false) to be', message): return 'condition non tenue'      # vitest ne donne que « expected false to be true »
    if not m: return message.split('\n')[0][:160]
    a, b = (('%.3f' % float(x)).rstrip('0').rstrip('.').replace('.', ',') for x in (m[1], m[4])); return '%s mesuré, il faut %s que %s' % (a, 'plus' if m[2] == 'greater' else 'moins', b)


# ---------------------------------------------------------------- les garnitures essayées
def maison(l, vues, p):
    """Les façades de la même maison que `p` : un seul décor pour toutes (T1063)."""
    nu = lambda q: re.sub(r'\d+$', '', vues[q['cle']]['boutique']) if q['cle'] in vues else q['cle']
    return [q for q in l if q is p or q.get('auto') and q['metier'] == p['metier'] and nu(q) == nu(p) and math.dist((p['x'], p['y']), (q['x'], q['y'])) < 25]
def octets(nom, p):
    with open(PA.paquet_de(nom, p), 'rb') as f: return hashlib.sha256(f.read()).hexdigest()
def tamiser(nom, neuves, murs=True):
    """Passe les boutiques aux essais, change la garniture de celles qui échouent, et écarte celles qu'aucune ne sauve. Rend les écartées. `murs=False` : les voisins ne sont pas encore coupés, leurs murs ne comptent pas."""
    import pres_paquets as PP
    lire = lambda: [p for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')]; vues = PA.releve(nom); debut = {p['cle']: p['variante'] for p in lire()}; vus, dehors, rates = {}, {}, {}; suivante = lambda c: next((v for k in range(1, VARIANTES) if (v := (debut[c] + k) % VARIANTES) not in vus[c]), None)
    while True:
        l = lire(); fautes, seuls = lire_refus(nom, [r for r in essayer(nom) if murs or pourquoi(r[2]) not in MURS], [p['cle'] for p in l])
        for p in l:
            if p['cle'] in neuves and PA.ETOILES.get(p['cle']): fautes.setdefault(p['cle'], ('étoile de soleil', 'aucune place à 24 cm près n\'éteint %s' % ', '.join(PA.ETOILES[p['cle']]), True))
        if seuls: raise SystemExit('%s : un essai échoue sans nommer une boutique de la rue, rien n\'est écarté : %s' % (nom, ' ; '.join(seuls)))
        if livrees := {c: q[1] for c, q in fautes.items() if c not in neuves}: raise SystemExit('%s : des boutiques déjà livrées échouent, l\'outil n\'y touche pas : %s' % (nom, livrees))
        if not fautes: return dehors
        change = {}
        for c, (raison, detail, garniture) in fautes.items():
            p = next(q for q in l if q['cle'] == c); soeurs = maison(l, vues, p); faites = vus.setdefault(c, {}); faites[p['variante']] = (raison, detail); rates.setdefault(c, {})[octets(nom, p)] = (raison, detail)
            if c in change: continue
            suite = suivante(c) if garniture and all(q['cle'] in neuves for q in soeurs) else None
            if suite is None:
                raison, detail = faites[debut[c]]; dehors[c] = raison; PA.ecarter(nom, p, raison, detail + (' ; %d garnitures essayées' % len(faites) if len(faites) > 1 else '')); change.update({q['cle']: debut[q['cle']] for q in soeurs if q is not p and q['variante'] != debut[q['cle']]})
            else: change.update({q['cle']: suite for q in soeurs})
        f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); l = json.load(open(f, encoding='utf-8'))['paquet']['pres']
        for p in l:
            if p.get('auto') and p['cle'] in change and p['variante'] != change[p['cle']]: print('%s : %s ; garniture %d essayée' % (p['cle'], ' : '.join(fautes[p['cle']][:2]) if p['cle'] in fautes else 'suit sa maison', change[p['cle']])); p['variante'] = change[p['cle']]
        PA.inscrire(nom, f, open(f, encoding='utf-8').read(), l); m = PA.metiers(sorted({p['metier'] for p in l if p['cle'] in change}))
        for p in l:
            if (c := p['cle']) not in change: continue
            try:
                PP.paquet(nom, p, None, m)
                while len(maison(l, vues, p)) == 1 and (deja := rates.get(c, {}).get(octets(nom, p))):      # la même pièce qu'une déjà refusée : inutile de repasser les essais
                    vus[c][p['variante']] = deja
                    if (v := suivante(c)) is None: break
                    p['variante'] = v; PP.paquet(nom, p, None, m)
                PA.FAITS[nom, c] = PA.signature(nom, p)
            except PA.Refus as e: vus.setdefault(p['cle'], {})[p['variante']] = ('garniture', str(e)); PA.ETOILES[p['cle']] = ['une garniture que la sonde refuse']      # bâtie avec l'ancienne : elle repasse au tour suivant
        PA.inscrire(nom, f, open(f, encoding='utf-8').read(), l); fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom])


# ---------------------------------------------------------------- d'où la rue est partie
class Depart:
    """Les paquets des lieux, leurs fiches, leur photo : tout ce qu'une coupe change ici et chez les voisins. Une boutique écartée après coup laisserait ses murs rangés chez eux (`oter`) : on recoupe depuis le départ."""
    def __init__(self, nom):
        self.siens = [os.path.join(fiches.LIEUX, nom, f) for f in ('fiche.json', 'devantures.json', 'pres.py')]; self.motif = [os.path.join(fiches.LIEUX, '*', f) for f in ('fiche.json', 'simple.json', 'empreinte.json', 'avant-photos.zon')] + [os.path.join(fiches.CATALOGUE, '*.ts')]
        self.lus = {f: open(f, 'rb').read() for f in self.fichiers()}; self.nom, self.version = nom, fiches.fiche(nom)['paquet']['version']
    def fichiers(self): return {f for m in self.motif for f in glob.glob(m)} - set(self.siens) | {os.path.join(fiches.SORTIE, fiches.nom_paquet(n, f)) for n, f in fiches.fiches().items() if f.get('paquet') and os.path.exists(os.path.join(fiches.SORTIE, fiches.nom_paquet(n, f)))}
    def rendre(self):
        for f in self.fichiers() - set(self.lus): os.remove(f)
        for f, b in self.lus.items():
            if not os.path.exists(f) or open(f, 'rb').read() != b: fiches.ecrire(f, b)
        f = os.path.join(fiches.LIEUX, self.nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); voulu = json.loads(t); v = voulu['paquet']['version']; voulu['paquet']['version'] = self.version
        if v != self.version: fiches.ecrire(f, next(n for m in re.finditer(r'("version"\s*:\s*)%d\b' % v, t) if json.loads(n := t[:m.start()] + m[1] + str(self.version) + t[m.end():]) == voulu))
def mesures(nom):
    f = fiches.fiches()[nom]; ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, f)); doc, _ = AN.lire(ici)
    return dict(version=f['paquet']['version'], octets=os.path.getsize(ici), triangles=sum(m['tri'] for m in doc['mailles']), textures=sum(t['l'] * t['h'] * (t['c'] or 4) for t in doc['tex']) / 786432)


# ---------------------------------------------------------------- la vue de loin
def regler(nom, **cles):
    """Écrit ces clés dans `paquet.pres_coupe` de la fiche (None : l'ôte) ; le reste du fichier ne bouge pas."""
    f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); voulu = json.loads(t); r = voulu['paquet']['pres_coupe']; r.update(cles); [r.pop(k) for k in list(r) if r[k] is None]
    for u in re.finditer(r'"pres_coupe"\s*:\s*(?=\{)', t):
        _, j = json.JSONDecoder().raw_decode(t, u.end()); neuf = t[:u.end()] + json.dumps(r, ensure_ascii=False) + t[j:]
        if json.loads(neuf) == voulu: return fiches.ecrire(f, neuf)
    raise SystemExit('%s : `pres_coupe` introuvable dans sa fiche' % nom)
def surplus(nom): f = fiches.fiches()[nom]; return mesures(nom)['octets'] - f['catalogue'].get('octetsMax', 2097152)
def tenir(nom):
    """T1312 : un lieu au-dessus de son plafond est refusé en entier par le jeu, et `t743` accuserait toutes ses boutiques. Ses tableaux sont alors mieux tassés (`annexe.serrer`, mêmes octets une fois ouvert) ; s'il dépasse encore, l'outil s'arrête sans rien écarter."""
    if (n := surplus(nom)) <= 0: return
    if not fiches.fiches()[nom]['paquet']['pres_coupe'].get('serre'):
        import pres_paquets as PP
        print('%s : %d octets au-dessus de son plafond, tableaux serrés (`pres_coupe.serre`)' % (nom, n)); regler(nom, serre=True); PP.construire(nom, paquets=False); fiches.generer(); n = surplus(nom)
    if n > 0: raise SystemExit('%s : le lieu dépasse son plafond de %d octets avec ces boutiques : rien n\'est écarté' % (nom, n))
def nommer(nom):
    """Une rue neuve : ses maillages de devantures dans `pres_coupe.entiers`, où la photo cherche la glace."""
    r = fiches.fiches()[nom]['paquet']['pres_coupe']; doc, _ = AN.lire(os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiches.fiches()[nom])))
    if not r['entiers']: regler(nom, entiers=[m['nom'] for m in doc['mailles'] if m['nom'].startswith(nom + '-boutiques-') and m['nom'] not in r['tailles'] + r['fonds']])
def photographier(nom):
    """`pres_coupe.autos`, puis la photo de chaque pièce dans la devanture simple. L'outil des photos baisse leur finesse jusqu'à ce que le lieu ne pèse pas plus que sans elles ; s'il n'y arrive pas même au plus bas, la rue reste sans, et c'est dit."""
    import pres_paquets as PP
    fiche = fiches.fiches()[nom]; etat = os.path.join(fiches.LIEUX, nom, 'simple.json'); lire = lambda: json.load(open(etat, encoding='utf-8')) if os.path.exists(etat) else {}; avant = lire(); depart = Depart(nom)
    regler(nom, autos=True); pourquoi = None
    try:
        PP.construire(nom, paquets=False); e = lire(); limite = fiche['catalogue'].get('octetsMax', 2097152)
        if e['apres' if 'apres' in e else 'avant'] and mesures(nom)['octets'] > e['avant']['octets']: pourquoi = 'le lieu pèse plus avec ses photos que sans, même au plus bas'
        elif mesures(nom)['octets'] > limite: pourquoi = 'le lieu dépasse %d octets' % limite
        elif avant.get('baies') and e['densite'] < avant['densite']: pourquoi = 'les photos des devantures faites à la main perdraient en finesse (%.1f texels/m au lieu de %.1f)' % (e['densite'], avant['densite'])
    except SystemExit as x: pourquoi = str(x)
    if pourquoi: print('VUE DE LOIN IMPOSSIBLE : %s : %s ; la rue garde sa devanture peinte au loin' % (nom, pourquoi)); depart.rendre(); regler(nom, autos=None); PP.construire(nom, paquets=False)
    fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom]); return pourquoi


# ---------------------------------------------------------------- la rue
def rue(nom, refusees):
    """La rue entière. `refusees` {clé: pourquoi} : celles que le tri n'a pas retenues."""
    debut = time.time(); autos = lambda: {p['cle'] for p in fiches.fiches()[nom]['paquet'].get('pres', []) if p.get('auto')}; depart, avant = Depart(nom), mesures(nom); versions = fiches.versions()
    livrees = {p['cle'] for p in fiches.fiches()[nom]['paquet'].get('pres', []) if p.get('auto') and os.path.exists(PA.paquet_de(nom, p))}; poids = {}; etape = lambda t: print('--- %s (%.0f s)' % (t, time.time() - debut), flush=True)
    while True:
        PA.poser(nom); voulues = autos()
        if not voulues: raise SystemExit('%s : aucune boutique possible' % nom)
        etape('%d boutiques à bâtir' % len(voulues)); depart.rendre(); nommer(nom); PA.batir(nom, livrees, voisins=False); tenir(nom); etape('essais'); tamiser(nom, voulues - livrees, murs=False)
        if autos() != voulues: etape('%d écartées : la rue est recoupée d\'où elle est partie' % len(voulues - autos())); continue
        etape('murs des voisins'); vues = {c: v for c, v in PA.releve(nom).items() if c in voulues - livrees}; loin = PA.intrus(nom, vues, loin=True); l = [p for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')]; reste = PA.intrus(nom, PA.degager(nom, l, sien=False))
        if set(reste) & livrees: raise SystemExit('un mur caché traverse encore : %s' % reste)
        for p in l:
            if p['cle'] in reste: PA.ecarter(nom, p, 'mur', 'un mur traverse encore sa salle (%s)' % ', '.join(reste[p['cle']]))
        fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom])
        if not reste and accorder(nom, l, loin, versions): pass
        elif not reste: etape('essais, murs compris'); tamiser(nom, voulues - livrees)
        if autos() != voulues: etape('%d écartées : la rue est recoupée d\'où elle est partie' % len(voulues - autos())); continue
        etape('vue de loin'); flou = photographier(nom); etape('essais, vue de loin comprise'); fautes, seuls = lire_refus(nom, essayer(nom, True), sorted(voulues)); seuls += raccords(nom, versions)
        if seuls or set(fautes) & livrees: raise SystemExit('%s : essais refusés, à lire : %s' % (nom, ' ; '.join(seuls + ['%s : %s' % (c, q[1]) for c, q in fautes.items()])))
        if not fautes: break
        for p in [p for p in fiches.fiches()[nom]['paquet']['pres'] if p['cle'] in fautes]: PA.ecarter(nom, p, *fautes[p['cle']][:2])
        regler(nom, autos=None)
    apres, vues, l = mesures(nom), PA.releve(nom), autos(); raisons = collections.Counter(v['ecartee']['raison'] for v in vues.values() if 'ecartee' in v); tri = collections.Counter(re.split(r' [:(]', q)[0] for c, q in refusees.items() if 'ecartee' not in vues.get(c, {}) and c not in l)
    e = json.load(open(os.path.join(fiches.LIEUX, nom, 'simple.json'), encoding='utf-8')); hd = [os.path.getsize(PA.paquet_de(nom, p)) for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')]
    etape('fini'); print('%s : %d façades, %d posées, %d laissées de côté' % (nom, len(vues), len(l), len(vues) - len(l)))
    for q, n in (raisons + tri).most_common(): print('  %3d %s' % (n, q))
    print('lieu v%d → v%d : %d → %d octets, %d → %d triangles, textures %.3f → %.3f Mio' % (avant['version'], apres['version'], avant['octets'], apres['octets'], avant['triangles'], apres['triangles'], avant['textures'], apres['textures']))
    print('%d paquets de boutique : %d octets, le plus lourd %d' % (len(hd), sum(hd), max(hd))); print('vue de loin : %s' % ('impossible, %s' % flou if flou else '%.1f texels/m' % e['autos']['densite']))
    neuves = fiches.versions(); print('voisins recoupés : %s' % (', '.join('%s v%d → v%d' % (n, v, neuves[n]) for n, v in versions.items() if n != nom and n in fiches.fiches() and neuves[n] != v) or 'aucun'))
