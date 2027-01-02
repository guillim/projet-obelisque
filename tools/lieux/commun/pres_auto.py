"""T995 : l'intérieur standard du métier posé tout seul derrière une devanture simple (docs/lieux/devantures-hd.md, « Pose automatique »).

  python3 tools/lieux/commun/pres_auto.py <lieu>                  # relève le lieu et dit ce qu'il ferait de chaque boutique ; n'ajoute rien
  python3 tools/lieux/commun/pres_auto.py <lieu> --poser [clé …]  # inscrit ces boutiques (ou toutes les possibles) dans la fiche, `auto`
  python3 tools/lieux/commun/pres_auto.py <lieu> --batir          # les bâtit, elles seules, et refait la coupe du lieu ; `lieu.py <lieu> --pres` les bâtit avec les autres
  python3 tools/lieux/commun/pres_auto.py <lieu> --retirer clé …  # ôte ces boutiques posées : fiche, paquet et coupe du lieu ; la devanture simple reste
  python3 tools/lieux/commun/pres_auto.py <lieu> --rue            # T1300 : la rue entière d'une seule commande, essais et vue de loin compris (`pres_rue.py`)

Le dehors reste celui de la devanture simple : piles, enseigne, store, corniche ne bougent pas. Entre les piles, sous le bandeau, ses cartes peintes cèdent à un
châssis, un soubassement et une porte en relief, à ses couleurs (`vcFlat`, aucune texture), et à la pièce du métier. Rien n'est dessiné par boutique : la place, la
largeur, les baies, la porte et les teintes viennent du constructeur du lieu (`relever`), la garniture de `garnir_<métier>.py` (`garnitures.py`), sur des pièces à leur vraie taille.
Une boutique faite à la main, ou à part, n'est jamais touchée : une place déjà prise par une entrée sans `auto` est refusée (`prise`).
Une façade qui a bougé, ou changé de commerce, depuis la pose : `--poser` met la fiche à jour et le dit ; `--batir` seul refuse (`verifier`). Disparue du relevé, elle reste dans la fiche tant qu'on ne la retire pas (T1064)."""
import contextlib, functools, importlib, json, math, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np

import etalages_pres as E
import fiches
from devanture_pres import Atelier
from garnitures import BORDS, HAUT, PROF, SOL, Plan, Refus, garnitures, ranger
from zones_outils import lin

DECOR = re.compile('[a-z0-9]+-(boutiques|mobilier)')
RETRAIT, COIN, BAS, TRI_MAX, ESSAIS = 0.3, 0.5, 0.01, 5912, 6                                                         # sous la borne du moteur (6 000) ; 12 pour les pattes de `chassis`, qui coûtaient une lampe à la plus large (T1056) ; garnitures essayées avant de renoncer


# ---------------------------------------------------------------- le relevé
def fichier(nom): return os.path.join(fiches.LIEUX, nom, 'devantures.json')
def constructeur(nom, f):
    """Le constructeur du lieu, prêt à tourner. Ceux de `tools/map/zones.py` (`royale`, `madeleine`, `tuileries`) partent de leur relevé OSM, jamais versionné ; ils ne prennent pas (nom, fiche) comme les autres (T1056)."""
    import zones
    if not callable(faire := getattr(zones, nom, None)): module = importlib.import_module(f['paquet'].get('constructeur', 'brouillon')); return lambda: module.construire(nom, f)
    source = f['paquet'].get('releve_de', nom); src = os.path.join(zones.HERE, 'data', source + '.osm')
    if not os.path.exists(src) or not os.path.getsize(src): raise SystemExit('%s : relevé absent, tools/map/data/%s.osm : le télécharger d\'abord (`python3 tools/map/zones.py %s --fetch`)' % (nom, source, source))
    return lambda: faire(src, zones.projection())
@contextlib.contextmanager
def jour_du_lieu(style):
    """T1064 : le soleil vu du repère de la rue (`style.repere`, `style.rasant`), le temps de faire tourner son constructeur ; après, celui du jeu, pour bâtir. Beaucoup de modules en gardent une copie prise à leur chargement (`boutiques.VERS_SOLEIL`) :
    elles suivent, à l'aller comme au retour. Sans l'aller, une rue en biais était relevée du mauvais côté du soleil ; sans le retour, `--poser … --batir` cuisait les boutiques sous un autre soleil que `--batir` seul."""
    import zones_outils as Z
    lire = lambda: {n: getattr(Z, n) for n in ('SH', 'VERS_SOLEIL', 'DOS')}; jeu = lire()
    def partout(de, vers):
        for m in list(sys.modules.values()):
            for k, v in list(vars(m).items()) if hasattr(m, '__dict__') else ():
                for n in de:
                    if v is de[n] and de[n] is not vers[n]: setattr(m, k, vers[n])
    if 'repere' in style: Z.tourner_soleil(importlib.import_module('repere').RepereLieu(*style['repere']).a)
    if 'rasant' in style: Z.raser(style['rasant'])
    rue = lire(); partout(jeu, rue)
    try: yield
    finally: partout(rue, jeu)
def relever(nom):
    """Fait tourner le constructeur du lieu et note chaque devanture qu'il pose : place, baies, teintes, et la lumière qu'il donne à une face blanche dans cinq directions. N'écrit que `devantures.json`."""
    with jour_du_lieu(fiches.fiches()[nom]['paquet'].get('style', {})): return _relever(nom)
def _relever(nom):
    import boutiques
    f = fiches.fiches()[nom]; style = f['paquet'].get('style', {}); vues = {}; origine = boutiques.Devanture.boutique; faire = constructeur(nom, f); ailleurs = {tuple(q) for n, g in fiches.fiches().items() if n != nom for q in g['paquet'].get('style', {}).get('commerces', []) if len(q) == 4} - {tuple(q) for q in style.get('commerces', []) if len(q) == 4}
    def boutique(self, s0, s1, H, cle, pierre):
        if {*map(tuple, getattr(self.R, 'liste', None) or [])} & ailleurs: return origine(self, s0, s1, H, cle, pierre)      # `royale` et `madeleine` se bâtissent d'un seul tenant : à chacune les siennes. Celles que le constructeur ajoute lui-même à la fiche (`clichy`, T1391) sont bien à lui
        b = boutiques.BOUTIQUES[cle]; glace = getattr(self.R, 'glace', 3.1); zh, hf, zf, av, lp, i0, i1, p0, vides = boutiques.partage(b, s0, s1, H, glace); a, c = (np.array(self.q(s, 0, 0)[:2]) for s in (s0, s1)); t = (c - a) / np.linalg.norm(c - a); n = np.array([t[1], -t[0]])
        lum = {}; verser = self.E._verser; m = np.array([*((a + c) / 2 + n * 0.05), 1.4])
        for d, v in (('n', (*n, 0)), ('g', (*-t, 0)), ('d', (*t, 0)), ('h', (0, 0, 1)), ('b', (0, 0, -1))):
            v = np.array(v, float); u = np.cross(v, (0, 0, 1) if abs(v[2]) < 0.5 else (1, 0, 0)); w = np.cross(v, u)
            try: self.E._verser = lambda M, P, n_, l=None, d=d, **o: lum.__setitem__(d, [round(float(x), 4) for x in o['color'][0]]); self.E.rel([tuple(m + u * x + w * y) for x, y in ((0, 0), (0.02, 0), (0.02, 0.02), (0, 0.02))], tuple(v), (255, 255, 255))
            finally: del self.E._verser
        k = base = cle if cle.startswith('bout-') else re.sub('[^a-z0-9]', '', cle); i = 2      # le nom d'un paquet : ni tiret ni accent ; `bout-` : le bout de la rue voisine
        while k in vues: k = '%s%d' % (base, i); i += 1
        if rep: a, c = (np.array(rep.jeu(*map(float, x))) for x in (a, c))      # une rue en biais se dessine droite, dans son repère ; la fiche est dans celui du jeu
        r = lambda *x: [round(float(v) - s0, 3) for v in x]
        vues[k] = dict(boutique=cle, commerce=b['metier'], a=[round(float(v), 4) for v in a], b=[round(float(v), 4) for v in c], zh=round(zh, 3), zs=b['bas'], av=av, piles=r(i0, i1), porte=r(p0, p0 + lp) if lp else None, baies=[r(*v) for v in vides],
                       c=list(b['c']), cadre=list(b['cadre']), pierre=bool(b['pierre']), rang=b['rang'], lumiere=lum)
        return origine(self, s0, s1, H, cle, pierre)
    rep = importlib.import_module('repere').RepereLieu(*style['repere']) if 'repere' in style else None
    boutiques.Devanture.boutique = boutique; chemin = os.path.join(fiches.LIEUX, nom, 'fiche.json'); texte = open(chemin, encoding='utf-8').read()
    try: faire()
    except (FileNotFoundError, SystemExit) as e:                                    # les constructeurs conseillent `lieu.py --releve`, qui rebâtit aussi le lieu publié
        if not (os.path.join('map', 'data') in os.path.realpath(e.filename or '') if isinstance(e, FileNotFoundError) else '--releve' in str(e)): raise
        raise SystemExit('%s : relevé absent : le télécharger d\'abord (`python3 tools/map/releves.py %s --dossier tools/map/data --fetch`)' % (nom, f['paquet'].get('releve_de', nom))) from None
    finally:
        boutiques.Devanture.boutique = origine
        if open(chemin, encoding='utf-8').read() != texte: fiches.ecrire(chemin, texte)      # un constructeur remet sa fiche en page
    if not vues: raise SystemExit('%s : aucune devanture simple relevée' % nom)
    for k, v in releve(nom).items() if os.path.exists(fichier(nom)) else ():           # `retraits` et `joues` les écrivent au bâti : relever à blanc ne les perd pas
        if k in vues and (v['a'], v['b']) == (vues[k]['a'], vues[k]['b']): vues[k].update({x: v[x] for x in ('retrait', 'joues', 'plafond', 'ecartee') if x in v and (x != 'ecartee' or v['commerce'] == vues[k]['commerce'])})
    noter(nom, vues); return vues
def noter(nom, vues): fiches.ecrire(fichier(nom), '{\n' + ',\n'.join(' %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in vues.items()) + '\n}\n')


def releve(nom): return json.load(open(fichier(nom), encoding='utf-8'))
def prise(v, l):
    """L'entrée de `paquet.pres` déjà posée sur cette façade, faite à la main (sans `auto`), ou None."""
    a, b = np.array(v['a']), np.array(v['b']); L = math.dist(a, b); t = (b - a) / L; n = np.array([t[1], -t[0]])
    for p in l:
        if p.get('auto'): continue
        m = np.array((p['x'], p['y'])) - a; s, d = m @ t, m @ n
        if n @ (p['nx'], p['ny']) > 0.9 and abs(d) < 1.5 and min(L, s + p['demi']) - max(0, s - p['demi']) > 0.3: return p
# B1477 : un mur mitoyen aveugle, caché dans l'îlot derrière la devanture simple, peut couper la pièce qu'on pose. Il appartient souvent à un lieu voisin.
def pieces(nom, vues):
    """{clé: (coin, long du mur, normale, largeur, hauteur des rayons)} des pièces de ces devantures."""
    R = {}
    for cle, v in vues.items(): a, b = np.array(v['a']), np.array(v['b']); L = math.dist(a, b); t = (b - a) / L; R[cle] = (a, t, np.array([t[1], -t[0]]), L, HAUT - 0.05, v.get('retrait', (BORDS, BORDS)))      # où sont ses deux cloisons, depuis chaque bout
    return R
def rogner(q, bornes):
    """Ce qui reste du triangle `q` entre des bornes [(axe, bas, haut)], et son aire."""
    for k, bas, haut in bornes:
        for s, b in ((1, bas), (-1, -haut)):
            d = q[:, k] * s - b; l = []
            for i in range(len(q)):
                j = (i + 1) % len(q)
                if d[i] >= 0: l.append(q[i])
                if d[i] * d[j] < 0: l.append(q[i] + (q[j] - q[i]) * d[i] / (d[i] - d[j]))
            if len(l) < 3: return 0.0
            q = np.array(l)
    return float(np.linalg.norm(sum(np.cross(a - q[0], b - q[0]) for a, b in zip(q[1:], q[2:]))) / 2)
def baie(v): return ((0, v['piles'][0] + 0.02, v['piles'][1] - 0.02), (1, -0.06, 0.13), (2, BAS, v['zh'] - 0.02))
def perces(q, r, B=None):
    """Les triangles `q` (n, 3, [long du mur, rue, haut]) qui entrent dans la pièce, d'une cloison à l'autre et du dos de la glace au fond : on mesure ce qui y dépasse.
    T1053 : des rayons s'arrêtaient à 0,30 m des bouts, et un mur y restait debout derrière la vitre (Hôtel Chavanel, Café Bouton).
    `B` : ailleurs que dans la pièce ; l'ouverture (`baie`), entre les piles, où un jambage de la maison mordait de 10 cm sur la porte (Colombine et Arlequin) ; depuis le sol (`BAS`) : à partir de 0,20 m, le pied du même jambage restait (T1056)."""
    L, haut, (g, h) = r[3:6]; pied, aire = (0.3, 0.002) if B is None else (0.04, 0.001); B = B or ((0, g + 0.01, L - h - 0.01), (1, 0.02 - PROF, -0.05), (2, 0.02, haut)); lo, hi = q.min(1), q.max(1); n = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)      # repère inversé : une face tournée vers la rue a n[1] < 0
    vu = np.all([(lo[:, k] < h) & (hi[:, k] > b) for k, b, h in B], 0) & (hi[:, 2] > pied) & (n[:, 1] < 0.999); vu[np.nonzero(vu)[0]] = [rogner(x, B) > aire for x in q[vu]]; return vu      # le dos d'un mur parallèle à la rue n'est pas dessiné
def dessinees(doc):
    """Les mailles qui peuvent dresser un mur ; les écrans dressés d'une feuille de sol ne sont pas dessinés (`solPlat`)."""
    bases = {m['nom']: m.get('base') for m in doc.get('mats', [])}
    return [m for m in doc.get('mailles', []) if not m.get('modele') and 'position' in m.get('att', {}) and m['att']['position'][2] >= 3 and bases.get(m['mat']) != 'sol']
def tableaux(m, b):
    import annexe as AN
    pl, size = bool(m.get('plans')), 4 if m['u32'] else 2
    return {k: AN.tableau(b, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c) for k, (o, n, c) in m['att'].items()}, AN.tableau(b, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)
def verre(doc, m): return any(k['nom'] == m['mat'] and k.get('tex', {}).get('map') == 'vitrine' for k in doc.get('mats', []))
def bouts(m, I):
    """(les triangles toujours dessinés, [[clé, triangles]] des bouts coupés)."""
    o = len(I) - sum(k for _, k in m.get('coupes', [])); tete, l = I[:o], []
    for k, n in m.get('coupes', []): l.append([k, I[o:o + n]]); o += n
    return tete, l
def au_mur(P, r): a, t, w, *_ = r; d = np.stack([P[..., 0], -P[..., 2]], -1) - a; return np.stack([d @ t, d @ w, P[..., 1]], -1)
def parti(nom, k):
    """Un bout coupé qu'on ne voit pas quand le lieu `nom` est ouvert, une boutique montrée : `pres/<clé>`, `<nom>/voisin`, `<nom>-<porte>/voisin`, et la barrière d'une rue fermée (`<lieu>-<porte>`), sur le trottoir.
    `<autre>/voisin`, ou la clé nue d'un autre lieu, reste dessiné tant que cet autre-là est fermé (T1056)."""
    lieu, *fin = k.split('/'); return lieu == 'pres' or lieu.split('-')[0] == nom or '-' in lieu and not fin
def effacee(nom, autre, m, F=None):
    """La maille `m` du lieu `autre` qu'on ne voit pas quand `nom` est ouvert : une vue lointaine de cette rue (`catalogue.remplace`), ou le repli d'un lieu dont elle est la parente DIRECTE (`catalogue.repli`). Sa façade peinte, au nu du mur, barre toutes les ouvertures sans jamais se voir (T1056).
    Même règle que `accorder` (`client/src/zones/zones.ts`) : une ancêtre plus lointaine montrée laisse ce repli à l'image, et une face rangée entière y ferait un trou (T1300)."""
    F = F or fiches.fiches(); c = F.get(autre, {}).get('catalogue', {})
    return 'zone-%s-%s' % (autre, m) in F.get(nom, {}).get('catalogue', {}).get('remplace', []) or c.get('parent') == nom and m in (c.get('repli') or [])
GRAPHE = [None, None]
def graphe(F):
    """(catalogues, {lieu: ceux qui ont une porte sur lui}, {carrefour: ses voisines}) de ces fiches ; refait seulement si on en donne d'autres."""
    if GRAPHE[0] is F: return GRAPHE[1]
    C = {n: f['catalogue'] for n, f in F.items() if f.get('catalogue')}; portes = {frozenset((n, a)) for n, c in C.items() for a in [c.get('parent'), *(l['avec'] for l in c.get('liens') or [])] if a in C}
    touche = {n: {x for p in portes if n in p for x in p} - {n} for n in C}; carrefours = {h: {n for n in c.get('carrefour') or [] if n in touche[h]} for h, c in C.items() if c.get('carrefour')}
    GRAPHE[:] = F, (C, touche, carrefours); return GRAPHE[1]
def ensemble(nom, autre, cachants, F):
    """Les lieux où se tient mon joueur quand le jeu dessine `nom` et `autre` sans aucun des `cachants` ; None : la place, entre deux lieux qui n'ont pas de parent. Ce que dessine `dessiner` (`client/src/zones/zones.ts`) : le lieu du
    joueur, une voisine de ce lieu, et le carrefour (celui du lieu, ou d'une voisine qui le compte, montrée) avec celles de ses voisines qui sont chargées : seules celles-là peuvent manquer (T1300)."""
    C, touche, carrefours = graphe(F)
    libres = lambda *l: all(not C[n].get('parent') for n in l); r = {None} if nom in C and autre in C and libres(nom, autre) else set()
    for ici in C:
        for v in (None, *touche[ici]):
            for h in (None, *(h for h, l in carrefours.items() if ici == h or ici in l)):
                surs = {ici, v, h} - {None}; tous = surs | (carrefours[h] if h else set())
                if {nom, autre} <= tous and not surs & cachants: r.add(ici)
    return r
VUE_HD = 20                                                                         # `PRES.CACHE` (shared/zones.ts), 15 m, et 5 m de marge : au-delà, la devanture HD n'est plus dessinée
def jamais_vue(nom, autre, m, v, F):
    """La maille `m` de `autre`, une vue lointaine, ne se voit jamais devant la boutique HD de `nom` relevée `v` : partout où le jeu la dessine avec `nom`, mon joueur est à plus de `VUE_HD` de la vitrine. La tailler ne montrerait rien, et ses
    sommets neufs manqueraient au paquet du lieu qu'elle représente : les essais de raccord (`t402`, `t455`) refusaient `havre` et `haussmann` (T1300)."""
    c = F.get(autre, {}).get('catalogue', {}); cachants = {n for n, f in F.items() if 'zone-%s-%s' % (autre, m) in f.get('catalogue', {}).get('remplace', [])} | ({c['parent']} if c.get('parent') and m in (c.get('repli') or []) else set())
    if not cachants: return False
    a, b = np.array(v['a'][:2]), np.array(v['b'][:2]); P = a + (b - a) * np.linspace(0, 1, 25)[:, None]
    def loin(ici):
        if ici is None or ici in (nom, autre): return False
        for x, y, l, h, *d in F[ici]['catalogue'].get('aire') or [[0, 0, 1e9, 1e9]]:
            q = P - (x, y); w = math.radians(d[0] if d else 0)
            if min(np.hypot(np.maximum(np.abs(q @ (math.cos(w), s * math.sin(w))) - l, 0), np.maximum(np.abs(q @ (-s * math.sin(w), math.cos(w))) - h, 0)).min() for s in (1, -1)) < VUE_HD: return False      # au plus près des deux sens de l'angle
        return True
    return all(map(loin, ensemble(nom, autre, cachants, F)))
def rendue(k, autre, m, F):
    """Un bout que `ouvrir_maille` sait reprendre : une face rangée entière pour une première rue (`effacee`), qui traverse aussi une salle d'une seconde (T1300)."""
    lieu, _, fin = k.partition('/'); return fin == 'voisin' and lieu in F and effacee(lieu, autre, m, F)
def regle_de(fiche, mailles):
    """`paquet.pres_coupe`, et `decor` : les maillages de devantures simples du lieu (`<nom>-boutiques…`, `<nom>-mobilier…`) que sa fiche ne nomme pas. Une boutique `auto` les coupe d'office (T1056) ;
    une faite à la main ne les touche pas : sa coupe reste celle de la fiche."""
    regle = {'entiers': [], 'tailles': [], 'fonds': [], **fiche['paquet'].get('pres_coupe', {})}; nommes = {*regle['entiers'], *regle['tailles'], *regle['fonds']}
    return {**regle, 'decor': [m['nom'] for m in mailles if DECOR.match(m['nom']) and not m.get('modele') and m['nom'] not in nommes] if any(p.get('auto') for p in fiche['paquet'].get('pres', [])) else []}
LOINTAINE = re.compile(r'(loin|repli)-')
def intrus(nom, vues, ranges=False, loin=False):
    """{clé: [lieux]} : les boutiques dont la pièce, ou l'ouverture, est traversée par un mur d'ici, d'un voisin ou d'un lointain, et que rien n'ôte encore.
    `loin` : seulement par une vue lointaine, que la coupe taillerait (`pres_rue`, essais de raccord).
    `ranges` : seulement par un mur déjà rangé sous la clé d'un troisième lieu ; un triangle n'a qu'une clé, la coupe ne peut pas l'ôter (`trier` refuse la boutique)."""
    import annexe as AN
    F = fiches.fiches(); fiche = F[nom]; R, trouves = pieces(nom, vues), {}
    C = np.array([a + t * L / 2 for a, t, _, L, *_ in R.values()])
    for autre, f in F.items():
        ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(autre, f)) if f.get('paquet') else ''
        if not os.path.exists(ici): continue
        doc, b = AN.lire(ici)
        for m in dessinees(doc):
            if loin and not LOINTAINE.match(m['nom']): continue
            if ranges and (not m.get('coupes') or autre == nom and DECOR.match(m['nom'])): continue      # le décor des boutiques d'ici, la coupe du lieu le reprend (B1484)
            if autre == nom and ((regle := regle_de(fiche, doc['mailles'])) and m['nom'] in regle['tailles'] + regle['fonds'] or verre(doc, m) and m['nom'] in regle['entiers'] + regle['decor']): continue      # la glace reste ; ce que `cede` a oublié d'une devanture simple se voit ici (T1053, Christine Faure)
            A, I = tableaux(m, b); P = A['position'][:, :3]
            if not ((C[:, 0] > P[:, 0].min() - 12) & (C[:, 0] < P[:, 0].max() + 12) & (C[:, 1] > -P[:, 2].max() - 12) & (C[:, 1] < -P[:, 2].min() + 12)).any(): continue
            tete, l = bouts(m, I); T = P[np.concatenate([tete[:0] if ranges else tete, *(i for k, i in l if not parti(nom, k) and not (ranges and rendue(k, autre, m['nom'], F)))])]
            cachee = autre != nom and effacee(nom, autre, m['nom'], F)
            for cle, r in R.items():
                q = au_mur(T, r)
                if (perces(q, r).any() or not cachee and perces(q, r, baie(vues[cle])).any() and not jamais_vue(nom, autre, m['nom'], vues[cle], F)) and autre not in trouves.setdefault(cle, []): trouves[cle].append(autre)
    return {c: l for c, l in trouves.items() if l}
def retraits(nom):
    """Où une boutique `auto` rentre ses cloisons. Au coin d'une rue, la vitrine du lieu voisin mord de quelques centimètres sur la pièce : la tailler ouvrirait cette vitrine, vue de l'autre rue ; c'est la cloison qui passe
    devant (T1053, Café Bouton). Jusqu'à `RETRAIT` ; au-delà, le mur est taillé (`ouvrir_chez`). Écrit `retrait` dans `devantures.json`."""
    import annexe as AN
    vues = releve(nom); l = {p['cle'] for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')}; [v.pop('retrait', None) for v in vues.values()]; R, G = pieces(nom, {c: v for c, v in vues.items() if c in l}), {}
    for autre, f in fiches.fiches().items():
        ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(autre, f)) if f.get('paquet') else ''
        if autre == nom or not os.path.exists(ici): continue
        doc, b = AN.lire(ici)
        for m in dessinees(doc):
            A, I = tableaux(m, b); P = A['position'][:, :3]; tete, bout = bouts(m, I); T = P[np.concatenate([tete, *(i for k, i in bout if not parti(nom, k))])]
            for cle, r in R.items():
                if len(P) < 3 or abs(P[:, 0] - r[0][0]).min() > 15 or abs(-P[:, 2] - r[0][1]).min() > 15: continue
                q = au_mur(T, r); q = q[perces(q, r)]; g = G.setdefault(cle, [BORDS, BORDS])
                for k, e in ((0, q[..., 0].max(1)), (1, r[3] - q[..., 0].min(1))): e = e[e < RETRAIT]; g[k] = max(g[k], round(float(e.max()) + 0.02, 3) if len(e) else 0)
    for c, g in G.items():
        if g != [BORDS, BORDS]: vues[c]['retrait'] = g; print('%s : cloisons à %.2f et %.2f m de ses bouts, devant la vitrine d\'un voisin' % (c, *g))
    noter(nom, vues)
def couvre(T, d, z):
    """Un des triangles `T` (…, (profondeur, hauteur)) passe-t-il par (`d`, `z`) ?"""
    a, u, v = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; D = u[:, 0] * v[:, 1] - v[:, 0] * u[:, 1]; q = np.array((d, z)) - a; ok = np.abs(D) > 1e-9
    i = (q[ok, 0] * v[ok, 1] - v[ok, 0] * q[ok, 1]) / D[ok]; j = (u[ok, 0] * q[ok, 1] - q[ok, 0] * u[ok, 1]) / D[ok]
    return bool(((i >= -1e-4) & (j >= -1e-4) & (i + j <= 1.0001)).any())
def hauteurs_ouvertes(pierre, bout, L):
    """[[bout (0 : début), z0, z1, profondeur]] où aucun retour n'atteint la pierre d'à côté, mesurée 3 cm après le bout comme le fait `b1108`.
    `pierre`, `bout` : triangles en (le long depuis le début, devant, hauteur), du lieu et de ses retours."""
    sortie = []
    for k, s in ((0, 0.0), (1, L)):
        dehors = s + (0.03 if k else -0.03); P = pierre[(pierre[..., 0].min(1) <= dehors) & (pierre[..., 0].max(1) >= dehors)]
        B = bout[(np.abs(bout[..., 0] - s) < 0.03).all(1)][..., 1:]; run = None
        a, u, v = P[:, 0], P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]; D = u[:, 0] * v[:, 2] - v[:, 0] * u[:, 2]; ok = np.abs(D) > 1e-9; a, u, v, D = a[ok], u[ok], v[ok], D[ok]
        for z in np.arange(SOL - 0.02, 3.25, 0.01):
            qs, qz = dehors - a[:, 0], z - a[:, 2]; i = (qs * v[:, 2] - v[:, 0] * qz) / D; j = (u[:, 0] * qz - qs * u[:, 2]) / D
            d = (a[:, 1] + i * u[:, 1] + j * v[:, 1])[(i >= -1e-4) & (j >= -1e-4) & (i + j <= 1.0001)]; d = d[d < 0.08]
            d = float(d.max()) if len(d) else -1.0
            if d < -0.3 or couvre(B, d + 0.002, z): run = None; continue
            fond = round(d + 0.004, 3)
            if run and abs(run[3] - fond) < 0.003: run[2] = round(float(z) + 0.01, 3); run[3] = max(run[3], fond)
            else: run = [k, round(float(z) - 0.005, 3), round(float(z) + 0.01, 3), fond]; sortie.append(run)
    return sortie
def joues(nom):
    """Ferme les bouts d'une boutique `auto` là où ses retours n'atteignent pas la pierre d'à côté : un soubassement voisin qui avance, un mur au-dessus du bandeau (B1108). Écrit `joues` dans `devantures.json`."""
    import annexe as AN
    vues = releve(nom); l = {p['cle'] for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')}; [v.pop('joues', None) for v in vues.values()]; R = pieces(nom, {c: v for c, v in vues.items() if c in l})
    f = fiches.fiches()[nom]; ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, f))
    if not os.path.exists(ici): return      # comme `retraits` : sans paquet, rien à mesurer (il se bâtit après)
    doc, b = AN.lire(ici)
    mailles = [(m['nom'], *tableaux(m, b), m) for m in dessinees(doc) if not re.search('loin|repli|verre', m['nom'])]
    for cle, r in R.items():
        pierre, simple = [np.empty((0, 3, 3))], [np.empty((0, 3, 3))]
        for n, A, I, m in mailles:
            tete, bout = bouts(m, I); q = au_mur(A['position'][:, :3][np.concatenate([tete, *(i for k, i in bout if k != 'pres/' + cle)])], r)
            q = q[(q[..., 0] > -1).any(1) & (q[..., 0] < r[3] + 1).any(1) & (np.abs(q[..., 1]) < 0.3).any(1)]; pierre.append(q)
            if re.search('-boutiques-(ombre|soleil|relief)|-mobilier', n): simple.append(q)
        g = hauteurs_ouvertes(np.concatenate(pierre), np.concatenate(simple), r[3])
        for x in g: x[3] = min(x[3], -0.001) if x[1] >= vues[cle]['zh'] else x[3]      # T1457 : au-dessus du bandeau la HD reste derrière le nu de la façade (`t1028`) ; `mtgreville` en sortait de 3 mm
        if g: vues[cle]['joues'] = g; print('%s : %d joue(s) de bout jusqu\'à la pierre d\'à côté' % (cle, len(g)))
    noter(nom, vues)
def oubliees(mailles, R, siens):
    """{maille: [clés]} : le décor de la devanture simple qui resterait debout dans une pièce, faute d'être dans `entiers`. `mailles` : [(nom, sommets, triangles gardés, [[clé, triangles]])]."""
    trouves = {}
    for nom, P, tete, l in mailles:
        if nom in siens or not ('-boutiques-' in nom or '-mobilier' in nom): continue
        for cle, r in R.items():
            c = au_mur(P[np.concatenate([tete, *(i for k, i in l if k != 'pres/' + cle)])], r).mean(1)
            if ((c[:, 0] > 0.15) & (c[:, 0] < r[3] - 0.15) & (c[:, 1] < -0.1) & (c[:, 1] > 0.1 - PROF) & (c[:, 2] > 0.4) & (c[:, 2] < 2.4)).any(): trouves.setdefault(nom, []).append(cle)
    return trouves
def oubliees_du_lieu(nom, vues):
    import annexe as AN
    fiche = fiches.fiches()[nom]; doc, b = AN.lire(os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))); l = []
    for m in dessinees(doc): A, I = tableaux(m, b); l.append((m['nom'], A['position'][:, :3], *bouts(m, I)))
    regle = regle_de(fiche, doc['mailles']); return oubliees(l, pieces(nom, vues), {*regle['entiers'], *regle['decor']})
def traversent(A, faces, r, v=None):
    """Lesquelles de ces faces entrent dans la pièce `r`, ou, avec son relevé `v`, dans son ouverture."""
    vus = np.zeros(len(faces), bool); T = [(i, f[0], a, c) for i, f in enumerate(faces) for a, c in zip(f[1:], f[2:])]      # une face déjà taillée a plus de trois coins : ses trois premiers ne suffisent pas à la situer (T1056, `parche`)
    if T: T = np.array(T); vus[T[perces(au_mur(A['position'][:, :3][T[:, 1:]], r), r, baie(v) if v else None), 0]] = True
    return vus
def percer(A, reste, salles, entieres=()):
    """Taille au bord de chaque pièce les faces `reste` qui la traversent : (attributs, ce qui reste, {clé: ce qui est dedans}). `salles` : [(clé, pièce)], ou [(clé, pièce, relevé)] pour l'ouverture entre les piles.
    `entieres` : les clés dont les faces passent d'un bloc, sans être taillées, sur une maille qu'on ne voit jamais avec la boutique (`effacee`) ; les tailler ne laissait que des éclats dans la vue lointaine (T1230)."""
    import pres_paquets as PP
    pris = {}
    for cle, r, *v in salles:
        L, haut, (g, h) = r[3:6]; vus = traversent(A, reste, r, *v)
        if not vus.any(): continue
        if cle in entieres:                                                         # T1300 : sauf une face qui traverse aussi une salle d'une autre rue ; d'un bloc, elle irait à la première et boucherait la seconde : chacune prend son morceau
            l = [f for f, ici in zip(reste, vus) if ici]; deux = np.zeros(len(l), bool)
            for autre, *s in salles:
                if autre != cle: deux |= traversent(A, l, *s)
            if len(l) > deux.sum(): pris.setdefault(cle, []).extend(f for f, x in zip(l, deux) if not x)
            reste = [f for f, ici in zip(reste, vus) if not ici] + [f for f, x in zip(l, deux) if x]; vus = np.arange(len(reste)) >= len(reste) - deux.sum()
            if not deux.any(): continue
        plans = lambda q: np.stack([q[..., 2] - haut - 0.06, g - BORDS - q[..., 0], q[..., 0] - L + h - BORDS, q[..., 1] + 0.02, -PROF - 0.02 - q[..., 1]], -1)      # jusqu'au plafond de la salle : arrêté au haut de la glace, le mur pendait dessous en lame grise
        if v: plans = lambda q: np.stack([q[..., 2] - v[0]['zh'], v[0]['piles'][0] - q[..., 0], q[..., 0] - v[0]['piles'][1], q[..., 1] - 0.14, -0.07 - q[..., 1]], -1)
        A, dedans, dehors_ = PP.tailler(A, [f for f, v in zip(reste, vus) if v], lambda P: au_mur(P[:, :3], r), plans, 0.04 if v else 0.3); reste = [f for f, v in zip(reste, vus) if not v] + dehors_; pris.setdefault(cle, []).extend(dedans)
    return A, reste, {k: f for k, f in pris.items() if f}
PETITE = 5.0      # m : une pièce de la fin des indices (`haut.fin`) n'a pas de côté plus long
def milieu(A, q, milieux):
    """Le sommet au milieu de l'arête `q` (i < j), fait une seule fois."""
    if q not in milieux:
        milieux[q] = len(A['position'])
        for v in A.values(): v.append((v[q[0]] + v[q[1]]) / 2)
    return milieux[q]
def au_plus_court(A, f, milieux):
    """T1392 : la face convexe `f` en triangles, ses bords trop longs coupés d'abord, puis par les diagonales les plus courtes. En éventail, chaque longue diagonale se recoupait : huit triangles pour un pan de 5,8 m, six suffisent."""
    P = lambda i: A['position'][i][:3]; k = 0
    while k < len(f):
        a, b = f[k], f[(k + 1) % len(f)]
        if np.linalg.norm(P(a) - P(b)) > PETITE: f.insert(k + 1, milieu(A, (min(a, b), max(a, b)), milieux))
        else: k += 1
    n = len(f); D = [[float(np.linalg.norm(P(i) - P(j))) for j in f] for i in f]; plat = lambda i, j, k: np.linalg.norm(np.cross(P(f[j]) - P(f[i]), P(f[k]) - P(f[i]))) < 1e-4
    @functools.lru_cache(None)
    def mieux(i, j):      # le morceau i … j : (arête la plus longue, triangles) ; un triangle plat ne compte jamais comme une solution
        if j - i < 2: return 0.0, ()
        return min(((max(D[i][j], g[0], h[0], 1e9 * plat(i, k, j)), (*g[1], [f[i], f[k], f[j]], *h[1])) for k in range(i + 1, j) for g, h in ((mieux(i, k), mieux(k, j)),)), key=lambda q: q[0])
    return [list(t) for t in mieux(0, n - 1)[1]]
def menues(A, pris):
    """T1390 : un pan cédé se range à la fin des indices, derrière la borne de hauteur : ses faces convexes {clé: [sommets]} coupées au milieu du plus long côté, jusqu'à `PETITE`, comme toute pièce de cette fin.
    En jeu le mur cédé reste dessiné de haut : autour d'un monument, le moteur met les bouts coupés dans un maillage à eux, sans borne (`boutsAPart`)."""
    A, milieux, r = {k: list(v) for k, v in A.items()}, {}, {}
    for cle, l in pris.items():
        l, r[cle] = [t for f in l for t in au_plus_court(A, list(map(int, f)), milieux)], []
        while l:
            t = l.pop(); d = [float(np.linalg.norm(A['position'][t[k]][:3] - A['position'][t[k - 2]][:3])) for k in range(3)]; k = int(np.argmax(d))
            if d[k] <= PETITE: r[cle].append(t); continue
            a, b, c = t[k], t[k - 2], t[k - 1]; q = (min(a, b), max(a, b))
            x = milieu(A, q, milieux); l += [[a, x, c], [x, b, c]]
    return {k: np.array(v, np.float32) for k, v in A.items()}, r
def ouvrir_maille(m, b, salles, entieres=()):
    """`percer` sur un maillage entier : range ce qui est dedans sous la clé de sa salle ; un bout déjà rangé le reste, sauf une face rangée entière qui traverse aussi la salle d'une autre rue (T1300). Rend (attributs, indices), ou None si rien ne traverse."""
    A, I = tableaux(m, b); tete, l = bouts(m, I); reprises = []
    for q in l:
        if q[0] in entieres:
            deux = np.zeros(len(q[1]), bool)
            for autre, *s in salles:
                if autre != q[0]: deux |= traversent(A, q[1], *s)
            if deux.any(): reprises += q[1][deux].tolist(); q[1] = q[1][~deux]
    fin = (m.get('haut') or {}).get('fin'); k = fin[0] // 3 if fin else len(tete)      # T1390 : au-delà de la borne, rien n'est dessiné de haut ; chaque morceau reste du côté de la face dont il vient
    l = [q for q in l if len(q[1])]; A, reste, pris = percer(A, [*map(list, tete[:k]), *reprises], salles, entieres); A, petites, autres = percer(A, [*map(list, tete[k:])], salles, entieres)
    for cle, f in autres.items(): pris.setdefault(cle, []).extend(f)
    if not pris: return None
    eventail = lambda l: np.array([(f[0], a, c) for f in l for a, c in zip(f[1:], f[2:])], int).reshape(-1, 3)
    if fin: fin[0] = 3 * len(eventail(reste)); A, pris = menues(A, pris)
    reste = reste + petites
    for cle, f in pris.items():
        ici = next((q for q in l if q[0] == cle), None)
        if ici: ici[1] = np.concatenate([ici[1], eventail(f)])
        else: l.append([cle, eventail(f)])
    sert, tout = np.unique(np.concatenate([eventail(reste), *(i for _, i in l)]), return_inverse=True); m['coupes'] = [[k, len(i)] for k, i in l]
    return {k: v[sert] for k, v in A.items()}, tout.reshape(-1, 3)
def ouvrir_chez(nom, doc, b):
    """Dans le paquet du lieu `nom` : les murs qui traversent une boutique `auto` d'un AUTRE lieu passent sous `<autre>/voisin`, ôtés tant que cet autre lieu est ouvert, là sinon. Lu dans les fiches des autres lieux : un voisin rebâti seul le refait de lui-même. Rend (doc, tableaux, triangles rangés)."""
    import tempfile, annexe as AN
    salles = []
    for n, f in fiches.fiches().items():
        l = {p['cle'] for p in f.get('paquet', {}).get('pres', []) if (p.get('auto') or p.get('perce'))} if n != nom and os.path.exists(fichier(n)) else ()
        if l: vues = {c: v for c, v in releve(n).items() if c in l}; salles += [(n + '/voisin', r, *o) for c, r in pieces(n, vues).items() for o in ((), (vues[c],))]      # la pièce, puis l'ouverture
    if not salles: return doc, b, 0
    neuf, neufs, avant = json.loads(json.dumps(doc)), {}, sum(n for m in doc['mailles'] for _, n in m.get('coupes', []))
    F = fiches.fiches(); clefs = {s[0] for s in salles} | {k for m in neuf['mailles'] for k, _ in m.get('coupes', []) if k.endswith('/voisin')}
    for m in dessinees(neuf):
        cachees = {k for k in clefs if effacee(k.split('/')[0], nom, m['nom'], F)}      # une fois par rue : demandé pour chaque boutique, il relisait toutes les fiches à chaque fois, et l'essai T1056 dépassait dix minutes (T1230)
        if (x := ouvrir_maille(m, b, [s for s in salles if len(s) < 3 or s[0] not in cachees and not (LOINTAINE.match(m['nom']) and jamais_vue(s[0].split('/')[0], nom, m['nom'], s[2], F))], cachees)): neufs[m['nom']] = x
    if not neufs: return doc, b, 0
    with tempfile.TemporaryDirectory() as d: AN.ecrire(neuf, b, neufs, os.path.join(d, 'x')); doc, b = AN.lire(os.path.join(d, 'x'))
    n = sum(n for m in doc['mailles'] for _, n in m.get('coupes', [])) - avant; print('%s : %d triangles de murs cachés rangés pour les boutiques d\'un voisin (%s)' % (nom, n, ', '.join(neufs))); return doc, bytes(b), n
def ouvrir_lieu(nom):
    """`ouvrir_chez` sur le paquet livré d'un lieu sans devantures HD (les autres le font dans `pres_paquets.construire`, avant leurs photos) ; monte sa version si elle est en ligne."""
    import annexe as AN, fondre, vues_voisines
    fiche = fiches.fiches()[nom]; ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche)); doc, b, n = ouvrir_chez(nom, *AN.lire(ici))
    doc, b, m = vues_voisines.oter(nom, doc, b)      # T1351
    doc, b, k = fondre.lieu(nom, doc, b)      # T1455
    if not n + m + k: return
    AN.ecrire(doc, b, {}, ici); f = fiches.nom_paquet(nom, fiche)
    if fiches.change_en_ligne(f, open(ici, 'rb').read()):
        doc, b = AN.lire(ici); doc['version'] = fiche['paquet']['version'] = fiches.monter(nom); AN.ecrire(doc, b, {}, os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))); os.remove(ici)
    fiches.empreinte(nom, fiche)
def croisee(nom, v):
    """La boutique HD d'un AUTRE lieu dont la salle recouvre celle-ci : la même boutique d'angle, vue de l'autre rue. Deux salles se traverseraient."""
    a, t, w, L, *_ = pieces(nom, {'v': v})['v']; G = np.array([a + t * s - w * d for s in np.arange(0.3, L - 0.2, 0.25) for d in np.arange(0.3, PROF - 0.2, 0.25)])
    for n, f in fiches.fiches().items():
        for p in f['paquet'].get('pres', []) if n != nom and f.get('paquet') else ():
            q = G - (p['x'], p['y']); m = np.array((p['nx'], p['ny'])); d = q @ m
            if ((abs(q @ (m[1], -m[0])) < p['demi'] - 0.1) & (d < -0.1) & (d > 0.1 - PROF)).any(): return '%s, %s' % (p['cle'], n)
def fond_libre(v):
    """La profondeur (m) que l'immeuble laisse à cette salle avant l'autre rue. À un angle aigu, le fond sort par la façade d'à côté (T1056, `finchley`, `europe`). Mesuré aux aires de jeu de tous les lieux : leurs bords sont les murs des immeubles."""
    a, t, w, L, *_ = pieces('', {'v': v})['v']; S = np.append(np.arange(BORDS, L - BORDS, 0.25), L - BORDS); aires = [q for f in fiches.fiches().values() for q in f.get('catalogue', {}).get('aire', []) if math.hypot(q[0] - a[0], q[1] - a[1]) < L + PROF + math.hypot(*q[2:4])]
    for d in np.arange(0.5, PROF + 0.01, 0.1):                                      # plus près de la rue, c'est la sienne
        for x, y, l, h, *g in aires:
            q = a + S[:, None] * t - w * d - (x, y); c, s = (f(math.radians(g[0] if g else 0)) for f in (math.cos, math.sin))
            if (np.maximum(abs(q @ (c, s)) - l, abs(q @ (-s, c)) - h) < 0.1).any(): return round(float(d) - 0.1, 1)
    return PROF
def recouvre(p, q):
    """L'aire (m²) commune aux salles de deux devantures (`x, y, nx, ny, demi`), de cloison à cloison."""
    n, k = np.array((p['nx'], p['ny'])), np.array((q['nx'], q['ny'])); h = p['demi'] - BORDS
    G = np.array([np.array((p['x'], p['y'])) + n[::-1] * (-1, 1) * s - n * d for s in np.arange(-h, h, 0.05) for d in np.arange(0.1, PROF - 0.05, 0.05)]) - (q['x'], q['y']); d = -(G @ k)
    return 0.0025 * int(((abs(G @ (k[::-1] * (-1, 1))) < q['demi'] - BORDS) & (d > 0.1) & (d < PROF - 0.05)).sum())
def coins_de_rue(vues, l, choix):
    """T1063 : au coin de deux rues du même lieu, une boutique a deux ou trois façades (deux côtés, un pan coupé), et leurs salles de 3 m se traversent dans l'immeuble : `croisee` ne regarde que les autres lieux.
    {clé: celle qui garde la place} : d'abord ce qui est déjà posé, puis la plus large. Un coin de moins de `COIN` au fond reste permis."""
    ici = [(p['cle'], p) for p in l]; hors = {}
    for cle, m, g, non in sorted(choix, key=lambda c: -math.dist(vues[c[0]]['a'], vues[c[0]]['b'])):
        if non or any(c == cle for c, _ in ici): continue
        e = entree(cle, m, vues[cle], 0); autre = next((c for c, p in ici if math.hypot(p['x'] - e['x'], p['y'] - e['y']) < p['demi'] + e['demi'] + 2 * PROF and recouvre(e, p) > COIN), None)
        if autre: hors[cle] = autre
        else: ici.append((cle, e))
    return hors
def trier(nom, vues, l):
    """[(clé, métier ou None, ce qu'il vend, pourquoi pas)] ; ne force aucun métier."""
    pris = {p['cle'] for p in l if not p.get('auto')}; prets = fiches.metiers(); sortie = []; bouches = functools.lru_cache(None)(lambda: intrus(nom, {c: {**v, 'retrait': (RETRAIT, RETRAIT)} for c, v in vues.items() if ranger(v)[0] in prets}, True))      # à moins de `RETRAIT` d'un bout, c'est la cloison qui rentre
    for cle, v in vues.items():
        try:
            p = prise(v, l); m, genre, sans = ranger(v); L = math.dist(v['a'], v['b'])
            non = 'faite à la main (%s)' % p['cle'] if p else 'bout de la rue voisine : à poser dans son lieu' if cle.startswith('bout-') else 'clé prise par une devanture faite à la main' if cle in pris else 'local vide' if v['commerce'] == 'vide' and not m else \
                'laissée de côté, %s : %s' % (x['raison'], x['detail']) if (x := v.get('ecartee')) else \
                sans if not m else 'garniture écrite, métier « %s » pas encore prêt' % m if m not in prets else 'trop étroite ou trop large (%.1f m)' % L if not 2.4 < L < 14.001 else 'sa salle croise celle d\'une boutique déjà en HD (%s)' % x if (x := croisee(nom, v)) else \
                'sa salle sort de l\'immeuble dans la rue d\'à côté : %.1f m de fond à cet angle, il en faut %.1f' % (x, PROF) if (x := fond_libre(v)) < PROF else 'un mur qu\'on ne peut pas ôter traverse sa salle (%s) : il est déjà rangé pour une troisième rue' % ', '.join(x) if (x := bouches().get(cle)) else None
            sortie.append((cle, None if non else m, genre, non))
        # T1350 : une façade qui fait planter le tri est laissée de côté ; une boutique déjà là arrête, elle ne s'en va pas sur une panne
        except Exception as e:
            if any(q['cle'] == cle for q in l): raise
            sortie.append((cle, None, None, 'panne du tri : %s' % panne(e)))
    coins = coins_de_rue(vues, l, sortie); return [(c, None, g, 'coin de rue : sa salle croise celle de %s' % coins[c]) if c in coins else (c, m, g, non) for c, m, g, non in sortie]
def entree(cle, metier, v, variante):
    a, b = np.array(v['a']), np.array(v['b']); L = math.dist(a, b); t = (b - a) / L; m = (a + b) / 2
    return dict(cle=cle, metier=metier, auto=True, variante=variante, version=1, x=round(float(m[0]), 3), y=round(float(m[1]), 3), nx=round(float(t[1]), 6), ny=round(float(-t[0]), 6) + 0.0, demi=round(L / 2, 3), haut=v['zh'])
def preparer(nom):
    """T1056 : ce qu'il faut à une rue qui n'a encore aucune boutique HD : `paquet.pres` vide et `paquet.pres_coupe` (l'outil trouve lui-même les murs et le décor à couper), et une recette sans devanture faite à la main. Ce qui est déjà là ne bouge pas."""
    f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); d = json.loads(t); manque = {k: v for k, v in (('pres', []), ('pres_coupe', {'entiers': [], 'tailles': [], 'fonds': [nom + '-sol']})) if k not in d['paquet']}
    if manque:
        i = t.index('{', re.search(r'\n  "paquet"\s*:', t).end()); _, j = json.JSONDecoder().raw_decode(t, i); fin = t[:j - 1].rstrip()      # après le dernier champ de `paquet`
        neuf = fin + ',\n    ' + json.dumps(manque, ensure_ascii=False, indent=2)[1:-1].strip().replace('\n', '\n  ') + '\n  ' + t[j - 1:]; d['paquet'].update(manque)
        if json.loads(neuf) != d: raise SystemExit('%s : fiche illisible, y écrire `"pres": []` et `"pres_coupe"` dans `paquet`' % nom)
        fiches.ecrire(f, neuf); print('%s : fiche préparée (%s)' % (nom, ', '.join('`%s`' % k for k in manque)))
    if not os.path.exists(r := os.path.join(fiches.LIEUX, nom, 'pres.py')):
        fiches.ecrire(r, '"""Les devantures en haute définition de `%s` (docs/lieux/devantures-hd.md) : toutes posées par `pres_auto.py`, aucune faite à la main."""\nPROF, HAUT = %s, %s\nRECETTES = {}\n' % (nom, PROF, HAUT)); print('%s : `pres.py` écrit' % nom)
PLACE = ('x', 'y', 'nx', 'ny', 'demi', 'haut')
def bougee(p, v): e = entree(p['cle'], p['metier'], v, p['variante']); return any(abs(p[k] - e[k]) > 0.002 for k in PLACE)
def verifier(nom, l, metier=False):
    """T1064 : refuse de couper ou de bâtir une boutique `auto` que le relevé ne montre plus là où la fiche la met : elle était bâtie à l'ancienne place, avec les coupes de la nouvelle. `metier` : et si son commerce a changé."""
    vues = releve(nom) if (l := [p for p in l if p.get('auto')]) else {}; non = []
    for p in l:
        if not (v := vues.get(p['cle'])): non.append('%s : façade absente du relevé ; l\'ôter : `--retirer %s`' % (p['cle'], p['cle']))
        elif bougee(p, v): non.append('%s : sa façade a bougé depuis la pose ; `--poser` met la fiche à jour' % p['cle'])
        elif metier and (m := ranger(v)[0]) != p['metier']: non.append('%s : son commerce a changé (%s ; la fiche dit %s) ; `--poser` met la fiche à jour' % (p['cle'], m or ranger(v)[2], p['metier']))
    if non: raise SystemExit('%s : refusé, rien n\'est bâti : %s' % (nom, ' ; '.join(non)))
def intouchable(p): return 'intérieur à part, l\'outil n\'y touche pas' if 'aPart' in p else 'faite à la main, l\'outil n\'y touche pas'
def poser(nom, cles=()):
    """Inscrit les boutiques possibles dans la fiche ; une entrée faite à la main ne bouge pas d'un caractère. Une `auto` qui n'est plus possible (place prise depuis à la main) s'en va, une façade qui a bougé ou changé de commerce est mise à jour, une façade disparue reste : chaque fois, c'est dit (T1064)."""
    f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); l = json.loads(t)['paquet'].get('pres', []); vues = releve(nom); neuves, dit, parties = list(l), [], []
    if [vues[c].pop('ecartee') for c in cles if 'ecartee' in vues.get(c, {})]: noter(nom, vues)      # nommée : on la réessaie (T1300)
    choix = trier(nom, vues, neuves); connus = {c: (m, g, non) for c, m, g, non in choix}
    meme = lambda c: re.sub(r'\d+$', '', vues[c]['boutique']) if c in vues else c
    def rang(cle, m):
        soeur = next((p for p in neuves if p['cle'] != cle and p.get('auto') and p.get('metier') == m and meme(p['cle']) == meme(cle) and math.dist((p['x'], p['y']), vues[cle]['a']) < 25), None)      # une même maison à plusieurs façades : un seul décor (T1063)
        return soeur['variante'] if soeur else 1 + max((p.get('variante', -1) for p in neuves if p['cle'] != cle and p.get('metier') == m), default=-1)
    for p in [p for p in l if p.get('auto')]:
        i, cle = neuves.index(p), p['cle']
        if cle not in connus: dit.append('%s : façade absente du relevé, gardée dans la fiche ; l\'ôter : `--retirer %s`' % (cle, cle)); continue
        m, g, non = connus[cle]; v = vues[cle]
        if non: neuves.remove(p); parties.append(p); dit.append('%s : retirée, %s' % (cle, non)); continue
        if bougee(p, v): p = neuves[i] = {**p, **{k: x for k, x in entree(cle, m, v, 0).items() if k in PLACE}}; dit.append('%s : sa façade a bougé, fiche mise à jour' % cle)
        if m != p['metier']: k = rang(cle, m); dit.append('%s : son commerce a changé, %s devient %s (%s), variante %d' % (cle, p['metier'], m, g, k)); neuves[i] = {**p, 'metier': m, 'variante': k}      # la `variante` choisit dans les garnitures d'un métier : celle de l'ancien ne veut plus rien dire
    mains = {p['cle']: p for p in l if not p.get('auto')}; ici = {p['cle'] for p in neuves if p.get('auto')}
    refus = [(c, connus[c][2]) for c in connus if c in cles and connus[c][2]] + [(c, intouchable(mains[c]) if c in mains else 'façade absente du relevé' if c in ici else 'inconnue du lieu') for c in cles if c not in connus]
    if refus: raise SystemExit('%s : refusé, rien n\'est écrit : %s' % (nom, ' ; '.join('%s : %s' % r for r in refus)))
    for cle, m, g, non in choix:
        if non or (cles and cle not in cles) or cle in ici: continue
        k = rang(cle, m); neuves.append(entree(cle, m, vues[cle], k)); dit.append('%s : %s (%s), variante %d' % (cle, m, g, k))
    if dit: print('\n'.join(dit))
    if neuves == l: return
    preparer(nom); t = open(f, encoding='utf-8').read()
    inscrire(nom, f, t, neuves); jeter(nom, parties)
def jeter(nom, l):
    """Ôte les paquets de ces boutiques ; rend combien il y en avait."""
    l = [f for p in l if os.path.exists(f := paquet_de(nom, p))]; [os.remove(f) for f in l]; return len(l)
def oter(nom, cles):
    """`--retirer` (T1064) : ces boutiques posées s'en vont de la fiche, leurs paquets avec, et la devanture simple du lieu revient entière.
    Un mur caché qu'un VOISIN avait cédé reste rangé chez lui jusqu'à son prochain bâti entier : sa clé `<lieu>/voisin` est aussi celle de la couture des deux rues, on ne peut pas les démêler, et rien ne s'en voit (il était derrière la vitrine peinte, et n'est ôté que cette rue ouverte)."""
    import pres_paquets as PP
    l = fiches.fiches()[nom]['paquet'].get('pres', []); siennes = {p['cle']: p for p in l}
    if not cles: raise SystemExit('%s : `--retirer` veut les clés des boutiques à ôter' % nom)
    if non := ['%s : %s' % (c, intouchable(siennes[c]) if c in siennes else 'pas posée ici') for c in cles if not siennes.get(c, {}).get('auto')]: raise SystemExit('%s : refusé, rien n\'est écrit : %s' % (nom, ' ; '.join(non)))
    verifier(nom, [p for p in l if p['cle'] not in cles])
    for c in cles: retirer(nom, c); print('%s : retirée' % c)
    if not jeter(nom, [siennes[c] for c in cles]): fiches.generer(); return              # jamais bâties : rien n'est coupé pour elles
    PP.construire(nom, paquets=False)
    fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom])
def ecarter(nom, p, raison, detail):
    """T1300 : cette boutique neuve ne tient pas une borne : elle quitte la fiche, son paquet avec, et sa vitrine peinte reste entière. La raison va dans `devantures.json` (`ecartee`) : `--poser` ne la réessaie que si on la nomme, ou si sa façade a changé."""
    print('LAISSÉE DE CÔTÉ : %s : %s (%s)' % (p['cle'], detail, raison)); retirer(nom, p['cle']); jeter(nom, [p]); vues = releve(nom); vues[p['cle']]['ecartee'] = {'raison': raison, 'detail': detail}; noter(nom, vues)
def retirer(nom, cle): f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); inscrire(nom, f, t, [p for p in json.loads(t)['paquet']['pres'] if p['cle'] != cle])
def inscrire(nom, f, t, neuves):
    voulu = json.loads(t); voulu['paquet']['pres'] = neuves
    for u in re.finditer(r'"pres": (?=\[)', t):                                      # un `style` a parfois ses propres listes `pres` (`notredame`) : la bonne est celle qui ne change que `paquet.pres`
        i = u.end(); _, j = json.JSONDecoder().raw_decode(t, i); neuf = t[:i] + json.dumps(neuves, ensure_ascii=False, indent=2).replace('\n', '\n' + ' ' * (u.start() - 1 - t[:i].rfind('\n'))) + t[j:]
        if json.loads(neuf) == voulu: break
    else: raise SystemExit('%s : fiche illisible' % nom)
    fiches.verifier_pres({nom: json.loads(neuf)}); avant = {p['cle'] for p in json.loads(t)['paquet']['pres']}; posees = [p['cle'] for p in neuves if p.get('auto') and p['cle'] not in avant]
    if posees:
        vues = releve(nom); [vues[c].update(plafond=DEBORD) for c in posees if c in vues]; noter(nom, vues)      # T1457 : `deborder`
    fiches.ecrire(f, neuf)


# ---------------------------------------------------------------- la garniture essayée, vérifiée
def debout(l):
    """Ce qui est posé par terre, et sur les tables, suit le sol."""
    sol = lambda z: SOL - 1e-6 < z < SOL + 0.02; tables = [(s, d) for n, s, d, z, _ in l if sol(z) and n.startswith(('table', 'gueridon'))]
    return [(n, s, d, z + 0.012 if sol(z) or 0.6 < z - SOL < 0.85 and any(abs(s - a) < 0.75 and abs(d - b) < 0.45 for a, b in tables) else z, r) for n, s, d, z, r in l]


# ---------------------------------------------------------------- l'éclat du soleil sur le laiton
ECLAT, LEVEE, SOLEIL_R = 9.0, 0.22, 3.1                                           # sous la borne de `t743` (12), ciel et lampes compris ; `LEVEE`, `SOLEIL_R` : ceux du jeu (`pres-lumiere.ts`, `t743`)
DEBORD = 0.01                                                                     # m : ce que le plafond d'une boutique neuve passe derrière ses murs (T1457)
ETOILES = {}                                                                      # {clé: les pièces dont l'étoile reste}, du dernier bâti ; `pres_rue` essaie une autre variante (T1300)
class Eclats:
    """`lumiereDedans` fige sur chaque sommet de métal le reflet du soleil vu à 3 m ; pile dans l'angle du miroir, une poignée ou un pied de portant devient une étoile blanche (T931, T991).
    Le même calcul ici, pour pousser la pièce de quelques centimètres avant de bâtir, au lieu de le découvrir dans `t743`."""
    def __init__(self, metier, version, t, n, L, soleil):
        import annexe as AN, zones_outils
        doc, b = AN.lire(os.path.join(fiches.SORTIE, fiches.nom_metier(metier, version))); q = next(x for x in doc['tex'] if x['c'] == 4); M = AN.tableau(b, *q['o'], 'u1', 4 if q.get('plans') else 0).reshape(q['h'], q['l'], 4) / 255.0
        self.masque = lambda uv: M[np.clip((uv[:, 1] * q['h']).astype(int), 0, q['h'] - 1), np.clip((uv[:, 0] * q['l']).astype(int), 0, q['l'] - 1)]
        s = np.array(zones_outils.VERS_SOLEIL); self.vers = np.array([s[:2] @ t, s[2], s[:2] @ n]); self.oeil = np.array([L / 2, 1.7, 3.0]); self.sens = -1 if soleil else 1; self.pieces = {}      # repère : le long, haut, rue
        for m in doc['mailles']: self.pieces[m['nom']] = [AN.tableau(b, m['att'][k][0], m['att'][k][1], '<f4', 4 * m['att'][k][2] if m.get('plans') else 0).reshape(-1, m['att'][k][2]) for k in ('position', 'normal', 'uv')]
    def pire(self, P, N, uv):
        """L'éclat de chaque sommet, en part de rouge ; 0 hors du métal."""
        u = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9); m = self.masque(uv); rug, met = m[:, 1], m[:, 2]; a = u(N + np.stack([0 * met, LEVEE * met, 0 * met], 1)); v = u(self.oeil - P); H = u(v + self.vers)
        nv, nl, nh, al = np.maximum(0.05, (a * v).sum(1)), np.maximum(0, a @ self.vers), np.maximum(0, (a * H).sum(1)), rug * rug; q = nh * nh * (al * al - 1) + 1
        return met * SOLEIL_R * nl * 0.5 / np.maximum(1e-4, 2 * nl * nv * (1 - al) + (nl + nv) * al) * al * al / np.maximum(1e-9, math.pi * q * q)
    def piece(self, nom, s, d, z, angle):
        P, N, uv = self.pieces[nom]; c, w = math.cos(math.radians(angle)), math.sin(math.radians(angle)); tourne = lambda V: np.stack([V[:, 0] * c + V[:, 2] * w, V[:, 1], V[:, 2] * c - V[:, 0] * w], 1)
        return float(self.pire(tourne(P) + (s, z, d), tourne(N) * self.sens, uv).max(initial=0))
    def eteindre(self, l, murales=(), interdits=()):
        """La garniture sans étoile : la pièce fautive est poussée, au plus près, le long de la rue ou vers le fond ; une pièce accrochée glisse le long de son mur, sans le quitter.
        `interdits` {(rang, x, y)} : les places où la sonde l'a déjà vue entrer dans une voisine. `gardees` : les pièces dont aucune place n'éteint l'étoile, laissées où elles sont."""
        pas = sorted([(x, y) for x in np.arange(-0.24, 0.25, 0.04) for y in (0, -0.06, -0.12)], key=lambda q: math.hypot(*q)); mises = [(n, *min(((s + x, d + y) for x, y in pas if (n not in murales or abs(x * math.cos(math.radians(a - 90)) + y * math.sin(math.radians(a - 90))) < 1e-6) and (i, round(s + x, 3), round(d + y, 3)) not in interdits and self.piece(n, s + x, d + y, z, a) < ECLAT), key=lambda q: math.hypot(q[0] - s, q[1] - d), default=(s, d)), z, a) for i, (n, s, d, z, a) in enumerate(l)]
        self.gardees = [q for q in mises if self.piece(*q) >= ECLAT]; return mises


# ---------------------------------------------------------------- le châssis, aux teintes de la boutique simple
def clair(c, k): return tuple(min(255, round(x * k)) for x in c)
def teintes(v):
    pierre = (206, 196, 174); c = pierre if v['pierre'] else tuple(v['c']); return {'bois': c, 'cadre': tuple(v['cadre']), 'use': clair(c, 0.9), 'metal': (196, 150, 84), 'seuil': (150, 144, 136)}
def bout_de_pied(A, s, g, z1, d):
    """Ferme, au bout `s` tourné vers `g`, le bas de glace de `E.soubassement` : plinthe, panneau, appui. Devant une façade de pierre, qui n'avance que de 2 cm, rien d'autre ne le cache, et le sol de la salle s'y voyait de biais (T1064)."""
    p = SOL + 0.09; l = [(d + 0.025, SOL - 0.02, s, 'use'), (d + 0.025, p, s, 'use'), (d, p + 0.02, s, 'bois'), (d, z1 - 0.045, s, None), (d, z1 - 0.045, s + 0.01 * g, 'cadre'), (d + 0.045, z1 - 0.035, s + 0.01 * g, 'cadre'), (d + 0.05, z1 - 0.01, s + 0.01 * g, 'cadre'), (d + 0.03, z1, s, None)]
    for (d0, z0, x, mat), (d1, h, *_) in zip(l, l[1:]):
        if mat: A.face([(x, -0.05, z0), (x, d0, z0), (x, d1, h), (x, -0.05, h)], mat, (g, 0, 0), 0.9)
def chassis(A, v):
    """Soubassement, châssis moulurés, embrasure, porte en relief entre les piles de la boutique simple, sous son bandeau : aux mêmes lignes qu'elle. Il monte 9 mm derrière son bandeau, qui reste et le cache : dans le même plan, les deux clignoteraient ; plus bas, un jour court en haut des glaces (T1053).
    Les 9 mm partent du bandeau tel qu'il est dessiné, au 1/128 m : comptés depuis `zh`, il n'en restait parfois que 0,1 (T1056)."""
    V, av, Z = round(v['zh'] * 128) / 128 + 0.009, v['av'], v['zs']; i0, i1 = v['piles']; A.part = 'menuiserie'; relief = not v['pierre'] and v['rang'] != 'T' and Z > 0.3
    for a, b in v['baies']:
        E.soubassement(A, a, b, Z, 'bois', av - 0.02 if av > 0.05 else av + 0.03, max(1, round((b - a) / 0.95)) if relief else 0, 'cadre', 'use'); E.cadre(A, a, b, Z, V, 'cadre', max(1, math.ceil((b - a) / 3.2)), d1=min(0.05, av + 0.02))
        if av <= 0.05: bout_de_pied(A, a, -1, Z, av + 0.03); bout_de_pied(A, b, 1, Z, av + 0.03)
    for x, g in ((i0, 1), (i1, -1)): A.joue(x, -0.09, av, SOL - 0.02, V + 0.006, 'bois', g, 0.9); A.pan(*sorted((x, x - g * 0.02)), SOL - 0.02, V + 0.006, -0.02, 'bois')      # une patte derrière la pile : son bord dessiné s'écarte de la joue de 1 à 3 mm (T1056)
    L = math.dist(v['a'], v['b'])
    for k, z0, z1, d in v.get('joues', ()): A.joue(L * k, -0.02, d, z0, z1, 'bois', -1 if k else 1, 0.9)
    if v['porte']:
        p0, p1 = v['porte']; mat = 'cadre' if v['pierre'] else 'bois'
        for a, b in ((p0 - 0.1, p0), (p1, p1 + 0.1)):
            if a > i0 - 0.05 and b < i1 + 0.05: A.bloc(a, b, -0.07, av, SOL - 0.02, V, mat, 'fgd', 0.9)
        E.porte(A, p0, p1, V, mat, 'metal', vantaux=2 if p1 - p0 > 1.18 else 1, horaires=False)
    if V > HAUT:                                                                   # le chant du plafond de la salle, caché par un linteau derrière la glace ; il déborde derrière les joues, sans jour dans les angles
        for a, b in v['baies']: A.pan(a - 0.05, b + 0.05, HAUT - 0.04, V + 0.006, -0.075, 'cadre')
        if v['porte']: A.bloc(p0 - 0.05, p1 + 0.05, -0.145, -0.06, HAUT - 0.045, V + 0.006, mat, 'fb')


def recette(p, v, a, b, tri, genre, eclats):
    """L'atelier de cette boutique, garni, vérifié par la sonde du métier ; une garniture qui traverse, flotte ou barre la porte laisse la place à la suivante."""
    import sonde_metier
    base = lambda lampes, M: Atelier(p['cle'], a, b, {}, teintes(v), lampes, M.AMBIANCE, M.CHAUD, metier=M.palette(), taille=(512, 32), y0=0, libres=()); fautes = []
    for essai, tours in [(e, n) for n in (1, 12) for e in range(ESSAIS)]:            # les six d'abord telles quelles : une boutique déjà posée sort identique
        interdits = set()
        for _ in range(tours):                                                      # puis en changeant de place la pièce que l'éclat a poussée dans sa voisine (une salière dans l'assiette, T1048)
            reste = TRI_MAX
            for tour in range(2):                                                   # le premier tour dit ce que coûtent la salle et le châssis
                P = Plan(v, p['variante'] + 4 * essai, genre, tri, reste); M, bat, lampes, meuble = garnitures()[p['metier']].garnir(P); A = base(lampes, M); A.retrait = v.get('retrait', (BORDS, BORDS)); P.mis = [(n, s + (A.retrait[0] - BORDS if s < 0.5 else BORDS - A.retrait[1] if s > P.L - 0.5 else 0), *q) for n, s, *q in P.mis]; bat(A)
                if meuble:
                    with A.dedans():
                        A.part = 'estrade'; [(A.bloc(x, y, -0.95, -0.06, P.Z - 0.05, P.Z, meuble, 'ha', 0.7), A.pan(x, y, SOL, P.Z - 0.05, -0.95, meuble, dos=True)) for x, y in v['baies']]
                chassis(A, v); reste = TRI_MAX - sum(len(f[0]) - 2 for f in A.F)
            avant = debout(P.mis); mises = eclats.eteindre(avant, getattr(M, 'MURALES', ()), interdits); M.poser(A, mises); vus = sonde_metier.sonder(M, A, [v['porte']] if v['porte'] else [])
            if not vus:
                ETOILES[p['cle']] = ['%s (%.2f, %.2f)' % (n, s, -d) for n, s, d, *_ in getattr(eclats, 'gardees', ())]
                for n, s, d, *_ in getattr(eclats, 'gardees', ()): print('ATTENTION : %s : « %s » (à %.2f m du bout, %.2f m de fond) garde une étoile de soleil, aucune place à 24 cm près ne l\'éteint : essayer une autre `variante` dans la fiche' % (p['cle'], n, s, -d))
                return A
            neufs = {(i, round(b[1], 3), round(b[2], 3)) for i, (a_, b) in enumerate(zip(avant, mises)) if tuple(a_[1:3]) != tuple(b[1:3]) and any('%s (%.2f, %.2f, %.2f)' % tuple(b[:4]) in f for f in vus)} - interdits
            if not neufs: break
            interdits |= neufs
        fautes.append(vus)
    raise Refus('%s : aucune garniture ne passe la sonde : %s' % (p['cle'], fautes[-1][:4]))


def dehors(A, v):
    """Le châssis en `vcFlat` : la teinte de la boutique simple × la lumière que son constructeur donne à cette direction × l'ombre cuite dans l'atelier (un mur dégagé : 0,68)."""
    lum = {k: np.array(x) for k, x in v['lumiere'].items()}; T = {n: np.array(lin(c)) for n, c in teintes(v).items()}; q, idx = {'position': [], 'normal': [], 'color': []}, []; S = {}
    for i, (P, N, mat, k, part, u) in enumerate(A.F):
        if A.de[i][0]: continue
        ids = []
        for r, (pos, n, f) in enumerate(zip(A.place(P), np.asarray(N, float), A.k[i] if k is None else [k] * len(P))):
            n = n / np.linalg.norm(n); l = lum['n'] * max(0, n[1]) ** 2 + lum['n'] * min(0, n[1]) ** 2 + lum['d' if n[0] > 0 else 'g'] * n[0] ** 2 + lum['h' if n[2] > 0 else 'b'] * n[2] ** 2
            c = T[mat] * l * min(1.1, (float(f) / 0.68) ** 0.6); m = A.t * n[0] + A.n * n[1]; cle = (*(round(float(x), 4) for x in pos), round(float(m[0]), 3), round(float(n[2]), 3), round(float(-m[1]), 3), *(round(float(x), 3) for x in c)); ids.append(S.setdefault(cle, len(S)))
        idx += [ids[0], ids[2], ids[1]] + ([ids[0], ids[3], ids[2]] if len(ids) == 4 else [])
    V = np.array(list(S)); return {'position': V[:, :3], 'normal': V[:, 3:6], 'color': V[:, 6:], 'idx': idx}


def deborder(A, e):
    """T1457 : le plafond de la salle passe de `e` mètres derrière ses murs, lumière déjà cuite. Bord à bord, l'arrondi des sommets laissait passer un rayon qui visait juste l'arête (`t1010` : `tisanes`, `clarence`).
    `plafond` du relevé, écrit par `--poser` : une boutique posée avant n'en a pas et sort identique."""
    if not e: return
    l = [f[0] for f, de in zip(A.F, A.de) if de == (1, None) and abs(f[0][:, 2] - HAUT).max() < 1e-6]
    if not l: return
    Q = np.concatenate(l); g, h, f = Q[:, 0].min(), Q[:, 0].max(), Q[:, 1].min()      # ses propres bords : les cloisons ne sont pas toujours au même retrait
    for P in l: P[:, 0] += e * ((abs(P[:, 0] - h) < 1e-6) * 1 - (abs(P[:, 0] - g) < 1e-6)); P[:, 1] -= e * (abs(P[:, 1] - f) < 1e-6)


def assembler(nom, p, metiers):
    """Comme `pres_paquets.assembler`, pour une entrée `auto` : (de quoi refaire le paquet, ses octets, triangles et textures comptés, métier compris, ce qu'il contient)."""
    import pres_paquets as PP, zones as Z, zones_outils
    verifier(nom, [p], True); v = releve(nom)[p['cle']]; m = metiers[p['metier']]; genre = ranger(v)[1]; a, b = PP.coins(p); t = (b - a) / math.dist(a, b); n = np.array((p['nx'], p['ny'])); soleil = n @ zones_outils.VERS_SOLEIL[:2] > 0; ec = Eclats(p['metier'], m['version'], t, n, math.dist(a, b), soleil); A = recette(p, v, a, b, m['tri'], genre, ec); A.cuire(PROF, HAUT); A.V = []; deborder(A, v.get('plafond', 0))
    piece = A.solide([i for i, d in enumerate(A.de) if d == (1, None)], A.palettes[1], A.k.get, lambda P, N: (A.place(P), N), (A.t, A.n))
    if soleil: N = piece['normal']; N[abs(N - (n[0], 0.0, -n[1])).max(1) < 1e-6] *= -1      # B1087 : cuite comme à l'ombre, la pièce tourne le dos au soleil de la rue
    P, N = piece['position'], piece['normal']; local = lambda V, o: np.stack([(np.stack([V[:, 0], -V[:, 2]], 1) - o) @ t, V[:, 1], (np.stack([V[:, 0], -V[:, 2]], 1) - o) @ n], 1); N[ec.pire(local(P, a), local(N, 0), piece['uv']) > ECLAT] = (-n[0], 0.0, n[1])      # un bouton de tiroir de la salle ne se pousse pas : il perd son étoile
    poses = [[n, *(round(float(x), 3) for x in q), *([-1] if soleil else [])] for n, *q in A.poses]
    mailles = [PP.maille('pres-' + p['cle'], 'vcFlat', dehors(A, v)), PP.maille('pres-%s-dedans' % p['cle'], m['mat'], piece, 1)]; plus = {'metier': {'nom': p['metier'], 'version': m['version'], 'sha': m['sha']}, 'pieces': poses}
    faire = lambda: Z.paquet('%s-pres-%s' % (nom, p['cle']), p['version'], *PP.RIEN, mailles, [], [], plus=plus)[0]
    return faire, faire(), PP.triangles(mailles) + sum(m['tri'][q[0]] for q in A.poses), m['gpu'], A.compte


def cede(q, v, verre):
    """Ce que la coupe ôte d'une boutique `auto` : ses faces entre les piles et sous le bandeau ; du verre, seulement la carte peinte du fond : la glace de la rue reste.
    Devant, 0,14 m partout : l'embrasure et la porte d'une devanture de pierre (`av` 0,02) avancent autant que celles d'une devanture de bois, et restaient dans la pièce (T1053)."""
    return ((q[..., 0] > v['piles'][0] - 0.005) & (q[..., 0] < v['piles'][1] + 0.005) & (q[..., 2] < v['zh'] + 0.005) & (q[..., 1] > -2.6) & (q[..., 1] < (-0.5 if verre else max(v['av'], 0.1) + 0.04))).all(1)


def paquet_de(nom, p): return os.path.join(fiches.SORTIE, fiches.nom_paquet('%s-pres-%s' % (nom, p['cle']), {'paquet': p}))
def degager(nom, l, sien=True, voisins=True):
    """Coupe le lieu (`sien`), puis les murs des voisins qui traversent ces boutiques (`voisins`) ; rend leurs relevés."""
    import pres_paquets as PP
    if sien: PP.construire(nom, paquets=False)
    vues = {c: v for c, v in releve(nom).items() if c in {p['cle'] for p in l}}
    for n in sorted({n for q in intrus(nom, vues).values() for n in q} - {nom}) if voisins else (): PP.construire(n, paquets=False) if fiches.fiches()[n]['paquet'].get('pres') else ouvrir_lieu(n)
    return vues
def metiers(noms):
    """{métier: son paquet}, bâti une seule fois par processus : `pres_rue` en redemande à chaque garniture essayée."""
    import pres_paquets as PP
    for n in noms: MODELES[n] = MODELES.get(n) or PP.metier(n)
    return {n: MODELES[n] for n in noms}
MODELES = {}
FAITS = {}                                                                        # ce que ce processus a déjà bâti : `pres_rue` recoupe la rue plusieurs fois sans refaire ses boutiques
def panne(e):
    """Ce qu'on note d'une boutique qui n'a pas pu être bâtie : le refus de la sonde, ou la panne de l'outil sur elle (T1350 : elle ne tue plus la passe)."""
    return str(e).split(' : ', 1)[-1] if isinstance(e, Refus) else '%s : %s' % (type(e).__name__, str(e)[:160])
def signature(nom, p): v = releve(nom).get(p['cle']); return os.path.exists(paquet_de(nom, p)) and json.dumps([p, v], sort_keys=True)
def batir(nom, livrees=None, voisins=True):
    """Refait les seuls paquets `auto`, puis la coupe du lieu : les faites à la main ne sont ni rebâties ni relues. `livrees` : les clés qu'on ne met jamais de côté (sinon, celles qui ont déjà leur paquet). `voisins=False` : sans couper chez eux, le plus long ; `pres_rue` trie d'abord les boutiques (T1300)."""
    import time, pres_paquets as PP
    l = [p for p in fiches.fiches()[nom]['paquet'].get('pres', []) if p.get('auto')]
    if not l: raise SystemExit('%s : aucune boutique posée par l\'outil : `--poser` d\'abord' % nom)
    verifier(nom, l, True); noms = sorted({p['metier'] for p in l})
    for n in noms: fiches.verifier_versions(n)
    retraits(nom); joues(nom); debut = time.time(); m = metiers(noms); milieu = time.time(); neuves = {p['cle'] for p in l if (not os.path.exists(paquet_de(nom, p)) if livrees is None else p['cle'] not in livrees)}
    for p in list(l):
        if (vu := signature(nom, p)) and FAITS.get((nom, p['cle'])) == vu: continue
        try: PP.paquet(nom, p, None, m); FAITS[nom, p['cle']] = signature(nom, p)
        except (Refus, Exception) as e:                                             # neuve : laissée de côté, la rue continue ; déjà livrée : on s'arrête
            if p['cle'] not in neuves: raise
            l.remove(p); ecarter(nom, p, 'garniture' if isinstance(e, Refus) else 'panne', panne(e))
    fin = time.time(); vues = degager(nom, l, voisins=voisins); lieu = time.time(); reste = {c: q for c, q in intrus(nom, vues).items() if voisins or nom in q}
    for c in reste:                                          # T1056 : jamais livrée bouchée
        if c not in neuves: raise SystemExit('un mur caché traverse encore : %s' % reste)
        p = next(p for p in l if p['cle'] == c); l.remove(p); ecarter(nom, p, 'mur', 'un mur traverse encore sa salle (%s)' % ', '.join(reste[c]))
    if reste: vues = degager(nom, l, voisins=voisins)
    fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom]); print('%s : %d boutiques auto en %.0f s (métiers %.0f s, coupe du lieu et des voisins %.0f s)' % (nom, len(l), fin - milieu, milieu - debut, lieu - fin))
    for n, c in oubliees_du_lieu(nom, vues).items(): print('ATTENTION : « %s » garde du décor de la devanture simple dans %s : à ajouter à `pres_coupe.entiers`' % (n, ', '.join(c)))


if __name__ == '__main__':
    nom, *l = sys.argv[1:]
    sys.modules['pres_auto'] = sys.modules['__main__']                         # un seul exemplaire : `pres_paquets` et `pres_rue` l'importent aussi
    if l == ['--batir']: sys.exit(batir(nom))
    if l == ['--essai']: import pres_rue; sys.exit(pres_rue.a_blanc(nom))       # T1350 : le tri préalable de `--rue`
    if l == ['--ouvrir']: sys.exit(ouvrir_lieu(nom))                          # appelé par `lieu.py` après un bâti entier
    if l[:1] == ['--retirer']: sys.exit(oter(nom, l[1:]))
    vues = relever(nom); sortie = trier(nom, vues, fiches.fiches()[nom]['paquet'].get('pres', []))
    for cle, m, g, non in sortie: print('%-14s %s' % (cle, non or '%s (%s)' % (m, g)))
    print('%d devantures, %d possibles' % (len(sortie), sum(not n for *_, n in sortie)))
    if '--rue' in l: import pres_rue; sys.exit(pres_rue.rue(nom, {c: non for c, *_, non in sortie if non}))
    if '--poser' in l: poser(nom, [c for c in l if not c.startswith('--')])
    if '--batir' in l: batir(nom)
