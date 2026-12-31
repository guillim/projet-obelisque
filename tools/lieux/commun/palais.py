"""Palais de l'avenue Winston-Churchill (T490), en volumes à couleurs de sommet : pièces droites (mur percé, colonnade, balustrade, voûte et dôme),
puis pavillons et ailes ; les façades sont dans `petit_palais.py` et `grand_palais.py`. Repère de chaque façade : x le long du mur, y vers l'avenue, 0 au nu de la colonnade. Cotes : docs/details-champs.md."""
import math

from zones_outils import VERS_SOLEIL, lin

PIERRE, CLAIRE, SOCLE, OMBRE = (217, 207, 186), (229, 221, 203), (188, 178, 158), (172, 160, 138)
VITRE, VERRE, FER, ARDOISE, OR = (58, 70, 80), (142, 158, 152), (124, 146, 122), (92, 102, 114), (196, 158, 76)
MOSAIQUE = ((168, 128, 96), (184, 154, 104), (128, 134, 122), (176, 142, 104))


def mur(R, x0, x1, z0, z1, y=0.0, baies=(), prof=0.6, c=PIERRE, fond=VITRE, croisee=True, nb=8, fer=FER, kf=1.0):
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
            for u in ((m,) if l < 3 else (m - l / 4, m, m + l / 4)): R.plan([(u - t, f, b), (u + t, f, b), (u + t, f, haut - 0.3 - abs(u - m) * 0.5), (u - t, f, haut - 0.3 - abs(u - m) * 0.5)], fer, n, kf)
            R.plan([(a, f, h - t), (e, f, h - t), (e, f, h + t), (a, f, h + t)], fer, n, kf)
        x = e
    if x1 > x + 1e-3: P(x, x1, z0, z1)


def cotes(R, x0, x1, y0, y1, z0, z1, c=PIERRE):
    """Les deux retours d'un avant-corps."""
    for x, s in ((x0, -1), (x1, 1)): R.plan([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], c, (s, 0, 0))


def colonne(R, x, y, z0, z1, r=0.62, n=7):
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
        R.bloc(x0, y - giron if i else y0, x1, y, 0, z, CLAIRE if i % 2 else PIERRE, 'hnoe')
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


def _verre(R, v):
    """Un pan de verre qui tourne le dos au soleil ne reçoit que le ciel et virait au bleu franc : le jour de la nef passe au travers."""
    a = R.v(v[0], v[1]); m = math.sqrt(sum(q * q for q in v)); return VERRE if v[2] < 0.5 * m or a[0] * VERS_SOLEIL[0] + a[1] * VERS_SOLEIL[1] + v[2] * VERS_SOLEIL[2] > 0.05 * m else [q * f for q, f in zip(lin(VERRE), (3.2, 2.2, 1.45))]


def verriere(R, x0, x1, y, l, z0, h, pas=8.0, m=8, selon='x', pignons='', cache=0):
    """Berceau de verre et de fer : axe le long de x (ou de y), carreaux d'un ton un peu différent, une ferme à chaque travée. Les `cache` premiers
    pans, à l'arrière d'un bâtiment dont on ne fait pas le tour, ne sont pas dessinés."""
    n = max(1, round((x1 - x0) / pas)); p = (x1 - x0) / n
    Q = lambda s, k, e=0.0: ((lambda t: (s, y - (l / 2 + e) * math.cos(t), z0 + (h + e) * math.sin(t)) if selon == 'x' else (y - (l / 2 + e) * math.cos(t), s, z0 + (h + e) * math.sin(t)))(math.pi * k / m))
    for i in range(n):
        a, b = x0 + i * p, x0 + (i + 1) * p
        for k in range(cache, m):
            t = math.pi * (k + 0.5) / m; v = (0, -math.cos(t), math.sin(t)) if selon == 'x' else (-math.cos(t), 0, math.sin(t))
            R.plan([Q(a, k), Q(b, k), Q(b, k + 1), Q(a, k + 1)], _verre(R, v), v, 0.9 + 0.14 * ((i * 3 + k * 5) % 4) / 3); R.plan([Q(a, k, 0.15), Q(a + 0.55, k, 0.15), Q(a + 0.55, k + 1, 0.15), Q(a, k + 1, 0.15)], FER, v)
    for s, g in ((x0, 'a'), (x1, 'b')):                                          # verrières des bouts, en éventail
        if g not in pignons: continue
        v = (-1 if g == 'a' else 1, 0, 0) if selon == 'x' else (0, -1 if g == 'a' else 1, 0); c = (s, y, z0) if selon == 'x' else (y, s, z0)
        for k in range(m): R.plan([c, Q(s, k), Q(s, k + 1)], VERRE, v, 0.72 + 0.2 * (k % 2))


def aile(R, x0, x1, nb, zs, zc, zt, retrait, frise, solide, corniche=2.3):
    """Aile à colonnade : socle, galerie de `retrait` m derrière les colonnes, mur du fond à hautes baies sous sa frise, entablement, balustrade."""
    l = (x1 - x0) / nb
    mur(R, x0, x1, 0, zs, 0.9, [(x0 + (i + 0.5) * l, 1.5, 0.9, zs - 1.0, False) for i in range(nb)], 0.45, SOCLE); R.bloc(x0, -retrait, x1, 1.05, zs - 0.35, zs, CLAIRE, 'hbn')
    mur(R, x0, x1, zs, zt, -retrait, [(x0 + (i + 0.5) * l, l * 0.42, zs + 0.8, zs + (zc - zs) * 0.62, True) for i in range(nb)], 0.5, PIERRE, nb=5)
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
