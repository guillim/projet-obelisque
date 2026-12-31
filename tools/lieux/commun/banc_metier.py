"""T776 (docs/lieux/devantures-hd.md, « Un métier sans adresse ») : les boutiques de démonstration d'un métier, derrière une devanture neutre.

  python3 tools/lieux/commun/banc_metier.py [<métier>...] [--json]     # sans navigateur ni adresse : mesures et défauts, code 1 s'il y en a
  python3 tools/lieux/commun/banc_metier.py --sonde [<métier>...]      # quelques secondes : la sonde (`sonde_metier.py`) sur `DEMOS` et `MODELE`
  python3 tools/lieux/commun/banc_metier.py --adresse [<lieu> [<clé>]] # la sonde sur ce que pose une vraie adresse, sinon sur toutes

Le module du métier (`metier_<nom>.py`) les déclare dans `DEMOS` : {'etroite': …, 'large': …}, chacune avec `largeur` (m), `salle` (les arguments
de sa `salle`), `pieces` (comme `MODELE`), et au besoin `porte` (s0, s1) et `lampes`. Le banc photo (`client/test/banc-metier.mjs`) les pose sur
une adresse dans une copie temporaire du dépôt ; rien d'ici n'entre dans le paquet d'un lieu."""
import json, math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]

import etalages_pres as E
import fiches
import pres_paquets as PP
import sonde_metier as SO
from devanture_pres import Atelier
from etalages_pres import SOL

ADRESSE = ('malesherbes', 'paulino')                                              # l'adresse HD que le banc habille : 11 m de façade, à l'ombre
LARGEURS = {'etroite': (4.0, 5.0), 'large': (9.0, 11.0)}
DEDANS = 4500                                                                     # triangles du dedans : le dehors d'une vraie adresse en demande 1 500 environ
DEHORS_TEXTURES = 1_468_006                                                       # 1,4 Mio : ce que l'atlas et les reflets d'une vraie devanture prennent des 4 Mio
MATIERES = {'cadre': ((58, 60, 64), 'peint', 0.1, 0.4, 0.0, 0), 'pierre': ((196, 186, 168), 'pierre', 0.14, 0.9, 0.0, 1), 'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3), 'seuil': ((150, 144, 136), 'pierre', 0.16, 0.9, 0.0, 8)}


def adresse():
    lieu, cle = ADRESSE
    return next(p for p in fiches.fiches()[lieu]['paquet']['pres'] if p['cle'] == cle)


def devanture(A, porte, marge, haut):
    """La devanture neutre : glaces dans un châssis gris, porte s'il y en a une, bandeau nu ; de la pierre sur `marge` m de chaque côté."""
    L = A.L; A.part = 'menuiserie'
    bords = [(0.15, L - 0.15)] if not porte else [(0.15, porte[0] - 0.1), (porte[1] + 0.1, L - 0.15)]
    for a, b in bords:
        if b - a < 0.4: continue
        E.soubassement(A, a, b, 0.42, 'cadre', 0.08); E.cadre(A, a, b, 0.42, 2.66, 'cadre', max(1, round((b - a) / 1.9))); E.glace(A, a, b, 0.42, 2.66, 0.0)
    coupures = [0.0, L - 0.15] if not porte else [0.0, porte[0] - 0.1, porte[1], L - 0.15]
    for x in coupures: A.bloc(x, x + (0.15 if x in (0.0, L - 0.15) else 0.1), -0.07, 0.09, SOL, 2.66, 'cadre', 'fgd', 0.9)
    if porte: E.porte(A, porte[0], porte[1], 2.66, 'cadre', 'laiton', horaires=False)
    A.bloc(0, L, -0.07, 0.11, 2.66, haut, 'cadre', 'fb', 1.4)
    if marge > 0.05:
        for a, b in ((-marge, 0.0), (L, L + marge)): A.bloc(a, b, -0.07, 0.12, SOL, haut, 'pierre', 'fgd', 1.2)


def recette(M, demo, haut):
    """Comme une recette d'adresse : des bouts `a`, `b` de la façade à l'atelier, à cuire. La boutique tient au milieu, à sa largeur."""
    def f(a, b):
        L = math.dist(a, b); marge = max(0.0, (L - demo['largeur']) / 2); t = (b - a) / L
        A = Atelier('banc', a + t * marge, b - t * marge, MATIERES, {}, demo.get('lampes', M.LAMPES), M.AMBIANCE, M.CHAUD, metier=M.palette(), taille=(592, 200), y0=0, libres=((512, 0, 592, 200),))
        E.voiles(A); M.salle(A, **demo['salle']); M.poser(A, demo['pieces']); devanture(A, demo.get('porte'), marge, haut)
        # le jeu pose les pièces depuis le début de la façade de l'adresse, pas depuis celui de la boutique : après la cuisson, on les décale
        cuire = A.cuire
        def cuire_puis_decaler(profondeur, h):
            cuire(profondeur, h); A.poses = [(n, s + marge, *r) for n, s, *r in A.poses]
        A.cuire = cuire_puis_decaler; return A
    return f

# ---------------------------------------------------------------- la sonde (T850, B1230 ; `sonde_metier.py`)
def monter(M, q, dehors=True):
    """La boutique `q` (une de `DEMOS`, ou le modèle) dans l'atelier, à sa largeur, sans lumière."""
    A = Atelier('banc', (0, 0), (q['largeur'], 0), MATIERES, {}, (), M.AMBIANCE, M.CHAUD, metier=M.palette(), taille=(592, 200), y0=0, libres=((512, 0, 592, 200),))
    E.voiles(A); M.salle(A, **q['salle']); M.poser(A, q['pieces'])
    if dehors: devanture(A, q.get('porte'), 0, 3.5)
    return A


def sonder(M, q, dehors=True): return SO.sonder(M, monter(M, q, dehors), [q['porte']] if dehors and q.get('porte') else [])


def sonder_adresse(lieu, cle):
    """[phrase] : la même sonde sur ce que la recette d'une adresse (`tools/lieux/<lieu>/pres.py`) pose vraiment, sans rien cuire ni écrire."""
    p = next(q for q in fiches.fiches()[lieu]['paquet']['pres'] if q['cle'] == cle); portes, vraie = [], E.porte
    def porte(A, s0, s1, *a, **o): portes.append((s0, s1)); return vraie(A, s0, s1, *a, **o)
    E.porte = porte
    try: A = PP.charger(lieu).RECETTES[cle][0](*PP.coins(p))
    finally: E.porte = vraie
    return SO.sonder(PP.importlib.import_module('metier_' + p['metier']), A, portes)


def adresses(lieu=None, cle=None):
    """[(lieu, clé)] : les devantures HD qui portent un métier ; tous les lieux si `lieu` est vide."""
    l = [(n, p['cle']) for n, f in sorted(fiches.fiches().items()) for p in f.get('paquet', {}).get('pres', ()) if p.get('metier') and lieu in (None, n) and cle in (None, p['cle'])]
    if not l: raise SystemExit('aucune devanture HD de métier : %s' % ' '.join(x for x in (lieu, cle) if x))
    return l


def sonder_metier(nom):
    """{'etroite', 'large', 'modele' : [phrase]}"""
    M = PP.importlib.import_module('metier_' + nom)
    return {**{c: sonder(M, q) for c, q in M.DEMOS.items()}, 'modele': sonder(M, dict(largeur=M.L, salle=getattr(M, 'SALLE', {}), pieces=M.MODELE), False)}


def mesurer(nom):
    """{'metier': …, 'demos': {clé: chiffres}, 'defauts': [phrases]} : tout ce que le métier doit tenir, sans rien écrire."""
    import annexe as AN
    d = {'metier': None, 'demos': {}, 'defauts': []}; defaut = d['defauts'].append; M = PP.importlib.import_module('metier_' + nom)
    P, mat, mailles, faire = PP.atelier_metier(nom, fiches.metiers().get(nom) or {'version': 1}); b64 = faire()
    tri = {m['nom']: PP.triangles([m]) for m in mailles}; m = {'version': 1, 'sha': '0' * 12, 'mat': mat['nom'], 'gpu': P.octets(), 'tri': tri}
    d['metier'] = {'pieces': len(mailles), 'octets': len(b64), 'gpu': P.octets()}
    if len(b64) > PP.OCTETS: defaut('paquet du métier : %d octets sur %d' % (len(b64), PP.OCTETS))
    if P.octets() > PP.TEXTURES - DEHORS_TEXTURES: defaut('atlas du métier : %.2f Mio, au plus %.2f (le dehors a les autres)' % (P.octets() / 1048576, (PP.TEXTURES - DEHORS_TEXTURES) / 1048576))
    if nom in fiches.metiers():                                                   # le paquet livré est celui de ces pièces-là
        f = os.path.join(fiches.SORTIE, fiches.nom_metier(nom, fiches.metiers()[nom]['version']))
        livre = {q['nom']: q['tri'] for q in AN.lire(f)[0]['mailles']} if os.path.exists(f) else None
        if livre != tri: defaut('paquet du métier absent ou d\'autres pièces que son module : python3 tools/lieux/lieu.py --metier ' + nom)
    demos = getattr(M, 'DEMOS', {})
    if set(demos) != set(LARGEURS): defaut('DEMOS doit avoir %s, il a %s' % (sorted(LARGEURS), sorted(demos)))
    p = adresse(); vues = []
    for cle in sorted(set(demos) & set(LARGEURS)):
        q = demos[cle]; bas, haut = LARGEURS[cle]
        if not {'largeur', 'salle', 'pieces'} <= set(q): defaut('%s : il faut `largeur`, `salle` et `pieces`' % cle); continue
        if not bas <= q['largeur'] <= haut: defaut('%s : %.2f m de large, attendu de %g à %g' % (cle, q['largeur'], bas, haut)); continue
        inconnues = sorted({n for n, *_ in q['pieces']} - set(M.PIECES))
        if inconnues: defaut('%s : pièces inconnues de PIECES : %s' % (cle, ', '.join(inconnues))); continue
        if not q['pieces']: defaut('%s : aucune pièce posée' % cle)
        vues.append(sorted((n, *(round(v, 2) for v in r)) for n, *r in q['pieces']))
        try:
            a, b = PP.coins(p); A = recette(M, q, p['haut'])(a, b); A.cuire(M.PROF, M.HAUT); marge = (math.dist(a, b) - q['largeur']) / 2
            dehors = sorted({n for n, s, *_ in A.poses if not marge - 0.3 <= s <= marge + q['largeur'] + 0.3})
            if dehors: defaut('%s : pièces posées hors de la boutique : %s' % (cle, ', '.join(dehors)))
            _, octets, total, gpu = PP.assembler(ADRESSE[0], {**p, 'metier': nom}, A, {nom: m})
        except SystemExit as e: defaut('%s : %s' % (cle, e)); continue
        lus = A.mailles(); dehors = (len(lus[0]['idx']) + len(lus[-1]['idx'])) // 3
        r = d['demos'][cle] = {'triangles': total, 'dedans': total - dehors, 'dehors': dehors, 'gpu': gpu, 'octets': len(octets)}
        if r['dedans'] > DEDANS: defaut('%s : %d triangles dedans, au plus %d' % (cle, r['dedans'], DEDANS))
        if total > PP.TRIANGLES: defaut('%s : %d triangles, au plus %d' % (cle, total, PP.TRIANGLES))
        if gpu > PP.TEXTURES: defaut('%s : %.2f Mio de textures, au plus 4' % (cle, gpu / 1048576))
        for l in sonder(M, q) if total <= PP.TRIANGLES else (): defaut('%s : %s' % (cle, l))                         # la boutique modèle, jamais vue, n'est dite que par --sonde
        if len(octets) > PP.OCTETS: defaut('%s : %d octets, au plus %d' % (cle, len(octets), PP.OCTETS))
    if len(vues) == 2 and vues[0] == vues[1]: defaut('les deux démonstrations ont le même agencement')
    return d


def dire(nom, d):
    m = d['metier']; print('métier %s : %d pièces, %d octets sur %d, atlas %.2f Mio' % (nom, m['pieces'], m['octets'], PP.OCTETS, m['gpu'] / 1048576))
    for cle, r in d['demos'].items():
        print('  %-8s %d triangles sur %d (dedans %d sur %d, dehors neutre %d), %.2f Mio sur 4, paquet d\'adresse %d octets sur %d' % (cle, r['triangles'], PP.TRIANGLES, r['dedans'], DEDANS, r['dehors'], r['gpu'] / 1048576, r['octets'], PP.OCTETS))
    for q in d['defauts']: print('  DÉFAUT : ' + q)


if __name__ == '__main__':
    if '--adresse' in sys.argv:
        vus = {'%s %s' % q: sonder_adresse(*q) for q in adresses(*[a for a in sys.argv[1:] if not a.startswith('--')])}
        if '--json' in sys.argv: print(json.dumps(vus, ensure_ascii=False))
        else: [print('%s : %s' % (n, 'rien' if not l else '%d défaut(s)' % len(l)), *l, sep='\n  ') for n, l in vus.items()]
        sys.exit(any(vus.values()))
    noms = [a for a in sys.argv[1:] if a not in ('--json', '--sonde')] or fiches.modules_metiers()
    if '--sonde' in sys.argv:
        vus = {n: sonder_metier(n) for n in noms}
        if '--json' in sys.argv: print(json.dumps(vus, ensure_ascii=False))
        else: [print('%s, %s : %s' % (n, c, 'rien' if not l else '%d défaut(s)' % len(l)), *l, sep='\n  ') for n, d in vus.items() for c, l in d.items()]
        sys.exit(any(l for d in vus.values() for l in d.values()))
    tous = {n: mesurer(n) for n in noms}
    if '--json' in sys.argv: print(json.dumps(tous, ensure_ascii=False))
    else: [dire(n, d) for n, d in tous.items()]
    sys.exit(any(d['defauts'] for d in tous.values()))
