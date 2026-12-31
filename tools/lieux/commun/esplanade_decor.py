"""Arbres, mobilier et vie du lieu `esplanade` (T785, étape 4) : les mails de tilleuls à leur maille relevée, sous une voûte continue ;
candélabres, bancs, corbeilles, bornes, potelets, arceaux ; deux terrains de pétanque. Choix et coûts : docs/details-esplanade.md."""
import math

import numpy as np

import zones_royale_platanes as PL
from mobilier_rue import deux_roues, rue
from zones_outils import VERS_SOLEIL, Maille

MAILLE = 5.25                        # m : le pas des quinconces, dans les deux sens
MAIL = (60.0, 125.0, 127.0, 490.0)   # |x| et y des quinconces
DESSOUS = 4.5                        # m : aucune feuille de tilleul plus bas, la caméra du jeu passe dessous
DEBORD = 1.9                         # m : de l'axe du tronc à la carte d'une rive
TEINTE = (1.0, 1.12, 0.92)           # feuillage du tilleul argenté : plus froid que le platane
ECORCE = (0.29, 0.262, 0.222)        # linéaire : gris brun clair
NIVEAUX = [['tilleul-loin', 20.0], ['', 260.0]]
TERRAINS = ((95.0, 244.0), (95.0, 380.0), (-90.0, 237.0))      # milieu des clairières où l'on joue à la pétanque
JEU = 6.6                            # m : du rond au cochonnet
ACIER, BUIS = (168, 172, 176), (206, 120, 44)
KIOSQUE = (-83.8, 213.8, 3.0, 1.25)  # le comptoir ambulant du relevé : milieu, demi-longueur, demi-profondeur (estimées)


def du_mail(a): x, y = a['p']; return a.get('genre') == 'Tilia' and MAIL[0] < abs(x) < MAIL[1] and MAIL[2] < y < MAIL[3]


def bois():
    """Le fût droit d'un tilleul de mail et ses charpentières, puis le même de loin : (nom, maillage)."""
    A = {'position': 3, 'normal': 3, 'color': 3}; pres, loin = Maille(A), Maille(A); ton = lambda k: [c * k for c in ECORCE]
    av = None
    for z, r, k in ((0.0, 0.31, 0.62), (0.3, 0.2, 0.85), (2.2, 0.165, 1.0), (4.4, 0.15, 0.7)):
        n = PL._anneau(pres, (0.0, 0.0, z), r, 7, 1.0, uni=ton(k))
        if av is not None: PL._manchon(pres, av, n, 7)
        av = n
    for i in range(3):
        a = 0.4 + i * 2.0944; c, s = math.cos(a), math.sin(a)
        b = [PL._anneau(pres, p, r, 3, 1.0, a, ton(k)) for p, r, k in (((0.06 * c, 0.06 * s, 3.3 + 0.2 * (i % 2)), 0.1, 0.8), ((1.5 * c, 1.5 * s, 6.6), 0.03, 0.4))]; PL._manchon(pres, *b, 3)
    b = [PL._anneau(loin, (0.0, 0.0, z), r, 3, 1.0, uni=ton(k)) for z, r, k in ((0.0, 0.22, 0.8), (5.6, 0.14, 0.8))]; PL._manchon(loin, *b, 3)
    return [('tilleul', pres), ('tilleul-loin', loin)]


def carte(H, r, c, n, w, l, h, lum):
    """Une touffe d'une face, tournée vers `n`, large de `l` le long de l'horizontale et haute de `h` le long de `w`."""
    u = (w[1] * n[2] - w[2] * n[1], w[2] * n[0] - w[0] * n[2], w[0] * n[1] - w[1] * n[0]); P = [tuple(c[i] + a * u[i] * l / 2 + b * w[i] * h / 2 for i in range(3)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    case = int(r.rand() * 2); u0, u1 = (case * PL.CASE_U + 1.5) / PL.L_AT, ((case + 1) * PL.CASE_U - 1.5) / PL.L_AT
    if r.rand() < 0.5: u0, u1 = u1, u0
    vb, vh = 1 - 1.5 / PL.H_AT, 1.5 / PL.H_AT
    H.face(P, n, uv=[(u0, vb), (u1, vb), (u1, vh), (u0, vh)], color=[[q * e * (0.8 if i < 2 else 1.1) for q, e in zip(lum, TEINTE)] for i in range(4)])


def couronne(H, x, y, haut, voisins):
    """La part de voûte d'un tilleul : un dessous sombre, puis vers chacun des quatre côtés une carte au coeur si le voisin la prolonge, en rive et au soleil sinon."""
    r = np.random.RandomState((int(abs(x) * 10) * 7919 + int(abs(y) * 10) + (x < 0)) % 2 ** 31); ton = 0.92 + 0.16 * r.rand(); zb = DESSOUS + 0.5 * r.rand(); V = haut - zb; ombre = H.o.a_l_ombre(x, y, haut - 1.5)
    a = r.rand() * 6.283; i = 0.14 * r.rand(); n = (math.cos(a) * math.sin(i), math.sin(a) * math.sin(i), -math.cos(i)); w = (-math.sin(a), math.cos(a), 0.0)
    carte(H, r, (x, y, zb + 3.8 * math.sin(i)), n, w, 7.6, 7.6, [q * ton for q in (0.5, 0.58, 0.4)])
    for (dx, dy), pris in voisins.items():
        nl = dx * VERS_SOLEIL[0] + dy * VERS_SOLEIL[1]; g = 0.35 * (r.rand() - 0.5); c, s = math.cos(g), math.sin(g); n = (dx * c - dy * s, dx * s + dy * c, 0.0)
        if pris: d, k, l, h = 0.25 + 0.5 * r.rand(), 0.5, 7.0, V
        else: d, k, l, h = DEBORD + 0.4 * r.rand(), 0.0, 6.6, V + 0.2
        if ombre: lum = (0.44, 0.5, 0.5)
        elif pris: lum = (0.5 + 0.12 * max(0.0, nl), 0.56 + 0.12 * max(0.0, nl), 0.44)
        else: lum = (0.66 + 0.34 * max(0.0, nl), 0.7 + 0.32 * max(0.0, nl), 0.6 + 0.24 * max(0.0, nl))
        carte(H, r, (x + dx * d, y + dy * d, zb + h / 2 + 0.3 * k), n, (0.0, 0.0, 1.0), l, h, [q * ton for q in lum])


def mails(B, arbres):
    """Les tilleuls des quinconces, tous, à leur place : l'alignement relevé se lit dans les deux sens. Leur cime est tenue, comme sur un mail taillé."""
    P = [tuple(round(v, 2) for v in a['p']) for a in arbres]; jouable = B.p.elargir(B.p.jouable, 1.0)
    for a, (x, y) in zip(arbres, P):
        haut = min(11.6, max(9.4, 10.4 + 0.12 * ((a.get('haut') or 10) - 10))); ech = min(1.12, max(0.85, (a.get('circ') or 95) / 100)); rot = round(((int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100) / 100 * 6.283, 3)
        vois = {(dx, dy): any(0 < (q[0] - x) * dx + (q[1] - y) * dy < 1.5 * MAILLE and abs((q[0] - x) * dy) + abs((q[1] - y) * dx) < 1.5 for q in P) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))}
        B.poses.setdefault('tilleul', []).extend([x, 0.0, -y, rot, round(ech, 3)]); couronne(B.H, x, y, haut, vois); B.troncs.append((x, y, 'platane')); B.prendre(x, y, 0.45)
        if B.p.lire(jouable, x, y): B.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)


def rive(B, x, y, dy, loin=12.0):
    """Le bord de la chaussée depuis (x, y) dans le sens `dy`, ou rien."""
    return next((y + dy * k * 0.1 for k in range(int(loin * 10)) if B.p.lire(B.p.chaussee, x, y + dy * k * 0.1)), None)


def kiosque(B):
    """Une roulotte de bois brun, au bord du mail, le comptoir ouvert sur la rue de Grenelle ; sans nom peint."""
    x, y, a, b = KIOSQUE; F, s, _ = B.boite(0.0)(x, y); bois, sombre, clair, toile, creme = (84, 60, 46), (44, 33, 28), (122, 92, 68), (150, 108, 76), (226, 214, 188)
    u, v, z0, z1 = -2.35, 1.15, 1.08, 2.1; n = -b
    # caisse, sur un soubassement en retrait ; le comptoir est un vrai creux de 60 cm
    F.bloc(-a + 0.12, n + 0.12, a - 0.12, b - 0.12, 0.0, 0.32, sombre, 'snoe'); F.bloc(-a, n, a, b, 0.32, 2.5, bois, 'noeb')
    for x0, x1, c, d in ((-a, u, 0.32, 2.5), (v, a, 0.32, 2.5), (u, v, 0.32, z0), (u, v, z1, 2.5)): F.plan([(x0, n, c), (x1, n, c), (x1, n, d), (x0, n, d)], bois, (0, -1, 0))
    f = n + 0.6; F.plan([(u, f, z0), (v, f, z0), (v, f, z1), (u, f, z1)], (150, 112, 76), (0, -1, 0)); F.plan([(u, n, z1), (v, n, z1), (v, f, z1), (u, f, z1)], sombre, (0, 0, -1))
    for q, g in ((u, 1), (v, -1)): F.plan([(q, n, z0), (q, f, z0), (q, f, z1), (q, n, z1)], sombre, (g, 0, 0))
    F.bloc(u + 0.1, f - 0.16, v - 0.1, f, 1.62, 1.66, clair, 'sbh')
    for i in range(7): q = u + 0.36 + i * 0.46; F.prisme(q, f - 0.09, 0.07, 0.06, 1.66, 1.84 + 0.05 * (i % 2), 5, ((206, 150, 70), (170, 60, 44), (232, 220, 190))[i % 3], True)
    F.bloc(u - 0.08, n - 0.26, v + 0.08, f, z0 - 0.07, z0, clair, 'hsoeb')
    F.bloc(u + 0.35, n + 0.12, u + 1.0, n + 0.5, z0, z0 + 0.34, (176, 180, 182), 'hsoe'); F.bloc(v - 0.95, n + 0.05, v - 0.4, n + 0.35, z0, z0 + 0.2, creme, 'hsoe')
    # montants et traverses : la caisse se lit en panneaux
    for q in (-a, u - 0.09, v, a - 0.09): F.bloc(q, n - 0.035, q + 0.09, n, 0.32, 2.5, clair, 'soe')
    for c in (0.36, 2.36): F.bloc(-a, n - 0.03, a, n, c, c + 0.08, clair, 'shb'); F.bloc(-a, b, a, b + 0.03, c, c + 0.08, clair, 'nhb')
    for q in (-a, -1.05, 0.96, a - 0.09): F.bloc(q, b, q + 0.09, b + 0.035, 0.32, 2.5, clair, 'noe')
    F.bloc(a, -0.45, a + 0.03, 0.4, 0.36, 2.25, sombre, 'enhs'); F.bloc(-a - 0.03, -0.8, -a, 0.8, 1.2, 2.0, sombre, 'onhs')
    # banne brune à lambrequin, toit bas à rive claire
    e, h, l = n - 0.95, 2.46, 2.27
    for k, w in ((1, 0.0), (-1, 0.02)): F.plan([(u - 0.15, n, h - w), (v + 0.15, n, h - w), (v + 0.15, e, l + 0.06 - w), (u - 0.15, e, l + 0.06 - w)], toile if k > 0 else sombre, (0, 0, k))
    for c, d, w, t in ((l - 0.16, l + 0.06, 0.0, toile), (l - 0.2, l - 0.16, 0.0, creme), (l + 0.02, l + 0.06, 0.005, creme)): F.plan([(u - 0.15, e - w, c), (v + 0.15, e - w, c), (v + 0.15, e - w, d), (u - 0.15, e - w, d)], t, (0, -1, 0))
    for q, g in ((u - 0.15, -1), (v + 0.15, 1)): F.plan([(q, n, h), (q, e, l + 0.06), (q, e, l - 0.2)], toile, (g, 0, 0))
    F.bloc(-a - 0.16, n - 0.16, a + 0.16, b + 0.16, 2.5, 2.62, creme, 'snoeb')
    for k in (1, -1): F.plan([(-a - 0.16, k * (b + 0.16), 2.62), (a + 0.16, k * (b + 0.16), 2.62), (a + 0.16, 0.0, 2.86), (-a - 0.16, 0.0, 2.86)], (188, 176, 152), (0, k * 0.17, 1))
    for g in (1, -1): F.plan([(g * (a + 0.16), n - 0.16, 2.62), (g * (a + 0.16), b + 0.16, 2.62), (g * (a + 0.16), 0.0, 2.86)], creme, (g, 0, 0))
    s(0.0, -0.13, a, b + 0.13, 'zone-kiosque', 2.8); B.prendre(x, y, a + 0.4); B.ombre(x, y, a, b, 2.7, 0.7)


def meubler(B):
    """Candélabres, corbeilles, potelets et arceaux du relevé ; bancs entre deux troncs, face à la pelouse ou à la clairière ; bornes aux bouts des mails."""
    p = B.p; points = lambda k: [tuple(round(v, 2) for v in B.points(a)) for a in B.d.get(k, [])]
    libre = lambda x, y, ray: B.ok(x, y, ray) and B.degage(x, y, ray * 0.6) and p.lire(p.jouable, x, y) and not (abs(x) < 9.5 and y > 485)
    def piece(nom, x, y): F, s, m = B.boite(0.0)(x, y); getattr(rue(F, s, m), nom)(0.0, 0.0); B.prendre(x, y, 0.35)
    pas = [(0.0, 0.0)] + [(a * d, b * d) for d in (0.4, 0.8, 1.2, 1.6) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))]
    pres = lambda x, y, ray: next(((x + a, y + b) for a, b in pas if libre(x + a, y + b, ray)), None)
    kiosque(B)
    for q in sorted(points('lampes')):
        c = pres(*q, 0.35)
        if not c: continue
        x, y = c; _, s, m = B.boite(0.0)(x, y); s(0.0, 0.0, 0.18, 0.18, 'zone-reverbere', 5.4); m.append(['reverbere', 0.0, 0.0, 0]); B.prendre(x, y, 0.5); B.ombre(x, y, 0.12, 0.12, 5.0, 0.6)
        B.poses.setdefault('reverbere', []).extend([round(x, 2), 0.0, round(-y, 2), 0.0, 1.0])
    for cx, cy in TERRAINS: B.prendre(cx, cy, 5.5)
    rangs = sorted({(x, y) for x, y, _ in B.troncs if MAIL[0] < abs(x) < MAIL[1] and MAIL[2] < y < MAIL[3]}, key=lambda t: (t[0] > 0, t[1], t[0]))
    for s in (1, -1):
        bord = min(abs(x) for x, _ in rangs if x * s > 0)
        for k, (x, y) in enumerate([t for t in rangs if t[0] * s > 0 and abs(t[0]) < bord + 1.5]):      # le rang de la pelouse : un banc tous les quatre arbres, à mi-chemin de deux troncs
            if k % 4 == 1: B.banc_simple(x, y + MAILLE / 2, math.pi if s > 0 else 0.0)
            if k % 8 == 3 and libre(x, y + 1.0, 0.35): piece('corbeille', x, y + 1.0)
        for cx, cy in TERRAINS:
            if cx * s > 0:
                for d in (-1, 1): B.banc_simple(cx + d * 8.2, cy, math.pi if d > 0 else 0.0)
    for x, y in points('corbeilles'):
        if c := pres(x, y, 0.35): piece('corbeille', *c)
    for x, y in points('potelets'):
        if c := pres(x, y, 0.2): piece('potelet', *c)
    for s in (1, -1):                                                          # la terre des mails est fermée aux voitures : une borne entre deux rangs, à chaque rue qui la coupe
        for y0, dy in ((184.0, 1), (214.0, -1), (317.0, 1), (345.0, -1), (478.0, 1)):
            for i in range(11):
                x = s * (71.5 + i * MAILLE * 0.9); b = rive(B, x, y0, dy)
                if b is not None and libre(x, b - dy * 0.6, 0.25): piece('borne', round(x, 2), round(b - dy * 0.6, 2))
    for a in B.d.get('velos', []):
        x, y = B.points(a); n = 0
        for i in range(5):
            q = (round(x, 2), round(y + (i - 2) * 1.6, 2))
            if not libre(*q, 0.42): continue
            F, s, _ = B.boite(0.0)(*q); deux_roues(F).arceau(0.0, 0.0, False); s(0.0, 0.0, 0.4, 0.1, 'zone-borne', 0.9); B.prendre(*q, 0.3); n += 1
            v = (q[0], q[1] + 0.8)
            if n % 3 == 1 and B.ok(*v, 0.35): B.velos.append([*v, 0.0]); B.prendre(*v, 0.45)


def petanque(B):
    """Aux clairières, une partie : le tireur dans son rond, quatre joueurs autour du but, les boules à terre. Personne n'a d'action à elle : ces gens debout sont ceux du lieu."""
    gens = []
    for cx, cy in TERRAINS:
        s = 1 if cx > 0 else -1; but = (cx, cy - s * JEU / 2); rond = (cx, cy + s * JEU / 2); vers = lambda x, y, q: round(math.atan2(q[1] - y, q[0] - x), 3)
        gens.append([*rond, vers(*rond, but)])
        for a, d in ((0.35, 2.1), (1.0, 2.5), (2.75, 2.2), (3.5, 2.4)): x, y = but[0] + d * math.cos(a) * 1.05, but[1] - s * d * math.sin(a); gens.append([round(x, 2), round(y, 2), vers(x, y, rond if a < 0.5 else but)])
        r = np.random.RandomState(int(abs(cx) * 7 + cy))
        for i in range(8):
            a, d = r.rand() * 6.283, 0.25 + 1.3 * r.rand() ** 1.3; x, y = but[0] + d * math.cos(a), but[1] + d * math.sin(a); B.F.prisme(x, y, 0.05, 0.03, 0.0, 0.085, 5, ACIER, True)
        B.F.prisme(*but, 0.03, 0.02, 0.0, 0.05, 4, BUIS, True)
        for i in range(10): a = i * math.pi / 5; B.F.plan([(rond[0] + q * math.cos(t), rond[1] + q * math.sin(t), 0.02) for q, t in ((0.27, a), (0.31, a), (0.31, a + 0.6283), (0.27, a + 0.6283))], (190, 60, 44))
    return gens
