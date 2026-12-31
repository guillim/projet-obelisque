"""Gare du Nord vue de la rue de Maubeuge (T656, `maubeuge4`), d'après les photos Panoramax de juin 2020 (`docs/details-maubeuge-nord.md`) :
aile de pierre à arcades (`arcades`), aile à piliers colossaux sous attique (`colonnade`), pavillon à fronton percé d'un grand cintre
vitré (`pignon`), halle à trois nefs sous verrière (`halle`, `ecran`), mur-pont à deux arches qui porte le nom de la gare (`passerelle`),
grille de fer de la cour des taxis (`grille`). Tout en relief sur `vcFlat` (`facade_trame.Front`) ; ni marque, ni œuvre."""
import math

from facade_trame import CIEL, STORE, Front, mele, ton

PIERRE, CLAIRE, SOMBRE, JOINT = (222, 211, 186), (234, 225, 203), (196, 184, 158), (158, 146, 122)
VERRE, FER, BOIS, ZINC, VERRIERE, FONTE, BRONZE = (92, 108, 122), (44, 46, 48), (164, 170, 158), (143, 151, 158), (158, 178, 190), (168, 176, 172), (62, 52, 40)
# carreaux d'une salle qu'on devine, et ciel pâle renvoyé par le haut d'une glace
SALLE, REFLET = (56, 57, 58), (120, 136, 150)
POLICE = {'G': '01110 10001 10000 10111 10001 10001 01110', 'A': '01110 10001 10001 11111 10001 10001 10001', 'R': '11110 10001 10001 11110 10100 10010 10001', 'E': '11111 10000 10000 11110 10000 10000 11111',
          'D': '11110 10001 10001 10001 10001 10001 11110', 'U': '10001 10001 10001 10001 10001 10001 01110', 'N': '10001 11001 10101 10011 10001 10001 10001', 'O': '01110 10001 10001 10001 10001 10001 01110'}


def lettres(Fr, texte, sm, z, haut, c, av=0.03):
    """Le nom gravé, centré sur `sm` : capitales de `haut` mètres en pavés de 1/7 de haut."""
    px = haut / 7; s = sm - (len(texte) * 6 - 1) * px / 2
    for ch in texte:
        for i, rang in enumerate(POLICE[ch].split() if ch != ' ' else ()):
            j = 0
            while j < 5:
                k = j
                while k < 5 and rang[k] == '1': k += 1
                if k > j: Fr.rect(s + j * px, s + k * px, z + (6 - i) * px, z + (7 - i) * px, av, c)
                j = max(k, j + 1)
        s += 6 * px


def vitrail(Fr, sa, sb, zb, zt, av, cintre=True, bois=BOIS):
    """Menuiserie d'une baie : glace, deux montants, imposte, et l'éventail à trois rayons d'un cintre."""
    w = sb - sa; sm, r = (sa + sb) / 2, w / 2; P = Fr.p
    # T710, suites (B1024) : à l'ombre, une glace d'une seule teinte lisait bleu nuit ; le ciel est dans l'imposte, la salle derrière les carreaux du bas, aucun n'a le ton de son voisin
    zm, bords = (zb + zt) / 2, (sa, sa + w / 3, sb - w / 3, sb)
    for i in range(3):
        for z0, z1, c in ((zb, zm, SALLE), (zm, zt, REFLET)): Fr.rect(bords[i], bords[i + 1], z0, z1, av, ton(c, 0.86 + 0.09 * ((i * 2 + int(sa * 3) + int(z0)) % 4)))
    Fr.rect(sa, sb, zb, zb + 0.8, av + 0.02, ton(bois, 0.8)); Fr.rect(sa, sb, (zb + zt) / 2 - 0.04, (zb + zt) / 2 + 0.04, av + 0.04, bois)
    for s in (sa + w / 3, sb - w / 3): Fr.rect(s - 0.055, s + 0.055, zb, zt, av + 0.04, bois)
    Fr.rect(sa, sb, zt - 0.07, zt + 0.07, av + 0.05, bois)
    if cintre:
        Fr.F.plan(Fr.arc(sm, zt, r, av), ton(REFLET, 1.12), Fr.N)
        for i in (2, 4, 6): c, s = math.cos(math.pi * i / 8), math.sin(math.pi * i / 8); Fr.F.plan([P(sm - 0.035 * s, av + 0.04, zt + 0.035 * c), P(sm + r * c - 0.035 * s, av + 0.04, zt + r * s + 0.035 * c), P(sm + r * c + 0.035 * s, av + 0.04, zt + r * s - 0.035 * c), P(sm + 0.035 * s, av + 0.04, zt - 0.035 * c)], bois, Fr.N)


def refends(Fr, s0, s1, z0, z1, av=0.02, pas=0.6):
    z = z0
    while z < z1: Fr.rect(s0, s1, z - 0.02, z + 0.02, av, JOINT); z += pas


def arcade(Fr, B, z1, s0, s1, av=0.0, prof=0.5):
    """Les baies cintrées `B` déjà percées (`Front.mur`) dans le mur de `s0` à `s1` : voussure, menuiserie, archivolte, clef, refends des
    trumeaux jusqu'à `z1`."""
    for a, b, zb, zt, _ in B:
        sm, r = (a + b) / 2, (b - a) / 2; Fr.creux(a, b, zb, zt, prof, ton(PIERRE, 0.93), cintre=True, av=av); vitrail(Fr, a, b, zb, zt, av - prof)
        Fr.anneau(sm, zt, r, r + 0.3, av + 0.05, CLAIRE); Fr.saillie(sm - 0.2, sm + 0.2, zt + r - 0.05, zt + r + 0.5, av + 0.13, CLAIRE, 'gdb', de=av)
    bords = [s0] + [x for a, b, *_ in B for x in (a, b)] + [s1]
    for x0, x1 in zip(bords[::2], bords[1::2]): refends(Fr, x0, x1, B[0][2] + 0.5, z1, av + 0.02)


def nu(Fr, sa, sb, h):
    """Un bout de mur trop court pour une arcade : socle, pierre nue, corniche."""
    Fr.saillie(sa, sb, 0.0, 0.75, 0.08, SOMBRE, 'h'); Fr.rect(sa, sb, 0.75, h - 0.55, 0.0, PIERRE); Fr.saillie(sa, sb, h - 0.55, h, 0.38, CLAIRE)


def arcades(Fr, sa, sb, h, rdc, pas=5.2, ouv=3.3, etages=2):
    """Aile de pierre : socle, rez-de-chaussée à refends percé d'arcades vitrées, bandeau, `etages` rangs de croisées en creux, corniche."""
    l = sb - sa; nb = max(1, round(l / pas)); w = l / nb; r = min(ouv, w - 1.3) / 2; zt = rdc - 1.0 - r; hc = h - 1.0
    Fr.saillie(sa, sb, 0.0, 0.75, 0.08, SOMBRE, 'h')
    B = [(sa + (j + 0.5) * w - r, sa + (j + 0.5) * w + r, 0.75, zt, True) for j in range(nb)]
    Fr.mur(0.75, rdc - 0.4, B, PIERRE, s0=sa, s1=sb); arcade(Fr, B, zt + r * 0.7, sa, sb); Fr.saillie(sa, sb, rdc - 0.4, rdc, 0.2, CLAIRE)
    if etages:
        e = (hc - rdc) / etages; lf = 1.35
        for k in range(etages):
            z0 = rdc + k * e; za, zb = z0 + 0.85, z0 + e - 0.7; S = [sa + (j + 0.5 + d) * w for j in range(nb) for d in (-0.23, 0.23)]
            Fr.rect(sa, sb, z0, za, 0.0, PIERRE); Fr.rect(sa, sb, zb, z0 + e, 0.0, PIERRE)
            for i, s in enumerate(S):
                Fr.rect(sa if i == 0 else S[i - 1] + lf / 2, s - lf / 2, za, zb, 0.0, PIERRE); Fr.creux(s - lf / 2, s + lf / 2, za, zb, 0.22, ton(PIERRE, 0.92), ton(SALLE, 0.85 + 0.3 * ((i * 7 + k * 3) % 5) / 5), appui=False)
                m_ = zb - (zb - za) * (0.3 + 0.12 * ((i * 5 + k * 2) % 4)); Fr.rect(s - lf / 2, s + lf / 2, m_, zb, -0.205, STORE if (i * 3 + k * 5) % 7 == 0 else ton(REFLET, 0.9 + 0.08 * ((i + k) % 3)))
                Fr.rect(s - 0.03, s + 0.03, za, zb, -0.19, CLAIRE)
            Fr.rect(S[-1] + lf / 2, sb, za, zb, 0.0, PIERRE)
            if k: Fr.saillie(sa, sb, z0 - 0.1, z0 + 0.1, 0.08, CLAIRE)
    else: Fr.rect(sa, sb, rdc, hc, 0.0, PIERRE)
    Fr.saillie(sa, sb, hc, hc + 0.45, 0.15, CLAIRE, 'b'); Fr.saillie(sa, sb, hc + 0.45, h - 0.25, 0.38, CLAIRE, 'b'); Fr.saillie(sa, sb, h - 0.25, h, 0.55, CLAIRE)
    return nb


def colonnade(Fr, sa, sb, h, pas=3.7, pr=1.3):
    """Aile à piliers colossaux : stylobate, piliers devant un mur à l'ombre percé de deux rangs de baies, entablement, attique à petites
    fenêtres carrées (photo de juin 2020, depuis le carrefour Ambroise-Paré)."""
    l = sb - sa; nb = max(2, round(l / pas)); w = l / nb; ze, zo = h - 4.6, h - 3.0; fond = ton(PIERRE, 0.6)
    Fr.saillie(sa, sb, 0.0, 0.45, 0.25, SOMBRE, 'h'); Fr.rect(sa, sb, 0.45, ze, -pr, fond); Fr.cotes(sa, sb, 0.45, ze, -pr, 0.0, fond, 'hb', True)
    for j in range(nb):
        s = sa + (j + 0.5) * w
        for z0, z1 in ((1.3, 4.7), (5.7, ze - 0.9)): Fr.rect(s - 0.8, s + 0.8, z0, z1, -pr + 0.04, ton(VERRE, 0.7)); Fr.rect(s - 0.03, s + 0.03, z0, z1, -pr + 0.07, BOIS)
    for j in range(nb + 1):
        s = min(sb - 0.55, max(sa + 0.55, sa + j * w)); Fr.rect(s - 0.55, s + 0.55, 0.45, ze, 0.0, PIERRE); Fr.cotes(s - 0.55, s + 0.55, 0.45, ze, -pr, 0.0, PIERRE, 'gd')
        Fr.saillie(s - 0.65, s + 0.65, ze - 0.4, ze, 0.1, CLAIRE, 'gdb'); Fr.saillie(s - 0.65, s + 0.65, 0.45, 1.0, 0.1, CLAIRE, 'gdh')
    Fr.rect(sa, sb, ze, zo - 0.5, 0.0, PIERRE); Fr.saillie(sa, sb, ze + 0.5, ze + 0.64, 0.08, CLAIRE); Fr.rect(sa, sb, zo - 0.5, zo, 0.5, CLAIRE); Fr.cotes(sa, sb, zo - 0.5, zo, -0.15, 0.5, CLAIRE, 'hb')
    B = [(sa + (j + 0.5) * w - 0.6, sa + (j + 0.5) * w + 0.6, zo + 0.8, zo + 2.0, False) for j in range(nb)]
    Fr.mur(zo, h - 0.3, B, PIERRE, av=-0.15, s0=sa, s1=sb)
    for a, b, z0, z1, _ in B: Fr.creux(a, b, z0, z1, 0.2, ton(PIERRE, 0.9), ton(VERRE, 0.8), av=-0.15, appui=False)
    Fr.rect(sa, sb, h - 0.3, h, 0.1, CLAIRE); Fr.cotes(sa, sb, h - 0.3, h, -0.15, 0.1, CLAIRE, 'hb')
    return nb


def pignon(Fr, sm, hw, h, av=1.2):
    """Pavillon en avant-corps : trois arcades au sol, bandeau, grand cintre vitré à deux meneaux de pierre et rayons de fer, pilastres
    d'angle, fronton, trois amortissements. Corniche à h + 2 ; faîte un tiers de la demi-largeur plus haut."""
    P, N, F = Fr.p, Fr.N, Fr.F; a, b = sm - hw, sm + hw; hc = h + 2.0; faite = hc + 0.6 + hw * 0.36; R = hw * 0.6; zs = hc - 1.3 - R; zb = min(7.2, zs - 0.6); fd = av - 0.7
    Fr.cotes(a, b, 0.0, hc + 0.6, -9.0, av, PIERRE, 'gd')
    Fr.rect(a, b, 0.0, 0.8, av + 0.1, SOMBRE); Fr.cotes(a, b, 0.0, 0.8, av, av + 0.1, SOMBRE, 'h')
    r2 = min(1.75, hw * 0.16); zt2 = zb - 1.5 - r2; B = [(sm + d * hw * 0.5 - r2, sm + d * hw * 0.5 + r2, 0.8, zt2, True) for d in (-1, 0, 1)]
    Fr.mur(0.8, zb - 0.4, B, PIERRE, av=av, s0=a, s1=b); arcade(Fr, B, zt2 + r2 * 0.7, a + 1.5, b - 1.5, av)
    Fr.rect(a, b, zb - 0.4, zb, av + 0.18, CLAIRE); Fr.cotes(a, b, zb - 0.4, zb, av, av + 0.18, CLAIRE, 'hb')
    # --- le grand cintre : mur percé, voussure, éventail de verre, meneaux, rayons et cerce, appui, archivolte et clef
    Fr.mur(zb, hc, [(sm - R, sm + R, zs, zs, True)], PIERRE, av=av, s0=a, s1=b); Fr.creux(sm - R, sm + R, zs, zs, 0.7, ton(PIERRE, 0.92), cintre=True, av=av, appui=False)
    A = Fr.arc(sm, zs, R, fd, 12)
    for i in range(12): F.plan([P(sm, fd, zs), A[i], A[i + 1]], mele(ton(VERRE, 0.9), CIEL, 0.12 + 0.3 * math.sin(math.pi * (i + 0.5) / 12)), N)
    for i in range(1, 12): c, s = math.cos(math.pi * i / 12), math.sin(math.pi * i / 12); F.plan([P(sm - 0.05 * s, fd + 0.04, zs + 0.05 * c), P(sm + R * c - 0.05 * s, fd + 0.04, zs + R * s + 0.05 * c), P(sm + R * c + 0.05 * s, fd + 0.04, zs + R * s - 0.05 * c), P(sm + 0.05 * s, fd + 0.04, zs - 0.05 * c)], FONTE, N)
    Fr.anneau(sm, zs, R * 0.52, R * 0.52 + 0.1, fd + 0.05, FONTE, 12)
    for s in (sm - R * 0.36, sm + R * 0.36): Fr.rect(s - 0.3, s + 0.3, zs, zs + R * 0.93, fd + 0.12, PIERRE)
    Fr.rect(sm - R, sm + R, zs, zs + 0.3, fd + 0.16, PIERRE); Fr.anneau(sm, zs, R, R + 0.55, av + 0.1, CLAIRE, 12); Fr.saillie(sm - 0.4, sm + 0.4, zs + R - 0.1, zs + R + 0.95, av + 0.24, CLAIRE, 'gdb', de=av)
    for s0, s1 in ((a, a + 1.5), (b - 1.5, b)): Fr.rect(s0, s1, 0.8, hc, av + 0.2, PIERRE); Fr.cotes(s0, s1, 0.8, hc, av, av + 0.2, PIERRE, 'gd')
    # --- corniche, fronton à rampants, toit, amortissements
    Fr.rect(a - 0.3, b + 0.3, hc, hc + 0.6, av + 0.6, CLAIRE); Fr.cotes(a - 0.3, b + 0.3, hc, hc + 0.6, av, av + 0.6, CLAIRE, 'gdhb')
    F.plan([P(a, av + 0.1, hc + 0.6), P(b, av + 0.1, hc + 0.6), P(sm, av + 0.1, faite)], PIERRE, N)
    for s0 in (a - 0.3, b + 0.3):
        z0, z1 = hc + 0.6, faite + 0.25
        F.plan([P(s0, av + 0.6, z0), P(sm, av + 0.6, z1), P(sm, av + 0.6, z1 + 0.55), P(s0, av + 0.6, z0 + 0.55)], CLAIRE, N); F.plan([P(s0, av + 0.1, z0), P(sm, av + 0.1, z1), P(sm, av + 0.6, z1), P(s0, av + 0.6, z0)], CLAIRE, (0, 0, -1), 0.7)
        F.plan([P(s0, av + 0.6, z0 + 0.55), P(sm, av + 0.6, z1 + 0.55), P(sm, -9.0, z1 + 0.55), P(s0, -9.0, z0 + 0.55)], ZINC, (0, 0, 1))
    for s, z in ((a + 0.5, hc + 1.15), (b - 0.5, hc + 1.15), (sm, faite + 0.8)):
        x, y, _ = P(s, av - 0.1, 0); F.prisme(x, y, 0.5, 0.4, z, z + 0.7, 6, CLAIRE); F.prisme(x, y, 0.28, 0.55, z + 0.7, z + 1.6, 6, CLAIRE); F.prisme(x, y, 0.55, 0.0, z + 1.6, z + 2.4, 6, CLAIRE)


def ecran(Fr, sa, sb, h):
    """Bout de la halle côté voies : ouvert et sombre sous une poutre de fer, rideau de verre à montants au-dessus."""
    zo = min(7.0, h * 0.45); l = sb - sa; n = max(1, round(l / 9.0))
    Fr.rect(sa, sb, 0.0, zo, -0.6, (46, 48, 52)); Fr.cotes(sa, sb, 0.0, zo, -0.6, 0.0, (60, 60, 62), 'h', True); Fr.saillie(sa, sb, zo, zo + 0.7, 0.05, FER); Fr.rect(sa, sb, zo + 0.7, h, 0.0, ton(VERRIERE, 0.82))
    for j in range(n + 1): s = min(sb - 0.25, max(sa + 0.25, sa + j * l / n)); Fr.saillie(s - 0.25, s + 0.25, 0.0, zo, 0.0, FONTE, 'gd', de=-0.6)
    for j in range(1, round(l / 3.3)): s = sa + j * l / round(l / 3.3); Fr.rect(s - 0.05, s + 0.05, zo + 0.7, h, 0.04, FER)
    Fr.rect(sa, sb, (zo + 0.7 + h) / 2 - 0.06, (zo + 0.7 + h) / 2 + 0.06, 0.04, FER)


def halle(F, c, h):
    """Toits de la halle : une grande nef entre deux bas-côtés, dans le sens du plus long mur ; chaque versant en zinc, verrière à chevrons
    sur les deux tiers, zinc au faîte ; pignons vitrés à montants aux deux bouts. Rend la hauteur du faîte."""
    a, b = max(zip(c, c[1:] + c[:1]), key=lambda s: math.dist(*s)); L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); v = (-u[1], u[0])
    U = [q[0] * u[0] + q[1] * u[1] for q in c]; W = [q[0] * v[0] + q[1] * v[1] for q in c]; u0, u1, w0, w1 = min(U), max(U), min(W), max(W); lw = w1 - w0
    P = lambda s, t, z: (u[0] * s + v[0] * t, u[1] * s + v[1] * t, z)
    for t0, t1, ze, fl, pas in ((w0, w0 + lw * 0.22, h + 0.2, 4.2, 12.0), (w0 + lw * 0.22, w0 + lw * 0.78, h + 4.2, 11.0, 8.0), (w0 + lw * 0.78, w1, h + 0.2, 4.2, 12.0)):
        tm = (t0 + t1) / 2
        for ta in (t0, t1):
            T, Z = (lambda k, ta=ta: ta + (tm - ta) * k), (lambda k: ze + fl * k)
            for k0, k1, col in ((0.0, 0.2, ZINC), (0.2, 0.86, VERRIERE), (0.86, 1.0, ZINC)): F.plan([P(u0, T(k0), Z(k0)), P(u1, T(k0), Z(k0)), P(u1, T(k1), Z(k1)), P(u0, T(k1), Z(k1))], col, (0, 0, 1))
            for i in range(1, int((u1 - u0) / pas)): s = u0 + i * pas; F.plan([P(s - 0.12, T(0.2), Z(0.2) + 0.06), P(s + 0.12, T(0.2), Z(0.2) + 0.06), P(s + 0.12, T(0.86), Z(0.86) + 0.06), P(s - 0.12, T(0.86), Z(0.86) + 0.06)], FER, (0, 0, 1))
            if ze > h + 1: F.plan([P(u0, ta, h), P(u1, ta, h), P(u1, ta, ze), P(u0, ta, ze)], ton(VERRIERE, 0.8), (v[0] * (ta - tm), v[1] * (ta - tm), 0))
        for s, d in ((u0, -1), (u1, 1)):
            vers = (u[0] * d, u[1] * d, 0); F.plan([P(s, t0, h), P(s, t1, h), P(s, t1, ze), P(s, tm, ze + fl), P(s, t0, ze)], ton(VERRIERE, 0.86), vers)
            for i in range(1, int((t1 - t0) / 3.5)): t = t0 + i * 3.5; e = s + d * 0.06; F.plan([P(e, t - 0.06, h), P(e, t + 0.06, h), P(e, t + 0.06, ze + fl * (1 - abs(t - tm) / (tm - t0))), P(e, t - 0.06, ze + fl * (1 - abs(t - tm) / (tm - t0)))], FER, vers)
    return h + 15.2


def passerelle(R, L, w, haut, nom):
    """Mur-pont de pierre en travers de la rue (photos de juin 2020, depuis le nord) : deux arches de plein cintre entre trois piles à
    refends, frise au nom de la gare, corniche et parapet. `R` : repère d'une rive à l'autre ; demi-épaisseur `w`. Rend ses piles [x0, x1]."""
    pc, pm = 0.75, 1.7; ouv = (L - pm - 2 * pc) / 2; r = ouv / 2; zt = 3.3; zf = haut - 1.6; B = [(pc, pc + ouv, 0.0, zt, True), (pc + ouv + pm, L - pc, 0.0, zt, True)]; piles = [(0.0, pc), (pc + ouv, pc + ouv + pm), (L - pc, L)]
    for a, b in (((0.0, -w), (L, -w)), ((L, w), (0.0, w))):
        Fr = Front(R, a, b); Fr.mur(0.0, zf, B, PIERRE)
        for x0, x1, _, _, _ in B: sm = (x0 + x1) / 2; Fr.anneau(sm, zt, r, r + 0.35, 0.06, CLAIRE); Fr.saillie(sm - 0.25, sm + 0.25, zt + r - 0.05, zt + r + 0.6, 0.14, CLAIRE, 'gdb')
        for x0, x1 in piles: refends(Fr, x0, x1, 0.5, zt - 0.2); Fr.saillie(x0, x1, zt - 0.15, zt + 0.15, 0.07, CLAIRE)
        lettres(Fr, nom, L / 2, zt + r + 0.75, min(0.6, zf - zt - r - 0.95), BRONZE)
        Fr.saillie(0.0, L, zf, zf + 0.5, 0.35, CLAIRE); Fr.rect(0.0, L, zf + 0.5, haut, 0.0, PIERRE); Fr.saillie(0.0, L, haut - 0.2, haut, 0.1, CLAIRE)
    for x0, x1, _, _, _ in B:
        sm = (x0 + x1) / 2
        for i in range(8):
            t0, t1, tm = math.pi * i / 8, math.pi * (i + 1) / 8, math.pi * (i + 0.5) / 8; q = lambda t, y: (sm + r * math.cos(t), y, zt + r * math.sin(t))
            R.plan([q(t0, -w), q(t1, -w), q(t1, w), q(t0, w)], PIERRE, (-math.cos(tm), 0, -math.sin(tm)), 0.6 + 0.2 * abs(math.cos(tm)))
        for x, e in ((x0, 1), (x1, -1)): R.plan([(x, -w, 0.0), (x, w, 0.0), (x, w, zt), (x, -w, zt)], PIERRE, (e, 0, 0), 0.78)
    R.plan([(0.0, -w, haut), (L, -w, haut), (L, w, haut), (0.0, w, haut)], ZINC, (0, 0, 1))
    return piles


def grille(R, L, cote, haut=2.5):
    """Grille de fer à lances sur un muret, piles de pierre tous les 9 m environ ; la rue du côté `cote` (+1 : y positifs de `R`)."""
    y = cote * 0.03; n = max(2, round(L / 0.35)); k = max(1, round(L / 9.0))
    R.bloc(0.0, -0.14, L, 0.14, 0.0, 0.5, SOMBRE, 'hsn')
    for z in (0.62, haut - 0.35): R.bloc(0.0, -0.02, L, 0.02, z, z + 0.05, FER, 'hsn')
    for i in range(n):
        x = (i + 0.5) * L / n; R.plan([(x - 0.016, y, 0.5), (x + 0.016, y, 0.5), (x + 0.016, y, haut - 0.05), (x, y, haut + 0.12), (x - 0.016, y, haut - 0.05)], FER, (0, cote, 0))
    for j in range(k + 1): x = L * j / k; R.bloc(x - 0.3, -0.3, x + 0.3, 0.3, 0.0, haut + 0.15, PIERRE, 'snoe'); R.bloc(x - 0.38, -0.38, x + 0.38, 0.38, haut + 0.15, haut + 0.35, CLAIRE, 'hbsnoe')
