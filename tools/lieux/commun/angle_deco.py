"""T631 : immeuble d'angle Art déco (années 1910-1930), pièce de `style.angle_deco` {coin: [x, y] du repère du lieu, haut: corniche en
mètres, rayon: 5 d'office, etages: 6 d'office}. Prend les fronts dont un bout est à moins de `rayon` du coin, et les dessine à la place
de `Maisons` : rez-de-chaussée à refends ouvert à ses commerces sous un bandeau de pierre à filet de bronze, étages en pierre claire à
piles lisses et hautes baies verticales (glaces sombres, allèges de pierre en creux, deux meneaux de bronze d'un seul jet), frise, corniche, attique en
retrait ; à l'angle, une tourelle ronde en encorbellement, vitrée entre quatre pilastres, puis un tambour à jours et un dôme bas de zinc
à épi. Tout en géométrie peinte (`Brouillon.V`), sans pièce d'atlas ; ni nom, ni enseigne, ni monogramme. Dessiné de mémoire, sans photo.
Les dessus (terrasse, toit) ne sont pas dessinés : aucune caméra du jeu ne passe au-dessus de la corniche."""
import math

from facades import H_VIT, trous

PI, PI_C, PI_F = (228, 219, 200), (240, 233, 216), (204, 194, 174)                # pierre claire, ses filets, ses creux
BRONZE, BRONZE_C = (66, 56, 44), (112, 96, 70)
VERRES = ((66, 80, 96), (76, 92, 108), (88, 104, 120), (100, 118, 134), (114, 132, 146), (128, 146, 160))    # de bas en haut : le ciel s'y reflète de plus en plus
ZINC = (120, 128, 136)
AV, CREUX, BANDE, PILE, ALLEGE = 0.25, 0.32, 0.30, 0.62, 0.95                     # avancée des étages, creux des baies, avancée du bandeau, demi-pile, allège
R_TOUR, D_TOUR, N_ARC, N_DOME = 2.9, 2.2, 10, 12                                  # tourelle : rayon, recul de son axe derrière les deux fronts, pans de l'arc, pans du dôme
H_ATT, RET_ATT = 2.5, 0.6


def _unit(v): l = math.hypot(*v); return (v[0] / l, v[1] / l)


def _chaine(murs):
    """Les murs pris, bout à bout (chacun va dans le sens de `Brouillon.G_`, la rue à droite)."""
    suit = lambda a, b: math.dist(a[2:4], b[:2]) < 2.5
    r = [next(m for m in murs if not any(suit(o, m) for o in murs if o is not m))]
    while len(r) < len(murs): r.append(next(m for m in murs if m not in r and suit(r[-1], m)))
    return r


def _anneau(V, c0, ang, r0, za, r1, zb, c, k=1.0, dz=0.0, sauf=()):
    """Bande entre deux cercles (r0, za) et (r1, zb) autour de `c0`, un pan par pas de `ang` ; `c` : couleur, ou fonction du pan."""
    P = lambda r, z, a: (c0[0] + r * math.cos(a), c0[1] + r * math.sin(a), z)
    for j, (a, b) in enumerate(zip(ang, ang[1:])):
        if j in sauf: continue
        m = (a + b) / 2; V.plan([P(r0, za, a), P(r0, za, b), P(r1, zb, b), P(r1, zb, a)], c(j) if callable(c) else c, (math.cos(m), math.sin(m), dz), k)


def _pan(V, P, n, t, s0, L, att, z1, zf, zc, H, ne):
    """Étages d'un front, de `s0` (la tourelle) à `L` (le bout) : piles, baies, frise, corniche, attique, retour au bout."""
    N, T, mT = (n[0], n[1], 0), (t[0], t[1], 0), (-t[0], -t[1], 0); g = AV - CREUX; nb = max(1, round((L - s0) / 3.2)); w = (L - s0) / nb; e = (zf - z1) / ne
    q = lambda a, b, za, zb, pr, c, k=1.0: V.plan([P(a, pr, za), P(b, pr, za), P(b, pr, zb), P(a, pr, zb)], c, N, k)
    for b in range(nb + 1):
        s = s0 + b * w; a, c = max(s0, s - PILE), min(L, s + PILE); q(a, c, z1, zf, AV, PI)
        if b > 0: V.plan([P(a, g, z1), P(a, AV, z1), P(a, AV, zf), P(a, g, zf)], PI_F, mT, 0.8)
        if b < nb: V.plan([P(c, g, z1), P(c, AV, z1), P(c, AV, zf), P(c, g, zf)], PI_F, T, 0.8)
    for b in range(nb):
        a, c = s0 + b * w + PILE, s0 + (b + 1) * w - PILE
        for k in range(ne): za = z1 + k * e; q(a, c, za, za + ALLEGE, g, PI_F, 0.92); q(a, c, za + ALLEGE, za + e, g, VERRES[min(k, 5)])
        for m in (1, 2): x = a + (c - a) * m / 3; q(x - 0.045, x + 0.045, z1, zf, g + 0.04, BRONZE_C)
        V.plan([P(a, g, zf), P(c, g, zf), P(c, AV, zf), P(a, AV, zf)], PI_F, (0, 0, -1), 0.7)
        x = s0 + (b + 0.5) * w
        if x - 0.7 > att: q(x - 0.7, x + 0.7, H + 0.55, H + 1.95, 0.02 - RET_ATT, VERRES[4])
    q(s0, L, zf, zc, AV, PI_C); V.plan([P(s0, AV, zc), P(L, AV, zc), P(L, AV + 0.45, zc), P(s0, AV + 0.45, zc)], PI_F, (0, 0, -1), 0.7); q(s0, L, zc, H, AV + 0.45, PI_C)
    q(att, L, H, H + H_ATT, -RET_ATT, PI); q(att, L, H + H_ATT, H + H_ATT + 0.22, 0.1 - RET_ATT, PI_C)
    V.plan([P(s0, g, z1), P(L, g, z1), P(L, BANDE, z1), P(s0, BANDE, z1)], PI_C, (0, 0, 1))
    for pts, c in (([P(L, -0.75, z1), P(L, AV, z1), P(L, AV, zc), P(L, -0.75, zc)], PI), ([P(L, -0.75, zc), P(L, AV + 0.45, zc), P(L, AV + 0.45, H), P(L, -0.75, H)], PI_C), ([P(L, -3.0, H), P(L, 0.1 - RET_ATT, H), P(L, 0.1 - RET_ATT, H + H_ATT + 0.22), P(L, -3.0, H + H_ATT + 0.22)], PI_F)): V.plan(pts, c, T, 0.85)


def batir(B, G, graine):
    """Dessine l'immeuble ; rend les rangs de `G` qu'il a pris, que le brouillon ne dessine plus."""
    st = B.st['angle_deco']; coin, H, ne = st['coin'], st['haut'], st.get('etages', 6); V = B.V; n0 = len(V.idx)
    pris = [i for i, g in enumerate(G) if g[6] == 'N' and min(math.dist(coin, g[:2]), math.dist(coin, g[2:4])) < st.get('rayon', 5.0)]
    rangs = {tuple(G[i][:6]): i for i in pris}; murs = _chaine(list(rangs)); rangs = [rangs[m] for m in murs]; leves = list(murs); k = min(range(len(murs) - 1), key=lambda k: math.dist(coin, [(murs[k][2] + murs[k + 1][0]) / 2, (murs[k][3] + murs[k + 1][1]) / 2]))
    # --- rez-de-chaussée : chaque mur à refends, ouvert à ses commerces ; le coin arrondi du relevé en arête vive
    a, b = murs[k][2:4], murs[k + 1][:2]
    if math.dist(a, b) > 0.6:                                                     # les deux murs prolongés jusqu'à leur rencontre : l'aire passe à 0,5 m de l'arête, pas à 1,4 m d'un pan en retrait
        m, o = murs[k], murs[k + 1]; u, v = (m[2] - m[0], m[3] - m[1]), (o[2] - o[0], o[3] - o[1]); f = ((o[0] - m[2]) * v[1] - (o[1] - m[3]) * v[0]) / (u[0] * v[1] - u[1] * v[0]); x = (m[2] + u[0] * f, m[3] + u[1] * f)
        murs[k], murs[k + 1] = (*m[:2], *x, *m[4:6]), (*x, *o[2:4], *o[4:6])
    for g in murs:
        L = math.dist(g[:2], g[2:4]); vit = sorted(v for c in B.commerces for v in c.sur(*g)); mur = B.FA.refends(*g)
        if vit:
            [c.poser(g, None, mur) for c in B.commerces]; [mur(u, v, 0.0, H_VIT) for u, v in trous([(u, v, H_VIT, c) for u, v, c in vit], L)]; B.profonds.append(g)
        else: mur(0.0, L, 0.0, H_VIT)
        B.murs_sol.append(g); j = murs.index(g); B.rangees.append((*leves[j], graine[rangs[j]], [(0.0, math.dist(leves[j][:2], leves[j][2:4]), H, 0)], 3.4))      # `rangees.json` : les essais et les voisins y lisent les murs, tels que le relevé les donne (le rang garde son numéro)
    # --- bandeau au-dessus des commerces, d'un seul jet autour de l'angle (onglets)
    z1 = B.st.get('rdc', 5.6) + 0.35; zf, zc = H - 1.5, H - 0.55; pts = [murs[0][:2]]; nors = [m[4:6] for m in murs]
    for m, o in zip(murs, murs[1:]): pts.append(((m[2] + o[0]) / 2, (m[3] + o[1]) / 2))
    pts.append(murs[-1][2:4]); dehors = [(pts[0][0] + nors[0][0] * BANDE, pts[0][1] + nors[0][1] * BANDE)]
    for i in range(1, len(pts) - 1): u, v = nors[i - 1], nors[i]; f = BANDE / (1 + u[0] * v[0] + u[1] * v[1]); dehors.append((pts[i][0] + (u[0] + v[0]) * f, pts[i][1] + (u[1] + v[1]) * f))
    dehors.append((pts[-1][0] + nors[-1][0] * BANDE, pts[-1][1] + nors[-1][1] * BANDE))
    for i, n in enumerate(nors):
        p, q, P_, Q_ = pts[i], pts[i + 1], dehors[i], dehors[i + 1]; N = (n[0], n[1], 0)
        V.plan([(*P_, H_VIT), (*Q_, H_VIT), (*Q_, H_VIT + 0.14), (*P_, H_VIT + 0.14)], BRONZE, N); V.plan([(*P_, H_VIT + 0.14), (*Q_, H_VIT + 0.14), (*Q_, z1), (*P_, z1)], PI_C, N)
        V.plan([(*p, H_VIT), (*q, H_VIT), (*Q_, H_VIT), (*P_, H_VIT)], PI_F, (0, 0, -1), 0.7)
    for i, s in ((0, -1), (-1, 1)): t = _unit((pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])) if i == 0 else _unit((pts[-1][0] - pts[-2][0], pts[-1][1] - pts[-2][1])); V.plan([(*pts[i], H_VIT), (*dehors[i], H_VIT), (*dehors[i], z1), (*pts[i], z1)], PI_C, (t[0] * s, t[1] * s, 0), 0.85)
    # --- les deux fronts des étages, de part et d'autre de la tourelle : `t` s'éloigne de l'angle
    fa, na_, fc, nc_ = murs[0][:2], murs[max(0, k - 1)][2:4], murs[-1][2:4], murs[k + 1][:2]
    ta, tc = _unit((fa[0] - na_[0], fa[1] - na_[1])), _unit((fc[0] - nc_[0], fc[1] - nc_[1])); droit = lambda t, n: (t[1], -t[0]) if t[1] * n[0] - t[0] * n[1] > 0 else (-t[1], t[0])
    na, nc = droit(ta, murs[0][4:6]), droit(tc, murs[-1][4:6]); d = ta[0] * tc[1] - ta[1] * tc[0]; u = ((nc_[0] - na_[0]) * tc[1] - (nc_[1] - na_[1]) * tc[0]) / d; X = (na_[0] + ta[0] * u, na_[1] + ta[1] * u)
    demi = math.acos(max(-1.0, min(1.0, na[0] * nc[0] + na[1] * nc[1]))) / 2; bis = _unit((-na[0] - nc[0], -na[1] - nc[1])); c0 = (X[0] + bis[0] * D_TOUR / math.cos(demi), X[1] + bis[1] * D_TOUR / math.cos(demi))
    corde = math.sqrt(R_TOUR ** 2 - (D_TOUR + AV) ** 2); s0 = D_TOUR * math.tan(demi) + corde; att = D_TOUR * math.tan(demi) + math.sqrt(R_TOUR ** 2 - (D_TOUR - RET_ATT) ** 2)
    for o, t, n, far in ((X, ta, na, fa), (X, tc, nc, fc)):
        L = (far[0] - o[0]) * t[0] + (far[1] - o[1]) * t[1]; _pan(V, lambda s, pr, z, o=o, t=t, n=n: (o[0] + t[0] * s + n[0] * pr, o[1] + t[1] * s + n[1] * pr, z), n, t, s0, L, att, z1, zf, zc, H, ne)
    # --- tourelle : encorbellement, fût vitré entre pilastres, corniche ; tambour et dôme sur tout le tour
    psi = math.atan2(corde, D_TOUR + AV); aa, ac = math.atan2(na[1], na[0]), math.atan2(nc[1], nc[0]); delta = math.atan2(math.sin(ac - aa), math.cos(ac - aa)); sg = 1 if delta > 0 else -1
    ang = [aa - sg * psi + sg * (abs(delta) + 2 * psi) * j / N_ARC for j in range(N_ARC + 1)]
    if sg < 0: ang = ang[::-1]
    pil = {j for j in range(N_ARC) if j % 3 == 0}; baies = set(range(N_ARC)) - pil; e = (zf - z1) / ne
    _anneau(V, c0, ang, D_TOUR + BANDE, z1, R_TOUR, z1 + ALLEGE, PI_C, 0.9, -0.6); _anneau(V, c0, ang, R_TOUR, z1 + ALLEGE, R_TOUR, zf, PI, sauf=baies)
    for j in range(ne):
        za = z1 + j * e
        if j: _anneau(V, c0, ang, R_TOUR, za, R_TOUR, za + ALLEGE, PI_F, 0.92, sauf=pil)
        _anneau(V, c0, ang, R_TOUR, za + ALLEGE, R_TOUR, za + e, VERRES[min(j, 5)], sauf=pil)
    _anneau(V, c0, ang, R_TOUR, zf, R_TOUR, zc, PI_C); _anneau(V, c0, ang, R_TOUR, zc, R_TOUR + 0.45, zc, PI_F, 0.7, -1.0); _anneau(V, c0, ang, R_TOUR + 0.45, zc, R_TOUR + 0.45, H, PI_C)
    tour = [2 * math.pi * j / N_DOME for j in range(N_DOME + 1)]; rd = R_TOUR - 0.1; jours = {j for j in range(N_DOME) if j % 2}
    _anneau(V, c0, tour, rd, H, rd, H + 3.0, PI, sauf=jours)
    for za, zb, c in ((0.0, 1.0, PI), (1.0, 2.5, VERRES[5]), (2.5, 3.0, PI)): _anneau(V, c0, tour, rd, H + za, rd, H + zb, c, sauf=set(range(N_DOME)) - jours)
    _anneau(V, c0, tour, rd, H + 3.0, rd + 0.28, H + 3.2, PI_F, 0.75, -0.6); _anneau(V, c0, tour, rd + 0.28, H + 3.2, rd + 0.28, H + 3.45, PI_C)
    profil = [(rd + 0.28, H + 3.45), (rd - 0.3, H + 4.25), (rd * 0.62, H + 5.05), (rd * 0.24, H + 5.5)]
    for (r0, za), (r1, zb) in zip(profil, profil[1:]): _anneau(V, c0, tour, r0, za, r1, zb, ZINC, dz=(r0 - r1) / (zb - za))
    r0, za = profil[-1]
    for a, b in zip(tour, tour[1:]): V.plan([(c0[0] + r0 * math.cos(a), c0[1] + r0 * math.sin(a), za), (c0[0] + r0 * math.cos(b), c0[1] + r0 * math.sin(b), za), (*c0, za + 0.12)], ZINC, (0, 0, 1))
    for a in (0.0, math.pi / 2, math.pi, 3 * math.pi / 2): V.plan([(c0[0] + 0.14 * math.cos(a), c0[1] + 0.14 * math.sin(a), za + 0.05), (c0[0] + 0.14 * math.cos(a + math.pi / 2), c0[1] + 0.14 * math.sin(a + math.pi / 2), za + 0.05), (*c0, za + 1.5)], BRONZE_C, (math.cos(a + math.pi / 4), math.sin(a + math.pi / 4), 0.1))
    print('angle_deco : %d triangles, %d murs pris, tourelle en (%.1f, %.1f), fronts de %.1f m' % ((len(V.idx) - n0) // 3, len(pris), *c0, s0))
    return set(pris)
