"""Volumes d'une gare et de ses abords (T387) : corps bas à baies cintrées entre deux pavillons à comble brisé et à horloge, front bas,
bouche d'un passage couvert, passerelle de fer, dôme de verre bas, fût à lanternes, grande jardinière ronde, édicule, abri, autocar arrêté,
barrière basse de ville. Volumes seulement ; ni nom, ni enseigne, ni publicité. Chaque pièce se dessine dans un `Repere` : x le long de la
façade, qui regarde vers -y. Champs : docs/lieux/fiche.md, « Croisée de rues »."""
import math

from repere import Repere
from volumes import ARDOISE, CLAIR, FER, METAL, OMBRE, PIERRE, VERRE_CLAIR, VITRE, _mur

BLANC, ZINC, VERT = (236, 236, 230), (138, 144, 150), (70, 98, 52)


def front(F, a, b, poser=None):
    """Repère posé en `a`, x vers `b`, la façade regardant à droite de ce sens."""
    return Repere(F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), poser)


def pan(R, x0, x1, z0, z1, c, d=0.0): R.plan([(x0, d, z0), (x1, d, z0), (x1, d, z1), (x0, d, z1)], c, (0, -1, 0))


def arcade(R, x0, x1, z0, z1, nb, larg, seuil, naiss, creux, c=PIERRE, cv=VITRE, d=0.0, n=6):
    """Mur percé de `nb` baies en plein cintre, renfoncées de `creux` : appui à `seuil`, naissance de l'arc à `naiss`."""
    p = (x1 - x0) / nb; r = larg / 2; x = x0
    for i in range(nb):
        m = x0 + (i + 0.5) * p; A = [(m - r * math.cos(math.pi * k / n), naiss + r * math.sin(math.pi * k / n)) for k in range(n + 1)]
        pan(R, x, m - r, z0, z1, c, d); x = m + r
        if seuil > z0: pan(R, m - r, m + r, z0, seuil, c, d); R.plan([(m - r, d, seuil), (m + r, d, seuil), (m + r, d + creux, seuil), (m - r, d + creux, seuil)], c, (0, 0, 1))
        for (u, w), (v, t) in zip(A, A[1:]):
            R.plan([(u, d, w), (v, d, t), (v, d, z1), (u, d, z1)], c, (0, -1, 0)); R.plan([(u, d, w), (v, d, t), (v, d + creux, t), (u, d + creux, w)], c, (m - (u + v) / 2, 0, naiss - (w + t) / 2 - 0.01))
        for s, sg in ((m - r, 1), (m + r, -1)): R.plan([(s, d, seuil), (s, d + creux, seuil), (s, d + creux, naiss), (s, d, naiss)], c, (sg, 0, 0))
        if cv: R.plan([(m - r, d + creux, seuil), (m + r, d + creux, seuil)] + [(u, d + creux, w) for u, w in A[::-1]], cv, (0, -1, 0))
    pan(R, x, x1, z0, z1, c, d)


def bandeau(R, x0, x1, z, h, e, c=CLAIR, d=0.0): R.bloc(x0 - e * 0.5, d - e, x1 + e * 0.5, d + 0.05, z, z + h, c, 'hbsoe')


def cadran(R, x, z, ray, d):
    """Cadran blanc sans marque : cercle de fer, douze repères, deux aiguilles."""
    rond = lambda r, e, c: R.plan([(x + r * math.cos(2 * math.pi * k / 24), d - e, z + r * math.sin(2 * math.pi * k / 24)) for k in range(24)], c, (0, -1, 0))
    rond(ray + 0.3, 0.06, OMBRE); rond(ray + 0.08, 0.1, FER); rond(ray, 0.14, BLANC)
    def trait(a, r0, r1, g, e): u, w = math.cos(a), math.sin(a); R.plan([(x + u * r - w * s, d - e, z + w * r + u * s) for r, s in ((r0, -g), (r1, -g), (r1, g), (r0, g))], FER, (0, -1, 0))
    for k in range(12): trait(math.pi * k / 6, ray * 0.78, ray * 0.94, 0.06 if k % 3 else 0.1, 0.17)
    trait(math.radians(62), -0.2, ray * 0.74, 0.07, 0.2); trait(math.radians(150), -0.2, ray * 0.5, 0.11, 0.2)


def pavillon(R, x0, x1, H, prof=16.0, nb=9):
    """Pavillon à arcades, trois rangs de fenêtres, pilastres, comble brisé à lucarnes ; au milieu, le fronton de l'horloge."""
    p, m = (x1 - x0) / nb, (x0 + x1) / 2
    arcade(R, x0, x1, 0, 6.6, nb, 3.1, 0.25, 4.0, 0.45); bandeau(R, x0, x1, 6.6, 0.6, 0.35)
    arcades_droites(R, x0, x1, nb, 7.2, H - 1.0, 2.0, [(8.3, 12.2), (14.0, 17.4), (19.0, H - 2.4)])
    for i in range(nb + 1): x = min(max(x0 + i * p, x0 + 0.45), x1 - 0.45); R.bloc(x - 0.45, -0.25, x + 0.45, 0, 7.2, H - 1.0, CLAIR, 'soe')
    bandeau(R, x0, x1, H - 1.0, 1.0, 0.85)
    A, B, h = [(x0, 0), (x1, 0), (x1, prof), (x0, prof)], [(x0 + 2.6, 2.6), (x1 - 2.6, 2.6), (x1 - 2.6, prof - 2.6), (x0 + 2.6, prof - 2.6)], 6.6
    for i, n in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))): j = (i + 1) % 4; R.plan([(*A[i], H), (*A[j], H), (*B[j], H + h), (*B[i], H + h)], ARDOISE, (*n, 0.4))
    R.plan([(*q, H + h) for q in B], ZINC, (0, 0, 1))
    R.bloc(x0 + 2.4, 2.4, x1 - 2.4, prof - 2.4, H + h, H + h + 0.35, ZINC, 'hsoe')
    for i in range(nb):
        if i == nb // 2: continue
        x = x0 + (i + 0.5) * p; R.bloc(x - 0.95, 0.35, x + 0.95, 2.4, H, H + 3.1, CLAIR, 'soe'); pan(R, x - 0.55, x + 0.55, H + 0.7, H + 2.5, VITRE, 0.32)
        R.plan([(x - 1.15, 0.25, H + 3.1), (x + 1.15, 0.25, H + 3.1), (x, 0.25, H + 3.9)], CLAIR, (0, -1, 0))
        for sg in (-1, 1): R.plan([(x + sg * 1.15, 0.25, H + 3.1), (x, 0.25, H + 3.9), (x, 2.0, H + 3.9), (x + sg * 1.15, 1.6, H + 3.1)], ZINC, (sg * 0.6, 0, 1))
    # le corps de l'horloge et son fronton
    R.bloc(m - 4.6, -0.7, m + 4.6, 3.4, H, H + 5.6, PIERRE, 'soe'); bandeau(R, m - 4.6, m + 4.6, H + 5.6, 0.45, 0.4, CLAIR, -0.7)
    for sg in (-1, 1): R.bloc(m + sg * 3.9 - 0.5, -1.0, m + sg * 3.9 + 0.5, -0.7, H, H + 5.6, CLAIR, 'soe')
    R.plan([(m - 5.0, -1.0, H + 6.05), (m + 5.0, -1.0, H + 6.05), (m, -1.0, H + 8.6)], CLAIR, (0, -1, 0))
    for sg in (-1, 1): R.plan([(m + sg * 5.2, -1.2, H + 6.05), (m, -1.2, H + 8.8), (m, 3.4, H + 8.8), (m + sg * 5.2, 3.4, H + 6.05)], ARDOISE, (sg * 0.55, 0, 1))
    cadran(R, m, H + 2.8, 2.1, -0.7)


def arcades_droites(R, x0, x1, nb, z0, z1, larg, rangs, d=0.0, c=PIERRE, creux=0.35):
    """`nb` travées de fenêtres droites, calées sur celles de l'arcade du dessous."""
    p = (x1 - x0) / nb
    for i in range(nb):
        m = x0 + (i + 0.5) * p; a, b = m - larg / 2, m + larg / 2; pan(R, m - p / 2, a, z0, z1, c, d); pan(R, b, m + p / 2, z0, z1, c, d); z = z0
        for u, v in rangs:
            pan(R, a, b, z, u, c, d); pan(R, a, b, u, v, VITRE, d + creux); z = v
            for x, sg in ((a, 1), (b, -1)): R.plan([(x, d, u), (x, d + creux, u), (x, d + creux, v), (x, d, v)], c, (sg, 0, 0))
            for h, k in ((u, 1), (v, -1)): R.plan([(a, d, h), (b, d, h), (b, d + creux, h), (a, d + creux, h)], c, (0, 0, k))
        pan(R, a, b, z, z1, c, d)


def gare(R, v):
    """La façade : `pavillons` [[x0, x1], [x0, x1]] d'est en ouest, `centre` [x0, x1, avancée], hauteurs `haut` et `haut_centre`, `baies` du
    centre ; entre centre et pavillons, un corps de liaison en retrait. Rend les pieds de murs, dans ce repère."""
    H, h = v['haut'], v['haut_centre']; c0, c1, av = v['centre']; est, ouest = v['pavillons']; pieds = []; nb = v['baies']
    for a, b in (est, ouest): pavillon(R, a, b, H); pieds.append((a, 0, b, 0))
    arcade(R, c0, c1, 0, 6.3, nb, 3.5, 0.2, 3.7, 0.5, d=-av); bandeau(R, c0, c1, 6.3, 0.5, 0.35, d=-av)
    arcade(R, c0, c1, 6.8, 12.2, nb, 3.0, 7.7, 9.9, 0.4, d=-av); bandeau(R, c0, c1, 12.2, 0.4, 0.3, d=-av)
    arcade(R, c0, c1, 12.6, h - 0.7, nb, 1.7, 13.0, 14.0, 0.3, d=-av, n=4); bandeau(R, c0, c1, h - 0.7, 0.7, 0.7, d=-av)
    R.plan([(c0, -av, h), (c1, -av, h), (c1, 7, h), (c0, 7, h)], ZINC, (0, 0, 1)); pieds.append((c0, -av, c1, -av))
    # la verrière des voies, en retrait
    R.plan([(c0, 7, h), (c1, 7, h), (c1, 24, h + 6.5), (c0, 24, h + 6.5)], VERRE_CLAIR, (0, -0.4, 1))
    for i in range(nb + 1): x = c0 + (c1 - c0) * i / nb; R.plan([(x - 0.12, 7, h + 0.1), (x + 0.12, 7, h + 0.1), (x + 0.12, 24, h + 6.6), (x - 0.12, 24, h + 6.6)], METAL, (0, -0.4, 1))
    for a, b in ((c1, est[0]), (ouest[1], c0)):
        e = v['retrait']; arcade(R, a, b, 0, 6.6, 3, 3.6, 0.2, 3.8, 0.5, d=e); bandeau(R, a, b, 6.6, 0.6, 0.3, d=e); arcades_droites(R, a, b, 3, 7.2, h + 1.2, 2.0, [(8.3, 12.2), (13.6, h - 0.2)], e); bandeau(R, a, b, h + 1.2, 0.8, 0.6, d=e); pieds.append((a, e, b, e))
        R.plan([(a, e, h + 2), (b, e, h + 2), (b, 20, h + 4), (a, 20, h + 4)], ZINC, (0, -0.1, 1))
    for x, sg, d in ((c0, -1, -av), (c1, 1, -av)): R.plan([(x, d, 0), (x, 7, 0), (x, 7, h), (x, d, h)], PIERRE, (sg, 0, 0))
    for x, sg in ((est[0], -1), (ouest[1], 1)): R.plan([(x, 0, 0), (x, 16, 0), (x, 16, H), (x, 0, H)], PIERRE, (sg, 0, 0))
    # les longs côtés, sur les rues qui montent
    bas = dict(pas=6.0, larg=2.2, rangs=[(1.2, 5.0), (8.3, 12.2), (14.0, 17.4)], creux=0.35, c=VITRE)
    for a, b in (((est[1], 0), v['flancs'][0]), (v['flancs'][1], (ouest[0], 0))): _mur(R, a, b, 0, H - 0.6, PIERRE, bas); pieds.append((*a, *b))
    return pieds


def front_bas(R, L, H, prof=12.0):
    """Front néoclassique bas et long : soubassement, deux rangs de fenêtres hautes, corniche, toit d'ardoise bas."""
    nb = max(1, round(L / 5.0)); arcades_droites(R, 0, L, nb, 0, H - 0.8, 1.7, [(1.6, 4.6), (7.4, 11.0), (12.6, 14.6)]); bandeau(R, 0, L, 5.6, 0.45, 0.25); bandeau(R, 0, L, H - 0.8, 0.8, 0.6)
    R.plan([(0, 0, H), (L, 0, H), (L, prof / 2, H + 3.0), (0, prof / 2, H + 3.0)], ARDOISE, (0, -0.5, 1))
    for x, sg in ((0, -1), (L, 1)): R.plan([(x, 0, 0), (x, prof, 0), (x, prof, H), (x, prof / 2, H + 3.0), (x, 0, H)], PIERRE, (sg, 0, 0))


def bouche_passage(R, L, H, prof=7.0):
    """Entrée d'un passage couvert : une haute arche sur toute la travée, la galerie en profondeur sous un berceau de verre."""
    r, zn = 2.7, 4.6; m = L / 2; arcade(R, 0, L, 0, 8.4, 1, 2 * r, 0.0, zn, prof, cv=(74, 72, 66), n=8); bandeau(R, 0, L, 8.4, 0.5, 0.4)
    arcades_droites(R, 0, L, 2, 8.9, H - 0.8, 1.7, [(9.8, 12.6), (14.0, 16.6), (18.0, 20.4)]); bandeau(R, 0, L, H - 0.8, 0.8, 0.6); R.plan([(0, 0, H), (L, 0, H), (L, 5, H + 3), (0, 5, H + 3)], ARDOISE, (0, -0.5, 1))
    for y in (2.2, 4.4, prof - 0.05):                                              # arcs de fer de la galerie, et la clarté du fond
        for sg in (-1, 1): R.bloc(m + sg * (r - 0.12) - 0.12, y - 0.1, m + sg * (r - 0.12) + 0.12, y + 0.1, 0, zn, FER, 'soe')
    pan(R, m - 1.7, m + 1.7, 0.2, 4.4, (176, 178, 164), prof - 0.12)


def passerelle_fer(F, f):
    """Passerelle de fer à treillis, galerie vitrée et toit à deux pans, de `a` à `b`."""
    a, b = f['a'], f['b']; L = math.dist(a, b); w = f['large'] / 2; z0, z1 = f['z0'], f['z1']; R = Repere(F, *a, math.atan2(b[1] - a[1], b[0] - a[0])); nb = max(3, round(L / 2.6)); p = L / nb
    R.bloc(0, -w, L, w, z0, z0 + 0.45, FER, 'hbsn'); R.bloc(0, -w + 0.15, L, w - 0.15, z0 + 1.9, z1 - 0.3, VERRE_CLAIR, 'sn'); R.bloc(0, -w + 0.12, L, w - 0.12, z0 + 0.45, z0 + 1.9, (70, 76, 84), 'sn'); R.bloc(0, -w - 0.1, L, w + 0.1, z1 - 0.3, z1, FER, 'bsn')
    for s in (-1, 1):
        R.plan([(0, s * (w + 0.25), z1), (L, s * (w + 0.25), z1), (L, 0, z1 + 1.3), (0, 0, z1 + 1.3)], ZINC, (0, s * 0.5, 1)); y = s * (w + 0.02)
        for i in range(nb + 1): R.plan([(i * p - 0.09, y, z0), (i * p + 0.09, y, z0), (i * p + 0.09, y, z1), (i * p - 0.09, y, z1)], FER, (0, s, 0))
        for i in range(nb):
            for u, v in ((i * p, i * p + p), (i * p + p, i * p)): R.plan([(u - 0.07, y, z0 + 0.4), (u + 0.07, y, z0 + 0.4), (v + 0.07, y, z0 + 1.9), (v - 0.07, y, z0 + 1.9)], FER, (0, s, 0))


def lentille(F, solide, x, y, ray, haut, n=20):
    """Dôme de verre bas à l'arête douce, à méridiens et parallèles d'acier blanc : une calotte simple, pas l'œuvre réelle."""
    P = lambda k, i, e=0.0: (x + (ray * math.cos(math.pi / 2 * k / 4) + e) * math.cos(2 * math.pi * i / n), y + (ray * math.cos(math.pi / 2 * k / 4) + e) * math.sin(2 * math.pi * i / n), 0.45 + (haut - 0.45) * math.sin(math.pi / 2 * k / 4) + e)
    F.prisme(x, y, ray + 0.15, ray + 0.15, 0, 0.45, n, (176, 172, 162), True)
    for k in range(4):
        for i in range(n):
            am = 2 * math.pi * (i + 0.5) / n; z = math.sin(math.pi / 2 * (k + 0.5) / 4); q = [P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i)]; F.plan(q if k < 3 else q[:3], [(96, 124, 128), (110, 138, 142), (128, 154, 158), (146, 170, 172)][k], (math.cos(am), math.sin(am), z * 2))
            if i % 2 == 0:                                                         # méridien : une latte posée sur le verre
                a, b = P(k, i, 0.03), P(k + 1, i, 0.03); t = (-math.sin(2 * math.pi * i / n) * 0.07, math.cos(2 * math.pi * i / n) * 0.07); F.plan([(a[0] - t[0], a[1] - t[1], a[2]), (a[0] + t[0], a[1] + t[1], a[2]), (b[0] + t[0], b[1] + t[1], b[2]), (b[0] - t[0], b[1] - t[1], b[2])], BLANC, (math.cos(am), math.sin(am), 1))
    for k in (1, 2):
        for i in range(n): a, b, c, d = P(k, i, 0.03), P(k, i + 1, 0.03), P(k + 0.07, i + 1, 0.03), P(k + 0.07, i, 0.03); F.plan([a, b, c, d], BLANC, (math.cos(2 * math.pi * (i + 0.5) / n), math.sin(2 * math.pi * (i + 0.5) / n), 1))
    for k in range(8):                                                             # seize côtés : huit boîtes tournées
        a = math.pi * k / 8; r = ray + 0.15; solide(x, y, r * math.cos(math.pi / 16), r * math.sin(math.pi / 16), 'zone-pavillon', 2.2, math.cos(a), math.sin(a))


def fut(F, solide, x, y):
    """Grand fût de pierre cannelé, sur un socle à deux marches, couronné de quatre lanternes : élément original du parvis."""
    F.prisme(x, y, 1.5, 1.5, 0, 0.28, 12, (176, 172, 162), True); F.prisme(x, y, 1.1, 1.0, 0.28, 0.9, 12, CLAIR, True); F.prisme(x, y, 0.62, 0.52, 0.9, 4.2, 12, PIERRE); F.prisme(x, y, 0.52, 0.82, 4.2, 4.6, 12, CLAIR, True)
    for k in range(4):
        a = math.pi * (k / 2 + 0.25); u, v = x + math.cos(a) * 0.75, y + math.sin(a) * 0.75
        F.prisme(u, v, 0.05, 0.05, 4.6, 5.0, 4, FER); F.prisme(u, v, 0.14, 0.22, 5.0, 5.5, 6, (238, 230, 206)); F.prisme(u, v, 0.26, 0.02, 5.5, 5.78, 6, FER)
    F.prisme(x, y, 0.3, 0.0, 4.6, 6.1, 8, CLAIR)
    for k in range(3): a = math.pi * k / 6; solide(x, y, 1.45, 0.42, 'zone-pavillon', 4.6, math.cos(a), math.sin(a)); solide(x, y, 0.42, 1.45, 'zone-pavillon', 4.6, math.cos(a), math.sin(a))


def bac_rond(F, solide, x, y, ray):
    """Grande jardinière ronde de pierre plantée bas."""
    n = 14; F.prisme(x, y, ray, ray + 0.12, 0, 0.62, n, CLAIR); F.prisme(x, y, ray + 0.12, ray - 0.18, 0.62, 0.66, n, PIERRE); F.prisme(x, y, ray - 0.2, ray - 0.5, 0.6, 1.05, n, VERT); F.prisme(x, y, ray - 0.5, 0.15, 1.05, 1.5, n, (84, 114, 60), True)
    for k in range(4): a = math.pi * k / 4; solide(x, y, ray, ray * 0.41, 'zone-pavillon', 1.2, math.cos(a), math.sin(a))


def edicule(R, hw, hh, h):
    """Petit pavillon de verre et d'acier (accès du sous-sol)."""
    R.bloc(-hw, -hh, hw, hh, 0, 0.3, (150, 148, 142), 'snoe'); R.bloc(-hw + 0.05, -hh + 0.05, hw - 0.05, hh - 0.05, 0.3, h - 0.4, VERRE_CLAIR, 'snoe'); R.bloc(-hw - 0.4, -hh - 0.4, hw + 0.4, hh + 0.4, h - 0.4, h, METAL, 'hbsnoe')
    for a, b, faces in ((-1, 1, 'x'), (0, 0, 'y')):
        L, D = (hw, hh) if faces == 'x' else (hh, hw); nb = max(2, round(2 * L / 2.2))
        for i in range(nb + 1):
            s = -L + 2 * L * i / nb
            for e in (-D, D): (lambda q: R.bloc(*q, 0.3, h - 0.4, BLANC, 'snoe'))((s - 0.06, e - 0.06, s + 0.06, e + 0.06) if faces == 'x' else (e - 0.06, s - 0.06, e + 0.06, s + 0.06))
    R.solide(0, 0, hw, hh, 'zone-pavillon', h)


def abri(R):
    """Abri d'arrêt : dos et côtés de verre, toit mince, assise haute ; aucun panneau. Ouvert vers -y."""
    R.bloc(-2.1, 0.6, 2.1, 0.66, 0.25, 2.2, (150, 172, 174), 'sn'); R.bloc(-2.3, -0.8, 2.3, 0.8, 2.3, 2.42, (84, 88, 92), 'hbsnoe'); R.bloc(-1.5, 0.25, 1.5, 0.5, 0.7, 0.76, (120, 104, 82), 'hbsoe')
    for x in (-2.1, 0.0, 2.1): R.bloc(x - 0.05, 0.55, x + 0.05, 0.65, 0, 2.3, (84, 88, 92), 'snoe')
    R.solide(0, 0.45, 2.15, 0.25, 'zone-pavillon', 2.4)


def autocar(R, c=(226, 224, 214)):
    """Autocar à l'arrêt, sans numéro ni publicité, long de 12 m le long de x."""
    R.bloc(-6, -1.25, 6, 1.25, 0.35, 1.25, (84, 104, 98), 'snoeb'); R.bloc(-6, -1.25, 6, 1.25, 1.25, 2.95, c, 'hsnoe')
    for s in (-1, 1):
        for i in range(6): x = -5.6 + i * 1.88; R.plan([(x, s * 1.27, 1.45), (x + 1.7, s * 1.27, 1.45), (x + 1.7, s * 1.27, 2.55), (x, s * 1.27, 2.55)], (52, 60, 66), (0, s, 0))
        for x in (-3.8, 3.6): R.plan([(x + 0.5 * math.cos(math.pi * k / 5), s * 1.28, 0.5 + 0.5 * math.sin(math.pi * k / 5)) for k in range(10)], (30, 30, 32), (0, s, 0))
        R.plan([(s * 6.02, -1.1, 1.35), (s * 6.02, 1.1, 1.35), (s * 6.02, 1.1, 2.7), (s * 6.02, -1.1, 2.7)], (52, 60, 66), (s, 0, 0))
        for y in (-0.9, 0.9): R.plan([(s * 6.03, y - 0.18, 0.7), (s * 6.03, y + 0.18, 0.7), (s * 6.03, y + 0.18, 0.9), (s * 6.03, y - 0.18, 0.9)], (240, 236, 214) if s > 0 else (150, 36, 32), (s, 0, 0))
    R.solide(0, 0, 6, 1.25, 'zone-pavillon', 3.0)


def barriere(R, L, c=(58, 66, 62)):
    """Barrière basse de ville le long de x, 1 m de haut : poteaux, deux lisses, croisillons."""
    k = max(1, round(L / 1.9)); p = L / k
    for i in range(k + 1): x = i * p; R.bloc(x - 0.05, -0.05, x + 0.05, 0.05, 0, 1.05, c, 'hsnoe')
    for z in (0.22, 0.92): R.bloc(0, -0.03, L, 0.03, z, z + 0.07, c, 'hsn')
    for i in range(k):
        for a, b in ((0.25, 0.92), (0.92, 0.25)):
            for s in (-1, 1): R.plan([(i * p, s * 0.02, a), (i * p + p, s * 0.02, b), (i * p + p, s * 0.02, b + 0.06), (i * p, s * 0.02, a + 0.06)], c, (0, s, 0))
    R.solide(L / 2, 0, L / 2, 0.1, 'zone-borne', 1.0)
