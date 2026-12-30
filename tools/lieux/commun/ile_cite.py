"""T826 : les masses qui bordent le parvis de `notredame` (Hôtel-Dieu, préfecture, presbytère), genre `masse` de `style.volumes`.

Le mur suit le contour du relevé, arête par arête, donc le solide du joueur ; `parties` donne à chaque corps son égout et son faîte
(OpenCities, ou photos si la fiche de détails le dit), `niveaux` ses rangs de fenêtres. Leur dessin est dans facade_parvis.py : baies creusées là où
l'on passe, à plat ailleurs. La pierre va dans le maillage de la cathédrale (même tuile, même appel), l'ardoise dans les couleurs de sommet du lieu."""
import math

from facade_parvis import Mur
from repere import bandes, dedans

ARDOISE = (92, 96, 104)


def aire_signee(c): return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1])) / 2


class Masse:
    """`P` reçoit la pierre, `V` l'ardoise, `O` les occulteurs ; `rl` passe du jeu au lieu ; `v` : l'entrée de `style.volumes` ; `FA` : les maisons du lieu, dont l'atlas porte les fenêtres."""
    def __init__(self, P, V, O, plan, rl, v, FA):
        self.P, self.V, self.O, self.plan, self.rl, self.v, self.FA = P, V, O, plan, rl, v, FA
        self.teinte = tuple(v.get('teinte', (208, 199, 181)))
        self.parties = [(self.boite(q[:4]), *q[4:]) for q in v['parties']]; self.murs = []

    def boite(self, q):
        a, b = self.rl.lieu(*q[:2]), self.rl.lieu(*q[2:]); return min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])

    def egout(self, x, y):
        """Égout du corps qui tient ce point, ou du plus proche à moins de 3 m (le relevé n'est pas d'équerre), sinon `haut`."""
        loin = lambda q: math.hypot(max(q[0] - x, 0, x - q[2]), max(q[1] - y, 0, y - q[3])); q = min(self.parties, key=lambda q: loin(q[0])); return q[1] if loin(q[0]) < 3 else self.v['haut']

    def batir(self, contours):
        """Rend les emprises à ombrer au sol ; `self.murs` : les arêtes vues, à donner à `murs_sol`."""
        r = []; self.plans = contours
        for c in contours:
            if aire_signee(c) < 0: c = c[::-1]
            for a, b in zip(c, c[1:] + c[:1]): self.mur(a, b)
            xs = [q[0] for q in c]
            for xm, a, b in bandes(c, 4.0, min(xs), max(xs)):
                # par tranches de 6 m, à l'égout de leur corps ; en dedans du mur : une façade en biais se serait ombrée elle-même
                n = max(1, round((b - a) / 6))
                for i in range(n):
                    u, w = a + 0.4 + (b - a - 0.8) * i / n, a + 0.4 + (b - a - 0.8) * (i + 1) / n
                    g, d = max(xm - 2, min(xs) + 0.4), min(xm + 2, max(xs) - 0.4)
                    # un ressaut du contour dans la bande : la boîte du pavillon débordait devant l'aile voisine et la mettait à l'ombre
                    while d > g and not all(dedans(c, d + 0.38, y) for y in (u, w)): d -= 0.1
                    while d > g and not all(dedans(c, g - 0.38, y) for y in (u, w)): g += 0.1
                    if d > g: self.O.boite(g, u, d, w, 0, self.egout(xm, (u + w) / 2))
            r.append((c, self.v['haut']))
        for q in self.parties: r += self.corps(*q)
        # T993 : un mur mitoyen dont le voisin est en retrait, donc que la rue voit : nu, à l'égout de son corps ; d'un seul tenant, sinon caches.py en ôte des carreaux
        for xa, ya, xb, yb in self.v.get('retours', []):
            a, b = self.rl.lieu(xa, ya), self.rl.lieu(xb, yb); L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0])
            Mur(self.P, self.FA, *a, *t, *n, teinte=self.teinte).quad(0, L, 0, self.egout((a[0] + b[0]) / 2 - n[0], (a[1] + b[1]) / 2 - n[1]), 0, self.teinte, ps=99, pz=99)
        return r

    def mur(self, a, b):
        L = math.dist(a, b)
        if L < 0.15: return
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0])
        if not self.plan.se_voit((*a, *b, *n)): return
        self.murs.append((*a, *b, *n)); h = self.egout((a[0] + b[0]) / 2 - n[0] * 0.7, (a[1] + b[1]) / 2 - n[1] * 0.7); F = Mur(self.P, self.FA, *a, *t, *n, teinte=self.teinte); v = self.v
        X, Y = self.rl.jeu((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); sud = Y - self.rl.jeu((a[0] + b[0]) / 2 + n[0], (a[1] + b[1]) / 2 + n[1])[1] > 0.9; dans = lambda q: q[0] <= X <= q[2] and q[1] <= Y <= q[3]
        if L < 1.2: F.quad(0, L, 0, h, 0, F.T, pz=9)
        elif 'parvis' in v and sud and dans(v['parvis']): F.entree(L, h) if h < 10 else F.aile(L, h)
        else: F.simple(L, h, v['niveaux'], v.get('pas', 3.8), any(map(dans, v.get('pres', [(X, Y, X, Y)]))), v.get('cordons', []), len(self.murs) * 7)

    def corps(self, q, egout, faite, retrait):
        """Un corps : ses murs au-dessus des voisins plus bas, puis son toit d'ardoise à quatre pans, en retrait de `retrait` à son faîte."""
        x0, y0, x1, y1 = q; T = self.teinte; E = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; e = min(retrait, (x1 - x0) / 2, (y1 - y0) / 2); H = [(x0 + e, y0 + e), (x1 - e, y0 + e), (x1 - e, y1 - e), (x0 + e, y1 - e)]
        for i in range(4):
            a, b, c, d = E[i], E[(i + 1) % 4], H[(i + 1) % 4], H[i]; n = (b[1] - a[1], a[0] - b[0])
            L = math.dist(a, b); x, y = (a[0] + b[0]) / 2 + n[0] / L, (a[1] + b[1]) / 2 + n[1] / L
            # au-dessus d'un corps voisin plus bas seulement : ailleurs, le mur du contour monte déjà à cet égout
            if any(dedans(c, x, y) for c in self.plans) and egout > (bas := self.egout(x, y)) + 0.5:
                F = Mur(self.P, self.FA, *a, (b[0] - a[0]) / L, (b[1] - a[1]) / L, n[0] / L, n[1] / L, teinte=T); F.quad(0, L, bas - 0.3, egout, 0, T, 0.97, ps=14); F.corniche(0, L, egout - 0.65, egout, 0.6 if 'parvis' in self.v else 0.4)
                if 'parvis' in self.v and egout > 17: F.rang_haut(L)
            m = max(1, round(L / 16)); P = lambda u, w, k: (u[0] + (w[0] - u[0]) * k, u[1] + (w[1] - u[1]) * k)
            for j in range(m):
                p = [P(a, b, j / m), P(a, b, (j + 1) / m), P(d, c, (j + 1) / m), P(d, c, j / m)]; k = (1.0, 0.95, 1.03)[(i + j) % 3]
                self.V.plan([(*p[0], egout), (*p[1], egout), (*p[2], faite)] + ([(*p[3], faite)] if math.dist(p[2], p[3]) > 0.05 else []), ARDOISE, (*n, L * 0.6), k)
        if e < min(x1 - x0, y1 - y0) / 2 - 0.05: self.V.plan([(*c, faite) for c in H], ARDOISE, (0, 0, 1))
        self.O.boite(x0 + e, y0 + e, x1 - e, y1 - e, egout - 1, faite)
        return [(E, egout), (H, faite)]
