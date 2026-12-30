"""T995 : l'intérieur standard du métier posé tout seul derrière une devanture simple (docs/lieux/devantures-hd.md, « Pose automatique »).

  python3 tools/lieux/commun/pres_auto.py <lieu>                  # relève le lieu et dit ce qu'il ferait de chaque boutique ; n'ajoute rien
  python3 tools/lieux/commun/pres_auto.py <lieu> --poser [clé …]  # inscrit ces boutiques (ou toutes les possibles) dans la fiche, `auto`
  python3 tools/lieux/commun/pres_auto.py <lieu> --batir          # les bâtit, elles seules, et refait la coupe du lieu ; `lieu.py <lieu> --pres` les bâtit avec les autres

Le dehors reste celui de la devanture simple : piles, enseigne, store, corniche ne bougent pas. Entre les piles, sous le bandeau, ses cartes peintes cèdent à un
châssis, un soubassement et une porte en relief, à ses couleurs (`vcFlat`, aucune texture), et à la pièce du métier. Rien n'est dessiné par boutique : la place, la
largeur, les baies, la porte et les teintes viennent du constructeur du lieu (`relever`), la garniture de `GARNITURES`, sur des pièces à leur vraie taille.
Une boutique faite à la main, ou à part, n'est jamais touchée : une place déjà prise par une entrée sans `auto` est refusée (`prise`)."""
import importlib, json, math, os, re, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np

import etalages_pres as E
import fiches
from devanture_pres import Atelier
from etalages_pres import SOL
from zones_outils import lin

PROF, HAUT, BORDS = 3.0, 2.95, 0.05
TRI_MAX, ESSAIS = 5900, 6                                                         # sous la borne du moteur (6 000) ; garnitures essayées avant de renoncer
# Le commerce de la boutique (`boutiques.BOUTIQUES`) → (métier prêt, ce qu'il vend). Un commerce absent d'ici reste tel quel : jamais un métier qui mentirait.
TROC = {'mode': ('vetements', 'femme'), 'maille': ('vetements', 'maille'), 'homme': ('vetements', 'homme'), 'enfant': ('vetements', 'enfant'), 'bebe': ('vetements', 'enfant'),
        'costume-enfant': ('vetements', 'enfant'), 'beaute': ('beaute', 'parfum'), 'savon': ('beaute', 'savon'), 'hotel': ('hotel', 'salon')}
AUTRES = {'ongles': 'onglerie'}                                                     # rangées sous un commerce qui n'est pas tout à fait le leur
SANS_GARNITURE = {'cafe': 'cafe', 'optique': 'opticien', 'chaussures': 'chaussures', 'bottines': 'chaussures', 'pain': 'boulangerie', 'chocolat': 'chocolatier', 'bijoux': 'bijoux', 'or': 'bijoux', 'brasserie': 'restaurant', 'tables': 'restaurant'}


# ---------------------------------------------------------------- le relevé
def fichier(nom): return os.path.join(fiches.LIEUX, nom, 'devantures.json')
def relever(nom):
    """Fait tourner le constructeur du lieu et note chaque devanture qu'il pose : place, baies, teintes, et la lumière qu'il donne à une face blanche dans cinq directions. N'écrit que `devantures.json`."""
    import boutiques, zones_outils
    f = fiches.fiches()[nom]; style = f['paquet'].get('style', {}); vues = {}; origine = boutiques.Devanture.boutique
    def boutique(self, s0, s1, H, cle, pierre):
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
    if rep: zones_outils.tourner_soleil(rep.a)
    if 'rasant' in style: zones_outils.raser(style['rasant'])
    boutiques.Devanture.boutique = boutique; chemin = os.path.join(fiches.LIEUX, nom, 'fiche.json'); texte = open(chemin, encoding='utf-8').read()
    try: importlib.import_module(f['paquet'].get('constructeur', 'brouillon')).construire(nom, f)
    finally:
        boutiques.Devanture.boutique = origine
        if open(chemin, encoding='utf-8').read() != texte: fiches.ecrire(chemin, texte)      # un constructeur remet sa fiche en page
    if not vues: raise SystemExit('%s : aucune devanture simple relevée' % nom)
    fiches.ecrire(fichier(nom), '{\n' + ',\n'.join(' %s: %s' % (json.dumps(k), json.dumps(v, ensure_ascii=False)) for k, v in vues.items()) + '\n}\n'); return vues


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
    for cle, v in vues.items(): a, b = np.array(v['a']), np.array(v['b']); L = math.dist(a, b); t = (b - a) / L; R[cle] = (a, t, np.array([t[1], -t[0]]), L, HAUT - 0.05)
    return R
def perces(q, L, haut):
    """Les triangles `q` (n, 3, [long du mur, rue, haut]) qui traversent la pièce : des rayons tirés de la vitrine et d'un bout à l'autre."""
    lo, hi = q.min(1), q.max(1); tous = np.zeros(len(q), bool); ou = np.nonzero((lo[:, 0] < L - 0.3) & (hi[:, 0] > 0.3) & (lo[:, 1] < -0.35) & (hi[:, 1] > 0.3 - PROF) & (hi[:, 2] > 0.3) & (lo[:, 2] < haut))[0]
    if not len(ou): return tous
    q = q[ou]; e, f_, vu = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0], np.zeros(len(ou), bool)
    def perce(o, D, face):
        h = np.cross(D, f_); k = (e * h).sum(1); ok = (k < -1e-9) if face else abs(k) > 1e-9; k = np.where(ok, k, 1.0); W = o - q[:, 0]; u = (W * h).sum(1) / k; g = np.cross(W, e); x = (g @ D) / k; y = (f_ * g).sum(1) / k; return ok & (u >= 0) & (x >= 0) & (u + x <= 1) & (y > 0) & (y < 1)
    for z in (0.5, 1.4, haut):
        for s in np.arange(0.35, L - 0.3, 0.4): vu |= perce(np.array([s, -0.35, z]), np.array([0, 0.65 - PROF, 0.0]), True)
        for y in (-0.45, -1.0, -1.7, -2.4): vu |= perce(np.array([0.35, y, z]), np.array([L - 0.7, 0, 0.0]), False)
    tous[ou[vu]] = True; return tous
def dessinees(doc):
    """Les mailles qui peuvent dresser un mur ; les écrans dressés d'une feuille de sol ne sont pas dessinés (`solPlat`)."""
    bases = {m['nom']: m.get('base') for m in doc.get('mats', [])}
    return [m for m in doc.get('mailles', []) if not m.get('modele') and 'position' in m.get('att', {}) and m['att']['position'][2] >= 3 and bases.get(m['mat']) != 'sol']
def tableaux(m, b):
    import annexe as AN
    pl, size = bool(m.get('plans')), 4 if m['u32'] else 2
    return {k: AN.tableau(b, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c) for k, (o, n, c) in m['att'].items()}, AN.tableau(b, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)
def bouts(m, I):
    """(les triangles toujours dessinés, [[clé, triangles]] des bouts coupés)."""
    o = len(I) - sum(k for _, k in m.get('coupes', [])); tete, l = I[:o], []
    for k, n in m.get('coupes', []): l.append([k, I[o:o + n]]); o += n
    return tete, l
def au_mur(P, r): a, t, w, *_ = r; d = np.stack([P[..., 0], -P[..., 2]], -1) - a; return np.stack([d @ t, d @ w, P[..., 1]], -1)
def intrus(nom, vues):
    """{clé: [lieux]} : les boutiques dont la pièce est traversée par un mur aveugle d'un lieu voisin, ou d'un lointain, et que rien n'ôte encore."""
    import annexe as AN
    fiche = fiches.fiches()[nom]; regle = fiche['paquet']['pres_coupe']; siens = {*regle['entiers'], *regle['tailles'], *regle['fonds']}; R, trouves = pieces(nom, vues), {}
    C = np.array([a + t * L / 2 for a, t, _, L, _ in R.values()])
    for autre, f in fiches.fiches().items():
        ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(autre, f)) if f.get('paquet') else ''
        if not os.path.exists(ici): continue
        doc, b = AN.lire(ici)
        for m in dessinees(doc):
            if autre == nom and m['nom'] in siens: continue
            A, I = tableaux(m, b); P = A['position'][:, :3]
            if not ((C[:, 0] > P[:, 0].min() - 12) & (C[:, 0] < P[:, 0].max() + 12) & (C[:, 1] > -P[:, 2].max() - 12) & (C[:, 1] < -P[:, 2].min() + 12)).any(): continue
            tete, l = bouts(m, I); T = P[np.concatenate([tete, *(i for k, i in l if not k.startswith(('pres/', nom + '/')))])]      # ce qui s'en va quand ce lieu est ouvert ne gêne pas
            for cle, r in R.items():
                if perces(au_mur(T, r), r[3], r[4]).any() and autre not in trouves.setdefault(cle, []): trouves[cle].append(autre)
    return {c: l for c, l in trouves.items() if l}
def ouvrir_maille(m, b, salles):
    """Taille au bord de chaque pièce les murs qui la traversent, et range ce qui est dedans sous la clé de `salles` [(clé, pièce)] ; un bout déjà rangé le reste. Rend (attributs, indices), ou None si rien ne traverse."""
    import pres_paquets as PP
    A, I = tableaux(m, b); tete, l = bouts(m, I); reste, pris = [list(f) for f in tete], {}
    for cle, r in salles:
        L, haut = r[3], r[4]; vus = perces(au_mur(A['position'][:, :3][np.array([f[:3] for f in reste])], r), L, haut) if reste else np.zeros(0, bool)      # une face taillée est convexe et plate : ses trois premiers sommets la situent
        if not vus.any(): continue
        plans = lambda q: np.stack([q[..., 2] - haut - 0.06, -q[..., 0], q[..., 0] - L, q[..., 1] + 0.02, -PROF - 0.02 - q[..., 1]], -1)      # jusqu'au plafond de la salle : arrêté au haut de la glace, le mur pendait dessous en lame grise
        A, dedans, dehors_ = PP.tailler(A, [f for f, v in zip(reste, vus) if v], lambda P: au_mur(P[:, :3], r), plans); reste = [f for f, v in zip(reste, vus) if not v] + dehors_; pris.setdefault(cle, []).extend(dedans)
    if not any(pris.values()): return None
    eventail = lambda l: np.array([(f[0], a, c) for f in l for a, c in zip(f[1:], f[2:])], int).reshape(-1, 3)
    for cle, f in pris.items():
        ici = next((q for q in l if q[0] == cle), None)
        if ici: ici[1] = np.concatenate([ici[1], eventail(f)])
        else: l.append([cle, eventail(f)])
    sert, tout = np.unique(np.concatenate([eventail(reste), *(i for _, i in l)]), return_inverse=True); m['coupes'] = [[k, len(i)] for k, i in l]
    return {k: v[sert] for k, v in A.items()}, tout.reshape(-1, 3)
def ouvrir_chez(nom, doc, b):
    """Dans le paquet du lieu `nom` : les murs qui traversent une boutique `auto` d'un AUTRE lieu passent sous `<autre>/voisin`, ôtés tant que cet autre lieu est ouvert, là sinon. Lu dans les fiches des autres lieux : un voisin rebâti seul le refait de lui-même. Rend (doc, tableaux, triangles rangés)."""
    import tempfile, annexe as AN
    salles = [(n + '/voisin', r) for n, f in fiches.fiches().items() if n != nom and os.path.exists(fichier(n)) and (l := {p['cle'] for p in f['paquet'].get('pres', []) if p.get('auto')}) for r in pieces(n, {c: v for c, v in releve(n).items() if c in l}).values()]
    if not salles: return doc, b, 0
    neuf, neufs, avant = json.loads(json.dumps(doc)), {}, sum(n for m in doc['mailles'] for _, n in m.get('coupes', []))
    for m in dessinees(neuf):
        if (x := ouvrir_maille(m, b, salles)): neufs[m['nom']] = x
    if not neufs: return doc, b, 0
    with tempfile.TemporaryDirectory() as d: AN.ecrire(neuf, b, neufs, os.path.join(d, 'x')); doc, b = AN.lire(os.path.join(d, 'x'))
    n = sum(n for m in doc['mailles'] for _, n in m.get('coupes', [])) - avant; print('%s : %d triangles de murs cachés rangés pour les boutiques d\'un voisin (%s)' % (nom, n, ', '.join(neufs))); return doc, bytes(b), n
def ouvrir_lieu(nom):
    """`ouvrir_chez` sur le paquet livré d'un lieu sans devantures HD (les autres le font dans `pres_paquets.construire`, avant leurs photos) ; monte sa version si elle est en ligne."""
    import annexe as AN
    fiche = fiches.fiches()[nom]; ici = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche)); doc, b, n = ouvrir_chez(nom, *AN.lire(ici))
    if not n: return
    AN.ecrire(doc, b, {}, ici); f = fiches.nom_paquet(nom, fiche)
    if fiches.change_en_ligne(f, open(ici, 'rb').read()):
        doc, b = AN.lire(ici); doc['version'] = fiche['paquet']['version'] = fiches.monter(nom); AN.ecrire(doc, b, {}, os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))); os.remove(ici)
    fiches.empreinte(nom, fiche)
def croisee(nom, v):
    """La boutique HD d'un AUTRE lieu dont la salle recouvre celle-ci : la même boutique d'angle, vue de l'autre rue. Deux salles se traverseraient."""
    a, t, w, L, _ = pieces(nom, {'v': v})['v']; G = np.array([a + t * s - w * d for s in np.arange(0.3, L - 0.2, 0.25) for d in np.arange(0.3, PROF - 0.2, 0.25)])
    for n, f in fiches.fiches().items():
        for p in f['paquet'].get('pres', []) if n != nom and f.get('paquet') else ():
            q = G - (p['x'], p['y']); m = np.array((p['nx'], p['ny'])); d = q @ m
            if ((abs(q @ (m[1], -m[0])) < p['demi'] - 0.1) & (d < -0.1) & (d > 0.1 - PROF)).any(): return '%s, %s' % (p['cle'], n)
def trier(nom, vues, l):
    """[(clé, métier ou None, ce qu'il vend, pourquoi pas)] ; ne force aucun métier."""
    pris = {p['cle'] for p in l if not p.get('auto')}; prets = fiches.metiers(); sortie = []
    for cle, v in vues.items():
        p = prise(v, l); m, genre = TROC.get(v['commerce'], (None, None)); L = math.dist(v['a'], v['b'])
        non = 'faite à la main (%s)' % p['cle'] if p else 'bout de la rue voisine : à poser dans son lieu' if cle.startswith('bout-') else 'aucun métier prêt pour « %s »' % AUTRES[v['boutique']] if v['boutique'] in AUTRES else 'clé prise par une devanture faite à la main' if cle in pris else 'local vide' if v['commerce'] == 'vide' else \
            'métier %s prêt, garniture à écrire' % SANS_GARNITURE[v['commerce']] if v['commerce'] in SANS_GARNITURE else 'aucun métier prêt pour « %s »' % v['commerce'] if m not in prets else 'trop étroite ou trop large (%.1f m)' % L if not 2.4 < L < 14 else 'sa salle croise celle d\'une boutique déjà en HD (%s)' % x if (x := croisee(nom, v)) else None
        sortie.append((cle, None if non else m, genre, non))
    return sortie
def entree(cle, metier, v, variante):
    a, b = np.array(v['a']), np.array(v['b']); L = math.dist(a, b); t = (b - a) / L; m = (a + b) / 2
    return dict(cle=cle, metier=metier, auto=True, variante=variante, version=1, x=round(float(m[0]), 3), y=round(float(m[1]), 3), nx=round(float(t[1]), 6), ny=round(float(-t[0]), 6) + 0.0, demi=round(L / 2, 3), haut=v['zh'])
def poser(nom, cles=()):
    """Inscrit les boutiques possibles dans la fiche ; une entrée faite à la main ne bouge pas d'un caractère. Une `auto` qui n'est plus possible (place prise depuis à la main) s'en va."""
    f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); l = json.loads(t)['paquet']['pres']; vues = releve(nom); neuves = [p for p in l if not p.get('auto') or (p['cle'] in vues and not prise(vues[p['cle']], l))]
    choix = trier(nom, vues, neuves); connus = {c for c, *_ in choix}; hors = {c: non for c, m, g, non in choix if non}
    for p in [p for p in neuves if p.get('auto') and p['cle'] in hors]: neuves.remove(p); print('%s : retirée, %s' % (p['cle'], hors[p['cle']]))
    refus = [(c, non) for c, m, g, non in choix if c in cles and non] + [(c, 'inconnue du lieu') for c in cles if c not in connus]
    if refus: raise SystemExit('%s : refusé, rien n\'est écrit : %s' % (nom, ' ; '.join('%s : %s' % r for r in refus)))
    for cle, m, g, non in choix:
        if non or (cles and cle not in cles) or any(p['cle'] == cle for p in neuves): continue
        rang = sum(p.get('metier') == m for p in neuves); neuves.append(entree(cle, m, vues[cle], rang)); print('%s : %s (%s), variante %d' % (cle, m, g, rang))
    inscrire(nom, f, t, neuves)
def retirer(nom, cle): f = os.path.join(fiches.LIEUX, nom, 'fiche.json'); t = open(f, encoding='utf-8').read(); inscrire(nom, f, t, [p for p in json.loads(t)['paquet']['pres'] if p['cle'] != cle])
def inscrire(nom, f, t, neuves):
    i = t.index('[', t.index('"pres": [')); _, j = json.JSONDecoder().raw_decode(t, i); marge = ' ' * (len(t[:i]) - 1 - t[:i].rfind('\n') - len('"pres": ')); neuf = t[:i] + json.dumps(neuves, ensure_ascii=False, indent=2).replace('\n', '\n' + marge) + t[j:]
    if json.loads(neuf)['paquet']['pres'] != neuves: raise SystemExit('%s : fiche illisible' % nom)
    fiches.verifier_pres({nom: json.loads(neuf)}); fiches.ecrire(f, neuf)


# ---------------------------------------------------------------- les garnitures, pièces à leur vraie taille
class Plan:
    """La place à garnir : `L`, `baies`, `porte` (ou None), `v` la variante, `Z` le dessus des estrades. `mis` : [(pièce, s, d, z, angle)]. `reste` : triangles encore libres."""
    def __init__(self, v, variante, genre, tri, reste):
        self.L, self.baies, self.porte, self.v, self.genre, self.tri, self.reste, self.mis = math.dist(v['a'], v['b']), v['baies'], v['porte'], variante, genre, tri, reste, []
        self.sens = -1 if variante % 2 else 1; self.Z = max(SOL + 0.06, v['zs'] - 0.004); self.axe = sum(self.porte) / 2 if self.porte else self.L / 2
    def met(self, *q):
        n = self.tri[q[0]]
        if n > self.reste: return False
        self.reste -= n; self.mis.append((*q, 0)[:5]); return True
    def groupe(self, g, s, z0, d0=0.0):
        """Un groupe entier ou rien : [(pièce, ds, d, dz, angle)] autour de `s`, retourné si la boutique l'est."""
        if sum(self.tri[q[0]] for q in g) > self.reste: return False
        return all([self.met(n, s + ds * self.sens, d0 + d, z0 + dz, a * self.sens) for n, ds, d, dz, a in g])
    def vitrines(self, groupes, z, part, jeu=0.16, marge=0.12):
        """Chaque baie reçoit des groupes à tour de rôle, à intervalles égaux ; `part` : ce que les vitrines peuvent prendre du compte de triangles, les lourds cèdent aux légers ensuite."""
        fin = self.reste * (1 - part); M = [k for k, g in enumerate(groupes) if any(q[0][:5] in ('manne', 'buste') for q in g[1])] or range(len(groupes)); k = M[self.v % len(M)]; poids = lambda g: sum(self.tri[q[0]] for q in g[1]); long = sum(b - a for a, b in self.baies)
        vus, noms, debout = [], [], lambda g: [q[0] for q in g[1] if q[0][:5] in ('manne', 'buste')]
        # Un mannequin ne revient qu'une fois tous les autres sortis (deux fois le même dans une vitrine se voit), et un objet bas suit un objet debout.
        for a, b in self.baies:
            place, l, lim = b - a - 2 * marge, [], (self.reste - fin) * (b - a) / long; long -= b - a
            while True:
                tient = [g for g in groupes[k % len(groupes):] + groupes[:k % len(groupes)] if g[0] + jeu * (len(l) > 0) <= place and poids(g) <= lim and g not in l[-2:]]
                if not tient: break
                g = min(tient, key=lambda g: (bool(debout(g)) == bool(vus and debout(vus[-1])), max([noms.count(n) for n in debout(g)], default=0), vus.count(g))); vus.append(g); noms += debout(g); place -= g[0] + jeu * (len(l) > 0); lim -= poids(g); l.append(g); k = groupes.index(g) + 1
            e = place / (len(l) + 1); s = a + marge + e
            for w, g in l[::self.sens]: self.groupe(g, s + w / 2, z); s += w + jeu + e
    def libres(self, pris, bord=0.12):
        """Ce qui reste de la largeur quand on ôte `pris` [(s0, s1)]."""
        l, s = [], bord
        for a, b in sorted(pris):
            if a - s > 0.3: l.append((s, a))
            s = max(s, b)
        return l + ([(s, self.L - bord)] if self.L - bord - s > 0.3 else [])
    def comptoir(self, w, bord=0.35):
        """Contre le bout le plus loin de la porte ou le plus près, selon la variante."""
        gauche = (self.axe > self.L / 2) != bool(self.v // 2 % 2); return (bord, bord + w) if gauche else (self.L - bord - w, self.L - bord)
def file(a, b, w, jeu):
    """Centres de ce qui tient de `w` en `w` entre `a` et `b`, à intervalles égaux."""
    n = int((b - a + jeu) // (w + jeu)); e = (b - a - n * w) / (n + 1) if n else 0; return [a + e + w / 2 + (w + e) * k for k in range(n)]
def rampes(L, *rangs): return [((k + 0.5) * L / max(1, round(L / pas)), d, z, f) for d, z, f, pas in rangs for k in range(max(1, round(L / pas)))]


def garnir_vetements(P):
    import metier_vetements as M
    T, C, g, L, v = M.TABLE, M.COMPTOIR, P.genre, P.L, P.v
    seul = lambda n, a=0, w=0.72: (w, [(n, 0, -0.5, 0, a)]); avec = lambda n, a, q, da=20: (1.06, [(n, -0.16, -0.54, 0, a), (q, 0.36, -0.3, 0, da)])
    haut = lambda c, h, q, a=10: (0.46, [(c, 0, -0.46, 0, 0), (q, 0, -0.46, h, a)])
    FEMME = [avec('mannequin-manteau', 10, 'sac-cuir'), haut('cube-corail', 0.3, 'escarpins', 25), seul('mannequin-robe', -12), avec('mannequin-jupe', -8, 'sac-noir', -15), haut('gradin-chene', 0.42, 'chapeau-paille'), haut('gradin-chene', 0.42, 'pile-mailles', 8), haut('cube-canard', 0.44, 'sac-vif', -12), avec('mannequin-jean', 12, 'escarpins', 30), haut('cube-blanc', 0.2, 'pile-vive')]
    MAILLE = [seul('mannequin-maille', 12), haut('gradin-chene', 0.42, 'pile-mailles'), seul('buste-maille', -10, 0.6), haut('cube-canard', 0.44, 'pile-vive', -8), avec('mannequin-jupe', -10, 'sac-cuir'), haut('cube-corail', 0.3, 'pile-sombre', 12), avec('mannequin-manteau', 8, 'sac-vif'), haut('cube-blanc', 0.2, 'chapeau-feutre')]
    HOMME = [avec('mannequin-costume', 8, 'souliers', 25), haut('gradin-chene', 0.42, 'chemises-blanches', 5), seul('mannequin-maille', -14), haut('cube-canard', 0.44, 'chapeau-feutre'), seul('mannequin-costume', -10), haut('gradin-chene', 0.42, 'chemises-bleues', -8), haut('cube-blanc', 0.2, 'souliers', 30), haut('gradin-chene', 0.42, 'pile-sombre', 6)]
    ENFANT = [(0.62, [('cube-blanc', 0, -0.5, 0, 0), ('buste-enfant-robe', 0, -0.5, 0.2, -10)]), haut('cube-corail', 0.3, 'bottines-enfant', 20), seul('buste-enfant-cire', 12, 0.56), haut('cube-canard', 0.44, 'pile-vive', 8), seul('buste-enfant-salopette', -12, 0.56), haut('gradin-chene', 0.42, 'sac-vif', 10), (0.62, [('cube-blanc', 0, -0.5, 0, 0), ('buste-enfant-cire', 0, -0.5, 0.2, 10)]), haut('cube-corail', 0.3, 'pile-jeans', -10), seul('buste-enfant-robe', 8, 0.56)]
    fonds = {'femme': ('robes', 'niches', None, 'couleurs', 'robes~', 'niches~'), 'maille': ('niches', 'couleurs', None, 'robes', 'niches~', 'couleurs~'), 'homme': ('chemises', 'costumes', None, 'niches', 'costumes~', 'chemises~'), 'enfant': ('couleurs', 'niches', None, 'couleurs~', 'niches~', 'couleurs')}[g]
    n = int((L - 0.12) / M.PAN); mur = [f for f in fonds if f or n >= 3][:n]; mur = mur[v % max(1, n):] + mur[:v % max(1, n)]
    meuble = ('chene', 'c-laque', 'c-noyer')[v % 3] if g != 'homme' else ('c-noyer', 'chene')[v % 2]; mat = ('c-sauge', 'mur', 'c-ivoire', 'c-sable')[v % 4]; bar = P.comptoir(min(1.9, max(1.1, L * 0.19)))
    P.vitrines({'femme': FEMME, 'maille': MAILLE, 'homme': HOMME, 'enfant': ENFANT}[g], P.Z, 0.62)
    P.met('caisse', sum(bar) / 2, -1.95, C); e = (L - 0.12 - M.PAN * n) / (n + 1)
    for i, f in enumerate(mur):
        if f is None: P.met({'enfant': 'cabine-corail', 'homme': 'cabine-verte'}.get(g, ('cabine-sable', 'cabine-verte')[v % 2]), 0.06 + e + (M.PAN + e) * i + M.PAN / 2, -PROF + 0.02, SOL)
    pris = [(bar[0] - 0.45, bar[1] + 0.45)] + ([tuple(P.porte)] if P.porte else [])
    ilots = {'femme': ('portant-robes', 'T', 'portant-vestes'), 'maille': ('T', 'portant-couleurs', 'portant-robes'), 'homme': ('portant-vestes', 'T', 'portant-vestes'), 'enfant': ('portant-enfant', 'T', 'portant-couleurs')}[g]; j = v
    piles = {'homme': ('chemises-blanches', 'pile-jeans'), 'enfant': ('pile-vive', 'pile-jeans')}.get(g, ('pile-mailles', 'pile-sombre'))
    for a, b in P.libres(pris, 0.3):
        for s in file(a, b, 1.5, 0.55):
            q = ilots[j % 3]; j += 1; table = ('table-chene', 'table-blanche')[(v + 1) % 2]
            P.groupe([(table, 0, -1.68, SOL, 0), (piles[0], -0.33, -1.62, T, 4), (piles[1], 0.12, -1.66, T, -6)] if q == 'T' else [(q, 0, -1.68, SOL, -7)], s, 0)
    for s in file(0.2, L - 0.2, 1.3, 1.3): P.met('spots', s, -0.95, HAUT - 0.01)
    P.met(('suspension-laiton', 'suspension-noire', 'suspension-laiton')[v % 3] if g != 'enfant' else 'suspension-corail', sum(bar) / 2, -1.0, 2.15)
    return M, lambda A: salle(A, M.salle, mur, (), bar, mur=mat, meuble=meuble), rampes(L, (-0.25, 2.6, 0.9, 1.6), (-1.5, 2.6, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), meuble


def garnir_beaute(P):
    import metier_beaute as M
    T, C, L, v = M.TABLE if hasattr(M, 'TABLE') else SOL + 0.8, SOL + 0.96, P.L, P.v; ancien = P.genre == 'savon' or v % 2 == 1; savon = P.genre == 'savon'
    sur = lambda socle, h, q, a=0, w=0.42: (w, [(socle, 0, -0.42, 0, 0), (q, 0, -0.42, h, a)]); pose = lambda q, w, d=-0.42, a=0: (w, [(q, 0, d, 0, a)])
    CLAIR = [sur('socle-haut', 0.32, 'flacon-geant-rose', 8), pose('gradin-clair', 0.92), sur('socle-bas', 0.14, 'flacon-geant-goutte'), pose('maquillage', 0.62), sur('socle-bas', 0.14, 'flacon-geant-noir', -10), pose('coffrets-1', 0.4, -0.4, 12), pose('soins', 0.7), pose('bouquet', 0.42)]
    ANCIEN = [sur('socle-noyer', 0.2, 'bonbonne'), pose('gradin-ancien', 0.92), sur('socle-haut', 0.32, 'flacon-geant-goutte'), pose('coffrets-2', 0.36, -0.4, -10), pose('vaporisateur-1', 0.34, -0.36, 15), sur('socle-noyer', 0.2, 'flacon-geant-rose', 8), pose('bouquet', 0.42), pose('coffrets-1', 0.4, -0.4, 10)]
    SAVON = [pose('savons', 0.68), sur('socle-noyer', 0.2, 'bonbonne'), pose('gradin-ancien', 0.92), pose('savons-emballes', 0.6), pose('bouquet', 0.42), sur('socle-noyer', 0.2, 'flacon-geant-goutte'), pose('savons-emballes', 0.6, -0.42, 8), pose('coffrets-2', 0.36, -0.4, -10), pose('savons', 0.68, -0.44, -6), pose('bouquet', 0.42)]
    P.vitrines(SAVON if savon else ANCIEN if ancien else CLAIR, P.Z, 0.55, 0.12, 0.16); bar = P.comptoir(min(2.3, max(1.3, L * 0.3)), 0.75); c = sum(bar) / 2
    P.met('caisse', c, -1.95, C); P.met(('sac-clair', 'sac-sombre')[ancien], c + 0.42 * P.sens, -1.9, C, 12); bar[1] - bar[0] > 1.6 and P.met('plateau-ancien' if ancien else 'plateau-clair', c - 0.6 * P.sens, -1.9, C)
    for a, b in P.libres([(bar[0] - 0.4, bar[1] + 0.4)] + ([tuple(P.porte)] if P.porte else []), 0.45):
        for s in file(a, b, 1.25, 0.6): P.groupe([('table-noyer' if ancien else 'table-claire', 0, -1.55, SOL, 0), ('savons' if savon else 'plateau-ancien' if ancien else 'plateau-clair', -0.25, -1.55, T, 0), ('sac-sombre' if ancien else 'sac-clair', 0.4, -1.52, T, -10)], s, 0)
    for s in file(bar[0], bar[1], 0.4, 0.7)[:2]: P.met('lustre' if ancien else 'suspension', s, -1.4, 2.3 if ancien else 2.4)
    P.met('image-rose' if ancien else 'miroir-mural', 0.08 if not ancien else 0.09, -0.62, 1.7, 90); P.met('image-fleur', L - 0.08, -0.6, 1.7, -90)
    meuble = 'noyer' if ancien else 'chene'
    return M, lambda A: salle(A, M.salle, 'ancien' if ancien else 'clair', comptoir=bar, depart=1.7 * v), rampes(L, (-1.15, 2.6, 1.05, 1.6), (-2.0, 2.7, 0.8, 2.6), (-0.3, 2.55, 0.6, 1.8)), meuble


def garnir_hotel(P):
    import metier_hotel as M
    L, v, F, T, C, x = P.L, P.v, M.FOND, M.TAPIS, M.COMPTOIR, P.axe; palace = v % 2 == 1 and L > 6; w = min(2.4, max(1.15, L * 0.24))
    p0, p1 = P.porte or (x, x); droite = (L - p1 >= p0) != (v // 2 % 2 == 1 and min(p0, L - p1) > w + 0.8); a = p1 + 0.15 if droite else p0 - 0.15 - w; a = min(max(a, 0.35), L - 0.35 - w); bar = (a, a + w); c = a + w / 2
    P.met('casier', c, F, 1.45 if palace else 1.5); P.met('reception', c - 0.1, -2.15, C); w > 1.4 and P.met('lampe-or' if palace else 'lampe-terre', bar[1] - 0.24 if droite else bar[0] + 0.24, -2.22, C)
    tapis, k = [], 0; coins = P.libres([(bar[0] - 0.25, bar[1] + 0.25), (p0 - 0.1, p1 + 0.1)], 0.15); coins.sort(key=lambda q: q[0] - q[1])
    if P.porte and not (bar[0] - 0.7 < x < bar[1] + 0.7): P.met('ascenseur', x, F, SOL)
    for a, b in coins:
        m, l = (a + b) / 2, b - a; g = 1 if m < x else -1                            # le salon s'ouvre vers la porte
        if l > 2.3:
            t = (max(a, m - 1.3), min(b, m + 1.3), -2.3, -0.4); tapis.append(t); canape = ('canape', 'canape-rouge')[(palace + k) % 2]
            P.groupe([(canape, 0, -1.8, T, 0), ('table-basse', 0, -0.9, T, 10)], m - 0.1 * g, 0); P.met('club' if not palace else 'bergere', m + 0.88 * g, -0.88, T, -62 * g); P.met('suspension', m - 0.1 * g, -0.9, 2.1); l > 2.9 and P.met('lampadaire', a + 0.3 if g > 0 else b - 0.3, -2.5, SOL); k += 1
        elif l > 1.5: P.groupe([('gueridon', 0, -1.5, SOL, 0), ('grand-bouquet', 0, -1.5, M.TABLE, 0)], m, 0) if k % 2 == 0 and palace else P.met('bergere', m, -1.5, SOL, -20 * g); k += 1
        elif l > 0.7: P.met(('plante', 'palmier')[palace and l > 0.95], m, -1.9, SOL)
    if palace: P.met('lustre', x, -1.2, 2.2)
    for s, a, n in ((0.062, 90, 'tableau-jardin'), (L - 0.062, -90, 'tableau-formes')): P.met(n, s, -1.0, 1.4, a)
    for s in ((0.42, L - 0.42) if min(p0, L - p1) > 1.0 else ()): P.met('plante', s, -0.5, SOL, 40 * v)
    return M, lambda A: salle(A, M.salle, 'palace' if palace else 'charme', (bar,), tuple(tapis), depart=1.45 * v), rampes(L, (-0.45, 2.6, 0.9, 1.6), (-1.5, 2.5, 1.2, 2.0), (-2.35, 2.7, 0.9, 1.8)), None


class Refus(SystemExit): """Une boutique que l'outil ne sait pas garnir."""
GARNITURES = {'vetements': garnir_vetements, 'beaute': garnir_beaute, 'hotel': garnir_hotel}
def salle(A, f, *a, **o):
    """La pièce du métier, son sol 12 mm au-dessus du trottoir (T934 : à la même hauteur, les deux clignotaient)."""
    plat, face = A.plat, A.face; A.plat = lambda s0, s1, d0, d1, z, *b, **c: plat(s0, s1, d0, d1, z + (0.012 if SOL - 1e-6 < z < SOL + 0.02 else 0), *b, **c)
    A.face = lambda P, *b, **c: face([(s, d, z + 0.012) for s, d, z in P] if all(abs(q[2] - SOL) < 1e-6 for q in P) else P, *b, **c)
    try: f(A, *a, **o)
    finally: del A.plat, A.face
def debout(l):
    """Ce qui est posé par terre, et sur les tables, suit le sol."""
    sol = lambda z: SOL - 1e-6 < z < SOL + 0.02; tables = [(s, d) for n, s, d, z, _ in l if sol(z) and n.startswith(('table', 'gueridon'))]
    return [(n, s, d, z + 0.012 if sol(z) or 0.6 < z - SOL < 0.85 and any(abs(s - a) < 0.75 and abs(d - b) < 0.45 for a, b in tables) else z, r) for n, s, d, z, r in l]


# ---------------------------------------------------------------- l'éclat du soleil sur le laiton
ECLAT, LEVEE, SOLEIL_R = 9.0, 0.22, 3.1                                           # sous la borne de `t743` (12), ciel et lampes compris ; `LEVEE`, `SOLEIL_R` : ceux du jeu (`pres-lumiere.ts`, `t743`)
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
    def eteindre(self, l):
        """La garniture sans étoile : la pièce fautive est poussée, au plus près, le long de la rue ou vers le fond."""
        pas = sorted([(x, y) for x in np.arange(-0.24, 0.25, 0.04) for y in (0, -0.06, -0.12)], key=lambda q: math.hypot(*q)); return [(n, *min(((s + x, d + y) for x, y in pas if self.piece(n, s + x, d + y, z, a) < ECLAT), key=lambda q: math.hypot(q[0] - s, q[1] - d), default=(s, d)), z, a) for n, s, d, z, a in l]


# ---------------------------------------------------------------- le châssis, aux teintes de la boutique simple
def clair(c, k): return tuple(min(255, round(x * k)) for x in c)
def teintes(v):
    pierre = (206, 196, 174); c = pierre if v['pierre'] else tuple(v['c']); return {'bois': c, 'cadre': tuple(v['cadre']), 'use': clair(c, 0.9), 'metal': (196, 150, 84), 'seuil': (150, 144, 136)}
def chassis(A, v):
    """Soubassement, châssis moulurés, embrasure, porte en relief entre les piles de la boutique simple, sous son bandeau : aux mêmes lignes qu'elle. 6 mm sous le plafond de son embrasure, qui reste : dans le même plan, les deux clignoteraient."""
    V, av, Z = v['zh'] - 0.006, v['av'], v['zs']; i0, i1 = v['piles']; A.part = 'menuiserie'; relief = not v['pierre'] and v['rang'] != 'T' and Z > 0.3
    for a, b in v['baies']:
        E.soubassement(A, a, b, Z, 'bois', av - 0.02 if av > 0.05 else av + 0.03, max(1, round((b - a) / 0.95)) if relief else 0, 'cadre', 'use'); E.cadre(A, a, b, Z, V, 'cadre', max(1, math.ceil((b - a) / 3.2)), d1=min(0.05, av + 0.02))
    for x, g in ((i0, 1), (i1, -1)): A.joue(x, -0.09, av, SOL - 0.02, V + 0.006, 'bois', g, 0.9)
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
    for essai in range(ESSAIS):
        reste = TRI_MAX
        for tour in range(2):                                                       # le premier tour dit ce que coûtent la salle et le châssis
            P = Plan(v, p['variante'] + 4 * essai, genre, tri, reste); M, bat, lampes, meuble = GARNITURES[p['metier']](P); A = base(lampes, M); bat(A)
            if meuble:
                with A.dedans():
                    A.part = 'estrade'; [(A.bloc(x, y, -0.95, -0.06, P.Z - 0.05, P.Z, meuble, 'ha', 0.7), A.pan(x, y, SOL, P.Z - 0.05, -0.95, meuble, dos=True)) for x, y in v['baies']]
            chassis(A, v); reste = TRI_MAX - sum(len(f[0]) - 2 for f in A.F)
        M.poser(A, eclats.eteindre(debout(P.mis))); vus = sonde_metier.sonder(M, A, [v['porte']] if v['porte'] else []); fautes.append(vus)
        if not vus: return A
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


def assembler(nom, p, metiers):
    """Comme `pres_paquets.assembler`, pour une entrée `auto` : (de quoi refaire le paquet, ses octets, triangles et textures comptés, métier compris, ce qu'il contient)."""
    import pres_paquets as PP, zones as Z, zones_outils
    v = releve(nom)[p['cle']]; m = metiers[p['metier']]; genre = TROC[v['commerce']][1]; a, b = PP.coins(p); t = (b - a) / math.dist(a, b); n = np.array((p['nx'], p['ny'])); soleil = n @ zones_outils.VERS_SOLEIL[:2] > 0; ec = Eclats(p['metier'], m['version'], t, n, math.dist(a, b), soleil); A = recette(p, v, a, b, m['tri'], genre, ec); A.cuire(PROF, HAUT); A.V = []
    piece = A.solide([i for i, d in enumerate(A.de) if d == (1, None)], A.palettes[1], A.k.get, lambda P, N: (A.place(P), N), (A.t, A.n))
    if soleil: N = piece['normal']; N[abs(N - (n[0], 0.0, -n[1])).max(1) < 1e-6] *= -1      # B1087 : cuite comme à l'ombre, la pièce tourne le dos au soleil de la rue
    P, N = piece['position'], piece['normal']; local = lambda V, o: np.stack([(np.stack([V[:, 0], -V[:, 2]], 1) - o) @ t, V[:, 1], (np.stack([V[:, 0], -V[:, 2]], 1) - o) @ n], 1); N[ec.pire(local(P, a), local(N, 0), piece['uv']) > ECLAT] = (-n[0], 0.0, n[1])      # un bouton de tiroir de la salle ne se pousse pas : il perd son étoile
    poses = [[n, *(round(float(x), 3) for x in q), *([-1] if soleil else [])] for n, *q in A.poses]
    mailles = [PP.maille('pres-' + p['cle'], 'vcFlat', dehors(A, v)), PP.maille('pres-%s-dedans' % p['cle'], m['mat'], piece, 1)]; plus = {'metier': {'nom': p['metier'], 'version': m['version'], 'sha': m['sha']}, 'pieces': poses}
    faire = lambda: Z.paquet('%s-pres-%s' % (nom, p['cle']), p['version'], *PP.RIEN, mailles, [], [], plus=plus)[0]
    return faire, faire(), PP.triangles(mailles) + sum(m['tri'][q[0]] for q in A.poses), m['gpu'], A.compte


def cede(q, v, verre):
    """Ce que la coupe ôte d'une boutique `auto` : ses faces entre les piles et sous le bandeau ; du verre, seulement la carte peinte du fond : la glace de la rue reste."""
    return ((q[..., 0] > v['piles'][0] - 0.005) & (q[..., 0] < v['piles'][1] + 0.005) & (q[..., 2] < v['zh'] + 0.005) & (q[..., 1] > -2.6) & (q[..., 1] < (-0.5 if verre else v['av'] + 0.04))).all(1)


def batir(nom):
    """Refait les seuls paquets `auto`, puis la coupe du lieu : les faites à la main ne sont ni rebâties ni relues."""
    import time, pres_paquets as PP
    l = [p for p in fiches.fiches()[nom]['paquet']['pres'] if p.get('auto')]; noms = sorted({p['metier'] for p in l})
    for n in noms: fiches.verifier_versions(n)
    debut = time.time(); m = {n: PP.metier(n) for n in noms}; milieu = time.time()
    for p in list(l):
        try: PP.paquet(nom, p, None, m)
        except Refus as e:                                                          # neuve : laissée de côté, la rue continue ; déjà livrée : on s'arrête
            if os.path.exists(os.path.join(fiches.SORTIE, fiches.nom_paquet('%s-pres-%s' % (nom, p['cle']), p))): raise
            print('LAISSÉE DE CÔTÉ : %s' % e); l.remove(p); retirer(nom, p['cle'])
    fin = time.time(); PP.construire(nom, paquets=False)
    lieu = time.time(); vues = {c: v for c, v in releve(nom).items() if c in {p['cle'] for p in l}}
    for n in sorted({n for q in intrus(nom, vues).values() for n in q} - {nom}): PP.construire(n, paquets=False) if fiches.fiches()[n]['paquet'].get('pres') else ouvrir_lieu(n)
    fiches.generer(); fiches.empreinte(nom, fiches.fiches()[nom]); print('%s : %d boutiques auto en %.0f s (métiers %.0f s, coupe du lieu %.0f s, murs des voisins %.0f s)' % (nom, len(l), fin - milieu, milieu - debut, lieu - fin, time.time() - lieu))
    if (reste := intrus(nom, vues)): raise SystemExit('un mur caché traverse encore : %s' % reste)


if __name__ == '__main__':
    nom, *l = sys.argv[1:]
    if l == ['--batir']: sys.exit(batir(nom))
    if l == ['--ouvrir']: sys.exit(ouvrir_lieu(nom))                          # appelé par `lieu.py` après un bâti entier
    vues = relever(nom); sortie = trier(nom, vues, fiches.fiches()[nom]['paquet'].get('pres', []))
    for cle, m, g, non in sortie: print('%-14s %s' % (cle, non or '%s (%s)' % (m, g)))
    print('%d devantures, %d possibles' % (len(sortie), sum(not n for *_, n in sortie)))
    if '--poser' in l: poser(nom, [c for c in l if not c.startswith('--')])
    if '--batir' in l: batir(nom)
