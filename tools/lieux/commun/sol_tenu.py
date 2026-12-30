"""T822 : le sol qui ne s'efface pas. Dos à un parapet, le jeu ouvre ce qui est devant la caméra à plus de 8 mm du sol (`decor/devant.ts`), pour tout
matériau dont un maillage dépasse 0,5 m : un trottoir ou un tablier versé dans les volumes ou dans la pierre des quais partait avec le mur, sur le ciel.
Ici ces sols vont dans un maillage plat à part, dont le matériau ne suit donc jamais la règle : un appel de plus.

`style.sol_tenu` { `x` [x0, x1] (mètres du jeu) : la bande où l'on marche }. Ceux des volumes y passent ; ceux de pierre gardent leur appareil et y sont doublés
5 cm dessous ; sous chaque parapet, une bande bouche l'épaisseur du mur, que rien ne remplissait ; de même l'angle entre deux murs qui se suivent."""
from zones_outils import Maille, lin
from fleuve import decale

HAUT, DESSOUS, FOND, PIED = 0.2, 0.05, -6.5, (128, 123, 113)


def tenir(nom, c, rives, mailles):
    """(mailles, matières) : `mailles` en repère du jeu (x, hauteur, -y)."""
    x0, x1 = c['x']; S = Maille({'position': 3, 'normal': 3, 'color': 3})
    for e in mailles:
        pierre = e['mat'] == 't111-quai'
        if e.get('modele') or e['nom'].startswith(('porte', 'fermee', 'repli', 'loin-')) or not (pierre or e['mat'] == 'vcFlat'): continue
        m = e['m']; P, N, C = (m.a[k] for k in ('position', 'normal', 'color')); reste = []
        for k in range(0, len(m.idx), 3):
            t = m.idx[k:k + 3]; X = [P[3 * i] for i in t]
            sol = all(0.008 < P[3 * i + 1] < HAUT and N[3 * i + 1] > 0.99 for i in t) and max(X) > x0 and min(X) < x1
            # le cordon d'un parapet, à 6 cm, n'est pas un sol : plus étroit que 20 cm ; à 10 cm, c'est une écaille du trottoir, et son absence une fente
            if sol and max(P[3 * i + 1] for i in t) < 0.08:
                A, B, D = ((P[3 * i], P[3 * i + 2]) for i in t); aire = abs((B[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (B[1] - A[1])); L = max(((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** 0.5 for p, q in ((A, B), (B, D), (D, A)))
                sol = aire / max(L, 1e-6) > 0.2
            if sol:
                b = S.n(); S.idx += [b, b + 1, b + 2]
                for i in t: S.a['position'] += [P[3 * i], DESSOUS if pierre else P[3 * i + 1], P[3 * i + 2]]; S.a['normal'] += [0.0, 1.0, 0.0]; S.a['color'] += C[3 * i:3 * i + 3]
            if not sol or pierre: reste += t
        m.idx = reste
    V = next(e['m'] for e in reversed(mailles) if e['mat'] == 'vcFlat' and e['nom'].startswith(nom + '-volumes'))
    for r in rives:
        # deux murs qui se suivent sans parapet commun ne se rejoignaient pas au nu du quai : une fente par où passait le ciel
        for g, d in zip(r['murs'], r['murs'][1:]):
            (p, q), L, R = (g['ligne'][-1], d['ligne'][0]), decale(g['ligne'], 0.42), decale(d['ligne'], 0.42)
            if p != q or not x0 < p[0] < x1: continue
            a, b = L[-1], R[0]; nor = ((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1], 0); S.face([(*p, 0.0), (*a, 0.0), (*b, 0.0)], (0, 0, 1), color=[lin(PIED)] * 3)
            V.face([(*a, FOND), (*b, FOND), (*b, 0.0), (*a, 0.0)], nor, color=[lin(PIED)] * 4)
        for mur in r['murs']:
            if not mur.get('garde', True): continue
            # vers le trottoir, la bande passe 30 cm dessous, en pente : d'une caméra basse, le rayon se glissait sous son chant de 10 cm
            L = mur['ligne']; a, b = decale(L, -0.3), decale(L, 0.45)
            for i in range(len(L) - 1):
                if max(L[i][0], L[i + 1][0]) > x0 and min(L[i][0], L[i + 1][0]) < x1: S.face([(*a[i], -0.04), (*a[i + 1], -0.04), (*b[i + 1], 0.0), (*b[i], 0.0)], (0, 0, 1), color=[lin(PIED)] * 4)
    return [e for e in mailles if e['m'].tri()] + [dict(nom=nom + '-sol-tenu', mat='z-sol-tenu', m=S)], [dict(nom='z-sol-tenu', base='vcFlat', tex={})]
