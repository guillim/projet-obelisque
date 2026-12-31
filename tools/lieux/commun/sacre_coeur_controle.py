"""Contrôle hors du jeu de la basilique (`sacre_coeur.py`), aux critères de docs/details-sacre-coeur.md §10 : silhouette, comptes, budgets, et (T1242) pose
dans le jeu, lumière cuite comparée à un lancer de rayons indépendant, ornements posés sur leur mur, faces nulles ou confondues, trous, interface de lieu.
    python3 -I tools/lieux/commun/sacre_coeur_controle.py [dossier]        dossier : y dessine les vues à la lumière du jeu, à regarder
    python3 -I tools/lieux/commun/sacre_coeur_controle.py --defauts        remet chaque défaut connu : le contrôle doit rougir sur chacun"""
import collections, math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np

import sacre_coeur as SC
import voir
import zones_outils as ZO

PRES, LOIN, ECART = 16000, 4617, 0.5


def pose_du_jeu():
    """La pose [x, y, degrés] d'après la seule cote officielle (`origine_lambert93`, axes locaux à 3,8° de ceux du Lambert) : Lambert 93, latitude et
    longitude, puis la projection du jeu."""
    from zones import projection
    e, n, C, lc, xs, ys = 0.0818191910428158, 0.725607765053267, 11754255.426096, math.radians(3), 700000.0, 12655612.049876
    def geo(X, Y):
        r = math.hypot(X - xs, Y - ys); lon = lc + math.atan((X - xs) / (ys - Y)) / n; L = -math.log(r / C) / n; f = 2 * math.atan(math.exp(L)) - math.pi / 2
        for _ in range(20): s = e * math.sin(f); f = 2 * math.atan(((1 + s) / (1 - s)) ** (e / 2) * math.exp(L)) - math.pi / 2
        return math.degrees(f), math.degrees(lon)
    P = projection(); X, Y = SC.COTES['origine_lambert93']['valeur']; a = math.radians(3.8); o = P(geo(X, Y)); u = P(geo(X + 20 * math.cos(a), Y + 20 * math.sin(a)))
    return (*o, math.degrees(math.atan2(u[1] - o[1], u[0] - o[0])))


def triangles(B):
    """(nom de maille, étiquette, trois sommets (x, y, z) du repère local, couleur) de chaque triangle : la pose est défaite ici."""
    x, y, a = B.pose; ca, sa = math.cos(a), math.sin(a)
    for nom, m in B.mailles.items():
        p, c = m.a['position'], m.a['color']
        for i in range(0, len(m.idx), 3):
            j = m.idx[i:i + 3]; q = [(p[3 * k] - x, -p[3 * k + 2] - y, p[3 * k + 1] - B.z) for k in j]
            yield nom, m.tags[i // 3], [(u * ca + v * sa, -u * sa + v * ca, z) for u, v, z in q], c[3 * j[0]:3 * j[0] + 3]


def tables(B):
    """Triangles dans le repère du lieu [n, 3, 3], normales [n, 3], couleurs par sommet [n, 3, 3], teintes nues [n, 3]."""
    T, N, C, U = [], [], [], []
    for m in B.mailles.values():
        i = np.asarray(m.idx); p, n, c = (np.asarray(m.a[k], float).reshape(-1, 3)[i].reshape(-1, 3, 3) for k in ('position', 'normal', 'color'))
        T.append(p[..., [0, 2, 1]] * (1, -1, 1)); N.append(n[:, 0][:, [0, 2, 1]] * (1, -1, 1)); C.append(c); U.append(np.repeat(np.asarray(m.nues), np.asarray(m.coins) - 2, axis=0))
    return tuple(map(np.concatenate, (T, N, C, U)))


def dedans(x, y, P): return sum((a[1] > y) != (b[1] > y) and x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] for a, b in zip(P, P[1:] + P[:1])) % 2 == 1


def rayons(T, O, D, t0=0.02):
    """Distance du premier triangle rencontré depuis chaque point `O` dans sa direction `D` (Möller-Trumbore, sans carte d'ombre : un autre calcul que la basilique)."""
    e1, e2 = T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; r = np.full(len(O), np.inf)
    for i, (o, d) in enumerate(zip(O, np.broadcast_to(D, O.shape))):
        h = np.cross(d, e2); a = (e1 * h).sum(1); ok = np.abs(a) > 1e-9; f = np.where(ok, 1 / np.where(ok, a, 1), 0); s = o - T[:, 0]; u = f * (s * h).sum(1); q = np.cross(s, e1); v = f * (q @ d); t = f * (e2 * q).sum(1)
        t = t[ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > t0)]; r[i] = t.min() if len(t) else np.inf
    return r


def confondues(T, N, ecart=0.004):
    """Aire (m²) des faces tournées du même côté dans le même plan et qui se recouvrent : elles scintillent."""
    ligne = np.concatenate([N, (N * T[:, 0]).sum(1, keepdims=True)], 1); paquets = collections.defaultdict(list); total, ou = 0.0, None
    for i, q in enumerate(np.round(ligne / (0.002, 0.002, 0.002, 0.02)).astype(int).tolist()):
        for d in (0, 1): paquets[(*q[:3], q[3] + d)].append(i)
    vus = set()
    for I in paquets.values():
        if len(I) < 2: continue
        n = N[I[0]]; u = np.cross(n, (0, 0, 1.0) if abs(n[2]) < 0.9 else (1.0, 0, 0)); u /= np.linalg.norm(u); v = np.cross(n, u); Q = np.stack([T[I] @ u, T[I] @ v], -1); bas, haut = Q.min(1) + 0.02, Q.max(1) - 0.02
        for a in range(len(I)):
            for b in np.flatnonzero((bas[a] < haut[a + 1:]).all(1) & (bas[a + 1:] < haut[a]).all(1)) + a + 1:
                if (I[a], I[b]) in vus or abs(ligne[I[a], 3] - ligne[I[b], 3]) > ecart: continue
                vus.add((I[a], I[b])); p = Q[a].tolist(); q = Q[b].tolist(); q = q if SC.aire([tuple(x) for x in q]) > 0 else q[::-1]
                for s, e in zip(q, q[1:] + q[:1]):
                    g = lambda w: (e[0] - s[0]) * (w[1] - s[1]) - (e[1] - s[1]) * (w[0] - s[0]); r = []
                    for m, k in zip(p, p[1:] + p[:1]):
                        gm, gk = g(m), g(k)
                        if gm >= 0: r.append(m)
                        if gm * gk < 0: f = gm / (gm - gk); r.append([m[0] + f * (k[0] - m[0]), m[1] + f * (k[1] - m[1])])
                    p = r
                    if not p: break
                x = abs(SC.aire([tuple(w) for w in p])) if len(p) > 2 else 0.0
                if x > 0.001: total += x; ou = T[I[a]].mean(0).round(1).tolist() if x > 0.01 else ou
    return total, ou


def groupes(valeurs, ecart):
    """Nombre de paquets de valeurs séparés de plus de `ecart` (sur un cercle si ce sont des angles : passer `tour`)."""
    v = sorted(valeurs); return 0 if not v else 1 + sum(b - a > ecart for a, b in zip(v, v[1:]))


def angles(T, ecart, u=0, v=1, cu=0.0, cv=0.0):
    """Paquets de triangles autour d'un centre, par l'angle de leur milieu (axes u, v du repère), le tour refermé."""
    a = sorted(math.atan2(sum(q[v] for q in t) / 3 - cv, sum(q[u] for q in t) / 3 - cu) for t in T)
    n = groupes(a, ecart); return n - 1 if n > 1 and a[0] + 2 * math.pi - a[-1] <= ecart else n


def rayon_max(S, z, h=0.08, cx=0.0, cy=0.0):
    r = [math.hypot(x - cx, y - cy) for x, y, zz in S if abs(zz - z) <= h]; return max(r) if r else None


def profil(S, z, cx=0.0, cy=0.0):
    """Rayon à la hauteur z, entre les anneaux de sommets voisins (le niveau lointain n'en a pas à chaque cote)."""
    h = collections.defaultdict(float)
    for x, y, zz in S: h[round(zz, 2)] = max(h[round(zz, 2)], math.hypot(x - cx, y - cy))
    k = sorted(h); return float(np.interp(z, k, [h[q] for q in k]))


def controler(B, budget):
    T = list(triangles(B)); S = [q for _, _, t, _ in T for q in t]; ok = True; lignes = []
    def dire(bon, texte):
        nonlocal ok; ok &= bon; lignes.append(('OK   ' if bon else 'FAUX ') + texte)
    par = {}
    for nom, *_ in T: par[nom] = par.get(nom, 0) + 1
    dire(len(T) <= budget, f'{len(T)} triangles (au plus {budget}) : ' + ', '.join(f'{k} {v}' for k, v in par.items()))
    # silhouette : profils du grand dôme et d'une coupole d'angle, hauteur de la croix, emprise au sol
    GD, CP = SC.GD, SC.CPL; pires = []
    D = [q for nom, _, t, _ in T if nom == 'dome' for q in t]
    for z, r in GD['profil_h_r']:
        if GD['lanternon']['colonnes_h'][0] - 0.2 < z < GD['lanternon']['colonnes_h'][1] + 0.2: continue
        m = rayon_max(D, z, 0.6) if B.fin else profil(D, z); pires.append((abs(m - r), f'dôme à {z} m : {m:.2f} au lieu de {r}'))
    C = [q for nom, _, t, _ in T if nom == 'coupoles' for q in t if math.hypot(q[0] - CP['axes_x'], q[1] - CP['axes_y_sud']) < 8]
    for z, r in CP['profil_h_r']:
        if 40.0 < z < 43.4: continue
        m = rayon_max(C, z, 0.6, CP['axes_x'], CP['axes_y_sud']) if B.fin else profil(C, z, CP['axes_x'], CP['axes_y_sud']); pires.append((abs(m - r), f'coupole à {z} m : {m:.2f} au lieu de {r}'))
    e, quoi = max(pires); dire(e < ECART, f'profils des coupoles : pire écart {e:.2f} m ({quoi})')
    zmax = max(q[2] for q in D); dire(abs(zmax - GD['croix_h'][1]) < ECART, f'haut de la croix du dôme {zmax:.2f} m (cote {GD["croix_h"][1]})')
    # pied des murs : la géométrie coupée à 0,5 m ; chaque point du contour officiel en est à moins de l'écart
    def section(z):
        r = []
        for _, _, t, _ in T:
            p = [tuple(a[k] + (b[k] - a[k]) * (z - a[2]) / (b[2] - a[2]) for k in (0, 1)) for a, b in zip(t, t[1:] + t[:1]) if (a[2] - z) * (b[2] - z) < 0]
            if len(p) == 2 and math.dist(*p) > 1e-6: r.append(p)
        return r
    def seg(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; f = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
        return math.hypot(p[0] - a[0] - f * dx, p[1] - a[1] - f * dy)
    A = section(0.51); P = SC.COTES['contour_mur_exterieur']['points']; loin = max(min(seg(p, a, b) for a, b in A) for p in P); marge = ECART if B.fin else 0.8
    dire(loin < marge, f'contour officiel : chaque point à {loin:.2f} m au plus du pied des murs (au plus {marge})')
    xs = [q[0] for p in A for q in p]; ys = [q[1] for p in section(4.0) for q in p]; lg = max(ys) - min(ys)
    dire(abs(max(xs) - min(xs) - SC.COTES['emprise']['largeur_transept']) < ECART, f'largeur au transept {max(xs) - min(xs):.2f} m (cote 50,6)')
    dire(abs(lg - SC.COTES['emprise']['longueur_avec_porche']) < 0.4, f'longueur porche compris {lg:.2f} m, mesurée sur les murs à 4 m (cote 91,9)')
    # l'édicule du Christ perce le pignon
    F = [q for nom, _, t, _ in T if nom == 'facade' for q in t if abs(q[0]) < 0.3 and q[1] < SC.Y_FACADE + 0.5]
    he = max(q[2] for q in F); dire(he > SC.FH['pignon']['haut'][1] + 4.0, f'édicule : {he:.2f} m, pointe du pignon à {SC.FH["pignon"]["haut"][1]}')
    # comptes sur la géométrie : paquets d'étiquettes séparés
    def tag(t): return [x for _, g, x, _ in T if g == t]
    nb = angles(tag('baie'), 0.1); dire(nb == GD['baies_tambour'], f'{nb} baies au tambour (20)')
    na = angles(tag('arcade'), 0.02); dire(na == GD['galerie']['groupes'] * GD['galerie']['arcades_par_groupe'], f'{na} arcades à la galerie (60)')
    if B.fin:
        L = [t for t in tag('lobe') if sum(q[1] for q in t) / 3 < -24 and sum(q[0] for q in t) / 3 > 0]
        nl = angles(L, 0.2, 0, 2, SC.CPL['axes_x'], SC.CPL['rose']['h_centre'])
        dire(nl == SC.CPL['rose']['lobes'], f'{nl} lobes à la rose sud-est (10)')
        nc = groupes([sum(q[0] for q in t) / 3 for t in tag('corbeau')], 0.2); dire(nc == SC.POR['corbeaux_face_sud'], f'{nc} corbeaux au porche (22)')
    T, N, C, nue = tables(B); geometrie(B, T, N, dire); lumiere(B, T, N, C, nue, dire); interface(B, dire); return ok, lignes


def geometrie(B, T, N, dire):
    """Ornements sur leur mur, faces nulles, faces confondues, trous."""
    tags = np.array([g for m in B.mailles.values() for g in m.tags]); aires = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
    minces = 2 * aires / np.linalg.norm(T - T[:, [1, 2, 0]], axis=2).max(1) < 0.002; dire(not minces.any(), f"{int(minces.sum())} triangle d'aire nulle (moins de 2 mm de haut)")
    # roses et arcs : un mur juste derrière, rien juste devant
    I = np.flatnonzero((tags == 'rose') | (tags == 'lobe')); mur = T[(tags != 'rose') & (tags != 'lobe')]; O = T[I].mean(1)
    d = rayons(mur, O + N[I] * 0.05, -N[I] * (1, 1, 0)); e = rayons(mur, O, N[I] * (1, 1, 0)); dire(d.max() < 0.6, f'roses et arcs de décharge : mur à {d.max():.2f} m au plus derrière eux ({len(I)} triangles)')
    dire(e.min() > 1.0, f'roses et arcs de décharge : rien devant à moins de {e.min():.1f} m')
    a, ou = confondues(T, N); dire(a < 0.05, f'faces confondues dans un même plan : {a:.3f} m²' + (f', dont une vers {ou}' if ou else ''))
    # trous : vue de 36 directions, part des pixels qui montrent le dos d'une face (le jeu ne le dessine pas : on verrait au travers)
    vu = dos = 0
    for h in (4, 20, 50):
        for w in range(0, 360, 30):
            D = np.array([math.cos(math.radians(w)) * math.cos(math.radians(h)), math.sin(math.radians(w)) * math.cos(math.radians(h)), math.sin(math.radians(h))]); q = SC.Regard(T, D, 0.08).qui; q = q[q >= 0]; vu += len(q); dos += int((N[q] @ D < -0.01).sum())
    dire(dos < 0.001 * vu, f'trous : {100 * dos / vu:.3f} % des pixels montrent un dos de face (au plus 0,1)')


def lumiere(B, T, N, C, nue, dire):
    """L'ombre cuite contre un lancer de rayons vers le soleil du lieu ; puis la lecture des murs et des dômes à la lumière du jeu."""
    S = np.array(ZO.VERS_SOLEIL); nl = N @ S; aires = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; I = np.flatnonzero((nl > 0.55) & (aires > 1e-4)); G = np.random.default_rng(1242)
    I = G.choice(I, 1200, p=aires[I] / aires[I].sum()); vrai = np.isfinite(rayons(T, T[I].mean(1) + N[I] * 0.04, S))
    # seuil à mi-chemin d'une face à l'ombre (ambiance et renvoi seuls) et de la même au soleil
    H = SC.ambiance(N[:, 2:3]); recu = C.mean(1) / nue * (SC.SOLEIL * np.clip(nl, 0, None)[:, None] + H); cuite = recu[I, 0] < 0.55 * SC.SOLEIL[0] * nl[I] + 1.2
    tort, oubli = (cuite & ~vrai).mean(), (~cuite & vrai).mean(); au_plus = 3 if B.fin else 4; dire(tort < au_plus / 100, f"face au soleil cuite à l'ombre : {100 * tort:.1f} % de la surface (au plus {au_plus}) ; {100 * vrai.mean():.0f} % est vraiment à l'ombre")
    dire(oubli < 0.03, f"ombre portée oubliée : {100 * oubli:.1f} % de la surface (au plus 3)")
    ecran = 255 * tons((nue[:, None] * 0 + C.mean(1)[:, None])[:, 0] / math.pi * (SC.SOLEIL * np.clip(nl, 0, None)[:, None] + H)).mean(1); claire = nue.min(1) > SC.lin(SC.PIERRE)[2] - 0.02; a = B.pose[2]; sud = np.array([math.sin(a), -math.cos(a), 0.0])
    f = claire & (N @ sud > 0.99); v = float((ecran[f] * aires[f]).sum() / aires[f].sum()); dire(140 < v < 185, f'façade sud : {v:.0f}/255 en moyenne à la lumière du jeu (de 140 à 185 : au-delà, les moulures se perdent dans le blanc), pour un soleil à {float(sud @ S):+.2f} de sa normale')
    noms = np.array([k for k, m in B.mailles.items() for _ in range(m.tri())]); f = claire & (noms == 'dome') & (nl > 0.8) & (T[..., 2].min(1) - B.z > 49); g = claire & (noms == 'dome') & (nl < 0) & (T[..., 2].min(1) - B.z > 49)
    v, w = (float((ecran[k] * aires[k]).sum() / aires[k].sum()) for k in (f, g)); dire(v > 205 and v - w > 30, f'coupole : {v:.0f}/255 côté soleil (au moins 205), {w:.0f} côté ombre (écart de 30 au moins)')


def interface(B, dire):
    """Ce que le lieu lui demande : pose, ombres partagées, emprises, exclusion, solides, second niveau."""
    p = pose_du_jeu(); d = math.dist(B.pose[:2], p[:2]); a = abs(math.degrees(B.pose[2]) - p[2])
    dire(d < 0.2 and a < 0.2, f'pose : {B.pose[0]:.1f}, {B.pose[1]:.1f}, tour {math.degrees(B.pose[2]):.1f}° ; recalculée {p[0]:.1f}, {p[1]:.1f}, {p[2]:.1f}°')
    T = tables(B)[0]; S = np.array(ZO.VERS_SOLEIL); X = B.exclusion()
    # l'ombre que le lieu calcule avec les boîtes reçues, contre l'ombre vraie, sur le parvis et autour
    G = np.random.default_rng(7); o = np.array(B.pose[:2]); Q = o + G.uniform(-130, 130, (1500, 2)); Q = np.array([(*q, B.z - 2.9) for q in Q if not dedans(*q, X)]); vrai = np.isfinite(rayons(T, Q, S)); boites = np.asarray(B.O.a_l_ombre(*Q.T)); e = (vrai != boites).mean()
    dire(len(B.O.b) > 0 and vrai.mean() > 0.05 and e < 0.03, f"ombre donnée au lieu ({len(B.O.b)} boîtes) : {100 * e:.1f} % des points du sol se trompent (au plus 3), {100 * vrai.mean():.0f} % sont à l'ombre")
    sol = T[T[..., 2].max(1) - B.z < 21.5].reshape(-1, 3); n = sum(not dedans(*q, B.exclusion(1.0)) for q in np.unique(sol[:, :2].round(2), axis=0)); dire(n == 0, f"exclusion : {n} sommet des murs en dehors ({len(X)} points)")
    dire(all(dedans(*q, X) for q in B.dans()), f'{len(B.dans())} points intérieurs, tous dans l\'exclusion')
    L = []; poser, B.R.poser = B.R.poser, lambda x, y, hw, hh, tag, z, ca=1.0, sa=0.0: L.append((x, y, hw, hh, ca, sa)); B.solides(); B.R.poser = poser
    def arrete(p, m=0.0): return any(abs((p[0] - x) * c + (p[1] - y) * s) <= w + m and abs(-(p[0] - x) * s + (p[1] - y) * c) <= h + m for x, y, w, h, c, s in L)
    P = [q for q in SC.COTES['contour_mur_exterieur']['points'] if q[1] > SC.Y_PORTES]; n = sum(not arrete(B.R.p(*q), 0.3) for q in P); m = sum(arrete(B.R.p(x, y)) for x, y in ((0, -36), (5.15, -40), (-5.15, -39.8), (0, -44), (9.4, -35.5), (0, -33.6)))
    dire(n == 0 and m == 0, f'{len(L)} solides : {n} point du contour non arrêté, {m} point du porche bouché')
    b = max(max(abs((q[0] - B.pose[0]) * math.cos(B.pose[2]) + (q[1] - B.pose[1]) * math.sin(B.pose[2])) for q in c) for c, h in B.emprises()); dire(24.5 < b < 26, f'{len(B.emprises())} emprises, demi-largeur {b:.1f} m')
    M = B.modele(); p, m = np.asarray(M.a['position']).reshape(-1, 3), B.poses(); c, s = math.cos(m[3]), math.sin(m[3]); q = np.stack([p[:, 0] * c + p[:, 2] * s + m[0], p[:, 1] + m[1], -p[:, 0] * s + p[:, 2] * c + m[2]], 1)
    e = np.abs(q - np.concatenate([np.asarray(k.a['position']).reshape(-1, 3) for k in B.mailles.values()])).max(); dire(e < 1e-3 and M.tri() == len(T), f'modèle posé par `poses()` : {e * 1000:.2f} mm d\'écart avec le dessin en place')


# ------------------------------------------------------------------ vues à la lumière du jeu (hors du jeu, sans navigateur)
def tons(c):
    """Exposition, courbe neutre et contraste du rendu du jeu (soleil.ts, plein jour), puis sRGB, de 0 à 1."""
    v = c * 1.54; x = v.min(-1, keepdims=True); v = v - np.where(x < 0.08, x - 6.25 * x * x, 0.04); pic = v.max(-1, keepdims=True); e = 1 - 0.0576 / np.maximum(pic - 0.52, 1e-6); g = 1 - 1 / (0.15 * (pic - e) + 1)
    n = np.maximum(np.where(pic < 0.76, v, v * e / np.maximum(pic, 1e-6) * (1 - g) + e * g), 0); l = (n @ np.array((0.3, 0.59, 0.11)))[..., None]; q = np.maximum(1 - l / 0.3, 0); f = np.sqrt(l + 0.34 * q * q); t = np.clip(l * f / 0.4, 0, 1)
    froid, chaud = np.array((0.9, 0.98, 1.13)), np.array((1.03, 0.995, 0.92)); v = n * f * (froid + (chaud - froid) * t); return np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 0, 1) ** (1 / 2.4) - 0.055)


def vue(B, oeil, cible, champ, L=480, H=640, sol=-3.0, k=2):
    """Perspective au tampon de profondeur, `oeil` et `cible` dans le repère local, `champ` vertical en degrés. Un dos de face sort magenta : c'est un trou."""
    T, N, C, _ = tables(B)
    if sol is not None:
        g = lambda i, j: (*B.R.p(6.0 * i, 6.0 * j), B.z + (sol if sol != 'butte' else -3.0 + 0.28 * min(0.0, 6.0 * j + 54))); S = np.array([t for i in range(-40, 40) for j in range(-40, 40) for t in ((g(i, j), g(i + 1, j), g(i + 1, j + 1)), (g(i, j), g(i + 1, j + 1), g(i, j + 1)))])
        n = np.cross(S[:, 1] - S[:, 0], S[:, 2] - S[:, 0]); T = np.concatenate([T, S]); N = np.concatenate([N, n / np.linalg.norm(n, axis=1, keepdims=True)]); C = np.concatenate([C, np.tile(SC.lin((176, 170, 156)), (len(S), 3, 1))])
    # 'butte' : le parvis plat puis une pente régulière vers le bas ; décor de la vue, pas un relevé
    e, c = (np.array([*B.R.p(*q[:2]), B.z + q[2]]) for q in (oeil, cible)); f = c - e; f /= np.linalg.norm(f); r = np.cross(f, (0, 0, 1)); r /= np.linalg.norm(r); u = np.cross(r, f); q = T - e; x, y, z = q @ r, q @ u, q @ f
    ok = (z > 0.3).all(1); z = np.maximum(z, 0.3); F = H * k / 2 / math.tan(math.radians(champ) / 2); X, Y = L * k / 2 + x / z * F, H * k / 2 - y / z * F; qui = voir.trace(X, Y, 1 / z, ok, L * k, H * k); j, i = np.nonzero(qui >= 0); t = qui[j, i]
    px, py, x, y, w = i + 0.5, j + 0.5, X[t], Y[t], 1 / z[t]; d = (y[:, 1] - y[:, 2]) * (x[:, 0] - x[:, 2]) + (x[:, 2] - x[:, 1]) * (y[:, 0] - y[:, 2])
    a = ((y[:, 1] - y[:, 2]) * (px - x[:, 2]) + (x[:, 2] - x[:, 1]) * (py - y[:, 2])) / d; b = ((y[:, 2] - y[:, 0]) * (px - x[:, 2]) + (x[:, 0] - x[:, 2]) * (py - y[:, 2])) / d; g = np.stack([a, b, 1 - a - b], 1) * w; g /= g.sum(1, keepdims=True)
    n = N[t]; al = (C[t] * g[..., None]).sum(1); v = tons(al / math.pi * (SC.SOLEIL * np.clip(n @ np.array(ZO.VERS_SOLEIL), 0, None)[:, None] + SC.ambiance(n[:, 2:3]))); v[((T[t][:, 0] - e) * n).sum(1) > 0] = (1, 0, 1)
    I = np.empty((H * k, L * k, 3)); I[:] = (0.59, 0.73, 0.88); I[j, i] = v; return (np.clip(I.reshape(H, k, L, k, 3).mean((1, 3)), 0, 1) * 255 + 0.5).astype('u1')


VUES = (('bas de la butte', (4, -150, -28), (0, 0, 27), 40, 'butte'), ('parvis', (9, -72, -1.3), (0, -10, 22), 70, -3.0), ('est', (120, 5, -1.3), (0, 8, 33), 46, -3.0), ('nord', (-45, 115, -1.3), (0, 15, 33), 52, -3.0),
        ('dessus', (-70, -95, 125), (0, 5, 20), 42, -3.0), ('porche', (-3, -56, -1.3), (1, -33, 8), 60, -3.0), ('de 120 m', (-70, -100, -1.3), (0, 0, 30), 42, -3.0))


def planche(vues, nom, colonnes=4):
    from PIL import Image, ImageDraw
    h, l = vues[0][1].shape[:2]; h += 16; I = Image.new('RGB', (l * colonnes, h * -(-len(vues) // colonnes)), 'white'); d = ImageDraw.Draw(I)
    for i, (t, v) in enumerate(vues): x, y = l * (i % colonnes), h * (i // colonnes); I.paste(Image.fromarray(v), (x, y + 16)); d.text((x + 4, y + 2), t, fill='black')
    I.save(nom)


# ------------------------------------------------------------------ les défauts connus, remis un par un
def defauts():
    """[(nom, mot attendu dans une ligne FAUX, ce qu'il change dans le module)] : le contrôle qui ne rougit pas ne sert à rien."""
    R, B = SC.Regard, SC.Basilique
    def boites():
        # l'ombre lue dans les boîtes d'occultation, qui englobent la basilique
        O = SC.Ombres(); garde = B(O=O, fin=False); O.b.clear(); garde.occulteurs(dedans=-0.3); boite = O.a_l_ombre; SC.Regard = type('R', (R,), {'cache': lambda s, Q, m: np.concatenate([np.asarray(boite(*q.T)) for q in np.array_split(np.asarray(Q), len(Q) // 2000 + 1)]) if m == 0.12 else R.cache(s, Q, m)})
    def soleil():
        # la lumière cuite pour une basilique non tournée
        a = -math.radians(SC.POSE[2]); x, y, z = ZO.VERS_SOLEIL; faux = (x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z); SC.Regard = lambda T, D, p: R(T, faux if D is ZO.VERS_SOLEIL else D, p)
    def sans_pose(): SC.POSE = (SC.POSE[0], SC.POSE[1], 0.0)
    def nord():
        P = SC.COTES['contour_mur_exterieur']['points']; mur = SC.mur_de_rose; SC.mur_de_rose = lambda sx, sy, n, e=0.16: (mur(sx, sy, n, e)[0], max(p[1] for p in P if abs(p[0] - sx * 14.6) < 2.0)) if n[1] > 0 else mur(sx, sy, n, e)
    def porche_court():
        f = B.porche
        def court(s): y = SC.Y_PORCHE; SC.Y_PORCHE = y + 1.5; f(s); SC.Y_PORCHE = y
        B.porche = court
    def nulle():
        f = B.figures; B.figures = lambda s: (f(s), s.Q.cible.face([(*s.R.p(u, 0), 60.0) for u in (0, 1, 2)], (0, 0, 1), color=[[1, 1, 1]] * 3), s.Q.cible.tags.append(''), s.Q.cible.nues.append([1, 1, 1]), s.Q.cible.coins.append(3), s.Q.cible.eclairees.append(True))
    def portes(): f = B.porche; B.porche = lambda s: (f(s), s.quad((0, SC.Y_PORTES), (1, 0), (0, -1), -8, 0, 8, 7, SC.SOMBRE))
    def trou(): f = B.boite; B.boite = lambda s, x0, y0, x1, y1, z0, z1, c, faces='hsnoe', k=1.0: f(s, x0, y0, x1, y1, z0, z1, c, faces.replace('o', '') if z1 > 40 else faces, k)
    def sans_renvoi(): SC.RENVOI_BUTTE = np.ones(3)
    def trop_clair(): SC.RENVOI_BUTTE = np.array((7.0, 6.8, 6.4)); SC.CREUX = 0.5
    return (("ombre lue dans les boîtes englobantes", "cuite à l'ombre", boites), ('soleil du repère local', "cuite à l'ombre", soleil), ('pose oubliée', 'pose :', sans_pose), ('roses au point le plus au nord', 'mur à', nord),
            ('porche plus court de 1,5 m', 'longueur', porche_court), ("triangle d'aire nulle", 'aire nulle', nulle), ('mur des portes en double', 'confondues', portes), ('campanile ouvert', 'trous', trou), ('sans renvoi', 'façade sud', sans_renvoi), ("renvoi réglé sans la carte d'environnement (T1244)", 'façade sud', trop_clair))


def eprouver():
    garde = {k: getattr(SC, k) for k in ('Regard', 'POSE', 'mur_de_rose', 'RENVOI_BUTTE', 'CREUX')}; methodes = {k: getattr(SC.Basilique, k) for k in ('porche', 'figures', 'boite')}; tout = True
    for nom, mot, casser in defauts():
        casser(); _, lignes = controler(SC.construire(True), PRES); [setattr(SC, k, v) for k, v in garde.items()]; [setattr(SC.Basilique, k, v) for k, v in methodes.items()]
        rouge = [x for x in lignes if x.startswith('FAUX')]; bon = any(mot in x for x in rouge); tout &= bon; print(('rougit  ' if bon else 'MUET    ') + nom + ' : ' + (' | '.join(x[5:] for x in rouge) or 'rien'), flush=True)
    return tout


if __name__ == '__main__':
    if '--defauts' in sys.argv: sys.exit(0 if eprouver() else 1)
    tout = True; pres = SC.construire(True); loin = pres.loin()
    for B, budget in ((pres, PRES), (loin, LOIN)): ok, lignes = controler(B, budget); tout &= ok; print(('près' if B.fin else 'loin') + ' :'); print('\n'.join('  ' + x for x in lignes))
    # les deux niveaux ont la même silhouette, au pixel de 20 cm
    T, U = pres.triangles(), loin.triangles(); e = 0.0
    for w in range(0, 360, 45): D = (math.cos(math.radians(w)), math.sin(math.radians(w)), 0.1); a, b = (SC.Regard(np.concatenate([V, T.reshape(-1, 3)[[T[..., k].reshape(-1).argmin() for k in range(3)] + [T[..., k].reshape(-1).argmax() for k in range(3)]].reshape(2, 3, 3)]), D, 0.2).qui >= 0 for V in (T, U)); h, l = min(a.shape[0], b.shape[0]), min(a.shape[1], b.shape[1]); e = max(e, (a[:h, :l] != b[:h, :l]).sum() / a.sum())
    tout &= e < 0.03; print(('OK   ' if e < 0.03 else 'FAUX ') + f'silhouettes des deux niveaux : {100 * e:.1f} % de pixels différents au pire de 8 côtés (au plus 3)')
    if len(sys.argv) > 1: planche([(n, vue(pres, *v)) for n, *v in [(a, b, c, d, 480, 640, s) for a, b, c, d, s in VUES]] + [('de 120 m, niveau lointain', vue(loin, *VUES[-1][1:4]))], os.path.join(sys.argv[1], 'sacre-coeur.png'))
    print('tout est bon' if tout else 'à reprendre'); sys.exit(0 if tout else 1)
