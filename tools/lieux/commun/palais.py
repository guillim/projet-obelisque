"""Les deux palais de l'avenue Winston-Churchill (T490), en volumes à couleurs de sommet : pièces droites (mur percé, colonnade, balustrade, voûte et
dôme), puis leurs deux façades. Repère de chaque façade : x le long du mur, y vers l'avenue, 0 au nu de la colonnade. Cotes : docs/details-champs.md."""
import math

PIERRE, CLAIRE, SOCLE, OMBRE = (217, 207, 186), (229, 221, 203), (188, 178, 158), (172, 160, 138)
VITRE, VERRE, FER, ARDOISE, OR = (58, 70, 80), (150, 178, 184), (112, 138, 126), (92, 102, 114), (196, 158, 76)
MOSAIQUE = ((150, 84, 58), (176, 132, 70), (92, 104, 96), (160, 110, 66))


def mur(R, x0, x1, z0, z1, y=0.0, baies=(), prof=0.6, c=PIERRE, fond=VITRE, croisee=True, nb=8):
    """Mur au nu `y`, percé de `baies` [(milieu, largeur, bas, haut des piédroits, cintrée)] : embrasures de `prof` m, vitrage au fond."""
    n = (0, 1, 0); P = lambda a, b, u, v, k=1.0: R.plan([(a, y, u), (b, y, u), (b, y, v), (a, y, v)], c, n, k); x = x0
    for m, l, b, h, rond in sorted(baies):
        a, e, r = m - l / 2, m + l / 2, l / 2; haut = h + r if rond else h
        if a > x + 1e-3: P(x, a, z0, z1)
        if b > z0 + 1e-3: P(a, e, z0, b); R.plan([(a, y, b), (e, y, b), (e, y - prof, b), (a, y - prof, b)], CLAIRE, (0, 0, 1))
        arc = [(m - r * math.cos(math.pi * i / nb), h + r * math.sin(math.pi * i / nb)) for i in range(nb + 1)] if rond else [(a, h), (e, h)]
        for (xa, za), (xb, zb) in zip(arc, arc[1:]):
            R.plan([(xa, y, za), (xb, y, zb), (xb, y, z1), (xa, y, z1)], c, n)
            R.plan([(xa, y, za), (xb, y, zb), (xb, y - prof, zb), (xa, y - prof, za)], OMBRE, (m - (xa + xb) / 2, 0, -1 if not rond else h - (za + zb) / 2 - 0.01))
        for s, q in ((a, 1), (e, -1)): R.plan([(s, y, b), (s, y - prof, b), (s, y - prof, h), (s, y, h)], OMBRE, (q, 0, 0))
        R.plan([(a, y - prof, b), (e, y - prof, b), *[(u, y - prof, v) for u, v in reversed(arc)]] if not rond else [(a, y - prof, b), (e, y - prof, b), (e, y - prof, h), (a, y - prof, h)], fond, n)
        if rond:
            for (xa, za), (xb, zb) in zip(arc, arc[1:]): R.plan([(m, y - prof, h), (xb, y - prof, zb), (xa, y - prof, za)], fond, n)
        if croisee:
            f = y - prof + 0.05; t = 0.09
            for u in ((m,) if l < 3 else (m - l / 4, m, m + l / 4)): R.plan([(u - t, f, b), (u + t, f, b), (u + t, f, haut - 0.3 - abs(u - m) * 0.5), (u - t, f, haut - 0.3 - abs(u - m) * 0.5)], FER, n)
            R.plan([(a, f, h - t), (e, f, h - t), (e, f, h + t), (a, f, h + t)], FER, n)
        x = e
    if x1 > x + 1e-3: P(x, x1, z0, z1)


def cotes(R, x0, x1, y0, y1, z0, z1, c=PIERRE):
    """Les deux retours d'un avant-corps."""
    for x, s in ((x0, -1), (x1, 1)): R.plan([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], c, (s, 0, 0))


def colonne(R, x, y, z0, z1, r=0.62, n=8):
    """Base, fût un peu galbé, chapiteau ionique (corbeille et tailloir)."""
    R.bloc(x - r * 1.35, y - r * 1.35, x + r * 1.35, y + r * 1.35, z0, z0 + 0.35, CLAIRE, 'hsnoe'); R.prisme(x, y, r, r * 0.86, z0 + 0.35, z1 - 0.85, n, CLAIRE)
    R.prisme(x, y, r * 0.9, r * 1.2, z1 - 0.85, z1 - 0.3, n, PIERRE); R.bloc(x - r * 1.5, y - r * 1.2, x + r * 1.5, y + r * 1.2, z1 - 0.45, z1, CLAIRE, 'bsnoe')


def entablement(R, x0, x1, y0, y1, z, h=2.2, saillie=0.7):
    """Architrave, frise et corniche débordante, jusqu'à z + h."""
    R.bloc(x0, y0, x1, y1, z, z + h * 0.62, PIERRE, 'bsnoe'); R.bloc(x0 - 0.12, y0, x1 + 0.12, y1 + 0.12, z + h * 0.28, z + h * 0.34, CLAIRE, 'hbnoe')
    R.bloc(x0 - saillie * 0.5, y0, x1 + saillie * 0.5, y1 + saillie * 0.5, z + h * 0.62, z + h * 0.8, OMBRE, 'bnoe'); R.bloc(x0 - saillie, y0, x1 + saillie, y1 + saillie, z + h * 0.8, z + h, CLAIRE, 'hbnoe')


def balustrade(R, x0, x1, y, z, h=1.1, pas=5.5):
    """Balustrade de couronnement : lisses, vides sombres entre les balustres, dés à intervalles."""
    R.bloc(x0, y - 0.3, x1, y, z, z + 0.25, CLAIRE, 'hn'); R.bloc(x0, y - 0.35, x1, y + 0.05, z + h - 0.22, z + h, CLAIRE, 'hbsn')
    n = max(1, round((x1 - x0) / pas)); l = (x1 - x0) / n
    for i in range(n + 1): u = x0 + i * l; R.bloc(u - 0.4, y - 0.4, u + 0.4, y + 0.1, z, z + h + 0.12, CLAIRE, 'hsnoe')
    for i in range(n):
        for k in range(4): u = x0 + (i + (k + 1) / 5) * l; R.bloc(u - 0.2, y - 0.22, u + 0.2, y - 0.06, z + 0.25, z + h - 0.22, PIERRE, 'nsoe')


def pot(R, x, y, z, k=1.0):
    """Pot à feu de couronnement."""
    R.bloc(x - 0.6 * k, y - 0.6 * k, x + 0.6 * k, y + 0.6 * k, z, z + 1.0 * k, CLAIRE, 'hsnoe'); R.prisme(x, y, 0.25 * k, 0.75 * k, z + 1.0 * k, z + 2.0 * k, 6, PIERRE); R.prisme(x, y, 0.55 * k, 0, z + 2.0 * k, z + 3.1 * k, 6, PIERRE)


def perron(R, x0, x1, y0, h, nb, giron=0.42):
    """Volée de marches qui descend vers l'avenue ; rend sa profondeur."""
    for i in range(nb):
        z = h * (nb - i) / nb; y = y0 + (i + 1) * giron
        R.bloc(x0, y - giron if i else y0, x1, y, 0 if i == nb - 1 else h * (nb - i - 1) / nb, z, CLAIRE if i % 2 else PIERRE, 'hnoe')
    return nb * giron


def dome(R, x, y, r, z0, h, c, n=16, m=6, cotes_=FER, cran=0.12, aplat=1.0):
    """Coupole : `m` rangs de `n` pans, côtes saillantes ; `aplat` : profondeur sur largeur. Chaque carreau varie un peu de ton."""
    P = lambda i, j, e=0.0: (x + (r + e) * math.cos(2 * math.pi * i / n) * math.cos(math.pi / 2 * j / m), y + (r + e) * aplat * math.sin(2 * math.pi * i / n) * math.cos(math.pi / 2 * j / m), z0 + (h + e) * math.sin(math.pi / 2 * j / m))
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        for j in range(m):
            v = (math.cos(a), math.sin(a), 0.2 + j / m * 3); q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]
            R.plan(q if j < m - 1 else q[:3], c, v, 0.94 + 0.1 * ((i * 5 + j * 3) % 4) / 3)
            if cotes_: d = 0.5 * 2 * math.pi / n * cran; A = lambda s, k: P(i + s * cran * 0.5, k, 0.12); R.plan([A(-1, j), A(1, j), A(1, j + 1), A(-1, j + 1)] if j < m - 1 else [A(-1, j), A(1, j), A(0, j + 1)], cotes_, (math.cos(2 * math.pi * i / n), math.sin(2 * math.pi * i / n), 0.2 + j / m * 3))


def verriere(R, x0, x1, y, l, z0, h, pas=8.0, m=8, selon='x', pignons=''):
    """Berceau de verre et de fer : axe le long de x (ou de y), carreaux d'un ton un peu différent, une ferme à chaque travée."""
    n = max(1, round((x1 - x0) / pas)); p = (x1 - x0) / n
    Q = lambda s, k, e=0.0: ((lambda t: (s, y - (l / 2 + e) * math.cos(t), z0 + (h + e) * math.sin(t)) if selon == 'x' else (y - (l / 2 + e) * math.cos(t), s, z0 + (h + e) * math.sin(t)))(math.pi * k / m))
    for i in range(n):
        a, b = x0 + i * p, x0 + (i + 1) * p
        for k in range(m):
            t = math.pi * (k + 0.5) / m; v = (0, -math.cos(t), math.sin(t)) if selon == 'x' else (-math.cos(t), 0, math.sin(t))
            R.plan([Q(a, k), Q(b, k), Q(b, k + 1), Q(a, k + 1)], VERRE, v, 0.9 + 0.14 * ((i * 3 + k * 5) % 4) / 3); R.plan([Q(a, k, 0.15), Q(a + 0.55, k, 0.15), Q(a + 0.55, k + 1, 0.15), Q(a, k + 1, 0.15)], FER, v)
    for s, g in ((x0, 'a'), (x1, 'b')):                                          # verrières des bouts, en éventail
        if g not in pignons: continue
        v = (-1 if g == 'a' else 1, 0, 0) if selon == 'x' else (0, -1 if g == 'a' else 1, 0); c = (s, y, z0) if selon == 'x' else (y, s, z0)
        for k in range(m): R.plan([c, Q(s, k), Q(s, k + 1)], VERRE, v, 0.72 + 0.2 * (k % 2))


def aile(R, x0, x1, nb, zs, zc, zt, retrait, frise, solide, corniche=2.3):
    """Aile à colonnade : socle, galerie de `retrait` m derrière les colonnes, mur du fond à hautes baies sous sa frise, entablement, balustrade."""
    l = (x1 - x0) / nb
    mur(R, x0, x1, 0, zs, 0.9, [(x0 + (i + 0.5) * l, 1.5, 0.9, zs - 1.0, False) for i in range(nb)], 0.45, SOCLE); R.bloc(x0, -retrait, x1, 1.05, zs - 0.35, zs, CLAIRE, 'hbn')
    mur(R, x0, x1, zs, zt, -retrait, [(x0 + (i + 0.5) * l, l * 0.42, zs + 0.8, zs + (zc - zs) * 0.62, True) for i in range(nb)], 0.5, PIERRE)
    if frise:
        for i in range(nb): a = x0 + i * l; R.plan([(a, -retrait + 0.05, zc - 2.2), (a + l, -retrait + 0.05, zc - 2.2), (a + l, -retrait + 0.05, zc - 0.3), (a, -retrait + 0.05, zc - 0.3)], MOSAIQUE[i % 4], (0, 1, 0))
    for i in range(nb + 1): colonne(R, x0 + i * l, 0.0, zs, zc)
    entablement(R, x0, x1, -retrait, 0.75, zc, corniche); balustrade(R, x0, x1, 1.2, zt, 1.1, l * 2)
    solide((x0 + x1) / 2, (1.05 - retrait) / 2, (x1 - x0) / 2, (1.05 + retrait) / 2, 'zone-pavillon', zt)


def pavillon_bout(R, x0, x1, zs, zc, zt, avance, solide, toit, grand=4.2, nb=1):
    """Pavillon d'angle en avant-corps : grande baie cintrée entre colonnes jumelées, attique, toit bombé."""
    y = avance; m = (x0 + x1) / 2; L = x1 - x0; g = L / nb
    mur(R, x0, x1, 0, zs, y + 0.15, [], c=SOCLE); mur(R, x0, x1, zs, zc, y, [(x0 + (i + 0.5) * g, grand, zs + 0.5, zc - grand / 2 - 1.8, True) for i in range(nb)], 0.8); cotes(R, x0, x1, -6, y, 0, zc)
    for i in range(nb):
        for s in (-1, 1):
            for e in (0.0, 1.7): colonne(R, x0 + (i + 0.5) * g + s * (grand / 2 + 1.25 + e), y + 0.75, zs, zc, 0.55)
    R.bloc(x0, y, x1, y + 1.5, 0, zs, SOCLE, 'hnoe'); entablement(R, x0, x1, -6, y + 1.5, zc, 2.3); zh = zc + 2.3; R.bloc(x0 + 0.6, -6, x1 - 0.6, y + 0.4, zh, zt, PIERRE, 'hsnoe'); R.bloc(x0 + 0.3, -6, x1 - 0.3, y + 0.7, zt, zt + 0.5, CLAIRE, 'hbnoe')
    for x in (x0 + 1.4, x1 - 1.4): pot(R, x, y + 1.2, zh)
    if toit: dome(R, m, (y - 6) / 2, L * 0.42, zt + 0.5, toit, ARDOISE, 12, 4, CLAIRE, 0.1, (y + 6) / L * 1.1); pot(R, m, (y - 6) / 2, zt + toit + 0.2, 0.9)
    solide(m, (y + 1.5 - 6) / 2, L / 2, (y + 1.5 + 6) / 2, 'zone-pavillon', zt)


def petit(R, solide, L=120.6):
    """Petit Palais : porche cintré sous son dôme au milieu, deux ailes à colonnade ionique, deux pavillons d'angle à dôme d'ardoise."""
    m, zs, zc = L / 2, 2.8, 12.6; zt = zc + 2.3
    for x0, x1 in ((15.0, m - 13.0), (m + 13.0, L - 15.0)): aile(R, x0, x1, 7, zs, zc, zt, 4.2, False, solide)
    for x0, x1 in ((0.0, 15.0), (L - 15.0, L)): pavillon_bout(R, x0, x1, zs, zc, zt + 2.6, 2.4, solide, 6.0)
    # porche : arc monumental entre quatre colonnes, porte dorée au fond, attique, dôme
    y, H = 5.0, 17.4; mur(R, m - 13, m + 13, zs, H, y, [(m, 9.6, zs, 9.2, True)], 3.2, PIERRE, (96, 82, 58), False, 12); cotes(R, m - 13, m + 13, -6, y, 0, H); R.bloc(m - 13, y - 0.5, m + 13, y + 1.5, 0, zs, SOCLE, 'hnoe')
    for k in range(12):                                                          # archivolte
        P = lambda r, t: (m - r * math.cos(t), y + 0.25, 9.2 + r * math.sin(t)); a, b = math.pi * k / 12, math.pi * (k + 1) / 12; R.plan([P(4.8, a), P(4.8, b), P(5.7, b), P(5.7, a)], CLAIRE, (0, 1, 0)); q = lambda r, t: (m - r * math.cos(t), y, 9.2 + r * math.sin(t)); R.plan([P(4.8, a), P(4.8, b), q(4.8, b), q(4.8, a)], OMBRE, (math.cos((a + b) / 2), 0, -math.sin((a + b) / 2)))
    f = y - 3.2 + 0.08; e = 0.16
    for u in (-3.6, -1.8, 0.0, 1.8, 3.6): t = 9.2 + math.sqrt(4.8 ** 2 - u * u) - 0.3; R.plan([(m + u - e, f, zs), (m + u + e, f, zs), (m + u + e, f, t), (m + u - e, f, t)], OR, (0, 1, 0))
    for z in (5.0, 7.2, 9.2): R.plan([(m - 4.8, f, z - e), (m + 4.8, f, z - e), (m + 4.8, f, z + e), (m - 4.8, f, z + e)], OR, (0, 1, 0))
    for s in (-1, 1):
        for u in (7.2, 9.4): colonne(R, m + s * u, y + 0.85, zs, 13.4, 0.6)
        R.bloc(m + s * 8.3 - 2.2, y, m + s * 8.3 + 2.2, y + 1.7, 13.4, 14.6, CLAIRE, 'hbnoe'); pot(R, m + s * 8.3, y + 0.9, 14.6, 1.1)
    entablement(R, m - 13, m + 13, -6, y + 0.3, H, 1.9, 0.8); R.bloc(m - 9.5, -10, m + 9.5, y - 1, H + 1.9, H + 4.2, PIERRE, 'hsnoe')
    R.prisme(m, -4.0, 8.4, 8.2, H + 4.2, H + 6.4, 16, CLAIRE); dome(R, m, -4.0, 8.2, H + 6.4, 9.0, ARDOISE, 16, 6, OR, 0.14); R.prisme(m, -4.0, 1.3, 1.2, H + 15.2, H + 17.6, 8, CLAIRE); R.prisme(m, -4.0, 1.5, 0.1, H + 17.6, H + 19.8, 8, OR)
    p = perron(R, m - 7.6, m + 7.6, y + 1.5, zs, 14); solide(m, y / 2 - 2.6, 13, y / 2 + 4.1, 'zone-pavillon', H); solide(m, y + 1.5 + p / 2, 7.6, p / 2, 'zone-pavillon', 1.0)
    for s in (-1, 1): R.bloc(m + s * 8.6 - 1.0, y + 1.5, m + s * 8.6 + 1.0, y + 1.5 + p, 0, 1.9, CLAIRE, 'hnoe'); solide(m + s * 8.6, y + 1.5 + p / 2, 1.0, p / 2, 'zone-pavillon', 1.9)
    return p + y + 1.5


def grand(R, solide, L=204.0):
    """Grand Palais, côté avenue : longue colonnade ionique devant sa frise de mosaïque, porche à trois arches, nef de verre et dôme."""
    m, zs, zc = L / 2, 4.0, 16.2; zt = zc + 2.8
    for x0, x1 in ((17.0, m - 27.0), (m + 27.0, L - 17.0)): aile(R, x0, x1, 10, zs, zc, zt, 5.0, True, solide, 2.8)
    for x0, x1 in ((0.0, 17.0), (L - 17.0, L)): pavillon_bout(R, x0, x1, zs, zc - 0.5, zt + 3.4, 3.0, solide, 0, 5.2)
    # porche : trois arches entre des colonnes jumelées, attique à pots à feu
    y, H = 9.0, 17.6; X = (-14.0, 0.0, 14.0); mur(R, m - 27, m + 27, zs, H, y, [(m + u, 8.0, zs, 10.6, True) for u in X], 3.4, PIERRE, (66, 74, 76), True, 10); cotes(R, m - 27, m + 27, -6, y, 0, H); R.bloc(m - 27, y - 0.5, m + 27, y + 2.0, 0, zs, SOCLE, 'hnoe')
    for u in (-21.0, -7.0, 7.0, 21.0):
        for e in (-1.3, 1.3): colonne(R, m + u + e, y + 1.0, zs, 15.6, 0.72)
        R.bloc(m + u - 2.6, y, m + u + 2.6, y + 2.1, 15.6, H, PIERRE, 'bnoe'); pot(R, m + u, y + 0.9, H + 2.2, 1.5)
    entablement(R, m - 27, m + 27, -6, y + 0.9, H, 2.2, 0.9); R.bloc(m - 21, -6, m + 21, y - 1.5, H + 2.2, H + 5.0, PIERRE, 'hsnoe'); R.bloc(m - 21.5, -6, m + 21.5, y - 1.0, H + 5.0, H + 5.5, CLAIRE, 'hbnoe')
    p = perron(R, m - 21, m + 21, y + 2.0, zs, 18); solide(m, y / 2 - 2.0, 27, y / 2 + 4.0, 'zone-pavillon', H); solide(m, y + 2.0 + p / 2, 21, p / 2, 'zone-pavillon', 1.4)
    # derrière : murs hauts, nef de verre parallèle à l'avenue, transept vers le porche, dôme à la croisée
    yn = -50.0; R.bloc(2, yn - 26, L - 2, yn + 26, zt, zt + 3, FER, 'noes')
    verriere(R, 2, L - 2, yn, 50, zt + 3, 15.0, 9.5, 8, 'x', 'ab'); verriere(R, yn + 8, -8.0, m, 42, zt + 3, 16.0, 9.0, 8, 'y', 'b')
    R.prisme(m, yn, 21, 20, zt + 13, zt + 19.5, 16, FER); dome(R, m, yn, 20.5, zt + 19.5, 11.5, VERRE, 16, 5, FER, 0.14); R.prisme(m, yn, 2.6, 2.4, zt + 30.6, zt + 33.4, 8, FER); R.prisme(m, yn, 2.8, 0.1, zt + 33.4, zt + 36.4, 8, FER)
    return p + y + 2.0
