"""Bas des Champs-Élysées et avenue Winston-Churchill (T490, T562) : le plan et le mobilier du brouillon, plus les deux palais (`petit_palais.py`,
`grand_palais.py`) à l'emprise du relevé, et les notables de la liste `style.pieces`. Cotes : docs/details-champs.md. Constructeur `champs`."""
import json
import math
import os

import numpy as np

import brouillon as B
import caches as CA
import champs_bords as CB
import facades as FC
import fiches
import grand_palais as GP
import grand_palais_ouest as GO
import jardins_champs as JC
import marcheur as MA
import oeuvres_champs as OC
import palais as PA
import petit_palais as PP
import raccord as RA
import sculptures as SC
import vue_lointaine as VL
import zones_royale_facades as AT
import zones_tuileries_feuil as FE
import zones_tuileries_statues as ST
from copies import modele
from jardin import Volumes
from mobilier_jardin import banc
from repere import Repere, bandes, dedans, oreilles
from zones_outils import SLAB_H, VERS_SOLEIL, ReliefRenvoi, trancher
from zones_tuileries_feuil import _simplifier

# façades du relevé : point de départ, point d'arrivée (l'avenue est à gauche en allant de l'un à l'autre), pièce, point intérieur du bâtiment
SOL_CLAIR = {'tulipes': 5.6, 'salon': OC.RAYON}
PALAIS = [((-450.2, -214.1), (-494.3, -101.9), PP.petit, (-430.0, -150.0), 14.9), ((-591.1, -92.7), (-516.8, -282.7), GP.grand, (-610.0, -200.0), 19.0)]


def _rien(m):
    """Le moule d'un banc posé en copie : rien n'est cuit dans le mobilier (T629)."""


def _ombres(m, rot):
    """Par sommet du modèle `m` tourné de `rot` : la face reçoit-elle le renvoi des faces à l'ombre, comme `Moules.cuire` le décide ?"""
    N = m.a['normal']; c, s = math.cos(rot), math.sin(rot)
    return tuple((N[i] * c + N[i + 2] * s) * VERS_SOLEIL[0] - (-N[i] * s + N[i + 2] * c) * VERS_SOLEIL[1] + N[i + 1] * VERS_SOLEIL[2] < 0.05 and abs(N[i + 1]) < 0.5 for i in range(0, len(N), 3))


def pages_utiles(mailles, textures, marge, bloc):
    """T629, `style.pages_utiles` [marge, bloc] : les pages `route-ij` ne sont lues que par les bordures et la peinture, à leur place
    dans le repli (`sol_lieu.Feuille.page`), soit un texel sur six ; le reste pesait autant. Un pavé de `bloc` texels dont aucun n'est à
    moins de `marge` texels d'un triangle qui la lit prend sa moyenne : rien de lu ne change, et les niveaux réduits de `bloc` fois ou plus
    non plus (la moyenne est gardée). Rend (texels lus, texels gardés, texels) pour le rapport."""
    P = B.SL.PLACE; lus = gardes = tous = 0
    for t in textures:
        if not t['nom'].startswith('route-') or t['nom'].startswith('route-m'): continue
        c = t['nom'][5:]; w, h = t['l'], t['h']; M = np.zeros((h, w), bool)
        for e in mailles:
            if not e['nom'].endswith(('-bordures' + c, '-peinture' + c)): continue
            for a, b_, d in np.asarray(e['m'].a['position'], float).reshape(-1, 3)[np.asarray(e['m'].idx, int).reshape(-1, 3)]:
                n = int(max(np.linalg.norm(b_ - a), np.linalg.norm(d - a), np.linalg.norm(d - b_)) / 0.25) + 2; u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); k = u + v <= 1; q = a + u[k][:, None] * (b_ - a) + v[k][:, None] * (d - a)
                M[(((-q[:, 2] - P.Y0) % P.LY) / P.LY * h).astype(int) % h, (((q[:, 0] - P.X0) % P.LX) / P.LX * w).astype(int) % w] = True
        lus += int(M.sum()); M = np.any([np.roll(M, (i, j), (0, 1)) for i in range(-marge, marge + 1) for j in range(-marge, marge + 1)], 0)
        D = np.frombuffer(t['data'], np.uint8).reshape(h, w, t['c']).copy()
        for j in range(0, h, bloc):
            for i in range(0, w, bloc):
                if M[j:j + bloc, i:i + bloc].any(): gardes += M[j:j + bloc, i:i + bloc].size
                else: D[j:j + bloc, i:i + bloc] = np.round(D[j:j + bloc, i:i + bloc].reshape(-1, t['c']).mean(0))
        t['data'] = D.tobytes(); tous += w * h
    return lus, gardes, tous


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = Champs(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); return (sim, vie, CA.retirer(nom, mailles), *reste)      # T575 : sans les faces qu'on ne voit de nulle part


def _au_pas(m, pas):
    """Les sommets de `m` arrondis au pas donné par attribut (1 / `pas`) : `Brouillon` arrondit ensuite plus fin, sans rien y changer."""
    for k, v in m.a.items():
        if k in pas: m.a[k] = (np.round(np.asarray(v) * pas[k]) / pas[k]).tolist()


SUD_RONDPOINT = -130.0


def joindre(m, autre):
    """Verse les triangles d'`autre` dans `m` (mêmes attributs)."""
    n = m.n(); m.idx += [i + n for i in autre.idx]
    for k in m.a: m.a[k] += autre.a[k]


def _fronts_lointains(mailles, x_max):
    """T689 : les fronts de `rondpoint` qui dépassent 240 m de sa porte, un pan et un brisis par maison de son relevé (`rangees.json`), 0,6 m derrière le vrai mur : leurs
    façades en relief sont faites de trop petits triangles pour `vue_lointaine`, et l'horizon peint se voyait au ras du sol entre les arbres. Rend le nombre de triangles."""
    R = json.load(open(os.path.join(fiches.LIEUX, 'rondpoint', 'rangees.json'), encoding='utf-8'))['rangees']; M = {k: next(e['m'] for e in mailles if e['nom'] == 'loin-rondpoint-' + k) for k in ('mur', 'mur-dos')}; n0 = sum(m.tri() for m in M.values())
    for x0, y0, x1, y1, nx, ny, _, maisons, *_ in R:
        L = math.dist((x0, y0), (x1, y1)); ux, uy = (x1 - x0) / L, (y1 - y0) / L
        if min(x0, x1) > x_max or nx < -0.3 or L < 4: continue
        m = M['mur' if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.02 else 'mur-dos']
        for s0, s1, h, f in maisons:
            p = lambda s, r, z: (x0 + ux * s - nx * r, y0 + uy * s - ny * r, z); u0, u1 = f * 0.3, f * 0.3 + (s1 - s0) / AT.AL
            for z0, z1, r1, v0, v1 in ((0.0, h, 0.6, 0.0, h / AT.AH), (h, h + 3.3, 2.6, 0.875, 0.945)):
                m.face([p(s0, 0.6, z0), p(s1, 0.6, z0), p(s1, r1, z1), p(s0, r1, z1)], (nx, ny, 0), uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)], aFen=[(0.0,) * 4] * 4)
    return sum(m.tri() for m in M.values()) - n0


class Champs(B.Brouillon):
    def faire_aire(self):
        super().faire_aire(); self.aire.append(CB.boite())
        for q in self.st.get('pieces', []):                                        # T575 : le sol de gravier des deux œuvres, pris sur la pelouse
            if q['piece'] in SOL_CLAIR: r = SOL_CLAIR[q['piece']]; self.p.herbe &= ~self.p.masque([[(q['x'] + r * math.cos(k * math.pi / 16), q['y'] + r * math.sin(k * math.pi / 16)) for k in range(32)]])

    def mailler_sol(self): M = super().mailler_sol(); CB.sol(self, M); return M

    BOSQUET = CB.BOSQUET

    def arbres(self): n, f = self.G.n(), self.H.n(); super().arbres(); CB.teinter(self.G, n, CB.TON); CB.teinter(self.H, f, CB.TON_PLATANE); CB.houppiers(self, [t[:2] for t in self.troncs if t[2] == 'masse'])

    def porte_ouest(self):
        """T680 : la porte de `rondpoint` dans le bord ouest, lue dans sa fiche : (x, y, demi-largeur de la chaussée, et T684 : y0, y1 de la porte entière,
        chaussée et promenades)."""
        q = fiches.fiches()['rondpoint']; y, st = q['catalogue']['y'], q['paquet']['style']; g = st['gorge']; return (q['catalogue']['x'], y, g, *st.get('porte_large', (y - g, y + g)))

    def hors_porte(self, a, b, n):
        """T680 : ce qui reste d'un tronçon du bord ouest une fois la porte de `rondpoint` ouverte (rien n'y barre plus l'avenue)."""
        if n != (1, 0): return [(a, b)]
        *_, y0, y1 = self.porte_ouest(); bas, haut = sorted((a[1], b[1])); R = [(u, v) for u, v in ((bas, min(haut, y0)), (max(bas, y1), haut)) if v - u > 0.6]
        return [((a[0], v), (a[0], u)) if a[1] > b[1] else ((a[0], u), (a[0], v)) for u, v in R]

    def rideau(self, a, b, n, h):
        if n == (0, 1) and -560 < a[0] < -460: CB.limite_sud(self, a, b, n)
        else:
            # face au théâtre et à l'avenue qui continue, une haie basse : on voit par-dessus
            for u, v in self.hors_porte(a, b, n): super().rideau(u, v, n, 1.25 if n == (1, 0) else h)

    def _bacs(self, a, b, n):
        if n == (0, 1) and -560 < a[0] < -460: CB.barrieres(self, a, b)
        else:
            for u, v in self.hors_porte(a, b, n): super()._bacs(u, v, n)

    def volume(self, c, h): CB.volume(self, c, h)

    def cuit(self, nom, fab, x, y, rot, *a, **k):
        """T629, `style.bancs_copies` : un banc n'est plus cuit ici ; solide, ombre au sol et siège restent posés de même, `_bancs` le dessine."""
        if fab is banc and 'bancs_copies' in self.st: self.__dict__.setdefault('bancs', []).append((x, y, rot)); fab = _rien
        super().cuit(nom, fab, x, y, rot, *a, **k)

    def _bancs(self):
        """T629, `style.bancs_copies` [portée, lots] : les bancs en copies, plus rien passé `portée` m (177 bancs cuits pesaient 5 664 triangles
        où qu'on soit). Une copie ne sait pas de quel côté est le soleil : un lot par jeu de faces à l'ombre, le renvoi cuit dans son modèle,
        donc la même pièce au sommet près. Seuls les `lots` plus grands deviennent des lots (un appel chacun) ; les autres bancs restent cuits."""
        portee, lots = self.st['bancs_copies']; G = {}; r = []
        for x, y, rot in self.__dict__.get('bancs', []): G.setdefault(_ombres(modele('banc', 'vcFlat', banc)['m'], rot), []).append((x, y, rot))
        for i, (k, L) in enumerate(sorted(G.items(), key=lambda v: -len(v[1]))):
            if i >= lots: [self.moules.cuire(self.F, banc, *q) for q in L]; continue
            e = modele('banc-%d' % i, 'vcFlat', banc); C = e['m'].a['color']
            for j, o in enumerate(k):
                if o: C[3 * j:3 * j + 3] = [v * f for v, f in zip(C[3 * j:3 * j + 3], self.F.rv)]
            r.append((e, dict(nom='i-banc-%d' % i, modele='banc-%d' % i, mat='vcFlat', niveaux=[['', portee]], poses=[v for x, y, rot in L for v in (x, 0.0, -y, rot, 1.0)])))
        return r

    def meubler_parc(self): super().meubler_parc(); CB.bouts_de_haie(self)

    def place(self, q, T=None): return Repere(T or self.T, q['x'], q['y'], math.radians(q.get('cap', 0)), self.solide)

    def statue(self, nom, fab, q, z, ech, ray):
        """Un bronze en copie (matière des statues du jardin), posé à `z` m ; il se retire à 110 m."""
        self.bronzes = {**getattr(self, 'bronzes', {}), nom: fab}; self.poses['b-' + nom] = [q['x'], z, -q['y'], math.radians(q['cap']), ech]; self.prendre(q['x'], q['y'], ray)
        self.mobilier.append(['statue', q['x'], q['y'], round(math.radians(q['cap']), 2), nom]); self.ombre(q['x'], q['y'], 0.5, 0.5, z + 1.7 * ech, 0.8)

    def p_marcheur(self, q): MA.poser(self, q)

    def p_clemenceau(self, q): z = JC.rocher(self.place(q), self.place(q).solide); self.statue('clemenceau', SC.clemenceau, q, z, SC.ECH_CLEMENCEAU, 3.6); self.ombre(q['x'], q['y'], 2.0, 2.0, 1.2, 0.85); self._parterre(self.place(q))

    def _parterre(self, R):
        """Le massif de fleurs rouges au pied du rocher, côté place : trois rangs serrés, bas, qui arrêtent."""
        for i in range(5):
            u = 3.5 + 0.36 * i; h = 0.34 + 0.08 * (i % 2)
            for s in (-1, 1):
                n = R.v(s, 0); q = 0.75 + 0.3 * max(0.0, n[0] * VERS_SOLEIL[0] + n[1] * VERS_SOLEIL[1]); P = [(*R.p(u + s * 0.3, -4.0), 0), (*R.p(u + s * 0.3, 4.0), 0), (*R.p(u, 4.0), h), (*R.p(u, -4.0), h)]
                self.G.face(P, (*n, 0.8), uv=[FE.uv('fleurs', a + i * 1.7, t) for a, t in ((0, 0), (8, 0), (8, 1), (0, 1))], color=[[1.6 * q, 0.62 * q, 0.5 * q]] * 4)
        for v in (-1, 1): a, b = R.p(3.2, v * 4.0), R.p(5.2, v * 4.0); self.G.bande(a, b, 0, 0.36, 'fleurs', [1.4, 0.55, 0.45], (*R.v(0, v), 0))
        R.solide(4.2, 0, 1.0, 4.0, 'zone-borne', 0.5); self.prendre(*R.p(4.2, 2.2), 2.4); self.prendre(*R.p(4.2, -2.2), 2.4)

    def oeuvre(self, q, fab, seuil, portee):
        """T575 : une œuvre en copie sur le métal de la place, un niveau de loin passé `seuil` m, rien passé `portee`."""
        k = q['piece']; self.oeuvres = [*getattr(self, 'oeuvres', []), (k, fab, seuil, portee, [q['x'], SLAB_H, -q['y'], math.radians(q['cap']), 1.0])]; self.mobilier.append(['statue', q['x'], q['y'], round(math.radians(q['cap']), 2), k])

    def p_tulipes(self, q):
        R = self.place(q); self.oeuvre(q, OC.tulipes, 42.0, 250.0); a, b, h = OC.DALLE_T; A, B, H = OC.SOCLE_T; self.prendre(q['x'], q['y'], 5.2)
        R.solide(-0.35, 0, a, b, 'zone-borne', h); R.solide(-0.25, 0, A + 0.3, B, 'zone-pavillon', 12.6); self.ombre(q['x'], q['y'], A, B, H, 0.85)
        for g, P, c in OC.ombres_tulipes(): self.ombres.append((g, [(x + q['x'], y + q['y']) for x, y in P], c))

    def p_salon(self, q):
        R = self.place(q); self.oeuvre(q, OC.salon, 26.0, 110.0); self.prendre(q['x'], q['y'], OC.RAYON); f = OC.FEMME
        R.solide(f - 0.1, 0, 0.5, 0.8, 'zone-statue', 1.9); R.solide(f + 0.62, 0, 0.28, 0.3, 'zone-statue', 1.9); self.ombre(*R.p(f, 0), 0.45, 0.6, 0.6, 0.8); self.ombre(*R.p(f, 0), 0.2, 0.25, 1.75, 0.7)
        for g, (x, y), c in OC.SIEGES: R.solide(x, y, c, c, 'zone-statue', 0.5); self.ombre(*R.p(x, y), 0.18, 0.18, 0.46, 0.6)

    def p_coq(self, q):
        """La grille du Coq et la haie du jardin de l'Élysée, derrière elle, qui ferme jusqu'au bord de la carte."""
        R = self.place(q, self.F); c = q['cote']; JC.grille_du_coq(R, R.solide, c); y1 = self.p.y1 - q['y']; self.prendre(q['x'], q['y'] + 3, 6.0)
        for s in (-1, 1):
            a, b = R.p(s * 3.4, 1.3), R.p(s * c, 1.3); B.buis(self.G, a, b, 0.7, 3.1, 'ab'); B.buis(self.G, R.p(s * (c + 0.1), 0.2), R.p(s * (c + 0.1), y1), 0.5, 3.1, 'a'); R.solide(s * (c + 0.1), y1 / 2, 0.55, y1 / 2, 'zone-borne', 3.0)
        R.solide(0, y1 / 2, c, y1 / 2, 'zone-borne', 3.0)

    def p_marigny(self, q): JC.marigny(self.place(q))

    def p_vasque(self, q): R = self.place(q); JC.vasque(R); SC.verser_dans(R, SC.assise(1), 0, 0, 2.75, 0, 0.95, SC.VERDET); R.solide(0, 0, 0.9, 0.9, 'zone-pavillon', 3.0)

    def immeubles_parc(self):
        self.PF = Volumes()                                                      # détails du Petit Palais : leur propre maillage, à portée
        self.PO = Volumes()                                                      # T703 : côté ouest du Grand Palais, de même
        for q in self.st.get('pieces', []): getattr(self, 'p_' + q['piece'])(q)
        tous = self.p.immeubles; palais = [next(i for i, (c, _) in enumerate(tous) if dedans(c, *q[3])) for q in PALAIS]
        # sans la tourelle de l'angle nord-est du Grand Palais (3 m) : ses redents gardaient une poche où l'on butait sur rien
        for (a, b, piece, _, h), i in zip(PALAIS, palais):
            c = [v for v in tous[i][0] if not (-606 < v[0] < -596 and v[1] > -97)]; R = Repere(self.T, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide); R.fin = Repere(self.PF, *a, R.rot); piece(R, R.solide, math.dist(a, b)); self._emplir(self._derriere(self._net(c), a, b)); self.ombre_poly(c, 18.0); self.dessines.append(c); self._flancs(c, a, b, h)
        for x0, y0, x1, y1 in ((-500, -222, -374, -182.2), (-722, -330, -508, -182.2)): self.T.bloc(x0, y0, x1, y1, -4.0, -0.03, PA.SOCLE, 'hsoe')      # la berge du jeu est droite : un quai de pierre sous ce qui la passe
        self.p.immeubles = [q for i, q in enumerate(tous) if i not in palais]
        super().immeubles_parc(); self.p.immeubles = tous; CB.parapet(self)
        for s in self.solides: s['tag'] = 'zone-palais' if s['tag'] == 'zone-pavillon' and s['z'] >= 2 else s['tag']      # la caméra n'y entre pas (zones/camera-mur.ts)

    @staticmethod
    def _net(c):
        """Le contour du relevé, ses redents de moins de 1,5 m redressés."""
        for _ in range(2): k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); c = c[k:] + c[:k]
        k = max(range(len(c)), key=lambda i: math.dist(c[0], c[i])); return _simplifier(c[:k + 1], 1.5)[:-1] + _simplifier(c[k:] + c[:1], 1.5)[:-1]

    def _emplir(self, c):
        """Le dedans en boîtes de 2 m, rentrées jusqu'à tenir sous les murs en biais."""
        for xm, a, b in bandes(c, 2.0, min(v[0] for v in c), max(v[0] for v in c)):
            while b - a > 1.6 and not all(dedans(c, xm + s, a - 0.1) for s in (-1, 1)): a += 0.25
            while b - a > 1.6 and not all(dedans(c, xm + s, b + 0.1) for s in (-1, 1)): b -= 0.25
            if b - a > 1.6: self.solide(xm, (a + b) / 2, 1.0, (b - a) / 2, 'zone-pavillon', 18.0)

    @staticmethod
    def _avance(p, a, b):
        """Distance de `p` au nu de la façade [a, b], positive vers l'avenue."""
        L = math.dist(a, b); return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / L

    def _derriere(self, c, a, b):
        """L'emprise moins ce que la façade dessine elle-même (3 m derrière son nu) et ce qui passe le bord sud du cadre."""
        for f in (lambda p: -3.0 - self._avance(p, a, b), lambda p: p[1] - self.p.y0 - 3):
            r = []
            for p, q in zip(c, c[1:] + c[:1]):
                u, v = f(p), f(q)
                if u >= 0: r.append(p)
                if (u >= 0) != (v >= 0): t = u / (u - v); r.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            c = r
        return c

    def _flancs(self, c, a, b, h):
        """Le reste du tour d'un palais : murs percés d'une haute baie par travée, corniche, toit plat."""
        c = self._net(c)
        def coin(v): i = c.index(v); (ax, ay), (bx, by), (dx, dy) = c[i - 1], v, c[(i + 1) % len(c)]; return math.tan(math.remainder(math.atan2(dy - by, dx - bx) - math.atan2(by - ay, bx - ax), math.tau) / 2)
        for p, q in zip(c, c[1:] + c[:1]):
            L = math.dist(p, q); m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if L < 0.5 or self._avance(m, a, b) > (-3.2 if h < 16 else -2.5): continue      # les ailes du Petit Palais sont en retrait de 2,7 m : le mur du tour les cachait
            R = Repere(self.T, *q, math.atan2(p[1] - q[1], p[0] - q[0]), self.solide); n = int(L / 7.0)          # contour direct : le dehors est à gauche de q vers p
            n_ = ((q[1] - p[1]) / L, (p[0] - q[0]) / L); vu = any(self.p.ici(*v, -40) for v in (p, q)) and not CB.cache(p, q, n_, h)
            if vu: PA.mur(R, 0, L, 0, h - 1.4, 0.0, [((i + 0.5) * L / n, 2.2, 3.4, h - 5.0, True) for i in range(n)], 0.4, CB.FOND if n_[1] > 0.3 else PA.PIERRE, nb=4); R.bloc(-0.3, -0.5, L + 0.3, 0.5, h - 1.4, h, PA.CLAIRE, 'hbnoe')
            if vu and n and n_[1] > 0.3: CB.travees(R, L, n, h)
            if not vu and h > 16: CB.pan_nu(R, L, h, CB.FOND if n_[1] > 0.3 else PA.PIERRE)      # T687 : le tour du Grand Palais est fermé, vu aussi du Rond-Point
            if h > 16: GO.habiller(Repere(self.PO, *q, R.rot), p, q, L, h, coin)      # T703
            R.solide(L / 2, -0.4, L / 2, 0.45, 'zone-pavillon', h)
        for t in oreilles(c): self.T.plan([(*c[i], h - 0.4) for i in t], (142, 148, 150), (0, 0, 1))

    SANS_NIVEAU = ('platane-moyen', 'lampe-loin')

    def vers_rondpoint(self, mailles, textures, mats, copies):
        """T680 : le raccord à `rondpoint`. Le sol s'arrête à la porte, la barrière est 0,45 m plus loin, et tant que `rondpoint` n'est pas là, ses
        triangles mêmes, vus de l'avenue, tiennent sa place (`loin-rondpoint-*`, quatre appels) : payés par deux niveaux de détail ôtés (`SANS_NIVEAU`).
        T684 : un cinquième, `-mur-dos`, les façades dos au soleil avec leur gain chaud (versées dans `-mur`, elles viraient au froid) ; la porte prend les promenades."""
        x, y, g, y0, y1 = self.porte_ouest(); nom = self.nom
        for e in mailles:
            if e['nom'].startswith(tuple(nom + '-' + k for k in ('sol', 'bordures', 'peinture'))):
                ouest, e['m'] = trancher(e['m'], 'x', x)
                # T688 : au sud du cadre de `rondpoint` (y -130) personne d'autre ne dessine ce sol, vu dos au bord ouest (T423)
                if e['nom'] == nom + '-sol': joindre(e['m'], trancher(ouest, 'y', SUD_RONDPOINT)[0])
        mailles[:] = [e for e in mailles if e['m'].tri() and e['nom'] not in self.SANS_NIVEAU]
        for c in copies:
            if c.get('niveaux'):
                c['niveaux'] = [[v[0], self.SEUILS.get(v[0], v[1]) if c['nom'] == 'i-tronc' else v[1]] for v in c['niveaux'] if v[0] not in self.SANS_NIVEAU]
                if not c['niveaux']: del c['niveaux']
        F = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4); RA.barriere_large(Repere(F, x - 0.45, y, math.pi / 2), y, g, y0, y1); mailles.append(dict(nom='porte-rondpoint', mat='vcFlat', m=F, plans=1))
        poses = [(px, py, 180 + a, q) for px, q in ((x + 4, 4 * self.PIXELS), (x + 30, self.PIXELS), (x + 90, self.PIXELS), (x + 200, self.PIXELS)) for py in (y - 30, y - 8, y + 8, y + 30) for a in (-22, 0, 22)]
        n = VL.poser(mailles, textures, mats, 'rondpoint', 'loin-rondpoint', poses, k=4, sans=('rondpoint-peinture', 'rondpoint-eau', 'rondpoint-jet', 'rondpoint-boutiques-verre'), zone=(x - 870, -245, x + 6, 210), sol=(x - 410, x), k_sol=8,
                     modeles=[('platane-loin', 'platanes')], en='z-mur', a_part=('z-mur-dos',), au_dela={'loin-elysees-mur': 'z-mur', 'loin-elysees-mur-dos': 'z-mur-dos'}, uni={'z-boutique-ombre': VL._point(VL.V.Paquet('rondpoint'), 'z-mur', (58, 54, 50))},
                     fins=[(-1006, -69, 14, 1)])                                 # T701b : au bout de l'avenue, le mur que les feuilles des rideaux font compter pour caché (T689)
        n += _fronts_lointains(mailles, x - 240)
        # le sol de là-bas sans ses bordures de pelouse (des bandes 2 cm plus haut, sur la feuille qui continue dessous) : à cette finesse elles ne montrent rien
        # T701b : la feuille est à 0 ; prise au point le plus bas, les bandes de T688 (3 cm dessous) la faisaient ôter : la porte fermée, on voyait le ciel à la place du sol
        m = next(e['m'] for e in mailles if e['nom'] == 'loin-rondpoint-sol'); P = np.asarray(m.a['position'], float).reshape(-1, 3); idx = np.asarray(m.idx).reshape(-1, 3); g = idx[P[idx][:, :, 1].max(1) < max(0.0, P[:, 1].min()) + 0.01]
        s, inv = np.unique(g, return_inverse=True); nv = m.n(); m.a = {k: np.asarray(v, float).reshape(nv, -1)[s].reshape(-1).tolist() for k, v in m.a.items()}; m.idx = [int(i) for i in inv.reshape(-1)]
        for t in textures:                                                       # même pas de 4 niveaux que la feuille d'ici
            if t['nom'] in ('loin-rondpoint-sol', 'loin-rondpoint-sol-c'): t['data'] = t['data'].translate(bytes(min(255, (v + 2) // 4 * 4) for v in range(256)))
        print('vue lointaine de rondpoint : %d triangles, dont %d de sol' % (n - len(idx) + len(g) + len(idx), len(g)))
        for e in mailles:                                                        # T684 : vue de 6 m et plus, au pas de 1,6 cm (58 ko de moins dans le paquet)
            if e['nom'].startswith('loin-rondpoint-') and not e['nom'].endswith('-sol'): _au_pas(e['m'], self.PAS_LOIN)

    PIXELS = 50
    # T684 : triangles rendus pour la barrière des promenades : le tronc passe à son prisme à 28 m (32), disparaît à 115 m (130)
    SEUILS = {'tronc-loin': 28, '': 115}
    PAS_LOIN = {'position': 64, 'normal': 32, 'color': 32, 'uv': 2048}
    PAS_MOBILIER = {'position': 128, 'normal': 64, 'color': 64}                # T684 : le mobilier au pas de celui du Rond-Point (8 mm)

    def _matieres(self, mailles, textures, mats, copies):
        bancs = self._bancs() if 'bancs_copies' in self.st else []
        super()._matieres(mailles, textures, mats, copies)
        for e, c in bancs: mailles.append(e); copies.append(c)
        for a, b in self.st.get('fondus', []):                                   # T629 : deux blocs voisins d'un même maillage coupé rendus en un appel ; mêmes triangles, la coupe reste où elle était
            K = {e['nom']: e for e in mailles}; assert K[a]['mat'] == K[b]['mat'] and K[a].get('portee') == K[b].get('portee'), (a, b); B.VS.joindre(K[b]['m'], K[a]['m']); mailles.remove(K[a])
        for e in mailles:
            if e['nom'].startswith(self.nom + '-mobilier'): _au_pas(e['m'], self.PAS_MOBILIER)
        mailles.append(dict(nom='champs-palais-fin', mat='vcFlatP', m=self.PF, portee=230)); _au_pas(self.PO, GO.PAS); mailles.append(dict(nom='champs-palais-ouest', mat='vcFlatP', m=self.PO, portee=GO.PORTEE)); copies.append(dict(nom='houppiers', modele='arbre-loin', poses=self.poses['houppier']))
        if not any(m['nom'] == 'z-statue' for m in mats): mats.append(dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'})); textures.append(dict(nom='grain', l=256, h=256, c=1, data=ST.grain(), rep=1, aniso=2))
        for k, fab in getattr(self, 'bronzes', {}).items(): mailles.append(modele('b-' + k, 'z-statue', lambda m, fab=fab: SC.bronze(m, fab))); copies.append(dict(nom='i-b-' + k, modele='b-' + k, mat='z-statue', niveaux=[['', 110.0]], poses=self.poses['b-' + k]))
        for k, fab, seuil, portee, pose in getattr(self, 'oeuvres', []): mailles += [fab('o-' + k, 1), fab('o-' + k + '-loin', 0)]; copies.append(dict(nom='i-o-' + k, modele='o-' + k, mat='vcMetal', niveaux=[['o-' + k + '-loin', seuil], ['', portee]], poses=pose))
        self.vers_rondpoint(mailles, textures, mats, copies)
        if 'pages_utiles' in self.st: print('pages route : %d texels lus, %d gardés sur %d' % pages_utiles(mailles, textures, *self.st['pages_utiles']))
        for t in textures:                                                       # la feuille du sol au pas de 4 niveaux sur 256 : son grain le cache, et elle pèse un dixième de moins
            if t['nom'] == 'sol': t['data'] = t['data'].translate(bytes(min(255, (v + 2) // 4 * 4) for v in range(256)))
