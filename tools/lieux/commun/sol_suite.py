"""T993 : le sol de `notredame` continue derrière les potelets, dans la matière et le dessin du lieu, sans image ni appel de plus.

La feuille de sol du lieu s'arrête au bord du cadre ; au-delà, un aplat d'une seule couleur se lisait comme une bâche. `style.suites`
[{ `poly` : contour en mètres du jeu ; `z` ; `patron` [x0, x1, y0, y1] : un morceau propre de la feuille ; `bord` : ses bordures [a, b], la chaussée à droite }] pose le
même sol, qui relit son patron en miroir, un pli sur deux à l'envers : au bord du lieu, un patron qui s'y termine donne le même grain, le même ton
et la même ombre des deux côtés de la ligne. Elles mordent de 15 cm sur la feuille, 8 mm au-dessus : son dernier rang de pixels lit le bord opposé de la texture et se voyait en
pointillé clair. On n'y marche pas : le solide et l'aire du joueur ne changent pas."""
import math

from fleuve import couper_y
from repere import aire_s, oreilles

PIERRE = (112, 110, 106)


def plis(P, a, b):
    """Le contour coupé aux plis de période b - a le long de son deuxième axe : [(morceau, renvoi vers le patron)]."""
    l = b - a; r = []
    for k in range(math.floor((min(p[1] for p in P) - a) / l + 1e-6), math.ceil((max(p[1] for p in P) - a) / l - 1e-6)):
        q = couper_y(couper_y(P, a + (k + 1) * l, True), a + k * l, False)
        if len(q) > 2 and abs(aire_s(q)) > 0.05: r.append((q, (lambda v, k=k: v - k * l) if k % 2 == 0 else (lambda v, k=k: b - (v - a - k * l))))
    return r


def prolonger(B, sol):
    """Ajoute les suites au maillage de sol `sol` ; les chants vont dans les couleurs de sommet du lieu."""
    n = len(sol.idx); vers = lambda P: [(y, x) for x, y in P]
    for g in B.st.get('suites', []):
        x0, x1, y0, y1 = g['patron']; z = g.get('z', 0.1); P = [tuple(p) for p in g['poly']]
        for q, fy in plis(P, y0, y1):
            for t, fx in plis(vers(q), x0, x1):
                t = vers(t); t = [p for i, p in enumerate(t) if math.dist(p, t[i - 1]) > 0.01]
                if len(t) < 3: continue
                L = [B.rl.lieu(*p) for p in t]; uv = [B.Fe.uv(*B.rl.lieu(fx(x), fy(y))) for x, y in t]
                for i in oreilles(L): sol.face([(*L[j], z + 0.008) for j in i], (0, 0, 1), uv=[uv[j] for j in i])
        if not g.get('bord'): continue
        for a, b in g['bord']:
            # une bordure de 25 cm : son dessus au ras de la dalle, son chant vers la chaussée
            (xa, ya), (xb, yb) = a, b; L = math.dist(a, b); nx, ny = -(yb - ya) / L * 0.25, (xb - xa) / L * 0.25; l = B.rl.lieu; m = l(0, 0); s = l(-nx, -ny)
            B.V.plan([(*l(xa, ya), z + 0.014), (*l(xb, yb), z + 0.014), (*l(xb + nx, yb + ny), z + 0.014), (*l(xa + nx, ya + ny), z + 0.014)], PIERRE, (0, 0, 1))
            B.V.plan([(*l(xa, ya), -0.1), (*l(xb, yb), -0.1), (*l(xb, yb), z + 0.014), (*l(xa, ya), z + 0.014)], PIERRE, (s[0] - m[0], s[1] - m[1], 0), 0.8)
    print('suite du sol : %d triangles' % ((len(sol.idx) - n) // 3))
