"""Commerces de la rue Royale et de la place de la Madeleine (T566), sur les façades de `facades.py`. Au sud de la rue l'ordonnance ne bouge pas : chaque baie
garde son arc ou son linteau de pierre, la vitrine se loge derrière et le nom va sur le bandeau de l'arc ou sur une table de pierre au-dessus de la baie
droite. Au nord et sur la place, chaque commerce a sa devanture (`boutiques.py`). Deux façades de bois sculpté : `maximin` et `carafon` ; le salon de thé
`ladorinette` ; un porche ouvert, `passage`. La fiche dit où (`style.commerces` : [front, début, fin, clef], front 'o', 'e' (y), 's', 'n' (x), 'm' (mètres le
long du boulevard)). Une feuille, trois maillages et une glace par lieu ; le relief va dans le mobilier du lieu."""
import math

import boutiques as BO
import enseignes_rue as ER
import enseignes_luxe  # noqa: F401  (ses enseignes entrent dans `enseignes_rue.RUE`)
import grand_magasin as GM
import pieces_luxe  # noqa: F401  (ses pièces, fonds et métiers entrent dans `pieces_vitrine`)
from boutiques import ACIER, ARDOISE, BLANC, BRONZE, NOIR, PIERRE, B
from facades import RENVOI
from silhouettes import courbe, teinte
from zones_outils import ReliefRenvoi

LAITON, OR, ACAJOU, SYCOMORE, CELADON, BUIS = (150, 116, 62), GM.OR, (92, 44, 30), (132, 84, 46), (166, 198, 176), (52, 84, 44)
ECRU, MARINE, VERTB, ROUGE = (226, 216, 194), (34, 40, 66), (34, 62, 48), (206, 64, 46)
Z_BAS, Z_NOM, Z_LINTEAU, W_ARC, W_DROITE, RAY = 3.2, 3.72, 3.35, 1.22, 1.1, 1.3            # ordonnance : bas et haut du bandeau d'un arc, linteau des baies droites, demi-largeurs
Z_BOIS, H_ENTRESOL = 3.4, 4.16                                                            # façade de bois continue : haut du mur ôté ; rez-de-chaussée des immeubles

P_ = dict(pierre=True, cadre=LAITON)
BO.BOUTIQUES.update({
    'maximin': B('restaurant', 'P', ACAJOU, 'maximin', cadre=(168, 110, 58), bas=0.62), 'belleroche4': B('pain', 'T', (226, 220, 206), 'belleroche4', **P_), 'minimin': B('restaurant', 'E', (28, 50, 38), 'minimin', store=VERTB, cadre=(176, 136, 70)), 'miralune': B('porcelaine', 'T', (232, 226, 214), 'miralune', **P_), 'christorelle': B('orfevre', 'E', (196, 180, 162), 'christorelle', **P_),
    'laliane': B('cristal', 'P', (214, 204, 184), 'laliane', bas=0.3, **P_), 'bernardouin': B('porcelaine', 'E', (200, 180, 154), 'bernardouin', rang0=1, store=BLANC, **P_), 'lothaire': B('cristal', 'E', (206, 196, 174), 'lothaire', rang0=1, store=ECRU, **P_), 'pompon': B('enfant', 'P', (150, 112, 92), 'pompon', fond='f-rouge', pieces=('enfant2', 'enfant5', 'enfant3', 'enfant1'), cadre=(214, 190, 160)),
    'breitwald': B('horlogerie', 'E', (150, 116, 62), 'breitwald', store=ECRU, **P_), 'marliane': B('joaillerie', 'T', (214, 204, 184), 'marliane', **P_), 'audemont': B('horlogerie', 'E', (120, 84, 50), 'audemont', rang0=1, fond='f-lames', store=(106, 104, 74), **P_),
    'valombre': B('medailles', 'T', (52, 74, 82), 'valombre', store=(196, 160, 90), cadre=OR), 'avilonne': B('cristal', 'E', (206, 196, 174), 'avilonne', rang0=2, fond='f-faience', store=MARINE, **P_), 'herberine': B('horlogerie', 'T', (206, 196, 174), 'herberine', rang0=1, **P_), 'montclar': B('joaillerie', 'E', (222, 210, 188), 'montclar', store=BLANC, **P_),
    'cadrandor': B('horlogerie', 'T', (150, 116, 62), 'cadrandor', fond='f-noir', store=ECRU, **P_), 'irolie': B('mode', 'T', (62, 62, 64), 'irolie', pieces=('robe2', 'manteau2'), fond='f-blanc', bas=0.12, pierre=True, cadre=ACIER), 'etoile': B('hotel', 'T', NOIR, 'etoile', fond='f-noir', cadre=(60, 58, 60)), 'rolvix': B('horlogerie', 'P', (18, 66, 48), 'rolvix', rang0=2, fond='f-vert', pieces=('ecrins1',), cadre=(176, 140, 76), bas=0.6),
    'gucielli': B('couture', 'P', (176, 168, 152), 'gucielli', fond='f-vert', bas=0.14, pieces=('cape', 'robe-nuit', 'tweed', 'cape2'), pierre=True, cadre=(86, 68, 44)), 'brosch': B('porcelaine', 'T', (232, 226, 212), 'brosch', rang0=1, pierre=True, cadre=NOIR), 'apcoton': B('mode', 'T', (206, 196, 174), 'apcoton', fond='f-orange', pieces=('maille1', 'manteau2'), bas=0.12, pierre=True, cadre=ACIER),
    'chanterel': B('couture', 'P', NOIR, 'chanterel', fond='f-blanc', bas=0.2, pieces=('tweed', 'robe2', 'cape2'), cadre=(236, 234, 228)), 'diaurel': B('couture', 'E', (212, 210, 206), 'diaurel', fond='f-gris', bas=0.3, pieces=('robe-gris', 'cape2', 'tweed'), cadre=(246, 246, 244)), 'porche': B('hotel', 'T', PIERRE, 'porche', fond='f-passage', porte=None),
    'wemperle': B('horlogerie', 'E', (176, 140, 98), 'wemperle', rang0=1, fond='f-noir', store=(96, 26, 32), cadre=(206, 172, 124), bas=0.6), 'ladorinette': B('salonthe', 'P', CELADON, 'ladorinette', cadre=(206, 168, 88), bas=0.55), 'dentelle': B('mode', 'T', NOIR, 'dentelle', 3, fond='f-penderie', pieces=('tailleur1', 'robe3')), 'manivelle': B('bain', 'T', (34, 86, 180), 'manivelle', cadre=(240, 242, 244)),
    'rinelli': B('mode', 'T', NOIR, 'rinelli', 1, fond='f-sable', pieces=('manteau1', 'robe2')), 'boisnoir': B('couture', 'T', (34, 32, 34), pieces=('cape2', 'cape'), fond='f-lames', cadre=(176, 136, 70)), 'duetti': B('mode', 'E', (206, 196, 174), 'duetti', fond='f-plis', bas=0.14, pieces=('costume', 'manteau1', 'tailleur1'), pierre=True, cadre=ACIER), 'laurier': B('homme', 'P', (30, 34, 56), 'laurier', fond='f-lames', pieces=('costume', 'robe-nuit', 'chemise1', 'tailleur1'), store=MARINE, cadre=(176, 136, 70), bas=0.4),
    # place de la Madeleine
    'chardon': B('cave', 'T', (44, 48, 66), 'chardon', cadre=(176, 136, 70), bas=0.55), 'tempslent': B('homme', 'T', (206, 196, 174), 'tempslent', pierre=True, cadre=ACIER), 'pivoinet': B('horlogerie', 'T', (40, 40, 44), 'pivoinet', rang0=1, bas=0.7), 'carafon': B('restaurant', 'P', SYCOMORE, 'carafon', cadre=(196, 146, 78), bas=0.6, pieces=('tablee', 'carafes')),
    'cacao': B('sculpture', 'E', (40, 88, 80), 'cacao', cadre=(196, 160, 96), bas=0.5), 'corvisart': B('moutarde', 'E', (24, 23, 24), 'corvisart', cadre=OR, bas=0.5), 'tesselia': B('auto', 'P', (206, 196, 174), 'tesselia', bas=0.1, porte=0.95, store=(28, 28, 30), pierre=True, cadre=(40, 40, 44)), 'samsonnet': B('televiseurs', 'T', NOIR, 'samsonnet', bas=0.2), 'cafefaucheval': B('restaurant', 'E', (112, 82, 56), 'cafefaucheval', store=(34, 30, 30), terrasse=(0.75, 2.05), cadre=(176, 136, 92), pieces=('tablee',)),
    'faucheval': B('chocolat', 'P', (28, 24, 26), 'faucheval', fond='f-noirrose', pieces=('roses', 'macarons2', 'coffrets'), cadre=(232, 78, 142), bas=0.45), 'eclusette': B('cave', 'T', (64, 42, 32), 'eclusette', store=(248, 238, 204), cadre=(120, 84, 56), fond='f-casier'), 'prunelier': B('caviar', 'E', (62, 44, 34), 'prunelier', cadre=(176, 136, 70), bas=0.6, fond='f-mer'), 'kaspienne': B('caviar', 'P', (70, 112, 112), 'kaspienne', rang0=1, store=(70, 116, 116), cadre=(214, 180, 100), bas=0.55, fond='f-paon'),
    'cousins': B('the', 'T', NOIR, 'cousins', cadre=(214, 180, 100)), 'truffier': B('truffe', 'E', (34, 30, 28), 'truffier', store=(28, 26, 26), cadre=(196, 160, 96), bas=0.5, fond='f-bocaux'), 'eldelo': B('televiseurs', 'T', (30, 74, 150), 'eldelo', 1, cadre=(232, 236, 240), bas=0.2), 'dartigo': B('televiseurs', 'T', (232, 230, 226), 'dartigo', cadre=(206, 40, 44), bas=0.2), 'mage': B('bricolage', 'E', (238, 236, 228), 'mage', cadre=(60, 66, 62), bas=0.14),
    'castelmont': B('cafe', 'T', (92, 34, 34), 'castelmont', store=(110, 34, 36)), 'falaise': B('homme', 'T', (206, 196, 174), 'falaise', 2, fond='f-plis', pierre=True, cadre=ACIER), 'kenzaro': B('mode', 'T', (232, 228, 218), 'kenzaro', 1, fond='f-orange', pieces=('robe1', 'robe3', 'maille2'), pierre=True, cadre=(70, 72, 76), bas=0.14), 'heptathlon': B('sport', 'P', (196, 200, 204), 'heptathlon', bas=0.1, cadre=(70, 76, 84)),
    'mirandole': B('restaurant', 'E', (70, 40, 38), 'mirandole', store=(226, 62, 82), terrasse=(0.75, 2.05), cadre=(214, 180, 130), pieces=('tablee', 'comptoir')), 'londinium': B('cafe', 'E', (44, 112, 100), 'londinium', store=(52, 118, 102), terrasse=(0.75, 2.05), cadre=(214, 180, 100)), 'marellina': B('mode', 'T', (92, 96, 100), 'marellina', 4, fond='f-blanc', bas=0.14, pieces=('robe3', 'tweed')), 'figarolle': B('homme', 'E', (38, 74, 62), 'figarolle', store=(70, 108, 100), cadre=(176, 196, 184), pieces=('chemise1', 'chemise3', 'chemise2')),
    'banque-m': B('image', 'T', (26, 44, 98), 'banque-m', fond='f-gris', pieces=('ecrans2',), cadre=(214, 190, 80), bas=0.7), 'oyshana': B('lingerie', 'E', (126, 128, 116), 'oyshana', cadre=(70, 72, 74), fond='f-sable', bas=0.14, pieces=('soies', 'dessous3', 'bain3', 'dessous1'))})
AEREES = {'gucielli': 1.9, 'chanterel': 2.4, 'diaurel': 2.4, 'laurier': 1.7, 'duetti': 1.6, 'apcoton': 1.5, 'irolie': 1.5}   # espace entre deux pièces d'une vitrine de couture
PLEINES = {'maximin'}                                                                    # façades de bois d'un seul tenant devant l'ordonnance du sud


class Devanture(BO.Devanture):
    """Un front de la rue ou de la place : baies de l'ordonnance, devantures, ornements des trois façades sculptées."""
    def table(self, a, b, z0, z1, d, cle, l):
        """Le nom de `l` m au milieu d'un fond de `a` à `b`, avec ses chants : table de pierre ou bandeau."""
        ens = BO.BOUTIQUES[cle]['ens']; c = (206, 196, 174) if BO.BOUTIQUES[cle]['pierre'] else BO.BOUTIQUES[cle]['c']; self.noms(a, b, z0, z1, d, ens, min(l, b - a - 0.06)); self.bloc(a, b, 0.0, d, z0, z1, teinte(c, 0.86), 'gdb'); self.plat(a, b, 0.0, d + 0.03, z1, teinte(c, 1.1)); self.pan(a, b, z1 - 0.03, z1 + 0.0, d + 0.03, teinte(c, 1.1))

    def banne(self, a, b, z, d1, c, h=0.2, d0=0.03):
        """Store d'une baie : toile, sous-face, lambrequin et joues."""
        z1 = z - 0.36 * d1; self.plat(a, b, d0, d1, z, c, z1=z1); self.plat(a, b, d0, d1, z - 0.02, teinte(c, 0.85), False, 1.1, z1=z1 - 0.02); self.pan(a, b, z1 - h, z1, d1, teinte(c, 0.94)); self.E.rel([self.q(a, d1 - 0.01, z1 - h), self.q(b, d1 - 0.01, z1 - h), self.q(b, d1 - 0.01, z1), self.q(a, d1 - 0.01, z1)], (-self.n[0], -self.n[1], 0), teinte(c, 0.8))
        for s, g in ((a, -1), (b, 1)): self.E.rel([self.q(s, d0, z), self.q(s, d1, z1), self.q(s, d1, z1 - h)], (self.t[0] * g, self.t[1] * g, 0), c)
        self.E.couverts.append([self.q(*v, 0)[:2] for v in ((a, 0), (a, d1), (b, d1), (b, 0))])

    def baie(self, sc, arc, cle, k0, avec_porte, nomme):
        """Une baie de l'ordonnance (T566) : allège, glace en retrait de l'arc ou du linteau, pièce éclairée derrière, bandeau, store ; `nomme` : elle porte le nom (une baie droite d'abord)."""
        b = BO.BOUTIQUES[cle]; w, zh, d = (RAY, Z_BAS, -0.3) if arc else (W_DROITE, Z_LINTEAU, -0.2); a0, a1 = sc - w, sc + w; c, cadre = b['c'], b['cadre']; fond, sol, mur, P = BO.garnir(b); prof = BO.PROF[b['rang']] + 0.3; zs = b['bas']; L = [(a0, a1)]
        F = Baie(self, d)
        if avec_porte: g = 1 if (int(sc * 7) % 2) else -1; m = sc + g * (w - 1.02); L = [(a0, m)] if g > 0 else [(m, a1)]; F.porte(*sorted((m, sc + g * w)), zh, cadre, fond, sol, mur)
        for x, y in L:
            F.pan(x, y, 0.0, zs, -0.01, teinte(c, 0.92) if b['pierre'] else c); F.plat(x, y, -0.02, 0.03, zs, cadre); F.boite(x, y, zs, zh, prof, fond, sol, mur); F.verre(x, y, zs, zh, 0.0, b['rang'] != 'T', prof); n = 2 if y - x > 2.0 else 1
            for k in range(n + 1): m = x + (y - x) * k / n; F.pan(max(x, m - 0.03), min(y, m + 0.03), zs, zh, 0.035, cadre)
            F.pan(x, y, zs, zs + 0.05, 0.035, cadre); F.pan(x, y, zh - 0.05, zh, 0.035, cadre); k0 = F.etaler(x + 0.03, y - 0.03, zs, prof, P, b['rang'], k0)
        if arc: z1 = Z_NOM; F.bloc(a0, a1, 0.0, 0.07, zh, z1, cadre if b['pierre'] else c, 'b'); F.noms(a0, a1, zh, z1, 0.07, b['ens'], min(self.R.prop(cle) * (z1 - zh), 2 * w - 0.1)) if nomme and b['ens'] else F.pan(a0, a1, zh, z1, 0.07, c); F.plat(a0, a1, -0.14, 0.07, z1, cadre)
        elif b['ens']: l = min(self.R.prop(cle) * 0.5, 4.1); self.table(sc - max(1.36, l / 2 + 0.12), sc + max(1.36, l / 2 + 0.12), 3.46, 3.96, 0.07, cle, l)
        if b['store']: self.banne(a0 - (0.0 if arc else 0.08), a1 + (0.0 if arc else 0.08), zh + (0.02 if arc else 0.05), 0.85, b['store'])
        return k0

    # ---------------------------------------------------------------- bois sculpté
    def coup(self, Q, d, e, c, ep=0.05):
        """Une moulure en coup de fouet le long de la courbe `Q` [(s, z)] : sa face, et ses deux chants qui prennent la lumière."""
        N = []
        for i in range(len(Q)): (x0, z0), (x1, z1) = Q[max(0, i - 1)], Q[min(len(Q) - 1, i + 1)]; l = math.hypot(x1 - x0, z1 - z0) or 1; f = e * (0.35 + 0.65 * math.sin(math.pi * (i + 0.6) / (len(Q) + 0.2))) / 2; N.append((-(z1 - z0) / l * f, (x1 - x0) / l * f))
        q = self.q
        for ((x0, z0), (a0, b0)), ((x1, z1), (a1, b1)) in zip(zip(Q, N), zip(Q[1:], N[1:])):
            self.E.rel([q(x0 - a0, d + ep, z0 - b0), q(x1 - a1, d + ep, z1 - b1), q(x1 + a1, d + ep, z1 + b1), q(x0 + a0, d + ep, z0 + b0)], (*self.n, 0), c)
            for s, k in ((1, 1.25), (-1, 0.6)): self.E.rel([q(x0 + s * a0, d, z0 + s * b0), q(x1 + s * a1, d, z1 + s * b1), q(x1 + s * a1, d + ep, z1 + s * b1), q(x0 + s * a0, d + ep, z0 + s * b0)], (self.t[0] * s * a0, self.t[1] * s * a0, s * b0), c, k)

    def art_nouveau(self, a, b, z0, z1, d, c, or_):
        """Le cadre d'un panneau : deux tiges qui montent et se rejoignent en accolade, un bouton de fleur doré au sommet."""
        m, l, h = (a + b) / 2, b - a, z1 - z0
        for g in (-1, 1):
            x = lambda u: m + g * l * u; self.coup(courbe([(x(0.47), z0), (x(0.45), z0 + h * 0.45), (x(0.49), z0 + h * 0.74), (x(0.36), z0 + h * 0.93), (x(0.0), z0 + h * 0.97)], 9), d, 0.13, c); self.coup(courbe([(x(0.46), z0 + h * 0.5), (x(0.3), z0 + h * 0.66), (x(0.33), z0 + h * 0.84), (x(0.42), z0 + h * 0.8)], 6), d, 0.06, or_, 0.035)
            self.coup(courbe([(x(0.47), z0 + h * 0.02), (x(0.3), z0 + h * 0.1), (x(0.2), z0 + h * 0.02)], 4), d, 0.07, c, 0.04)
        self.pastille(m, z1 - h * 0.05, 0.09, 0.13, d + 0.06, or_)

    def pastille(self, s, z, rx, rz, d, c, n=8):
        self.E.rel([self.q(s + rx * math.cos(2 * math.pi * k / n), d, z + rz * math.sin(2 * math.pi * k / n)) for k in range(n)], (*self.n, 0), c)

    def lanterne(self, s, z, d0):
        """Lanterne de cuivre en applique : console, cage à six pans, chapeau."""
        T = self.repere(s, d0 + 0.42, z); [self.pan(s - 0.02, s + 0.02, z + 0.62, z + 0.66, d0 + 0.42, BRONZE), self.joue(s, d0, d0 + 0.42, z + 0.6, z + 0.67, BRONZE, 1), self.joue(s, d0, d0 + 0.42, z + 0.6, z + 0.67, BRONZE, -1)]
        self.E.tourne(T, [(0.0, 0.09), (0.44, 0.17)], 6, (255, 214, 130), self.n, k=1.7, lampe=True); self.E.tourne(T, [(0.44, 0.22), (0.62, 0.05)], 6, BRONZE, self.n); self.E.tourne(T, [(-0.1, 0.03), (0.0, 0.12)], 6, BRONZE, self.n)

    def bacs(self, L, d0, d1, solide, boules=True):
        """Haie de buis taillée dans ses bacs noirs, de part et d'autre de l'entrée ; une boule sur tige à chaque bout, sauf là où elle cacherait le joueur à la caméra (`boules`)."""
        for a, b in L:
            self.bloc(a, b, d0, d1, 0.02, 0.5, (30, 30, 32), 'fgdh'); self.E.rel([self.q(s, d0, z) for s, z in ((a, 0.02), (b, 0.02), (b, 1.16), (a, 1.16))], (-self.n[0], -self.n[1], 0), teinte(BUIS, 0.8)); n = max(1, round((b - a) / 0.8))
            for k in range(n): x, y = a + (b - a) * k / n + 0.02, a + (b - a) * (k + 1) / n - 0.02; self.bloc(x, y, d0 + 0.04, d1 - 0.04 - 0.04 * (k % 2), 0.5, 1.12 + 0.05 * (k * 7 % 3), teinte(BUIS, (1.0, 1.16, 0.9)[k % 3]), 'fgdh')
            for s in (a + 0.3, b - 0.3) if boules else (): T = self.repere(s, (d0 + d1) / 2, 0); self.E.tourne(T, [(1.1, 0.03), (1.5, 0.03)], 4, (92, 70, 50)); self.E.tourne(T, [(1.4, 0.06), (1.52, 0.24), (1.74, 0.3), (1.94, 0.22), (2.04, 0.0)], 7, teinte(BUIS, 1.1))
            x, y, _ = self.q((a + b) / 2, (d0 + d1) / 2, 0); solide(x, y, *((d1 - d0) / 2, (b - a) / 2)[::1 if abs(self.n[0]) > 0.7 else -1], 'zone-haie', 1.1)

    def sculptee(self, s0, s1, H, cle, solide, dp=0.3):
        """Restaurant 1900 : panneaux de bois sculpté devant les glaces, frise, grand store au nom, lanternes, haie taillée."""
        b = BO.BOUTIQUES[cle]; c, k = b['c'], b['cadre']; fond, sol, mur, P = BO.garnir(b); n = max(3, round((s1 - s0) / 2.7)); w = (s1 - s0) / n; milieu = n // 2; zs, zh = b['bas'], 3.02; F = Baie(self, dp - 0.12); k0 = 0
        for i in range(n):
            a, e = s0 + w * i + 0.13, s0 + w * (i + 1) - 0.13
            if i == milieu: F.porte(a, e, zh, c, fond, sol, mur)
            else:
                F.pan(a, e, 0.0, zs, 0.0, c); F.pan(a + 0.12, e - 0.12, 0.1, zs - 0.09, 0.025, teinte(c, 1.3)); F.pan(a + 0.18, e - 0.18, 0.15, zs - 0.14, 0.032, teinte(c, 0.86)); F.plat(a, e, 0.0, 0.1, zs, k); F.boite(a, e, zs, zh, 1.35, fond, sol, mur); F.verre(a, e, zs, zh, 0.0, True, 1.35); k0 = F.etaler(a, e, zs, 1.35, P, 'E', k0)
                self.art_nouveau(a - 0.02, e + 0.02, zs, zh, dp - 0.1, k, OR)
        for i in range(n + 1): x = s0 + w * i; a, e = max(s0, x - 0.14), min(s1, x + 0.14); self.bloc(a, e, 0.0, dp + 0.02, 0.0, zh, c, 'fgd'); self.coup(courbe([(x, 0.2), (x + 0.05, 1.1), (x - 0.05, 2.0), (x, 2.9)], 7), dp + 0.02, 0.1, k, 0.045); self.pastille(x, 2.86, 0.08, 0.12, dp + 0.075, OR)
        self.bloc(s0, s1, 0.0, dp + 0.05, zh, H, c, 'fgdb'); self.bloc(s0, s1, 0.0, dp + 0.16, H, H + 0.08, teinte(c, 1.3), 'fgdhb')
        for g, x in ((-1, s0), (1, s1)): self.joue(x, 0.0, dp, 0.0, zh, c, g)

    def r_maximin(self, s0, s1, baies, solide):
        """T566, d'après photo : grand store rouge orangé au nom écrit deux fois, demi-lunes des arcs au-dessus, haie taillée sous le store (plus loin, elle ôtait leur trottoir à sept passants)."""
        self.sculptee(s0, s1, 3.4, 'maximin', solide); d1, z0, z1 = 2.0, 4.32, 3.32; q = self.q; c = ROUGE; a, b = s0 + 0.05, s1 - 0.05
        self.plat(a, b, 0.36, d1, z0, c, z1=z1); self.plat(a, b, 0.36, d1, z0 - 0.03, teinte(c, 0.9), False, 1.1, z1=z1 - 0.03); self.E.rel([q(a, d1 - 0.01, z1 - 0.46), q(b, d1 - 0.01, z1 - 0.46), q(b, d1 - 0.01, z1), q(a, d1 - 0.01, z1)], (-self.n[0], -self.n[1], 0), teinte(c, 0.8)); self.noms(a, b, z1 - 0.46, z1, d1, 'maximin', self.R.prop('maximin') * 0.46, 3)
        for s, g in ((a, -1), (b, 1)): self.E.rel([q(s, 0.36, z0), q(s, d1, z1), q(s, d1, z1 - 0.46)], (self.t[0] * g, self.t[1] * g, 0), c)
        [self.lanterne(s, 2.1, 0.32) for s in (s0 + 0.15, s1 - 0.15)]; m = (s0 + s1) / 2; self.bacs(((s0 + 0.2, m - 1.5), (m + 1.5, s1 - 0.2)), 1.3, 1.8, solide, False); self.E.couverts.append([q(*v, 0)[:2] for v in ((a, 0), (a, d1), (b, d1), (b, 0))])

    def r_carafon(self, s0, s1, baies, solide):
        """T566 : restaurant Art nouveau de l'angle : bois verni clair, enseigne au bandeau, deux lanternes."""
        self.sculptee(s0, s1, 3.12, 'carafon', solide, 0.17); z0, z1 = 3.22, 3.82; self.bloc(s0, s1, 0.0, 0.38, z0, z1, teinte(SYCOMORE, 0.8), 'gdb'); self.noms(s0, s1, z0, z1, 0.38, 'carafon', self.R.prop('carafon') * 0.6, 2 if s1 - s0 > 11 else 1); self.bloc(s0, s1, 0.0, 0.56, z1, z1 + 0.12, teinte(SYCOMORE, 1.2), 'fgdhb'); self.pan(s0, s1, z1 + 0.12, H_ENTRESOL, 0.03, PIERRE)
        [self.lanterne(s, 2.2, 0.34) for s in (s0 + 0.16, s1 - 0.16)]

    def r_ladorinette(self, s0, s1, baies, solide):
        """T566 : salon de thé vert pâle : pilastres cannelés à filets d'or, corniche à denticules, médaillon au-dessus de la porte, guirlandes, bannes vertes."""
        self.boutique(s0, s1, H_ENTRESOL, 'ladorinette', self.pierre); b = BO.BOUTIQUES['ladorinette']; c, k = b['c'], b['cadre']; m = (s0 + s1) / 2; n = 4; d = 0.13
        for i in range(n + 1):
            x = s0 + 0.18 + (s1 - s0 - 0.36) * i / n
            if abs(x - m) < 0.75: continue
            self.bloc(x - 0.17, x + 0.17, 0.08, 0.2, 0.0, 3.1, c, 'fgd'); [self.pan(x + u - 0.018, x + u + 0.018, 0.55, 2.62, 0.205, k) for u in (-0.09, 0.0, 0.09)]; self.bloc(x - 0.2, x + 0.2, 0.08, 0.24, 0.0, 0.34, teinte(c, 0.9), 'fgdh'); self.bloc(x - 0.21, x + 0.21, 0.08, 0.26, 2.72, 2.86, k, 'fgdhb'); self.bloc(x - 0.2, x + 0.2, 0.08, 0.24, 2.86, 3.1, teinte(c, 1.06), 'fgdb')
        x = s0 + 0.1
        while x < s1 - 0.2: self.bloc(x, x + 0.1, 0.14, 0.24, 3.69, 3.78, teinte(c, 1.12), 'fgdb'); x += 0.24
        self.bloc(s0 - 0.02, s1 + 0.02, 0.0, 0.36, 3.87, 3.97, teinte(c, 1.1), 'fgdhb'); self.pan(s0, s1, 3.84, 3.87, 0.25, k)
        for g in (-1, 1): self.coup(courbe([(m + g * 0.42, 4.1), (m + g * 1.0, 3.98), (m + g * 1.7, 4.12), (m + g * 2.3, 4.02)], 8), 0.2, 0.1, k, 0.05)
        self.pastille(m, 4.3, 0.5, 0.36, 0.22, k, 14); self.pastille(m, 4.3, 0.43, 0.3, 0.235, teinte(c, 1.12), 14); [self.pastille(m, 4.3 + z, 0.2, r, 0.25 + 0.01 * i, q, 10) for i, (z, r, q) in enumerate(((0.09, 0.09, (232, 160, 172)), (-0.09, 0.09, (232, 160, 172)), (0.0, 0.05, (250, 236, 214))))]
        for a, e in ((s0 + 0.42, m - 0.95), (m + 0.95, s1 - 0.42)): self.banne(a, e, 3.06, 0.95, teinte(c, 0.82), 0.22, 0.2)
        self.bacs(((m - 1.55, m - 1.0), (m + 1.0, m + 1.55)), 0.35, 0.85, solide)

    def r_porche(self, s0, s1, baies, solide):
        """T566 : porche ouvert dans la façade, allée claire au fond, nom d'or sur l'arc, deux buis à l'entrée."""
        prof, m, H = 5.0, (s0 + s1) / 2, H_ENTRESOL; w = min(1.5, (s1 - s0) / 2 - 0.2); zs, ray = 3.1, w; q = self.q; p = (212, 202, 182); d0 = 0.05; n = 8; C = [(m - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * 0.55) for k in range(n + 1)]
        self.pan(s0, m - w, 0, H, d0, p); self.pan(m + w, s1, 0, H, d0, p)
        for (x0, za), (x1, zb) in zip(C, C[1:]): self.E.rel([q(x0, d0, za), q(x1, d0, zb), q(x1, d0, H), q(x0, d0, H)], (*self.n, 0), p); self.E.rel([q(x0, d0, za), q(x1, d0, zb), q(x1, -prof, zb), q(x0, -prof, za)], ((m - (x0 + x1) / 2) * self.t[0], (m - (x0 + x1) / 2) * self.t[1], -1), p, (0.8, 0.8, 0.6, 0.6))
        for x, g in ((m - w, 1), (m + w, -1)): self.E.rel([q(x, d0, 0), q(x, -prof, 0), q(x, -prof, zs), q(x, d0, zs)], (self.t[0] * g, self.t[1] * g, 0), p, (0.9, 0.7, 0.7, 0.9)); self.pan(x - 0.05, x + 0.05, 0.0, zs, d0 + 0.05, teinte(p, 1.08))
        self.mur(m - w, m + w, 0.0, zs + 0.5, -prof, BO.BOUTIQUES['porche']['fond'], (0.16, 0.84), (0, 1)); self.plat(m - w, m + w, -prof, 0.3, 0.16, (176, 168, 152)); l = min(self.R.prop('porche') * 0.36, 2 * w); self.table(m - l / 2 - 0.1, m + l / 2 + 0.1, 3.72, 4.08, d0 + 0.06, 'porche', l); self.lanterne(m, 2.75, -1.4)
        self.bacs(((m - w + 0.05, m - 0.5), (m + 0.5, m + w - 0.05)), -0.2, 0.3, solide)

    def pierre(self, a, b, z0, z1): self.pan(a, b, z0, z1, 0.0, PIERRE)

    def mur_nu(self, a, b, H):
        """Entre deux commerces : pierre, et la porte de l'immeuble quand il y a la place."""
        if b - a < 0.02: return
        self.pan(a, b, 0.0, H, 0.0, PIERRE)
        if b - a < 1.9: return
        m, c = (a + b) / 2, (40, 58, 62); self.bloc(m - 0.86, m + 0.86, 0.0, 0.09, 0.0, 3.2, teinte(PIERRE, 1.08), 'fgdh'); self.pan(m - 0.7, m + 0.7, 0.0, 3.05, 0.095, c); [self.pan(m + s * 0.35 - 0.26, m + s * 0.35 + 0.26, z0, z1, 0.105, teinte(c, 1.35)) for s in (-1, 1) for z0, z1 in ((0.2, 1.0), (1.15, 2.3))]; self.pan(m - 0.6, m + 0.6, 2.45, 2.95, 0.105, (90, 104, 112)); self.pan(m + 0.06, m + 0.12, 1.02, 1.1, 0.12, OR)


class Baie:
    """Une `Devanture` reculée de `d` : la vitrine d'une baie se dessine comme au nu du mur."""
    def __init__(self, F, d): self.F, self.d = F, d

    def q(self, s, d, z): return self.F.q(s, d + self.d, z)

    def __getattr__(self, nom):
        v = getattr(type(self.F), nom, None); return v.__get__(self) if callable(v) else getattr(self.F, nom)


class Lieu(BO.Boutiques):
    """Les commerces d'un lieu : leur feuille, leur relief à eux, et la vue simple qu'en garde le lieu voisin (`loin`)."""
    def __init__(self, O, liste, rebond, etroits, plus=None):
        self.etroits = etroits; self.V = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); self.loin = ReliefRenvoi(O, (1, 1, 1), RENVOI, rebond); super().__init__(self.V, O, [(g, a, b, c) for g, a, b, c in liste], plus=plus)

    def rapport(self, cle, a, b):
        """Au sud de la rue, la largeur d'un nom est celle de sa table de pierre, ou de l'arc ; de même au-dessus du porche."""
        return min(self.prop(cle), 4.1 / 0.5 if cle in self.etroits else 3.0 / 0.36) if cle in self.etroits or cle == 'porche' else super().rapport(cle, a, b)


class Rue:
    """Les deux lieux bâtis d'un tenant : chaque front reçoit ses commerces, dans le lieu de leur fiche."""
    def __init__(self, O, listes, rebond, solide, sud, plus={}):
        """`listes` : {lieu: style.commerces} ; `sud` : (y0, y1) de l'ordonnance ; `plus` {lieu: images de plus sur sa feuille} (T711) ; `solide` : le poseur du lieu."""
        dans = lambda q: q[0] in 'oe' and sud[0] < q[1] < sud[1]; self.lieux = {n: Lieu(O, L, rebond, {q[3] for q in L if dans(q) and q[3] not in PLEINES}, plus.get(n)) for n, L in listes.items()}; self.solide = solide; self.poses = []

    def sur(self, cote, x0, y0, x1, y1):
        """[(s0, s1, clef, lieu)] le long d'un front ; `cote` : sa lettre dans les fiches."""
        L = math.dist((x0, y0), (x1, y1)); r = []
        for n, B_ in self.lieux.items():
            for g, a, b, cle in B_.liste:
                if g != cote: continue
                o = 0.0 if g == 'm' else y0 if g in 'oe' else x0; e = 1 if g == 'm' or (y1 > y0 if g in 'oe' else x1 > x0) else -1; u, v = sorted(((a - o) * e, (b - o) * e))
                if v > 0.5 and u < L - 0.5: r.append((max(0.05, u), min(L - 0.05, v), cle, n))
        return sorted(r)

    def poser(self, x0, y0, x1, y1, nx, ny, L, baies, sud):
        """Dessine les commerces `L` d'un front : dans les `baies` [(milieu, arc ?, clef)] de l'ordonnance, sinon en devanture au rez-de-chaussée ouvert."""
        lg = math.dist((x0, y0), (x1, y1)); t = ((x1 - x0) / lg, (y1 - y0) / lg); envers = t[1] * nx - t[0] * ny < 0; a, b = ((x1, y1), (x0, y0)) if envers else ((x0, y0), (x1, y1)); r = lambda s: lg - s if envers else s
        fronts = {n: Devanture(q.E[1 if nx < -0.3 or ny < -0.3 else -1], a, b, q) for n, q in self.lieux.items()}
        for u, v, cle, n in L:
            F = fronts[n]; F.aere = AEREES.get(cle, 1.0); s0, s1 = sorted((r(u), r(v))); self.poses.append((n, cle, F, s0, s1)); q = BO.BOUTIQUES[cle]
            if f := getattr(F, 'r_' + cle, None): f(s0, s1, baies, self.solide)
            elif sud:
                M = sorted((r(sc), arc) for sc, arc, c in baies if c == cle and u <= sc <= v); k0 = q['rang0']; p = len(M) // 2 if q['porte'] is not None else -1
                for i, (sc, arc) in enumerate(M): k0 = F.baie(sc, arc, cle, k0, i == p, not arc or all(e for _, e in M))
            else: F.boutique(s0, s1, H_ENTRESOL, cle, F.pierre)
            G = Devanture(GM.Etal(self.lieux[n].loin, self.lieux[n].E[-1].O), a, b, self.lieux[n])      # vu du lieu voisin : une glace tiède et une bande au ton de l'enseigne
            W = [(sc - (RAY if arc else W_DROITE), sc + (RAY if arc else W_DROITE)) for sc, arc in M] if sud and cle not in PLEINES else [(s0, s1)]
            for x, y in W: G.pan(x, y, 0.0, 3.0, -0.05, (92, 76, 58)); G.pan(x, y, 3.0, 3.6, 0.02, ER.fond_de(q['ens']) if q['ens'] else q['c'])
        if sud: return
        N = sorted((*sorted((r(u), r(v))), n) for u, v, _, n in L); s = 0.0
        for a_, b_, n in [*N, (lg, lg, N[-1][2] if N else 'royale')]:
            if a_ - s < 5.8 and N: fronts[n].mur_nu(s, a_, H_ENTRESOL)
            s = max(s, b_)

