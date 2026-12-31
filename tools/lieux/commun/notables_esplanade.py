"""Édifices notables de l'esplanade des Invalides (T785, étape 3) : deux ambassades, trois hôtels de la rue de Constantine, le commissariat en
contrebas, la terrasse plantée, les postes du sud, l'annexe de l'aérogare et le fond de la rue latérale. Tout est sur le relief à couleurs de sommet
(`facade_trame.Front`) : ni texture, ni matière, ni appel de plus. Proportions lues sur des photos de rue libres, cotes à l'estime (docs/details-esplanade.md)."""
import math

import facade_aerogare as FA
from facade_aerogare import BOIS, ZINC, Mur

# la pierre des hôtels, plus soutenue que celle de la gare : à plat, au soleil, elle pâlissait à côté des façades peintes
PIERRE, PALE, CREUX, JOINT, VERRE, RIDEAU = (205, 194, 168), (222, 213, 192), (178, 167, 142), (122, 111, 91), (66, 78, 90), (204, 198, 184)
FER, VOLET, PERSIENNE, SOMBRE, BLEU_NUIT, VERT = (34, 35, 39), (232, 230, 222), (206, 206, 198), (40, 42, 46), (44, 58, 78), (74, 100, 94)
GRANIT, DALLE, GLACE, MOELLON, BLANC, TERRASSE = (176, 172, 162), (224, 219, 204), (120, 138, 146), (158, 148, 128), (238, 237, 230), (150, 146, 136)
FRANCE, AUTRICHE = ('v', (38, 56, 130), (240, 240, 236), (196, 44, 50)), ('h', (200, 40, 48), (240, 240, 236), (200, 40, 48))
FINLANDE, EUROPE = ('x', (240, 240, 236), (32, 60, 128)), ('e', (28, 58, 140), (240, 204, 60))
# hauteurs des ouvrages bas : la dalle du commissariat, le mur de la terrasse plantée ; leurs garde-corps
DALLE_C, MUR_T, GARDE = 1.3, 1.0, 0.95


def fer(M, s0, s1, z0, z1, av, c=FER, pas=0.16):
    """Garde-corps de fer : sa main courante, puis la lisse basse et les barreaux dans le maillage de détail."""
    M.rect(s0, s1, z1 - 0.06, z1, av, c); M.detail(M.rect, s0, s1, z0 + 0.03, z0 + 0.09, av, c)
    n = max(2, round((s1 - s0) / pas))
    for i in range(n + 1): s = s0 + (s1 - s0) * i / n; M.detail(M.rect, s - 0.014, s + 0.014, z0, z1, av, c)


def baie(M, u, v, zb, zt, prof=0.3, cintre=False, fond=VERRE, cadre=PALE, bois=BOIS, garde=0.0, volets=None, grille=False):
    """Une baie percée : tableaux, vitrage, menuiserie à deux vantaux, encadrement ; `garde` : hauteur de l'appui de fer ; `volets` : ouverts sur le mur ;
    `grille` : des barreaux devant."""
    s, D = (u + v) / 2, lambda *q: M.detail(M.rect, *q); M.creux(u, v, zb, zt, prof, PIERRE, fond, cintre)
    if bois:
        D(s - 0.06, s + 0.06, zb, zt, 0.04 - prof, bois); D(u, v, zt - 0.66, zt - 0.56, 0.04 - prof, bois); D(u, v, zb + (zt - zb) * 0.38, zb + (zt - zb) * 0.38 + 0.05, 0.04 - prof, bois)
        for a, b in ((u, u + 0.1), (v - 0.1, v)): D(a, b, zb, zt, 0.04 - prof, bois)
        # des rideaux tirés, entrouverts ou absents, selon la place de la baie : une rangée de vitres pareilles se lit comme un décor
        k = int(abs(math.sin(s * 7.13 + zb * 3.7)) * 1000) % 3; l = (0.0, 0.13, 0.3)[k] * (v - u)
        if k and fond == VERRE: D(u + 0.1, u + 0.1 + l, zb, zt, 0.02 - prof, RIDEAU); D(v - 0.1 - l, v - 0.1, zb, zt, 0.02 - prof, RIDEAU)
    if cadre and not cintre:
        for a, b in ((u - 0.16, u), (v, v + 0.16)): D(a, b, zb, zt, 0.05, cadre)
        D(u - 0.16, v + 0.16, zt, zt + 0.2, 0.05, cadre)
    if volets:
        l = (v - u) / 2 - 0.02
        for a, b in ((u - l - 0.06, u - 0.06), (v + 0.06, v + l + 0.06)):
            M.rect(a, b, zb, zt, 0.07, volets)
            for k in (0.33, 0.66): D(a + 0.06, b - 0.06, zb + (zt - zb) * k - 0.03, zb + (zt - zb) * k + 0.03, 0.08, CREUX)
    if garde: fer(M, u - 0.05, v + 0.05, zb + 0.02, zb + garde, 0.1)
    if grille:
        n = max(4, round((v - u) / 0.2))
        for i in range(n + 1): a = u + (v - u) * i / n; D(a - 0.017, a + 0.017, zb, zt + (0.16 if cintre else 0), -0.06, FER)
        for z in (zb + 0.25, zt - 0.3): M.rect(u, v, z - 0.025, z + 0.025, -0.05, FER)


def percer(M, z0, z1, B, c=PIERRE):
    """Un mur dont toutes les baies ont le même appui et le même linteau : deux bandes d'un seul tenant et les trumeaux."""
    _, _, zb, zt = B[0]; M.rect(0, M.L, z0, zb, 0, c); M.rect(0, M.L, zt, z1, 0, c); K = [0.0] + [q for s, r, *_ in B for q in (s - r, s + r)] + [M.L]
    for a, b in zip(K[::2], K[1::2]): M.rect(a, b, zb, zt, 0, c)


def rang(M, z0, z1, B, c=PIERRE, **k):
    """Un étage : le mur de z0 à z1 percé des baies `B` [(milieu, demi-largeur, bas, haut)], puis chaque baie."""
    if k.get('cintre'): M.mur(z0, z1, [(s - r, s + r, zb, zt, True) for s, r, zb, zt in B], c)
    else: percer(M, z0, z1, B, c)
    for s, r, zb, zt in B: baie(M, s - r, s + r, zb, zt, **k)


def lignes(M, z0, z1, pas, B=()):
    """Joints creux des assises, coupés par les baies `B` [(milieu, demi-largeur, bas, haut)]."""
    n = round((z1 - z0) / pas)
    for i in range(1, n):
        z = z0 + (z1 - z0) * i / n; s = 0.0
        for c, r, zb, zt in sorted(B):
            if zb - 0.05 < z < zt + 0.3: M.detail(M.rect, s, c - r - 0.18, z - 0.035, z + 0.035, 0.012, JOINT); s = c + r + 0.18
        M.detail(M.rect, s, M.L, z - 0.035, z + 0.035, 0.012, JOINT)


def flanc(M, h, niveaux, c=PIERRE, pas=3.4, large=1.1, tete=PALE):
    """Un côté qu'on ne longe pas : ses croisées à fleur de mur, ses bandeaux et sa corniche."""
    M.rect(0, M.L, 0, h, 0, c); n = int(M.L / pas) if M.L > 2.6 else 0; n = n or (M.L > 2.6)
    for zb, zt in niveaux:
        for i in range(n):
            s = (i + 0.5) * M.L / n; M.rect(s - large / 2 - 0.14, s + large / 2 + 0.14, zb - 0.1, zt + 0.18, 0.02, tete); M.rect(s - large / 2, s + large / 2, zb, zt, 0.04, VERRE)
            M.detail(M.rect, s - 0.05, s + 0.05, zb, zt, 0.06, BOIS)
    M.saillie(0, M.L, h - 0.35, h, 0.3, tete)


def modillons(M, z0, z1, av, pas=0.75):
    """Corniche à modillons : les corbeaux dans le détail, le larmier et sa cimaise dans le gros."""
    m = (z0 + z1) / 2; n = max(1, round(M.L / pas))
    for i in range(n): s = (i + 0.5) * M.L / n; M.detail(M.saillie, s - 0.12, s + 0.12, z0, m, av * 0.7, PALE, 'gdb')
    M.rect(0, M.L, z0, m, 0.06, CREUX); M.saillie(0, M.L, m, z1, av, PALE)


def lucarne(M, s, z, r, h, rond):
    """Lucarne de pierre au nu du mur, son fronton courbe ou triangulaire ; ses joues entrent dans le brisis."""
    a, b, t = s - r, s + r, z + h; M.mur(z, t, [(s - r * 0.6, s + r * 0.6, z + 0.25, t - 0.12, False)], PALE, -0.45, a, b); M.rect(s - r * 0.6, s + r * 0.6, z + 0.25, t - 0.12, -0.55, VERRE)
    M.detail(M.rect, s - 0.04, s + 0.04, z + 0.25, t - 0.12, -0.5, BOIS); M.cotes(a, b, z, t, -2.0, -0.45, ZINC, 'gd'); f = 0.42
    P = [M.p(a - 0.12, -0.38, t), M.p(b + 0.12, -0.38, t)] + ([M.p(s + (r + 0.12) * math.cos(math.pi * i / 6), -0.38, t + f * math.sin(math.pi * i / 6)) for i in range(1, 6)] if rond else [M.p(s, -0.38, t + f)])
    M.F.plan(P, PALE, M.N); M.F.plan([M.p(a - 0.12, -0.38, t), M.p(s, -0.38, t + f), M.p(s, -1.6, t + f), M.p(a - 0.12, -1.6, t)], ZINC, (*[-0.6 * v for v in M.G[:2]], 1)); M.F.plan([M.p(b + 0.12, -0.38, t), M.p(s, -0.38, t + f), M.p(s, -1.6, t + f), M.p(b + 0.12, -1.6, t)], ZINC, (*[0.6 * v for v in M.G[:2]], 1))


def drapeau(M, s, z, d, sens=1):
    """Hampe oblique et son drapeau, à deux plis : bandes debout (`v`) ou couchées (`h`), croix (`x`), cercle d'étoiles (`e`)."""
    av, l, h, F = 1.25, 1.35, 0.9, M.F; q = lambda k, y: M.p(s + sens * k * l, av + 0.14 * math.sin(k * 5.0), z + 0.35 + y * h)
    for e in (-0.025, 0.025): F.plan([M.p(s - 0.025, 0, z + e), M.p(s + 0.025, 0, z + e), M.p(s + 0.025, av + 0.1, z + 1.35 + e), M.p(s - 0.025, av + 0.1, z + 1.35 + e)], SOMBRE, (*M.n, 0.6 if e > 0 else -0.6))
    def pan(k0, k1, y0, y1, c, d=0.0):
        for v in (1, -1): F.plan([tuple(a + v * d * b for a, b in zip(q(*t), M.N)) for t in ((k0, y0), (k1, y0), (k1, y1), (k0, y1))], c, tuple(v * a for a in M.N))
    if d[0] == 'v': [pan(i / 3, (i + 1) / 3, 0, 1, c) for i, c in enumerate(d[1:])]
    elif d[0] == 'h': [pan(k, k + 0.5, i / 3, (i + 1) / 3, c) for i, c in enumerate(d[1:]) for k in (0, 0.5)]
    elif d[0] == 'x':
        for k in (0, 0.5): pan(k, k + 0.5, 0, 1, d[1]); pan(k, k + 0.5, 0.36, 0.64, d[2], 0.012)
        pan(0.28, 0.43, 0, 1, d[2], 0.02)
    else:
        for k in (0, 0.5): pan(k, k + 0.5, 0, 1, d[1])
        for i in range(12): a = math.pi * i / 6; k, y = 0.5 + 0.2 * math.cos(a), 0.5 + 0.3 * math.sin(a); pan(k - 0.022, k + 0.022, y - 0.035, y + 0.035, d[2], 0.03)


# --------------------------------------------------------------- ambassades
def autriche(F, a, b, h, fin):
    """Hôtel d'Autriche, rue Fabert : cinq travées, la première isolée par une chaîne ; refends et baies basses grillées, étage noble à persiennes closes et
    appuis de balustres, second à volets blancs ouverts, corniche à modillons, lucarnes de pierre dans l'ardoise."""
    M = Mur(F, a, b, fin); S = [2.35, 6.35, 9.3, 12.25, 15.2]; R = M.saillie
    M.plat = 0.3; bas = [(s, 0.62, 1.1, 2.5) for s in S]; rang(M, 0, 3.5, bas, cintre=True, prof=0.36, bois=None, grille=True); M.plat = 1.0; lignes(M, 0.55, 3.4, 0.41, bas); R(0, M.L, 0, 0.5, 0.1, CREUX, 'h')
    for s in S: M.detail(M.saillie, s - 0.17, s + 0.17, 2.7, 3.35, 0.12, PALE, 'gdb')
    R(0, M.L, 3.5, 3.78, 0.16, PALE)
    noble = [(s, 0.62, 4.55, 7.0) for s in S]; rang(M, 3.78, 7.75, noble, prof=0.14, fond=PERSIENNE, bois=None)
    for s in S:
        M.detail(M.rect, s - 0.02, s + 0.02, 4.55, 7.0, -0.1, JOINT); [M.detail(M.rect, s - 0.56, s + 0.56, 4.8 + 0.3 * k, 4.83 + 0.3 * k, -0.11, CREUX) for k in range(7)]
        M.rect(s - 0.85, s + 0.85, 3.78, 4.45, 0.12, CREUX); R(s - 0.9, s + 0.9, 4.43, 4.57, 0.3, PALE, 'hbgd'); [M.detail(M.rect, s + k * 0.24 - 0.07, s + k * 0.24 + 0.07, 3.8, 4.43, 0.2, PALE) for k in range(-3, 4)]
        M.detail(M.rect, s - 0.62, s + 0.62, 7.2, 7.5, 0.06, CREUX); M.detail(M.saillie, s - 0.9, s + 0.9, 7.48, 7.64, 0.24, PALE)
    R(0, M.L, 7.75, 8.0, 0.18, PALE); rang(M, 8.0, 11.2, [(s, 0.6, 8.35, 10.75) for s in S], prof=0.28, garde=0.85, volets=VOLET); modillons(M, 11.2, h, 0.6)
    for s in (0.36, 4.35, M.L - 0.36):
        M.rect(s - 0.36, s + 0.36, 3.78, 11.2, 0.09, PALE); [M.detail(M.rect, s - 0.36, s + 0.36, 4.2 + 0.44 * k, 4.24 + 0.44 * k, 0.1, JOINT) for k in range(16)]
    for i, s in enumerate(S): lucarne(M, s, h, 0.72, 1.75, i % 2 == 0)
    for s, d in ((7.85, AUTRICHE), (10.8, EUROPE)): drapeau(M, s, 4.6, d)


def finlande(F, a, b, h, fin, plein=True):
    """Immeuble de dalles claires de 1961 (auteur mort en 1983, dessin peut-être protégé) : volume et trame génériques, rien de sa composition propre. Socle de
    granit, deux niveaux de hautes baies à allège nervurée, bandeau mince, cinq étages de croisées simples. `plein` : le front de rue, ses creux et ses joints."""
    M = Mur(F, a, b, fin); n = max(1, round(M.L / 3.2)); w = M.L / n; S = [(i + 0.5) * w for i in range(n)]; D = lambda *q: M.detail(M.rect, *q); et = [7.0 + 3.35 * k for k in range(5)]
    if not plein: flanc(M, h, [(1.6, 5.9)] + [(z + 0.9, z + 2.7) for z in et], DALLE, 3.4, 1.7, DALLE); return
    percer(M, 0, 6.7, [(s, 1.1, 1.0, 6.2) for s in S], DALLE); M.saillie(0, M.L, 0, 0.9, 0.08, GRANIT, 'h'); M.saillie(0, M.L, 6.7, 7.0, 0.22, GRANIT)
    for s in S:
        M.creux(s - 1.1, s + 1.1, 1.0, 6.2, 0.35, DALLE, GLACE); M.saillie(s - 1.1, s + 1.1, 1.0, 2.3, -0.15, GRANIT, 'h', de=-0.35); M.rect(s - 1.1, s + 1.1, 3.95, 4.25, -0.3, SOMBRE)
        for k in range(9): D(s - 1.0 + 0.25 * k - 0.05, s - 1.0 + 0.25 * k + 0.05, 1.05, 2.25, -0.13, CREUX)
        for k in (-0.37, 0.37): D(s + k - 0.03, s + k + 0.03, 2.3, 6.2, -0.29, SOMBRE)
    for z in et:
        percer(M, z, z + 3.35, [(s, 0.95, z + 0.55, z + 2.75) for s in S], DALLE)
        for s in S:
            M.creux(s - 0.95, s + 0.95, z + 0.55, z + 2.75, 0.3, DALLE, VERRE, appui=False); D(s - 0.03, s + 0.03, z + 0.55, z + 2.75, -0.27, BLANC); D(s - 0.95, s + 0.95, z + 0.6, z + 1.5, -0.04, GLACE); D(s - 0.95, s + 0.95, z + 1.47, z + 1.53, 0.0, SOMBRE)
        D(0, M.L, z + 0.02, z + 0.05, 0.012, JOINT)
    M.rect(0, M.L, 23.75, h, 0, DALLE); M.saillie(0, M.L, h - 0.3, h, 0.16, GRANIT)
    for i in range(1, n): D(i * w - 0.012, i * w + 0.012, 7.0, h - 0.3, 0.012, JOINT)
    m = (n // 2) * w
    for s, d in ((m - 1.0, FINLANDE), (m + 1.0, EUROPE)): drapeau(M, s, 7.0, d, -1 if s < m else 1)


# --------------------------------------------------------------- hôtels de la rue de Constantine
def porte(M, s, r, zt, c, cochere=False, verre=None):
    """Porte dans son ébrasement : deux vantaux à panneaux, leurs médaillons (`cochere`) ou leur grille forgée sur une glace (`verre`), sous un linteau à claveaux."""
    M.creux(s - r, s + r, 0.05, zt, 0.38, PIERRE, verre or c, appui=False); D = lambda *q: M.detail(M.rect, *q)
    M.rect(s - 0.025, s + 0.025, 0.05, zt, -0.34, SOMBRE)
    for a, b in ((s - r - 0.3, s - r), (s + r, s + r + 0.3)): M.saillie(a, b, 0, zt + 0.3, 0.12, PALE, 'gd')
    M.saillie(s - r, s + r, zt, zt + 0.3, 0.12, PALE, 'b')
    if verre:
        for i in range(1, 8): x = s - r + 2 * r * i / 8; D(x - 0.02, x + 0.02, 0.3, zt, -0.33, c)
        for z in (0.95, zt * 0.55, zt - 0.5): D(s - r, s + r, z - 0.04, z + 0.04, -0.32, c)
        M.rect(s - r, s + r, 0.05, 0.9, -0.35, c); return
    for e in (-1, 1):
        a, b = sorted((s + e * r * 0.14, s + e * r * 0.86)); t = tuple(int(v * 1.35) for v in c)
        for z0, z1 in ((0.35, zt * 0.36), (zt * 0.42, zt * 0.72), (zt * 0.78, zt - 0.15)): D(a, b, z0, z1, -0.35, t); D(a + 0.07, b - 0.07, z0 + 0.07, z1 - 0.07, -0.33, c)
        if cochere: M.fin.plan([M.p((a + b) / 2 + 0.3 * math.cos(math.pi * i / 5), -0.31, zt * 0.57 + 0.3 * math.sin(math.pi * i / 5)) for i in range(10)], t, M.N)


def claveaux(M, B, z0, z1):
    """Les plates-bandes appareillées au-dessus des baies : cinq joints rayonnants."""
    for s, r, *_ in B:
        for k in (-1, -0.6, -0.2, 0.2, 0.6, 1): M.fin.plan([M.p(s + k * r - 0.014, 0.014, z0), M.p(s + k * r + 0.014, 0.014, z0), M.p(s + k * r * 1.35 + 0.014, 0.014, z1), M.p(s + k * r * 1.35 - 0.014, 0.014, z1)], JOINT, M.N)


def balcon(M, s0, s1, z, av=0.7):
    """Dalle de pierre sur consoles et garde-corps de fer filant."""
    M.saillie(s0, s1, z - 0.2, z, av, PALE, 'hbgd'); n = max(1, round((s1 - s0) / 3.0)); fer(M, s0, s1, z, z + 1.0, av - 0.04, pas=0.24); M.cotes(s0, s1, z + 0.9, z + 0.98, 0, av, FER, 'gd')
    for i in range(n + 1): s = min(s1 - 0.2, max(s0 + 0.2, s0 + (s1 - s0) * i / n)); M.console(s, z - 0.85, z - 0.2, 0.36, av * 0.8)


def canada(F, a, b, h, fin):
    """Hôtel de l'ancien centre culturel canadien : refends sur un soubassement lisse, fenêtres grillées, porte cochère bleu nuit sous un balcon à consoles."""
    M = Mur(F, a, b, fin); w = M.L / 8; S = [(i + 0.5) * w for i in range(8)]; P = S[4]; bas = [(s, 0.72, 1.35, 3.85) for i, s in enumerate(S) if i not in (2, 4)]; D = [(S[2], 0.6, 0.05, 3.3), (P, 1.45, 0.05, 4.3)]
    T = sorted(bas + D); M.mur(0, 5.0, [(s - r, s + r, zb, zt, False) for s, r, zb, zt in T], PIERRE); lignes(M, 1.1, 5.0, 0.48, T); claveaux(M, bas, 3.95, 4.7)
    for s, r, zb, zt in bas: baie(M, s - r, s + r, zb, zt, prof=0.36, grille=True)
    porte(M, S[2], 0.6, 3.3, BLEU_NUIT); porte(M, P, 1.45, 4.3, BLEU_NUIT, True); L = [0.0] + [q for s, r, *_ in D for q in (s - r - 0.3, s + r + 0.3)] + [M.L]
    for u, v in zip(L[::2], L[1::2]): M.saillie(u, v, 0, 1.1, 0.07, PALE, 'h')
    M.saillie(0, M.L, 5.0, 5.25, 0.14, PALE); rang(M, 5.25, 9.4, [(s, 0.68, 5.55, 8.6) for s in S], prof=0.3, garde=0.95); balcon(M, P - 2.1, P + 2.1, 5.45); M.saillie(0, M.L, 9.4, 9.62, 0.12, PALE)
    rang(M, 9.62, 13.2, [(s, 0.62, 10.0, 12.4) for s in S], prof=0.26, garde=0.8); M.saillie(0, M.L, 13.2, 13.4, 0.1, PALE); rang(M, 13.4, h - 0.8, [(s, 0.58, 13.75, 15.75) for s in S], prof=0.24); modillons(M, h - 0.8, h, 0.55)
    for s in S: lucarne(M, s, h, 0.62, 1.5, False)


def strategie(F, a, b, h, fin):
    """Haut-commissariat : fenêtres grillées et porte de fer noir dans les refends, premier étage à volets repliés, long balcon de fer au second, deux drapeaux."""
    M = Mur(F, a, b, fin); w = M.L / 6; S = [(i + 0.5) * w for i in range(6)]; bas = [(s, 1.15 if i == 5 else 0.75, 1.3, 3.2) for i, s in enumerate(S) if i != 2]; T = sorted(bas + [(S[2], 0.85, 0.05, 3.5)])
    M.mur(0, 4.2, [(s - r, s + r, zb, zt, False) for s, r, zb, zt in T], PIERRE); lignes(M, 0.6, 4.2, 0.45, T); claveaux(M, T, 3.6, 4.15)
    for s, r, zb, zt in bas: baie(M, s - r, s + r, zb, zt, prof=0.34, grille=True)
    porte(M, S[2], 0.85, 3.5, SOMBRE); M.console(S[2], 3.5, 4.2, 0.7, 0.3); M.saillie(0, S[2] - 1.15, 0, 0.6, 0.09, CREUX, 'h'); M.saillie(S[2] + 1.15, M.L, 0, 0.6, 0.09, CREUX, 'h')
    M.saillie(0, M.L, 4.2, 4.45, 0.16, PALE); H = [(s, 0.68, 4.75, 7.35) for s in S]; rang(M, 4.45, 8.1, H, prof=0.3, garde=0.9, volets=VOLET); claveaux(M, H, 7.55, 8.05)
    balcon(M, 0.3, M.L - 0.3, 8.3, 0.75); rang(M, 8.1, h - 0.7, [(s, 0.64, 8.35, 10.7) for s in S], prof=0.26); modillons(M, h - 0.7, h, 0.5)
    for s in S: lucarne(M, s, h, 0.62, 1.35, True)
    for s, d in ((S[2] - 0.5, FRANCE), (S[2] + 0.5, EUROPE)): drapeau(M, s, 8.4, d, -1 if s < S[2] else 1)


def justice(F, a, b, h, fin):
    """Cour de justice : porte forgée noire, deux baies étroites de fer et glace verte, large porte de garage forgée, portes-fenêtres à appuis ouvragés, pierre lisse au-dessus."""
    M = Mur(F, a, b, fin); T = [(1.7, 0.85, 0.05, 3.6), (4.55, 0.55, 0.5, 3.6), (6.75, 0.55, 0.5, 3.6), (10.1, 1.35, 0.05, 3.6)]; M.mur(0, 4.4, [(s - r, s + r, zb, zt, False) for s, r, zb, zt in T], PIERRE); lignes(M, 0.6, 4.4, 0.46, T); claveaux(M, T, 3.95, 4.38)
    porte(M, 1.7, 0.85, 3.6, FER, verre=VERRE); porte(M, 10.1, 1.35, 3.6, VERT, verre=(92, 118, 112))
    for s, r, zb, zt in T[1:3]: baie(M, s - r, s + r, zb, zt, prof=0.3, fond=(92, 118, 112), bois=VERT, grille=True)
    for u, v in ((0, 0.55), (2.85, 8.45), (11.75, M.L)): M.saillie(u, v, 0, 0.45, 0.08, CREUX, 'h')
    H = [(1.7, 0.7, 4.95, 7.9), (4.55, 0.6, 4.95, 7.9), (6.75, 0.6, 4.95, 7.9), (10.1, 0.95, 4.95, 7.9)]; M.saillie(0, M.L, 4.4, 4.68, 0.15, PALE); rang(M, 4.68, 8.7, H, prof=0.3, garde=1.0)
    M.saillie(0, M.L, 8.7, 8.95, 0.13, PALE); rang(M, 8.95, h - 0.7, [(s, 0.58, 9.25, h - 1.15) for s, *_ in H], prof=0.24, garde=0.7); modillons(M, h - 0.7, h, 0.5)
    drapeau(M, 3.1, 4.9, FRANCE)
    for s, *_ in H: lucarne(M, s, h, 0.6, 1.2, False)


NIVEAUX_AUTRICHE = [(4.55, 7.0), (8.35, 10.75)]


# --------------------------------------------------------------- le groupe ouest, en contrebas de la rue Fabert
TRAITS = {'A': 'ga ac ci df', 'C': 'ac ag gi', 'D': 'ab ag gh bf fh', 'E': 'ac ag gi de', 'I': 'bh', 'L': 'ag gi', 'M': 'ga ae ec ci', 'O': 'ac ci ig ga', 'P': 'ac cf fd ag', 'R': 'ac cf fd ag ei', 'S': 'ca ad df fi ig', 'T': 'ac bh'}


def enseigne(M, texte, s, z, h, c, av):
    """Des lettres bâton tracées dans le détail : chaque trait joint deux points d'une grille de trois sur trois."""
    l, e = h * 0.56, h * 0.085; Q = {q: ((i % 3) * l / 2, h - (i // 3) * h / 2) for i, q in enumerate('abcdefghi')}; pas = l + h * 0.26; s -= (len(texte) * pas - h * 0.26) / 2
    for i, q in enumerate(texte):
        for t in TRAITS.get(q, '').split():
            (x0, y0), (x1, y1) = Q[t[0]], Q[t[1]]; d = math.hypot(x1 - x0, y1 - y0); u, v = (x1 - x0) / d * e, (y1 - y0) / d * e; x = s + i * pas
            M.fin.plan([M.p(x + x0 - u + v, av, z + y0 - v - u), M.p(x + x0 - u - v, av, z + y0 - v + u), M.p(x + x1 + u - v, av, z + y1 + v + u), M.p(x + x1 + u + v, av, z + y1 + v - u)], c, M.N)


def commissariat(E, c):
    """Le commissariat dans l'ancienne tranchée : de la rue on n'en voit que la dalle blanche du toit, son garde-corps et son nom ; la guérite ronde est sur le trottoir."""
    F = E.nu; G = c + c[:1]
    for a, b in zip(G, G[1:]):
        M = Mur(F, a, b, E.fin_min); t = BLANC if M.n[0] > 0.9 else PIERRE; M.rect(0, M.L, 0, 0.35, 0, MOELLON); M.saillie(0, M.L, 0.35, DALLE_C, 0.16, t); M.cotes(0, M.L, 0.35, DALLE_C, -0.3, 0.16, PALE, 'h'); fer(M, 0, M.L, DALLE_C, DALLE_C + GARDE, -0.05, BLANC if M.n[0] > 0.9 else FER, 0.22 if M.n[0] > 0.9 else 1.0)
        if M.n[0] > 0.9: enseigne(M, 'COMMISSARIAT DE POLICE', M.L / 2, 0.68, 0.42, (40, 44, 60), 0.18); M.detail(M.rect, M.L / 2 - 4.0, M.L / 2 + 4.0, 0.5, 0.55, 0.18, (190, 40, 46)); drapeau(M, M.L - 1.2, DALLE_C - 0.2, FRANCE)
    x0, x1, y0, y1 = (f(q[i] for q in c) for i in (0, 1) for f in (min, max)); F.plan([(x0 + 0.2, y0 + 0.2, DALLE_C - 0.05), (x1 - 0.2, y0 + 0.2, DALLE_C - 0.05), (x1 - 0.2, y1 - 0.2, DALLE_C - 0.05), (x0 + 0.2, y1 - 0.2, DALLE_C - 0.05)], TERRASSE, (0, 0, 1))
    for k in range(3): E.bloc(x0 + (x1 - x0) * (0.22 + 0.28 * k), (y0 + y1) / 2, 3.2, 1.5, DALLE_C - 0.05, DALLE_C + 0.5, GLACE)
    E.cacher(c, 0, DALLE_C)


def guerite(E, x, y, r=0.8):
    """Guérite ronde et blanche : huit pans, un bandeau vitré, un large disque pour toit."""
    P = [(x + r * math.cos(math.pi * i / 4), y + r * math.sin(math.pi * i / 4)) for i in range(9)]
    for a, b in zip(P, P[1:]):
        M = Mur(E.nu, a, b)
        for z0, z1, t in ((0, 1.05, BLANC), (1.05, 2.0, VERRE), (2.0, 2.4, BLANC)): M.rect(0, M.L, z0, z1, 0, t)
    D = [(x + 1.45 * math.cos(math.pi * i / 6), y + 1.45 * math.sin(math.pi * i / 6)) for i in range(13)]
    for a, b in zip(D, D[1:]): Mur(E.nu, a, b).rect(0, math.dist(a, b), 2.4, 2.56, 0, BLANC)
    for z, s in ((2.4, -1), (2.56, 1)): E.nu.plan([(*q, z) for q in D[:-1]], BLANC, (0, 0, s))
    E.cacher(P[:-1], 0, 2.4); E.solide(x, y, r, r, 'zone-pavillon', 2.6)


def terrasse(E, c):
    """L'aile nord n'est pas un bâtiment : un mur bas, un garde-corps sombre et des massifs serrés derrière (`feuillages`)."""
    F, G = E.nu, c + c[:1]
    for a, b in zip(G, G[1:]): M = Mur(F, a, b, E.fin_min); M.rect(0, M.L, 0, MUR_T - 0.14, 0, PIERRE); M.saillie(0, M.L, MUR_T - 0.14, MUR_T, 0.08, PALE); M.cotes(0, M.L, 0, MUR_T, -0.3, 0.08, PALE, 'h'); fer(M, 0, M.L, MUR_T, MUR_T + GARDE, -0.1, FER, 0.3 if M.n[0] > 0.9 else 0.6)
    x0, x1, y0, y1 = 66.95, 113.7, 61.75, 74.9
    for a, b, d, e in ((x0, x1, y0, y1), (x0, 71.0, 47.8, y0)): F.plan([(a, d, MUR_T - 0.04), (b, d, MUR_T - 0.04), (b, e, MUR_T - 0.04), (a, e, MUR_T - 0.04)], (74, 78, 50), (0, 0, 1))
    E.cacher(c, 0, MUR_T)


def feuillages(H, bords, recul=0.9, pas=1.5, z=0.9):
    """Massifs en cartes de feuilles des arbres (deux triangles chacune, sans tirage) le long de `bords` [(a, b, vers, hauteur)], sur deux rangs décalés."""
    k = 0
    for a, b, v, haut in bords:
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = max(1, round(L / pas))
        for i in range(n):
            for r in (0, 1):
                k += 1; s = (i + 0.5 + 0.5 * r) * L / n; q = math.sin(k * 12.9898) * 0.5 + 0.5; d = recul + r * 0.9 + 0.3 * q
                if s < L: H.fleur(a[0] + t[0] * s - v[0] * d, a[1] + t[1] * s - v[1] * d, z - 0.25, pas * (1.7 + 0.4 * q), haut * (0.8 + 0.35 * q + 0.35 * r), math.atan2(t[1], t[0]) + 0.5 * (q - 0.5), k % 2, (0.62 - 0.12 * q, 0.72 - 0.08 * q, 0.5), v, k % 3 == 0)


# --------------------------------------------------------------- jardin et cour d'Autriche, postes, annexe, rue latérale
def cloture(E, x, y0, y1, y2, y3):
    """Rue Fabert, de part et d'autre de l'hôtel : au nord la cour, ses piles et sa grille noire (y0 à y1) ; au sud le mur du jardin et sa balustrade (y2 à y3)."""
    F, f = E.nu, E.fin_min; M = Mur(F, (x, y1), (x, y0), f); g0, g1, p0, p1 = 5.0, 9.6, 2.2, 3.2
    for a, b in ((0, p0), (p1, g0 - 0.7), (g1 + 0.7, M.L)): M.rect(a, b, 0, 2.9, 0, PIERRE); M.saillie(a, b, 2.9, 3.1, 0.12, PALE); M.saillie(a, b, 0, 0.5, 0.08, CREUX, 'h'); M.cotes(a, b, 0, 3.1, -0.35, 0.1, PALE, 'hgd')
    M.rect(p0, p1, 2.35, 3.1, 0, PALE); M.creux(p0, p1, 0.05, 2.35, 0.2, PIERRE, SOMBRE, appui=False)
    for s in (g0 - 0.35, g1 + 0.35): M.saillie(s - 0.35, s + 0.35, 0, 3.75, 0.2, PIERRE, 'gd', de=-0.5); M.saillie(s - 0.45, s + 0.45, 3.75, 3.98, 0.32, PALE, 'hbgd', de=-0.6); M.detail(M.rect, s - 0.35, s + 0.35, 0.5, 0.56, 0.21, JOINT)
    fer(M, g0, g1, 0.15, 3.5, -0.15, pas=0.19); M.rect(g0, g1, 0.15, 1.1, -0.17, FER); M.rect((g0 + g1) / 2 - 0.05, (g0 + g1) / 2 + 0.05, 0.1, 3.6, -0.13, FER)
    for a, b in (((x + 20.0, y3), (x, y3)), ((x, y3), (x, y2))):
        M = Mur(F, a, b, f); n = max(1, round(M.L / 2.4)); w = M.L / n; M.rect(0, M.L, 0, 0.9, 0.06, MOELLON); M.rect(0, M.L, 0.9, 2.2, 0, PIERRE); M.saillie(0, M.L, 2.2, 2.42, 0.12, PALE); M.saillie(0, M.L, 3.0, 3.16, 0.1, PALE, 'b'); M.cotes(0, M.L, 2.2, 3.16, -0.3, 0.1, PALE, 'h')
        for i in range(n + 1): s = min(M.L - 0.22, max(0.22, i * w)); M.saillie(s - 0.22, s + 0.22, 2.42, 3.0, 0.08, PALE, 'gd', de=-0.2)
        for i in range(n):
            for k in range(6): s = i * w + 0.22 + (w - 0.44) * (k + 0.5) / 6; M.rect(s - 0.075, s + 0.075, 2.42, 3.0, 0.0, PALE)


def poste(E, x, y):
    """Un des deux postes de l'entrée du dôme : pierre à chaînes d'angle, porte, comble d'ardoise en croupe. `invalides` dessine les siens par-dessus, à la même place et 15 cm plus larges : il les recouvre."""
    lx, ly, h = 2.65, 2.1, 5.1; C = [(x - lx, y - ly), (x + lx, y - ly), (x + lx, y + ly), (x - lx, y + ly)]; G = C + C[:1]
    for a, b in zip(G, G[1:]):
        M = Mur(E.nu, a, b, E.fin_min); M.rect(0, M.L, 0, h - 0.4, 0, PIERRE); M.saillie(0, M.L, h - 0.4, h, 0.14, PALE)
        for s in (0.3, M.L - 0.3): M.rect(s - 0.3, s + 0.3, 0, h - 0.4, 0.05, PALE)
        s = M.L / 2; M.rect(s - 0.75, s + 0.75, 0, 3.05, 0.03, PALE); M.rect(s - 0.55, s + 0.55, 0 if M.n[1] < -0.9 else 1.0, 2.85, 0.05, SOMBRE if M.n[1] < -0.9 else VERRE)
    T = [(x - lx + ly, y, h + 2.4), (x + lx - ly, y, h + 2.4)]; Z = [(*q, h) for q in C]
    for P, n in (((Z[0], Z[1], T[1], T[0]), (0, -1, 1)), ((Z[1], Z[2], T[1]), (1, 0, 1)), ((Z[2], Z[3], T[0], T[1]), (0, 1, 1)), ((Z[3], Z[0], T[0]), (-1, 0, 1))): E.nu.plan(list(P), FA.FT.ton(ZINC, 0.78), n)
    E.cacher(C, 0, h)


def annexe(E, c, h=7.0):
    """Le petit corps accolé au bout sud de l'aérogare : rez-de-chaussée vitré gris foncé sous un bandeau de béton clair, étage de pierre."""
    G = c + c[:1]
    for a, b in zip(G, G[1:]):
        M = Mur(E.nu, a, b, E.fin_min); n = max(1, round(M.L / 2.6)); w = M.L / n; M.rect(0, M.L, 0, 3.3, 0, (74, 76, 80)); M.saillie(0, M.L, 3.3, 3.9, 0.55, (206, 202, 192)); M.rect(0, M.L, 3.9, h, 0, PIERRE); M.saillie(0, M.L, h - 0.35, h, 0.18, PALE)
        if M.L < 2: continue
        for i in range(n):
            s = (i + 0.5) * w; M.rect(s - w / 2 + 0.16, s + w / 2 - 0.16, 0.3, 2.95, 0.03, GLACE); M.detail(M.rect, s - 0.04, s + 0.04, 0.3, 2.95, 0.05, SOMBRE); M.rect(s - 0.72, s + 0.72, 4.5, 6.2, 0.03, PALE); M.rect(s - 0.58, s + 0.58, 4.62, 6.08, 0.05, VERRE)
    E.cacher(c, 0, h)


def cote_de_rue(F, a, b, h, fin):
    """Le prolongement d'un front de la rue latérale, que le relevé des façades arrêtait à un mur nu : croisées à fleur, bandeaux, brisis d'ardoise."""
    M = Mur(F, a, b, fin); flanc(M, h, [(1.2, 3.3), (4.9, 7.3), (8.2, 10.4), (11.2, 13.0)]); M.saillie(0, M.L, 4.0, 4.25, 0.1, PALE); M.saillie(0, M.L, 0, 0.6, 0.06, CREUX, 'h')
    F.plan([M.p(0, -0.3, h), M.p(M.L, -0.3, h), M.p(M.L, -1.5, h + 2.6), M.p(0, -1.5, h + 2.6)], FA.FT.ton(ZINC, 0.8), (*M.n, 0.4))
