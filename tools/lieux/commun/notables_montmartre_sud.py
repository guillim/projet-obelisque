"""T926 : deux édifices notables du côté sud du boulevard Montmartre (lieu `montmartre`), taillés dans le long front des 5 à 13 : le théâtre des
Variétés (n° 7) et l'entrée du passage des Panoramas (n° 11). Proportions relevées sur des vues Panoramax redressées (docs/details-montmartre.md,
« Édifices notables »). Aucune texture ni matière de plus : tout est en couleurs de sommet dans les blocs du mobilier, lettres comprises.
Les affiches et l'écran du théâtre sont à nous : aucun titre de pièce, aucune image reprise. On n'entre ni dans l'un ni dans l'autre."""
import math

from notables_capucines import Ruban

FRONT = (74.1, 299.4), (114.5, 372.9)                                                  # le nu relevé du 1 au 13, de la rue Vivienne vers l'est (repère du lieu)
THEATRE, PASSAGE = (35.937, 43.337), (10.537, 14.9)                                      # leurs parts de ce front (m depuis la rue Vivienne)
HAUT_PASSAGE = 8.33                                                                    # le dessous du balcon filant du deuxième étage de la maison
CREME, CREME_C, CREME_F, MARCHE, MARCHE_C = (238, 230, 210), (246, 240, 222), (206, 196, 174), (186, 122, 92), (200, 140, 108)
CHAUD, CHAUD_C, DORE, FER, ZINC = (246, 222, 172), (255, 232, 170), (206, 158, 74), (44, 44, 44), (150, 156, 162)
GRIS, GRIS_C, BLOND, BLOND_F, LETTRE = (148, 148, 146), (176, 174, 168), (206, 192, 164), (168, 154, 128), (62, 56, 46)
ROUGE, ROUGE_F, ROSE, ECRAN = (255, 46, 38), (120, 14, 14), (255, 96, 164), (58, 58, 58)

# Capitales bâton en traits droits, dans une case de 1 de haut : (largeur, [(x0, z0, x1, z1)])
TRAITS = {
    'A': (0.78, [(0.06, 0, 0.39, 1), (0.72, 0, 0.39, 1), (0.2, 0.34, 0.58, 0.34)]), 'D': (0.7, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.42, 0.93), (0.08, 0.07, 0.42, 0.07), (0.42, 0.93, 0.62, 0.7), (0.62, 0.7, 0.62, 0.3), (0.62, 0.3, 0.42, 0.07)]),
    'E': (0.62, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.56, 0.93), (0.08, 0.5, 0.48, 0.5), (0.08, 0.07, 0.56, 0.07)]), 'G': (0.72, [(0.64, 0.8, 0.44, 0.93), (0.44, 0.93, 0.22, 0.9), (0.22, 0.9, 0.08, 0.66), (0.08, 0.66, 0.08, 0.34), (0.08, 0.34, 0.24, 0.08), (0.24, 0.08, 0.64, 0.08), (0.62, 0.08, 0.62, 0.46), (0.42, 0.46, 0.66, 0.46)]),
    'H': (0.72, [(0.08, 0, 0.08, 1), (0.64, 0, 0.64, 1), (0.08, 0.5, 0.64, 0.5)]), 'I': (0.26, [(0.13, 0, 0.13, 1)]), 'M': (0.88, [(0.08, 0, 0.08, 1), (0.8, 0, 0.8, 1), (0.1, 0.96, 0.44, 0.3), (0.78, 0.96, 0.44, 0.3)]),
    'N': (0.74, [(0.08, 0, 0.08, 1), (0.66, 0, 0.66, 1), (0.1, 0.96, 0.64, 0.04)]), 'O': (0.78, [(0.08, 0.68, 0.08, 0.32), (0.7, 0.68, 0.7, 0.32), (0.08, 0.68, 0.28, 0.93), (0.7, 0.68, 0.5, 0.93), (0.08, 0.32, 0.28, 0.07), (0.7, 0.32, 0.5, 0.07), (0.28, 0.93, 0.5, 0.93), (0.28, 0.07, 0.5, 0.07)]),
    'C': (0.7, [(0.64, 0.8, 0.44, 0.93), (0.44, 0.93, 0.22, 0.9), (0.22, 0.9, 0.08, 0.66), (0.08, 0.66, 0.08, 0.34), (0.08, 0.34, 0.22, 0.1), (0.22, 0.1, 0.44, 0.07), (0.44, 0.07, 0.64, 0.2)]),
    'P': (0.66, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.46, 0.93), (0.46, 0.93, 0.58, 0.72), (0.58, 0.72, 0.46, 0.48), (0.46, 0.48, 0.08, 0.48)]), 'R': (0.7, [(0.08, 0, 0.08, 1), (0.08, 0.93, 0.46, 0.93), (0.46, 0.93, 0.58, 0.72), (0.58, 0.72, 0.46, 0.5), (0.46, 0.5, 0.08, 0.5), (0.36, 0.5, 0.64, 0)]),
    'S': (0.64, [(0.56, 0.84, 0.36, 0.94), (0.36, 0.94, 0.14, 0.86), (0.14, 0.86, 0.14, 0.62), (0.14, 0.62, 0.52, 0.4), (0.52, 0.4, 0.52, 0.16), (0.52, 0.16, 0.3, 0.06), (0.3, 0.06, 0.06, 0.16)]), 'T': (0.66, [(0.33, 0, 0.33, 1), (0.02, 0.93, 0.64, 0.93)]), 'V': (0.76, [(0.06, 1, 0.38, 0), (0.7, 1, 0.38, 0)])}
ACCENTS = {'É': ('E', [(0.26, 1.1, 0.44, 1.24)]), 'Â': ('A', [(0.24, 1.08, 0.39, 1.24), (0.54, 1.08, 0.39, 1.24)])}


def mot(R, a, b, z, h, texte, av, c, e=0.15):
    """`texte` de `a` à `b` au nu `av`, en traits de `e` fois la hauteur : deux triangles par trait, lisible de près comme de loin, aucune image."""
    L = [(0.36, []) if x == ' ' else (TRAITS[ACCENTS[x][0]][0], TRAITS[ACCENTS[x][0]][1] + ACCENTS[x][1]) if x in ACCENTS else TRAITS[x] for x in texte]; k = (b - a) / sum(w for w, _ in L); x = a
    for w, T in L:
        for x0, z0, x1, z1 in T:
            p, q = (x + x0 * k, z + z0 * h), (x + x1 * k, z + z1 * h); l = math.dist(p, q); u, v = (q[1] - p[1]) / l * e * h / 2, (p[0] - q[0]) / l * e * h / 2
            R.forme([(p[0] - u, p[1] - v), (q[0] - u, q[1] - v), (q[0] + u, q[1] + v), (p[0] + u, p[1] + v)], av, c)
        x += w * k


def fut(R, s, a, z0, z1, r0, r1, c, n=12):
    """Tronc de colonne à `n` pans, normales lissées. Ce mur ne voit jamais le soleil : sans un modelé posé d'avance (clair du côté du ciel, à gauche),
    un fût à l'ombre se lisait comme une planche."""
    V, N = R.V, R.n[0]; t = (-N[1], N[0]); P = lambda w, r, z: R.P(s + r * math.cos(w), a + r * math.sin(w), z, 0); m = (r0 - r1) / (z1 - z0)
    for j in range(n):
        w = [2 * math.pi * (j + e) / n for e in (0, 1, 1, 0)]; v = lambda q: (t[0] * math.cos(q) + N[0] * math.sin(q), t[1] * math.cos(q) + N[1] * math.sin(q), m)
        V.plan([P(w[0], r0, z0), P(w[1], r0, z0), P(w[2], r1, z1), P(w[3], r1, z1)], c, v((w[0] + w[1]) / 2))
        for i, q in enumerate(w):
            k = -4 + i; x, y, z = v(q); V.a['normal'][3 * k:3 * k + 3 or None] = [x, z, -y]; f = 0.76 + 0.26 * math.cos(q - 2.2)
            V.a['color'][3 * k:3 * k + 3 or None] = [e * f for e in V.a['color'][3 * k:3 * k + 3 or None]]


def lanterne(R, s, a, z, h, l, plafond, verre):
    """Lanterne pendue : verre clair entre quatre montants sombres."""
    F = R.bloc; F(s - 0.015, s + 0.015, z + h, plafond, a, FER, ''); F(s - l, s + l, z, z + h, a + l, verre, 'j', fond=a - l)
    for x in (-l, l): R.bande(s + x - 0.025, s + x + 0.025, z, z + h, a + l + 0.02, FER)
    F(s - l - 0.04, s + l + 0.04, z + h, z + h + 0.08, a + l + 0.04, FER, 'bj', fond=a - l - 0.04); F(s - l - 0.03, s + l + 0.03, z - 0.06, z, a + l + 0.03, FER, 'bj', fond=a - l - 0.03)


def theatre(R):
    """De bas en haut : marches, porche à deux colonnes lisses entre deux piles, entablement au nom gravé, balustrade, loge à deux colonnes ioniques
    sous les lettres rouges, fronton au médaillon. `s` de la gauche à la droite vue de la rue."""
    L = R.L; F, B, J = R.bloc, R.bande, R.joue; an = 0.92; C = (L / 2 - 1.09, L / 2 + 1.09); fond = 2.6; baies = ((an, C[0]), (C[0], C[1]), (C[1], L - an))
    # --- marches et sol du porche
    for z0, z1, av in ((0.0, 0.16, 0.34), (0.16, 0.32, 0.17), (0.32, 0.46, 0.0)): B(0.0, L, z0, z1, av, CREME if av else MARCHE); B(0.0, L, z1, z1, av - 0.17, MARCHE_C, av, 1.0, 1); [J(s, v, -0.05, av, z0, z1, CREME_F) for s, v in ((0.0, -1), (L, 1))]
    B(an, L - an, 0.46, 0.46, -fond, MARCHE, 0.0, 0.8, 1); B(L / 2 - 0.7, L / 2 + 0.7, 0.47, 0.47, -fond, (120, 26, 32), -0.1, 1.0, 1)
    # --- dedans du porche : murs crème éclairés, plafond chaud à trois caissons, trois portes-fenêtres à petits bois
    B(an, L - an, 0.46, 4.8, -fond, CHAUD, k=0.94); J(an, 1, -fond, 0.06, 0.46, 4.8, CHAUD, 0.8); J(L - an, -1, -fond, 0.06, 0.46, 4.8, CHAUD, 0.95); B(an, L - an, 4.8, 4.8, -fond, CHAUD, 0.0, 0.8, -1)
    for a, b in baies:
        m, l = (a + b) / 2, 0.56; B(m - 0.72, m + 0.72, 4.78, 4.78, -fond + 0.35, CHAUD_C, -0.95, 1.0, -1); B(m - l - 0.12, m + l + 0.12, 0.46, 3.72, -fond + 0.05, CREME_C); B(m - l, m + l, 0.5, 1.2, -fond + 0.07, CREME_F); B(m - l, m + l, 1.25, 3.6, -fond + 0.07, CHAUD_C)
        for x in (m - 0.3, m, m + 0.3): B(x - 0.028, x + 0.028, 1.25, 3.6, -fond + 0.1, (150, 118, 78))
        for z in (1.8, 2.35, 2.9): B(m - l, m + l, z, z + 0.045, -fond + 0.1, (150, 118, 78))
        lanterne(R, m, -1.15, 3.2, 0.62, 0.16, 4.8, CHAUD_C)
    # --- grille à pointes dorées dans les deux travées de côté
    for a, b in ((an, C[0] - 0.36), (C[1] + 0.36, L - an)):
        n = 9
        for j in range(n): x = a + (b - a) * (j + 0.5) / n; B(x - 0.018, x + 0.018, 0.46, 2.95, -0.42, FER); R.forme([(x - 0.045, 2.95), (x + 0.045, 2.95), (x, 3.16)], -0.42, DORE)
        for z in (0.62, 2.8): B(a, b, z, z + 0.05, -0.4, FER)
    # --- piles et colonnes du bas
    for a, b in ((0.0, an), (L - an, L)): B(a, b, 0.0, 4.5, 0.06, CREME); F(a, b, 0.46, 0.8, 0.12, CREME_F, 'hj'); F(a, b, 4.42, 4.54, 0.12, CREME_C); F(a, b, 4.62, 4.8, 0.2, CREME_C); B(a, b, 4.54, 4.62, 0.06, CREME)
    for s in C:
        fut(R, s, -0.42, 0.46, 0.6, 0.46, 0.43, CREME_F); fut(R, s, -0.42, 0.6, 4.36, 0.37, 0.31, CREME); fut(R, s, -0.42, 4.36, 4.44, 0.35, 0.35, CREME_C); fut(R, s, -0.42, 4.44, 4.63, 0.31, 0.43, CREME_C); F(s - 0.46, s + 0.46, 4.63, 4.8, 0.05, CREME_C, 'bj', fond=-0.88)
    # --- affiches à nous : aplats de couleur, sans texte ni image
    for a, c, d in ((0.13, (214, 72, 48), (240, 196, 120)), (L - 0.79, (126, 104, 176), (222, 206, 236))):
        F(a, a + 0.66, 1.55, 3.05, 0.13, FER, 'bhj', fond=0.06); B(a + 0.05, a + 0.61, 1.6, 3.0, 0.14, c); R.disque(a + 0.33, 2.45, 0.2, 0.15, d, 8); B(a + 0.05, a + 0.61, 1.72, 1.96, 0.15, d)
    # --- entablement : nom gravé et doré entre quatre petits masques, corniche
    F(0.0, L, 4.8, 5.08, 0.05, CREME, 'b', fond=-0.9); B(0.0, L, 5.08, 5.62, 0.0, CREME_C); F(0.0, L, 5.62, 5.76, 0.14, CREME); F(0.0, L, 5.76, 5.94, 0.44, CREME_C); F(0.0, L, 5.94, 6.06, 0.52, CREME_C, 'bhj')
    for a, b, t in ((0.72, 2.3, 'THEATRE'), (L / 2 - 0.34, L / 2 + 0.34, 'DES'), (L - 2.36, L - 0.72, 'VARIETES')): mot(R, a, b, 5.24, 0.2, t, 0.012, DORE, 0.13)
    for s in (0.36, C[0], C[1], L - 0.36): R.disque(s, 5.34, 0.1, 0.03, DORE, 8)
    # --- balustrade
    P = ((0.0, 0.72), (C[0] - 0.32, C[0] + 0.32), (C[1] - 0.32, C[1] + 0.32), (L - 0.72, L)); B(0.0, L, 6.06, 6.2, 0.1, CREME_F); F(0.0, L, 6.7, 6.86, 0.14, CREME_C, 'bh', fond=-0.12)
    for a, b in P: F(a, b, 6.06, 6.86, 0.18, CREME, 'hj', fond=-0.1)
    for (_, a), (b, _) in zip(P, P[1:]):
        for j in range(8): x = a + (b - a) * (j + 0.5) / 8; R.forme([(x - 0.035, 6.2), (x + 0.035, 6.2), (x + 0.07, 6.36), (x + 0.03, 6.7), (x - 0.03, 6.7), (x - 0.07, 6.36)], 0.05, CREME_C); J(x + 0.05, 1, -0.06, 0.05, 6.2, 6.7, CREME_F, 0.7)
    # --- loge : fond crème dans l'ombre, trois fenêtres, plafond à rosaces, lanternes
    prof = 1.7; w = 0.42; B(w, L - w, 6.2, 10.45, -prof, CREME, k=0.92); J(w, 1, -prof, 0.0, 6.2, 10.45, CREME, 0.76); J(L - w, -1, -prof, 0.0, 6.2, 10.45, CREME, 0.92); B(w, L - w, 10.45, 10.45, -prof, CREME, 0.0, 0.72, -1); B(w, L - w, 6.2, 6.2, -prof, CREME_F, 0.0, 0.8, 1)
    for m in (L / 2 - 2.35, L / 2, L / 2 + 2.35):
        B(m - 0.6, m + 0.6, 6.2, 9.35, -prof + 0.04, CREME_C, k=0.9); B(m - 0.48, m + 0.48, 6.4, 9.22, -prof + 0.06, (98, 98, 96))
        for x in (m,): B(x - 0.04, x + 0.04, 6.4, 9.22, -prof + 0.09, CREME_C)
        for z in (7.3, 8.3): B(m - 0.48, m + 0.48, z, z + 0.06, -prof + 0.09, CREME_C)
        B(m - 0.24, m + 0.24, 10.43, 10.43, -1.09, (122, 100, 72), -0.61, 0.8, -1); lanterne(R, m, -0.85, 7.75, 0.7, 0.17, 10.45, (226, 222, 204))
    # --- ordre ionique : deux colonnes libres, deux engagées aux bouts
    for a, b in ((0.0, w), (L - w, L)): B(a, b, 6.86, 10.45, 0.0, CREME)
    for s, a in ((0.42, 0.0), (C[0], -0.24), (C[1], -0.24), (L - 0.42, 0.0)):
        fut(R, s, a, 6.86, 7.0, 0.34, 0.3, CREME_F, 10); fut(R, s, a, 7.0, 10.1, 0.27, 0.225, CREME, 10); F(s - 0.3, s + 0.3, 10.1, 10.32, a + 0.24, CREME_C, 'bj', fond=a - 0.24); F(s - 0.34, s + 0.34, 10.36, 10.45, a + 0.32, CREME_C, fond=a - 0.3)
        for v in (-1, 1): R.disque(s + v * 0.29, 10.19, 0.15, a + 0.28, CREME_C, 8); R.disque(s + v * 0.29, 10.19, 0.06, a + 0.29, CREME_F, 6); R.arc(s + v * 0.29, 10.19, 0.15, 0.15, a + 0.28, CREME_F, 0.0, 2 * math.pi, 8, r0=0.5)
    # --- lettres rouges sur leur rail, écran penché au texte neutre
    F(1.1, L - 1.1, 8.86, 8.94, 0.12, FER, 'bh', fond=0.0); mot(R, 1.18, L - 1.12, 8.93, 0.5, 'THÉÂTRE DES VARIÉTÉS', 0.1, ROUGE_F, 0.2); mot(R, 1.15, L - 1.15, 8.96, 0.5, 'THÉÂTRE DES VARIÉTÉS', 0.16, ROUGE, 0.17)
    a, b = L / 2 - 2.1, L / 2 + 2.1; B(a, b, 7.02, 8.02, 0.24, ECRAN, 0.4); [J(s, v, 0.12, 0.32, 7.02, 8.02, FER) for s, v in ((a, -1), (b, 1))]; B(a, b, 8.02, 8.02, 0.1, FER, 0.4, 1.0, 1); B(a, b, 7.02, 7.02, 0.0, FER, 0.24, 0.7, -1)
    mot(R, L / 2 - 1.45, L / 2 + 1.45, 7.46, 0.38, 'CE SOIR', 0.42, ROSE, 0.2); B(L / 2 - 0.55, L / 2 + 0.55, 7.16, 7.3, 0.31, ROSE, 0.33)
    # --- entablement et fronton
    F(0.0, L, 10.45, 10.72, 0.06, CREME, 'b', fond=-0.6); B(0.0, L, 10.72, 11.08, 0.02, CREME_C); F(0.0, L, 11.08, 11.18, 0.16, CREME); F(0.0, L, 11.18, 11.4, 0.42, CREME_C, 'bhj'); m, z0, z1, e = L / 2, 11.4, 12.85, 0.27
    R.forme([(0.0, z0), (L, z0), (m, z1 - 0.1)], 0.0, CREME_F)
    for x, v in ((0.0, -1), (L, 1)):
        pente = (z1 - e - z0) / m; N = R.n[0]; t = (-N[1] * v, N[0] * v); R.forme([(x, z0), (m, z1 - e), (m, z1), (x, z0 + e)], 0.42, CREME_C)
        for (za, zb), av, n in (((z0, z1 - e), (0.0, 0.42), -1), ((z0 + e, z1), (-9.0, 0.42), 1)): R.V.plan([R.P(x, av[0], za), R.P(m, av[0], zb), R.P(m, av[1], zb), R.P(x, av[1], za)], CREME_F if n < 0 else ZINC, (t[0] * pente * n, t[1] * pente * n, n), 0.7 if n < 0 else 1.0)
    R.arc(m, 11.98, 0.27, 0.36, 0.07, CREME_C, 0.0, 2 * math.pi, 12); R.disque(m, 11.98, 0.27, 0.03, CREME); R.bosse(m, 11.98, 0.13, 0.17, 0.03, 0.08, CREME_C)


def passage(R):
    """L'arche sous le balcon : deux piles de pierre grise à chapiteau, le nom sur le bandeau, deux grosses consoles, et un couloir de 9 m
    entre des boutiques éclairées, sa verrière au bout."""
    L = R.L; F, B, J = R.bloc, R.bande, R.joue; p = 0.5; a, b, zl, H = p, L - p, 6.6, HAUT_PASSAGE; fond = 9.0; sombre, bois, lueur = (74, 70, 64), (58, 56, 52), (250, 214, 146)
    for u, w in ((0.0, p), (b, L)): B(u, w, 0.0, 6.05, 0.1, GRIS); F(u, w, 0.0, 0.75, 0.16, GRIS_C, 'hj'); F(u, w, 6.05, 6.17, 0.17, GRIS_C); F(u, w, 6.17, 6.46, 0.13, GRIS_C, 'j'); F(u, w, 6.46, zl, 0.24, GRIS_C)
    for s, v in ((0.0, -1), (L, 1)): J(s, v, -0.1, 0.1, 0.0, 6.05, GRIS, 0.8)
    for s, v, k in ((a, 1, 0.72), (b, -1, 0.95)): J(s, v, -0.7, 0.1, 0.0, zl, GRIS, k)
    # --- le nom, la corniche à denticules et les deux consoles qui portent le balcon
    F(0.0, L, zl, 7.32, 0.06, BLOND, 'bj', fond=-0.7); mot(R, 0.62, L - 0.62, 6.8, 0.3, 'PASSAGE PANORAMAS', 0.075, LETTRE, 0.15); F(0.0, L, 7.32, 7.44, 0.18, BLOND); B(0.0, L, 7.44, H, 0.06, BLOND_F)
    n = 13
    for j in range(n): x = 0.55 + (L - 1.1) * (j + 0.5) / n; F(x - 0.07, x + 0.07, 7.62, 7.82, 0.3, BLOND, 'bj', fond=0.06)
    F(0.0, L, 7.82, 8.0, 0.42, BLOND); F(0.0, L, 8.0, H, 0.56, BLOND)
    for s in (0.25, L - 0.25):
        C = ((0.1, 6.8), (0.24, 6.85), (0.34, 7.1), (0.44, 7.4), (0.64, 7.62), (0.64, H)); N = R.n[0]
        for (u, y), (w, z) in zip(C, C[1:]): B(s - 0.2, s + 0.2, y, z, u, BLOND, w, k=0.9)
        for v in (-1, 1): R.V.plan([R.P(s + 0.2 * v, 0.0, 6.8), *(R.P(s + 0.2 * v, *q) for q in C), R.P(s + 0.2 * v, 0.0, H)], BLOND_F, (-N[1] * v, N[0] * v, 0), 0.85)
    # --- couloir : dalles, boutiques en bas, entresols vitrés, plafond bas à poutres puis verrière
    B(a, b, 0.02, 0.02, -fond, (150, 144, 132), 0.1, 0.9, 1); B(a, b, zl, zl, -4.4, sombre, 0.0, 0.8, -1); [F(a, b, zl - 0.22, zl, d, bois, 'b', fond=d - 0.25) for d in (-0.9, -2.0, -3.1, -4.2)]
    for s, v, k in ((a, 1, 0.8), (b, -1, 1.0)):
        J(s, v, -fond, -0.7, 0.0, zl, sombre, k)
        for j in range(4):
            d = -1.0 - 2.0 * j; q = s + 0.03 * v; c = tuple(int(x * (1.0, 0.86, 0.72, 0.8)[(j + (v > 0)) % 4]) for x in lueur)
            J(q, v, d - 1.6, d, 0.55, 2.75, c, k); J(q, v, d - 1.6, d, 3.55, 5.0, c, 0.75 * k); J(q, v, d - 1.7, d + 0.1, 2.9, 3.4, ((44, 60, 52), (96, 38, 34), (40, 50, 66), (120, 92, 52))[(j * 2 + (v > 0)) % 4], k); J(q + 0.02 * v, v, d - 0.84, d - 0.76, 0.55, 2.75, bois, k); J(q + 0.02 * v, v, d - 0.84, d - 0.76, 3.55, 5.0, bois, k); J(q + 0.02 * v, v, d - 1.6, d, 4.25, 4.31, bois, k)
            # deux étagères garnies par vitrine : des aplats de couleur, pour qu'elle ne soit pas une plaque unie
            for i, z in enumerate((0.95, 1.6)):
                J(q + 0.02 * v, v, d - 1.6, d, z - 0.05, z, bois, k)
                for h in range(4): o = d - 0.24 - 0.38 * h; e = (h * 3 + i * 2 + j) % 5; J(q + 0.02 * v, v, o - 0.24, o, z, z + 0.24 + 0.07 * (e % 3), ((150, 52, 40), (232, 226, 206), (58, 92, 84), (196, 140, 62), (96, 72, 104))[e], k)
            J(q + 0.03 * v, v, d - 1.6, d, 2.6, 2.75, (255, 244, 214), 1.15)
    B(a, b, 0.0, zl + 0.9, -fond, (112, 102, 86)); B(a + 0.75, b - 0.75, 0.0, 3.3, -fond + 0.03, (214, 178, 118)); [B(x - 0.04, x + 0.04, 0.0, 3.3, -fond + 0.06, bois) for x in (a + 0.75, L / 2, b - 0.75)]; B(a + 0.95, b - 0.95, 3.95, 5.5, -fond + 0.03, (148, 160, 166)); B(L / 2 - 0.04, L / 2 + 0.04, 3.95, 5.5, -fond + 0.06, bois); m = L / 2
    for v in (-1, 1): R.V.plan([R.P(m + v * (m - a), -fond, zl), R.P(m + v * (m - a), -4.4, zl), R.P(m, -4.4, zl + 0.9), R.P(m, -fond, zl + 0.9)], (214, 224, 228), (0, 0, -1), 1.15)
    for j in range(3): d = -5.4 - 1.2 * j; B(a, b, zl - 0.06, zl + 0.06, d, bois)
    # --- enseignes pendues au milieu, sans nom, et les deux vantaux de grille fermés : le mur du lieu est là, il faut qu'on voie ce qui arrête
    for d, z, x, c in ((-1.5, 3.1, -0.75, (220, 190, 120)), (-2.8, 3.25, 0.8, (206, 70, 60)), (-4.4, 3.2, -0.5, (232, 226, 206)), (-6.2, 3.2, 0.45, (110, 176, 130))): R.disque(m + x, z, 0.27, d, FER, 10); R.disque(m + x, z, 0.23, d + 0.01, c, 10); B(m + x - 0.012, m + x + 0.012, z + 0.27, zl, d, FER)
    for v in (-1, 1):
        n = 12; q = (m - a - 0.03) / n
        for j in range(n): x = m + v * (0.04 + q * j); B(x - 0.014, x + 0.014, 0.08, 2.9 - 0.02 * (n - j), -0.25, FER)
        for z in (0.12, 1.05, 2.5): B(min(m, m + v * (m - a)), max(m, m + v * (m - a)), z, z + 0.05, -0.24, FER)


class Notables:
    """Les deux édifices, à la place de ce que `Maisons.front` a dessiné entre leurs bornes."""
    CLES = {'mon7-theatre': THEATRE, 'mon11-passage': PASSAGE}

    def __init__(self, B): self.B, self.fait = B, False

    def ici(self, g): return min(math.dist(g[:2], FRONT[1]) + math.dist(g[2:4], FRONT[0]), math.dist(g[:2], FRONT[0]) + math.dist(g[2:4], FRONT[1])) < 1.0

    def bornes(self, g, a, b):
        """Une part du front comptée depuis la rue Vivienne, en mètres depuis le début du mur `g`."""
        L = math.dist(g[:2], g[2:4]); return (a, b) if math.dist(g[:2], FRONT[0]) < 1.0 else (L - b, L - a)

    def prises(self, g):
        """Les places à garder nues au rez-de-chaussée, dans la forme des vitrines du front."""
        return [(*self.bornes(g, *q), k) for k, q in self.CLES.items()] if self.ici(g) else []

    def batir(self, g, avant):
        if not self.ici(g): return
        self.fait = True; x0, y0, x1, y1 = g; l = math.dist(g[:2], g[2:4]); t = ((x1 - x0) / l, (y1 - y0) / l); FA, V = self.B.FA, self.B.V
        for nom, f, (a, b), haut in (('théâtre des Variétés', theatre, THEATRE, 99.0), ('passage des Panoramas', passage, PASSAGE, HAUT_PASSAGE)):
            u, w = self.bornes(g, a, b); ote = evider(FA, avant, g, u, w, haut); n = V.tri(); P = lambda s: (x0 + t[0] * s, y0 + t[1] * s); f(Ruban(V, FA, [P(u), P(w)])); print('notables_montmartre_sud : %s, %d triangles, %d ôtés à la maison' % (nom, V.tri() - n, ote))
            if haut > 90: self.flancs(P(u), P(w))

    def flancs(self, p, q):
        """Les pignons aveugles des deux voisins plus hauts, entre le toit du théâtre et le bas du pignon que `Maisons.front` leur dessine (12 m)."""
        t = ((q[0] - p[0]) / math.dist(p, q), (q[1] - p[1]) / math.dist(p, q)); n = (t[1], -t[0])
        for (x, y), v in ((p, 1), (q, -1)): self.B.V.plan([(x, y, 10.0), (x - n[0] * 9.0, y - n[1] * 9.0, 10.0), (x - n[0] * 9.0, y - n[1] * 9.0, 12.0), (x, y, 12.0)], (222, 214, 196), (t[0] * v, t[1] * v, 0), 0.94)

    def verifier(self):
        if not self.fait: raise SystemExit('notables_montmartre_sud : le front des 5 à 13 est introuvable au relevé')


def evider(FA, avant, g, a, b, haut, bas=0.0, fond=30.0, siens=False):
    """Ôte des mailles du front `g` tout ce qui est entre `a` et `b` (m depuis son début) de `bas` à `haut` ; une face à cheval est taillée au bord.
    Les pignons que les voisins montrent au-dessus du vide restent. `fond` : profondeur touchée ; `siens` : seulement les faces posées depuis `avant`. Rend le nombre de triangles ôtés."""
    import hauteurs as HA
    x0, y0, x1, y1 = g; l = math.dist(g[:2], g[2:4]); t = ((x1 - x0) / l, (y1 - y0) / l); n = (t[1], -t[0]); ote = 0
    for m, n0 in zip(HA.mailles(FA), avant):
        T = {c: len(v) // m.n() for c, v in m.a.items()} if m.n() else {}; garde = []; seul = siens or m in (FA.P, FA.F)
        def lire(i): return [x for c, k in T.items() for x in m.a[c][i * k:i * k + k]]
        rang = {}; o = 0
        for c, k in T.items(): rang[c] = o; o += k
        ip, iq = rang.get('position'), rang.get('normal')
        def sz(q): return (q[ip] - x0) * t[0] + (-q[ip + 2] - y0) * t[1], q[ip + 1]
        for j in range(0, len(m.idx), 3):
            tri = m.idx[j:j + 3]
            if seul and min(tri) < n0: garde += tri; continue
            Q = [lire(i) for i in tri]; S = [sz(q)[0] for q in Q]; Z = [sz(q)[1] for q in Q]; d = [(q[ip] - x0) * n[0] + (-q[ip + 2] - y0) * n[1] for q in Q]
            if max(S) < a + 0.005 or min(S) > b - 0.005 or min(Z) > haut - 0.005 or bas and max(Z) < bas + 0.005 or max(d) < -fond or min(d) > 3:
                # au bord exact du vide, le pignon de la maison ôtée part, celui de la voisine reste
                v = Q[0][iq] * t[0] - Q[0][iq + 2] * t[1]; bord = haut > 90 and max(S) - min(S) < 0.01 and -30 < max(d) < 3 and (abs(S[0] - a) < 0.01 and v < -0.9 or abs(S[0] - b) < 0.01 and v > 0.9)
                if bord: ote += 1
                else: garde += tri
                continue
            ote += 1; reste = Q
            for axe, bord, sens in ((0, a, 1), (0, b, -1), (1, haut, -1), (1, bas or -9.0, 1)):
                dehors, dedans = [], []
                for q, r in zip(reste, reste[1:] + reste[:1]):
                    e, f = ((sz(q)[axe] - bord) * sens, (sz(r)[axe] - bord) * sens); (dedans if e >= 0 else dehors).append(q)
                    if e * f < 0: k = e / (e - f); c = [u + (v - u) * k for u, v in zip(q, r)]; dedans.append(c); dehors.append(c)
                if len(dehors) > 2:
                    i0 = m.n()
                    for q in dehors:
                        for c, k in T.items(): m.a[c].extend(q[rang[c]:rang[c] + k])
                    garde += [i for h in range(1, len(dehors) - 1) for i in (i0, i0 + h, i0 + h + 1)]
                reste = dedans
                if len(reste) < 3: break
        vus = sorted(set(garde))
        if len(vus) < m.n(): neuf = {i: k for k, i in enumerate(vus)}; m.a.update({c: [x for i in vus for x in m.a[c][i * k:i * k + k]] for c, k in T.items()}); m.idx[:] = [neuf[i] for i in garde]
    return ote
