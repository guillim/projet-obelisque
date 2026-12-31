"""T822, étape 5 : deux lieux d'un même quai (`galerie`, `arts`) qui se voient par-dessus leur porte, sans mur entre eux. Une ligne en travers du fleuve
les départage, au coin est du pont du Carrousel : chaque paquet garde sous son nom ce qui est de son côté et range le reste dans une vue de l'autre
(`loin-<enfant>*` chez le parent, `repli*` chez l'enfant), que le moteur cache quand l'autre est montré. Les triangles sont taillés à la ligne.

`style.partage` { `pre` : préfixe de la vue ; `cote` 1 : ce lieu est à l'est de la ligne, -1 : à l'ouest ; `ligne` [[x, y], [x, y]] (mètres du jeu, du nord au
sud) ; `lignes` { début de matériau : autre ligne } : le sol se coupe là où finit celui du parent ;
`colonnes` { début de matériau : x } : l'eau se coupe sous le pont, où sa couture ne se voit pas, et droit : elle reste en quadrilatères à colonnes, où
le moteur lit ses deux rives (T824, `client/src/zones/rives.ts`) ;
`murs` : la fin du nom de ses murs au soleil (`-murs`) ;
`entiers` [débuts de matériau] : jamais coupés ;
`eau` { matériau : celui de la vue } : l'eau de la vue prend la Seine de la place, dont les rives sont celles des quais du Louvre ;
`plat` { matériau : couleur, ou null si le maillage en porte } : versé dans les volumes de la vue, un appel de moins ;
`sans` [débuts de matériau] : ce qui est de l'autre côté n'est pas gardé (T824) ;
`ici`, `labas` [[x0, x1, y0, y1]] (T825) : ce qui tient entier dans une de ces boîtes, de l'autre côté de la ligne, reste ici (l'autre lieu ne le dessine
pas), ou part entier dans la vue (l'autre lieu le garde) }. Les deux fiches disent les mêmes lignes. Une liste de partages : un par voisin."""
import re
import math

from repere import RepereLieu
from voisin import joindre
from zones_outils import Maille, lin, trancher

# le suffixe de chaque matière dans la vue ; les autres prennent le nom de leur matériau
SUITE = {'z-rue': '', 'z-rue-dos': '-dos', 'z-rue-ombre': '-dos', 't111-quai': '-quais', 't38-seine': '-seine', 'vcFlat': '-volumes'}


def colonne(m, x):
    """Une nappe de quadrilatères de quatre sommets (ouest, est, est, ouest, en x) coupée à la colonne `x` : (ouest, est), en quadrilatères."""
    r = (Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes)); S = [[m.a[n][j * w:j * w + w] for n, w in m.attrs.items()] for j in range(m.n())]; X = m.a['position'][::3]; i0 = m.idx[:6]
    assert m.n() % 4 == 0 and m.idx == [k + 4 * q for q in range(m.n() // 4) for k in i0], 'nappe sans colonnes'
    for i in range(0, m.n(), 4):
        o = [j for j in range(i, i + 4) if X[j] < max(X[i:i + 4]) - 0.01]; assert len(o) == 2, 'colonne penchée'
        e = [j for j in range(i, i + 4) if j not in o]; paire = {j: min(e if j in o else o, key=lambda k: min((k - j) % 4, (j - k) % 4)) for j in range(i, i + 4)}
        mi = lambda j: [[a + (b - a) * (x - X[j]) / (X[paire[j]] - X[j]) for a, b in zip(p, q)] for p, q in zip(S[j], S[paire[j]])]
        for c, dehors in ((0, X[e[0]] > x + 1e-3), (1, X[o[0]] < x - 1e-3)):
            if X[o[0]] >= x - 1e-3 if c == 0 else X[e[0]] <= x + 1e-3: continue
            q = r[c]; b = q.n(); q.idx += [b + k for k in i0]
            for j in range(i, i + 4):
                for n, v in zip(m.attrs, mi(j) if dehors and (j in e) == (c == 0) else S[j]): q.a[n] += v
    return r


def separer(m, boites):
    """(dans une des boîtes [x0, x1, y0, y1], le reste) : par faces entières, un quadrilatère d'eau ou de mur n'est jamais ouvert."""
    P = m.a['position']; r = (Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes)); vu = ({}, {}); i0 = m.idx[:6]
    nappe = m.n() % 4 == 0 and m.idx == [k + 4 * q for q in range(m.n() // 4) for k in i0]; pas = 6 if nappe else 3
    for i in range(0, len(m.idx), pas):
        t = m.idx[i:i + pas]; c = 0 if any(all(a <= P[3 * j] <= b and u <= -P[3 * j + 2] <= v for j in t) for a, b, u, v in boites) else 1; q = r[c]
        for j in sorted(set(t)):
            if j in vu[c]: continue
            vu[c][j] = q.n()
            for n, w in m.attrs.items(): q.a[n] += m.a[n][j * w:j * w + w]
        q.idx += [vu[c][j] for j in t]
    return r


def partager(l, mailles):
    """Les maillages (repère du jeu, avant l'arrondi), l'autre côté de la ligne rangé dans la vue, un maillage par matière."""
    def droite(mat):
        (xa, ya), (xb, yb) = next((q for k, q in l.get('lignes', {}).items() if mat.startswith(k)), l['ligne'])
        r = RepereLieu(xa, ya, math.degrees(math.atan2(ya - yb, xa - xb))); return r, RepereLieu(*r.lieu(0, 0), 90.0 - math.degrees(r.a))
    ici, vue = [], {}
    for e in mailles:
        if e.get('modele') or e['nom'].startswith(('porte', 'repli', 'loin-')) or e['mat'].startswith(tuple(l.get('entiers', ['-']))): ici.append(e); continue
        x = next((v for k, v in l.get('colonnes', {}).items() if e['mat'].startswith(k)), None)
        ailleurs = {}
        for k in ('ici', 'labas'):
            if k in l: ailleurs[k], reste = separer(e['m'], l[k]); e = dict(e, m=reste)
        if not e['m'].tri(): ouest, est = Maille(e['m'].attrs, e['m'].fixes), Maille(e['m'].attrs, e['m'].fixes)
        elif x is not None: ouest, est = colonne(e['m'], x)
        else: r, retour = droite(e['mat']); retour.maille(e['m']); ouest, est = trancher(e['m'], 'x', 0.0); r.maille(ouest); r.maille(est)
        moi, lui = (est, ouest) if l['cote'] > 0 else (ouest, est)
        for k, q in ailleurs.items():
            if q.tri(): joindre(moi if k == 'ici' else lui, q, False)
        if moi.tri(): ici.append(dict(e, m=moi))
        if not lui.tri() or e['mat'].startswith(tuple(l.get('sans', ['-']))): continue
        base = re.sub(r'-\d\d$', '', e['mat'])
        if base in l.get('plat', {}):
            c = l['plat'][base]; k = lui.n(); A = {'position': 3, 'normal': 3, 'color': 3}; q = Maille(A); q.idx = lui.idx
            q.a = {'position': lui.a['position'], 'normal': lui.a['normal'], 'color': [*lin(c)] * k if c else lui.a['color']}; lui, e = q, dict(e, mat='vcFlat')
        e = dict(e, mat=l.get('eau', {}).get(e['mat'], e['mat']))
        n = l['pre'] + (SUITE.get(e['mat'], '-' + e['mat'][2:]) or l.get('murs', ''))
        if n in vue: joindre(vue[n]['m'], lui, e['mat'] == 'z-rue-ombre')
        else: vue[n] = {**{k: v for k, v in e.items() if k != 'portee'}, 'nom': n, 'mat': 'z-rue-dos' if e['mat'] == 'z-rue-ombre' else e['mat'], 'm': lui}
    print('partage, %s : %s' % (l['pre'], ', '.join('%s %d' % (e['nom'], e['m'].tri()) for e in vue.values())))
    return ici + list(vue.values())
