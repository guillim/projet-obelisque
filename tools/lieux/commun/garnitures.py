"""Le registre des garnitures automatiques, et leurs outils communs (T1048 ; docs/lieux/devantures-hd.md, « Ajouter une garniture »).

  python3 tools/lieux/commun/garnitures.py      # qui garnit quoi, et ce que les boutiques attendent encore

Un métier = un fichier `garnir_<métier>.py`, trouvé tout seul à côté de celui-ci : aucune ligne à ajouter ici, ni dans `pres_auto.py`. Il déclare :
  COMMERCES = {'mode': 'femme'}        le commerce de la boutique (`boutiques.BOUTIQUES`) → ce qu'elle vend (`P.genre`) ; un commerce absent de tous les fichiers reste une devanture simple
  BOUTIQUES = {'am-pharma': 'croix'}   facultatif : une boutique précise, par sa clé de `BOUTIQUES`, rangée sous un commerce qui n'est pas le sien ; passe avant son commerce
  SAUF = {'ongles': 'onglerie'}        facultatif : une boutique de ses commerces qu'il ne garnit pas, et ce qu'elle est ; un autre fichier peut la prendre par `BOUTIQUES`
  garnir(P)                            pose les pièces (`Plan`) ; rend (module du métier, fonction qui bâtit la salle, lampes, matière des estrades ou None)
Deux fichiers qui réclament le même commerce, ou la même boutique : l'outil s'arrête et les nomme.
`PROCHES` (T1453) : les commerces qu'aucun fichier ne réclame, et l'intérieur déjà dessiné le plus proche ; un fichier qui réclame un de ces commerces passe devant."""
import functools, glob, importlib.util, math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
from etalages_pres import SOL

PROF, HAUT, BORDS = 3.0, 2.95, 0.05
# commerce → (métier, ce qu'il vend). Un commerce absent d'ici et des fichiers garde sa vitrine peinte : fleurs, laverie, animaux, billard, bain, auto, garage, sculpture, et `ecran`, qui range pêle-mêle copie, dépannage et musée.
PROCHES = {
    'epicerie': ('epicerie', 'superette'), 'primeur': ('epicerie', 'primeur'), **dict.fromkeys(('caviar', 'truffe', 'moutarde'), ('epicerie', 'fine')),
    **dict.fromkeys(('agence', 'emploi', 'voyages'), ('agence', 'agence')), 'envois': ('agence', 'guichets'),          # des bureaux de conseil : rien n'y dit la banque ni le courrier
    'beignets': ('rapide', 'burger'), 'motos': ('sport', 'velo'),
    'marin': ('vetements', 'maille'), 'huiles': ('beaute', 'savon')}


class Refus(SystemExit): """Une boutique que l'outil ne sait pas garnir."""


def lire(dossier=ICI):
    """{métier: module} des `garnir_*.py` d'un dossier ; s'arrête sur un fichier incomplet ou une place réclamée deux fois."""
    R, pris = {}, {}
    for f in sorted(glob.glob(os.path.join(dossier, 'garnir_*.py'))):
        n = os.path.basename(f)[7:-3]; s = importlib.util.spec_from_file_location('garnir_' + n, f); m = R[n] = importlib.util.module_from_spec(s); s.loader.exec_module(m)
        if not isinstance(getattr(m, 'COMMERCES', None), dict) or not callable(getattr(m, 'garnir', None)): raise SystemExit('garnir_%s.py : il lui faut COMMERCES = {commerce: genre} et garnir(P)' % n)
        for quoi, l in (('le commerce', m.COMMERCES), ('la boutique', getattr(m, 'BOUTIQUES', {}))):
            for c in l:
                if (quoi, c) in pris: raise SystemExit('%s « %s » est réclamé deux fois : garnir_%s.py et garnir_%s.py' % (quoi, c, pris[quoi, c], n))
                pris[quoi, c] = n
    return R
@functools.cache
def garnitures(): return lire()
def ranger(v, R=None):
    """(métier, ce qu'il vend, None) d'une boutique relevée, ou (None, None, pourquoi pas) ; ne force aucun métier."""
    R = garnitures() if R is None else R; b, c = v['boutique'], v['commerce']
    for n, m in R.items():
        if b in getattr(m, 'BOUTIQUES', {}): return n, m.BOUTIQUES[b], None
    for n, m in R.items():
        if c in m.COMMERCES: return (None, None, 'aucune garniture pour « %s »' % m.SAUF[b]) if b in getattr(m, 'SAUF', {}) else (n, m.COMMERCES[c], None)
    m, genre = PROCHES.get(c, (None, None)); return (m, genre, None) if m in R else (None, None, 'aucune garniture pour « %s »' % c)


# ---------------------------------------------------------------- les outils d'une garniture, pièces à leur vraie taille
class Plan:
    """La place à garnir : `L`, `baies`, `porte` (ou None), `v` la variante, `Z` le dessus des estrades, `fond` la largeur du mur du fond. `mis` : [(pièce, s, d, z, angle)]. `reste` : triangles encore libres."""
    def __init__(self, v, variante, genre, tri, reste):
        self.L, self.baies, self.porte, self.v, self.genre, self.tri, self.reste, self.mis = math.dist(v['a'], v['b']), v['baies'], v['porte'], variante, genre, tri, reste, []
        self.fond = self.L - sum(max(0.0, x - BORDS) for x in v.get('retrait', (BORDS, BORDS)))      # le mur du fond, cloisons poussées comprises (`salle`, T1303)
        self.sens = -1 if variante % 2 else 1; self.Z = max(SOL + 0.06, v['zs'] - 0.004); self.axe = sum(self.porte) / 2 if self.porte else self.L / 2
    def met(self, *q):
        n = self.tri[q[0]]
        if n > self.reste: return False
        self.reste -= n; self.mis.append((*q, 0)[:5]); return True
    def groupe(self, g, s, z0, d0=0.0):
        """Un groupe entier ou rien : [(pièce, ds, d, dz, angle)] autour de `s`, retourné si la boutique l'est."""
        if sum(self.tri[q[0]] for q in g) > self.reste: return False
        return all([self.met(n, s + ds * self.sens, d0 + d, z0 + dz, a * self.sens) for n, ds, d, dz, a in g])
    def doser(self, places):
        """Chaque place reçoit un groupe entier ou rien. `places` : [[du plus riche au plus simple]], chacun [(pièce, s, d, z, angle)] ; toutes prennent d'abord le plus simple, puis montent d'un cran à tour de rôle tant que le compte de triangles le permet."""
        cout = lambda g: sum(self.tri[q[0]] for q in g); choix, libre = [], self.reste
        for l in places:
            k = len(l) - 1 if cout(l[-1]) <= libre else None; libre -= cout(l[k]) if k is not None else 0; choix.append(k)
        while True:
            monte = [i for i, k in enumerate(choix) if k and cout(places[i][k - 1]) - cout(places[i][k]) <= libre]
            if not monte: break
            i = max(monte, key=lambda i: choix[i] / len(places[i])); libre -= cout(places[i][choix[i] - 1]) - cout(places[i][choix[i]]); choix[i] -= 1
        for l, k in zip(places, choix): k is not None and [self.met(*q) for q in l[k]]
        return choix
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
def salle(A, f, *a, **o):
    """La pièce du métier, son sol 12 mm au-dessus du trottoir (T934 : à la même hauteur, les deux clignotaient)."""
    g, h = (max(0.0, x - BORDS) for x in getattr(A, 'retrait', (BORDS, BORDS))); tout, mur = A.L, None; A.L = tout - g - h      # `retraits` : la pièce est bâtie plus étroite, à ses vraies cotes, puis glissée
    plat, face = A.plat, A.face
    def face_(P, mat, n, *b, **c):
        nonlocal mur
        if A.part in ('piece', 'haut') and isinstance(mat, str) and (mur is None or abs(n[0]) == 1): mur = mat
        return face([(s + (g if A.part.startswith(('piece', 'mur', 'sol', 'bas', 'haut')) else 0), d, z + (0.012 if tous else 0)) for tous in (all(abs(q[2] - SOL) < 1e-6 for q in P),) for s, d, z in P], mat, n, *b, **c)
    A.plat = lambda s0, s1, d0, d1, z, *b, **c: plat(s0, s1, d0, d1, z + (0.012 if SOL - 1e-6 < z < SOL + 0.02 else 0), *b, **c)
    A.face = face_
    try: f(A, *a, **o)
    finally: del A.plat, A.face; A.L = tout
    with A.dedans():                                                              # le chant de la cloison, s'il dépasse la pile
        A.part = 'mur'; [A.pan(x, y, SOL, HAUT, -0.085, mur) for x, y, k in ((0.1, g + 0.06, g), (tout - h - 0.06, tout - 0.1, h)) if k > 0.12]


if __name__ == '__main__':
    import collections, fiches, json
    prets, l = fiches.metiers(), [v for f in glob.glob(os.path.join(fiches.LIEUX, '*', 'devantures.json')) for v in json.load(open(f, encoding='utf-8')).values()]
    for n, m in lire().items(): print('%-12s %s%s' % (n, ', '.join([*m.COMMERCES, *('boutique ' + b for b in getattr(m, 'BOUTIQUES', {}))]), '' if n in prets else ' ; MÉTIER PAS ENCORE PRÊT'))
    print('attendent encore, dans les lieux relevés :', ', '.join('%s (%d)' % (x[24:-2], n) for x, n in collections.Counter(x for x in (ranger(v)[2] for v in l) if x).most_common()) or 'rien')
