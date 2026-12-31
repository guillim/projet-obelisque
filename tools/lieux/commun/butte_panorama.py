"""Paris vu du parvis de la butte (T1246), dans le repère du lieu (u à droite, v vers la basilique) : une nappe de toits basse, au sud et à
l'est, entre les maisons du pourtour et l'horizon peint (640 m de la caméra).

De 51 m de haut l'œil rase les toits : on voit les terrassons de zinc, les brisis à lucarnes, les souches et le haut des façades tournées
vers la butte, jamais une cour ni une rue. Rien d'autre n'est dessiné : ni dos, ni bas des murs lointains. Une seule maille, au matériau `z-mur` et à l'atlas de façade du lieu : un appel, ni texture ni programme de plus. Le voile du
jeu (`decor/air.ts`) éloigne les rangs. Pas un relevé : un tissu de rangs et d'îlots tirés au sort, toujours le même."""
import math

import numpy as np

import zones_royale_facades as A
from zones_outils import VERS_SOLEIL, Maille

OEIL = (0.0, 155.0)                             # milieu du parvis
PORTEE = 560.0                                  # m de l'œil : devant l'anneau peint, qui est à 640 m
RUE, PROFOND = 13.0, 32.0
CREPI = (39.62, 40.1)                           # bande nue de l'atlas : les souches
OUEST = math.radians(66)                        # au-delà, les maisons de l'ouest cachent tout


def vers(n, nl):
    """Normale entre `n` et le soleil qui reçoit `nl` : le matériau n'a pas de couleur de sommet, c'est elle qui dose la lumière d'une face."""
    n, s = np.array(n, float), np.array(VERS_SOLEIL); t = np.linspace(-0.9, 1, 400)[:, None]; q = n * (1 - np.abs(t)) + s * t; q /= np.linalg.norm(q, axis=1, keepdims=True)
    return tuple(q[np.argmin(np.abs(q @ s - nl))])


def nappe(attrs, fixes):
    """La maille des toits ; `attrs`, `fixes` : ceux des murs vitrés du lieu."""
    m = Maille(attrs, fixes); r = np.random.RandomState(1246)

    def immeuble(P, ny, L, haut, bas, fin, bout):
        """`P(s, p, z)` : s le long de la rue, p derrière la façade ; `ny` : normale vers la rue ; `bout` : extrémités à fermer (normale, s)."""
        k = round(r.randint(3) * 7.67, 2); f = haut + r.choice((2.6, 3.3, 3.7)); ardoise = r.rand() < 0.62; z0, h = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC); rec = 1.8
        ecl = r.uniform(0.42, 0.66); mur = vers((*ny, 0), r.uniform(0.3, 0.46)); pente = vers((ny[0] * 0.8, ny[1] * 0.8, 0.6), ecl)
        def pan(a, b, n, u0, u1, v0, v1): m.face([a[0], b[0], b[1], a[1]], n, uv=[(u0 / A.AL, v0 / A.AH), (u1 / A.AL, v0 / A.AH), (u1 / A.AL, v1 / A.AH), (u0 / A.AL, v1 / A.AH)])
        H = haut - bas; pan((P(0, 0, bas), P(0, 0, haut)), (P(L, 0, bas), P(L, 0, haut)), mur, k, k + L, 24 - min(H, 24), 24)
        pan((P(0, 0, haut), P(0, rec, f)), (P(L, 0, haut), P(L, rec, f)), pente, k, k + L, z0 + 0.05, z0 + h - 0.05)
        # terrasson : le zinc du dessin, joints en travers
        pan((P(0, rec, f), P(0, PROFOND, f + 0.5)), (P(L, rec, f), P(L, PROFOND, f + 0.5)), vers((0, 0, 1), ecl + 0.06), 0, L, A.Z_ZINC + 0.05, A.Z_ZINC + A.H_ZINC - 0.05)
        for n, s in bout: pan((P(s, 0, bas), P(s, 0, haut)), (P(s, PROFOND * 0.55, bas), P(s, PROFOND * 0.55, haut)), vers((*n, 0), max(0.32, float(np.dot((*n, 0), VERS_SOLEIL)))), k, k + PROFOND * 0.55, 24 - min(H, 24), 24)
        for _ in range(2 if fin else r.randint(2)):
            # une souche au mitoyen, à plat face à la butte
            s, p, l, t = r.uniform(0.1, 0.9) * L, r.uniform(3, 16), r.uniform(1.6, 3.4), r.uniform(1.6, 2.6)
            pan((P(s, p, f), P(s, p, f + t)), (P(s + l, p, f), P(s + l, p, f + t)), vers((*ny, 0), r.uniform(0.3, 0.7)), 0.4, 0.4 + l, *CREPI)

    def rang(o, t, n, longueur):
        """Un rang d'îlots : du point `o`, le long de `t`, façades vers `n`."""
        s, ilot = r.uniform(0, 20), 0.0; long_ilot = r.uniform(60, 110)
        while s < longueur:
            c = (o[0] + t[0] * s, o[1] + t[1] * s); d = math.dist(c, OEIL); fin = d < 310; L = r.uniform(17, 27) if fin else r.uniform(34, 54)
            # le rang ondule : aucune rue de Paris n'est tirée au cordeau sur 800 m
            g = 7 * math.sin(s / 71 + o[1]); a = math.atan2(c[0] - OEIL[0], OEIL[1] - c[1]); q = (c[0] + n[0] * g, c[1] + n[1] * g); tour = r.uniform(-0.05, 0.05); T = (t[0] * math.cos(tour) - t[1] * math.sin(tour), t[1] * math.cos(tour) + t[0] * math.sin(tour)); V = (T[1], -T[0]); V = V if V[0] * n[0] + V[1] * n[1] > 0 else (-V[0], -V[1])
            if d < PORTEE and a > -OUEST:
                haut = r.uniform(16.5, 21.5) + (r.uniform(3, 7) if r.rand() < 0.07 else 0); droite = (OEIL[0] - q[0]) * T[0] + (OEIL[1] - q[1]) * T[1]
                bout = [(T, L)] if ilot + L >= long_ilot and droite > L else [((-T[0], -T[1]), 0.0)] if not ilot and droite < 0 else []
                immeuble(lambda s_, p, z: (q[0] + T[0] * s_ - V[0] * p, q[1] + T[1] * s_ - V[1] * p, z), V, L, haut, 0.0 if d < 420 else haut - 11, fin, bout)
            s += L; ilot += L
            if ilot >= long_ilot: s += RUE; ilot = 0.0; long_ilot = r.uniform(60, 110)

    # au sud : derrière les maisons du bas (façades à v = -52, combles de 7 m)
    v = -70.0
    while OEIL[1] - v < PORTEE: rang((-560.0, v), (1, 0), (0, 1), 1120.0); v -= PROFOND + RUE + (16 if r.rand() < 0.25 else 0)
    # à l'est : au-delà du terrain dessiné (u = 126) ; son premier rang ferme la rue du bas
    u = 150.0
    while u < PORTEE: rang((u, -50.0), (0, 1), (-1, 0), 330.0 if u < 300 else 250.0); u += PROFOND + RUE + (14 if r.rand() < 0.3 else 0)
    # le fond des rues et des cours, là où la butte n'a pas de sol à elle : sans lui on verrait le ciel sous les façades
    sombre = vers((0, 0, 1), 0.12); t = (3.0 / A.AL, (A.Z_FER + 0.5) / A.AH)
    for u0, u1, v0, v1 in ((-560, 126, -380, -69), (126, 560, -380, 280)): m.face([(u0, v0, -0.1), (u1, v0, -0.1), (u1, v1, -0.1), (u0, v1, -0.1)], sombre, uv=[t] * 4)
    return m
