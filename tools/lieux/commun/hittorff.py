"""Hôtels des Maréchaux de la place de l'Étoile (T627), montés avec les pièces de l'atlas des façades (`facade_gare.Dessin` : pierre
appareillée, refends, croisées, imposte en éventail, pilastre cannelé, denticules, balustres, ardoise), sans texture ni matière de plus.
T702, étape 2, d'après les photos (docs/details-etoile-photos.md §3) : un front de 20 m a sept travées, 2 + 3 + 2, un front de 40 m en a
quatorze, et l'ordre colossal ne passe qu'entre les groupes et aux angles. Sur la place, tout ce qui se lit depuis l'anneau est en relief :
arcades percées, balcon du groupe du milieu, frontons, pilastres, dés et vases du parapet, une lucarne par travée. Les flancs (1 + 3 + 1)
gardent leurs baies à plat ; le dos, que nul ne voit, est un mur nu. T632 : le mur des étages ne s'ouvre jamais, et la face de la corniche
est en pierre de l'atlas (en aplat, `pignons.degager` la prenait pour un pignon nu et la taillait)."""
import math

import facade_gare as FG
import zones_royale_facades as A
from repere import Repere
from zones_outils import VERS_SOLEIL

# T683 : le ton le moins jaune de l'atlas (221, 214, 199), celui des pièces de `facade_gare` (pilastres, refends). Les tons 3 et 4 ne sont
# pas libres ici : leurs bandes de l'atlas portent ces pièces (`facade_gare.Z0`).
TON = 1
RDC, BANDEAU, ETAGE, CORNICHE, PARAPET = 5.1, 0.35, 14.3, 0.7, 0.5
# le comble : brisis d'ardoise jusqu'à `BRISIS`, en retrait de `RECUL`, terrasson de zinc jusqu'au faîte (un quart de la hauteur, T683) ;
# souche : demi-largeur, épaisseur, hauteur au-dessus du faîte, teinte
PIED, BRISIS, RECUL, FAITE, SOUCHE = 0.12, 18.9, 1.5, 20.0, (0.9, 0.8, 1.5, (182, 170, 156))
ORDRE = 1.3                                                # largeur du trumeau à pilastre, entre deux groupes et aux angles
GROUPES = (2, 3, 2)                                        # travées d'un front de 20 m
FLANC = (0.12, 0.34, 0.5, 0.66, 0.88)                      # les cinq baies d'un flanc, en part de sa longueur
APPUI, NAISSANCE, DEMI = 0.75, 3.5, 0.68                   # arcade du rez-de-chaussée : appui, naissance du cintre, demi-largeur
CREUX, DEVANT = 0.3, -0.05                                 # renfoncement d'une arcade percée ; avancée d'une pièce posée
EVENTAIL = (1.5, 3.0)                                      # la part de la pièce `BAIE` qui peint l'imposte (le haut, sans verre), en mètres d'atlas
NOBLE, SECOND, FRONTON = (6.3, 9.5), (11.15, 13.15), (9.75, 10.6)      # croisées des deux étages, fronton de l'étage noble
SAILLIE, BALCON = 0.5, 0.75                                # saillies de la corniche et du balcon
SOMBRES = (6, 15, 12, 8)                                   # les croisées de l'atlas au verre le plus sombre (un tiers de clair, mesuré) : à hauteur d'œil, un rideau clair renvoie le ciel
LUCARNE, AU_DESSUS = 0.8, 15.35                            # échelle de la lucarne peinte de l'atlas (1,9 × 2,64 m), pied de son devant
TYMPAN = {True: (184, 174, 156), False: (204, 196, 180)}   # sous la pierre claire des rampants : plus soutenu en saillie, au soleil, qu'à plat sur un flanc
TOIT_L, JOUE = (108, 114, 124), (92, 98, 108)              # ardoise d'une lucarne : dessus, joue


def travees(L):
    """Un front de `L` mètres : (centres des travées, centres des trumeaux à pilastre, groupes du milieu [début, fin])."""
    corps = max(1, round(L / 20.0)); suite = GROUPES * corps; no = len(suite) + 1; pas = (L - no * ORDRE) / sum(suite); x = 0.0; B, P, G = [], [], []
    for i, n in enumerate(suite):
        P.append(x + ORDRE / 2); x += ORDRE; B += [x + pas * (k + 0.5) for k in range(n)]
        if i % 3 == 1: G.append((x - 0.1, x + pas * n + 0.1))
        x += pas * n
    return B, P + [L - ORDRE / 2], G


def arc(m): return [(m - DEMI * math.cos(math.pi * k / 6), NAISSANCE + DEMI * math.sin(math.pi * k / 6)) for k in range(7)]


def croisee_basse(D, m, k, d):
    """La croisée d'une arcade : verre sombre sous l'imposte en éventail, peinte et mate (les carreaux du bas de `BAIE` renvoient le ciel)."""
    q, v = FG.croisee(SOMBRES[k % len(SOMBRES)]); D.piece(m - DEMI, m + DEMI, APPUI, NAISSANCE, q, d, v); a, b = FG.BAIE; h = EVENTAIL[1] - EVENTAIL[0]
    D.face(arc(m), [(a + 0.03 + (b - a - 0.06) * (s - m + DEMI) / (2 * DEMI), FG.Z0 + EVENTAIL[0] + 0.03 + (h - 0.06) * (z - NAISSANCE) / DEMI) for s, z in arc(m)], d)


def rez(D, L, B):
    """Le rez-de-chaussée à refends d'un front, ses arcades percées. Deux rangs pleins d'assises (`MI`), qui tombent en face au coin des flancs."""
    R = D.R; r0, r1 = D.refend; MI = (0.016 + RDC) / 2; haut = NAISSANCE + DEMI + 0.12; V = lambda z: r0 + (r1 - r0) * ((z - 0.016) / (MI - 0.016) if z <= MI else (z - MI) / (RDC - MI))
    D.pan(0, L, 0.016, APPUI, (r0, V(APPUI))); D.pan(0, L, haut, RDC, (V(haut), r1)); x = 0.0
    for k, m in enumerate(B + [L + DEMI]):
        D.pan(x, m - DEMI, APPUI, MI, (V(APPUI), r1)); D.pan(x, m - DEMI, MI, haut, (r0, V(haut))); x = m + DEMI
        if m > L: break
        C = arc(m); a, b = m - DEMI, m + DEMI; uv = lambda P: [(s, V(z)) for s, z in P]
        for P in ([(a, haut), *C[3::-1]], [(b, haut), *C[:2:-1]], [(a, haut), C[3], (b, haut)]): D.face(P, uv(P))
        croisee_basse(D, m, k, CREUX); Q = [(a, APPUI), *C, (b, APPUI)]
        for (s, y), (t, z) in zip(Q, Q[1:] + Q[:1]): R.plan([(s, 0, y), (t, 0, z), (t, CREUX, z), (s, CREUX, y)], FG.PIERRE, (m - (s + t) / 2, 0, (APPUI + NAISSANCE) / 2 - (y + z) / 2), 0.9)
        R.plan([(m - 0.13, -0.08, NAISSANCE + DEMI - 0.03), (m + 0.13, -0.08, NAISSANCE + DEMI - 0.03), (m + 0.2, -0.08, RDC - 0.3), (m - 0.2, -0.08, RDC - 0.3)], FG.CLAIR, (0, -1, 0))


def fronton(R, m, l, e):
    """Fronton triangulaire de l'étage noble : rampants clairs, tympan à l'ombre ; en saillie (`e`), sa sous-face et sa joue."""
    z0, z1 = FRONTON; R.plan([(m - l, -e, z0), (m + l, -e, z0), (m, -e, z1)], FG.CLAIR, (0, -1, 0)); R.plan([(m - l * 0.7, -e - 0.02, z0 + 0.12), (m + l * 0.7, -e - 0.02, z0 + 0.12), (m, -e - 0.02, z1 - 0.14)], TYMPAN[e > 0.1], (0, -1, 0))
    if e < 0.1: return
    R.plan([(m - l, -e, z0), (m + l, -e, z0), (m + l, 0, z0), (m - l, 0, z0)], FG.OMBRE, (0, 0, -1)); R.plan([(m - l * 0.9, -0.03, z0 - 0.22), (m + l * 0.9, -0.03, z0 - 0.22), (m + l * 0.9, -0.03, z0), (m - l * 0.9, -0.03, z0)], FG.OMBRE, (0, -1, 0))


def balcon(D, x0, x1, X):
    """Le balcon du groupe du milieu, sur ses consoles (`X`), à balustres de pierre."""
    R, e, z = D.R, BALCON, RDC + BANDEAU; R.bloc(x0, -e, x1, 0, RDC, z, FG.CLAIR, 'bsoe'); D.suite(x0, x1, z, z + 0.85, FG.BALUSTRE, -e + 0.05, (0.0, 1.0)); R.bloc(x0, -e, x1, -e + 0.25, z + 0.85, z + 0.97, FG.CLAIR, 'hs')
    for x, s in ((x0, -1), (x1, 1)): R.plan([(x, -e, z), (x, 0, z), (x, 0, z + 0.97), (x, -e, z + 0.97)], FG.PIERRE, (s, 0, 0))
    for x in X:
        R.plan([(x - 0.16, -e + 0.1, RDC), (x + 0.16, -e + 0.1, RDC), (x + 0.16, 0, RDC - 0.7), (x - 0.16, 0, RDC - 0.7)], FG.CLAIR, (0, -1, -1))
        for s in (-1, 1): R.plan([(x + s * 0.16, 0, RDC - 0.7), (x + s * 0.16, 0, RDC), (x + s * 0.16, -e + 0.1, RDC)], FG.PIERRE, (s, 0, 0))


def facade(FA, a, b, face, graine):
    """Une façade de `a` à `b`, le dehors à droite. `face` : 'f' le front sur la place, 'c' un flanc, 'd' le dos (mur nu). Rend le nombre de
    travées, et pose les siennes sur le comble (`lucarnes`)."""
    L = math.dist(a, b); R = Repere(FA.P, *a, math.atan2(b[1] - a[1], b[0] - a[0])); D = FG.Dessin(FA, R, TON); C = FG.CLAIR; haut = RDC + BANDEAU
    if face == 'd': D.pan(0, L, 0.016, ETAGE + CORNICHE, rang=5.4); return []
    front = face == 'f'; B, P, G = travees(L) if front else ([L * f for f in FLANC], [ORDRE / 2, L - ORDRE / 2], [])
    if front: rez(D, L, B)
    else:
        MI = (0.016 + RDC) / 2; D.pan(0, L, 0.016, MI, D.refend); D.pan(0, L, MI, RDC, D.refend)
        for i, m in enumerate(B): croisee_basse(D, m, i * 3 + graine, DEVANT)
    D.pan(0, L, haut, ETAGE, rang=4.4); milieu = lambda m: any(x0 < m < x1 for x0, x1 in G) if front else 0 < B.index(m) < 4
    for i, m in enumerate(B):
        q, v = FG.croisee((i * 5 + graine) % 17); q2, v2 = FG.croisee((i * 7 + graine + 3) % 17, True)
        for z0, z1, l, q, v in ((NOBLE[0] - 0.55 * (front and milieu(m)), NOBLE[1], 0.58, q, v), (*SECOND, 0.54, q2, v2)):      # chambranle clair, puis la croisée
            R.plan([(m - l - 0.17, DEVANT + 0.02, z0 - 0.1), (m + l + 0.17, DEVANT + 0.02, z0 - 0.1), (m + l + 0.17, DEVANT + 0.02, z1 + 0.17), (m - l - 0.17, DEVANT + 0.02, z1 + 0.17)], C, (0, -1, 0)); D.piece(m - l, m + l, z0, z1, q, DEVANT - 0.02, v)
        if front or milieu(m): fronton(R, m, 0.95, 0.28 if front else 0.08)
        if front and not milieu(m): D.piece(m - 0.75, m + 0.75, haut, NOBLE[0], FG.BALUSTRE, -0.12, (0.0, 1.0))
    # bandeau et corniche : sous-face et face, croisées aux angles avec celles des façades voisines ; l'ombre peinte sous le bandeau, les denticules sous la corniche
    R.bloc(-0.22, -0.22, L + 0.22, 0.05, RDC, haut, C, 'bs')
    R.bloc(-SAILLIE, -SAILLIE, L + SAILLIE, 0.05, ETAGE, ETAGE + CORNICHE, C, 'b'); D.pan(-SAILLIE, L + SAILLIE, ETAGE, ETAGE + CORNICHE, (D.mur[0], D.mur[0] + 0.27), -SAILLIE)
    D.pan(0, L, RDC - 0.35, RDC, D.sombre, -0.03); D.suite(0, L, ETAGE - 0.8, ETAGE, FG.DENTS, -0.12, (1.2, 2.0))
    # le parapet : bas, plein, dans l'alignement du mur ; un dé et son vase au droit de chaque trumeau du front
    z = ETAGE + CORNICHE; D.pan(0.1, L - 0.1, z, z + PARAPET, (D.mur[0], D.mur[0] + 0.3), 0.0)
    for x0, x1 in G: balcon(D, x0, x1, [x0 + 0.2, *[(s + t) / 2 for s, t in zip(B, B[1:]) if x0 < s and t < x1], x1 - 0.2])
    for x in P:                                            # l'ordre colossal
        # les cannelures de l'atlas, très sombres en moyenne (130 contre 169 pour le mur), ne couvrent que le cœur d'un fût de pierre claire
        e, z0, z1 = (0.22, haut + 0.4, ETAGE - 1.25) if front else (0.05, haut, ETAGE - 0.8)
        R.plan([(x - 0.4, -e, z0), (x + 0.4, -e, z0), (x + 0.4, -e, z1), (x - 0.4, -e, z1)], C, (0, -1, 0)); D.piece(x - 0.22, x + 0.22, z0 + 0.3, z1 - 0.15, FG.CANNELE, -e - 0.02)
        if not front: continue
        for s in (-1, 1): R.plan([(x + s * 0.4, -e, haut), (x + s * 0.4, 0, haut), (x + s * 0.4, 0, ETAGE - 0.8), (x + s * 0.4, -e, ETAGE - 0.8)], FG.PIERRE, (s, 0, 0))
        R.bloc(x - 0.5, -e - 0.1, x + 0.5, 0, haut, haut + 0.4, C, 'hs'); R.bloc(x - 0.52, -e - 0.12, x + 0.52, 0, ETAGE - 1.25, ETAGE - 0.8, C, 'bsoe')
        R.bloc(x - 0.34, -0.12, x + 0.34, 0.3, z, z + PARAPET + 0.12, C, 'soe'); R.prisme(x, 0.1, 0.1, 0.27, z + PARAPET + 0.12, z + PARAPET + 0.62, 4, C, rot=0.785); R.prisme(x, 0.1, 0.27, 0.0, z + PARAPET + 0.62, z + PARAPET + 0.95, 4, C, rot=0.785)
    return B


def rentre(K, d):
    """Le polygone convexe `K` rentré de `d` : chaque sommet glisse le long de sa bissectrice."""
    n = len(K); c = (sum(p[0] for p in K) / n, sum(p[1] for p in K) / n); r = []

    def vers_centre(u, w):
        t = (w[0] - u[0], w[1] - u[1]); l = math.hypot(*t); m = (-t[1] / l, t[0] / l)
        return m if m[0] * (c[0] - u[0]) + m[1] * (c[1] - u[1]) > 0 else (-m[0], -m[1])
    for i in range(n):
        p = K[i]; n1, n2 = vers_centre(K[i - 1], p), vers_centre(p, K[(i + 1) % n]); k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]); r.append((p[0] + (n1[0] + n2[0]) * k, p[1] + (n1[1] + n2[1]) * k))
    return r


def lucarne(R, D, m, pente):
    """Une lucarne en relief : son devant est celle que l'atlas peint (pierre, croisée, fronton), joues et toit d'ardoise jusqu'au brisis.
    `pente(z)` : la profondeur du brisis à la hauteur `z`."""
    e = LUCARNE; w, zb, zt, zf = 0.95 * e, AU_DESSUS, AU_DESSUS + 2.06 * e, AU_DESSUS + 2.64 * e; d = PIED + 0.02; cx = (2 + 0.5) * A.TRAVEE; v = A.Z_ARDOISE + 0.14
    P = [(m - w * 0.82, zb), (m + w * 0.82, zb), (m + w * 0.82, zt), (m + w, zt), (m, zf), (m - w, zt), (m - w * 0.82, zt)]; uv = [(cx + (s - m) / e, v + (z - zb) / e) for s, z in P]
    D.face([P[i] for i in (0, 1, 2, 6)], [uv[i] for i in (0, 1, 2, 6)], d); D.face([P[i] for i in (5, 3, 4)], [uv[i] for i in (5, 3, 4)], d - 0.12)
    for s in (-1, 1):
        x = m + s * w * 0.82; R.plan([(x, d, zb), (x, d, zt), (x, pente(zt), zt)], JOUE, (s, 0, 0)); R.plan([(m + s * w, d - 0.12, zt), (m, d - 0.12, zf), (m, pente(zf), zf), (m + s * w, pente(zt), zt)], TOIT_L, (s, 0, 1))


def comble(FA, K, B):
    """Le haut comble d'ardoise (T683). Par côté : le brisis sur l'ardoise nue de l'atlas, prise entre deux de ses lucarnes peintes, un pan par
    travée ; une lucarne en relief dans l'axe de chaque travée (`B`, une liste par côté, T702) ; le terrasson de zinc ; deux souches par flanc."""
    n = len(K); bas, haut, faite = rentre(K, PIED), rentre(K, PIED + RECUL), rentre(K, 5.5); z0, zu, zz = ETAGE + CORNICHE, A.Z_ARDOISE, A.Z_ZINC; NU = (0.5 * A.TRAVEE + 1.05, 1.5 * A.TRAVEE - 0.98)
    for i in range(n):
        a, b, a2, b2, a3, b3 = bas[i], bas[(i + 1) % n], haut[i], haut[(i + 1) % n], faite[i], faite[(i + 1) % n]; l, l2, l3 = math.dist(a, b), math.dist(a2, b2), math.dist(a3, b3); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l)
        m = FA.soleil if t[1] * VERS_SOLEIL[0] - t[0] * VERS_SOLEIL[1] > 0.02 else FA.dos; s2 = [(q[0] - a[0]) * t[0] + (q[1] - a[1]) * t[1] for q in (a2, b2)]
        pb = lambda s: (a[0] + t[0] * s, a[1] + t[1] * s); ph = lambda s: tuple(a2[c] + (b2[c] - a2[c]) * (s - s2[0]) / (s2[1] - s2[0]) for c in (0, 1)); nl = len(B[i]) or max(2, round(l / 4.0))
        for j in range(nl):                                # l'ardoise se lit dans un sens puis dans l'autre : pas de couture d'un pan au suivant
            u0, u1 = l * j / nl, l * (j + 1) / nl; w0, w1 = s2[0] if j == 0 else u0, s2[1] if j == nl - 1 else u1; q0, q1 = NU[::1 if j % 2 else -1]; U = lambda s: q0 + (q1 - q0) * (s - u0) / (u1 - u0)
            m.face([(*pb(u0), z0), (*pb(u1), z0), (*ph(w1), BRISIS), (*ph(w0), BRISIS)], (t[1] * 0.93, -t[0] * 0.93, 0.36), uv=[(U(s) / A.AL, w / A.AH) for s, w in ((u0, zu + 0.03), (u1, zu + 0.03), (w1, zu + A.H_ARDOISE - 0.03), (w0, zu + A.H_ARDOISE - 0.03))])
        m.face([(*a2, BRISIS), (*b2, BRISIS), (*b3, FAITE), (*a3, FAITE)], (t[1] * 0.24, -t[0] * 0.24, 0.97), uv=[(u / A.AL, w / A.AH) for u, w in ((0, zz + 0.03), (l2, zz + 0.03), ((l2 + l3) / 2, zz + A.H_ZINC - 0.03), ((l2 - l3) / 2, zz + A.H_ZINC - 0.03))])
        if B[i]:
            R = Repere(FA.P, *K[i], math.atan2(t[1], t[0])); D = FG.Dessin(FA, R, TON)
            for x in B[i]: lucarne(R, D, x, lambda z: PIED + RECUL * (z - z0) / (BRISIS - z0))
        if i % 2 == 0: continue
        R = Repere(FA.P, *a2, math.atan2(t[1], t[0])); w, e, h, c = SOUCHE
        for x in (l2 * 0.3, l2 * 0.7): R.bloc(x - w, 0.25, x + w, 0.25 + e, BRISIS - 1.3, FAITE + h, c, 'snoe')
