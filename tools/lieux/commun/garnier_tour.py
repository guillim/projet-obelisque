"""Le tour du palais Garnier (T622) : ce qui borde les rues Scribe, Auber, Halévy, Gluck et la place de l'Opéra. Candélabres et porteuses de
lanternes de la ceinture, bornes à chaîne devant les immeubles, entourage Guimard de la bouche de métro, monument à Charles Garnier et colonnes
rostrales au pied de la rampe du pavillon de l'Empereur, ordonnance et pilastres des immeubles de la place. Couleurs de sommet seules : ni
texture ni matière de plus. Ce qui vient d'une source et ce qui est supposé : docs/details-garnier.md."""
import math

import maisons as MA
import plan_lieu as PLN
from repere import Repere
from voirie import SLAB_H

FONTE, VERDI, LANTERNE, PIERRE, GRANIT, DORE = (40, 48, 44), (74, 100, 86), (240, 232, 206), (214, 203, 180), (172, 156, 148), (204, 166, 72)
VERT_G, JAUNE_G, ROUGE_G, MARCHE = (52, 92, 68), (232, 204, 110), (214, 84, 50), (176, 170, 158)
PORTEUSE, AV, PORTEE = 8, 0.13, 45                                                          # un dé sur huit porte une figure ; saillie d'un pilastre


def _dans(s, x, y):
    """Le point est-il dans le polygone `s` ?"""
    r = False
    for a, b in zip(s, s[1:] + s[:1]):
        if (a[1] > y) != (b[1] > y) and x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]): r = not r
    return r


def touche(B, u, w, p=None):
    """Ce qu'un rayon sorti de l'aire au point `p` du bord `u`-`w` (son milieu sinon) touche d'abord, mètre par mètre : ('palais' ou
    'immeuble', mètres), ou (None, 0) s'il ne touche rien en `PORTEE` m : un bord devant une place ou un bout de rue n'est pas au palais."""
    L = math.dist(u, w) or 1.0; n = (-(w[1] - u[1]) / L, (w[0] - u[0]) / L); m = ((u[0] + w[0]) / 2, (u[1] + w[1]) / 2)
    if any(PLN.dans_boite(q, m[0] + n[0] * 0.7, m[1] + n[1] * 0.7) for q in B.aire): n = (-n[0], -n[1])
    c = B.emprise_g; g = (sum(q[0] for q in c) / len(c), sum(q[1] for q in c) / len(c)); m = p or m
    if not hasattr(B, 'immeubles_g'): B.immeubles_g = [s for s in ([tuple(q) for q in b.get('s', ())] for b in B.d.get('batiments', [])) if len(s) > 2 and not _dans(s, *g)]
    for k in range(1, PORTEE + 1):
        q = (m[0] + n[0] * k, m[1] + n[1] * k)
        if _dans(c, *q): return 'palais', k
        if any(_dans(s, *q) for s in B.immeubles_g): return 'immeuble', k
    return None, 0


def cote(B, u, w, p):
    """Genre de ceinture au point `p` du bord : 0 balustrade de pierre du palais, 3 bornes à lisse devant les immeubles, 4 rien, le long
    de la devanture d'un café à terrasse (à moins d'un mètre du front : le mur ferme lui-même). T624 : jugé par rayon sortant à chaque
    pas ; en v3 le milieu de l'emprise, seul juge, trompait un bord en bout de boîte (balustrade de pierre devant le café et rue Auber)."""
    if touche(B, u, w, p)[0] == 'palais': return 0
    return 4 if any(abs((p[0] - x) * ny - (p[1] - y) * nx) < l / 2 + 0.6 and abs((p[0] - x) * nx + (p[1] - y) * ny) < 1.0 for x, y, nx, ny, l, _ in B.BO.tables) else 3


def lanterne(R, x, y, z, r=0.14, n=6):
    """Lanterne à pans, évasée, sous un chapeau de fonte en pointe."""
    k = math.pi / 4 if n == 4 else 0.0; R.prisme(x, y, r, r * 1.5, z, z + r * 3.0, n, LANTERNE, False, k); R.prisme(x, y, r * 1.8, 0.03, z + r * 3.0, z + r * 4.6, n, FONTE, False, k)


def candelabre(R, s, z0, h=2.25, socle=False):
    """Candélabre de fonte : fût fin, lanterne à quatre pans. Sur un dé de la balustrade (`z0` 1,5 m), ou au sol sur son `socle` à pans."""
    if socle: R.prisme(s, 0, 0.19, 0.1, z0, z0 + 0.4, 4, FONTE, False, math.pi / 4)
    R.prisme(s, 0, 0.06, 0.04, z0 + 0.4 * socle, z0 + h, 4, FONTE, False, math.pi / 4); lanterne(R, s, 0, z0 + h, 0.15, 4)


def porteuse(R, s, z0):
    """Figure de bronze debout sur son dé : robe drapée, buste, tête, les deux bras levés qui tiennent une traverse à trois lanternes."""
    R.prisme(s, 0, 0.27, 0.13, z0, z0 + 1.12, 6, VERDI); R.prisme(s, 0, 0.13, 0.19, z0 + 1.12, z0 + 1.52, 6, VERDI)
    R.prisme(s, 0, 0.19, 0.06, z0 + 1.52, z0 + 1.62, 6, VERDI); R.prisme(s, 0, 0.08, 0.095, z0 + 1.62, z0 + 1.88, 5, VERDI, True)
    for sg in (-1, 1):
        for v in (-1, 1): R.plan([(s + sg * 0.21, 0, z0 + 1.5), (s + sg * 0.13, 0, z0 + 1.56), (s + sg * 0.26, 0, z0 + 2.2), (s + sg * 0.33, 0, z0 + 2.2)], VERDI, (0, v, 0))
    R.bloc(s - 0.38, -0.035, s + 0.38, 0.035, z0 + 2.2, z0 + 2.27, FONTE, 'hbsn'); R.prisme(s, 0, 0.03, 0.03, z0 + 1.88, z0 + 2.5, 4, FONTE)
    for dx, dz in ((-0.32, 2.27), (0.32, 2.27), (0.0, 2.5)): lanterne(R, s + dx, 0, z0 + dz, 0.095, 4)


def borne(R, s=0.0):
    """Une borne de fonte."""
    R.prisme(s, 0, 0.075, 0.05, 0.0, 0.9, 4, FONTE, True, math.pi / 4)


def chaine(R, l, lampes):
    """Bornes de fonte à lisse, de 0 à `l` : devant les immeubles la ceinture laisse voir les commerces. Une borne entre deux candélabres."""
    n = max(1, round(l / 6.5))
    for k in range(n + 1):
        if all(abs(l * k / n - s) > 0.6 for s in lampes): borne(R, l * k / n)
    for v in (-1, 1): R.plan([(0, 0, 0.64), (l, 0, 0.64), (l, 0, 0.71), (0, 0, 0.71)], FONTE, (0, v, 0))


def est_guimard(B, x, y):
    return any('Guimard' in o.get('name', '') and math.dist(PLN.points(o)[0], (x, y)) < 9.0 for o in B.d.get('oeuvres', []))


def guimard(F, solide, bx, by):
    """Bouche de métro à entourage Guimard (relevé : « Édicule Guimard », OpenStreetMap) : garde-corps de fonte verte à écussons sur trois
    côtés, deux candélabres en tige qui se recourbent vers une lampe rouge, panneau jaune entre eux, sans inscription. Formes de mémoire."""
    F.plan([(bx - 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by - 1.9, SLAB_H + 0.02), (bx + 0.8, by + 1.9, SLAB_H + 0.02), (bx - 0.8, by + 1.9, SLAB_H + 0.02)], (22, 22, 24), (0, 0, 1))
    for j in range(4): ya = by + 1.9 - 0.42 * (j + 1); F.plan([(bx - 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya, SLAB_H + 0.03), (bx + 0.8, ya + 0.3, SLAB_H + 0.03), (bx - 0.8, ya + 0.3, SLAB_H + 0.03)], tuple(int(150 - 34 * j) for _ in range(3)), (0, 0, 1))
    for xa, ya, xb, yb in ((bx - 0.9, by - 1.95, bx - 0.8, by + 1.95), (bx + 0.8, by - 1.95, bx + 0.9, by + 1.95), (bx - 0.9, by - 2.05, bx + 0.9, by - 1.95)):
        F.bloc(xa, ya, xb, yb, 0, SLAB_H + 0.2, MARCHE, 'hsnoe'); F.bloc(xa + 0.02, ya + 0.02, xb - 0.02, yb - 0.02, 0.97, 1.05, VERT_G, 'hbsnoe'); F.bloc(xa + 0.03, ya + 0.03, xb - 0.03, yb - 0.03, 0.3, 0.36, VERT_G, 'hsnoe')
        lg = yb - ya > xb - xa; L = (yb - ya) if lg else (xb - xa); n = max(2, round(L / 0.62)); clair = (86, 132, 100)
        for k in range(n):
            a, b = (ya if lg else xa) + L * (k + 0.16) / n, (ya if lg else xa) + L * (k + 0.84) / n; m = (xa + xb) / 2 if lg else (ya + yb) / 2
            for v in (-1, 1):
                Q = [(m + v * 0.03, a), (m + v * 0.03, b)] if lg else [(a, m + v * 0.03), (b, m + v * 0.03)]
                F.plan([(*Q[0], 0.4), (*Q[1], 0.4), (*Q[1], 0.93), (*Q[0], 0.93)], clair, (v, 0, 0) if lg else (0, v, 0))
    y = by + 2.0
    for sg in (-1, 1):
        x = bx + sg * 0.95; F.prisme(x, y, 0.1, 0.065, 0, 2.3, 5, VERT_G); F.prisme(x + sg * 0.05, y, 0.065, 0.05, 2.3, 3.15, 5, VERT_G); F.prisme(x - sg * 0.04, y, 0.05, 0.04, 3.15, 3.72, 5, VERT_G)
        F.bloc(min(x - sg * 0.46, x - sg * 0.02), y - 0.035, max(x - sg * 0.46, x - sg * 0.02), y + 0.035, 3.68, 3.76, VERT_G, 'hbsnoe')
        F.prisme(x - sg * 0.44, y, 0.05, 0.15, 3.28, 3.5, 5, ROUGE_G); F.prisme(x - sg * 0.44, y, 0.15, 0.04, 3.5, 3.68, 5, ROUGE_G)
    F.bloc(bx - 0.88, y - 0.03, bx + 0.88, y + 0.03, 2.45, 2.95, JAUNE_G, 'sn'); F.bloc(bx - 0.9, y - 0.045, bx + 0.9, y + 0.045, 2.95, 3.02, VERT_G, 'hbsn'); F.bloc(bx - 0.9, y - 0.045, bx + 0.9, y + 0.045, 2.38, 2.45, VERT_G, 'hbsn')
    for v in (-1, 1): F.plan([(bx - 0.66, y + v * 0.034, 2.6), (bx + 0.66, y + v * 0.034, 2.6), (bx + 0.66, y + v * 0.034, 2.8), (bx - 0.66, y + v * 0.034, 2.8)], VERT_G, (0, v, 0))
    solide(bx, by - 0.05, 0.9, 2.0, 'zone-borne', 1.1); [solide(bx + sg * 0.95, y, 0.1, 0.1, 'zone-potelet', 3.7) for sg in (-1, 1)]


def _assise(R, x, sg):
    """Figure assise au flanc du monument, tournée vers la rue."""
    R.bloc(min(x, x + sg * 1.15), 0.12, max(x, x + sg * 1.15), 1.05, 0.35, 1.05, PIERRE, 'hsnoe'); c = x + sg * 0.58
    R.prisme(c, 0.62, 0.36, 0.24, 1.05, 1.62, 6, VERDI); R.prisme(c, 0.52, 0.2, 0.23, 1.62, 2.14, 6, VERDI); R.prisme(c, 0.52, 0.23, 0.07, 2.14, 2.24, 6, VERDI); R.prisme(c, 0.52, 0.1, 0.11, 2.24, 2.52, 5, VERDI, True)


def monument(B, O, rotonde, ro):
    """Monument à Charles Garnier, au pied de la double rampe du pavillon de l'Empereur, face à la rue Scribe (place : de mémoire ; composition
    supposée) : stèle de pierre, buste doré, plaque de bronze, deux figures assises ; deux colonnes rostrales à lanterne aux pieds de la rampe.
    `O` : repère du palais ; `ro` : rayon de la rampe (0 : pas la place, rien n'est posé)."""
    if not ro: return
    cx, cy, _ = rotonde; ox, oy = O.v(1.0, 0.0); R = Repere(B.V, *O.p(cx + ro, cy), math.atan2(-ox, oy), B.solide)
    R.bloc(-2.25, 0.0, 2.25, 1.25, 0.0, 0.35, PIERRE, 'hsnoe'); R.bloc(-0.82, 0.05, 0.82, 1.0, 0.35, 2.75, PIERRE, 'snoe'); R.bloc(-0.94, 0.0, 0.94, 1.1, 2.75, 2.95, PIERRE, 'hbsnoe')
    R.prisme(0, 0.55, 0.36, 0.2, 2.95, 3.3, 6, DORE); R.prisme(0, 0.55, 0.13, 0.17, 3.3, 3.7, 6, DORE, True)
    R.plan([(-0.52, 1.01, 0.95), (0.52, 1.01, 0.95), (0.52, 1.01, 1.95), (-0.52, 1.01, 1.95)], (66, 84, 74), (0, 1, 0)); R.plan([(-0.6, 1.01, 2.2), (0.6, 1.01, 2.2), (0.6, 1.01, 2.5), (-0.6, 1.01, 2.5)], DORE, (0, 1, 0))
    _assise(R, -0.9, -1); _assise(R, 0.9, 1); R.solide(0.0, 0.62, 2.25, 0.63, 'zone-borne', 2.95)
    for sg in (-1, 1):
        t = math.radians(100.0 * sg); C = Repere(B.V, *O.p(cx + (ro + 1.0) * math.cos(t), cy + (ro + 1.0) * math.sin(t)), O.rot, B.solide)
        C.bloc(-0.6, -0.6, 0.6, 0.6, 0.0, 1.0, GRANIT, 'hsnoe'); C.prisme(0, 0, 0.4, 0.31, 1.0, 6.3, 6, GRANIT); C.prisme(0, 0, 0.31, 0.5, 6.3, 6.6, 6, GRANIT, True)
        C.bloc(-0.85, -0.1, 0.85, 0.1, 2.5, 2.82, VERDI, 'hbsnoe'); C.bloc(-0.1, -0.8, 0.1, 0.8, 3.9, 4.2, VERDI, 'hbsnoe'); lanterne(C, 0, 0, 6.6, 0.2)
        C.solide(0.0, 0.0, 0.62, 0.62, 'zone-borne', 7.5)


def _ordonne(B, g, cle='boites'):
    o = B.st.get('ordonnance'); x, y = B.rl.jeu((g[0] + g[2]) / 2, (g[1] + g[3]) / 2); return bool(o) and any(a < x < c and b < y < e for a, b, c, e in o.get(cle, o.get('boites', ())))


def ordonner(B, g, m):
    """`style.ordonnance` {boites (repère du jeu), dessin} : les maisons d'un front dont le milieu est dans une boîte prennent toutes le même
    dessin (place de l'Opéra, rue Halévy : une seule ordonnance d'un angle à l'autre)."""
    return [(*v[:3], B.st['ordonnance']['dessin']) for v in m] if _ordonne(B, g) else m


def pilastres(B, g, m, relief):
    """Ordre colossal des fronts de `ordonnance.pilastres` (boîtes du jeu ; sans la clef, tous les fronts ordonnés) : un pilastre de pierre sur
    chaque trumeau, des deuxième et troisième niveaux, chapiteau en tablette."""
    if relief != 2 or not _ordonne(B, g, 'pilastres'): return
    x0, y0, x1, y1, nx, ny = g; L = math.dist((x0, y0), (x1, y1)); t = ((x1 - x0) / L, (y1 - y0) / L); P = B.FA.P; N = (nx, ny, 0)
    p = lambda s, pr, z: (x0 + t[0] * s + nx * pr, y0 + t[1] * s + ny * pr, z)
    for sa, sb, h, d in m:
        _, _, bay = MA.A.DESSINS[int(d)]; n = max(1, round((sb - sa) / bay)); w = (sb - sa) / n; lp = min(0.56, w - 2 * MA.FR.FEN[int(d)][0] * w / bay - 0.2); c = tuple(min(255, v + 9) for v in MA.FR.TONS[int(d)])
        e = (h - 5.25) / max(1, round((h - MA.A.RDC) / MA.A.ETAGE)); z0, z1 = 4.3 + 1.05 * e, 4.3 + 3.07 * e
        for k in range(n + 1) if lp >= 0.22 else ():
            s = min(sb - lp / 2 - 0.03, max(sa + lp / 2 + 0.03, sa + k * w)); a, b = s - lp / 2, s + lp / 2
            P.plan([p(a, AV, z0), p(b, AV, z0), p(b, AV, z1 - 0.3), p(a, AV, z1 - 0.3)], c, N); P.plan([p(a - 0.07, AV + 0.05, z1 - 0.3), p(b + 0.07, AV + 0.05, z1 - 0.3), p(b + 0.07, AV + 0.05, z1), p(a - 0.07, AV + 0.05, z1)], c, N, 1.05)
            for q, v, f in ((a, (-t[0], -t[1], 0), 0.95), (b, (t[0], t[1], 0), 0.62)): P.plan([p(q, 0, z0), p(q, AV, z0), p(q, AV, z1), p(q, 0, z1)], c, v, f)
        B.pilastres = getattr(B, 'pilastres', 0) + (n + 1 if lp >= 0.22 else 0)


def terrasse(B, x, y, nx, ny, l, rangs):
    """T624 : la terrasse d'un café du tour, un rang contre la devanture. Tables rondes cuites, chacune avec son solide ; les chaises sont
    des copies du modèle `chaise`, de vrais sièges (siege.ts), dos au mur et face à la rue, posées seulement si leur devant est libre
    (T301), puis gardé libre. Plus de boîte solide autour de la terrasse : on passe entre les tables."""
    R = Repere(B.F, x, y, math.atan2(-ny, -nx), B.solide); h = math.atan2(ny, nx); d = rangs[0]; n = max(2, round((l - 1.4) / 2.3)); faites = 0
    for i in range(n):
        yt = (l - 1.4) * ((i + 0.5) / n - 0.5); R.prisme(-d, yt, 0.03, 0.03, 0.03, 0.72, 3, (40, 42, 44)); R.prisme(-d, yt, 0.1, 0.33, 0.7, 0.76, 6, (206, 200, 188), True)
        a = R.p(-d, yt); B.solide(*a, 0.33, 0.33, 'zone-terrasse', 0.76); B.prendre(*a, 0.33)
        for sy in (-1, 1):
            c = R.p(-d - 0.05, yt + sy * 0.68)
            if B.ok(*c, 0.3) and B.devant(*c, h): B.poser('chaise', *c, h, 0.3, 0.86, 'zone-chaise', ombre=(0.24, 0.24, 0.8, 0.5)); B.degager(*c, h); faites += 1
    B.mobilier.append(['terrasse', round(x + nx * d, 2), round(y + ny * d, 2), 0]); B.chaises = getattr(B, 'chaises', 0) + faites
    print('terrasse (%.1f ; %.1f) : %d tables, %d chaises à devant libre' % (x, y, n, faites))
