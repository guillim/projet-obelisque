"""Boulevard de Courcelles, de Villiers au parc Monceau (docs/details-monceau.md) : ce que le brouillon n'a pas. Contre-allée du 17e,
bandes de terre des platanes, grille du parc et ses fourrés, les deux portails de fer et d'or, la rotonde de Ledoux.
Constructeur `monceau`, de ce seul lieu ; `style.terre_plein` et `style.parc` disent où."""
import json, math, os

import numpy as np

import batignolles as BA
import brouillon as B
import sol_lieu as SL
import trottoirs as TR
from plan_lieu import dedans
from repere import RepereLieu
from villiers import CLAIRE, FER, SOMBRE, Villiers

PIERRE, PIERRE_S, MOELLON, NOIR = (208, 196, 170), (170, 158, 134), (132, 122, 104), (40, 46, 42)
FONTE, OR, GLOBE = (30, 38, 34), (196, 152, 62), (228, 232, 226)
PLOMB, PLOMB_C = (106, 124, 142), (126, 144, 160)
BOIS_V = (44, 56, 46)
FEUILLES = [(0.66, 0.8, 0.56), (0.8, 0.92, 0.56), (0.55, 0.7, 0.5)]


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Monceau(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Monceau(Villiers):
    def __init__(self, nom, fiche, d):
        st = fiche['paquet']['style']; self.tp, self.pc = st['terre_plein'], st['parc']; rl = RepereLieu(*st['repere'])
        d = {**d, 'batiments': [b for b in d['batiments'] if len(b.get('s', ())) < 3 or not any(dedans(b['s'], *rl.jeu(*q)) for q in st['sans_batis'])]}      # terrasses vitrées que le relevé donne pour des immeubles
        d['oeuvres'] = d.get('oeuvres', []) + [{'name': 'Édicule Guimard', 'p': b['p']} for b in d['bouches'] if 'p' in b and rl.lieu(*b['p'])[1] > 0]      # vues sur photo : le relevé ne nomme que la station
        B.Brouillon.__init__(self, nom, fiche, d)

    def trace_piste(self): return []

    def piste(self): pass

    def tenir_chaussee(self):
        """Contre-allées et trottoirs, contours tenus à la main : les bordures du relevé s'interrompent aux portails et la chaussée débordait devant le parc."""
        super().tenir_chaussee(); p = self.p
        for q in self.tp['voie_plus']: p.chaussee |= p.masque([[tuple(v) for v in q]])
        for q in self.tp['voie_moins']: p.chaussee &= ~p.masque([[tuple(v) for v in q]])

    def peindre_sol(self):
        """Enrobé sombre sur les bandes et le long du parc ; terre sous les platanes, un peu inégale."""
        B.Brouillon.peindre_sol(self); Fe, p = self.Fe, self.p; ch = Fe.lire(p, p.chaussee); X, Y = Fe.x, Fe.y; r = np.random.RandomState(17); bruit = np.round(16 * (0.5 * TR._nappe(r, Fe, 3.4) + 0.5 * TR._nappe(r, Fe, 0.9))) / 16
        ombre = 1 + 0.10 * np.clip(Fe.ombre, 0, 1)[..., None] * np.array([1.0, 0.35, -0.9])
        for x0, x1, y0, y1 in self.tp['enrobe']: m = ~ch & (X > x0) & (X < x1) & (Y > y0) & (Y < y1); Fe.rgb[m] = (np.array(BA.ENROBE, float) * (0.98 + 0.14 * bruit[..., None]) * ombre)[m]; Fe.masque[m] = (0, 0, 255, 0)
        for x0, x1, y0, y1 in self.tp['terre']: m = ~ch & (X > x0) & (X < x1) & (Y > y0) & (Y < y1); Fe.rgb[m] = (np.array(BA.TERRE, float) * (0.8 + 0.34 * bruit[..., None]) * ombre)[m]
        m = ~ch & (X < self.pc['x'] - 0.4) & np.logical_or.reduce([(Y > a) & (Y < b) for a, b in self.pc.get('massifs', [[251, 437], [481, 999]])]); Fe.rgb[m] = (np.array((84, 92, 56), float) * (0.85 + 0.3 * bruit[..., None]))[m]; Fe.masque[m] = (0, 0, 255, 0)

    def pieds(self):
        """Un disque de terre au pied des arbres qui ne sont pas dans une bande."""
        z = SL.SLAB_H
        for x, y, _ in self.troncs:
            if x < self.pc['x'] or any(a < x < b and c < y < d for a, b, c, d in self.tp['terre']) or not self.libre_sol(x, y, 1.0): continue
            for d, h, c in ((1.0, 0.008, BA.CERNE), (0.88, 0.016, BA.TERRE)): self.F.plan([(x + d * math.cos(math.pi * k / 5), y + d * math.sin(math.pi * k / 5), z + h) for k in range(10)], c, (0, 0, 1))

    def immeubles_pierre(self):
        B.Brouillon.immeubles_pierre(self)
        for a, b in [*self.pc['grilles'], *([[g[0], g[1]] for g in self.pc['portails']])]: L = math.dist(a, b); self.murs_sol.append((*a, *b, (b[1] - a[1]) / L, (a[0] - b[0]) / L))      # pas de barrière devant une grille

    def volume_nu(self, v):
        if v['genre'] != 'rotonde': return super().volume_nu(v)
        x, y, r = v['centre']; c = [(x + r * math.cos(math.pi * i / 8), y + r * math.sin(math.pi * i / 8)) for i in range(16)]; self.O.boite(x - r * 0.8, y - r * 0.8, x + r * 0.8, y + r * 0.8, 0, 12); self.ombre_poly(c, 11)

    def meubler_rue(self):
        for v in self.st.get('volumes', []):
            if v['genre'] == 'rotonde': self.rotonde(*v['centre'])
        for q in self.st.get('verrieres', []): self.verriere(*q)
        for a, b in self.pc['grilles']: self.grille_lances(a, b)
        for a, b, pas in self.pc['portails']: self.portail(a, b, pas)
        for a, b, haut in self.pc['fourres']: self.lisiere(a, b, haut)
        BA.Batignolles.meubler_rue(self)

    # --------------------------------------------------------------- parc
    def lisiere(self, a, b, haut):
        """Derrière la grille : un fond sombre et des touffes, qui bouchent la vue du parc."""
        L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); r = self.H.r; z = SL.SLAB_H
        for e in (-1, 1) if haut > 3 else (): self.F.plan([(*a, z), (*b, z), (*b, z + haut * 0.42), (*a, z + haut * 0.42)], BA.FEUILLE, (m[0] * e, m[1] * e, 0))
        l = max(3.5, haut); n = max(1, round(L / (l * 0.74)))
        for i in range(n):
            s = (i + 0.5) * L / n; h = haut * (0.8 + 0.45 * r.rand()); d = 0.5 * (r.rand() - 0.5); x, y = a[0] + u[0] * s + m[0] * d, a[1] + u[1] * s + m[1] * d; t = math.atan2(u[1], u[0]) + 0.5 * (r.rand() - 0.5)
            self.H.essence = (FEUILLES[i % 3], (x, y), 1.0, 1.0); self.H.carte((x, y, z + h * 0.47), (math.cos(t), math.sin(t), 0.0), (0.0, 0.0, 1.0), l, h)
        self.H.essence = None

    def portail(self, a, b, pas):
        """Un portail du parc (Gabriel Davioud, 1861, domaine public) : deux piles de fer à panneaux dorés et globe, deux vantaux sous une
        traverse cintrée à cartouche, un portillon de chaque côté. Fermé."""
        F, z = self.F, SL.SLAB_H; L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.2, 'zone-grille', 3.0, *u)
        P = lambda s, h, w=0.0: (a[0] + u[0] * s + m[0] * w, a[1] + u[1] * s + m[1] * w, z + h); s0, s1 = (L - pas) / 2, (L + pas) / 2; c = L / 2; dos = (-1, 1)
        def bande(p, q, l, col, w=0.02):
            d = math.dist(p, q); v = (-(q[1] - p[1]) / d * l, (q[0] - p[0]) / d * l)
            for e in dos: F.plan([P(p[0] - v[0], p[1] - v[1], e * w), P(q[0] - v[0], q[1] - v[1], e * w), P(q[0] + v[0], q[1] + v[1], e * w), P(p[0] + v[0], p[1] + v[1], e * w)], col, (m[0] * e, m[1] * e, 0))
        def rond(s, h, r, col, w=0.03, n=8):
            for e in dos: F.plan([P(s + r * math.cos(2 * math.pi * i / n), h + r * math.sin(2 * math.pi * i / n), e * w) for i in range(n)], col, (m[0] * e, m[1] * e, 0))
        fl = 0.95; haut = lambda s: 3.75 + fl * math.cos(math.pi * (s - c) / pas)                # la traverse cintrée
        n = round(pas / 0.3)
        for i in range(1, n): s = s0 + pas * i / n; bande((s, 0.12), (s, haut(s) - 0.05), 0.022, FONTE)
        for s in (c,): bande((s, 0.05), (s, haut(s)), 0.07, FONTE)
        for h, l in ((0.12, 0.05), (1.35, 0.05), (1.62, 0.03)): bande((s0, h), (s1, h), l, FONTE)
        for i in range(8): p, q = (s0 + pas * i / 8, s0 + pas * (i + 1) / 8); bande((p, haut(p)), (q, haut(q)), 0.09, FONTE); bande((p, haut(p) - 0.3), (q, haut(q) - 0.3), 0.03, OR)
        for e in (-1, 1):                                                          # rinceaux dorés des vantaux
            for h, r in ((0.75, 0.3), (2.5, 0.34)): rond(c + e * pas / 4, h, r, OR, 0.03); rond(c + e * pas / 4, h, r - 0.07, FONTE, 0.04); rond(c + e * pas / 4, h, 0.1, OR, 0.05)
        rond(c, haut(c) + 0.62, 0.46, OR, 0.05, 10); rond(c, haut(c) + 0.62, 0.32, (38, 54, 70), 0.06, 10); bande((c, haut(c) + 1.05), (c, haut(c) + 1.7), 0.06, OR)
        for e in (-1, 1): bande((c + e * 0.4, haut(c) + 0.35), (c + e * 1.35, haut(c + 1.35) + 0.12), 0.07, OR); bande((c + e * 0.35, haut(c) + 0.95), (c + e * 0.8, haut(c) + 0.5), 0.05, OR)
        for s in (s0 - 0.3, s1 + 0.3):                                             # les piles
            x, y, _ = P(s, 0); R = 0.42
            for r0, r1, h0, h1, col in ((R * 1.25, R * 1.25, 0, 0.4, SOMBRE), (R, R, 0.4, 4.3, FONTE), (R * 1.3, R * 1.3, 4.3, 4.55, FONTE), (0.16, 0.12, 4.55, 5.1, OR)): F.prisme(x, y, r0, r1, z + h0, z + h1, 4 if h1 < 4.6 else 6, col, True, math.atan2(u[1], u[0]) + math.pi / 4)
            for h0, h1, r in ((5.1, 5.3, (0.14, 0.27)), (5.3, 5.55, (0.27, 0.27)), (5.55, 5.75, (0.27, 0.1))): F.prisme(x, y, *r, z + h0, z + h1, 8, GLOBE, h1 > 5.7)
            for h0, h1 in ((0.7, 2.0), (2.2, 3.1), (3.3, 4.1)): bande((s, h0), (s, h1), 0.13, OR, 0.315); bande((s, h0 + 0.1), (s, h1 - 0.1), 0.07, FONTE, 0.325)
        for p, q in ((0.0, s0 - 0.6), (s1 + 0.6, L)):                               # les portillons
            if q - p < 0.4: continue
            k = max(2, round((q - p) / 0.28))
            for i in range(k + 1): s = p + (q - p) * i / k; bande((s, 0.05), (s, 2.55), 0.02, FONTE)
            for h in (0.15, 1.2, 2.4): bande((p, h), (q, h), 0.035, FONTE)
            bande((p, 2.62), (q, 2.62), 0.05, OR)

    # --------------------------------------------------------------- cafés
    def verriere(self, P, dos, ton):
        """La terrasse vitrée d'un café, sur le trottoir : allège de bois, glaces, store tendu, toit plat."""
        F, z = self.F, SL.SLAB_H; k = 0
        for a, b in zip(P, P[1:]):
            L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); m = (-u[1], u[0]); N = (m[0], m[1], 0) if (a[0] - dos[0]) * m[0] + (a[1] - dos[1]) * m[1] > 0 else (-m[0], -m[1], 0)
            E = lambda s, h, w=0.0: (a[0] + u[0] * s + N[0] * w, a[1] + u[1] * s + N[1] * w, z + h); R = lambda s0, s1, h0, h1, w, c: F.plan([E(s0, h0, w), E(s1, h0, w), E(s1, h1, w), E(s0, h1, w)], c, N)
            R(0, L, 0, 0.7, 0, BOIS_V); R(0, L, 0.7, 2.55, 0, (74, 88, 92)); R(0, L, 2.55, 3.1, 0.02, BOIS_V); n = max(1, round(L / 1.5))
            for i in range(n + 1): s = L * i / n; R(max(0, s - 0.05), min(L, s + 0.05), 0.7, 2.55, 0.03, BOIS_V)
            for i in range(n): R(L * i / n + 0.12, L * (i + 1) / n - 0.12, 0.12, 0.6, 0.02, tuple(int(v * 1.35) for v in BOIS_V))
            if L > 3: F.plan([E(0.1, 2.9, 0.03), E(L - 0.1, 2.9, 0.03), E(L - 0.1, 2.45, 0.95), E(0.1, 2.45, 0.95)], tuple(ton), (N[0] * 0.5, N[1] * 0.5, 0.85)); F.plan([E(0.1, 2.25, 0.95), E(L - 0.1, 2.25, 0.95), E(L - 0.1, 2.45, 0.95), E(0.1, 2.45, 0.95)], tuple(int(v * 0.8) for v in ton), N)
            self.solide((a[0] + b[0]) / 2 - N[0] * 0.3, (a[1] + b[1]) / 2 - N[1] * 0.3, L / 2, 0.3, 'zone-kiosque', 3.1, *u)
        F.plan([(x, y, z + 3.1) for x, y in [*P, tuple(dos)]], (112, 116, 112), (0, 0, 1)); self.ombre_poly([*map(tuple, P), tuple(dos)], 3.1); self.remplir([*map(tuple, P), tuple(dos)], 3.1)

    # --------------------------------------------------------------- rotonde
    def rotonde(self, x, y, R):
        """La rotonde (C.-N. Ledoux, 1787, pavillon de Chartres ; domaine public) : soubassement de meulière, seize colonnes doriques
        cannelées, salle ronde derrière une grille, entablement, tambour à lunettes et dôme de plomb."""
        F, V, z = self.F, self.V, SL.SLAB_H; n = 32; P = lambda r0, r1, a, b, c, k=n, d=False, M=V, rot=0.0: M.prisme(x, y, r0, r1, z + a, z + b, k, c, d, rot)
        P(R, R, 0, 0.7, MOELLON, d=False); P(R + 0.08, R + 0.08, 0.7, 0.95, PIERRE, d=True)
        rc = R - 0.62; ri = R - 2.6; h = 6.3
        P(ri, ri, 0.95, h, PIERRE_S); P(R - 0.1, ri, h, h - 0.02, (138, 128, 108))                   # la salle, et le plafond du péristyle
        O16 = [2 * math.pi * (i + 0.5) / 16 for i in range(16)]
        for a in O16:
            u, v = x + rc * math.cos(a), y + rc * math.sin(a)
            for j in range(10):                                                    # fût cannelé : un pan clair, un pan creux
                t0, t1 = a + 2 * math.pi * j / 10, a + 2 * math.pi * (j + 1) / 10; tm = (t0 + t1) / 2; Q = lambda t, r, q: (u + r * math.cos(t), v + r * math.sin(t), z + q)
                V.plan([Q(t0, 0.5, 0.95), Q(t1, 0.5, 0.95), Q(t1, 0.4, h - 0.45), Q(t0, 0.4, h - 0.45)], PIERRE if j % 2 else PIERRE_S, (math.cos(tm), math.sin(tm), 0))
            V.prisme(u, v, 0.4, 0.62, z + h - 0.45, z + h - 0.22, 10, CLAIRE); V.prisme(u, v, 0.84, 0.84, z + h - 0.22, z + h, 4, CLAIRE, False, a + math.pi / 4)
        for i, a in enumerate(O16):                                                 # la grille entre les colonnes
            b = a + math.pi / 8; p, q = ((x + rc * math.cos(t), y + rc * math.sin(t)) for t in (a + 0.07, b - 0.07)); N = (math.cos((a + b) / 2), math.sin((a + b) / 2), 0)
            if N[0] < -0.75: continue                                              # côté parc, personne ne la voit
            E = lambda t, k, w=0.0: (p[0] + (q[0] - p[0]) * t + N[0] * w, p[1] + (q[1] - p[1]) * t + N[1] * w, z + k)
            for k in (1.1, 3.35, 3.6): F.plan([E(0, k), E(1, k), E(1, k + 0.06), E(0, k + 0.06)], NOIR, N)
            for j in range(9): t = (j + 0.5) / 9; F.plan([E(t - 0.011, 0.95), E(t + 0.011, 0.95), E(t + 0.011, 3.7), E(t - 0.011, 3.7)], NOIR, N); F.plan([E(t - 0.03, 3.7), E(t + 0.03, 3.7), E(t, 3.95)], (70, 96, 82), N)
            m = (a + b) / 2; W = lambda t, k, r=ri + 0.04: (x + r * math.cos(m + t), y + r * math.sin(m + t), z + k)
            for c, l, k0, k1, col in (((0, 0.115, 1.7, 4.0, (44, 50, 52)),) if i % 2 else ((0, 0.13, 0.95, 3.6, (52, 56, 48)),)): V.plan([W(-l, k0), W(l, k0), W(l, k1), W(-l, k1)], col, N)
        P(R + 0.02, R + 0.02, h, h + 0.55, PIERRE); P(R + 0.02, R + 0.02, h + 0.55, h + 1.05, CLAIRE); P(R + 0.1, R + 0.55, h + 1.05, h + 1.3, CLAIRE); P(R + 0.55, R + 0.55, h + 1.3, h + 1.5, PIERRE); P(R + 0.55, ri + 0.7, h + 1.5, h + 1.95, PLOMB)
        rt = ri + 0.62; hb = h + 1.9; ht = hb + 1.75; P(rt, rt, hb, ht, CLAIRE)
        for i in range(8):                                                         # lunettes du tambour
            m = 2 * math.pi * (i + 0.25) / 8; N = (math.cos(m), math.sin(m), 0); W = lambda t, k: (x + (rt + 0.05) * math.cos(m + t / rt), y + (rt + 0.05) * math.sin(m + t / rt), z + k)
            for r, col, d in ((0.98, PIERRE, 0.0), (0.76, (52, 62, 70), 0.03)): V.plan([tuple(o + e * d for o, e in zip(W(-r * math.cos(math.pi * j / 6), hb + 0.35 + r * math.sin(math.pi * j / 6)), N)) for j in range(7)], col, N)
        P(rt + 0.12, rt + 0.35, ht, ht + 0.18, CLAIRE); P(rt + 0.35, rt + 0.35, ht + 0.18, ht + 0.34, PIERRE, d=True); rd = rt + 0.05; hd = ht + 0.34; T = (0, 0.3, 0.6, 0.9, 1.18, 1.42)
        for i, (t0, t1) in enumerate(zip(T, T[1:])):                               # le dôme, à joints debout
            for j in range(24):
                a0, a1 = 2 * math.pi * j / 24, 2 * math.pi * (j + 1) / 24; am = (a0 + a1) / 2; Q = lambda a, t: (x + rd * math.cos(t) * math.cos(a), y + rd * math.cos(t) * math.sin(a), z + hd + rd * 0.8 * math.sin(t)); tm = (t0 + t1) / 2
                V.plan([Q(a0, t0), Q(a1, t0), Q(a1, t1), Q(a0, t1)], PLOMB if j % 2 else PLOMB_C, (math.cos(am) * math.cos(tm), math.sin(am) * math.cos(tm), math.sin(tm)))
        k = rd * math.cos(T[-1]); q = hd + rd * 0.8 * math.sin(T[-1]); P(k, k * 0.7, q, q + 0.35, PLOMB, 8, True); P(0.16, 0.02, q + 0.35, q + 1.3, PLOMB, 6)
        c, s = math.cos(-0.2), math.sin(-0.2); u, v = x + (rc + 0.1) * c, y + (rc + 0.1) * s                 # l'horloge, pendue entre deux colonnes
        for r, d, col in ((0.42, 0.0, NOIR), (0.34, 0.03, (240, 238, 228))): F.plan([(u + c * d - s * r * math.cos(t), v + s * d + c * r * math.cos(t), z + 4.75 + r * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 13)[:-1]], col, (c, s, 0))
        for r, t in ((0.26, 1.1), (0.18, -0.4)): w = 0.02; F.plan([(u + c * 0.05 - s * a, v + s * 0.05 + c * a, z + 4.75 + b) for a, b in ((-w * math.sin(t), w * math.cos(t)), (r * math.cos(t), r * math.sin(t)), (w * math.sin(t), -w * math.cos(t)))], FER, (c, s, 0))
        for rot in (0.0, math.pi / 8, math.pi / 4, 3 * math.pi / 8): self.solide(x, y, R * 0.97, R * 0.44, 'zone-kiosque', 8.0, math.cos(rot), math.sin(rot)); self.solide(x, y, R * 0.44, R * 0.97, 'zone-kiosque', 8.0, math.cos(rot), math.sin(rot))
        self.prendre(x, y, R + 0.8)
