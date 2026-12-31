"""T717 : bâtir plusieurs lieux de front sans changer un octet (docs/lieux/fiche.md, « Commandes »).

Un lieu lit les paquets de ses voisins : deux lieux liés ne se bâtissent jamais en même temps, l'enfant passe avant le parent, et le résultat est celui de la même suite l'un après l'autre.
Chaque construction note les fichiers des lieux qu'elle ouvre (`noter`, posé par fiches.py) : on sait donc, sans le supposer, laquelle a lu un paquet que le voisin a changé depuis."""
import hashlib, os, re, sys, threading

MARQUE = re.compile(rb'"sha256"\s*:\s*"[^"]*"\s*,?\s*')


def noter(journal):
    """Écrit dans `journal` chaque ouverture (L) et chaque remplacement (E) de fichier du processus, dans l'ordre."""
    d = os.open(journal, os.O_WRONLY | os.O_APPEND | os.O_CREAT)
    def crochet(quoi, a):
        if quoi == 'open' and isinstance(a[0], (str, bytes)): sens, f = 'E' if isinstance(a[1], str) and a[1][:1] in ('w', 'x') else 'L', a[0]
        elif quoi == 'os.rename': os.write(d, ('E%s\n' % os.path.realpath(os.fsdecode(a[0]))).encode()); sens, f = 'E', a[1]
        elif quoi == 'os.remove': sens, f = 'E', a[0]                              # T758 : l'ancienne version qu'il efface
        else: return
        os.write(d, ('%s%s\n' % (sens, os.path.realpath(os.fsdecode(f)))).encode())
    sys.addaudithook(crochet)


def entrees(journal):
    """(les fichiers lus avant d'avoir été écrits par la construction elle-même, ceux qu'elle a écrits)."""
    lus, ecrits = set(), set()
    for l in open(journal, encoding='utf-8').read().splitlines() if os.path.exists(journal) else []:
        if l[0] == 'E': ecrits.add(l[1:])
        elif l[1:] not in ecrits: lus.add(l[1:])
    return lus, ecrits


def etat(dossiers):
    """{fichier: empreinte} de tout ce qu'une construction peut écrire et une autre lire."""
    r = {}
    for d in dossiers:
        for racine, _, F in os.walk(d):
            if os.path.basename(racine) == '__pycache__': continue
            for f in F:
                if f.endswith('.provisoire'): continue                            # fiches.ecrire, d'une construction en cours
                f = os.path.realpath(os.path.join(racine, f))
                t = open(f, 'rb').read()
                if os.path.basename(f) == 'fiche.json': t = MARQUE.sub(b'', t)      # T749 : l'empreinte d'un intérieur à part, que sa construction y note
                r[f] = hashlib.sha256(t).digest()
    return r


def mots(v):
    """Tous les textes d'une fiche, clefs comprises."""
    if isinstance(v, str): return {v}
    if isinstance(v, dict): return set(v).union(*map(mots, v.values()))
    return set().union(*map(mots, v)) if isinstance(v, list) else set()


def ordre(noms, fiches):
    """Les enfants d'abord (docs/domaines/zones.md), puis le rang. Le nom demandé deux fois n'est bâti qu'une."""
    def fond(n):
        k = 0
        while n: n = fiches[n]['catalogue'].get('parent'); k += 1
        return k
    return sorted(set(noms), key=lambda n: (-fond(n), fiches[n]['rang']))


def liens(noms, fiches):
    """{nom: ceux avec qui il ne se bâtit pas en même temps} : la fiche de l'un nomme l'autre ; `royale` prête son écorce à tous."""
    M = {n: mots(fiches[n]) for n in noms}
    return {a: {b for b in noms if a != b and (b in M[a] or a in M[b] or 'royale' in (a, b))} for a in noms}


def passe(noms, lies, batir, de_front):
    """Bâtit `noms` dans l'ordre, `de_front` à la fois au plus ; un lieu attend tout voisin qui le précède. Rend ceux qui ont échoué ; après un échec, rien ne démarre plus."""
    verrou, finis, partis, rates, erreurs = threading.Condition(), set(), set(), [], []
    def tache():
        while True:
            with verrou:
                while True:
                    if rates or erreurs or len(partis) == len(noms): return
                    n = next((n for i, n in enumerate(noms) if n not in partis and all(m in finis for m in noms[:i] if m in lies[n])), None)
                    if n: break
                    verrou.wait()
                partis.add(n)
            try: bon = batir(n)
            except BaseException as e: bon = False; erreurs.append(e)             # rendue au fil principal, plus bas
            with verrou: finis.add(n); bon or rates.append(n); verrou.notify_all()
    F = [threading.Thread(target=tache) for _ in range(min(de_front, len(noms)))]
    for f in F: f.start()
    for f in F: f.join()
    if erreurs: raise erreurs[0]
    return rates


def tournee(noms, lies, batir, lus, etat, de_front, tours=1, dire=print):
    """Bâtit `noms`, puis (`tours` > 1) refait ceux dont une entrée a changé depuis leur départ, jusqu'à ce qu'il n'y en ait plus. `lus(nom)` : ce que rend `entrees` pour sa dernière construction.
    Rend (échecs, ceux qui restent à refaire)."""
    depart, reste, verrou = {}, list(noms), threading.Lock()
    def un(n):
        e = etat()
        with verrou: depart[n] = e
        return batir(n)
    for t in range(1, tours + 1):
        if tours > 1: dire('tour %d : %s' % (t, ', '.join(reste)))
        if r := passe(reste, lies, un, de_front): return r, []
        fin = etat()
        # un fichier apparu ou disparu compte pour tous : une construction peut avoir regardé s'il existait sans l'ouvrir
        def perime(n): L, E = lus(n); return any(depart[n].get(f) != fin.get(f) for f in L) or bool((depart[n].keys() ^ fin.keys()) - E)
        reste = [n for n in noms if perime(n)]
        if not reste: break
    return [], reste
