"""Place Vendôme (T658) : une place ordonnancée d'un seul tenant, pas une suite de maisons. L'octogone du relevé porte l'ordonnance de 1699
(arcades à refends et entresol dans l'arc, deux niveaux sous des pilastres géants, entablement, comble brisé d'ardoise à lucarnes), les
frontons des pans coupés et du milieu des grands côtés ; rue de Castiglione et départ de la rue de la Paix : fronts à arcades à la hauteur
de leur égout mesuré. Sol : pavés partout où l'on roule, emprise de la colonne (T660 (Vendôme)) et trémies du parking, fermées. Mesures et comptes :
docs/details-vendome.md. T659 : pierre blonde (gain des matières des murs, renvoi chaud à l'ombre), refends fins, fonds d'arcade peints par métier, traverse, enseigne
et store en relief, agrafes, chapiteaux, garde-corps, œils-de-bœuf et tympans peints (vendome_decor.py), renfoncement profond sous les arcades des rues.
Tout passe par `Ordre` et `arcades`, travée par travée."""
import vue_lointaine as VL
import json, math, os

import brouillon as B
import colonne_vendome as CV
import copies as CO
import croisee as CR
import facade_gare as FG
import facades as FC
import gare as GA
import numpy as np
import mobilier_rue as MR
import vendome_decor as VD
import vendome_mobilier as VM
import vendome_vitrines as VV
from repere import Repere, RepereLieu, dedans

# niveaux de l'ordonnance, en mètres : clef des arcades, bandeau, dessous de l'entablement, corniche, égout mesuré, hauteur du brisis
Z_ARC, Z_BAND, Z_ETAGE, Z_ENT, Z_COR, Z_EGOUT, H_BRISIS, RECUL = 6.3, 7.2, 13.3, 17.7, 19.5, 20.5, 4.3, 1.6
STORE_OMBRE = (1.1, 1.0, 0.86)                                                       # T690 : gain du dessus d'un store à l'ombre, tourné vers le ciel bleu
DERRIERE = 0.35                                                                      # T690 : aucune boîte d'ombre à moins de cela derrière le nu d'un front
L_ARC, CREUX, CREUX_RUE = 2.7, 0.4, 0.4                                               # ouverture d'une arcade, profondeur de son vitrage sur la place et sous les arcades des rues
MIEL, MIEL_OMBRE = (1.0, 0.95, 0.85), (1.0, 0.93, 0.78)                              # gain des murs au soleil et à l'ombre : la pierre blonde de la place, lue grise et lilas en T658
CLAIR_V, PIERRE_V = (236, 220, 186), (226, 208, 172)                                 # les mêmes pierres en relief (corniches, tableaux, lucarnes)
FER_NOIR, TRICOLORE, MARQUISE, LISERE, TAPIS, BUIS = (46, 42, 40), ((38, 66, 150), (240, 240, 236), (196, 44, 48)), (34, 30, 32), (226, 220, 204), (128, 26, 34), (50, 84, 46)      # T660 (Vendôme) : entrées de la Chancellerie et de l'hôtel
TRAVEES = {'L': (11, 5, 11), 'C': (1, 3, 1), 'D': (9, 0, 0)}                       # grand côté, pan coupé, demi petit côté : aile, avant-corps, aile
SAILLIE = {'L': (0.8, 0.5), 'C': (0.0, 0.5), 'D': (0.0, 0.0)}                     # avant-corps, puis ses trois travées sous fronton
ARDOISE, GRANIT, TRAPPE, VITRE = (104, 98, 94), (150, 144, 136), (58, 56, 54), (66, 63, 62)      # T692 : ardoise gris chaud ; (128, 134, 150) se lisait bleu nuit sous le ciel, (86, 82, 84) noire
FOND_TYMPAN = (176, 166, 146)                                                        # T692 : fond du tympan, en relief (pierre un peu plus soutenue que la pièce peinte)
VITRE_TOIT = (52, 56, 66)                                                            # T691 : vitres des lucarnes, en relief


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    garde = FG.CLAIR, FG.PIERRE; FG.CLAIR, FG.PIERRE = CLAIR_V, PIERRE_V             # le relief de facade_gare prend la pierre de la place, le temps de ce bâti
    try: return Vendome(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()
    finally: FG.CLAIR, FG.PIERRE = garde



# T693 : yeux de près pour le `repli` (20 à 100 m au nord de la porte, regard tourné de 25° au plus) : vus de la place seulement, les murs entre les
# pilastres étaient cachés par eux et manquaient dès qu'on descendait la rue, `rivoli` pas encore chargé. 40 pixels demandés : les grandes faces, pas le relief.
PRES = lambda P, cap: [(*P(d, l), cap + s, 40) for d, biais in ((20, 25), (55, 14), (100, 8)) for l in (-8, 0, 8) for s in (-biais, 0, biais)]

class Ordonnance(FG.Monuments):
    """Les murs de la place : pierre blonde par le gain des trois matières, pièces de vendome_decor dans la moitié basse de l'atlas."""
    def pieces(self, T): super().pieces(T); VD.peindre(T)

    def mats(self):
        r = super().mats()
        for m in r:
            if m['nom'].startswith('z-mur'): m['coul'] = [round(v * k, 4) for v, k in zip(m['coul'], MIEL_OMBRE if 'dos' in m['nom'] or 'ombre' in m['nom'] else MIEL)]
        return r

    def tasser(self):
        """Les bouts de façade isolés lisent la rangée nord de l'atlas (0 à 24 m) : vendome_decor la réduit de moitié dans un coin, leurs coordonnées
        suivent. À appeler une fois, après les façades ordinaires et avant les fronts de la place, dont les pièces sont peintes à la place libérée."""
        for m in {id(m): m for m in (getattr(self, n, None) for n in ('soleil', 'dos', 'ombre', 'soleil_b', 'dos_b', 'ombre_b')) if m is not None}.values():
            a = m.a['uv']
            for i in range(0, len(a), 2):
                if a[i + 1] < 24.0 / 46.0 - 1e-4: a[i], a[i + 1] = min(a[i], 1.0) / 2, a[i + 1] / 2


def attribuer(fronts, vers_lieu, reserves):
    """Chaque commerce de la liste prend l'arcade la plus proche d'un front à moins de 9 m (rang P : deux arcades voisines).
    Rend {(front, arcade): (commerce, seconde arcade)} et les noms restés sans front."""
    pris, hors = dict(reserves), []
    for b in sorted(VD.BOUTIQUES, key=lambda b: b['rang'] != 'P'):
        x, y = vers_lieu(b['x'], b['y']); mieux = None
        for f, (p, q, n) in enumerate(fronts):
            L = math.dist(p, q); t = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); s = (x - p[0]) * t[0] + (y - p[1]) * t[1]; e = abs((x - p[0]) * t[1] - (y - p[1]) * t[0])
            if -2 < s < L + 2 and e < 9 and (mieux is None or e < mieux[0]): mieux = (e, f, min(n - 1, max(0, int(s / L * n))), n)
        libres = sorted((j for j in range(mieux[3]) if (mieux[1], j) not in pris), key=lambda j: abs(j - mieux[2])) if mieux else []
        if not libres or abs(libres[0] - mieux[2]) > 3: hors.append(b['nom']); continue
        f, i, n = mieux[1], libres[0], mieux[3]; pris[(f, i)] = (b, False)
        if b['rang'] == 'P':
            for j in (i + 1, i - 1):
                if 0 <= j < n and (f, j) not in pris: pris[(f, j)] = (b, True); break
    return pris, hors


def travees(genre):
    """Rangs (début, fin, saillie, à colonnes) des suites de travées d'un front, et leur nombre."""
    a, c, _ = TRAVEES[genre]; s5, s3 = SAILLIE[genre]; n = sum(TRAVEES[genre])
    if not c: return [(0, n, 0.0, False)], n
    m = (c - 3) // 2
    return [q for q in ((0, a, 0.0, False), (a, a + m, s5, False), (a + m, a + m + 3, s5 + s3, True), (a + m + 3, a + c, s5, False), (a + c, n, 0.0, False)) if q[1] > q[0]], n


def _uv(q): u, z, l, h = q; return [(u + 0.02, z + 0.02), (u + l - 0.02, z + 0.02), (u + l - 0.02, z + h - 0.02), (u + 0.02, z + h - 0.02)]


def vitrage(D, m, haut, mur, creux, n, b=None, bis=False, sombre=False, cle=0):
    """Le fond d'une arcade autour de `m`, à `creux` derrière le mur : la pièce peinte du métier de `b` (menuiserie, vitrine, châssis de l'entresol),
    la traverse de l'entresol en relief à la naissance de l'arc, l'enseigne dessus, le store. `sombre` : au fond d'un renfoncement, toujours à l'ombre.
    T690 : un commerce a sa niche en volume (vendome_vitrines.py) dans la baie de la vitrine, découpée dans la pièce peinte ; une arcade sans commerce
    prend l'un des six fonds fermés, selon `cle` (son rang), jamais le même que sa voisine."""
    R = D.R; r = L_ARC / 2; zs = haut - r; d = mur + creux; k = VD.fond_de(b, cle); u0 = 0.05 + k * (L_ARC * VD.ECH + 0.02) + 0.02; o = True if sombre else None; zp = VD.H_ARC - r
    U = lambda s, z: (u0 + (s - m + r) / L_ARC * (L_ARC * VD.ECH - 0.04), VD.Z_FOND + z * VD.ECH)
    f = zs / zp; h0, h1, xa, xb = VD.BAIE[1] * f, VD.BAIE[3] * f, m - r + VD.BAIE[0], m - r + VD.BAIE[2]; Uz = lambda s, z: U(s, max(0.02, z / f))
    Q = lambda a, z0, c, z1: D.face([(a, z0), (c, z0), (c, z1), (a, z1)], [Uz(a, z0), Uz(c, z0), Uz(c, z1), Uz(a, z1)], d, o)
    if b and b.get('metier'): Q(m - r, 0.0, m + r, h0); Q(m - r, h1, m + r, zs); Q(m - r, h0, xa, h1); Q(xb, h0, m + r, h1); VV.etalage(R, b, bis, xa, xb, d, h0, h1)
    else: Q(m - r, 0.0, m + r, zs)
    C = [(m - r * math.cos(math.pi * j / n), zs + r * math.sin(math.pi * j / n)) for j in range(n + 1)]; D.face(C, [U(s, min(z - zs + zp, VD.H_ARC - 0.02)) for s, z in C], d, o)
    R.plan([(m - r, d - 0.1, zs - 0.36), (m + r, d - 0.1, zs - 0.36), (m + r, d - 0.1, zs), (m - r, d - 0.1, zs)], VD.FONDS[k][0], (0, -1, 0), 1.25)
    if b and b.get('nom'):
        w, h = VD.NOM_MUR; a0, z0, a1, z1 = VD.uv_nom(b['nom']); D.face([(m - w / 2, zs - 0.33), (m + w / 2, zs - 0.33), (m + w / 2, zs - 0.33 + h), (m - w / 2, zs - 0.33 + h)], _uv((a0, z0, a1 - a0, z1 - z0)), d - 0.13, o)
    if b and b.get('store'):
        c = b['store']; za, zb, ya, yb, w = zs - 0.5, zs - 1.36, mur + 0.12, mur - 0.8, r - 0.08;      # pente raide (T690) : le dessus n'est plus lu comme un sol, il reçoit le renvoi chaud à l'ombre
        Q = [(m - w, yb, zb), (m + w, yb, zb), (m + w, ya, za), (m - w, ya, za)]
        dessus = [v * g for v, g in zip(CV.ZO.lin(c), STORE_OMBRE)] if not D.soleil or bool(D.FA.O.a_l_ombre(*R.p(m, mur - 0.4), zb + 0.3)) else c
        R.plan(Q, dessus, (0, -0.7, 0.7)); R.plan(Q[::-1], c, (0, 0.7, -0.7), 0.72); R.plan([(m - w, yb, zb - 0.2), (m + w, yb, zb - 0.2), (m + w, yb, zb), (m - w, yb, zb)], c, (0, -1, 0), 0.94)
        for sg in (-1, 1): R.plan([(m + sg * w, yb, zb), (m + sg * w, ya, za), (m + sg * w, ya, zb)], c, (sg, 0, 0), 0.88)


def arcades(D, x0, x1, nb, z1, haut, d, creux, n, k=0.9, sol=None):
    """Rez-de-chaussée à refends percé de `nb` arcades : les assises filent du trumeau à l'écoinçon (même lecture de la bande), tableaux et intrados
    en relief (`k` : leur ton, `sol` : la dalle d'un renfoncement profond). Rend le milieu de chaque arcade."""
    R = D.R; w = D.refend; r = L_ARC / 2; zs = haut - r; nr = max(1, round(z1 / 2.4)); h = z1 / nr; V = lambda z: w[0] + (w[1] - w[0]) * (z - (nr - 1) * h) / h; x = x0; M = []
    assert zs >= (nr - 1) * h, 'les écoinçons croisent un rang de refends'
    for i in range(nb):
        m = x0 + (x1 - x0) * (i + 0.5) / nb; M.append(m); D.pan(x, m - r, 0.0, z1, w, d); x = m + r
        C = [(m - r * math.cos(math.pi * j / n), zs + r * math.sin(math.pi * j / n)) for j in range(n + 1)]; Q = [(m - r, 0.0)] + C + [(m + r, 0.0)]
        for (s, y), (t, z) in zip(C, C[1:]): D.face([(s, y), (t, z), (t, z1), (s, z1)], [(s, V(y)), (t, V(z)), (t, w[1]), (s, w[1])], d)
        for (s, y), (t, z) in zip(Q, Q[1:]): R.plan([(s, d, y), (t, d, z), (t, d + creux, z), (s, d + creux, y)], FG.PIERRE, (m - (s + t) / 2, 0, haut / 2 - (y + z) / 2), k)
        if sol: R.plan([(m - r, d, 0.02), (m + r, d, 0.02), (m + r, d + creux, 0.02), (m - r, d + creux, 0.02)], sol, (0, 0, 1), 0.7)
    D.pan(x, x1, 0.0, z1, w, d)
    return M


def _vers(pts, n):
    """Les sommets dans le sens qui met la face du côté de `n`."""
    (ax, ay, az), (bx, by, bz), (cx, cy, cz) = pts[:3]; u, v = (bx - ax, by - ay, bz - az), (cx - bx, cy - by, cz - bz)
    return pts if (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] >= 0 else pts[::-1]


class Ordre:
    """Un front de l'ordonnance dans un repère `R` (x le long du mur, la place vers -y), long de `L`, de genre `L`, `C` ou `D` ; `cases` : ses commerces."""
    def __init__(self, FA, R, L, genre, bouts, rang, cases=None, plaque=None):
        self.D, self.R, self.L, self.genre, self.rang, self.cases, self.plaque = FG.Dessin(FA, R, 1), R, L, genre, rang, cases or {}, plaque; self.suites, self.n = travees(genre); self.p = L / self.n
        self.D.refend = (VD.Z_REFEND + 0.01, VD.Z_REFEND + VD.H_REFEND - 0.01)                    # refends fins : six assises par rang de 2,4 m
        self.onglets = [RECUL * (1.0 if b == 'r' else -math.tan(math.pi / 8)) for b in bouts]      # le comble file à l'angle de l'octogone, tourne en croupe à l'entrée d'une rue

    def batir(self):
        for a, b, av, col in self.suites: self.suite(a * self.p, b * self.p, b - a, -av, col, a)
        self.comble()
        return [(a * self.p, b * self.p, av) for a, b, av, _ in self.suites if av]

    def suite(self, x0, x1, nb, d, colonnes, i0=0):
        D, R, k = self.D, self.R, self.rang
        for i, m in enumerate(arcades(D, x0, x1, nb, Z_BAND, Z_ARC, d, CREUX, 5)):
            vitrage(D, m, Z_ARC, d, CREUX, 5, *self.cases.get((k, i0 + i), (None, False)), cle=k * 7 + i0 + i)
            R.bloc(m - 0.22, d - 0.16, m + 0.22, d, Z_ARC - 0.1, Z_ARC + 0.62, FG.CLAIR, 'boe'); D.face([(m - 0.22, Z_ARC - 0.1), (m + 0.22, Z_ARC - 0.1), (m + 0.27, Z_ARC + 0.62), (m - 0.27, Z_ARC + 0.62)], _uv(VD.AGRAFE), d - 0.17)     # agrafe
            R.bloc(m - 1.3, d - 0.45, m + 1.3, d, 7.96, 8.1, FG.CLAIR, 'hbsoe'); D.face([(m - 1.25, 8.1), (m + 1.25, 8.1), (m + 1.25, 9.05), (m - 1.25, 9.05)], _uv(VD.FER), d - 0.43)     # balcon : dalle et fer
            if self.plaque == i0 + i: D.face([(m + L_ARC / 2 + 0.3, 1.7), (m + L_ARC / 2 + 1.0, 1.7), (m + L_ARC / 2 + 1.0, 2.18), (m + L_ARC / 2 + 0.3, 2.18)], _uv(VD.PLAQUE), d - 0.03)
        D.corniche(x0, x1, Z_BAND, 0.3, 0.22, d)
        q, v = FG.croisee((k * 3) % 16, True); D.trame(x0, x1, nb, Z_BAND + 0.3, Z_ETAGE, d=d, l=1.6, seuil=8.1, haut=12.5, q=q, v=v, creux=0.3, rond=False, cadre=0.14)
        q, v = FG.croisee((k * 3 + 5) % 16); D.trame(x0, x1, nb, Z_ETAGE, Z_ENT, d=d, l=1.6, seuil=14.0, haut=16.9, q=q, v=v, creux=0.2, rond=False, cadre=0.1)
        for i in range(nb + 1): self.support(x0 + (x1 - x0) * i / nb, d, colonnes)
        D.pan(x0, x1, Z_ENT, Z_COR, d=d); D.corniche(x0, x1, Z_COR, Z_EGOUT - Z_COR, 0.75, d, dents=True)
        if d: R.bloc(x0, d, x1, 0.0, 0.0, Z_EGOUT, FG.PIERRE, 'oe')
        if colonnes: self.fronton(x0, x1, d)

    def support(self, x, d, colonne, l=0.62, e=0.16):
        """Pilastre géant des deux étages, ou colonne engagée d'un avant-corps à fronton ; chapiteau corinthien peint sur son bloc évasé."""
        D, R, z0, z1 = self.D, self.R, Z_BAND + 0.3, Z_ENT
        if colonne: R.prisme(x, d - 0.3, 0.4, 0.34, z0, z1 - 0.7, 8, FG.CLAIR); l, e = 0.8, 0.66
        else:
            D.piece(x - l / 2, x + l / 2, z0, z1 - 0.7, FG.CANNELE, d - e)
            for s, sg in ((x - l / 2, -1), (x + l / 2, 1)): R.plan([(s, d - e, z0), (s, d, z0), (s, d, z1 - 0.7), (s, d - e, z1 - 0.7)], FG.PIERRE, (sg, 0, 0))
        R.bloc(x - l / 2 - 0.1, d - e - 0.1, x + l / 2 + 0.1, d, z1 - 0.7, z1, FG.CLAIR, 'boe')
        D.face([(x - l / 2 - 0.04, z1 - 0.7), (x + l / 2 + 0.04, z1 - 0.7), (x + l / 2 + 0.18, z1), (x - l / 2 - 0.18, z1)], _uv(VD.CHAPITEAU), d - e - 0.11)

    def fronton(self, x0, x1, d):
        """Fronton sculpté (T690) : le tympan peint est en retrait de ses rampants en relief (face, sous-face à l'ombre, dessus d'ardoise) ; au milieu,
        un écu en saillie aux armes de France (trois fleurs de lis sous une couronne, domaine public), peint sur sa face. T692 : le fond du tympan
        est un plan de pierre en relief ; posé sur la matière vitrée des murs (v6, v7), il renvoyait le ciel : une bande bleue au pied du fronton."""
        R, D, m, z = self.R, self.D, (x0 + x1) / 2, Z_EGOUT; h = (x1 - x0) * 0.21; a, b, f = x0 - 0.5, x1 + 0.5, d - 0.4; u, zt, l, ht = VD.TYMPAN; e, g = 0.4, f - 0.45
        U = lambda s, zz: (u + 0.05 + (s - a - 1.6) * (l - 0.1) / (b - a - 3.2), zt + 0.05 + (zz - z - 0.3) * (ht - 0.1) / (h - 0.9))
        R.plan(_vers([(a, f, z), (b, f, z), (m, f, z + h)], (0, -1, 0)), FOND_TYMPAN, (0, -1, 0)); D.face([(a + 1.6, z + 0.3), (b - 1.6, z + 0.3), (m, z + h - 0.6)], [U(a + 1.6, z + 0.3), U(b - 1.6, z + 0.3), U(m, z + h - 0.6)], f - 0.02)
        for s, sg in ((a, 1), (b, -1)):
            R.plan(_vers([(s, g, z), (m, g, z + h), (m, g, z + h + e), (s, g, z + e)], (0, -1, 0)), FG.CLAIR, (0, -1, 0))
            R.plan(_vers([(s, g, z), (s, f, z), (m, f, z + h), (m, g, z + h)], (sg * 0.4, 0, -0.9)), FG.PIERRE, (sg * 0.4, 0, -0.9), 0.62)
            R.plan(_vers([(s, g, z + e), (m, g, z + h + e), (m, RECUL, z + h + e), (s, RECUL, z + e)], (-sg * 0.3, 0, 1)), ARDOISE, (-sg * 0.3, 0, 1))
        c = z + 0.97; P = [(m + 0.6 * math.cos(math.pi * (j + 0.5) / 4), c + 0.58 * math.sin(math.pi * (j + 0.5) / 4)) for j in range(8)]; D.face(P, [U(s, zz) for s, zz in P], f - 0.2)
        for (s0, z0), (s1, z1) in zip(P, P[1:] + P[:1]): n = ((s0 + s1) / 2 - m, 0, (z0 + z1) / 2 - c); R.plan(_vers([(s0, f - 0.2, z0), (s1, f - 0.2, z1), (s1, f, z1), (s0, f, z0)], n), FG.CLAIR, n, 0.92 if n[2] > 0 else 0.68)

    def comble(self):
        """Comble brisé : le brisis d'ardoise, le terrasson, une lucarne par travée (croisée cintrée et œil-de-bœuf alternés), aucune derrière un fronton."""
        D, R, L, z, (ka, kb) = self.D, self.R, self.L, Z_EGOUT, self.onglets; h = z + H_BRISIS
        R.plan([(0.0, 0.12, z), (L, 0.12, z), (L - kb, RECUL, h), (ka, RECUL, h)], ARDOISE, (0, -0.8, 0.6))
        R.plan([(ka, RECUL, h), (L - kb, RECUL, h), (L - kb - 3.0, RECUL + 7.0, h + 1.5), (ka + 3.0, RECUL + 7.0, h + 1.5)], ARDOISE, (0, 0, 1))
        caches = {i for a, b, _, col in self.suites if col for i in range(a, b)}
        for i in sorted(set(range(self.n)) - caches):
            # T690, recompté sur photo : lucarne de pierre de 1,9 m, fronton cintré, ailerons au pied ; croisée haute et œil-de-bœuf alternés
            x = (i + 0.5) * self.p; oeil = (i + self.rang) % 2; w, t = 0.95, (2.05 if oeil else 2.6); f = 0.2; zb = z + 0.25; zt = zb + t
            R.bloc(x - w, f, x + w, f + 1.7, zb, zt, FG.CLAIR, 'soe')
            A = [(x - w - 0.12, zt), (x + w + 0.12, zt), (x + w * 0.62, zt + 0.36), (x, zt + 0.5), (x - w * 0.62, zt + 0.36)]; R.plan([(s, f - 0.1, zz) for s, zz in A], FG.CLAIR, (0, -1, 0))
            for (s0, z0), (s1, z1) in zip(A[1:], A[2:] + A[:1]): n = (z1 - z0, 0, s0 - s1); R.plan(_vers([(s0, f - 0.1, z0), (s1, f - 0.1, z1), (s1, f + 1.9, z1), (s0, f + 1.9, z0)], n), ARDOISE, n)
            for sg in (-1, 1): R.plan(_vers([(x + sg * w, f, zb), (x + sg * (w + 0.55), f, zb), (x + sg * w, f, zb + t * 0.5)], (0, -1, 0)), FG.CLAIR, (0, -1, 0))
            # T691 : la baie en relief (vitre sombre, petits bois de pierre), plus de pièce peinte sur la matière vitrée des murs
            g = f - 0.03; c = zb + t * 0.55
            if oeil: R.plan(_vers([(x + 0.42 * math.cos(math.pi * (j + 0.5) / 4), g, c + 0.56 * math.sin(math.pi * (j + 0.5) / 4)) for j in range(8)], (0, -1, 0)), VITRE_TOIT, (0, -1, 0))
            else:
                R.plan(_vers([(x - 0.5, g, zb + 0.45), (x + 0.5, g, zb + 0.45), (x + 0.5, g, zt - 0.25), (x - 0.5, g, zt - 0.25)], (0, -1, 0)), VITRE_TOIT, (0, -1, 0))
                for s0, s1, z0, z1 in ((x - 0.04, x + 0.04, zb + 0.45, zt - 0.25), (x - 0.5, x + 0.5, zb + 1.3, zb + 1.38)): R.plan(_vers([(s0, g - 0.02, z0), (s1, g - 0.02, z0), (s1, g - 0.02, z1), (s0, g - 0.02, z1)], (0, -1, 0)), FG.CLAIR, (0, -1, 0))


def front_de_rue(FA, R, L, haut, rang, cases=None, cle=None):
    """Front à arcades des deux rues de l'axe : la galerie n'est pas ouverte, chaque arcade est un renfoncement ombré de `CREUX_RUE`, la devanture
    au fond (essayé à 1,5, 0,75 et 0,5 m : le marcheur s'arrête devant un vide, la règle `marche-mur-invisible` le refuse) ; bandeau, trois étages de croisées, corniche à l'égout `haut`, comble."""
    D = FG.Dessin(FA, R, 0); D.refend = (VD.Z_REFEND + 0.01, VD.Z_REFEND + VD.H_REFEND - 0.01); nb = arcades_de_rue(L); zc = haut - 0.8; e = (zc - 6.4) / 3
    for i, m in enumerate(arcades(D, 0.0, L, nb, 5.9, 5.3, 0.0, CREUX_RUE, 4, 0.62, GRANIT)): vitrage(D, m, 5.3, 0.0, CREUX_RUE, 4, *(cases or {}).get((cle, i), (None, False)), sombre=True, cle=rang * 3 + i)
    D.corniche(0.0, L, 5.9, 0.5, 0.4)
    for k in range(3):
        z = 6.4 + k * e; q, v = FG.croisee((k * 7 + rang) % 16, k == 0); D.trame(0.0, L, nb, z, z + e, l=1.5, seuil=z + 0.55, haut=z + e - 0.85, q=q, v=v, creux=0.0, rond=False, cadre=0.0)
    D.corniche(0.0, L, zc, 0.8, 0.6, dents=True); D.ardoise(0.0, L, haut, 1.4, L - 1.4, 2.4, 3.4, 0.1)
    R.plan([(1.4, 2.4, haut + 3.4), (L - 1.4, 2.4, haut + 3.4), (L - 3.0, 8.0, haut + 4.2), (3.0, 8.0, haut + 4.2)], GA.ZINC, (0, 0, 1))


def arcades_de_rue(L): return max(2, round(L / 3.9))


class Vendome(CR.Croisee):
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d)
        self.FA = Ordonnance(self.O, self.F, 0.4); self.FA.souches_une = self.st.get('souches_une', 0)
        self.F.renvoi = self.F.rv = tuple(a * b for a, b in zip(FC.RENVOI, MIEL_OMBRE))       # le renvoi chaud de la pierre blonde, pour le relief à l'ombre
        for r in self.p.rues: r['surface'] = 'sett'                                # pavés de granit de façade à façade : aucune chaussée d'enrobé

    def immeubles_pierre(self):
        o, p = self.st['ordonnance'], self.p; cx, cy = o['centre']; F = [(q[:2], q[2:4], q[4], q[5]) for q in o['fronts']]
        gros = [(cx + (x - cx) * 1.05, cy + (y - cy) * 1.05) for a, b, g, _ in F for x, y in (a, b)]
        place = lambda r: dedans(gros, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
        axe = lambda r: abs(r[5]) < 0.3 and abs((r[0] + r[2]) / 2 - cx) < 15 and math.dist(r[:2], r[2:4]) > 6
        miens = [r for r in self.rangs if place(r) or axe(r)]; self.rangs = [r for r in self.rangs if r not in miens]
        super().immeubles_pierre()
        for q in sorted({q for r in miens for _, _, q in r[6]} - {q for r in self.rangs for _, _, q in r[6]}): self.masse(p.immeubles[q][0], (p.immeubles[q][1].get('egout') or Z_EGOUT) + 2.5)
        self.FA.tasser()
        rues = []
        for r in (r for r in miens if not place(r)):
            a, b = r[:2], r[2:4]
            if (b[1] - a[1]) * r[4] - (b[0] - a[0]) * r[5] < 0: a, b = b, a           # la rue à droite du sens du front
            eg = sorted(p.immeubles[q][1].get('egout') or Z_EGOUT for _, _, q in r[6]) or [Z_EGOUT]; rues.append((a, b, min(22.0, max(18.0, eg[len(eg) // 2])), (r[4], r[5])))
        # commerces (docs/details-vendome-commerces.md) : l'hôtel et la Chancellerie d'abord, leurs arcades ne reçoivent aucune boutique
        (fh, h0, h1), (fc, c0, c1) = o['hotel'], o['chancellerie']; nu = dict(VD.HOTEL, nom=None, store=VD.STORE_BLANC, clos=0)
        reserves = {(fh, j): (dict(nu, nom=VD.HOTEL['nom']) if (j - h0) % 2 else nu, False) for j in range(h0, h1 + 1)}; reserves.update({(fc, j): (dict(VD.CHANCELLERIE, clos=1) if j == (c0 + c1) // 2 else dict(nom=None, clos=5), False) for j in range(c0, c1 + 1)})
        self.cases, self.sans_front = attribuer([(a, b, sum(TRAVEES[g])) for a, b, g, _ in F] + [(a, b, arcades_de_rue(math.dist(a, b))) for a, b, _, _ in rues], RepereLieu(*self.st['repere']).lieu, reserves)
        VD.poser(v[0]['nom'] for v in self.cases.values() if v[0] and v[0].get('nom'))
        print('vendome : %d arcades à commerce, %d noms posés ; sans front : %s' % (len(self.cases), len({v[0]['nom'] for v in self.cases.values() if v[0] and v[0].get('nom')}), ', '.join(self.sans_front) or 'aucun'))
        self.degager([q[:2] for q in F] + [q[:2] for q in rues])
        for k, (a, b, genre, bouts) in enumerate(F):
            R = GA.front(self.FA.P, a, b, self.solide); L = math.dist(a, b)
            for x0, x1, av in Ordre(self.FA, R, L, genre, bouts, k, self.cases, (c0 + c1) // 2 if k == fc else None).batir(): R.solide((x0 + x1) / 2, -av / 2, (x1 - x0) / 2, av / 2, 'zone-pavillon', Z_EGOUT)
            self.murs_sol.append((*a, *b, *R.v(0, -1))); self.profonds.append(self.murs_sol[-1])      # T690 : le mur de fond recule derrière les niches des vitrines
        for k, (a, b, haut, n) in enumerate(rues): front_de_rue(self.FA, GA.front(self.FA.P, a, b), math.dist(a, b), haut, k, self.cases, len(F) + k); self.murs_sol.append((*a, *b, *n)); self.profonds.append(self.murs_sol[-1])
        self.pieces_du_sol(o)

    def degager(self, fronts):
        """T690 : l'ombre d'un immeuble est faite de boîtes droites de 4 m de large ; devant un mur en biais ou à peine tourné elles dépassaient du nu
        du mur, qui se lisait à l'ombre de son propre immeuble (dents de scie du pan coupé nord-est, grand côté est éteint aux trois quarts).
        Toute boîte qui entre dans le couloir d'un front (de `DERRIERE` derrière le nu à 10 m devant, la place à droite du sens) est recoupée
        en bandes de 0,25 m dont il ne reste que ce qui est hors du couloir."""
        Z = [(a, ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)), math.dist(a, b)) for a, b in fronts]; neuves = []

        def devant(X, Y):
            r = np.zeros(X.shape, bool)
            for a, t, L in Z: s = (X - a[0]) * t[0] + (Y - a[1]) * t[1]; e = (X - a[0]) * t[1] - (Y - a[1]) * t[0]; r |= (s > -0.5) & (s < L + 0.5) & (e > -DERRIERE) & (e < 10.0)
            return r
        for x0, y0, x1, y1, z0, z1 in self.O.b:
            nx, ny = max(1, math.ceil((x1 - x0) / 0.25)), max(1, math.ceil((y1 - y0) / 0.25)); xs, ys = np.linspace(x0, x1, nx + 1), np.linspace(y0, y1, ny + 1); C = devant(*np.meshgrid(xs, ys, indexing='ij'))
            if not C.any(): neuves.append((x0, y0, x1, y1, z0, z1)); continue
            libre = ~(C[:-1, :-1] | C[1:, :-1] | C[:-1, 1:] | C[1:, 1:])
            for i in range(nx):
                bords = np.flatnonzero(np.diff(np.concatenate(([0], libre[i].astype(np.int8), [0]))))
                neuves += [(float(xs[i]), float(ys[j]), float(xs[i + 1]), float(ys[k]), z0, z1) for j, k in zip(bords[0::2], bords[1::2])]
        self.O.b = neuves

    def pieces_du_sol(self, o):
        """Emprise pleine de la colonne (dessinée par colonne_vendome.py, T660 (Vendôme)), ses marches, son ombre et trémies du parking, fermées : des dalles basses, solides."""
        cx, cy = o['centre']; c = o['colonne']; self.F.bloc(cx - c, cy - c, cx + c, cy + c, 0.0, 0.45, GRANIT, 'hsnoe'); self.solide(cx, cy, c, c, 'zone-pavillon', 0.45); self.prendre(cx, cy, c * 1.5); self.ombre(cx, cy, c, c, 0.45)
        for d, z0, z1 in CV.MARCHES: self.F.bloc(cx - d, cy - d, cx + d, cy + d, z0, z1, GRANIT, 'hsnoe')      # T660 (Vendôme) : marches de granit sous le piédestal
        for d, h in ((CV.DEMI_DE + 0.3, CV.Z_COR), (CV.R_BAS * 0.92, CV.Z_CHAP), (2.3, CV.Z_PLATE), (0.9, CV.Z_PIED), (0.5, CV.HAUT - 0.4)): self.ombre_poly([(cx - d, cy - d), (cx + d, cy - d), (cx + d, cy + d), (cx - d, cy + d)], h)      # l'ombre portée, étage par étage
        for x, y, hw, hh in o['rampes']:
            self.F.bloc(x - hw, y - hh, x + hw, y + hh, 0.0, 0.95, GRANIT, 'hsnoe'); self.F.plan([(x - hw + 0.3, y - hh + 0.3, 0.96), (x + hw - 0.3, y - hh + 0.3, 0.96), (x + hw - 0.3, y + hh - 0.3, 0.96), (x - hw + 0.3, y + hh - 0.3, 0.96)], TRAPPE, (0, 0, 1))
            self.solide(x, y, hw, hh, 'zone-pavillon', 0.95); self.prendre(x, y, max(hw, hh) + 1.0); self.ombre(x, y, hw, hh, 0.95)

    def _matieres(self, mailles, textures, mats, copies):
        """T660 (Vendôme) : la colonne, deux pièces à copier et leur modèle de loin (colonne_vendome.py), sur la matière des murs sans le gain de la pierre blonde."""
        super()._matieres(mailles, textures, mats, copies); M = {m['nom']: m for m in FG.Monuments.mats(self.FA)}
        a, b, c, d = CV.pieces(self.FA.soleil, M['z-mur'], M['z-mur-dos'], self.st['ordonnance']['centre']); mailles += a; textures += b; mats += c; copies += d
        if 'candelabre' in self.poses:                                             # T691 : les candélabres du relevé, copiés, leur modèle de loin au-delà de la portée
            mailles += [CO.modele('candelabre', 'vcFlat-efface', VM.candelabre), CO.modele('candelabre-loin', 'vcFlat-efface', VM.candelabre_loin)]
            copies.append(dict(nom='i-candelabre', modele='candelabre', mat='vcFlat-efface', niveaux=[['candelabre-loin', VM.PORTEE]], poses=self.poses['candelabre']))

    # --------------------------------------------------------------- T691 : mobilier du relevé, gens placés
    def garees(self):
        """T692 : berlines sombres le long du bord extérieur des chaussées (`style.garees_bords` : côté -1 ouest ou 1 est, y du début et de la fin,
        sens -1 ou 1 le long de y, abscisse d'où chercher le bord, pas). Chacune à 1,7 m du bord lu sur le relevé, tournée comme lui, la suivante
        à un pas au moins : la sortie est devant elle (T300). L'autre moitié de la chaussée reste libre."""
        p, r = self.p, []
        def bord(y, cote, x):
            while abs(x) > 0.2 and not p.lire(p.chaussee, x, y): x -= cote * 0.1
            return x
        for cote, y0, y1, sens, depart, pas in self.st.get('garees_bords', []):
            for i in range(int((y1 - y0) / pas) + 1):
                y = y0 + i * pas; x = bord(y, cote, cote * depart) - cote * 1.7; dx = bord(y + 3.0, cote, cote * depart) - bord(y - 3.0, cote, cote * depart)
                if all(p.lire(p.chaussee, x - cote * e, y + t) for e in (-0.9, 0.9) for t in (-2.2, 0.0, 2.2, 5.0 * sens)): r.append([round(x, 2), round(y, 2), round(math.atan2(6.0 * sens, dx * sens), 4), 0, (0x1d2126, 0x1f3350, 0x4a4f54, 0x1d2126, 0x23262b)[len(r) % 5]])
        return r

    def le_long(self, *a, **k):
        """Pendant la pose du mobilier, aucune pièce générique le long des bordures (candélabres de rue, bornes de pierre, corbeilles, kiosque, colonne) : celui du relevé seul."""
        return [] if self.sans_generique else super().le_long(*a, **k)

    sans_generique = False

    def meubler_rue(self):
        self.sans_generique = True; super().meubler_rue(); self.sans_generique = False; p = self.p; ici = lambda x, y: any(B.PLN.dans_boite(b, x, y) for b in self.aire); n = {'candelabres': 0, 'bornes': 0, 'corbeilles': 0, 'sans place': 0}
        for q in self.d.get('lampes', []):
            x, y = B.PLN.points(q)[0]
            if not ici(x, y): continue                                             # les lanternes des arcades de la rue sont au nu des façades, hors de l'aire
            if p.lire(p.chaussee, x, y) or not self.ok(x, y, 0.3): n['sans place'] += 1; continue
            self.poser('candelabre', x, y, 0.0, 0.3, VM.HAUT, 'zone-reverbere', genre='reverbere', ombre=(0.1, 0.1, VM.HAUT, 0.6)); n['candelabres'] += 1
        for q in self.d.get('potelets', []):
            x, y = B.PLN.points(q)[0]
            if not ici(x, y): continue
            if not self.ok(x, y, 0.2): n['sans place'] += 1; continue
            self.F.prisme(x, y, 0.11, 0.11, 0, 0.6, 6, VM.ACIER, True); self.solide(x, y, 0.13, 0.13, 'zone-borne', 0.6); self.prendre(x, y, 0.2); self.mobilier.append(['borne', round(x, 2), round(y, 2), 0]); n['bornes'] += 1
        for q in self.d.get('corbeilles', []):
            x, y = B.PLN.points(q)[0]
            if ici(x, y) and self.ok(x, y, 0.4): F, s, m = self.boite(0.0)(x, y); MR.rue(F, s, m).corbeille(0.0, 0.0); self.prendre(x, y, 0.4); n['corbeilles'] += 1
        print('vendome, mobilier du relevé : ' + ', '.join('%d %s' % (v, k) for k, v in n.items()))

    def rendre(self):
        """Les gens placés (`vie.gens`, debout) : le portier devant l'entrée de l'hôtel, tourné vers la place, et deux personnes devant une
        vitrine sur trois, tournées vers elle. Le jeu écarte de lui-même ceux qui tomberaient dans un solide (`peupler`)."""
        r = super().rendre(); o = self.st['ordonnance']; G = []

        def debout(rang, travee, avance, vers_mur):
            (x, y), t = self._devant(rang, travee, avance); n = (-t[1], t[0]) if vers_mur else (t[1], -t[0]); X, Y = self.rl.jeu(x, y); G.append([round(X, 2), round(Y, 2), round(math.atan2(n[1], n[0]) + self.rl.a, 2)])
        rang, j0, j1 = o['hotel']; debout(rang, (j0 + j1) / 2 + 0.45, sum(SAILLIE[o['fronts'][rang][4]]) + 3.0, False)
        vitrines = sorted(k for k, v in self.cases.items() if k[0] < len(o['fronts']) and v[0] and v[0].get('nom') and k[0] != rang)
        for k, i in vitrines[1::3]:
            g = o['fronts'][k][4]; a, c, _ = TRAVEES[g]; av = (sum(SAILLIE[g]) if a < i < a + c - 1 else SAILLIE[g][0] if a <= i < a + c else 0.0) + 1.7
            debout(k, i - 0.12, av, True); debout(k, i + 0.12, av + 0.25, True)
        r[1]['gens'] = G; print('vendome, gens placés : %d' % len(G)); self.replier(r[2], r[3], r[4], r[6])
        return r

    def replier(self, mailles, textures, mats, copies):
        """T692 : la rue de Rivoli et la lisière du jardin au bas de la rue de Castiglione, quand `rivoli` est fermé (on est alors à plus de 150 m de
        la porte : sur la place). Triangles du paquet de `rivoli` vus du haut de la rue (`vue_lointaine.py`) ; ses arbres en images."""
        q = self.fiche['catalogue']; n = (q['nx'], q['ny']); cap = math.degrees(math.atan2(-n[1], -n[0])); P = lambda d, l: (q['x'] + n[0] * d + n[1] * l, q['y'] + n[1] * d - n[0] * l)
        nb = VL.poser(mailles, textures, mats, 'rivoli', 'repli', [(*P(d, l), cap + s, 8) for d in (150, 200, 250, 300) for l in (-9, 0, 9) for s in (-4, 0, 4)] + PRES(P, cap), k=4, sans=('rivoli-peinture', 'rivoli-boutiques', 'rivoli-grille'), zone=(385.0, 140.0, 462.0, 246.0), sol=(385.0, 462.0), k_sol=8, en='z-rue')
        a = VL.arbres_loin('rivoli', 'arbres-fond', 'repli-arbres'); p = [a['poses'][i:i + 5] for i in range(0, len(a['poses']), 5)]; a['poses'] = [v for e in p if 385 < e[0] < 462 for v in e]; copies.append(a)
        print('vendome, repli : %d triangles, %d arbres' % (nb, len(a['poses']) // 5))

    def _devant(self, rang, travee, avance):
        """Point du sol devant le milieu d'une travée d'un front de la place, à `avance` mètres du nu du mur, et le sens du front."""
        x0, y0, x1, y1 = self.st['ordonnance']['fronts'][rang][:4]; l = math.dist((x0, y0), (x1, y1)); t = ((x1 - x0) / l, (y1 - y0) / l); s = (travee + 0.5) * l / sum(TRAVEES[self.st['ordonnance']['fronts'][rang][4]])
        return (x0 + t[0] * s + t[1] * avance, y0 + t[1] * s - t[0] * avance), t

    def p_chancellerie(self, q):
        """Entrée de la Chancellerie (T660 (Vendôme)) : deux drapeaux tricolores sur les trumeaux de la porte, et la rangée de potelets à chaîne devant l'avant-corps, ouverte devant la porte."""
        rang, j0, j1 = self.st['ordonnance']['chancellerie']; jm = (j0 + j1) / 2; av = sum(SAILLIE['L']); F = self.F
        for g in (-0.5, 0.5):
            (x, y), t = self._devant(rang, jm + g, av + 0.75); n = (t[1], -t[0])
            F.bloc(min(x, x - n[0] * 0.8) - 0.03 * abs(n[1]), min(y, y - n[1] * 0.8) - 0.03 * abs(n[0]), max(x, x - n[0] * 0.8) + 0.03 * abs(n[1]), max(y, y - n[1] * 0.8) + 0.03 * abs(n[0]), 10.3, 10.36, FER_NOIR, 'hsnoeb')
            for k, c in enumerate(TRICOLORE): u = (k - 1.5) * 0.42; F.bloc(min(x + t[0] * u, x + t[0] * (u + 0.42)) - 0.02 * abs(t[1]), min(y + t[1] * u, y + t[1] * (u + 0.42)) - 0.02 * abs(t[0]), max(x + t[0] * u, x + t[0] * (u + 0.42)) + 0.02 * abs(t[1]), max(y + t[1] * u, y + t[1] * (u + 0.42)) + 0.02 * abs(t[0]), 8.1, 10.3, c, 'hsnoeb')
        P = [self._devant(rang, j0 + (j1 + 1 - j0) * k / 8 - 0.5, av + q['avance'])[0] for k in range(9)]
        for k, (x, y) in enumerate(P):
            F.prisme(x, y, 0.1, 0.1, 0, 0.82, 6, FER_NOIR); F.prisme(x, y, 0.1, 0.0, 0.82, 0.94, 6, FER_NOIR); self.solide(x, y, 0.12, 0.12, 'zone-potelet', 1.0); self.prendre(x, y, 0.2)
            if k < 8 and k not in (3, 4):
                u, v = P[k + 1]; F.bloc(min(x, u) - 0.025, min(y, v) - 0.025, max(x, u) + 0.025, max(y, v) + 0.025, 0.56, 0.62, FER_NOIR, 'hsnoeb'); self.solide((x + u) / 2, (y + v) / 2, abs(u - x) / 2 + 0.05, abs(v - y) / 2 + 0.05, 'zone-potelet', 0.7)

    def p_entree_hotel(self, q):
        """Entrée du grand hôtel (T660 (Vendôme)) : marquise sombre à liseré clair sur deux hampes, tapis rouge, deux buis taillés dans leur bac."""
        rang, j0, j1 = self.st['ordonnance']['hotel']; (x, y), t = self._devant(rang, (j0 + j1) / 2, 0.0); n = (t[1], -t[0]); F = self.F; p, l = q['profondeur'], q['largeur'] / 2
        boite = lambda a0, a1, b0, b1, z0, z1, c: F.bloc(min(x + n[0] * a0 + t[0] * b0, x + n[0] * a1 + t[0] * b1), min(y + n[1] * a0 + t[1] * b0, y + n[1] * a1 + t[1] * b1), max(x + n[0] * a0 + t[0] * b0, x + n[0] * a1 + t[0] * b1), max(y + n[1] * a0 + t[1] * b0, y + n[1] * a1 + t[1] * b1), z0, z1, c, 'hsnoeb')
        boite(0.0, p, -l, l, 4.3, 4.42, MARQUISE); boite(p - 0.04, p + 0.02, -l, l, 4.0, 4.42, LISERE); boite(0.0, p + 1.2, -1.2, 1.2, CV.ZO.SLAB_H, CV.ZO.SLAB_H + 0.03, TAPIS)
        for s in (-1, 1):
            a, b = x + n[0] * (p - 0.12) + t[0] * s * (l - 0.12), y + n[1] * (p - 0.12) + t[1] * s * (l - 0.12); F.prisme(a, b, 0.05, 0.05, 0, 4.3, 6, LISERE); self.solide(a, b, 0.08, 0.08, 'zone-potelet', 4.3); self.prendre(a, b, 0.2)
            a, b = x + n[0] * 0.7 + t[0] * s * (l + 0.7), y + n[1] * 0.7 + t[1] * s * (l + 0.7); F.bloc(a - 0.32, b - 0.32, a + 0.32, b + 0.32, 0, 0.6, MARQUISE, 'hsnoe'); F.prisme(a, b, 0.2, 0.42, 0.6, 1.0, 8, BUIS); F.prisme(a, b, 0.42, 0.34, 1.0, 1.35, 8, BUIS); F.prisme(a, b, 0.34, 0.0, 1.35, 1.6, 8, BUIS)
            self.solide(a, b, 0.4, 0.4, 'zone-corbeille', 1.6); self.prendre(a, b, 0.7); self.ombre(a, b, 0.35, 0.35, 1.5, 0.6)
