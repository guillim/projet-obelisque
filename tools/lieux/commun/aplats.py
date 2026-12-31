"""T709, T711 : les commerces d'un voisin, vus de l'autre côté d'une porte fermée. Chacun est la vraie devanture (`boutiques.Devanture` : montants, soubassement,
porte, vitrine garnie, glace, bandeau, store), à sa place et à sa largeur, mais sans creuser le mur : le fond de la vitrine est écrasé à quelques centimètres (`Bout.q`).
Elle ne lit que la feuille des boutiques du lieu : objets et fonds du métier s'ils y sont, sinon ceux d'un métier proche (`PROCHES`) ; enseigne si la feuille l'a
(`style.enseignes_voisin`, `enseignes`), sinon un bandeau nu. Ni appel ni texture de plus ; tout part avec le bout fermé quand le voisin se montre."""
import math

import numpy as np

import boutiques as BO
import enseignes_rue as ER
import fiches
import raccord as RA
from repere import RepereLieu
from zones_outils import VERS_SOLEIL

PIERRE, HUISSERIE, APPUI, CROISEE = (250, 240, 218), (214, 208, 196), (206, 194, 170), (74, 76, 78)
AVANCE, FOND = 0.24, 0.115                                                       # la glace devant le nu du mur ; place laissée derrière elle au fond et aux objets
HAUT = 4.12                                                                        # dessus d'une devanture
# quand la feuille du lieu n'a pas les objets d'un métier : ceux d'un autre, du plus proche au plus lointain
PROCHES = {'beaute': ('savon', 'chocolat', 'joaillerie', 'horlogerie'), 'lingerie': ('bain', 'mode', 'couture'), 'chaussures': ('sacs', 'homme', 'couture'), 'cafe': ('tables', 'restaurant'), 'comptoir-japonais': ('cafe', 'the', 'restaurant'),
           'salonthe': ('the', 'chocolat', 'cafe'), 'sacs': ('chocolat', 'horlogerie'), 'sport': ('marin', 'homme'), 'banque': ('or', 'image'), 'ecran': ('televiseurs', 'telephones'), 'brasserie': ('cafe', 'tables', 'restaurant')}
ENS = {'ceruleen': 'celadon'}                                                      # le même nom sous deux clefs


class Feuille:
    """La feuille des boutiques d'un lieu (`boutiques.Boutiques`), et des commerces qui n'y ont pas tous leur enseigne."""
    def __init__(self, B): self.B = B
    def __getattr__(self, nom): return getattr(self.B, nom)
    def prop(self, cle): return ER.prop(BO.BOUTIQUES[cle]['ens']) if BO.BOUTIQUES[cle]['ens'] else 1.0


class Bout(BO.Devanture):
    """Une devanture en applique sur un mur plein : ce qui serait derrière la glace tient devant le mur, dans le même ordre."""
    def q(self, s, d, z): return super().q(s, AVANCE + (d if d >= 0 else d * FOND / 1.3), z)
    def noms(self, s0, s1, z0, z1, d, ens, l, n=1):
        if ens: return super().noms(s0, s1, z0, z1, d, ens, l, n)
        # sans enseigne : un tableau mouluré au ton du bandeau
        self.pan(s0, s1, z0, z1, d, self.teinte)


def vignon(cle):
    """La boutique `cle` de `vignon`."""
    import boutiques_vignon  # noqa: F401  (ses lignes entrent dans `BOUTIQUES`)
    return BO.BOUTIQUES[cle]


def enseignes(cles, pieces=()):
    """{nom: image} à ajouter à la feuille d'un lieu (`plus` de `boutiques.Boutiques`) : les enseignes des devantures qu'on y voit de près, et leurs `pieces` ; les
    fonds (`f-`) à demi-taille, ce sont des dégradés et la feuille compte par rangs de 16."""
    toutes = BO.PV.pieces(); r = {n: (toutes[n][0][::2, ::2].copy(), *toutes[n][1:]) if n.startswith('f-') else toutes[n] for n in pieces}
    for cle, l in cles: b = vignon(cle); h = BO.H_ENS if b['rang'] != 'T' else BO.H_ENS_T; r['ens-' + b['ens']] = np.asarray(ER.peindre(b['ens'], h, round(h * min(ER.prop(b['ens']), (l - 0.3) / 0.62)))), 1, 1, None
    return r


def garnie(B, cle, k):
    """La boutique `cle` avec ce que la feuille de `B` a pour elle ; `k` : son rang, pour que deux voisines d'un même métier ne montrent pas la même chose."""
    b = vignon(cle); P = BO.PV.METIERS; a = lambda n: '|' + n in B.cases; metiers = [b['metier'], *PROCHES.get(b['metier'], ())]
    fonds = [n for n in [b['fond'], *(f for m in metiers if m in P for f in P[m][0])] if n and a(n)] or [n for n in ('f-plis', 'f-sable', 'f-boites') if a(n)]
    pieces = next((r for r in ([n for n in L if a(n)] for L in [b['pieces'] or (), *(P[m][3] for m in metiers if m in P)]) if r), [])
    ens = ENS.get(b['ens'], b['ens']); q = {**b, 'fond': fonds[0], 'pieces': pieces, 'rang0': k % max(1, len(pieces)), 'ens': ens if ens and a('ens-' + ens) else None, 'dr': None, 'faste': False}
    BO.BOUTIQUES['bout-' + cle] = q; return 'bout-' + cle


def poser(B, nom, boites, fronts=None):
    """Sur la feuille `B`, les devantures du lieu `nom` dont le milieu tombe dans une des `boites` [x0, y0, x1, y1] (repère du jeu), sur le front le plus proche :
    un des `fronts` [(x0, y0, x1, y1, nx, ny)] dessinés, sinon celui du relevé. Rend
    [(origine et sens du front, début, fin)], une ligne par devanture."""
    st = fiches.fiches()[nom]['paquet']['style']; R = RepereLieu(*st['repere']); fronts = fronts or [q[:6] for q in RA.lire(nom)['rangees']]; E = B.E[-1]; n0 = E.rasant.n(); pris, faits = set(), []; F_ = Feuille(B)
    la = [q for q in [(*R.jeu(*q[0]), *q[1:3]) for q in st['commerces']] if any(a <= q[0] <= c and b <= q[1] <= d for a, b, c, d in boites)]
    for x, y, large, cle in la:
        def ecart(q):
            L = math.dist(q[:2], q[2:4]); s = ((x - q[0]) * (q[2] - q[0]) + (y - q[1]) * (q[3] - q[1])) / L; return math.hypot(x - q[0] - (q[2] - q[0]) * min(L, max(0, s)) / L, y - q[1] - (q[3] - q[1]) * min(L, max(0, s)) / L)
        x0, y0, x1, y1, nx, ny = min(fronts, key=ecart)[:6]
        if ecart((x0, y0, x1, y1)) > 1.5: continue
        if (y1 - y0) * nx - (x1 - x0) * ny < 0: x0, y0, x1, y1 = x1, y1, x0, y0
        F = Bout(E, (x0, y0), (x1, y1), F_); L = F.L; s = (x - x0) * F.t[0] + (y - y0) * F.t[1]; a, b = max(0.06, s - large / 2), min(L - 0.06, s + large / 2)
        if b - a < 1.6 or any(u < b - 0.05 and v > a + 0.05 and f == (x0, y0) for f, u, v in pris): continue
        pris.add(((x0, y0), a, b)); k = garnie(B, cle, len(faits)); c = F.teinte = BO.BOUTIQUES[k]['c']; F.boutique(a, b, HAUT, k, lambda *_: None)
        if not BO.BOUTIQUES[k]['ens'] and not BO.BOUTIQUES[k]['store']: F.pan(a + 0.12, b - 0.12, 3.2, 3.68, 0.15, BO.teinte(c, 1.25)); F.pan(a + 0.16, b - 0.16, 3.24, 3.64, 0.158, BO.teinte(c, 0.92))
        # le caisson, de la glace au mur : deux joues et le dessus
        nu = lambda s, d, z: (F.a[0] + F.t[0] * s + F.n[0] * d, F.a[1] + F.t[1] * s + F.n[1] * d, z)
        for s, g in ((a, -1), (b, 1)): E.rel([nu(s, 0, 0), nu(s, AVANCE + 0.05, 0), nu(s, AVANCE + 0.05, HAUT), nu(s, 0, HAUT)], (F.t[0] * g, F.t[1] * g, 0), c, 0.8)
        E.rel([nu(a, 0, HAUT), nu(b, 0, HAUT), nu(b, AVANCE + 0.05, HAUT), nu(a, AVANCE + 0.05, HAUT)], (0, 0, 1), c)
        faits.append((F.a, F.t, a, b))
    # la feuille de l'ombre a sa lumière à elle : la normale tournée à l'opposé du soleil, comme dans `vignon` (`boutiques_boulevard.rendre`)
    l = math.hypot(*VERS_SOLEIL[:2]); N = E.rasant.a['normal']; N[n0 * 3:] = [-VERS_SOLEIL[0] / l, 0.0, VERS_SOLEIL[1] / l] * (E.rasant.n() - n0); return faits


def rez(F, x0, y0, x1, y1, nx, ny, pris=(), pas=3.4):
    """Le rez-de-chaussée de pierre d'un front : croisées à deux vantaux et imposte sur leur appui, là où aucune devanture de `pris` (rendu par `poser`) ne passe devant."""
    L = math.dist((x0, y0), (x1, y1)); tx, ty = (x1 - x0) / L, (y1 - y0) / L; n = max(1, round(L / pas)); libre = []
    for (ax, ay), (tx_, ty_), a, b in pris:                                        # un front peut avoir été pris dans l'autre sens
        if abs((ax - x0) * nx + (ay - y0) * ny) < 0.1 and abs(tx_ * nx + ty_ * ny) < 0.01: u = [(ax + tx_ * v - x0) * tx + (ay + ty_ * v - y0) * ty for v in (a, b)]; libre.append(sorted(u))
    def pan(sa, sb, z0, z1, pr, teinte): F.plan([(x0 + tx * v + nx * pr, y0 + ty * v + ny * pr, z) for v, z in ((sa, z0), (sb, z0), (sb, z1), (sa, z1))], teinte, (nx, ny, 0))
    pan(0.02, L - 0.02, 0.02, 4.0, 0.08, PIERRE)
    for i in range(n):
        m = L * (i + 0.5) / n
        if any(a - 0.85 < m < b + 0.85 for a, b in libre): continue
        pan(m - 0.72, m + 0.72, 1.0, 3.3, 0.1, HUISSERIE); pan(m - 0.84, m + 0.84, 0.88, 1.0, 0.14, APPUI)
        for a, b, z0, z1 in ((-0.64, -0.04, 1.08, 2.6), (0.04, 0.64, 1.08, 2.6), (-0.64, 0.64, 2.68, 3.22)): pan(m + a, m + b, z0, z1, 0.11, CROISEE)
