"""La sonde d'un dedans (T850, B1230 ; docs/lieux/devantures-hd.md, « Un métier sans adresse ») : ce qui se voit sur le plan, sans rien cuire ni navigateur.
Elle s'appelle par `banc_metier.py --sonde [<métier>...]` (démonstrations et modèle) et `--adresse <lieu> [<clé>]` (ce qui est vraiment posé dans une boutique).

Ce que le module d'un métier lui déclare :
  SIEGES = {'chaise': FACE, 'tabouret': None}    toute pièce au nom de siège : le côté vers lequel on s'y assoit, posée à 0° ; None : sans dossier, jamais contrôlée
  MURALES = ('applique', …)                      pièces pendues à un mur, la face vers la rue à 0° (`-soleil` : la même, retournée)
  EN_LAIR = ('rampe',)                           débuts de noms : tenues par ce qui ne se voit pas de la rue, elles ont le droit de ne rien toucher
  VOULUS = (('totem-', 'vue-'), ('cageot-', 'etal', 0.015))   deux débuts de noms : un contact voulu ; avec un écart (m), la première doit rester à cette hauteur près sur la seconde"""
import itertools, math, re

import numpy as np

from etalages_pres import SOL

TOUCHE, ACCROCHE = (0.002, 0.01), (0.015, 0.015)                                  # m, de côté et en hauteur : deux pièces qu'un pas de cette longueur sépare se touchent (posées, accolées), elles ne se traversent pas ; et ce qu'une pièce accrochée peut entrer dans un mur
FACE = (0, 1)                                                                     # (s, d) : vers la rue
SIEGE = re.compile(r'(^|-)(chaise|fauteuil|siege|bergere|club|canape|sofa|tabouret|banc|banquette|pouf|chauffeuse|causeuse|meridienne)s?(-|$)')
TABLE, MIROIR = re.compile(r'(table|gueridon|bureau|coiffeuse|poste)(-|$)(?!.*lampe)'), re.compile(r'(miroir|glace)')
JEU, RECUL = 0.025, 0.04                                                          # m : l'air qu'on admet sous une pièce posée, au-dessus d'une pièce pendue ; et derrière une pièce murale
PASSAGE, COMPTOIR = 0.7, 1.2                                                      # m libres derrière la porte : devant une pièce, devant ce que bâtit la salle (comptoir, étal, estrade)


def percent(S, T):
    """Une arête d'un triangle de `S` passe-t-elle à travers un triangle de `T` ? Tableaux (n, 3, 3) ; un bord qui affleure ne compte pas."""
    lo, hi = np.maximum(S.min((0, 1)), T.min((0, 1))) - 1e-3, np.minimum(S.max((0, 1)), T.max((0, 1))) + 1e-3
    if (hi - lo < 2e-3).any(): return False
    S, T = (X[((X.max(1) > lo) & (X.min(1) < hi)).all(1)] for X in (S, T))
    if not len(S) or not len(T): return False
    a = S.reshape(-1, 3)[:, None]; v = S[:, [1, 2, 0]].reshape(-1, 3)[:, None] - a; e1, e2 = (T[:, 1] - T[:, 0])[None], (T[:, 2] - T[:, 0])[None]
    h = np.cross(v, e2); det = (h * e1).sum(-1); plat = np.abs(det) < 1e-12; f = 1 / np.where(plat, 1, det); o = a - T[None, :, 0]; q = np.cross(o, e1)
    x, y, t = f * (o * h).sum(-1), f * (v * q).sum(-1), f * (q * e2).sum(-1); m = 1e-4
    return bool((~plat & (x > -m) & (y > -m) & (x + y < 1 + m) & (t > m) & (t < 1 - m)).any())


def traverse(X, Y, pas=TOUCHE):
    """Les deux se coupent, et les écarter de `pas` ne suffit pas, d'aucun côté."""
    coupe = lambda X: percent(X, Y) or percent(Y, X)
    return coupe(X) and all(coupe(X + np.array(p) * (pas[0], pas[0], pas[1])) for p in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)))


def enfonce(X, Y):
    """Le pied de `X` est sous un dessus de `Y`, de plus de 6 mm et de moins de 5 cm : une petite base noyée dans son support n'en coupe aucune face, `traverse` ne la voit pas."""
    z = X[..., 2].min()
    if (np.minimum(X.max((0, 1)), Y.max((0, 1))) - np.maximum(X.min((0, 1)), Y.min((0, 1))) < 0.006).any(): return False
    n = np.cross(Y[:, 1] - Y[:, 0], Y[:, 2] - Y[:, 0]); haut = Y[(n[:, 2] > 0.8 * np.linalg.norm(n, axis=1)) & (n[:, 2] > 0) & (Y[..., 2].max(1) > z + 0.006) & (Y[..., 2].min(1) < z + 0.05)]
    if not len(haut): return False
    pied = X[X[..., 2] < z + 0.002]; c = pied.mean(0)[:2]; p = np.vstack([c, c + (pied[:, :2] - c) * 0.9])[:, None]; a, b, d = (haut[None, :, i, :2] for i in range(3))
    cote = lambda u, v: (v - u)[..., 0] * (p - u)[..., 1] - (v - u)[..., 1] * (p - u)[..., 0]
    return bool(((cote(a, b) >= 0) & (cote(b, d) >= 0) & (cote(d, a) >= 0)).any(1).mean() > 0.5)


def rayon(o, v, T):
    """À quelle distance le rayon rencontre `T` (infini s'il ne rencontre rien)."""
    v = np.asarray(v, float); e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; h = np.cross(v, e2); det = (h * e1).sum(1); plat = np.abs(det) < 1e-12; f = 1 / np.where(plat, 1, det); s = np.asarray(o, float) - T[:, 0]; q = np.cross(s, e1)
    x, y, t = f * (s * h).sum(1), f * (q @ v), f * (q * e2).sum(1); t = t[~plat & (x > -1e-4) & (y > -1e-4) & (x + y < 1 + 1e-4) & (t > -1e-6)]; return t.min() if len(t) else math.inf


def tourne(v, angle): a = math.radians(angle); return np.array((v[0] * math.cos(a) + v[1] * math.sin(a), v[1] * math.cos(a) - v[0] * math.sin(a)))      # comme `Atelier.tourner`


def groupes(A):
    """{numéro de pose, ou nom de partie de la boutique : triangles}"""
    G = {}
    for (P, _, _, _, part, _), (_, pose) in zip(A.F, A.de): P = np.asarray(P); G.setdefault(part if pose is None else pose, []).extend([P] if len(P) == 3 else [P[:3], P[[0, 2, 3]]])
    return {k: np.array(v) for k, v in G.items()}


def declarations(M):
    """[phrase] : une pièce au nom de siège que `SIEGES` ne dit pas, une déclaration sans pièce."""
    S, noms = getattr(M, 'SIEGES', {}), set(M.PIECES)
    return ['%s a un nom de siège : à déclarer dans SIEGES (sa face, ou None sans dossier)' % n for n in M.PIECES if SIEGE.search(n) and n not in S] + ['%s : déclarée dans %s, absente de PIECES' % (n, o) for o in ('SIEGES', 'MURALES') for n in getattr(M, o, ()) if n not in noms]


def ecart(X, Y, s, d):
    """La hauteur du dessous de `X` au-dessus de `Y`, à l'aplomb de (s, d) ; négative : enfoncé. None : l'un des deux n'y est pas."""
    o = (s, d, -5.0); bas = rayon(o, (0, 0, 1), X); r = rayon((s, d, 5.0), (0, 0, -1), Y); return None if math.inf in (bas, r) else bas - 5 - (5 - r)


def pendue(X, reste, pose, face, bornes):
    """Ce qu'une pièce murale a de faux, ou None : sa face regarde hors de la salle (`bornes`), ou, des rayons partis de son dos (le milieu, les quatre coins), le mur est trop loin."""
    n, s, d, z, a = pose; f = tourne(face, a); t = np.array((f[1], -f[0])); V = X.reshape(-1, 3); w, h = (V[:, :2] - (s, d)) @ t, V[:, 2]; devant = np.array((s, d)) + f * (((V[:, :2] - (s, d)) @ f).max() + 0.1)
    if (devant < bornes[0]).any() or (devant > bornes[1]).any(): return 'est face au mur'
    points = [(*(np.array((s, d)) + t * (w.min() + (w.max() - w.min()) * i) + f * 0.03), h.min() + (h.max() - h.min()) * j) for i, j in ((0.5, 0.5), (0.1, 0.1), (0.9, 0.1), (0.1, 0.9), (0.9, 0.9))]
    vide = np.median([rayon(p, (*-f, 0), reste) for p in points]) - 0.03 + ((V[:, :2] - (s, d)) @ f).min(); return 'est à %.0f cm du mur' % (vide * 100) if vide > RECUL else None


def sonder(M, A, portes=()):
    """[phrase] : ce que la boutique montée dans l'atelier `A` a de faux. `portes` : [(s0, s1)]."""
    vus = declarations(M); G = groupes(A); dire_ = lambda k: '%s (%.2f, %.2f, %.2f)' % A.poses[k][:4] if isinstance(k, int) else 'la boutique, `%s`' % k
    nom = lambda k: A.poses[k][0] if isinstance(k, int) else str(k); voulus = getattr(M, 'VOULUS', ()); pieces = [k for k in G if isinstance(k, int)]
    double = lambda a, b: isinstance(a, int) and isinstance(b, int) and A.poses[a][1:4] == A.poses[b][1:4] and '-soleil' in nom(a) + nom(b)      # la même pièce, faite pour le soleil : le modèle les cuit au même endroit

    def admis(a, b):
        for x, y in ((a, b), (b, a)):
            for p, q, *borne in voulus:
                if not (nom(x).startswith(p) and nom(y).startswith(q)): continue
                if not borne: return True
                e = ecart(G[x], G[y], *A.poses[x][1:3])
                if e is not None: abs(e) > borne[0] and vus.append('%s est %s de %.0f cm %s %s' % (dire_(x), 'enfoncé' if e < 0 else 'levé', abs(e) * 100, 'dans' if e < 0 else 'au-dessus de', dire_(y))); return True
        return False

    for a, b in itertools.combinations(G, 2):
        if not (isinstance(a, int) or isinstance(b, int)) or double(a, b) or admis(a, b): continue
        for x, y in ((a, b), (b, a)): isinstance(x, int) and enfonce(G[x], G[y]) and vus.append('%s est enfoncé dans %s' % (dire_(x), dire_(y)))
        if traverse(G[a], G[b], ACCROCHE if {a, b} & {'piece', 'mur', 'tapis'} else TOUCHE): vus.append('%s traverse %s' % ((dire_(a), dire_(b)) if isinstance(a, int) else (dire_(b), dire_(a))))

    # les murs, puis l'air sous les pièces
    murales, libres = getattr(M, 'MURALES', ()), getattr(M, 'EN_LAIR', ())
    salle = np.concatenate([G[k] for k in G if k in ('piece', 'mur')]).reshape(-1, 3)[:, :2]; bornes = salle.min(0), salle.max(0)
    for k in pieces:
        base = nom(k) if nom(k) in murales else nom(k).removesuffix('-soleil'); reste = [G[j] for j in G if j != k and not double(j, k)]
        if base in murales: faux = pendue(G[k], np.concatenate(reste), A.poses[k], FACE if base == nom(k) else (0, -1), bornes); faux and vus.append('%s %s' % (dire_(k), faux)); continue
        if libres and nom(k).startswith(libres): continue
        V = G[k].reshape(-1, 3); z0, z1 = V[:, 2].min(), V[:, 2].max(); T = np.concatenate(reste); pied, tete = (np.unique(V[np.abs(V[:, 2] - z) < 0.004].round(3), axis=0) for z in (z0, z1))
        if min(rayon(p + (0, 0, 0.006), (0, 0, -1), T) for p in (*pied[::len(pied) // 12 + 1], pied.mean(0))) < JEU or min(rayon(p - (0, 0, 0.006), (0, 0, 1), T) for p in (*tete[::len(tete) // 12 + 1], tete.mean(0))) < JEU: continue
        if not any(percent(X, Y) or percent(Y, X) for h in (-JEU, JEU) for X in (G[k] + (0, 0, h),) for Y in reste): vus.append('%s ne touche à rien : elle flotte' % dire_(k))

    # la porte : de quoi entrer
    for s0, s1 in portes:
        for k, T in G.items():
            if re.match('sol|tapis|menuiserie|seuil', str(k)): continue
            fond = PASSAGE if isinstance(k, int) else COMPTOIR; lo, hi = np.array((s0 + 0.2, -fond, SOL + 0.06)), np.array((s1 - 0.2, -0.2, 2.0))
            if ((T.max(1) > lo) & (T.min(1) < hi)).all(1).any(): vus.append('%s est en travers de la porte (%.2f à %.2f)' % (dire_(k), s0, s1))

    # les sièges : leur dossier est bien du côté dit, et ils font face à leur table (sinon à leur miroir)
    sieges = getattr(M, 'SIEGES', {}); lieux = lambda motif: [(k, np.array(A.poses[k][1:3])) for k in pieces if motif.match(nom(k))]
    for k in pieces:
        if not sieges.get(nom(k)): continue
        ici = np.array(A.poses[k][1:3]); f = tourne(sieges[nom(k)], A.poses[k][4]); V = G[k].reshape(-1, 3); z0, z1 = V[:, 2].min(), V[:, 2].max(); dos = V[V[:, 2] > z1 - 0.2 * (z1 - z0), :2]; dos = (dos.min(0) + dos.max(0)) / 2 - ici      # le dossier : ce qui est le plus haut
        if dos @ f > -0.05: vus.append('%s : son dossier n\'est pas à l\'opposé de la face que dit SIEGES' % dire_(k)); continue
        for motif, portee in ((TABLE, 1.2), (MIROIR, 0.9)):                         # m : au-delà, un siège n'est pas à cette table
            pres = sorted((math.dist(ici, l), n) for n, l in lieux(motif) if math.dist(ici, l) < portee)
            if pres: vers = np.array(A.poses[pres[0][1]][1:3]) - ici; f @ vers < -0.35 * np.linalg.norm(vers) and vus.append('%s tourne le dos à %s' % (dire_(k), dire_(pres[0][1]))); break
    return vus
