"""Commerces du lieu `notredame` (T826, étape 4) : rue d'Arcole et rue du Cloître. Devantures ordinaires, sans enseigne ni vitrine à elles : bois et glace
de l'atlas des maisons, porte, store en couleurs de sommet, présentoirs des marchands de souvenirs. Ni feuille ni appel de plus.

Une vraie devanture prend la place d'une ordinaire par un fichier `numeros/<rue>_<numéro>.py` de `LIEU = 'notredame'` qui dessine sa clef
(docs/lieux/devantures.md, « Autre lieu que `vignon` »). Sans un tel fichier, rien n'est ajouté au paquet.

    python3 tools/lieux/commun/boutiques_notredame.py [ecrire]        les clefs et leurs places ; `ecrire` : LISTE dans la fiche"""
import json, math, os, sys

if __name__ == '__main__': sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map'))

import numeros

AMBIANCES = ((None, None),)
ARCOLE, CLOITRE = 2438.3, -286.4                                                   # les deux façades, repère du jeu
ROUGE, ORANGE, BLEU, GRENAT, GREGE, VERT, SARCELLE, CREME = (172, 38, 34), (198, 72, 36), (44, 74, 132), (112, 28, 34), (176, 166, 148), (42, 92, 62), (36, 112, 112), (214, 202, 176)
# La forme des lignes d'un numéro : (rue, coordonnée le long de la rue dans le jeu, largeur, clef, nom, métier, rang, bois de l'atlas, retouches).
# `store` : teinte relevée sur photo, ou supposée (`s`). Bois : 1 vert, 2 grenat, 3 bleu nuit, 4 brun, 5 crème (`facade_relief.BOIS_V`), supposés.
LISTE = [
    ('Arcole', -280.6, 6.6, 'tours', 'Aux Tours de Notre-Dame', 'cafe', 'N', 2, {'store': ROUGE}),
    ('Arcole', -274.0, 5.4, 'galerie', 'Galerie Notre Dame', 'souvenirs', 'N', 4, {'store': ROUGE}),
    ('Arcole', -268.0, 5.4, 'cite-a', 'Souvenirs de la Cité', 'souvenirs', 'N', 5, {'store': ORANGE}),
    ('Arcole', -257.2, 4.7, 'cite-b', 'Souvenirs de la Cité', 'souvenirs', 'N', 3, {'store': BLEU}),
    ('Arcole', -252.0, 4.7, 'cadeaux', 'Notre-Dame Cadeaux', 'souvenirs', 'N', 2, {'store': GRENAT}),
    ('Arcole', -242.2, 4.7, 'cadeaux-s', 'Cadeaux Souvenirs', 'souvenirs', 'N', 5, {'store': GREGE}),
    ('Arcole', -237.0, 4.7, 'label', 'Paris Label', 'souvenirs', 'N', 1, {'store': VERT}),
    ('Arcole', -231.8, 4.7, 'touch', 'Paris Touch', 'souvenirs', 'N', 4, {'store': SARCELLE}),
    ('Cloitre', 2459.6, 6.0, 'ombre', "L'ombre de Notre-Dame", 'cafe', 'S', 1, {'store': VERT, 's': 1}),
    ('Cloitre', 2465.8, 4.8, 'chimeres', 'Aux chimères de Notre-Dame', 'souvenirs', 'S', 4, {'store': CREME, 's': 1}),
    ('Cloitre', 2480.6, 5.0, 'creperie', 'Crêperie du Cloître', 'restaurant', 'S', 5, {'store': BLEU, 's': 1}),
    ('Cloitre', 2522.0, 6.6, 'rosace', 'La Rosace', 'restaurant', 'S', 2, {'store': GRENAT}),
    ('Cloitre', 2532.6, 5.4, 'jongleur', 'Au Jongleur de Notre Dame', 'souvenirs', 'S', 4, {'store': ROUGE}),
    ('Cloitre', 2602.0, 5.0, 'amr', 'AMR Souvenirs', 'souvenirs', 'S', 1, {'store': GREGE, 's': 1}),
    ('Cloitre', 2623.0, 5.4, 'forever', 'Paris Forever', 'souvenirs', 'S', 3, {'store': BLEU, 's': 1}),
    ('Cloitre', 2632.0, 4.6, 'flan', 'Flan de Notre-Dame', 'patisserie', 'S', 5, {'store': CREME, 's': 1})]
CARTES = ((206, 60, 48), (228, 206, 150), (70, 112, 160))                      # rangs d'un présentoir : cartes postales, supposés
PORTE = 1.15


def places(repere, L=None):
    """`style.commerces` : [[x, y], largeur, clef] dans le repère du lieu, la forme que lisent les autres lieux."""
    from repere import RepereLieu
    R = RepereLieu(*repere); return [[[round(v, 2) for v in R.lieu(*((ARCOLE, q[1]) if q[0] == 'Arcole' else (q[1], CLOITRE)))], q[2], q[3]] for q in L or LISTE]


class Boutiques:
    """Ce que le brouillon attend de ses commerces (`sur`, `poser`, `rendre`), dessiné dans les maillages des maisons ; `brancher` les lui donne."""
    def __init__(self, V, O, liste, *_):
        self.NU = numeros.charger('notredame'); L, _ = self.NU.appliquer(LISTE, AMBIANCES); self.lignes = {q[3]: q for q in L}
        if [q[2] for q in liste] != [q[3] for q in LISTE]: raise SystemExit('la fiche ne suit plus la liste des commerces : python3 tools/lieux/commun/boutiques_notredame.py ecrire')
        self.liste, self.tables, self.etals, self.E, self.vraies, self.st = [], [], [], {}, None, liste; self.V, self.O = V, O; self.posees = {}

    def brancher(self, FA, V, repere):
        """`FA` : les maisons, `V` : les couleurs de sommet du lieu."""
        self.FA, self.V = FA, V; L = list(self.lignes.values()); self.places = places(repere, L)
        import grand_magasin as GM
        self.E = {1: GM.Etal(V, self.O)}
        if not self.NU.facades: return
        import boutiques_boulevard as BL
        self.vraies = BL.Boutiques(V, self.O, [], False, (), self.NU.images(set(BL.PV.pieces()))); self.serrer(self.vraies); self.E.update({'v%d' % k: e for k, e in self.vraies.E.items()})

    @staticmethod
    def serrer(B):
        """Range la feuille la plus longue plaque d'abord (`ranger` sur la feuille couchée), tant qu'elle raccourcit : mêmes texels, moins de vide."""
        from atlas_magasins import ranger
        from boutiques import L_FEUILLE
        T = {n: (h, w) for n, (_, _, w, h) in B.cases.items()}
        for haut in range(B.h - 16, 0, -16):
            try: Z = ranger(T, haut, L_FEUILLE)
            except ValueError: break
            B.h, B.cases = haut, {n: (y, x, w, h) for n, (x, y, h, w) in Z.items()}

    def sur(self, x0, y0, x1, y1, nx, ny):
        """[(début, fin, clef)] des commerces du front."""
        L = math.dist((x0, y0), (x1, y1)); r = []
        for (x, y), l, cle in self.places:
            s = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / L
            if 0 < s < L and abs((x - x0) * nx + (y - y0) * ny) < 1.2: r.append((max(0.05, s - l / 2), min(L - 0.05, s + l / 2), cle))
        return sorted(r)

    def poser(self, g, vides, pierre):
        for s0, s1, h, cle in vides:
            self.posees[cle] = [round(v, 2) for v in (*g[:2], s0, s1, h)]
            if cle in self.NU.facades: self.vraie(g, s0, s1, h, cle, pierre)
            else: self.ordinaire(Front(self, *g), s0, s1, h, self.lignes[cle])

    def vraie(self, g, s0, s1, h, cle, pierre):
        import boutiques_boulevard as BL
        import devantures_outils as DO
        import grand_magasin as GM
        from zones_outils import VERS_SOLEIL
        B, a, b = self.vraies, g[:2], g[2:4]; e = B.E[1 if g[4] * VERS_SOLEIL[0] + g[5] * VERS_SOLEIL[1] > 0.3 else -1]
        F = BL.Devanture(e, a, b, B); self.NU.facades[cle](F, s0, s1, h); DO.loin(BL.Devanture(GM.Etal(B.loin, B.E[-1].O), a, b, B), s0, s1, h, self.NU.loin[cle])
        # un fond sombre derrière toute la baie : de biais, le jour passait entre une glace et son poteau en saillie
        F.pan(s0 - 0.15, s1 + 0.15, 0, h, -0.12, (40, 30, 25))

    def ordinaire(self, F, s0, s1, h, q):
        """Une porte et ses vitrines, chacune de 2,2 à 3,6 m ; store ; présentoirs d'un marchand de souvenirs."""
        metier, k, store = q[5], q[7], q[8].get('store'); z1 = h - 0.06; droite = len(q[3]) % 2; a, b = (s0, s1 - PORTE) if droite else (s0 + PORTE, s1); n = max(1, round((b - a) / 3.0))
        F.porte(*((b, s1) if droite else (s0, a)), z1, k)
        for i in range(n): F.vitrine(a + (b - a) * i / n, a + (b - a) * (i + 1) / n, z1, k)
        F.boite(s0 - 0.04, s1 + 0.04, z1 - 0.04, z1 + 0.06, 0.2, F.bois(k))
        if store: self.store(F, s0 + 0.06, s1 - 0.06, z1 * F.BA + 0.05, store, 1.5 if metier in ('cafe', 'restaurant') else 1.1)
        if metier == 'souvenirs': F.presentoir(*((a + 0.05, a + 1.0) if droite else (b - 1.0, b - 0.05)))

    def store(self, F, s0, s1, z, c, d):
        """Store tendu : toile, dessous, lambrequin, joues ; son ombre au sol."""
        zb = z - 0.36 * d; N = (*F.n, 0); sombre = tuple(int(v * 0.62) for v in c)
        F.V.plan([F.q(s0, 0.1, z), F.q(s1, 0.1, z), F.q(s1, d, zb), F.q(s0, d, zb)], c, (F.n[0] * 0.36, F.n[1] * 0.36, 1)); F.V.plan([F.q(s0, 0.1, z - 0.02), F.q(s1, 0.1, z - 0.02), F.q(s1, d, zb - 0.02), F.q(s0, d, zb - 0.02)], sombre, (0, 0, -1), 0.8)
        F.V.plan([F.q(s0, d, zb - 0.24), F.q(s1, d, zb - 0.24), F.q(s1, d, zb), F.q(s0, d, zb)], c, N, 0.9)
        for s, v in ((s0, -1), (s1, 1)): F.V.plan([F.q(s, 0.1, z), F.q(s, d, zb), F.q(s, d, zb - 0.24)], c, (F.t[0] * v, F.t[1] * v, 0), 0.8)
        self.E[1].couverts.append([F.q(*p, 0)[:2] for p in ((s0, 0), (s0, d), (s1, d), (s1, 0))])

    def rendre(self, nom, fondu=True):
        """(mailles, textures, matières) : vides tant qu'aucun numéro n'est dessiné."""
        if not self.vraies: return [], [], []
        # `True` : le relief est déjà dans les volumes du lieu (même `V`), le rendre à part le dessinerait deux fois
        M, T, m = self.vraies.rendre(nom, True); return [q for q in M if q['m'].tri()], T, m


class Front:
    """Un front vu de dehors : `s` le long, `d` la saillie, `z` la hauteur."""
    BA = 0.8                                                                           # bas du bandeau, en part de la hauteur (`facade_relief.BANDEAU_V`)

    def __init__(self, B, x0, y0, x1, y1, nx, ny):
        import facade_relief as FR
        import maisons as MA
        from zones_outils import DOS, VERS_SOLEIL
        L = math.dist((x0, y0), (x1, y1)); self.FR, self.MA, self.B, self.V, self.o, self.n, self.t = FR, MA, B, B.V, (x0, y0), (nx, ny), ((x1 - x0) / L, (y1 - y0) / L); self.soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > DOS

    def q(self, s, d, z): return self.o[0] + self.t[0] * s + self.n[0] * d, self.o[1] + self.t[1] * s + self.n[1] * d, z
    def bois(self, k): return tuple(int(v) for v in self.FR.BOIS_V[k])

    def feuille(self, a, b, z0, z1, d, uv, ombre):
        """Un rectangle de l'atlas ; `uv` : (u0, v0, u1, v1) en mètres."""
        M, FA = self.MA, self.B.FA; m = FA.dos if not self.soleil else FA.ombre if ombre else FA.soleil
        m.face([self.q(a, d, z0), self.q(b, d, z0), self.q(b, d, z1), self.q(a, d, z1)], (*self.n, 0), uv=[(u / M.AL, v / M.AH) for u, v in ((uv[0], uv[1]), (uv[2], uv[1]), (uv[2], uv[3]), (uv[0], uv[3]))])

    def creux(self, a, b, z0, z1, d, av, c):
        """Côtés et seuil d'un creux de `d` mètres ; son plafond est caché par le store."""
        for s, v, k in ((a, 1, 0.75), (b, -1, 0.95)): self.V.plan([self.q(s, -d, z0), self.q(s, av, z0), self.q(s, av, z1), self.q(s, -d, z1)], c, (self.t[0] * v, self.t[1] * v, 0), k)
        self.V.plan([self.q(a, -d, z0), self.q(b, -d, z0), self.q(b, av, z0), self.q(a, av, z0)], c, (0, 0, 1))

    def vitrine(self, a, b, z1, k):
        """Une travée de bois de l'atlas, 10 cm devant le mur, sa glace 32 cm derrière."""
        M, FR = self.MA, self.FR; u0 = k * M.L_VITRINE + 0.01; fx, fz = (b - a) / (M.L_VITRINE - 0.02), z1 / M.H_VITRINE; m, so, ba = FR.MONTANT * fx, FR.SOCLE_V * fz, z1 * self.BA
        f = lambda s, t, u, v, d, ombre: self.feuille(s, t, u, v, d, (u0 + (s - a) / fx, M.Z_VITRINE + u / fz, u0 + (t - a) / fx, M.Z_VITRINE + min(v / fz, 3.39)), ombre)
        f(a, b, ba, z1, 0.1, False); f(a, b, 0, so, 0.1, False); f(a, a + m, so, ba, 0.1, False); f(b - m, b, so, ba, 0.1, False); f(a + m, b - m, so, ba, -0.32, True); self.creux(a + m, b - m, so, ba, 0.32, 0.1, self.bois(k))

    def porte(self, a, b, z1, k):
        """Porte vitrée au fond d'un creux de 32 cm : la glace de l'atlas entre deux montants, bandeau dessus, traverse et poignée."""
        c = self.bois(k); M, FR = self.MA, self.FR; ba = z1 * self.BA; N = (*self.n, 0); e = 0.12; u0 = k * M.L_VITRINE; p = lambda s, t, u, v, d, w=1.0: self.V.plan([self.q(s, d, u), self.q(t, d, u), self.q(t, d, v), self.q(s, d, v)], c, N, w)
        p(a, b, ba, z1, 0.1); p(a, a + e, 0, ba, 0.1); p(b - e, b, 0, ba, 0.1); a, b = a + e, b - e; self.creux(a, b, 0.04, ba, 0.32, 0.1, c)
        self.feuille(a, b, 0.04, ba, -0.32, (u0 + 0.28, M.Z_VITRINE + 0.45, u0 + 0.28 + (b - a), M.Z_VITRINE + 2.7), True); p(a, b, 0.04, 0.34, -0.3, 0.7); p(a, b, 2.08, 2.18, -0.3, 0.7)

    def boite(self, a, b, z0, z1, d, c):
        for P, v, k in (([(a, d, z0), (b, d, z0), (b, d, z1), (a, d, z1)], (*self.n, 0), 1.0), ([(a, 0, z1), (b, 0, z1), (b, d, z1), (a, d, z1)], (0, 0, 1), 1.0)): self.V.plan([self.q(*p) for p in P], c, v, k)

    def presentoir(self, a, b):
        """Présentoir de cartes et d'objets contre le soubassement, 36 cm de saillie : trois rangs de couleurs, joues et dessus."""
        d = 0.36; z = [0.12, 0.64, 1.15, 1.66]
        for i, c in enumerate(CARTES): self.V.plan([self.q(a, d, z[i]), self.q(b, d, z[i]), self.q(b, d, z[i + 1]), self.q(a, d, z[i + 1])], c, (*self.n, 0), 0.9)
        for s, v in ((a, -1), (b, 1)): self.V.plan([self.q(s, 0.1, 0.1), self.q(s, d, 0.1), self.q(s, d, 1.66), self.q(s, 0.1, 1.66)], (84, 78, 70), (self.t[0] * v, self.t[1] * v, 0), 0.9)
        self.V.plan([self.q(a, 0.1, 1.66), self.q(b, 0.1, 1.66), self.q(b, d, 1.66), self.q(a, d, 1.66)], (96, 90, 80), (0, 0, 1))


if __name__ == '__main__':
    ici = os.path.dirname(os.path.abspath(__file__)); f = os.path.join(ici, '..', 'notredame', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); st = d['paquet']['style']
    if sys.argv[1:] == ['ecrire']:
        st['boutiques'] = 'boutiques_notredame'; st['commerces'] = places(st['repere']); json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open(f, 'a').write('\n')
    for q in LISTE: x, y = (ARCOLE, q[1]) if q[0] == 'Arcole' else (q[1], CLOITRE); print('%-10s %-8s x %.1f y %.1f, %.1f m, %s, %s' % (q[3], q[0], x, y, q[2], q[5], q[4]))
