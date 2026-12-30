"""Contrôle hors du jeu de la basilique (`sacre_coeur.py`), aux critères de docs/details-sacre-coeur.md §10 :
silhouette à moins de 0,5 m des cotes, 20 baies, 60 arcades, 10 lobes par rose, 22 corbeaux, l'édicule au-dessus du pignon, budgets.
    python3 -I tools/lieux/commun/sacre_coeur_controle.py [dossier]   (dossier : y dessine trois élévations en PNG, à regarder)"""
import math, os, sys

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import sacre_coeur as SC

PRES, LOIN, ECART = 32000, 5500, 0.5


def triangles(B):
    """(nom de maille, étiquette, trois sommets (x, y, z) du repère local, couleur) de chaque triangle."""
    for nom, m in B.mailles.items():
        p, c = m.a['position'], m.a['color']
        for i in range(0, len(m.idx), 3):
            j = m.idx[i:i + 3]; yield nom, m.tags[i // 3], [(p[3 * k], -p[3 * k + 2], p[3 * k + 1]) for k in j], c[3 * j[0]:3 * j[0] + 3]


def groupes(valeurs, ecart):
    """Nombre de paquets de valeurs séparés de plus de `ecart` (sur un cercle si ce sont des angles : passer `tour`)."""
    v = sorted(valeurs); return 0 if not v else 1 + sum(b - a > ecart for a, b in zip(v, v[1:]))


def angles(T, ecart, u=0, v=1, cu=0.0, cv=0.0):
    """Paquets de triangles autour d'un centre, par l'angle de leur milieu (axes u, v du repère), le tour refermé."""
    a = sorted(math.atan2(sum(q[v] for q in t) / 3 - cv, sum(q[u] for q in t) / 3 - cu) for t in T)
    n = groupes(a, ecart); return n - 1 if n > 1 and a[0] + 2 * math.pi - a[-1] <= ecart else n


def rayon_max(S, z, h=0.08, cx=0.0, cy=0.0):
    r = [math.hypot(x - cx, y - cy) for x, y, zz in S if abs(zz - z) <= h]; return max(r) if r else None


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
        m = rayon_max(D, z, 0.6); pires.append((abs(m - r), f'dôme à {z} m : {m:.2f} au lieu de {r}'))
    C = [q for nom, _, t, _ in T if nom == 'coupoles' for q in t if math.hypot(q[0] - CP['axes_x'], q[1] - CP['axes_y_sud']) < 8]
    for z, r in CP['profil_h_r']:
        if 40.0 < z < 43.4: continue
        m = rayon_max(C, z, 0.6, CP['axes_x'], CP['axes_y_sud']); pires.append((abs(m - r), f'coupole à {z} m : {m:.2f} au lieu de {r}'))
    e, quoi = max(pires); dire(e < ECART, f'profils des coupoles : pire écart {e:.2f} m ({quoi})')
    zmax = max(q[2] for q in D); dire(abs(zmax - GD['croix_h'][1]) < ECART, f'haut de la croix du dôme {zmax:.2f} m (cote {GD["croix_h"][1]})')
    # pied des murs : les arêtes au sol des triangles ; chaque point du contour officiel en est à moins de l'écart
    bas = [q for q in S if abs(q[2]) < 0.02]; P = SC.COTES['contour_mur_exterieur']['points']
    A = [(a, b) for _, _, t, _ in T for a, b in zip(t, t[1:] + t[:1]) if abs(a[2]) < 0.02 and abs(b[2]) < 0.02 and a[:2] != b[:2]]
    def seg(p, a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; f = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
        return math.hypot(p[0] - a[0] - f * dx, p[1] - a[1] - f * dy)
    loin = max(min(seg(p, a, b) for a, b in A) for p in P)
    dire(loin < ECART, f'contour officiel : chaque point à {loin:.2f} m au plus du pied des murs')
    xs = [q[0] for q in bas]; ys = [q[1] for q in bas]
    dire(abs(max(xs) - min(xs) - SC.COTES['emprise']['largeur_transept']) < ECART, f'largeur au transept {max(xs) - min(xs):.2f} m (cote 50,6)')
    lg = max(ys) - SC.Y_PORCHE; dire(abs(lg - SC.COTES['emprise']['longueur_avec_porche']) < 0.6, f'longueur porche compris {lg:.2f} m (cote 91,9)')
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
    return ok, lignes, T


def dessiner(T, nom, vue, l=900):
    """Élévation à plat, faces éclairées d'un soleil fixe : vue 'sud' (x, z), 'est' (y, z), 'dessus' (x, y)."""
    from PIL import Image, ImageDraw
    k = l / 110.0; img = Image.new('RGB', (l, l), (150, 180, 210)); d = ImageDraw.Draw(img)
    ax = {'sud': (0, 2, 1), 'est': (1, 2, 0), 'dessus': (0, 1, 2)}[vue]; sg = 1
    # du plus loin au plus près : le sud regarde vers le nord, l'est vers l'ouest, le dessus vers le bas
    def cle(t): return sum(q[ax[2]] for q in t[2]) * (-1 if vue == 'sud' else 1)
    for _, _, t, c in sorted(T, key=cle):
        pts = [(l / 2 + sg * q[ax[0]] * k, (l - 40 - q[ax[1]] * k) if vue != 'dessus' else (l / 2 - q[ax[1]] * k)) for q in t]
        g = [min(255, int(255 * v ** (1 / 2.2))) for v in c]; d.polygon(pts, fill=tuple(g))
    img.save(nom)


if __name__ == '__main__':
    tout = True
    for fin, budget in ((True, PRES), (False, LOIN)):
        B = SC.construire(fin); ok, lignes, T = controler(B, budget); tout &= ok
        print(('près' if fin else 'loin') + ' :'); print('\n'.join('  ' + x for x in lignes))
        if len(sys.argv) > 1:
            for v in ('sud', 'est', 'dessus'): dessiner(T, os.path.join(sys.argv[1], f'sacre-{"pres" if fin else "loin"}-{v}.png'), v)
    print('tout est bon' if tout else 'à reprendre'); sys.exit(0 if tout else 1)
