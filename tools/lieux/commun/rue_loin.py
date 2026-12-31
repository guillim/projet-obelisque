"""T689 : une bouche du bord du cadre qui donnait sur le vide (`style.fuites` de la fiche). Comme les avenues d'`etoile` (T620) : hors du
cadre, là où l'on ne va pas, la rue file entre deux fronts de l'atlas à plat jusqu'à un fond bâti ; rien n'y est solide ni dans l'aire, et le
voile est celui de l'air du jeu (`decor/air.ts`). Une fuite : [ax, ay, bx, by, cap (degrés du jeu), longueur, étages, genre, arbres].
Genre « rue » : trottoirs et pavé en `vcFlat`, 4 cm sous la feuille de sol, `arbres` par trottoir ; genre « jardin » : le sol du lieu relu en
miroir par-dessus le bord (`miroirs`), des rangs d'arbres tous les `arbres` mètres, et le fond bâti qui déborde à droite de `debord` mètres ; genre « nu »
(B1082) : les fronts seuls, le constructeur du lieu pose le sol et les arbres."""
import math

import facades as FC

PAVE, DALLAGE = (152, 147, 139), (174, 168, 158)
RANGS_JARDIN = (18.0, 38.0, 56.0)                                                  # distance au bord des rangs d'arbres d'un jardin


def lire(q):
    """(gauche, droite, u, g, longueur, étages, genre, arbres, debord) : les deux bouts de la bouche, vus dans le sens de la fuite."""
    ax, ay, bx, by, cap, long, etages = q[:7]; genre, arbres, debord = (*q[7:], *('rue', 0, 0)[len(q) - 7:]); t = math.radians(cap); u = (math.cos(t), math.sin(t)); g = (-u[1], u[0])
    a, b = sorted(((ax, ay), (bx, by)), key=lambda o: -(o[0] * g[0] + o[1] * g[1])); return a, b, u, g, long, etages, genre, arbres, debord


def ferme(fuites, bout):
    """Vrai si ce bout de rue (`Brouillon.bouts`) est sur une bouche : son mur n'est pas posé."""
    m = ((bout[0] + bout[2]) / 2, (bout[1] + bout[3]) / 2)
    for q in fuites:
        a, b = lire(q)[:2]; L = math.dist(a, b); s = ((m[0] - a[0]) * (b[0] - a[0]) + (m[1] - a[1]) * (b[1] - a[1])) / L
        if -1.0 < s < L + 1.0 and abs((m[0] - a[0]) * (b[1] - a[1]) - (m[1] - a[1]) * (b[0] - a[0])) / L < 1.0: return True
    return False


def poser(B, q):
    a, b, u, g, long, etages, genre, arbres, debord = lire(q); le = lambda o: o[0] * u[0] + o[1] * u[1]; fin = max(le(a), le(b)) + long
    P = lambda o, s, d=0.0: (o[0] + u[0] * s + g[0] * d, o[1] + u[1] * s + g[1] * d); fa, fb = P(a, fin - le(a)), P(b, fin - le(b)); graine = int(q[4]) * 7 + int(abs(q[0]))
    etat = B.FA.vitrines, B.FA.isole, B.FA.nu; B.FA.vitrines, B.FA.isole, B.FA.nu = [], True, None

    def rang(p0, p1, k0):
        """Un front à plat de p0 à p1, tourné vers sa droite ; une maison tous les 30 m environ, d'un ou deux étages de moins par endroits."""
        L = math.dist(p0, p1); k = max(1, round(L / 30)); n = ((p1[1] - p0[1]) / L, -(p1[0] - p0[0]) / L)
        M = [(L * i / k, L * (i + 1) / k, FC.haut_maison(etages - (graine + i * 5 + k0) % 3 % 2), (graine + i + k0) % 3) for i in range(k)]
        B.FA.rangee(*p0, *p1, *n, 'N', 0, graine + k0, (0, 0), maisons=M, toit=3.4)

    def arbre(x, y):
        h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(h * 6.283, 3), round(0.95 + 0.3 * ((h * 7.3) % 1), 3)
        B.poses.setdefault('platane', []).extend([round(x, 2), 0.0, round(-y, 2), rot, ech]); B.H.arbre(round(x, 2), round(y, 2), rot, ech)

    rang(a, fa, 0); rang(fb, b, 1); rang(fa, P(fb, 0.0, -debord), 2); B.FA.vitrines, B.FA.isole, B.FA.nu = etat; large = math.dist(fa, fb)
    if genre == 'nu': return
    if genre == 'jardin':
        for i, d in enumerate(RANGS_JARDIN):
            for k in range(int((large - 8.0) / arbres) + 1 if arbres else 0): arbre(*P(a, d, -(6.0 + (i % 2) * arbres / 2 + k * arbres)))
        return
    wt = max(4.0, large * 0.17) / large                                           # le sol : trottoir, pavé, trottoir
    for f0, f1, c in ((0.0, wt, DALLAGE), (wt, 1.0 - wt, PAVE), (1.0 - wt, 1.0, DALLAGE)):
        Q = lambda f, s: (*(v + (w - v) * s for v, w in zip((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), (fa[0] + (fb[0] - fa[0]) * f, fa[1] + (fb[1] - fa[1]) * f))), -0.04)
        B.V.plan([Q(f0, 0), Q(f1, 0), Q(f1, 1), Q(f0, 1)], c, (0, 0, 1))
    for o, cote in ((a, -1), (b, 1)):
        for i in range(arbres): arbre(*P(o, 9.0 + i * 16.0 + (5.0 if cote > 0 else 0.0), cote * min(7.0, large * 0.14)))


def miroirs(fuites, sol, uv):
    """Le sol d'un jardin qui file : la feuille du lieu relue en miroir par-dessus le bord, 3,5 cm sous elle, jusqu'au fond bâti."""
    for q in fuites:
        a, b, u, g, long, etages, genre, *_ = lire(q)
        if genre != 'jardin': continue
        m = lambda x, y: (x - 2 * ((x - a[0]) * u[0] + (y - a[1]) * u[1]) * u[0], y - 2 * ((x - a[0]) * u[0] + (y - a[1]) * u[1]) * u[1])
        P = [a, b, (b[0] + u[0] * long, b[1] + u[1] * long), (a[0] + u[0] * long, a[1] + u[1] * long)]
        sol.face([(x, y, -0.035) for x, y in P], (0, 0, 1), uv=[uv(*m(x, y)) for x, y in P])
