"""Les cantines asiatiques posées toutes seules (T1052). Contrat : `garnitures.py`. Le genre choisit les pièces qui disent la cuisine ; la variante, le décor."""
from garnitures import SOL, rampes, salle

COMMERCES = {'comptoir-japonais': 'japon'}
BOUTIQUES = {'dragon': 'chine', 'bout-dragon': 'chine', 'pagode': 'chine', 'bolfumant': 'chine', 'pho': 'vietnam', 'lotus': 'vietnam', 'braises': 'grillades', 'garance': 'grillades'}

# décor : façade et dessus du comptoir, mur derrière lui, murs nus, lambris, sol, sorte de table et de chaise ('claire' | 'sombre'), lampes des tables, noren (ou rien), images des murs nus
DECORS = {
    'japon': (('bois', 'chene', 'cedre', 'c-creme', ('chene', 1.0), 'chene', 'claire', ('lanterne-papier',), 'noren-indigo', ('lattes', 'estampe')),
              ('bois', 'sombre', 'cuisine', 'c-gris', ('sombre', 0.98), 'carreau', 'sombre', ('lanterne-rouge',), 'noren-rouge', ('estampe', 'eventail')),
              ('gres', 'chene', 'cedre', 'c-sauge', None, 'carreau', 'claire', ('lanterne-papier',), None, ('etagere', 'lattes')),
              ('laque', 'chene', 'cuisine', 'c-creme', ('sombre', 0.98), 'sombre', 'sombre', ('lanterne-papier',), 'noren-indigo', ('eventail', 'estampe'))),
    'chine': (('laque', 'sombre', 'laque', 'c-ocre', ('sombre', 0.98), 'carreau', 'sombre', ('lanterne-rouge',), None, ('lotus', 'eventail')),
              ('gres', 'c-marbre', 'cuisine', 'c-creme', None, 'carreau', 'claire', ('lanterne-rouge', 'lanterne-jaune'), 'noren-rouge', ('eventail', 'lotus')),
              ('laque', 'c-marbre', 'cuisine', 'c-sauge', ('sombre', 0.98), 'carreau', 'sombre', ('lanterne-jaune',), None, ('lotus', 'eventail')),
              ('bois', 'sombre', 'laque', 'c-gris', ('sombre', 0.98), 'sombre', 'claire', ('lanterne-rouge',), None, ('eventail', 'lotus'))),
    'vietnam': (('gres', 'chene', 'cuisine', 'c-ocre', None, 'carreau', 'claire', ('lanterne-jaune', 'lanterne-verte'), None, ('chapeaux', 'lotus')),
                ('bois', 'c-marbre', 'cedre', 'c-sauge', ('chene', 1.0), 'chene', 'claire', ('lanterne-verte', 'lanterne-rouge'), None, ('chapeaux', 'lotus')),
                ('gres', 'c-marbre', 'cedre', 'c-creme', ('sombre', 0.98), 'carreau', 'sombre', ('lanterne-jaune',), None, ('lotus', 'chapeaux')),
                ('bois', 'chene', 'cuisine', 'c-ocre', ('chene', 1.0), 'chene', 'claire', ('lanterne-verte', 'lanterne-jaune'), None, ('chapeaux', 'lotus'))),
    'grillades': (('bois', 'sombre', 'cedre', 'c-gris', ('sombre', 0.98), 'carreau', 'sombre', ('hotte',), None, ('lattes', 'etagere')),
                  ('laque', 'sombre', 'cuisine', 'c-creme', ('sombre', 0.98), 'sombre', 'sombre', ('hotte',), None, ('estampe', 'lattes')))}
# sur le comptoir, du plus parlant au moins : ce qui ne tient plus reste en cuisine ; puis ce qu'on sert à table
COMPTOIRS = {'japon': (('caisse-sushi', 'sakes', 'chat', 'the', 'bols'), ('marmite', 'bols', 'sakes', 'pot-baguettes', 'chat'), ('sakes', 'caisse-sushi', 'bols', 'the'), ('chat', 'marmite', 'caisse-sushi', 'pot-baguettes')),
             'chine': (('tour-vapeur-1', 'canards', 'marmite', 'chat', 'the'), ('marmite', 'tour-vapeur-2', 'canards', 'bols', 'chat'), ('canards', 'tour-vapeur-1', 'the', 'bols'), ('chat', 'tour-vapeur-2', 'marmite', 'tour-vapeur-1')),
             'vietnam': (('marmite', 'bols', 'pot-baguettes', 'tour-vapeur-2', 'the'), ('bols', 'marmite', 'the', 'pot-baguettes'), ('tour-vapeur-2', 'marmite', 'bols', 'the'), ('pot-baguettes', 'marmite', 'tour-vapeur-2', 'bols')),
             'grillades': (('sakes', 'bols', 'the', 'marmite', 'pot-baguettes'), ('bols', 'sakes', 'marmite', 'the'))}
PLATS = {'japon': (('sushis', 'the'), ('ramen', 'pot-baguettes'), ('bento', 'the'), ('ramen', 'sushis')), 'chine': (('vapeur', 'the'), ('ramen', 'vapeur')), 'vietnam': (('pho', 'pot-baguettes'), ('pho', 'the')), 'grillades': ((), ())}
LARGE = {'caisse-sushi': 0.64, 'tour-vapeur-1': 0.21, 'tour-vapeur-2': 0.21, 'marmite': 0.25, 'bols': 0.29, 'sakes': 0.27, 'chat': 0.1, 'the': 0.17, 'pot-baguettes': 0.11, 'canards': 0.37, 'lattes': 0.57, 'estampe': 0.27, 'lotus': 0.27, 'eventail': 0.48, 'chapeaux': 0.55, 'etagere': 0.5}      # demi-largeurs


def etaler(P, noms, a, b, demi, met, jeu=0.1, sens=1, au_plus=9):
    """Pose `noms` dans l'ordre entre `a` et `b`, tant qu'ils tiennent, à intervalles égaux, `au_plus` ; `met(nom, s)` les pose."""
    l, w = [], 0.0
    for n in noms:
        if len(l) < au_plus and w + 2 * demi[n] + jeu <= b - a: l.append(n); w += 2 * demi[n] + jeu
    e = (b - a - sum(2 * demi[n] for n in l)) / (len(l) + 1); s = a + e
    for n in l[::sens]: met(n, s + demi[n]); s += 2 * demi[n] + e


def garnir(P):
    import metier_asiatique as M
    L, v = P.L, P.v; D = DECORS[P.genre]; k = v % len(D); facade, dessus, fond, ton, lambris, sol, bois, lampes, noren, images = D[k]; p0, p1 = P.porte or (L / 2, L / 2)
    w = min(4.4, max(1.5, L * 0.5), L - 0.8); bar = P.comptoir(w, 0.4); m = sum(bar) / 2
    # le mur : son dessin, centré sur le comptoir, prend tout ou laisse un mur nu où tiennent ses images ; une salle longue en a un second
    long = {q: b - a for q, (a, b) in M.MURS.items()}; l = min(long[fond], L - 0.12); a = min(max(m - l / 2, 0.06), L - 0.06 - l); a = 0.06 if a < 0.7 else L - 0.06 - l if a + l > L - 0.7 else a; murs = [(a, a + l, fond, (long[fond] - l) / 2)]
    libres = P.libres([(a, a + l)], 0.06); autre = {'cuisine': 'laque' if P.genre in ('chine', 'grillades') else 'cedre'}.get(fond, 'cuisine')
    for x, y in sorted(libres, key=lambda q: q[0] - q[1])[:1]:
        if y - x > 3.0: q = long[autre]; c = x + 0.02 if x > a else y - 0.02 - q; murs.append((c, c + q, autre)); libres = P.libres([u[:2] for u in murs], 0.06)
    # d'abord le comptoir, qui dit la cuisine : ses pièces, ses tabourets, son noren ou ses lanternes
    etaler(P, COMPTOIRS[P.genre][k % len(COMPTOIRS[P.genre])], bar[0] + 0.05, bar[1] - 0.05, LARGE, lambda n, s: P.met(n, s, -1.85, M.C, 0), sens=P.sens)
    if noren: P.met(noren, m if w < 2.4 else m - 0.22 * w * P.sens, -1.42, M.LAMPE)
    nt = int((w - 0.3) // (0.78 + 0.1 * (v % 2))); [P.met('tabouret', bar[0] + w * (i + 0.5) / nt + 0.03 * (-1) ** i, -1.2 + 0.03 * (i % 2), SOL, 17 * i) for i in range(nt)]
    # les tables, entre la porte et les murs ; un bout trop court reçoit un bambou ou l'ardoise
    lampe = 0; table = 'table-grill' if P.genre == 'grillades' else 'table-' + bois
    sieges = ('chaise-' + bois, 'chaise-' + bois) if v % 3 else ('chaise-' + bois, 'tabouret-bas'); bouts = 0
    for n, (x, y) in enumerate(sorted(P.libres([(p0 - 0.06, p1 + 0.06)] if P.porte else [], 0.16), key=lambda q: (q[0] - q[1]))):
        libre = y - x
        if libre < 0.62: continue
        if libre < 1.25: P.met(('bambou', 'chevalet')[(v + bouts) % 2], (x + y) / 2, -0.7, SOL, 0); bouts += 1; continue
        nb = min(max(1, int((libre + 0.1) // 1.72)), max(1, 5 - v // 4 - n)); pas = libre / nb
        for i in range(nb):
            s = x + pas * (i + 0.5); seul = pas < 1.62; g = 1 if (i + v) % 2 else -1; plats = PLATS[P.genre][(k + i) % len(PLATS[P.genre])]; s -= 0.29 * g if seul else 0
            if not P.met(table, s, -0.62 - 0.04 * (i % 2), SOL, 3 - 6 * (i % 2)): break
            P.met(lampes[lampe % len(lampes)], s, -0.62 - 0.04 * (i % 2) if lampes[0] == 'hotte' else -0.8, M.LAMPE); lampe += 1
            for h in ((g,) if seul else (-1, 1)): P.met(sieges[h > 0], s + 0.58 * h, -0.62 - 0.04 * (i % 2) + 0.03 * h, SOL, -98 * h)
            if i < 3: [P.met(q, s + dx, -0.62, M.T, 0) for q, dx in zip(plats, (-0.19, 0.2) if plats[1:] != ('pot-baguettes',) else (-0.12, 0.21))]
    for x, y in libres: etaler(P, images if x < m else images[::-1], x + 0.08, y - 0.08, LARGE, lambda n, s: P.met(n, s, M.FOND if n == 'etagere' else M.PLAT + 0.005 * (n == 'lotus'), 1.7 if n == 'etagere' else 2.0), jeu=0.25)
    return M, lambda A: salle(A, M.salle, bar, facade, dessus, tuple(murs), ton, lambris, sol), rampes(L, (-0.8, 1.88, 0.9, 1.9), (-1.35, 2.3, 0.85, 1.7), (-2.45, 2.6, 0.75, 2.4)), None
