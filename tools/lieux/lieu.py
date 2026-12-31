#!/usr/bin/env python3
"""Une seule entrée pour un lieu (T362, docs/lieux/fiche.md) : relevé, construction, catalogue, compte rendu.

  python3 tools/lieux/lieu.py <nom>... [--releve]       # reconstruit les paquets et shared/lieux/ (--releve : retélécharge d'abord) ; plusieurs noms : de front, l'enfant avant le parent (T717)
  python3 tools/lieux/lieu.py <nom>... --essai          # T1043 : bâtit pour voir ; `lieu.py --remettre` rend ensuite fiche, catalogue et paquets comme avant
  python3 tools/lieux/lieu.py <nom>... --tours          # recommence ceux qui ont lu un paquet changé depuis, jusqu'à ce que plus rien ne bouge
  python3 tools/lieux/lieu.py <nom> --nouveau --style rue|boulevard|jardin --cadre x0,x1,y0,y1 [--porte x,y,nx,ny] [--sans-rue] [--releve]   # --sans-rue : T1241, joint par la carte seulement ; `--porte` : son point (le milieu du cadre, vers le nord, sinon)
  python3 tools/lieux/lieu.py <nom> --annexes            # T600 : ne refait que les annexes, sur le paquet déjà construit
  python3 tools/lieux/lieu.py <nom> --pres               # T737 : ne refait que les devantures proches et leur coupe, sur le paquet déjà construit
  python3 tools/lieux/lieu.py --metier <métier>         # T758 : un dedans commun (boulangerie, restaurant) et tous les lieux qui le portent, photos des devantures simples comprises ; monte les versions déjà en ligne
  python3 tools/lieux/lieu.py <nom> --pres --refaire-a-part <cle>   # T749 : rebâtit un intérieur à part (demande du propriétaire), sinon jamais touché
  python3 tools/lieux/lieu.py --catalogue               # ne refait que shared/lieux/ (aucun relevé)
  python3 tools/lieux/lieu.py <nom>|concorde --notables # édifices notables du relevé brut (docs/lieux/notables.md) ; ne bâtit rien

Repère du jeu : origine = obélisque, x vers le jardin, y vers la Madeleine, mètres. Il faut numpy et pillow (avec WebP).
LIEUX_RACINE=<dossier> : la fiche, le catalogue et le paquet sont écrits là, hors du jeu (essai)."""
import argparse, json, os, subprocess, sys, tempfile

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, 'commun'))
sys.path.insert(0, os.path.join(ICI, '..', 'map'))
import essai as E  # noqa: E402
import fiches as F  # noqa: E402
import tournee as T  # noqa: E402

CARTE = os.path.join(ICI, '..', 'map')

PREMIER_JET = 0.75
TOURS = 6                   # au-delà, deux lieux se renvoient leurs changements sans fin : c'est à dire, pas à attendre
PAR_LIEU = 1.5e9            # octets de mémoire comptés par construction de front


def bbox(cadre):
    """Emprise en degrés (ouest, sud, est, nord) d'un cadre du jeu, avec 10 m de marge."""
    from zones import projection
    c = json.load(open(os.path.join(CARTE, 'concorde.json'), encoding='utf-8'))
    lat0, lon0 = c['origin']
    P = projection()
    ex, ny = P((lat0, lon0 + 1e-3)), P((lat0 + 1e-3, lon0))
    det = ex[0] * ny[1] - ny[0] * ex[1]
    x0, x1, y0, y1 = cadre
    pts = [(lon0 + 1e-3 * (x * ny[1] - ny[0] * y) / det, lat0 + 1e-3 * (ex[0] * y - x * ex[1]) / det) for x in (x0 - 10, x1 + 10) for y in (y0 - 10, y1 + 10)]
    return [round(min(p[0] for p in pts), 4), round(min(p[1] for p in pts), 4), round(max(p[0] for p in pts), 4), round(max(p[1] for p in pts), 4)]


def nouveau(nom, cadre, porte, style, hauteur, sans_rue=False):
    """Fiche d'un brouillon : la sortie et sa fermeture viennent du bord de la place que touche le cadre ; l'aire est écrite par la construction."""
    import plan_lieu as P
    f = os.path.join(F.LIEUX, nom, 'fiche.json')
    if os.path.exists(f): raise SystemExit('ce lieu existe déjà : %s' % f)
    rang = 1 + max((v['rang'] for v in F.fiches().values()), default=0)
    if sans_rue and not porte: porte = [round((cadre[0] + cadre[1]) / 2, 2), round((cadre[2] + cadre[3]) / 2, 2), 0, 1]
    s = P.SORTIES[P.sortie_de(cadre)] if not porte else dict(zip(('x', 'y', 'nx', 'ny'), porte), porte=-1, gorge=5.0, remplace=[])
    pied = style == 'jardin' or s['porte'] < 0
    cat = {'octetsMax': 2 * 1024 * 1024, 'fermeture': 'grille' if s['porte'] < 0 else 'lisses', 'porte': s['porte'], 'proto': 2, **({'pietons': True} if pied else {}), **{k: s[k] for k in ('x', 'y', 'nx', 'ny')}, 'aire': [],
           'carte': {'noms': [[nom.replace('-', ' ').capitalize(), round((cadre[0] + cadre[1]) / 2), round((cadre[2] + cadre[3]) / 2)]], **({'jardin': True} if style == 'jardin' else {})}}
    if s.get('murs'): cat['murs'] = s['murs']
    if sans_rue: cat.update(sansRue=True, fermeture='aucune', porte=-2)
    fiche = {'//': 'Brouillon de lieu.py --nouveau : `aire`, `voile`, `coiffes`, `ecran` sont réécrits à chaque construction, sauf ceux que nomme `style.main`.', 'rang': rang,
             'paquet': {'version': 1, 'constructeur': 'brouillon', 'releve': {'bbox': bbox(cadre), 'cadre': cadre, 'opencities': True}, 'style': {'genre': style, 'gorge': s['gorge'], 'hauteur': hauteur, **({} if style == 'jardin' else {'maisons': True, 'flancs': True})}},
             'catalogue': {**cat, 'remplace': s['remplace']}}
    os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(json.dumps(fiche, ensure_ascii=False, indent=2) + '\n')


def part_prise(nom, fiche):
    """La plus grande part prise : octets, ou triangles au pire endroit (tout maillage fixe, et les copies à leur niveau de détail)."""
    import base64, struct, zlib
    brut = open(os.path.join(F.SORTIE, F.nom_paquet(nom, fiche)), 'rb').read(); d = zlib.decompress(base64.b64decode(brut)[4:]); n = struct.unpack('<I', d[4:8])[0]; doc = json.loads(d[8:8 + n]); base = 8 + n
    tri = {m['nom']: m['tri'] for m in doc['mailles']}; fixe = sum(m['tri'] for m in doc['mailles'] if not m.get('modele')); C = []
    for i in doc.get('inst', []):
        o, k = i['poses']; v = struct.unpack('<%df' % k, d[base + o:base + o + 4 * k]); C.append(([(v[a], v[a + 2]) for a in range(0, k, 5)], [(0, tri.get(i['modele'], 0))] + [(m, tri.get(q, 0)) for q, m in i.get('niveaux') or []]))
    pire = 0
    for x, z in [(b[0] + a * b[2], -(b[1] + c * b[3])) for b in doc['sim']['aire'] for a in (-0.8, -0.4, 0, 0.4, 0.8) for c in (-0.8, -0.4, 0, 0.4, 0.8)]:
        pire = max(pire, sum([t for m, t in niv if m <= ((x - a) ** 2 + (z - b) ** 2) ** 0.5][-1] for P, niv in C for a, b in P))
    return max((len(brut) / fiche['catalogue']['octetsMax'], 'octets'), ((fixe + pire) / 60000, 'triangles'))


def lancer(*args, journal=None, sortie=None):
    env = {**os.environ, 'PYTHONPATH': os.pathsep.join([os.path.join(ICI, 'commun'), CARTE]), **({'LIEUX_JOURNAL': journal} if journal else {})}
    subprocess.run([sys.executable, os.path.join(CARTE, args[0]), *args[1:]], check=True, env=env, stdout=sortie, stderr=sortie and subprocess.STDOUT)


def commande_releve(nom, tous):
    """Quel script retélécharge le relevé d'un lieu : celui de l'extrait qu'il lit (`releve_de`, T556, B1311)."""
    source = tous[nom]['paquet'].get('releve_de', nom)
    # la rue Royale lit l'extrait OpenStreetMap brut ; les autres lieux, le relevé complet de releves.py
    if 'osm_bbox' in tous[source]['paquet']: return ['zones.py', source, '--fetch']
    return ['releves.py', source, '--dossier', os.path.join(CARTE, 'data'), '--fetch']


def de_front():
    """Combien de constructions à la fois : les cœurs libres, et ce que tient la mémoire libre."""
    n = F.coeurs()
    if os.path.exists('/proc/meminfo'): n = min(n, int(next(l for l in open('/proc/meminfo') if l.startswith('MemAvailable')).split()[1]) * 1024 // int(PAR_LIEU))
    return max(1, n)


def batir(noms, tours=1, annexes=False, pres=False, refaire=(), accepter=False, essai=False):
    """T717 : construit les lieux (paquet, puis annexes de passage : T600) et refait `shared/lieux/` une seule fois."""
    tous = F.fiches(); noms = T.ordre(noms, tous)
    for n in noms: F.verifier_a_part(n, tous[n], refaire, accepter)      # T749 : avant d'écrire quoi que ce soit
    with tempfile.TemporaryDirectory() as d:
        journal = lambda n: os.path.join(d, n + '.journal')
        def un(n):
            if os.path.exists(journal(n)): os.remove(journal(n))
            f = open(os.path.join(d, n + '.txt'), 'w+', encoding='utf-8') if len(noms) > 1 else None      # un seul lieu : son compte rendu défile
            try:
                if not annexes and not pres: lancer('zones.py', n, journal=journal(n), sortie=f)
                if tous[n]['paquet'].get('annexes') and not pres: lancer(os.path.join(ICI, 'commun', 'annexe.py'), n, journal=journal(n), sortie=f)
                if tous[n]['paquet'].get('pres'): lancer(os.path.join(ICI, 'commun', 'pres_paquets.py'), n, *([] if pres else ['--coupe']), *('--refaire-a-part=' + c for c in refaire), *(['--accepter-les-changements'] if accepter else []), journal=journal(n), sortie=f)      # T737 : la découpe des annexes vient d'ôter celle des devantures
                elif not pres: lancer(os.path.join(ICI, 'commun', 'pres_auto.py'), n, '--ouvrir', sortie=f)      # B1477 : ses murs cachés qui traversent une boutique posée chez un voisin ; `pres_paquets` le fait lui-même
                return True
            except subprocess.CalledProcessError: return False
            finally:
                if f: f.seek(0); print('\n=== %s\n%s' % (n, f.read()), end='', flush=True); f.close()
        def lus(n): L, E = T.entrees(journal(n)); return (L - E if pres else L), E      # T758 : --pres relit puis réécrit le paquet du lieu, `simple.json` et `avant-photos.zon` ; ce n'est pas un voisin qui a changé
        rates, reste = (T.passe(noms, T.liens(noms, tous), un, de_front()), []) if pres and len(noms) > 1 else T.tournee(noms,      # T758 : --pres ne lit aucun voisin
                                  T.liens(noms, tous), un, lus, lambda: T.etat([F.LIEUX, F.SORTIE]), de_front(), tours, lambda q: print(q, flush=True))
    if rates: raise SystemExit('échec : %s' % ', '.join(rates))
    F.generer()
    if reste and not essai: print('\nà refaire, ou relancer avec --tours (un paquet ou une fiche lus ont changé depuis) : %s' % ', '.join(reste))
    return reste


def main():
    a = argparse.ArgumentParser()
    a.add_argument('noms', nargs='*', metavar='nom'); a.add_argument('--tours', action='store_true'); a.add_argument('--releve', action='store_true'); a.add_argument('--nouveau', action='store_true'); a.add_argument('--catalogue', action='store_true'); a.add_argument('--notables', action='store_true'); a.add_argument('--annexes', action='store_true'); a.add_argument('--pres', action='store_true'); a.add_argument('--metier', metavar='metier'); a.add_argument('--refaire-a-part', action='append', default=[], metavar='cle'); a.add_argument('--accepter-les-changements', action='store_true'); a.add_argument('--essai', action='store_true'); a.add_argument('--remettre', action='store_true')
    liste = lambda s: [float(v) for v in s.split(',')]
    a.add_argument('--cadre', type=liste); a.add_argument('--porte', type=liste); a.add_argument('--hauteur', type=float, default=20.0); a.add_argument('--style', choices=('rue', 'boulevard', 'jardin'), default='rue')
    a.add_argument('--sans-rue', action='store_true')
    o = a.parse_args()
    if o.sans_rue and not o.nouveau: a.error('--sans-rue : avec --nouveau')
    if o.catalogue: F.generer(); return
    if o.remettre:
        if len(sys.argv) != 2: a.error('--remettre : seul, il sait ce que l\'essai a changé')
        E.remettre(); return
    if o.essai and (o.nouveau or o.metier or o.tours or o.refaire_a_part): a.error('--essai : avec des noms de lieux, --annexes ou --pres seulement')
    avant = F.versions()
    if o.metier:                                                                   # T758 : un dedans commun, et tous ses lieux, photos comprises
        if len(sys.argv) != 3: a.error('--metier <métier> : seul, il trouve ses lieux lui-même')
        lancer(os.path.join(ICI, 'commun', 'pres_paquets.py'), '--metier', o.metier); o.pres, o.noms = True, sorted({n for n, _ in F.adresses_du_metier(o.metier)})
        if not o.noms: print('métier %s : aucune adresse' % o.metier); F.generer(); return
    if not o.noms: a.error('nom du lieu attendu')
    if o.refaire_a_part and (not o.pres or len(o.noms) > 1 or o.nouveau): a.error('--refaire-a-part : avec --pres, un seul lieu')
    if o.accepter_les_changements and not o.refaire_a_part: a.error('--accepter-les-changements : avec --refaire-a-part')
    if o.nouveau and len(o.noms) > 1: a.error('--nouveau : un lieu à la fois')
    if o.notables:
        import notables as N
        for nom in o.noms:
            if o.releve and nom == 'concorde': N.releve(nom)
            N.lancer(nom)
        return
    if o.nouveau:
        if not o.cadre: a.error('--nouveau demande --cadre')
        nouveau(o.noms[0], o.cadre, o.porte, o.style, o.hauteur, o.sans_rue)
    tous = F.fiches()
    for nom in o.noms:
        fiche = tous.get(nom) or a.error('lieu inconnu : %s' % nom)
        if o.releve:
            lancer(*commande_releve(nom, tous))
    if o.nouveau:                                                                  # un premier jet laisse un quart des octets et des triangles aux passes de détail
        nom = o.noms[0]; lancer('zones.py', nom)
        for allege in range(1, 5):
            part, quoi = part_prise(nom, F.fiches()[nom])
            if part <= PREMIER_JET: break
            print('premier jet à %d %% (%s), au-dessus de %d %% : allégé d\'un cran (style.allege %d)' % (100 * part, quoi, 100 * PREMIER_JET, allege))
            f = os.path.join(F.LIEUX, nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['paquet']['style']['allege'] = allege
            open(f, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + '\n'); lancer('zones.py', nom)
        print('premier jet : %d %% du plafond (%s), %d %% visés' % (100 * part_prise(nom, F.fiches()[nom])[0], part_prise(nom, F.fiches()[nom])[1], 100 * PREMIER_JET)); F.generer(); reste = []
    elif o.essai: reste = E.essayer(lambda: batir(o.noms, 1, o.annexes, o.pres, essai=True))
    else: reste = batir(o.noms, TOURS if o.tours else 1, o.annexes, o.pres, o.refaire_a_part, o.accepter_les_changements)
    lourds, tous, ici = 0, F.fiches(), F.versions(); montees = ['%s v%d -> v%d' % (q, avant[q], v) for q, v in ici.items() if avant.get(q, v) != v]
    print('\nversions montées : %s' % (' ; '.join(montees) + ' (%s)' % ('essai : `python3 tools/lieux/lieu.py --remettre` avant de commiter' if o.essai else '`git add -A client/public/zones tools/lieux shared/lieux`') if montees else 'aucune'))
    for nom in o.noms:
        paquet = os.path.join(F.SORTIE, F.nom_paquet(nom, tous[nom])); n, plafond = os.path.getsize(paquet), tous[nom]['catalogue']['octetsMax']; lourds += n > plafond
        print('\n%s : %s, %d octets sur %d%s' % (nom, os.path.relpath(paquet, F.RACINE), n, plafond, ' : AU-DESSUS DU PLAFOND' if n > plafond else ''))
    if lourds or o.tours and reste: sys.exit(1)


if __name__ == '__main__':
    main()
