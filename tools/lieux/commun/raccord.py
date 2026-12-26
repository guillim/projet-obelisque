"""Raccord de deux lieux en chaîne (T383 ; contrat : docs/lieux/moteur.md, « Chained zones »). Un lieu dessine son voisin de loin quand
le voisin n'est pas là : ces vues reprennent les vraies façades, la vraie église et les vrais houppiers de l'autre, sans leur relief,
pour que rien ne change de forme ni de couleur au relais.

`tools/lieux/<nom>/rangees.json` (écrit par la construction d'un lieu à `parent`) dit au parent quelles façades et quels arbres dessiner :
construire l'enfant d'abord, le parent ensuite."""
import json, math, os
import numpy as np
import fiches
from zones_outils import Maille, Murs, ReliefRenvoi, SLAB_H, trancher
from facades import RENVOI, Facades
import zones_royale_platanes as PL

METAL, PIED = (188, 192, 194), (120, 124, 128)
PIERRE, TOIT, OMBRE, VITRE = (206, 197, 178), (126, 146, 160), (158, 150, 134), (52, 62, 74)
VOLETS = (('murs', 'z-mur', 'soleil'), ('murs-dos', 'z-mur-dos', 'dos'), ('murs-b', 'z-mur-b', 'soleil_b'), ('murs-dos-b', 'z-mur-dos-b', 'dos_b'))


def fichier(nom): return os.path.join(fiches.LIEUX, nom, 'rangees.json')


def noter(nom, rangees, arbres):
    n = lambda v: round(float(v), 3) if isinstance(v, (int, float, np.floating)) else v
    d = {'//': 'Écrit par la construction du lieu : façades [x0, y0, x1, y1, nx, ny, graine, maisons, toit] et arbres [x, y, rotation, échelle], pour la vue lointaine que dessine son parent.',
         'rangees': [[*map(n, r[:6]), r[6], [[n(v) for v in m] for m in r[7]] if r[7] else None, n(r[8])] for r in rangees], 'arbres': [[n(v) for v in a] for a in arbres]}
    open(fichier(nom), 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=None, separators=(',', ':')).replace('],[[', '],\n[[') + '\n')


def lire(nom): return json.load(open(fichier(nom), encoding='utf-8'))


def barriere(F, x0, x1, y):
    """Barrières de ville grises, en travers de la rue, de x0 à x1 : pas de couleur ni d'inscription ; elles s'enfoncent à l'ouverture."""
    n = max(1, round((x1 - x0) / 2.8)); l = (x1 - x0) / n
    for i in range(n):
        a, b = x0 + i * l + 0.06, x0 + (i + 1) * l - 0.06
        for z0, z1 in ((0.22, 0.27), (1.0, 1.06)): F.bloc(a, y - 0.025, b, y + 0.025, z0, z1, METAL, 'hsn')
        for x in (a, b): F.bloc(x - 0.025, y - 0.03, x + 0.025, y + 0.03, 0, 1.06, METAL, 'sn')
        for k in range(1, 7):
            x = a + (b - a) * k / 7
            for s in (-1, 1): F.plan([(x - 0.012, y, 0.27), (x + 0.012, y, 0.27), (x + 0.012, y, 1.0), (x - 0.012, y, 1.0)], METAL, (0, s, 0))
        for x in (a + 0.3, b - 0.3): F.bloc(x - 0.03, y - 0.3, x + 0.03, y + 0.3, 0, 0.05, PIED, 'h')


def tour_loin(F, f):
    """La tour d'angle du grand magasin qui ferme la rue, en silhouette, aux cotes de `grand_magasin.tour` (T389), et ses deux corps
    [longueur, cap en degrés]. `f` : { x, y, corps : corniche du magasin, haut : pointe, ailes }."""
    x, y, H, h = f['x'], f['y'], f['corps'], f['haut']; k = (h - H) / 20.0; n = 10; zd = H + 0.35 + 6.0 * k; D = [(zd + 0.5 + z * k, r) for z, r in ((0, 4.25), (1.3, 4.2), (2.9, 3.85), (4.4, 3.05), (6.2, 1.15))]
    F.prisme(x, y, 4.9, 4.9, 0, H - 0.4, n, PIERRE); F.prisme(x, y, 5.8, 5.8, H - 0.4, H + 1.2, n, PIERRE, True); F.prisme(x, y, 3.8, 3.8, H + 0.3, zd, n, OMBRE); F.prisme(x, y, 4.7, 4.7, zd, zd + 0.5, n, PIERRE, True)
    for (za, ra), (zb, rb) in zip(D, D[1:]): F.prisme(x, y, ra, rb, za, zb, n, TOIT)
    F.prisme(x, y, 1.15, 0.9, D[-1][0], D[-1][0] + 2.6 * k, 6, TOIT); F.prisme(x, y, 0.5, 0.0, D[-1][0] + 2.6 * k, h, 4, TOIT)
    for long, cap in f['ailes']:
        a = math.radians(cap); t = (math.cos(a), math.sin(a)); s = 1 if t[0] > 0 else -1; nor = (s * t[1], -s * t[0], 0)
        p = lambda s, d, z: (x + t[0] * s + nor[0] * d, y + t[1] * s + nor[1] * d, z)
        F.plan([p(3.0, 0, 0), p(long, 0, 0), p(long, 0, H), p(3.0, 0, H)], PIERRE, nor); F.plan([p(3.0, 0, H), p(long, 0, H), p(long, -5, H + 6.4), p(3.0, -5, H + 6.4)], TOIT, (nor[0], nor[1], 1))
        for z0, z1 in ((0.4, 4.4), (6.0, 17.6), (19.6, 24.0)): F.plan([p(5.4, 0.06, z0), p(long, 0.06, z0), p(long, 0.06, z1), p(5.4, 0.06, z1)], tuple((2 * v + w) // 3 for v, w in zip(VITRE, PIERRE)), nor)


def rue_loin(nom, O, sol_lu, rebond, arbres_jusqu, vues):
    """Dans le paquet du parent : la rue de l'enfant `nom` vue de loin (façades sans relief, sol, premiers arbres, fond) et la barrière
    de sa porte. `sol_lu(sol, x0, y0, x1, y1, z)` pose un morceau de sol sur la feuille du parent ; `vues` : une façade dont le milieu
    n'est pas dans cette boîte (x0, x1, y1), ou qui tourne le dos à la porte, ne se voit pas d'elle."""
    f = fiches.fiches()[nom]; st, c, R = f['paquet']['style'], f['catalogue'], lire(nom); tri = lambda *l: [dict(nom='loin-%s-%s' % (nom, n), mat=mat, m=m, portee=230, **k) for n, mat, m, k in l if m.tri()]
    G = [r for r in R['rangees'] if vues[0] < (r[0] + r[2]) / 2 < vues[1] and (r[1] + r[3]) / 2 < vues[2] and ((c['x'] - (r[0] + r[2]) / 2) * r[4] + (c['y'] - (r[1] + r[3]) / 2) * r[5]) > 0]
    Q = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); FA = Facades(O, Q, rebond)
    for x0, y0, x1, y1, nx, ny, g, m, toit in G:
        L = math.dist((x0, y0), (x1, y1))
        for sa, sb, h, _ in m or []:
            a, b = ((x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L) for s in (sa, sb)); FA.occulter(*a, *b, nx, ny, h, h + 3.3, 2.0)
    for x0, y0, x1, y1, nx, ny, g, m, toit in G: FA.rangee(x0, y0, x1, y1, nx, ny, 'N', 0, g, maisons=[(*q[:3], int(q[3])) for q in m] if m else None, toit=toit)
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); xk = st['chaussee']; y0, y1 = c['y'], max(r[3] for r in G)
    for ya in np.arange(y0, y1, 80.0):
        yb = min(y1, ya + 80.0); sol_lu(sol, -xk, ya, xk, yb, 0.0)
        for s in (-1, 1): sol_lu(sol, *sorted((s * xk, s * 14.4))[:1], ya, max(s * xk, s * 14.4), yb, SLAB_H)
    uv = [sol.a['uv'][-2], sol.a['uv'][-1]]
    for s in (-1, 1): sol.face([(s * xk, y0, 0), (s * xk, y1, 0), (s * xk, y1, SLAB_H), (s * xk, y0, SLAB_H)], (-s, 0, 0), uv=[uv] * 4)   # la tranche du trottoir : sans elle, un trait de vide
    # tous les houppiers sont tirés (même suite de tirages que l'enfant), seuls les premiers sont gardés
    H, garde = PL.Houppiers(O), PL.Houppiers(O); V = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond)
    for x, y, rot, ech in R['arbres']:
        n0 = len(H.idx); H.arbre(x, y, rot, ech)
        if y > arbres_jusqu: continue
        for i in range(n0, len(H.idx)): garde.idx.append(garde.n()); [garde.a[k].extend(H.a[k][H.idx[i] * t:(H.idx[i] + 1) * t]) for k, t in H.attrs.items()]
        V.prisme(x, y, 0.24 * ech, 0.16 * ech, 0, 5.6 * ech, 4, (158, 150, 130))
    if 'fond_loin' in st: tour_loin(V, st['fond_loin'])
    P = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); barriere(P, -14.2, 14.1, c['y'] + 0.45)
    return tri(*[(n, mat, getattr(FA, k), {}) for n, mat, k in VOLETS], ('sol', 'z-sol', sol, dict(ombre=1)), ('arbres', 'z-feuilles', garde, dict(plans=1)), ('fond', 'vcFlat', V, {})) + [dict(nom='porte-' + nom, mat='vcFlat', m=P)]


def madeleine(O, Fe, porte_y, rebond, att):
    """Dans le paquet de la rue Tronchet (`style.repli`) : la place de la Madeleine vue du nord, quand le paquet de la rue Royale n'est
    pas là : le chevet de l'église (la vraie, de sa colonnade nord à sa première travée), les fronts de la place et son sol."""
    import zones_royale as Z, zones_royale_eglise as G, zones_royale_sculpture as U
    from zones_outils import webp
    E = G.Sculpte(O, *att); rien = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); G.eglise(E, rien, lambda *a, **k: None, lambda *a: None)
    ES, ED = (trancher(m, 'y', 590.0)[1] for m in (E.soleil, E.dos))
    FA = Facades(O, rien, rebond); xo, xe = Z.PLACE_X
    for x, nx, g in ((-xo, 1, 4), (xe, -1, 5)):
        L = Z.PY - 455.0; FA.rangee(x, 455.0, x, Z.PY, nx, 0, 'N', 0, g, maisons=Z.maisons(455.0, L, 'N', g))
    sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); xk = 5.0
    def calme(us, w, l):
        """Le morceau de la rue, de `w` m en travers et `l` m en long, le plus uni et le mieux éclairé (ni ombre d'arbre, ni tronc) : (u0, v0, u1, v1). Sans le poids de l'ombre, une dalle toute à l'ombre gagnait et la place était grise au bord de la rue au soleil."""
        def note(q):
            u, v = q; i, j = [np.floor(np.linspace(a, b, 40) * n).astype(int) % n for a, b, n in zip(Fe.uv(u, v), Fe.uv(u + w, v + l), (Fe.W, Fe.H))]; o = Fe.ombre[j][:, i]
            return (Fe.rgb[j][:, i] * (1 - o[..., None])).std((0, 1)).sum() + 300 * o.mean()
        u, v = min(((u, v) for u in us for v in np.arange(porte_y + 6, porte_y + 270 - l, 1.0)), key=note); return u, v, u + w, v + l
    def lu(x0, y0, x1, y1, z, m, y2=600.0):
        """T442 : ce morceau `m` posé à sa vraie taille, en miroir d'un pavé à l'autre : 1 m de rue étiré sur 207 m faisait des bandes floues. Avant `y2`, au loin, un seul texel."""
        u0, v0, u1, v1 = m; l, h = u1 - u0, v1 - v0; loin = [Fe.uv((u0 + u1) / 2, (v0 + v1) / 2)] * 4; pose = lambda a, b, c, d, uv: sol.face([(a, b, z), (c, b, z), (c, d, z), (a, d, z)], (0, 0, 1), uv=uv)
        if y0 < y2: pose(x0, y0, x1, y2, loin)
        for i in range(math.ceil((x1 - x0) / l)):
            for j in range(math.ceil((y1 - max(y0, y2)) / h)):
                a, b = x0 + i * l, y1 - (j + 1) * h; c, d = min(a + l, x1), y1 - j * h; b2 = max(b, y0, y2); U = lambda x: u0 + (x - a) if i % 2 == 0 else u1 - (x - a); V = lambda y: v0 + (y - b) if j % 2 == 0 else v1 - (y - b)
                pose(a, b2, c, d, [Fe.uv(U(x), V(y)) for x, y in ((a, b2), (c, b2), (c, d), (a, d))])
    # chaussée, trottoirs et esplanade lus dans la feuille de la rue, loin des bordures
    route, dalle = calme(np.arange(-xk, xk - 5.4, 0.5), 5.5, 9.0), calme(np.arange(8.5, 9.6, 0.25), 3.9, 7.7)
    lu(-xo, 455.0, xe, porte_y, 0.0, route); lu(-Z.ESP_X, 600.0, Z.ESP_X, Z.ESP_Y1, SLAB_H, dalle)
    for s, x in ((-1, xo), (1, xe)): a, b = sorted((s * Z.BOUCHE, s * x)); lu(a, Z.NORD_Y, b, porte_y, SLAB_H, dalle)
    # les platanes des deux côtés de l'église (mêmes tirages que dans l'autre paquet : mêmes houppiers), le nord de sa grille, le mobilier
    V = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); H = PL.Houppiers(O); G.grille(V, lambda *a, **k: None); V = trancher(V, 'y', G.GRILLE_Y1 - 1.0)[1]
    for cote in (-1, 1):
        T = PL.Houppiers(O)
        for x, y in Z.arbres_place():
            if x * cote > 0: rot, ech = Z.port(x, y); T.arbre(round(x, 2), round(y, 2), rot, ech)
        n0 = H.n(); H.idx += [i + n0 for i in T.idx]; [H.a[k].extend(v) for k, v in T.a.items()]
    W = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); Z.mobilier_nord(Z.rue(W, lambda *a, **k: None, []))
    for x, y in Z.arbres_place(): _, ech = Z.port(x, y); W.prisme(x, y, 0.24 * ech, 0.16 * ech, 0, 5.6 * ech, 4, (158, 150, 130))
    n0 = W.n(); W.idx += [i + n0 for i in V.idx]; [W.a[k].extend(v) for k, v in V.a.items()]
    M = [('repli-arbres', 'z-feuilles', H), ('repli-mobilier', 'vcFlat', W), ('repli-eglise', 'z-eglise', ES), ('repli-eglise-dos', 'z-eglise-dos', ED), ('repli-sol', 'z-sol', sol)] + [('repli-' + n, mat, getattr(FA, k)) for n, mat, k in VOLETS]
    P = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); barriere(P, -14.2, 14.1, porte_y - 3.45); M.append(('porte', 'vcFlat', P))
    gris = dict(roughnessMap='pierre-m', metalnessMap='pierre-m')
    return ([dict(nom=n, mat=mat, m=m, **({'ombre': 1} if n == 'repli-sol' else {})) for n, mat, m in M if m.tri()],
            [dict(nom='eglise', l=U.L, h=U.H, c=0, data=webp(U.atlas_eglise(), 90), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='pierre-m', l=2, h=2, c=4, data=bytes((0, 235, 0, 255)) * 4, rep=1, aniso=1)],
            [dict(nom='z-eglise', base='t38-vitres', tex={'map': 'eglise', **gris}, coul=[1.22, 1.19, 1.14]), dict(nom='z-eglise-dos', base='t38-vitres', tex={'map': 'eglise', **gris}, coul=list(RENVOI))])
