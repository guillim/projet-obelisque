"""Grand Palais, côté avenue (T562), d'après photos : porche droit à colonnes jumelées entre deux massifs coiffés de groupes sculptés, ailes à colonnade devant
leur mosaïque, pignon de verre à arc de fer vert, nef et dôme, quadriges aux deux bouts. Repère de façade de `palais.py` : x de 0 (côté Champs-Élysées) à 204,
y vers l'avenue. Emprise du relevé : massifs x 72,1 à 86,4 et 122 à 136,3, colonnes entre 86,4 et 122 ; hauteurs relevées 19, 25, 42 et 50 m."""
import math

import sculptures as SC
from palais import CLAIRE, FER, OMBRE, PIERRE, SOCLE, VERRE, aile, colonne, cotes, dome, entablement, mur, pavillon_bout, perron, pot, verriere

ARC, FOND, PORTE, STATUE = (150, 172, 132), (150, 137, 114), (36, 52, 46), (216, 198, 162)
MASSIFS, COLONNES, AXE = ((72.1, 86.4), (122.0, 136.3)), (87.8, 97.7, 99.5, 109.0, 110.8, 120.6), 104.2
SOL, BASE, CHAPITEAU, CORNICHE, FAITE = 1.4, 4.8, 17.6, 21.4, 24.4


def decoupe(R, pts, y0, y1, c, tranche):
    """Profil (x, z) épais de y0 à y1 : la face vers l'avenue et le chant."""
    m = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)); R.plan([(x, y1, z) for x, z in pts], c, (0, 1, 0))
    for (xa, za), (xb, zb) in zip(pts, pts[1:]): R.plan([(xa, y0, za), (xb, y0, zb), (xb, y1, zb), (xa, y1, za)], tranche, ((xa + xb) / 2 - m[0], 0, (za + zb) / 2 - m[1]))


def massif(R, x0, x1, solide):
    """Massif : haute fenêtre entre deux colonnes engagées, groupe sculpté au pied, attique à médaillon, renommée au faîte."""
    m, y = (x0 + x1) / 2, 5.3; mur(R, x0, x1, BASE, CHAPITEAU, y, [(m, 2.9, 9.4, 13.4, False)], 0.7, nb=2); cotes(R, x0, x1, -6, y, 0, FAITE)
    R.bloc(x0, y, x1, y + 0.55, 0, BASE - 0.5, SOCLE, 'noe'); R.bloc(x0 - 0.35, y - 0.3, x1 + 0.35, y + 0.75, BASE - 0.5, BASE, CLAIRE, 'hbnoe')
    R.bloc(m - 2.1, y, m + 2.1, y + 0.3, 13.6, 14.2, CLAIRE, 'hbnoe'); R.bloc(m - 1.0, y, m + 1.0, y + 0.45, 14.6, 17.0, CLAIRE, 'hbnoe'); R.bloc(m - 2.0, y, m + 2.0, y + 0.4, 8.7, 9.2, CLAIRE, 'hbnoe')      # fenêtre, cartouche
    for x in (x0 + 1.25, x1 - 1.25): colonne(R, x, y + 0.45, BASE, CHAPITEAU, 0.72)
    entablement(R, x0 - 0.1, x1 + 0.1, -6, y + 1.3, CHAPITEAU, CORNICHE - CHAPITEAU, 0.9); R.bloc(x0 + 0.5, -6, x1 - 0.5, y + 0.6, CORNICHE, FAITE, PIERRE, 'snoe'); R.bloc(x0 + 0.2, -6, x1 - 0.2, y + 0.9, FAITE - 0.5, FAITE, CLAIRE, 'hbsnoe')
    p = [(m - 4.4, FAITE), (m - 4.3, FAITE + 1.5), (m - 3.4, FAITE + 2.2), (m - 2.7, FAITE + 4.6), (m - 1.7, FAITE + 5.9), (m + 1.7, FAITE + 5.9), (m + 2.7, FAITE + 4.6), (m + 3.4, FAITE + 2.2), (m + 4.3, FAITE + 1.5), (m + 4.4, FAITE)]
    decoupe(R, p, -1.5, y - 0.3, PIERRE, CLAIRE); R.plan([(x, -1.5, z) for x, z in p], PIERRE, (0, -1, 0)); R.bloc(m - 2.1, -1.8, m + 2.1, y, FAITE + 5.9, FAITE + 6.5, CLAIRE, 'hbsnoe')
    for r, d, c in ((1.75, 0.05, CLAIRE), (1.3, 0.12, OMBRE)): R.plan([(m + r * 0.86 * math.cos(math.pi * k / 5), y - 0.3 + d, FAITE + 3.2 + r * math.sin(math.pi * k / 5)) for k in range(10)], c, (0, 1, 0))
    SC.groupe(R, m, 1.8, FAITE + 6.4, 4.6, STATUE, True)
    for s in (-1, 1): SC.verser_dans(R, SC.debout(s), m + s * 5.6, y - 0.4, FAITE, math.pi / 2, 2.5, SC.lin(STATUE))
    R.bloc(m - 2.9, y, m + 2.9, y + 2.9, 0, 2.6, SOCLE, 'hnoe'); SC.groupe(R, m, y + 1.5, 2.5, 4.6, STATUE, False)      # le groupe du pied
    solide(m, y / 2 - 2.6, (x1 - x0) / 2 + 0.3, y / 2 + 3.35, 'zone-pavillon', FAITE); solide(m, y + 1.45, 2.9, 1.45, 'zone-pavillon', 2.6)


def porche(R, solide):
    """Trois baies droites entre six colonnes sur de hauts dés ; au fond, trois portes sous leurs niches ; dessus, entablement et balustrade."""
    a, b = MASSIFS[0][1], MASSIFS[1][0]; yf = -5.5
    mur(R, a, b, SOL, CHAPITEAU, yf, [(AXE + u, 2.9, SOL, 6.4, False) for u in (-11.5, 0.0, 11.5)], 0.5, FOND, PORTE, False)
    for u in (-11.5, 0.0, 11.5):
        R.bloc(AXE + u - 2.1, yf, AXE + u + 2.1, yf + 0.4, 6.5, 7.2, PIERRE, 'hbnoe')
        for s in (-1, 1): R.bloc(AXE + u + s * 1.8 - 0.28, yf, AXE + u + s * 1.8 + 0.28, yf + 0.25, SOL, 6.5, PIERRE, 'noe')
        R.plan([(AXE + u - 1.5 * math.cos(math.pi * k / 8), yf + 0.05, 10.6 + 1.5 * math.sin(math.pi * k / 8)) for k in range(9)] + [(AXE + u + 1.5, yf + 0.05, 7.9), (AXE + u - 1.5, yf + 0.05, 7.9)], (84, 80, 72), (0, 1, 0))
    R.plan([(a, yf, CHAPITEAU), (b, yf, CHAPITEAU), (b, 0.3, CHAPITEAU), (a, 0.3, CHAPITEAU)], (120, 110, 92), (0, 0, -1)); R.plan([(a, yf, SOL), (b, yf, SOL), (b, 2.3, SOL), (a, 2.3, SOL)], (168, 160, 144), (0, 0, 1))
    for x in COLONNES: colonne(R, x, 1.1, BASE, CHAPITEAU, 0.78, 10)
    for x0, x1 in ((a, 89.1), (96.4, 100.8), (107.7, 112.1), (119.3, b)): R.bloc(x0, -0.3, x1, 2.6, 0, BASE - 0.4, PIERRE, 'snoe'); R.bloc(x0 - 0.15, -0.45, x1 + 0.15, 2.75, BASE - 0.4, BASE, CLAIRE, 'hbsnoe'); solide((x0 + x1) / 2, 1.2, (x1 - x0) / 2 + 0.1, 1.5, 'zone-pavillon', CHAPITEAU)
    entablement(R, a, b, -0.2, 2.3, CHAPITEAU, CORNICHE - CHAPITEAU, 0.9); n = 22
    for k in range(n): x = a + (k + 0.5) * (b - a) / n; R.bloc(x - 0.28, 2.3, x + 0.28, 3.0, CORNICHE - 1.35, CORNICHE - 0.8, CLAIRE, 'bnoe')      # modillons
    R.bloc(a, -6, b, 1.2, CORNICHE, CORNICHE + 0.8, PIERRE, 'hn'); R.bloc(a, 0.8, b, 1.35, FAITE - 0.5, FAITE, CLAIRE, 'hbsn'); X = [a + 0.8, 92.8, 98.6, 104.2, 109.9, 115.6, b - 0.8]
    for x in X: R.bloc(x - 0.8, 0.7, x + 0.8, 1.45, CORNICHE + 0.8, FAITE + 0.1, CLAIRE, 'hsnoe')
    for x0, x1 in zip(X, X[1:]):
        for k in range(5): x = x0 + 0.8 + (k + 0.5) * (x1 - x0 - 1.6) / 5; R.bloc(x - 0.22, 0.9, x + 0.22, 1.2, CORNICHE + 0.8, FAITE - 0.5, PIERRE, 'nsoe')
    p = perron(R, 89.3, 119.1, 2.6, SOL, 9, 0.4); solide(AXE, 2.6 + p / 2, 14.9, p / 2, 'zone-pavillon', 1.0); solide(AXE, -2.6, (b - a) / 2, 4.9, 'zone-pavillon', 4.0)
    x, y = 96.0, 0.2; R.prisme(x, y, 0.09, 0.05, CORNICHE, 33.5, 4, (200, 200, 196))                                      # mât et drapeau
    for k, c in enumerate(((46, 62, 120), (236, 234, 228), (186, 48, 50))):
        for s in (-1, 1): R.plan([(x + 0.1 + k * 1.1, y + 0.1 * k, 31.0 - 0.12 * k), (x + 1.2 + k * 1.1, y + 0.1 * (k + 1), 30.9 - 0.12 * k), (x + 1.2 + k * 1.1, y + 0.1 * (k + 1), 33.1 - 0.12 * k), (x + 0.1 + k * 1.1, y + 0.1 * k, 33.2 - 0.12 * k)], c, (0, s, 0))


def pignon(R, y, l, z0, h, m=14):
    """Pignon de la nef : large arc de fer vert, second arc en retrait, verre à meneaux."""
    P = lambda r, k, d: (AXE - l / 2 * r * math.cos(math.pi * k / m), y + d, z0 + h * r * math.sin(math.pi * k / m))
    for k in range(m):
        v = (-math.cos(math.pi * (k + 0.5) / m), 0, math.sin(math.pi * (k + 0.5) / m)); w = tuple(-q for q in v)
        R.plan([P(1.04, k, 1.6), P(1.04, k + 1, 1.6), P(0.93, k + 1, 1.6), P(0.93, k, 1.6)], ARC, (0, 1, 0)); R.plan([P(1.04, k, -0.5), P(1.04, k + 1, -0.5), P(1.04, k + 1, 1.6), P(1.04, k, 1.6)], ARC, v)
        R.plan([P(0.93, k, 1.6), P(0.93, k + 1, 1.6), P(0.93, k + 1, 0.3), P(0.93, k, 0.3)], ARC, w, 0.6); R.plan([P(0.93, k, 0.3), P(0.93, k + 1, 0.3), P(0.8, k + 1, 0.3), P(0.8, k, 0.3)], VERRE, (0, 1, 0), 0.55); R.plan([P(0.8, k, 0.5), P(0.8, k + 1, 0.5), P(0.74, k + 1, 0.5), P(0.74, k, 0.5)], ARC, (0, 1, 0), 0.9)
        R.plan([(AXE, y + 0.1, z0), P(0.78, k, 0.1), P(0.78, k + 1, 0.1)], VERRE, (0, 1, 0), 0.62 + 0.1 * (k % 2))
    for k in range(-5, 6): x = AXE + k * l * 0.068; t = z0 + h * math.sqrt(0.76 ** 2 - (k * 0.136) ** 2); R.plan([(x - 0.13, y + 0.25, z0), (x + 0.13, y + 0.25, z0), (x + 0.13, y + 0.25, t), (x - 0.13, y + 0.25, t)], ARC, (0, 1, 0), 0.8)


def grand(R, solide, L=204.0):
    zs, zc = 4.0, 16.2; zt = zc + 2.8
    for x0, x1 in ((17.0, 72.1), (136.3, L - 17.0)):
        aile(R, x0, x1, 10, zs, zc, zt, 5.0, True, solide, 2.8)
        for i in range(1, 10, 2): pot(R, x0 + i * (x1 - x0) / 10, 0.95, zt + 1.1, 0.85)
    for x0, x1, c in ((0.0, 17.0, 2.2), (L - 17.0, L, 0.95)): pavillon_bout(R, x0, x1, zs, zc - 0.5, zt + 1.0, 3.0, solide, 0, 5.2); SC.quadrige(R, (x0 + x1) / 2, -0.5, zt + 1.5, c)
    for x0, x1 in MASSIFS: massif(R, x0, x1, solide)
    porche(R, solide)
    # nef de verre parallèle à l'avenue, transept vers le porche et son pignon, dôme à la croisée
    yn = -50.0; R.bloc(2, yn - 26, L - 2, yn + 26, zt, zt + 3, FER, 'noes')
    verriere(R, 2, L - 2, yn, 50, zt + 3, 16.5, 11.0, 8, 'x', 'ab', 3); verriere(R, yn + 14, -13.0, AXE, 38, 24.0, 17.5, 11.5, 8, 'y'); pignon(R, -13.0, 38, 24.0, 17.5)
    R.prisme(AXE, yn, 21, 20, zt + 13, zt + 19.5, 16, FER); dome(R, AXE, yn, 20.5, zt + 19.5, 11.5, VERRE, 16, 5, FER, 0.14); R.prisme(AXE, yn, 2.6, 2.4, zt + 30.6, zt + 33.0, 8, FER); R.prisme(AXE, yn, 2.0, 0.08, zt + 33.0, zt + 36.4, 6, FER)
