"""Boulevard de Courcelles, du parc Monceau à la rue de Courcelles (docs/details-courcelles.md) : la fin de la grille du parc et sa porte de
service, puis la rue entre ses deux rangs d'immeubles. Constructeur `courcelles`, de ce seul lieu, posé sur `monceau`."""
import json, math, os

import numpy as np

import brouillon as B
import sol_lieu as SL
from monceau import Monceau
from plan_lieu import dedans
from repere import RepereLieu
from villiers import BOIS, CLAIRE, FER, GLACE, PIERRE, SOMBRE

BRIQUE, MOELLON, ARDOISE, ZINC = (142, 88, 74), (122, 110, 98), (78, 86, 98), (128, 134, 140)
BLEU, BLEU_C, NOIR, GLACE_N = (34, 46, 74), (44, 58, 90), (18, 22, 32), (44, 50, 58)
TOLE, TOLE_C = (22, 62, 46), (28, 76, 56)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Courcelles(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Courcelles(Monceau):
    def __init__(self, nom, fiche, d):
        st = fiche['paquet']['style']; self.tp, self.pc = st['terre_plein'], st['parc']; rl = RepereLieu(*st['repere'])
        d = {**d, 'batiments': [b for b in d['batiments'] if len(b.get('s', ())) < 3 or not any(dedans(b['s'], *rl.jeu(*q)) for q in st['sans_batis'])]}      # abribus et terrasse vitrée que le relevé donne pour des immeubles
        B.Brouillon.__init__(self, nom, fiche, d)

    def volume_nu(self, v):
        """L'hôtel de l'angle sort des rangées : ici ses murs, sa masse et son ombre ; `meubler_rue` le dessine."""
        if v['genre'] != 'hotel': return super().volume_nu(v)
        P = [tuple(q) for q in v['tour']]; x, y = (sum(q[i] for q in P) / len(P) for i in (0, 1))
        for a, b in v['nus']: L = math.dist(a, b); self.murs_sol.append((*a, *b, (b[1] - a[1]) / L, (a[0] - b[0]) / L))
        self.O.boite(x - 3.2, y - 7, x + 3.2, y + 7, 0, 13); self.ombre_poly(P, 13.5)

    def meubler_rue(self):
        for v in self.st.get('volumes', []):
            if v['genre'] == 'hotel': self.hotel(v)
        for a, b in self.pc['services']: self.porte_service(a, b)
        super().meubler_rue()

    # --------------------------------------------------------------- parc
    def porte_service(self, a, b):
        """La porte de service du parc : deux vantaux de barreaux doublés de tôle verte, entre deux montants."""
        n = Nu(self.F, a, b); L = n.L; self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.16, 'zone-grille', 3.0, *n.u)
        for d in (-0.03, 0.03):
            m = n if d > 0 else Nu(self.F, b, a); p, q = L * 0.22, L * 0.78
            m.rect(0.1, p, 0.2, 2.1, TOLE, 0.02); m.rect(q, L - 0.1, 0.2, 2.1, TOLE, 0.02)
            for s0, s1 in ((p + 0.1, L / 2 - 0.05), (L / 2 + 0.05, q - 0.1)): m.rect(s0, s1, 0.95, 2.35, TOLE_C, 0.02)
            for i in range(1, round(L / 0.2)): s = L * i / round(L / 0.2); m.rect(s - 0.014, s + 0.014, 0.1, 2.75, FER, 0.03)
            for h in (0.12, 0.92, 2.4): m.rect(0, L, h, h + 0.05, FER, 0.035)
            for s in (0.0, p, L / 2, q, L): m.rect(s - 0.06, s + 0.06, 0, 3.05, FER, 0.04)

    # --------------------------------------------------------------- hôtel de brique
    def hotel(self, v):
        """Hôtel particulier de l'angle de la rue de Courcelles : soubassement de moellon, brique rouge et chaînes de pierre, porte bleue sous une
        croisée à fronton cintré, corniche à modillons, comble d'ardoise à lucarnes de pierre."""
        V = self.V; h0, h1, hc, ht = 1.7, 5.7, 9.9, 13.6
        for i, (a, b) in enumerate(v['nus']):
            n = Nu(V, a, b); L = n.L; R, B_ = n.rect, n.bloc
            R(0, L, 0, h0, MOELLON); R(0, L, h0, hc, BRIQUE)
            r = np.random.RandomState(5 + i)
            for k in range(int(L * 4)): s, z, k0 = r.rand() * (L - 0.6), 0.1 + r.rand() * (h0 - 0.4), 0.8 + 0.4 * r.rand(); R(s, s + 0.25 + 0.3 * r.rand(), z, z + 0.18, tuple(int(c * k0) for c in MOELLON), 0.01)
            for z, h, d, c in ((h0 - 0.12, 0.24, 0.1, CLAIRE), (3.2, 0.3, 0.03, PIERRE), (h1 - 0.35, 0.6, 0.06, PIERRE), (h1 + 0.25, 0.14, 0.16, CLAIRE), (hc - 1.0, 0.28, 0.04, PIERRE), (hc - 0.42, 0.42, 0.08, PIERRE)): B_(0, L, z, z + h, d, c, 'h')
            for k in range(int(L / 0.55)): s = 0.2 + (L - 0.4) * k / max(1, int(L / 0.55) - 1); B_(s - 0.09, s + 0.09, hc - 0.02, hc + 0.2, 0.38, CLAIRE, 'b')
            B_(-0.05, L + 0.05, hc + 0.2, hc + 0.5, 0.52, CLAIRE, 'hb'); B_(0, L, hc + 0.5, hc + 0.62, 0.44, ZINC, 'h')
            def chaine(s, l=0.62):                                                 # chaîne d'angle, harpée
                for k in range(12): w = l if k % 2 else l * 0.66; z = h0 + 0.12 + k * 0.62; R(max(0, s - w), min(L, s + w), z, min(z + 0.58, hc - 0.4), PIERRE, 0.05)
            chaine(0); chaine(L)
            for c, genre in v['baies'][i]:
                if genre == 'service': B_(c - 0.75, c + 0.75, 0, 3.0, 0.08, PIERRE); R(c - 0.55, c + 0.55, 0, 2.7, (34, 36, 40), 0.1); self.fenetre_hotel(n, c, 0.7, 6.8, 8.3, False); continue
                if genre == 'petite': B_(c - 0.5, c + 0.5, 2.0, 4.0, 0.08, PIERRE); R(c - 0.3, c + 0.3, 2.2, 3.6, GLACE, 0.1); n.fronton(c, 0.55, 4.0, 0.5, 0.12, CLAIRE); self.fenetre_hotel(n, c, 0.6, 6.9, 8.0, False); continue
                if genre == 'porte': self.porte_hotel(n, c); continue
                if genre == 'aveugle': B_(c - 0.6, c + 0.6, 2.2, 4.6, 0.06, PIERRE); R(c - 0.42, c + 0.42, 2.4, 4.4, CLAIRE, 0.08); self.niche_hotel(n, c, 6.4); continue
                R(c - 0.62, c + 0.62, 0.35, 1.45, GLACE_N, 0.02)                   # jour de cave
                self.fenetre_hotel(n, c, 1.25, 2.1, 4.75, True); self.fenetre_hotel(n, c, 1.25, 6.45, 8.75, False)
            Z = lambda s, z: (a[0] + n.u[0] * s - n.m[0] * (z - hc) * 0.22, a[1] + n.u[1] * s - n.m[1] * (z - hc) * 0.22, SL.SLAB_H + z)
            V.plan([Z(0, hc + 0.5), Z(L, hc + 0.5), Z(L, ht), Z(0, ht)], ARDOISE, (n.m[0], n.m[1], 0.25))
            for c, genre in v['baies'][i]:
                if genre in ('fenetre', 'porte'): self.lucarne_hotel(n, c, hc + 0.55)
        V.plan([(*q, SL.SLAB_H + ht) for q in v['haut']], ZINC, (0, 0, 1))
        for q in v['cheminees']: V.bloc(q[0] - 0.45, q[1] - 0.9, q[0] + 0.45, q[1] + 0.9, ht - 1.0, ht + 2.2, BRIQUE, 'snoeh')

    def fenetre_hotel(self, n, c, l, z0, z1, volets):
        n.bloc(c - l / 2 - 0.28, c + l / 2 + 0.28, z0 - 0.2, z1 + 0.42, 0.07, PIERRE, 'h'); n.bloc(c - l / 2 - 0.4, c + l / 2 + 0.4, z1 + 0.42, z1 + 0.6, 0.24, CLAIRE, 'hb')
        n.rect(c - l / 2, c + l / 2, z0, z1, (222, 220, 212) if volets else GLACE, 0.09)
        if volets:
            for s in (c - l / 4, c + l / 4): n.rect(s - l * 0.19, s + l * 0.19, z1 - 0.75, z1 - 0.15, (150, 150, 146), 0.1); n.rect(s - 0.01, s + 0.01, z0, z1, (180, 178, 170), 0.1)
        else:
            for s in (c - l / 2 + 0.05, c, c + l / 2 - 0.05): n.rect(s - 0.04, s + 0.04, z0, z1, BOIS, 0.11)
            n.rect(c - l / 2, c + l / 2, z1 - 0.62, z1 - 0.54, BOIS, 0.11)
        if l > 1:
            for h in (0.0, 0.3, 0.78): n.rect(c - l / 2 - 0.05, c + l / 2 + 0.05, z0 + h, z0 + h + 0.05, FER, 0.26)
            for k in range(9): s = c - l / 2 + l * k / 8; n.rect(s - 0.012, s + 0.012, z0, z0 + 0.8, FER, 0.25)

    def porte_hotel(self, n, c):
        n.bloc(c - 1.55, c + 1.55, 0, 4.9, 0.14, PIERRE, 'h'); n.rect(c - 0.95, c + 0.95, 0, 3.3, BLEU, 0.16); n.arche(c, 0.95, 3.3, 0.42, BLEU, 0.16)
        for e in (-1, 1):
            for z0, z1 in ((0.25, 1.1), (1.3, 2.9)): n.rect(c + e * 0.48 - 0.3, c + e * 0.48 + 0.3, z0, z1, BLEU_C, 0.18)
            n.bloc(c + e * 1.3 - 0.2, c + e * 1.3 + 0.2, 0, 4.4, 0.26, CLAIRE)
        n.rect(c - 0.02, c + 0.02, 0, 3.6, NOIR, 0.185); n.bloc(c - 1.75, c + 1.75, 4.9, 5.2, 0.5, CLAIRE, 'hb')
        n.bloc(c - 1.15, c + 1.15, 5.2, 8.3, 0.16, PIERRE, 'h')                       # la croisée de pierre à meneaux, sous un fronton cintré
        n.rect(c - 0.8, c + 0.8, 5.45, 8.0, GLACE_N, 0.18)
        for s in (c - 0.8, c, c + 0.8): n.bloc(s - 0.09, s + 0.09, 5.45, 8.0, 0.24, CLAIRE)
        n.bloc(c - 0.8, c + 0.8, 6.75, 6.93, 0.24, CLAIRE); n.bloc(c - 1.35, c + 1.35, 8.3, 8.5, 0.3, CLAIRE, 'hb'); n.arche(c, 1.25, 8.5, 0.55, CLAIRE, 0.28); n.arche(c, 0.95, 8.55, 0.36, SOMBRE, 0.29)

    def niche_hotel(self, n, c, z):
        """Le buste dans sa niche, sur le pan coupé."""
        n.bloc(c - 0.75, c + 0.75, z - 0.3, z + 2.3, 0.1, PIERRE, 'h'); n.rect(c - 0.45, c + 0.45, z, z + 1.4, (96, 90, 80), 0.12); n.arche(c, 0.45, z + 1.4, 0.45, (96, 90, 80), 0.12)
        n.bloc(c - 0.3, c + 0.3, z, z + 0.45, 0.34, (120, 116, 108), 'h'); n.bloc(c - 0.15, c + 0.15, z + 0.45, z + 0.95, 0.34, (108, 104, 96), 'h'); n.bloc(c - 0.6, c + 0.6, z - 0.3, z, 0.36, CLAIRE, 'hb')

    def lucarne_hotel(self, n, c, z):
        n.bloc(c - 0.8, c + 0.8, z, z + 2.1, 0.02, PIERRE, 'h', -1.0); n.rect(c - 0.5, c + 0.5, z + 0.25, z + 1.75, GLACE, 0.04); n.rect(c - 0.03, c + 0.03, z + 0.25, z + 1.75, BOIS, 0.05); n.fronton(c, 0.95, z + 2.1, 0.55, 0.1, CLAIRE)


class Nu:
    """Un mur de a vers b, le dehors à droite ; s le long du mur, z la hauteur, d la saillie."""
    def __init__(self, V, a, b): self.V, self.a = V, a; L = self.L = math.dist(a, b); self.u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); self.m = (self.u[1], -self.u[0])

    def p(self, s, z, d): return (self.a[0] + self.u[0] * s + self.m[0] * d, self.a[1] + self.u[1] * s + self.m[1] * d, SL.SLAB_H + z)

    def plan(self, P, c, d): self.V.plan([self.p(s, z, d) for s, z in P], c, (*self.m, 0))

    def rect(self, a, b, z0, z1, c, d=0.0): self.plan([(a, z0), (b, z0), (b, z1), (a, z1)], c, d)

    def bloc(self, a, b, z0, z1, d, c, faces='', d0=0.0):
        """Saillie : le devant, les bouts dès 10 cm et, selon `faces`, le dessus (h) et le dessous (b)."""
        self.rect(a, b, z0, z1, c, d); p, u = self.p, self.u
        if d - d0 >= 0.1:
            for s, e in ((a, -1), (b, 1)): self.V.plan([p(s, z0, d0), p(s, z0, d), p(s, z1, d), p(s, z1, d0)], c, (u[0] * e, u[1] * e, 0))
        for f, z, e in (('h', z1, 1), ('b', z0, -1)):
            if f in faces: self.V.plan([p(a, z, d0), p(b, z, d0), p(b, z, d), p(a, z, d)], c, (0, 0, e))

    def arche(self, c, r, z, h, col, d, k=8): self.plan([(c - r * math.cos(math.pi * i / k), z + h * math.sin(math.pi * i / k)) for i in range(k + 1)], col, d)

    def fronton(self, c, r, z, h, d, col): self.plan([(c - r, z), (c + r, z), (c, z + h)], col, d)
