"""Rue de Rivoli (T502, docs/details-louvre-rues.md, docs/lieux/louvre.md) : constructeur des lieux `rivoli` (de la place à la rue d'Alger) et `rohan` (jusqu'aux
guichets du Louvre). Repère commun : y le long du front des arcades, vers l'est, 0 à la porte entre les deux lieux ; x vers le jardin, 0 au nu des arcades.
Plan : OpenStreetMap et bordures de la Ville. Commerces dans `galerie_rivoli.py`, mobilier dans `mobilier_rivoli.py`. Volumes dans `rue_arcades.py`, images dans `atlas_rivoli.py`, Jeanne d'Arc dans `jeanne.py`."""
import json, math, os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import atlas_rivoli as AR
import galerie_rivoli as GR
import jeanne as JE
import mobilier_rivoli as MO
import raccord as RA
import rue_arcades as RU
import saint_roch as ROCH
import sol_lieu as SL
import sol_rue as SR
import vue_lointaine as VL
import zones_tuileries_feuil as FE
from brouillon import DONNEES, GARE, VOILE
from carrousel import _grille
from copies import modele
from repere import Repere, RepereLieu, net, oreilles
from sol_jardin import sol_perce
from zones_outils import SH, SLAB_H, Maille, ReliefRenvoi, trancher

OX, OY = SH[0] * SH[2], SH[1] * SH[2]                                        # ombre au sol d'un mètre de haut
BORD_N, BORD_S, GRILLE, FOND_S = 0.97, 17.45, 20.95, 38.5                    # bordures, clôture du jardin, bout du décor au sud
TROTTOIR, CARREAU, TERRE = (186, 180, 162), (196, 188, 168), (188, 172, 136)
FONTE, GRANIT, PIERRE = (40, 46, 46), (176, 166, 146), (206, 198, 178)
BANDES = {'lisiere': (0, 288, 20.0), 'haie': (288, 64, 12.0), 'grille': (352, 96, 4.0), 'balcon': (448, 64, 3.6)}
H_AT = 512
VERDURE, H_VERDURE = {n: BANDES[n] for n in ('lisiere', 'haie')}, 352                 # feuilles de cette rue ; les quatre bandes servent encore aux quais
# B886 : le fer a sa feuille, sur la matière `grille-fer` (mélangée, pas coupée) : lignes 0 à 4 et 156 à 160 vides, sinon les réductions tirent un bord opaque au-dessus des lances
FER, H_FER, FER_TETE = {'tete': (4, 52, 4.0), 'corps': (56, 36, 4.0), 'balcon': (92, 64, 3.6)}, 160, 0.55
LOUVRE = RepereLieu(1189.2, 23.4, 95.0)                                      # repère du lieu `louvre` : ses trois passages de Rohan et leur bout
PASSAGES, BOUT_LOUVRE = ((-117.3, 1.65), (-109.1, 1.6), (-99.2, 1.95)), 146.4
JEANNE = (-6.3, 223.6)                                                       # au milieu de son refuge (OpenStreetMap)
# îlots au nord, d'ouest en est : (début, fin, glissement du bord au bout de 36 m de rue, à l'ouest puis à l'est) ; mesurés au relevé
ILOTS = {'rivoli': [(-419.8, -357.6, 0, 0), (-347.8, -279.4, 0, 0), (-267.3, -180.1, 0, 5.2), (-157.5, -9.6, 5.0, 0)], 'rohan': [(0.4, 56.6, 0, -1.6), (66.5, 156.4, -1.0, -0.4), (168.0, 202.9, 0, 0), (245.4, 350.1, 0, 0), (372.3, 471.8, 0, -1.2)]}
CADRES = {'rivoli': [-37.0, 38.5, -481.0, 36.0], 'rohan': [-37.0, 38.5, -6.0, 511.0]}
REFUGES = {'rivoli': [-347.0, -264.5, -155.0, 8.0], 'rohan': [8.0, 71.0, 152.0, 199.0, 246.4, 371.0]}
BARRIERES_RUE = -5.95
PASSE = 1.0                                                                  # T692 : le rang ouest de Castiglione file jusque-là passé la porte de `vendome` (m)
CASTIGLIONE = (-174.9, -152.5)                                                # T692 : la rue qui monte à la porte de `vendome`
PROFONDES, SAINT_ROCH = {(-174.9, -152.5): 0.144}, (156.0, 168.0)              # Castiglione et son biais vers l'est ; Saint-Roch a son module (B876)


def construire(nom, fiche):
    f = os.path.join(DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Rivoli(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


def _balcon(l, h):
    """Garde-corps de fer : barreaux fins, un motif de ronds et de losange au milieu de la travée (photo) ; 3,6 m par tour, 1 m de haut."""
    K = 4; im = Image.new('RGBA', (l * K, h * K), (30, 34, 34, 0)); d = ImageDraw.Draw(im); c = (34, 38, 38, 255); p = l * K / 1024 * 284.4
    for y, e in ((0, 7), (13, 3), (55, 7)): d.rectangle([0, y * K, l * K, (y + e) * K], fill=c)
    x = 0.0
    while x < l * K:
        for i in range(24):
            a = x + p * (i + 0.5) / 24
            if abs(i - 11.5) > 2: d.rectangle([a - 2.1 * K, 2 * K, a + 2.1 * K, h * K], fill=c)
        m = x + p / 2; e = 3.6 * K
        for y in (22, 48): d.ellipse([m - 9 * K, (y - 7) * K, m + 9 * K, (y + 7) * K], outline=c, width=round(e))
        d.polygon([(m, 26 * K), (m + 8 * K, 35 * K), (m, 44 * K), (m - 8 * K, 35 * K)], outline=c, width=round(e)); [d.rectangle([m + s * 13 * K - e / 2, 2 * K, m + s * 13 * K + e / 2, h * K], fill=c) for s in (-1, 1)]; x += p
    return np.asarray(im.resize((l, h), Image.BOX), float)


def atlas(bandes=BANDES, haut=H_AT):
    import io
    a = np.zeros((haut, 1024, 4)); f = dict(lisiere=FE._lisiere, haie=FE._haie, grille=_grille, balcon=_balcon)
    for n, (y0, h, _) in bandes.items():
        b = np.array(f[n](1024, h)); vide = b[..., 3] < 8
        if vide.any(): b[vide, :3] = b[~vide][:, :3].mean(0)
        a[y0:y0 + h] = b
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); s = io.BytesIO(); im.save(s, 'WEBP', quality=60, alpha_quality=70, method=6, exact=True); return s.getvalue()


def _cloture():
    """Clôture du jardin, 4 m par tour : 32 barreaux de 2,2 cm (un sur seize plus fort), lances dorées ; la tête (0,55 m) à 1 cm par ligne, le corps (droit) à 5 cm."""
    (y0, t, _), (_, c, _) = FER['tete'], FER['corps']; K, l = 4, 1024; im = Image.new('RGBA', (l * K, (t + c) * K), (36, 47, 43, 0)); d = ImageDraw.Draw(im); m = t / FER_TETE * K
    fer, clair, o, ombre = (36, 47, 43, 255), (74, 88, 81, 255), (206, 166, 82, 255), (150, 112, 48, 255)
    d.rectangle([0, 0.36 * m, l * K, 0.40 * m], fill=fer); d.rectangle([0, (t + c - 3) * K, l * K, (t + c - 2) * K], fill=fer)
    for i in range(32):
        x = (i + 0.5) * l * K / 32; fort = i % 16 == 0; e = (4.4 if fort else 2.8) * K; y = (0.02 if fort else 0.08) * m; b = y + 0.17 * m
        d.rectangle([x - e, b, x + e, (t + c) * K], fill=fer); d.rectangle([x - e * 0.6, b, x - e * 0.1, (t + c) * K], fill=clair)
        w = 1.9 * e; d.polygon([(x, y), (x - w, b - 0.05 * m), (x, b)], fill=o); d.polygon([(x, y), (x + w, b - 0.05 * m), (x, b)], fill=ombre); d.rectangle([x - 1.5 * e, b, x + 1.5 * e, b + 0.025 * m], fill=o)
    return np.asarray(im.resize((l, t + c), Image.BOX), float)


def feuille_fer():
    """La feuille du fer, en octets nus (le paquet les tasse à 3 Ko) : une opacité salie par le WebP se verrait, la matière ne la coupe plus."""
    a = np.zeros((H_FER, 1024, 4)); a[..., :3] = (36, 47, 43)
    for y0, b in ((FER['tete'][0], _cloture()), (FER['balcon'][0], _balcon(1024, FER['balcon'][1]))): b = b.copy(); b[b[..., 3] < 1, :3] = (36, 47, 43); a[y0:y0 + len(b)] = b
    return np.clip(np.round(a), 0, 255).astype(np.uint8).tobytes()


class Fer(Maille):
    """Grilles et garde-corps : position, normale, uv, comme la grille du jardin de la place (pas de couleur de sommet, le ton est dans la feuille)."""
    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'uv': 2})

    def pan(self, a, b, z0, z1, bande, n, u0=0.0, dos=False):
        y0, h, p = FER[bande]; L = math.dist(a, b); P = [(*a, z0), (*b, z0), (*b, z1), (*a, z1)]; U = [(u / p, v / H_FER) for u, v in ((u0, y0 + h), (u0 + L, y0 + h), (u0 + L, y0), (u0, y0))]
        for s in (1, -1) if dos else (1,): self.face(P, (n[0] * s, n[1] * s, 0), uv=U)

    def cloture(self, a, b, z0, z1, n, u0=0.0, dos=False):
        self.pan(a, b, z0, z1 - FER_TETE, 'corps', n, u0, dos); self.pan(a, b, z1 - FER_TETE, z1, 'tete', n, u0, dos)


# ------------------------------------------------------------------ modèles
def lanterne(m, loin=False):
    """Lanterne pendue dans l'axe de chaque arcade : tige, couronne, cage de verre à six pans plus étroite en bas ; l'origine est à la clef de l'arc."""
    v, n = (238, 226, 186), (52, 46, 36)
    if loin: m.prisme(0, 0, 0.12, 0.19, -1.45, -0.95, 4, v); m.prisme(0, 0, 0.2, 0.0, -0.95, -0.7, 4, n); return
    m.prisme(0, 0, 0.012, 0.012, -0.75, 0.02, 3, n); m.prisme(0, 0, 0.11, 0.18, -1.45, -0.98, 6, v); m.prisme(0, 0, 0.21, 0.19, -0.98, -0.93, 6, n); m.prisme(0, 0, 0.19, 0.03, -0.93, -0.72, 6, n)
    for i in range(6): a = math.pi * i / 3; x, y, X, Y = 0.112 * math.cos(a), 0.112 * math.sin(a), 0.184 * math.cos(a), 0.184 * math.sin(a); e = (-math.sin(a) * 0.012, math.cos(a) * 0.012); m.plan([(x - e[0], y - e[1], -1.45), (x + e[0], y + e[1], -1.45), (X + e[0], Y + e[1], -0.98), (X - e[0], Y - e[1], -0.98)], n, (math.cos(a), math.sin(a), 0))


class Rivoli:
    def __init__(self, nom, fiche, d):
        self.nom, self.fiche, self.st = nom, fiche, fiche['paquet']['style']; self.rl = RepereLieu(*self.st['repere']); self.d = self.rl.releve(d); self.ouest = nom == 'rivoli'; AR.preparer(nom); FE.BANDES, FE.H_AT = VERDURE, H_VERDURE
        self.O = SL.Occulteurs(); self.P, self.L = RU.Rue(self.O), RU.Rue(self.O); self.F, self.LF = (ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4) for _ in range(2)); self.G, self.LG, self.fer, self.Lfer = FE.Feuillage(), FE.Feuillage(), Fer(), Fer()
        self.velos = []; self.solides, self.ombres, self.aretes, self.traits, self.dalles, self.arbres, self.arbres_loin, self.lampes = [], [], [], [], [], [], [], []; self.arbres_voisin = []; self.cadre = CADRES[nom]; self.y0, self.y1 = self.cadre[2:]; self.GR = self.P.commerces = GR.Galerie(nom, self.P, self.F, self.O, self.solide, {'manege', 'pyramides'} if not self.ouest else set()); self.BO = self.GR.BO
        if self.ouest:                                                         # T692 : la porte de `vendome`, lue dans sa fiche, dans le repère d'ici
            import fiches
            v = fiches.fiches()['vendome']; q = v['catalogue']; p = self.rl.lieu(q['x'], q['y']); e = self.rl.lieu(q['x'] + q['nx'], q['y'] + q['ny']); n = (e[0] - p[0], e[1] - p[1]); e = self.rl.lieu(q['x'] + q['ny'], q['y'] - q['nx']); st = v['paquet']['style']; b = st['aire'][0]; dec = ((b[1] + b[3]) / 2 + 1.0) * math.sin(math.radians(b[4]))     # sa première boîte est tournée : ses bords à la porte
            self.vd = dict(cat=q, p=p, n=n, t=(e[0] - p[0], e[1] - p[1]), debut=st['cadre'][2], aire=st['aire'][0][1], bords=(b[0] + dec, b[2] + dec - 0.02), bar=st['barriere'])

    def solide(self, x, y, hw, hh, tag, z, ca=None, sa=None): self.solides.append(dict(x=x, y=y, hw=hw, hh=hh, tag=tag, z=z, **({} if ca is None else dict(ca=ca, sa=sa))))

    def cloison(self, a, b, e, tag, z): L = math.dist(a, b); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, e, tag, z, (b[0] - a[0]) / L, (b[1] - a[1]) / L)

    # --------------------------------------------------------------- façades
    def ilot(self, P, a, b, ga, gb, graine, relief=lambda p: 2, cotes=(1, 1)):
        """Un îlot ordinaire : front d'arcades sur la rue, un côté sur chaque rue de traverse. Castiglione, seule, a ses arcades des deux côtés."""
        A, B, C, D = (-36, a + ga), (0, a), (0, b), (-36, b + gb); arc = [1] + [0] * (ga > 4) + [2] * (gb > 4); q = RU.chaine([A, B, C, D], arc); P.masse(-0.6, a + 0.4, -36, b - 0.4 + min(0, gb), 17.6)
        if P is self.P: q[1].rangs = self.GR.rangs[graine // 3]
        P.front(q[1], relief, graine)
        for i, F, oui in ((0, q[0], cotes[0]), (2, q[2], cotes[1])):
            if F.arc: P.front(F, relief if oui else (lambda p: 0), graine + 1)
            elif oui: P.cote(F, 1, i == 0)
        return q

    def facades(self):
        P, L = self.P, self.L
        for g, (a, b, ga, gb) in enumerate(ILOTS[self.nom]):
            if not self.ouest and g == 2:                                    # place des Pyramides : deux îlots dont les arcades tournent
                q = RU.chaine([(-36, a), (0, a), (0, b), (-22.9, b), (-22.9, 217.2), (-36, 217.2)], (1, 2, 3)); P.masse(-0.6, a + 0.4, -36, b - 0.6, 17.6); P.masse(-23.5, b - 0.6, -36, 217, 17.6); q[1].rangs = self.GR.rangs[g]; q[2].rangs = [['manege', 'manege']] * 5 + [['manege']]; q[3].rangs = [['p-noir']] + [['pyramides']] * 3; P.cote(q[0], 1, True); [P.front(f, graine=g + i) for i, f in enumerate(q[1:4])]; P.cote(q[4], 1, False)
            elif not self.ouest and g == 3:
                q = RU.chaine([(-36, 229.8), (-22.9, 229.8), (-22.9, a), (0, a), (0, b), (-36, b)], (1, 2, 3)); P.masse(-0.6, a + 0.6, -36, b - 0.4, 17.6); P.masse(-23.5, 230.2, -36, a + 0.6, 17.6); q[1].rangs = [['h']] * 4; q[2].rangs = [['h']] * 2 + [['H', 'regalia']] + [['h']] * 3; q[3].rangs = self.GR.rangs[g]; P.cote(q[0], 1, True); [P.front(f, graine=g + i) for i, f in enumerate(q[1:4])]; P.cote(q[4], 1, False); self.regalia = q[2], q[3]
            else: self.ilot(P, a, b, ga, gb, 3 * g + 1)
        # bouts des rues de traverse
        rues = [(-428.6, -419.8), (-357.6, -347.8), (-279.4, -267.3), (-174.9, -152.5), (-9.6, 0.4)] if self.ouest else [(-9.6, 0.4), (55.0, 65.5), (156.0, 168.0), (217.2, 229.8), (350.1, 372.3), (470.6, 491.5)]
        for a, b in rues:                                                    # deux enfilades se prolongent jusqu'aux îlots du lointain
            if self.ouest and (a, b) == CASTIGLIONE: self.castiglione(a, b, PROFONDES[a, b])
            elif (a, b) == SAINT_ROCH: ROCH.SaintRoch(P, self.rl).poser(a, b, self.F.plan, SR.ENROBE, TROTTOIR)
            else: P.fond_de_rue(RU.Pan((-36.2, a - 0.3), (-36.2, b + 0.3)))
        if self.ouest:
            # mur de la terrasse des Feuillants au coin de la place, au devant de celui du lointain
            for T in RU.chaine([(52.0, -446.2), (30.0, -446.2), (30.0, -480.5)]):
                n = round(T.L / 4); w = T.L / n; [P.pan(T, i * w, 0, i * w + w, 4.2, 0, 'nu') for i in range(n)]; P.lame(T, 0, T.L, 4.2, 0.12, 4.55, 0.12, 'nu', (0, 0, 1, 0.1)); P.plat(T, 0, T.L, -0.5, 0.12, 4.55, 1, 'nu')
            q = RU.chaine([(-36, -469.2), (0, -469.2), (0, -430.2), (-36, -430.2)]); P.masse(-0.6, -468.8, -36, -430.6, 17.3); [P.hotel(f, i < 2) for i, f in enumerate(q)]; self.F.plan([(-0.5, -481, 0.004), (-0.5, -430.5, 0.004), (-80, -430.5, 0.004), (-80, -481, 0.004)], SR.ENROBE, (0, 0, 1)); self.F.plan([(-37, -430.5, 0.004), (-37, -415, 0.004), (-80, -415, 0.004), (-80, -430.5, 0.004)], SR.ENROBE, (0, 0, 1)); P.fond_de_rue(RU.Pan((-36.2, -480), (-36.2, -468)))
            # suite de la rue, vue de la porte : le premier îlot en volume sur ses premières travées, puis les façades à plat jusqu'aux guichets
            pres = lambda p: 2 if p[1] < 20 else 0
            for g, (a, b, ga, gb) in enumerate(ILOTS['rohan']): self.ilot(L, a, b, ga, gb, 3 * g + 1, pres, (g == 0, 0))
            self.traverses('rohan'); self.clore(L, 540); self.rue_loin(33.0, 545.0)
        else:
            self.palais(); [self.solide(-23.0, y, 0.7, 0.6, 'zone-pilier', RU.ZC) for y in (202.4, 245.9)]; q = RU.chaine([(-36, 491.5), (0, 491.5), (0, 545)], (1,)); P.masse(-0.6, 492, -36, 545, 17.6); P.cote(q[0], 1, True); P.front(q[1], lambda p: 2 if p[1] < 512 else 0, 2); self.suite()
            pres = lambda p: 2 if p[1] > -27 else 0
            for g, (a, b, ga, gb) in enumerate(ILOTS['rivoli']): self.ilot(L, a, b, ga, gb, 3 * g + 1, pres, (0, g == 3))
            self.traverses('rivoli'); self.clore(L, -440); self.rue_loin(-440.0, -3.0)
        self.balcons = [(self.fer, *b) for b in P.balcons] + [(self.Lfer, *b) for b in L.balcons]
        for G, F, d, z, h in self.balcons: a, b = F.P(F.s(0, d), 0, d)[:2], F.P(F.s(F.L, d), 0, d)[:2]; G.pan(a, b, z, z + h, 'balcon', F.n, dos=True)

    def castiglione(self, a, b, g):
        """T692 : la rue de Castiglione monte jusqu'à la porte de `vendome`. Sa chaussée s'arrête où le sol de `vendome` commence (le début de son
        cadre, en travers de son axe). Les deux relevés ne s'accordent qu'à un mètre près : le rang ouest d'ici avance sur celui de `vendome` et file
        un mètre passé la porte, devant lui ; le rang est recule et s'arrête au début du sien. Un retour de pierre ferme chaque décrochement, un
        solide tient le marcheur de `vendome` hors du mètre caché derrière le rang ouest."""
        p, (nx, ny), (tx, ty), d0 = self.vd['p'], self.vd['n'], self.vd['t'], self.vd['debut']; t = lambda y0, d: ((36.0 + p[0] + nx * d) * nx - (y0 - p[1] - ny * d) * ny) / (g * ny - nx)
        bout = lambda y0, d: (-36.0 - t(y0, d), y0 + g * t(y0, d)); G = lambda d, l: (p[0] + nx * d + tx * l, p[1] + ny * d + ty * l); lat = lambda q: (q[0] - p[0]) * tx + (q[1] - p[1]) * ty; o, e = self.vd['bords']
        self.P.rue_profonde(a, b, g, -36.0, bout(a, PASSE)[0], bout(b, PASSE)[0]); self.F.plan([(-36, a, 0.0), (-36, b, 0.0), (*bout(b, d0), 0.0), (*bout(a, d0), 0.0)], SR.ENROBE, (0, 0, 1))
        for F in (RU.Pan(bout(a, PASSE), G(PASSE, o - 1.6)), RU.Pan(G(d0, e), bout(b, d0))): self.P.lame(F, 0, F.L, 0, 0, RU.ZH, 0, 'nu')
        O, E = [lat(q) for q in ((0.0, a - 5.2), (-36.0, a), bout(a, PASSE))], [lat(q) for q in ((0.0, b - 5.0), (-36.0, b), bout(b, PASSE))]; m = (lat(bout(a, PASSE)) + o - 0.4) / 2
        self.cloison(G(self.vd['aire'] - 0.5, m), G(PASSE, m), lat(bout(a, PASSE)) - m, 'zone-pilier', RU.ZC); self.vd.update(a=a, b=b, g=g, bout=bout, lame=lat(bout(a, PASSE)) + 0.3)
        print('castiglione : rang ouest de %.2f à %.2f m du milieu de la porte (`vendome` %.2f), rang est de %.2f à %.2f (`vendome` %.2f)' % (min(O), max(O), o, min(E), max(E), e))

    def vers_vendome(self):
        """Deux boîtes du jeu. La rue, de la rue de Rivoli au début du sol de `vendome`, le long des deux rangs d'ici (0,2 m : entre deux piles,
        l'arrêt reste à moins de 1,2 m d'une pile ; les galeries de cette rue ne sont pas ouvertes). Puis le goulet, tourné comme la porte, jusqu'à
        0,9 m passé elle : à l'est le bord de la première boîte de `vendome` (aucun ressaut), à l'ouest le rang d'ici, qui avance."""
        a, b, g, bout, d0, p = (self.vd[k] for k in ('a', 'b', 'g', 'bout', 'debut', 'p')); k = math.hypot(1, g); u, w = (-1 / k, g / k), (g / k, 1 / k); s = lambda q: q[0] * u[0] + q[1] * u[1]; l = lambda q: q[0] * w[0] + q[1] * w[1]
        def boite(O, u, w, s0, s1, l0, l1):
            c = (O[0] + u[0] * (s0 + s1) / 2 + w[0] * (l0 + l1) / 2, O[1] + u[1] * (s0 + s1) / 2 + w[1] * (l0 + l1) / 2); x, y = self.rl.jeu(*c); e = self.rl.jeu(c[0] + u[0], c[1] + u[1])
            return [round(x, 3), round(y, 3), round((l1 - l0) / 2, 3), round((s1 - s0) / 2, 3), round(-math.degrees(math.atan2(e[0] - x, e[1] - y)), 2)]
        rue = boite((0, 0), u, w, s((-2.6, a)), min(s(bout(a, d0)), s(bout(b, d0))) - 0.2, l((-36.0, a)) + 0.2, min(l(q) for q in ((0.0, b - 5.0), (-36.0, b), bout(b, d0))) - 0.2)
        return [rue, boite(p, self.vd['n'], self.vd['t'], d0 - 3.5, 0.9, self.vd['lame'], self.vd['bords'][1])]

    def loin_vendome(self, mailles, textures, mats):
        """La rue, la place et la colonne porte fermée : les triangles du paquet de `vendome` que l'on voit de la rue de Castiglione et de son débouché
        (`vue_lointaine.py`), que `vendome` remplace. Bâtir `vendome` d'abord."""
        q = self.vd['cat']; n = (q['nx'], q['ny']); cap = math.degrees(math.atan2(n[1], n[0])); P = lambda d, l: (q['x'] + n[0] * d + n[1] * l, q['y'] + n[1] * d - n[0] * l)
        poses = [(*P(d, l), cap + s, 12) for d, L, S in ((0.8, (-9, 0, 9), (-10, 0, 10)), (-9, (-9, 0, 9), (-8, 0, 8)), (-28, (-9, 0, 9), (-6, 0, 6)), (-48, (-9, 0, 9), (-5, 0, 5)), (-62, (-13, 0, 13), (-4, 0, 4))) for l in L for s in S]
        print('loin-vendome : %d triangles' % VL.poser(mailles, textures, mats, 'vendome', 'loin-vendome', poses, k=4, sans=('vendome-peinture',), sol=(300.0, 600.0), k_sol=4, modeles=[('colonne-loin', 'i-colonne')], en='z-mur', entiers=('colonne-loin', 'vendome-colonne')))

    def traverses(self, nom):
        """Dans l'image de l'autre lieu, chaque rue de traverse est bouchée d'une façade plate au ras des fronts : vue en enfilade, elle montrait le ciel en fente blanche (T506)."""
        I = ILOTS[nom]
        for (_, a, _, _), (b, *_) in zip(I, I[1:]): self.L.fond_de_rue(RU.Pan((-1.5, a - 0.3), (-1.5, b + 0.3)))

    def suite(self):
        """La rue après le lieu, derrière sa dernière barrière (T506 : le sol y manquait) : chaussée, trottoirs, les deux fronts à plat, une façade au bout."""
        P, a, b = self.P, 510.6, 800.0; Y = [a, 545.0, 600.0, 700.0, b]
        for x0, x1, h, c in ((-37, BORD_N, SLAB_H, TROTTOIR), (BORD_N, BORD_S, 0.0, SR.ENROBE), (BORD_S, 22.4, SLAB_H, TROTTOIR)):
            for p, q in zip(Y, Y[1:]): self.F.plan([(x0, p, h), (x1, p, h), (x1, q, h), (x0, q, h)], c, (0, 0, 1))
        for x, s in ((BORD_N, 1), (BORD_S, -1)): self.F.plan([(x, a, 0), (x, b, 0), (x, b, SLAB_H), (x, a, SLAB_H)], GRANIT, (s, 0, 0))
        N, S = RU.Pan((0, 545.0), (0, b)), RU.Pan((22.0, b), (22.0, 545.0)); n = round(N.L / 7.2); w = N.L / n
        for i in range(n):
            s = i * w; [P.lame(N, s + w / 2 * k, s + w / 2 * (k + 1), 0, 0, RU.ZC, 0, 'arc') for k in (0, 1)]; P.lame(N, s, s + w, RU.ZC, 0, RU.ZE, 0, 'console'); [P.lame(N, s + w / 2 * k, s + w / 2 * (k + 1), RU.ZE, 0, RU.ZH, 0, 'etage') for k in (0, 1)]; P.comble(N, s, s + w, simple=True)
            P.lame(S, s, s + w, 0, 0, 17.2, 0, 'aile'); P.lame(S, s, s + w, 17.0, -0.5, 21.0, -3.6, 'ardoise')
        self.clore(P, b)

    def clore(self, L, y):
        """Ce qui ferme la perspective au bout de la rue : une façade claire en travers."""
        F = RU.Pan((22, y), (0, y)) if y > 0 else RU.Pan((0, y), (22, y)); [L.pan(F, i * 3.67, 0, (i + 1) * 3.67, RU.ZC, 0, 'vitrine') for i in range(6)]; [L.croisees(F, i * 3.67, (i + 1) * 3.67, 'etage', ()) for i in range(6)]; [L.comble(F, i * 3.67, (i + 1) * 3.67, simple=True) for i in range(6)]

    def rue_loin(self, a, b):
        """Sol de l'autre moitié de la rue, vu de la porte : chaussée, trottoirs, sable du jardin, la clôture et les séparateurs d'un trait."""
        for x0, x1, h, c in ((-24, BORD_N, SLAB_H, TROTTOIR), (BORD_N, BORD_S, 0.0, SR.ENROBE), (BORD_S, 20.9, SLAB_H, TROTTOIR), (20.9, 38.5, SLAB_H, TERRE)):
            for i in range(6): p, q = (a + (b - a) * k / 6 for k in (i, i + 1)); self.LF.plan([(x0, p, h), (x1, p, h), (x1, q, h), (x0, q, h)], c, (0, 0, 1))
        for x in (7.12, 13.44): self.LF.plan([(x - 0.15, a, 0.05), (x + 0.15, a, 0.05), (x + 0.15, b, 0.05), (x - 0.15, b, 0.05)], GRANIT, (0, 0, 1))
        if self.ouest: b = 203.0
        # le jardin de l'autre lieu (T506) : sans lui, un vide pâle, puis tous les arbres d'un coup ; arbres en images près de la porte, repliés avec lui
        self.LG.bande((FOND_S - 0.2, a), (FOND_S - 0.2, b), 0, 9.5, 'lisiere', [0.55, 0.58, 0.46], (-1, 0, 0)); self.LG.bande((33.6, a), (33.6, b), 0, 1.5, 'haie', [0.72, 0.74, 0.58], (-1, 0, 0)); self.fond_vert(self.LF, FOND_S, a, b)
        for i in range(24): y = a + 4 + 8.3 * i if self.ouest else b - 4 - 8.3 * i; h = math.sin(i * 7.7) * 0.5 + 0.5; self.arbres_voisin += [28.0 + 1.5 * h, 0.0, -y, h * 6.283, 0.8 + 0.2 * h]
        self.LF.plan([(20.9, a, 0), (20.9, b, 0), (20.9, b, 0.8), (20.9, a, 0.8)], PIERRE, (-1, 0, 0)); self.Lfer.cloture((GRILLE, a), (GRILLE, b), 0.72, 3.0, (-1, 0))

    def fond_vert(self, F, x, a, b, h=6.5):
        """Ce qu'on voit entre les feuilles d'une lisière : du feuillage sombre, pas des points de ciel (T506)."""
        F.plan([(x, a, 0), (x, b, 0), (x, b, h), (x, a, h)], (46, 56, 32), (-1, 0, 0))

    def palais(self):
        """Le Louvre sur la rue : pavillon de Marsan au coin du jardin, aile de Rivoli, pavillon et guichets de Rohan, puis l'aile qui continue."""
        P = self.P; g0, g1 = 455.8, 512.0; q = RU.chaine([(22.0, 545), (22.0, g1), (21.4, g1), (21.4, g0), (22.0, g0), (22.0, 263.0), (21.6, 263.0), (21.6, 242.2), (50.0, 242.2)])
        P.masse(22.6, 262, 40, 545, 17.2); P.masse(22.2, 242.8, 50, 262.6, 32.0); P.masse(22.0, 456, 40, 511, 24.0)
        garnies = lambda p: p[1] > 370; P.aile_rivoli(q[0], lambda p: p[1] < 520, garnies=garnies); P.aile_rivoli(q[4], garnies=garnies); [P.lame(q[i], 0, q[i].L, 0, 0, 17.2, 0, 'nu', (0, 0, 0.15, 1)) for i in (1, 3, 5)]
        self.passages = []
        for u, r in PASSAGES:                                                 # le milieu de chaque passage au nu de la rue, d'après le repère du Louvre
            a, b = (self.rl.lieu(*LOUVRE.jeu(u, v)) for v in (BOUT_LOUVRE - 3.2, BOUT_LOUVRE + 4)); k = (21.4 - a[0]) / (b[0] - a[0]); self.passages.append((a[1] + (b[1] - a[1]) * k, r + 0.12, a))
        G = q[2]; S = sorted((g1 - y, r) for y, r, _ in self.passages); bout = {round(g1 - y, 3): a for y, _, a in self.passages}
        def fond(s):
            m = min(bout, key=lambda k: abs(k - s)); return bout[m][0] + 0.25, bout[m][1] - (s - m)
        P.guichets(G, S, fond, 6.6, 10.0, 4.2, 'rohan'); P.aile_rivoli(RU.Pan((21.4, g1), (21.4, g0)), case='rohan', bas=10.0, garnies=lambda p: True, comble=False)
        for a, b in ((g1, g1 - 11), (g0 + 11, g0)): F = RU.Pan((21.2, a), (21.2, b)); P.pan(F, 0, 17.2, F.L, 21.8, 0, 'rohan', (0, 0.66, 1, 0.94)); P.lame(F, 0, F.L, 21.4, 0.4, 21.8, 0.4, 'rohan', (0, 0.92, 1, 0.94)); [P.lame(F, 0.3, F.L - 0.3, za, da, zb, db, 'ardoise') for za, da, zb, db in ((21.8, -0.3, 25.6, -1.4), (25.6, -1.4, 28.6, -3.2))]; [P.flanc(F, s, 0, -7, 17.2, 21.8, k, 'nu') for s, k in ((0, -1), (F.L, 1))]; [P.flanc(F, s, -0.6, -6, 21.8, 28.0, k, 'ardoise') for s, k in ((0.5, -1), (F.L - 0.5, 1))]
        M = RU.chaine([(21.6, 263.0), (21.6, 242.2), (50.0, 242.2)]); [P.aile_rivoli(f, comble=False) for f in M]; [P.marsan(f, case='aile') for f in M]; E = RU.Pan((40, 263.0), (21.6, 263.0)); P.pan(E, 0, 17.2, E.L, 24.2, 0, 'nu'); [P.lame(E, 0, E.L, za, da, zb, db, 'ardoise') for za, da, zb, db in ((24.1, -0.5, 28.3, -1.5), (28.3, -1.5, 32.8, -3.1))]
        for x, y in ((24.6, 246.0), (24.6, 259.2), (46.0, 246.0)): F = RU.Pan((x - 1.0, y + 1.6), (x - 1.0, y - 1.6)); [P.bloc(F, 0, 3.2, -2.2, 0, 27.0, 38.2, 'porte', dos=True)]; P.bloc(F, -0.25, 3.45, -2.45, 0.25, 38.2, 38.9, 'nu', (0, 0, 1, 0.2), dos=True)

    # --------------------------------------------------------------- plan du sol
    def border(self, pts, dehors):
        """Bordures le long d'une ligne ; `dehors` : un point du côté de la chaussée."""
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 0.15 or max(a[1], b[1]) < self.y0 or min(a[1], b[1]) > self.y1: continue
            n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); n = n if (dehors[0] - a[0]) * n[0] + (dehors[1] - a[1]) * n[1] > 0 else (-n[0], -n[1]); self.aretes.append((*a, *b, *n))

    def dalle(self, poly, bords=()): self.dalles.append(poly); [self.border(p, d) for p, d in bords]

    def plan(self):
        N, Z = BORD_N, -37.0
        def nord(a, b, ga=0.0, gb=0.0, r=0.8):                               # trottoir d'un îlot : son emprise et un mètre et demi autour
            c = [(N - r, a), (N - 0.25, a + 0.25), (N, a + r)]; e = [(N, b - r), (N - 0.25, b - 0.25), (N - r, b)]; self.dalle([(Z, a + ga)] + c + e + [(Z, b + gb)], [([(Z, a + ga)] + c, (N + 9, a - 9)), ([c[-1], e[0]], (N + 9, a)), (e + [(Z, b + gb)], (N + 9, b + 9))])
        if self.ouest:
            for q in ((-421.6, -355.4), (-349.7, -277.4), (-269.7, -177.6, 0, 5.2), (-159.4, -7.9, 5.0)): nord(*q)
            nord(-1.2, 58.4)
            b = [(-37, -469.8 - 0.9), (1.5, -470.7), (4.0, -470.7), (6.3, -469.6), (7.3, -468.0), (7.4, -462.0), (6.9, -458.0), (4.6, -440.0), (2.9, -428.2), (2.2, -426.2), (0.6, -425.4), (-3.0, -425.4), (-6.4, -427.0), (-8.7, -428.3), (-37, -428.3)]; self.dalle(b, [(b, (30, -450))])
            b = [(-37, -477.0), (12.8, -477.0), (15.4, -477.8), (17.4, -479.4), (18.4, -481.0)]; self.dalle(b + [(-37, -481)], [(b, (12, -470))])
            b = [(27.6, -481.0), (27.4, -470.0), (26.8, -456.0), (25.6, -449.0), (22.5, -439.6), (19.6, -430.4), (18.2, -425.0), (BORD_S, -420.0), (BORD_S, 36.0)]; self.dalle(b + [(39, 36), (39, -481)], [(b, (10, -300))])
            self.cloture = [(29.9, -455.6), (21.4, -424.0), (GRILLE, -420.5), (GRILLE, 36.0)]
        else:
            for q in ((-1.2, 58.4, 0, -1.6), (64.7, 158.2, -1.0, -0.4)): nord(*q)
            nord(-60.0, -7.9); b = [(Z, 165.7), (N - 0.8, 165.7), (N, 166.5), (N, 203.0), (0.2, 203.9), (-22.0, 203.9), (-22.0, 217.6), (-22.8, 218.4), (Z, 218.4)]; self.dalle(b, [(b, (10, 212))])
            b = [(Z, 228.6), (-22.8, 228.6), (-22.0, 229.4), (-22.0, 243.9), (0.2, 243.9), (N, 244.8), (N, 354.6), (N - 0.8, 355.3), (Z, 355.3)]; self.dalle(b, [(b, (10, 235))])
            nord(367.2, 473.8, 0, -1.2); nord(490.2, 560)
            b = [(BORD_S, -6.0), (BORD_S, 207.5), (18.4, 212.0), (21.0, 215.0), (24.5, 216.0), (39, 216.2)]; self.dalle(b + [(39, -6)], [(b, (10, 226))])
            c = [(39, 232.0), (24.0, 234.0), (19.4, 235.4), (17.6, 238.0), (BORD_S, 243.0)]; y = 243.0; P = sorted(self.passages)
            for i, (yp, r, a) in enumerate(P + [(None, 0, None)]):               # du coin du pavillon au premier passage, puis d'un passage à l'autre
                fin = [(BORD_S, 512)] if yp is None else [(BORD_S, yp - r - 2.0), (18.6, yp - r - 0.5), (21.4, yp - r + 0.1), (a[0] + 0.6, a[1] - r + 0.1)]
                self.dalle(c + fin + ([(39, 512)] if yp is None else []) + ([(39, 242)] if i == 0 else []) if i else c + fin + [(a[0] + 0.6, 242.0), (39, 242.0)], [(c, (10, y)), (c[-1:] + fin, (10, (yp or 540)))])
                if yp is not None: c = [(a[0] + 0.6, a[1] + r - 0.1), (21.4, yp + r - 0.1), (18.6, yp + r + 0.5), (BORD_S, yp + r + 2.0)]; y = yp
            self.cloture = [(GRILLE, -6.0), (GRILLE, 202.6), (38.0, 202.9)]
            c = [(0.2 + 2.6 * math.cos(math.pi * k / 6), 223.4 + 2.6 * math.sin(math.pi * k / 6)) for k in range(-3, 4)] + [(-10.2 - 2.6 * math.cos(math.pi * k / 6) * 0.6, 223.4 - 2.6 * math.sin(math.pi * k / 6)) for k in range(-3, 4)]; c = [(x, min(226.0, max(220.8, v))) for x, v in c]; self.dalle(c); [self.border([p, q], (2 * p[0] + 2 * q[0] - 3 * -5.0, 2 * p[1] + 2 * q[1] - 3 * 223.4)) for p, q in zip(c, c[1:] + c[:1])]
        for y in REFUGES[self.nom] + ([] if self.ouest else [458.4]):
            c = [(13.1 + math.cos(math.pi * k / 5), y + 4.0 + math.sin(math.pi * k / 5)) for k in range(6)] + [(13.1 - math.cos(math.pi * k / 5), y - 4.0 - math.sin(math.pi * k / 5)) for k in range(6)]; self.dalle(c); [self.border([p, q], (13.1 + (p[0] - 13.1) * 9, y + ((p[1] + q[1]) / 2 - y) * 3)) for p, q in zip(c, c[1:] + c[:1])]

    def separateurs(self):
        """Longues bordurettes de granit entre la voie des bus et les deux pistes cyclables (tronçons du relevé), et leurs balises."""
        T = {7.12: [], 13.44: []}
        for e in self.d['ville']['bordures']:
            for a, b in zip(e['l'], e['l'][1:]):
                m = (a[0] + b[0]) / 2
                for x in T:
                    if abs(a[1] - b[1]) > 4.5 and abs(m - x) < 0.4: T[x].append((min(a[1], b[1]), max(a[1], b[1])))
        for x, S in T.items():
            fin = -1e9
            for a, b in sorted(S):
                if a < fin - 1: continue
                fin = b
                if b > self.y0 and a < self.y1: self.F.bloc(x - 0.15, a, x + 0.15, b, 0, 0.1, GRANIT, 'hoe'); [self.F.bloc(x - 0.15, v, x + 0.15, v + 0.01, 0, 0.1, GRANIT, 'sn') for v in (a, b)]

    def peinture(self):
        """Axes en pointillé des deux pistes, passages piétons du relevé, vélos au sol."""
        a0, b0 = (-418.0, 30.0) if self.ouest else (0.0, 455.0); Y = sorted({round((e['l'][0][1] + e['l'][-1][1]) / 2, 1) for e in self.d['passages'] if all(-1 < p[0] < 18 for p in e['l'])}); Y = [y for i, y in enumerate(Y) if i == 0 or y - Y[i - 1] > 6]; loin = lambda y: all(abs(y - p) > 5.5 for p in Y) and (self.ouest or not 205 < y < 240)
        for y in Y:
            if y < -440: continue
            for a, b in ((1.3, 6.8), (7.5, 12.0 if y in Y and any(abs(y - r) < 9 for r in REFUGES[self.nom]) else 13.1), (14.3, 17.2)): self.traits.append(((a, y), (b, y), 1.9, True))
        for x in (10.3, 15.55):
            for y in np.arange(a0, b0, 4.5):
                if loin(y): self.traits.append(((x, y), (x, y + 1.5), 0.06, False))
        for k, y in enumerate(np.arange(a0 + 22, b0, 47.0)):
            if not loin(y): continue
            for x, s in ((8.9, 1), (11.8, -1), (14.6, 1), (16.5, -1)): self.velo(x, float(y) + 6 * s, s)
            self.traits += [((2.4, y + 14), (2.4, y + 17), 0.09, False), ((5.4, y + 14), (5.4, y + 17), 0.09, False)]

    def velo(self, x, y, s):
        """Vélo peint, dans le sens de sa file, et deux chevrons devant."""
        p = lambda u, v: (x + u * 0.85, y + s * v); R = lambda a, b, d=0.05: self.traits.append((p(*a), p(*b), d, False)); r = 0.3
        for v in (-0.52, 0.52): c = [(v_ * r, v + w * r) for v_, w in ((0, 1), (0.87, 0.5), (0.87, -0.5), (0, -1), (-0.87, -0.5), (-0.87, 0.5))]; [R(c[i], c[(i + 1) % 6], 0.035) for i in range(6)]
        [R(a, b) for a, b in (((0, -0.52), (0, 0.05)), ((0, 0.05), (0.42, 0.34)), ((0.42, 0.34), (0.4, -0.22)), ((0.4, -0.22), (0, -0.52)), ((0, 0.05), (0.52, -0.26)), ((0, 0.52), (0.6, 0.3)))]; [R(a, b, 0.06) for v in (1.5, 1.95) for a, b in (((-0.5, v), (0, v + 0.4)), ((0, v + 0.4), (0.5, v)))]

    def peindre(self):
        Fe = self.Fe = SL.FeuilleLieu(self.cadre, SR.ENROBE, self.st['sol'], self.rl); x, y = Fe.x, Fe.y; D = lambda ps: Fe.part(ps, 2) > 0.5; dalle = D(self.dalles); ch = ~dalle
        nap = lambda m, g: np.asarray(Image.fromarray((np.random.RandomState(g).rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255 - 0.5
        Fe.masque[ch] = (0, 0, 255, 0); Fe.rgb[dalle] = TROTTOIR; Fe.masque[dalle] = (0, 255, 0, 0); s = dalle & (x > -4.7)
        c = np.floor(x / 0.62) * 7.13 + np.floor((y + 0.31 * (np.floor(x / 0.62) % 2)) / 1.0) * 3.71; Fe.rgb *= 1 + (((np.sin(c * 12.9898) * 43758.5453) % 1 - 0.5) * 0.10 * s)[..., None]
        # galerie : carreaux de pierre en damier, posés de biais, bordés d'une bande claire
        gal = np.zeros(x.shape, bool); self.lum = np.zeros(x.shape)
        for F in [f for f in self.fronts if f.arc]:
            u = (x - F.a[0]) * F.t[0] + (y - F.a[1]) * F.t[1]; d = (x - F.a[0]) * F.n[0] + (y - F.a[1]) * F.n[1]; lo = np.minimum(0, F.g(0, -1) * -d) if F.g(0, -1) < 0 else 0; g = (d <= 0.02) & (d > -RU.FOND - 0.1) & (u > lo - 0.05) & (u < F.L + 0.05 + (np.minimum(RU.FOND, -d) if F.g(F.L, -1) > F.L else 0)); gal |= g
            # soleil par les arcades : le rayon remonte à travers le nu et le revers du mur
            sn, st = -(SH[0] * F.n[0] + SH[1] * F.n[1]), -(SH[0] * F.t[0] + SH[1] * F.t[1])
            if sn < 0.05: continue
            e = RU.BOUT; n = max(1, round((F.L - 2 * e) / RU.W)); w = (F.L - 2 * e) / n; v = np.zeros(x.shape, bool); v[g] = True
            for p in (0.0, -RU.PILE):
                t = (p - d) / sn; q = u + st * t; h = t / SH[2]; c_ = np.abs((q - e) % w - w / 2); v &= (t < 0) | ((q > e) & (q < F.L - e) & (c_ < RU.R) & ((h < RU.ZI) | (np.hypot(c_, h - RU.ZI) < RU.R)))
            self.lum = np.maximum(self.lum, v)
        p, q = np.floor((x + y) / 0.72), np.floor((x - y) / 0.72); Fe.rgb[gal] = CARREAU; Fe.rgb[gal & ((p + q) % 2 > 0.5)] *= 0.80; self.gal = gal
        ter = dalle & (x > (GRILLE + 0.3)) & (y < (400 if self.ouest else 202.8)) & ((y > -424) if self.ouest else True)
        if self.ouest: ter |= dalle & (y < -420) & Fe.part([[(31.4, -482), (31.1, -455.4), (21.6, -423.8), (39, -423.8), (39, -482)]], 1).astype(bool)
        Fe.rgb[ter] = TERRE; Fe.masque[ter] = (0, 176, 0, 0)
        # files : bus au nord, larges traces de roues ; pistes plus claires et plus lisses
        droit = ch & (x > BORD_N) & (x < BORD_S) & (y > -418); SR.roues(Fe, droit & (x < 7), x, [4.1]); Fe.rgb[droit & (x > 7.3)] *= 1.045; SR.caniveaux(Fe, self.aretes)
        Fe.rgb *= (1 + 0.02 * nap(9, 1) + 0.05 * nap(28, 3))[..., None]
        im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im)
        for c, h in self.P.masses + self.L.masses:
            bout = [(a + OX * h, b + OY * h) for a, b in c]
            for poly in [c, bout] + [[c[i - 1], c[i], bout[i], bout[i - 1]] for i in range(4)]: dr.polygon([Fe.px(a, b) for a, b in poly], fill=255)
        Fe.ombre = np.asarray(im.filter(ImageFilter.GaussianBlur(1.0)), float) / 255 * 0.62; Fe.ombres_mobilier(self.ombres)
        im = Image.new('L', (Fe.W, Fe.H), 0); dr = ImageDraw.Draw(im); r = np.random.RandomState(502); kx, ky = Fe.W / Fe.LX, Fe.H / Fe.LY
        for X, Y, e in self.troncs:                                           # houppiers : taches de feuilles, trouées de soleil
            for _ in range(46): a, q = 2 * math.pi * r.rand(), 3.6 * e * math.sqrt(r.rand()); h = (4.5 + 5.0 * r.rand()) * e; u, v = Fe.px(X + q * math.cos(a) + OX * h, Y + q * math.sin(a) + OY * h); s = 0.35 + 0.75 * r.rand(); dr.ellipse([u - s * kx, v - s * ky, u + s * kx, v + s * ky], fill=255)
        Fe.ombre = np.maximum(Fe.ombre, np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), float) / 255 * 0.6)
        l = np.asarray(Image.fromarray((self.lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), float) / 255; Fe.ombre = np.where(gal, 0.66 * (1 - l), Fe.ombre)
        Fe.rgb *= np.array([1.10, 1.09, 1.03]); Fe.ombre = np.round(np.clip(Fe.ombre, 0, 1) * 24) / 24; SR.enrobe_grenu_ici(Fe, ch, force=(0.04, 0.018))

    def sol(self):
        m = Maille({'position': 3, 'normal': 3, 'uv': 2}); Fe = self.Fe; x0, x1, y0, y1 = self.cadre; Y = [y0, *[v for v in np.linspace(y0, y1, 5)[1:-1] if abs(v - Fe.pli) > 5], Fe.pli, y1]; Y = sorted(Y)
        for a, b in zip(Y, Y[1:]): Fe.cote = 1 if (a + b) / 2 > Fe.pli else 0; h = MO.TREMIE; trou = [] if self.ouest else [[(h[0], h[1]), (h[2], h[1]), (h[2], h[3]), (h[0], h[3])]]; sol_perce(m, Fe.uv, [x0, x1], ((a, b),), trou)
        for p in self.dalles:
            for k in (0, 1):
                q = couper(couper(couper(p, Fe.pli, k), y0, 1), y1, 0)
                if len(q) > 2: Fe.cote = k; SL.dalles(m, Fe, [q], oreilles)
        Fe.cote = None; return m

    # --------------------------------------------------------------- jardin, mobilier
    def jardin(self):
        """Clôture : muret, grille à lances, piles aux portes ; derrière, la terrasse des Feuillants et ses marronniers (relevé)."""
        F, G, C = self.F, self.G, self.cloture
        for a, b in zip(C, C[1:]):
            L = math.dist(a, b); n = max(1, round(L / 45)); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            for i in range(n):
                p, q = ([a[j] + (b[j] - a[j]) * k / n for j in (0, 1)] for k in (i, i + 1)); R = Repere(F, *p, math.atan2(t[1], t[0])); R.bloc(0, -0.22, L / n, 0.22, 0, 0.62, PIERRE, 'sn'); R.bloc(0, -0.27, L / n, 0.27, 0.62, 0.74, (214, 207, 188), 'hsn'); self.fer.cloture(p, q, 0.72, 3.0, (t[1], -t[0]), (i * L / n) % 4, True)
            self.cloison(a, b, 0.25, 'zone-grille', 3.0); self.ombres += [('b', a[0] + t[0] * L * (k + 0.5) / 40, a[1] + t[1] * L * (k + 0.5) / 40, abs(t[0]) * L / 80 + 0.1, abs(t[1]) * L / 80 + 0.1, 0.72, 0.6) for k in range(40)]; self.ombres += [('b', a[0] + t[0] * L * (k + 0.5) / 40, a[1] + t[1] * L * (k + 0.5) / 40, abs(t[0]) * L / 80 + 0.05, abs(t[1]) * L / 80 + 0.05, 2.9, 0.2) for k in range(40)]
        for y in ((-420.3, -354.2, -171.6) if self.ouest else (70.8, 185.7, 200.0)):
            for s in (-1.9, 1.9): x = GRILLE; F.bloc(x - 0.42, y + s - 0.42, x + 0.42, y + s + 0.42, 0, 3.0, PIERRE); F.bloc(x - 0.52, y + s - 0.52, x + 0.52, y + s + 0.52, 3.0, 3.22, (214, 207, 188)); F.prisme(x, y + s, 0.2, 0.34, 3.22, 3.7, 8, PIERRE); F.prisme(x, y + s, 0.34, 0.1, 3.7, 3.95, 8, PIERRE); self.solide(x, y + s, 0.42, 0.42, 'zone-pile', 3.9)
        fin = 36.0 if self.ouest else 202.0; deb = -466.0 if self.ouest else -6.0; H = lambda x, y: (math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1
        A = sorted({(round(e['p'][0], 1), round(e['p'][1], 1)) for e in self.d['arbres'] if 'p' in e and 23 < e['p'][0] < 33 and deb < e['p'][1] < fin}, key=lambda p: p[1]); self.troncs = []
        for x, y in A:
            if self.ouest and y < -424 and x < 21.4 + (-424 - y) * 0.3 + 3: continue
            h = H(x, y); e = 0.78 + 0.22 * h; self.arbres += [x, SLAB_H, -y, h * 6.283, e]; self.troncs.append((x, y, e))
        for y in np.arange(deb + 2, fin, 7.3): h = H(37, y); self.arbres_loin += [36.0 + 2.0 * h, 0.0, -float(y), h * 6.283, 0.85 + 0.25 * h]
        # T504 : les 60 premiers mètres restent sous le mur du jardin ; de la place, la toile de fond s'y voyait par la tranche
        for a in np.arange(deb - 13, fin, 60.0): b = min(fin, a + 60.0); G.bande((FOND_S - 0.2, float(a)), (FOND_S - 0.2, float(b)), 0, 4.4 if self.ouest and a < deb else 9.5, 'lisiere', [0.55, 0.58, 0.46], (-1, 0, 0), u0=float(a) % 20); G.bande((33.6, float(a)), (33.6, float(b)), 0, 1.5, 'haie', [0.72, 0.74, 0.58], (-1, 0, 0), u0=float(a) % 12); self.fond_vert(F, FOND_S, float(a), float(b), 3.6 if self.ouest and a < deb else 6.5)

    def mobilier(self):
        F = self.F; P = [tuple(e['p']) for e in self.d['lampes'] if 'p' in e and 1.5 < e['p'][0] < 24 and self.y0 + 4 < e['p'][1] < self.y1 - 4]
        for x, y in P:
            if any(abs(y - p[1]) < 2.8 for p in MO.FER) and x > 17 or not self.ouest and y < -2 or self.ouest and y > -2 or not self.ouest and y > 457 and x > 19: continue
            x = min(max(x, 18.2), 19.0) if x > 15 and not (self.ouest and y < -422) else x; self.lampes.append((x, y)); self.solide(x, y, 0.28, 0.28, 'zone-reverbere', 5.6); self.ombres.append(('b', x, y, 0.08, 0.08, 5.2, 0.5))
        for x, y, h, F_ in self.P.piles: self.solide(x, y, h, RU.PILE / 2, 'zone-pilier', RU.ZC, *F_.t)
        [MO.arret(self, *p) for p in MO.ARRETS[self.nom]]; [MO.lettres(self, 4.1, p[1] + 6) for p in MO.ARRETS[self.nom]]; [MO.metro(self, *p) for p in MO.FER if not self.ouest]
        if self.ouest: MO.balustrade(self, 2.3, -468.2, -456.2)
        if self.ouest: MO.velos(self, -4.0, -355.5, 6)     # à la bouche de la rue, dans l'aire : ses vélos se prennent (T504)
        # barrières au bout des rues de traverse
        b = lambda x, y0, y1: RA.barriere(Repere(F, x, 0, math.pi / 2), y0, y1, 0.0)
        for y0, y1 in self.rues:
            if not (self.ouest and y0 < CASTIGLIONE[0] < y1): b(BARRIERES_RUE, y0, y1)
            else: b(BARRIERES_RUE, y0, -179.4); b(BARRIERES_RUE, -156.4, y1)     # T692 : Castiglione est ouverte jusqu'à la porte de `vendome`, ses deux galeries restent fermées
        if not self.ouest:
            x, y = JEANNE
            for a, c, z0, z1, q in ((2.3, 1.45, 0.0, 0.32, (188, 180, 162)), (1.95, 1.12, 0.32, 0.6, PIERRE), (1.8, 0.98, 0.6, 0.85, PIERRE), (1.62, 0.82, 0.85, 2.5, PIERRE), (1.74, 0.94, 2.5, 2.66, PIERRE), (1.86, 1.05, 2.66, 2.86, (214, 207, 188)), (1.66, 0.84, 2.86, 3.0, PIERRE)): F.bloc(x - a, y - c, x + a, y + c, z0 + SLAB_H, z1 + SLAB_H, q)
            for s in (-1, 1): F.bloc(x - 1.2, y + s * 0.84 - 0.02, x + 1.2, y + s * 0.84 + 0.02, 1.2, 2.3, (190, 178, 152), 'sn')
            self.solide(x, y, 2.3, 1.45, 'zone-socle', 5.0); self.ombres.append(('b', x, y, 1.7, 0.7, 5.4, 0.6)); self.ombres.append(('b', x, y, 2.0, 1.1, 3.0, 0.62))
            b(24.95, 203.4, 241.9); b(24.96, 215.0, 235.0); MO.tremie(self); MO.chaines(self, *JEANNE); a, c = self.regalia; MO.drapeaux(self, a, (3.5, 7.2, 10.8, 14.4, 18.0)); MO.fleurs(self, a, [2.4 + 3.6 * k for k in range(6)]); MO.fleurs(self, c, [2.4 + 3.57 * k for k in range(7)])
            for y0, y1 in ((203.6, 217.0), (231.6, 242.0)): F.bloc(38.0, y0, 40.5, y1, 0, 3.4, PIERRE, 'hsn'); MO.pierre(self, (37.98, y1), (37.98, y0), 0.0, 3.4)
            [(F.bloc(37.8, u, 38.6, v, 3.4, 3.7, (214, 207, 188), 'ohbsn'), F.bloc(38.0, u, 38.5, v, 3.7, 4.5, PIERRE, 'ohsn')) for u, v in ((203.4, 217.0), (231.6, 242.2))]; self.G.bande((43.5, 168.0), (43.5, 262.0), 0.0, 9.5, 'lisiere', [0.55, 0.58, 0.46], (-1, 0, 0)); self.fond_vert(F, 43.7, 168.0, 262.0)
            for k in range(6): self.arbres_loin += [40.8 + (k % 2), 0.0, -(205.5 + 6.8 * k), k * 2.1, 0.9 + 0.06 * (k % 3)]

    # --------------------------------------------------------------- aire
    def aires(self):
        """Boîtes [x0, y0, x1, y1(, degrés)] : au nord le fond de la galerie, au sud la clôture ou le palais, une barrière au bout de chaque rue."""
        N, S, Z = -RU.FOND + 0.15, GRILLE - 0.6, BARRIERES_RUE + 0.35; f = lambda y0, y1, x0=N, x1=S: B.append([x0, y0, x1, y1]); B = []
        if self.ouest:
            for a, b, _, _ in ILOTS['rivoli']: f(a, b)
            f(-424.0, 0.0, 0.15); self.rues = [(-477.0, -469.4), (-430.0, -420.0), (-357.4, -348.0), (-279.2, -267.5), (-183.9, -152.6), (-9.4, 0.2)]; [f(a + 0.15, min(b, 0.15) - 0.15, Z, 4) for a, b in self.rues]
            f(-469.0, -424.0, 0.3, 20.35); f(-428.0, -418.0, 0.3, 20.35); f(-477.0, -466.0, 0.3, 28.6); f(-481.3, -452.6, 18.6, 29.35)
            a, b = (29.0, -454.0), (20.75, -423.2); L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); k = 7.0; c = ((a[0] + b[0]) / 2 - t[1] * k, (a[1] + b[1]) / 2 + t[0] * k); B.append([c[0] - k + 0.05, c[1] - L / 2, c[0] + k - 0.05, c[1] + L / 2, -math.degrees(math.atan2(t[0], t[1]))])
        else:
            f(-3.2, 60, 0.15); self.rues = [(-9.4, 0.2), (56.8, 66.3), (156.6, 167.8), (350.3, 372.1), (472.0, 491.3)]; [f(max(a, -3.2) + 0.15, b - 0.15, Z, 4) for a, b in self.rues]
            for a, b, _, _ in ILOTS['rohan']: f(a, b, N, S if b < 240 else 20.8)
            f(50, 203.0, 0.15); f(200, 243, 0.15, 21.4); f(200, 505.0, 0.15, 21.15); f(241.6, 456.4, 0.15, 21.3); f(262.2, 455.5, 0.15, 21.7); f(491.5, 505.0, N, 20.8); f(203.1, 241.9, -22.75, 24.5); f(198.45, 249.85, -27.35, 1.0)
            f(490.3, 493.0, N, 1); f(217.0, 230.0, -28.6, -20.0); self.rues_p = (217.4, 229.6)
            self.louvre = [LOUVRE.boite([u, BOUT_LOUVRE + 3.1, r - 0.02, 5.9]) for u, r in PASSAGES]
        for a, b, _, _ in ILOTS[self.nom]: f(a - 1.2, a + 1.0, N, 1); f(b - 1.0, b + 1.2, N, 1)      # la galerie débouche sur les rues de traverse
        return B

    # --------------------------------------------------------------- écriture
    def garees(self):
        """Livraisons et taxis arrêtés le long de la voie des bus, dans son sens (vers la place), chacun avec de quoi repartir."""
        Y = (-404, -391, -334, -322, -306, -246, -231, -216, -201, -140, -127, -110, -92, -78, -60, -44, -28) if self.ouest else (18, 33, 47, 86, 101, 116, 131, 177, 192, 262, 278, 294, 309, 325, 386, 401, 417, 432, 447)
        return [[2.15, y, -math.pi / 2, i % 2, GARE[(i * 5 + 2) % len(GARE)]] for i, y in enumerate(Y)]

    def rendre(self):
        nom, P, L, F, rl = self.nom, self.P, self.L, self.F, self.rl; self.facades(); self.fronts = P.fronts + L.fronts; aire = self.aires(); self.plan(); self.jardin(); self.separateurs(); self.peinture(); self.mobilier()
        if not self.ouest: RA.barriere(Repere(F, -29.0, 0, math.pi / 2), *self.rues_p, 0.0); RA.barriere(Repere(F, 0, 505.45, 0), 0.4, 21.0, 0.0); RA.barriere(Repere(F, 0, 505.45, 0), -4.3, -1.0, 0.0)
        self.peindre(); sol = self.sol(); mailles, textures, mats = SL.rendre_sol(nom, self.Fe, sol, self.aretes, self.traits); mats[0]['sel'] = self.st.get('sel', 1)
        m0 = -215.0 if self.ouest else 225.0
        for base, mat, m, coupe in (('mur', 'z-rue', P.soleil, True), ('mur-dos', 'z-rue-dos', P.dos, self.ouest), ('mur-ombre', 'z-rue-ombre', P.ombre, False)):
            for q, e in zip(('-ouest', '-est'), trancher(m, 'y', m0)) if coupe else (('', m),): mailles.append(dict(nom='%s-%s%s' % (nom, base, q), mat=mat, m=e))
        l = 'loin-rohan' if self.ouest else 'loin-rivoli'; mailles += [dict(nom=l, mat='z-rue', m=L.soleil), dict(nom=l + '-dos', mat='z-rue-dos', m=souder(L.dos, L.ombre)), dict(nom=l + '-fer', mat='z-fer', m=self.Lfer), dict(nom=l + '-verdure', mat='z-ajoure', m=self.LG), dict(nom=l + '-sol', mat='vcFlat', m=self.LF)]
        mailles += [dict(nom=nom + '-grille', mat='z-fer', m=self.fer), dict(nom=nom + '-verdure', mat='z-ajoure', m=self.G)]
        textures += AR.textures() + [dict(nom='atlas', l=1024, h=H_VERDURE, c=0, data=atlas(VERDURE, H_VERDURE), rep=1, aniso=4, srgb=1, type='image/webp'), dict(nom='fer', l=1024, h=H_FER, c=4, data=feuille_fer(), rep=1, aniso=4, srgb=1)]; mats += RU.mats() + [dict(nom='z-ajoure', base='ajoure', tex={'map': 'atlas'}), dict(nom='z-fer', base='grille-fer', tex={'map': 'fer'})]
        a, b, c = self.BO.rendre(nom); mailles += a; textures += b; mats += c
        mailles += [dict(nom=nom + '-pierre', mat='vcFlat', m=F)]
        mailles += [modele('candelabre', 'vcFlat-efface', MO.candelabre), modele('candelabre-loin', 'vcFlat-efface', lambda m: MO.candelabre(m, True)), modele('lanterne', 'vcFlat', lanterne), modele('lanterne-loin', 'vcFlat', lambda m: lanterne(m, True))]
        lan = [v for x, y, _ in P.lanternes + L.lanternes for v in (x, RU.ZI + RU.R, -y, 0.0, 1.0)]
        copies = [dict(nom='i-candelabre', modele='candelabre', mat='vcFlat-efface', niveaux=[['candelabre-loin', 22]], poses=[v for x, y in self.lampes for v in (x, SLAB_H, -y, 0.0, 1.0)]), dict(nom='i-lanterne', modele='lanterne', mat='vcFlat', niveaux=[['lanterne-loin', 14], ['', 95]], poses=lan)]
        if self.arbres: copies += [dict(nom='arbres-pres', modele='arbre', poses=self.arbres), dict(nom='arbres-fond', modele='arbre-loin', poses=self.arbres_loin), dict(nom=l + '-arbres', modele='arbre-loin', poses=self.arbres_voisin)]
        if not self.ouest: mailles += [JE.modele('jeanne', 1), JE.modele('jeanne-loin', 0)]; copies.append(dict(nom='i-jeanne', modele='jeanne', mat='vcMetal', niveaux=[['jeanne-loin', 26]], poses=[JEANNE[0], 3.0 + SLAB_H, -JEANNE[1], 0.0, 1.12]))
        for e in mailles:
            if e.get('modele'): continue
            nu = 'normal' not in e['m'].a                                      # le verre des vitrines n'a pas de normale
            if nu: e['m'].a['normal'] = [0.0] * len(e['m'].a['position'])
            rl.maille(e['m'])
            if nu: e['m'].a.pop('normal')
        for c in copies: c['poses'] = [round(v, 3) for v in rl.poses(c['poses'])]
        M = lambda: ReliefRenvoi(self.O, (1, 1, 1), (2.0, 1.75, 1.45), 0.4); B = M(); RA.barriere(Repere(B, 0, 0.45 if self.ouest else -3.65, 0), -5.6, 20.7, 0.0); rl.maille(B); mailles.append(dict(nom='porte-rohan' if self.ouest else 'porte', mat='vcFlat', m=B))
        if self.ouest: B = M(); p, n, t = (self.vd[k] for k in 'pnt'); RA.barriere(Repere(B, p[0] + n[0] * 1.35, p[1] + n[1] * 1.35, math.atan2(t[1], t[0])), self.vd['lame'] - 0.3, self.vd['bar'][1], 0.0); rl.maille(B); mailles.append(dict(nom='porte-vendome', mat='vcFlat', m=B))     # T692 : du rang ouest d'ici, qui avance, au bord est de la barrière de `vendome`
        potelets = []
        if not self.ouest:                                                     # porte du Louvre : une barrière au bout de chaque passage ; le sol de la cour commence là (T504)
            B = M()
            for u, r in PASSAGES: x, y = LOUVRE.jeu(u, BOUT_LOUVRE - 3.15); RA.barriere(Repere(B, x, y, LOUVRE.a), -r, r, 0.0)
            q = VL.Baies(LOUVRE, BOUT_LOUVRE, [(u, r + 0.3) for u, r in PASSAGES], -1); mailles.append(dict(nom='porte-louvre', mat='vcFlat', m=B)); mailles[0]['m'] = VL.Baies(LOUVRE, BOUT_LOUVRE, PASSAGES, -1).percer(mailles[0]['m'], 16.0, -0.18)
            # les arches (3,2 à 3,9 m) ne laissent pas passer les voitures : un potelet devant chacune le montre (T504)
            B = M(); potelets = [LOUVRE.jeu(u, BOUT_LOUVRE + 2.2) for u, _ in PASSAGES]; e = next(e for e in mailles if e['nom'] == 'rohan-pierre')
            for x, y in potelets: B.prisme(x, y, 0.075, 0.075, SLAB_H, SLAB_H + 0.95, 8, (52, 56, 54)); B.prisme(x, y, 0.1, 0.0, SLAB_H + 0.95, SLAB_H + 1.08, 8, (196, 190, 174))
            e['m'] = souder(e['m'], B)
        mailles = [e for e in mailles if e['m'].tri()]
        for e in mailles:
            e['plans'] = 1; pas = {'position': 256, 'normal': 64, 'uv': 4096, 'color': 256} if e['mat'] != 'vcMetal' else {'position': 256, 'normal': 64, 'color': 256}
            for k, v in e['m'].a.items():
                if k in pas: e['m'].a[k] = (np.round(np.asarray(v) * pas[k]) / pas[k]).tolist()
        if self.ouest: self.loin_vendome(mailles, textures, mats)
        if not self.ouest: VL.par_les_guichets(mailles, textures, mats, 'louvre', 'loin-louvre', q, 8.0, 6.6, (-26, -0.2, 26, 70), 'z-palais-dos', {'vcFlat': (196, 186, 164)}, 5, 30, sans=('louvre-eau', 'louvre-verre', 'louvre-chassis', 'louvre-ossature', 'louvre-jets', 'louvre-haies'), fond=300.0)
        aire = [rl.boite([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2, *b[4:]]) for b in aire] + (self.vers_vendome() if self.ouest else self.louvre); j = rl.jeu; tr = [[[round(v, 2) for v in j(*p)] for p in d] for d in self.dalles]
        vie = {'gens': [], 'garees': [[round(v, 3) for v in j(x, y)] + [round((h + rl.a + math.pi) % (2 * math.pi) - math.pi, 4), *r] for x, y, h, *r in self.garees()], 'mobilier': [], 'pelouses': [], 'velos': [[*(round(v, 2) for v in rl.jeu(x, y)), round(h + rl.a, 2)] for x, y, h in self.velos]}; self.catalogue(aire)
        return {'aire': aire, 'solides': [rl.solide(s) for s in self.solides] + [dict(x=round(x, 2), y=round(y, 2), hw=0.1, hh=0.1, tag='zone-potelet', z=1.1) for x, y in potelets], 'trottoirs': tr}, vie, mailles, textures, mats, {'arcades': len(P.lanternes), 'lampadaires': len(self.lampes), 'arbres': len(self.troncs), 'solides': len(self.solides)}, copies

    def catalogue(self, aire):
        import fiches
        f = os.path.join(fiches.LIEUX, self.nom, 'fiche.json'); d = json.load(open(f, encoding='utf-8')); d['catalogue'].update(aire=aire, voile=VOILE); fiches.ecrire(f, json.dumps(d, ensure_ascii=False, indent=2) + '\n')


def souder(a, b):
    """Les deux maillages en un seul, de même matière."""
    k = a.n()
    for n in a.a: a.a[n] += b.a[n]
    a.idx += [k + i for i in b.idx]; return a


def couper(p, y, haut):
    """Polygone gardé au-dessus (`haut` 1) ou au-dessous de la ligne y."""
    r, f = [], (lambda q: q[1] >= y - 1e-6) if haut else (lambda q: q[1] <= y + 1e-6)
    for a, b in zip(p, p[1:] + p[:1]):
        if f(a): r.append(a)
        if f(a) != f(b): k = (y - a[1]) / (b[1] - a[1]); r.append((a[0] + (b[0] - a[0]) * k, y))
    return net(r)
