"""Place de Clichy (T619) : le sol de la place d'après le relevé et les photos (docs/details-clichy.md), au-dessus de la croisée.
Anneau à trois files autour du terre-plein rond, piste cyclable au bord, enrobé gris usé, trottoirs et îlots de granit gris à
bordure claire, pied du monument assombri, ombres réchauffées, candélabres du terre-plein. Constructeur `clichy`, de ce seul lieu."""
import json, math, os

import numpy as np
from PIL import Image, ImageFilter

import boutiques as BT
import brouillon as B
import croisee as CR
import enseignes_rue as ER
import facades as FC
import plan_lieu as PLN
from mobilier_rue import rue
from zones_outils import trancher

CENTRE = (18.5, 430.0)                            # le monument, dans le repère du lieu
ILOT, FILES, PISTE = 10.2, (13.8, 17.4), 21.0     # rayon du terre-plein, lignes de files, bord intérieur de la piste (m, au plan)
SEUIL = (386.0, 10.0)                             # la rue garde son sol jusqu'à y = 386 m, la place a le sien 10 m plus loin
ENROBE, GRANIT = (0.875, 0.862, 0.835), (0.875, 0.855, 0.81)
BOUT = 9.5                                        # profondeur, depuis le bord du cadre, des immeubles qui ferment les voies
CANDELABRES = [(-6.1, -5.3), (6.1, -5.3), (6.1, 5.3), (-6.1, 5.3)]

# ------------------------------------------------------------------ commerces (T621) : noms de jeu, docs/lieux/commerces.md
ROUGE, BRUN, VERT, NUIT = (176, 30, 34), (110, 72, 48), (40, 76, 58), (28, 30, 44)
# clef : (métier, rang, bois de la devanture, nom, genre des lettres, options de boutiques.B)
E = lambda nom, genre: (nom, genre)                # T661 : le nom d'une enseigne, écrit E('…', ) comme dans les modules communs : `t553-commerces` les lit ainsi
ENSEIGNES = {
    'cy-vauplaine': ('brasserie', 'P', (112, 26, 30), *E('KEPLER', 'plume'), dict(store=ROUGE, bas=0.5, terrasse=(0.75,))),
    # T661 : tables et chaises devant le store du milieu seulement : devant les trois, le lieu passait à 45 915 triangles au pire
    'cy-vauplaine-s': ('brasserie', 'P', (112, 26, 30), *E('KEPLER', 'plume'), dict(store=ROUGE, bas=0.5)),
    'cy-burger': ('grill', 'E', (156, 28, 30), *E('QUIK', 'baton'), dict(bas=0.3)), 'cy-librairie': ('culture', 'E', (36, 62, 52), *E('LIBRAIRIE DE PARIS', 'plume'), {}),
    'cy-recre': ('cafe', 'T', (40, 60, 90), *E('BREAK TIME', 'baton'), {}), 'cy-tempo': ('vide', 'T', (30, 30, 34), *E('ÉPISODE', 'baton'), dict(pieces=())),
    'cy-roxane': ('cafe', 'E', (66, 40, 30), *E('LE CYRANO', 'plume'), dict(store=BRUN)), 'cy-cailloux': ('cafe', 'E', (34, 48, 40), *E('LE PETIT POUCET', 'plume'), dict(store=VERT)),
    'cy-sicile': ('tables', 'E', (150, 40, 34), *E('LITTLE ITALY', 'plume'), dict(store=VERT)), 'cy-rose': ('beaute', 'E', (222, 150, 170), None, 'baton', dict(cadre=(238, 190, 204))),
    'cy-cercle': ('vide', 'T', NUIT, *E('CLUB MONTMARTRE', 'plume'), dict(pieces=(), fond='f-rideau')), 'cy-tabac': ('bazar', 'T', (118, 30, 30), *E('LA HAVANE', 'baton'), {}),
    'cy-mangoustan': ('grill', 'T', (212, 56, 116), *E('PITAYAM', 'baton'), {}), 'cy-donuts': ('beignets', 'T', (232, 108, 40), *E("DINDIN'", 'baton'), {}),
    'cy-cinema': ('vide', 'E', (24, 24, 28), *E('CINÉMA', 'baton'), dict(pieces=(), bas=0.12, fond='f-rideau')),
    # la rue, côté droit en montant
    'cy-futur': ('mode', 'T', (60, 64, 92), *E('PASSÉ SIMPLE', 'baton'), {}), 'cy-comptoir': ('tables', 'T', (92, 44, 36), *E('AU 62', 'plume'), {}), 'cy-toutdememe': ('grill', 'T', (232, 196, 60), *E('ENFIN !', 'baton'), {}),
    'cy-croisillon': ('bazar', 'T', (40, 110, 70), *E('CARROUF EXPRESS', 'baton'), {}), 'cy-troispas': ('mode', 'T', (226, 222, 212), *E('1PAS2PLUS', 'baton'), {}), 'cy-ruche': ('cafe', 'T', (222, 170, 50), *E('HUBSI', 'baton'), {}),
    'cy-verre': ('mode', 'T', (52, 84, 130), *E("CRYSTAL'S", 'baton'), {}), 'cy-nadege': ('mode', 'T', (30, 29, 31), *E('SONIA L', 'plume'), {}), 'cy-pinson': ('mode', 'T', (150, 60, 70), *E('JAY COLLECTION', 'plume'), {}),
    'cy-aubepine': ('mode', 'T', (222, 210, 200), *E('SV COLLECTION', 'plume'), {}), 'cy-bambou': ('tables', 'T', (36, 70, 50), *E('CHONBOU', 'baton'), {}), 'cy-franche': ('tables', 'T', (36, 40, 56), *E('LOYAL', 'plume'), {}),
    'cy-wagon': ('bazar', 'T', (30, 60, 50), *E('AU PULMAN', 'plume'), {}), 'cy-perle': ('the', 'T', (238, 226, 206), *E('XING FOU TANG', 'baton'), {}), 'cy-lotus': ('beaute', 'T', (120, 70, 110), *E('MÏSA THAÏ', 'baton'), {}),
    'cy-brioche': ('grill', 'T', (236, 150, 60), *E("O BUN'S", 'baton'), {}), 'cy-imparfait': ('culture', 'T', (110, 34, 40), *E("LE PASSÉ COMPOSÉ", 'plume'), {}), 'cy-violette': ('cafe', 'T', (104, 70, 130), *E('LE PARME', 'plume'), dict(store=(104, 70, 130))),
    'cy-leon': ('pain', 'T', (196, 150, 90), *E('GABIN DANS LE PÉTRIN', 'baton'), {}), 'cy-repar': ('telephones', 'T', (40, 120, 190), *E("ORDIPHONE SERVICES", 'baton'), {}), 'cy-vernis': ('beaute', 'T', (236, 190, 200), *E('BAR À ONGLES', 'baton'), {}),
    'cy-emploi': ('vide', 'T', (44, 78, 140), *E('SAINT-LAZARE INTÉRIM', 'baton'), {}), 'cy-koala': ('enfant', 'T', (240, 150, 40), *E('KANGOUROUS KIDS', 'baton'), {}), 'cy-perd': ('bazar', 'T', (90, 150, 80), *E('VOUS ANTI-GASPI', 'baton'), {}),
    'cy-huit': ('cafe', 'T', (30, 28, 34), *E('INFINITY CLUB', 'baton'), {}), 'cy-plume': ('bazar', 'T', (40, 80, 160), *E('BUREAU VALISE', 'baton'), {}), 'cy-lou': ('cafe', 'T', (70, 100, 90), *E('MIA CAFÉ', 'plume'), dict(store=(70, 100, 90))),
    'cy-delta': ('grill', 'T', (60, 110, 70), *E('PLEIKU', 'baton'), {}), 'cy-braise': ('tables', 'T', (30, 28, 28), *E('YAKIOCHI', 'baton'), {}),
    # côté gauche
    'cy-canon': ('cafe', 'T', (36, 50, 44), *E('BRASSERIE JAJA', 'plume'), dict(store=(36, 50, 44))), 'cy-allo': ('telephones', 'T', (226, 60, 50), *E('PRC', 'baton'), {}), 'cy-bulle': ('tables', 'T', (200, 150, 50), *E('CAVA', 'baton'), {}),
    'cy-pin': ('tables', 'T', (40, 84, 60), *E('MITSUMI', 'baton'), {}), 'cy-nouilles': ('tables', 'T', (170, 40, 36), *E('MI JIA', 'baton'), {}), 'cy-lunettes': ('optique', 'T', (40, 50, 110), *E('OPTIC 3000', 'baton'), {}),
    'cy-verriere': ('hotel', 'T', (56, 50, 48), *E('NOW HOTEL SAINT-LAZARE', 'plume'), {}), 'cy-syndic': ('vide', 'T', (70, 90, 110), *E('LA BOUTIQUE DE COPROPRIÉTÉS', 'baton'), {}), 'cy-natale': ('tables', 'T', (190, 80, 40), *E('MI TIERRA', 'baton'), {}),
    'cy-timbale': ('grill', 'T', (40, 40, 44), *E('BYCALICEALTO', 'baton'), {}), 'cy-odette': ('coiffure', 'T', (238, 236, 230), *E('SYLVIE', 'plume'), {}), 'cy-pourquoi': ('cafe', 'T', (130, 60, 40), *E('LETS', 'baton'), {}),
    'cy-simples': ('beaute', 'T', (44, 84, 60), *E('HERBORISTERIE DE LA PLACE CLICHY', 'plume'), {}), 'cy-portes': ('meubles', 'T', (226, 190, 40), *E('LAPÈRE', 'baton'), {}), 'cy-pret': ('vide', 'T', (236, 120, 30), *E('MEILLEURSAUT', 'baton'), {}),
    'cy-orme': ('vide', 'T', (60, 70, 80), *E('CABINET ORME', 'baton'), {}), 'cy-bal': ('vide', 'T', (30, 24, 40), *E('LA FÊTE', 'plume'), dict(pieces=(), fond='f-rideau'))}
RUE_DROITE = [(10, 'banque2'), (18, 'cy-futur'), (24, 'cy-comptoir'), (28, 'cy-toutdememe'), (32, 'cy-croisillon'), (37, 'cy-troispas'), (47, 'cy-ruche'), (55, 'cy-verre'), (60, 'cy-nadege'), (65, 'cy-pinson'), (71, 'cy-aubepine'), (76, 'cy-bambou'),
              (106, 'cy-franche'), (119, 'cy-wagon'), (128, 'cy-perle'), (132, 'cy-lotus'), (140, 'cy-brioche'), (146, 'cy-imparfait'), (173, 'cy-violette'), (189, 'cy-leon'), (196, 'cy-repar'), (203, 'cy-vernis'), (227, 'cy-emploi'), (231, 'cy-koala'),
              (244, 'cy-perd'), (293, 'cy-huit'), (302, 'cy-plume'), (330, 'cy-lou'), (338, 'cy-delta'), (359, 'cy-braise')]
RUE_GAUCHE = [(13, 'cy-canon'), (16, 'cy-allo'), (28, 'cy-bulle'), (33, 'cy-pin'), (38, 'cy-nouilles'), (46, 'cy-lunettes'), (60, 'cy-verriere'), (117, 'cy-syndic'), (164, 'cy-natale'), (170, 'cy-timbale'), (173, 'cy-odette'), (259, 'cy-pourquoi'),
              (296, 'cy-simples'), (332, 'cy-portes'), (340, 'cy-pret'), (352, 'cy-orme'), (374, 'banque'), (386, 'cy-bal')]
LARGE = 5.2                                       # devanture d'un commerce de la rue ; deux voisins se poussent de 0,4 m
BLOC, PORTEE = 80.0, (90.0, 200.0)                # T624 : mobilier et relief des devantures en blocs de 80 m le long de la rue, dessinés à 90 m ; celui de la place à 200 m
BAS_POSES = 100.0                                 # T661 : sous cette cote, les commerces de la rue (19 lignes prêtes) ne sont pas posés (T624 : 125 m) ; posés tous, le lieu passait à 46 155 triangles au pire
COULOIR = 20.0                                    # T661 : demi-largeur de ce qu'un bloc de la rue garde, dans son avant-dernier bloc (m)
for _cle, (_m, _r, _c, _nom, _g, _plus) in ENSEIGNES.items():
    _f = _plus.get('store') or _c; _clair = _f[0] * 0.3 + _f[1] * 0.59 + _f[2] * 0.11 > 150
    if _nom: ER.RUE[_cle] = ER.E(_nom, _f, (44, 38, 36) if _clair else (250, 242, 224), _g, 0.2 if _g == 'plume' else 0.18, 0.26)
    BT.BOUTIQUES[_cle] = BT.B(_m, _r, _c, _cle if _nom else None, **_plus)

# fronts bas d'un niveau (T621) : (mur, toit) ; vitrage ; fonte et lampes de l'entourage du métro
TEINTES = {'veranda': ((104, 30, 32), (150, 168, 172)), 'blanc': ((226, 228, 222), (150, 148, 142)), 'creme': ((214, 203, 180), (150, 148, 142))}
VERRE, FONTE, LAMPE, PANNEAU = (70, 86, 92), (52, 92, 66), (226, 96, 40), (236, 224, 168)
# T661 : le nom entier de la brasserie sur un bandeau au-dessus de la véranda ; le cinéma (nom de jeu), ses panneaux, sa marquise, ses cadres d'affiches sans image
NOM_BRASSERIE, NOM_CINEMA, CREME = 'BRASSERIE KEPLER', 'ÉPATHÉ', (244, 232, 204)
PANNEAUX, JOINT, MARQUISE, FILET = (222, 222, 216), (170, 170, 166), (30, 30, 36), (252, 232, 160)
AFFICHES = [((52, 84, 130), (226, 190, 60)), ((150, 40, 44), (236, 226, 206)), ((40, 96, 76), (232, 140, 60)), ((60, 50, 92), (222, 120, 150))]
HABITS = [('h', 0), ('l', 1), ('r', 2), ('h', 1), ('r', 0), ('l', 2), ('h', 2), ('l', 0), ('r', 1)]


def _simple(c):
    """Le contour sans ses sommets alignés : un front du relevé coupé de points intermédiaires redevient un seul segment."""
    r = []
    for i, q in enumerate(c):
        a, b = c[i - 1], c[(i + 1) % len(c)]; u, v = (q[0] - a[0], q[1] - a[1]), (b[0] - q[0], b[1] - q[1]); lu, lv = math.hypot(*u), math.hypot(*v)
        if lu < 0.05 or (lv > 0.05 and abs(u[0] * v[1] - u[1] * v[0]) / (lu * lv) < 0.14 and u[0] * v[0] + u[1] * v[1] > 0): continue
        r.append(q)
    return r


def _arrondi(k, libre, r=1.6, n=3):
    """T661 : les angles saillants d'un socle moderne, entre deux côtés libres de plus de 3 m, deviennent un arc de `n` cordes (photo 7f218fd6)."""
    sens = 1 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(k, k[1:] + k[:1])) > 0 else -1; R = []
    for i, q in enumerate(k):
        a, b = k[i - 1], k[(i + 1) % len(k)]; u, v = (q[0] - a[0], q[1] - a[1]), (b[0] - q[0], b[1] - q[1]); lu, lv = math.hypot(*u), math.hypot(*v)
        if lu < 3 or lv < 3 or (u[0] * v[1] - u[1] * v[0]) * sens <= 0.3 * lu * lv or not (libre(a, q) and libre(q, b)): R.append(q); continue
        d = min(r, 0.4 * lu, 0.4 * lv); p0, p1 = (q[0] - u[0] / lu * d, q[1] - u[1] / lu * d), (q[0] + v[0] / lv * d, q[1] + v[1] / lv * d)
        R += [((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * q[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * q[1] + t * t * p1[1]) for t in (j / n for j in range(n + 1))]
    return R


def rue_commerces():
    L = []
    for cote, T in ((1, RUE_DROITE), (-1, RUE_GAUCHE)):
        fin = -1e9
        for y, cle in T:
            if y >= BAS_POSES: a = max(y - LARGE / 2, fin + 0.4); fin = a + LARGE; L.append([cote, round(a, 1), round(fin, 1), cle])
    return L


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Clichy(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Clichy(CR.Croisee):
    def __init__(self, nom, fiche, d):
        d, auto = self.relever_bas(fiche['paquet']['style'], d)
        super().__init__(nom, fiche, d); self.st = {**self.st, 'commerces': self.st.get('commerces', []) + rue_commerces() + auto}; self.habiller(); vu, ep = self.p.se_voit, self.p.epaisseur; self.p.se_voit = lambda r: vu(r) or self.vu_de_la_place(r)
        # un front de plus de 6 m sur un îlot mince (7 m au plus : la pointe entre deux rues) restait un mur nu sous son toit
        self.p.epaisseur = lambda *r: max(ep(*r), 7.2) if math.dist(r[:2], r[2:4]) > 6 and self.vu_de_la_place(r) else ep(*r)

    def _matieres(self, mailles, textures, mats, copies):
        """T624 : le mobilier et le relief des devantures (même matériau) sont fondus puis coupés en blocs de `BLOC` m le long de la rue,
        chacun à sa `portee` : de la place, ceux de la rue ne sont plus dessinés. Le bloc de la place garde 200 m (il porte le piédestal
        du monument). Les volumes, peu nombreux, en un seul maillage. Pas en lots de copies : leur boîte ne compte que 8 m autour de la pose."""
        super()._matieres(mailles, textures, mats, copies); nom = self.nom
        def fondre(*bases):
            L = [e for e in mailles if e['mat'] == 'vcFlat' and not e.get('modele') and e['nom'].startswith(tuple('%s-%s' % (nom, b) for b in bases))]; m = L[0]['m']
            for e in L[1:]: k = m.n(); m.idx += [i + k for i in e['m'].idx]; [v.extend(e['m'].a[c]) for c, v in m.a.items()]
            for e in L: mailles.remove(e)
            return m
        mailles.append(dict(nom=nom + '-volumes', mat='vcFlat', m=fondre('volumes'))); reste = fondre('mobilier', 'boutiques-relief'); y0 = self.p.y0; n = round((SEUIL[0] - y0) / BLOC)
        def joindre(m, e): k = m.n(); m.idx += [i + k for i in e.idx]; [v.extend(e.a[c]) for c, v in m.a.items()]
        loin = None
        for k in range(n + 1):
            a, reste = trancher(reste, 'y', y0 + (SEUIL[0] - y0) * (k + 1) / n) if k < n else (reste, None)
            # T661 : les fronts des rues de côté qu'on voit de la place ont leurs souches et leurs portes à 100 m de l'axe ; celles de
            # l'avant-dernier bloc de la rue passent au dernier, sans quoi sa boîte, élargie, restait à portée du monument
            if k == n - 2: g, a = trancher(a, 'x', -COULOIR); a, d = trancher(a, 'x', COULOIR); joindre(g, d); loin = g
            if k == n - 1 and loin is not None and loin.tri(): joindre(a, loin)
            if a.tri(): mailles.append(dict(nom='%s-mobilier%d' % (nom, k + 1), mat='vcFlat', m=a, portee=PORTEE[k == n]))

    def vu_de_la_place(self, r):
        """Un front que le plan dit caché (un mur nu et son toit) garde sa façade s'il se voit de l'anneau par-dessus la chaussée :
        sans cela, de grands pans aveugles dominaient la place au débouché des rues de côté."""
        p = self.p; yeux = [(CENTRE[0] + d * math.cos(k * math.tau / 12), CENTRE[1] + d * math.sin(k * math.tau / 12)) for d in (12, 19, 26) for k in range(12)]
        x0, x1, _, y1 = p.cadre; mx, my = (r[0] + r[2]) / 2, (r[1] + r[3]) / 2
        if min(mx - x0, x1 - mx, y1 - my) < BOUT: return True                      # les immeubles de `batis` qui ferment les voies au bord du cadre
        for s in (0.2, 0.5, 0.8):
            a = (r[0] + (r[2] - r[0]) * s + r[4] * 2.0, r[1] + (r[3] - r[1]) * s + r[5] * 2.0)
            for b in yeux:
                L = math.dist(a, b)
                if L < 150 and (b[0] - a[0]) * r[4] + (b[1] - a[1]) * r[5] > 0.15 * L and not any(p.lire(p.bati, a[0] + (b[0] - a[0]) * k / L, a[1] + (b[1] - a[1]) * k / L) for k in np.arange(0.0, L, 1.5)): return True
        return False

    # ------------------------------------------------------------------ T621 : fronts bas, façades variées, métro
    def relever_bas(self, st, d):
        """`fronts_bas` [[x, y, haut, genre, [clefs]]] : les constructions d'un niveau du relevé (véranda, socles, boutiques avancées) sortent
        du plan (l'immeuble de derrière retrouve son front, à sa place) et sont dessinées à leur hauteur, leurs commerces sur le plus long côté libre."""
        R = B.RepereLieu(*st['repere']); tous = [[tuple(q) for q in b['s']] for b in d['batiments'] if len(b.get('s', ())) > 2]; self.bas, pris, auto = [], [], []
        for x, y, haut, genre, cles in st.get('fronts_bas', []):
            c = next((c for c in tous if CR.dedans(c, *R.jeu(x, y))), None)
            if c is None: raise SystemExit('front bas (%s, %s) : aucun bâtiment du relevé' % (x, y))
            pris.append(c); k = _simple([tuple(R.lieu(*q)) for q in (c[:-1] if c[0] == c[-1] else c)]); E = []
            def libre(a, b, k=k, c=c):
                m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); L = math.dist(a, b); n = ((b[1] - a[1]) / L, -(b[0] - a[0]) / L); n = (-n[0], -n[1]) if CR.dedans(k, m[0] + n[0] * 0.3, m[1] + n[1] * 0.3) else n
                return not any(CR.dedans(v, *R.jeu(m[0] + n[0], m[1] + n[1])) for v in tous if v is not c)
            if genre == 'blanc': k = _arrondi(k, libre)
            for a, b in zip(k, k[1:] + k[:1]):
                L = math.dist(a, b)
                if L < 0.6: continue
                t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0]); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if CR.dedans(k, m[0] + n[0] * 0.3, m[1] + n[1] * 0.3): a, b, n = b, a, (-n[0], -n[1])
                if not any(CR.dedans(v, *R.jeu(m[0] + n[0] * 1.0, m[1] + n[1] * 1.0)) for v in tous if v is not c): E.append([a, b, n, L, []])
            if cles and E:
                e = max(E, key=lambda e: e[3]); a, b, n, L, _ = e; w = (L - 0.3 * (len(cles) + 1)) / len(cles)
                for i, cle in enumerate(cles):
                    s0 = 0.3 + i * (w + 0.3); e[4].append((s0, s0 + w, cle)); s = s0 + w / 2; auto.append([[round(a[0] + (b[0] - a[0]) * s / L, 2), round(a[1] + (b[1] - a[1]) * s / L, 2)], round(w, 2), cle])
            self.bas.append((k, haut, genre, E))
        if 'cinema' in st: x0, y0, x1, y1 = st['cinema']; auto.append([[(x0 + x1) / 2, (y0 + y1) / 2], 9.0, 'cy-cinema'])
        return {**d, 'batiments': [b for b in d['batiments'] if [tuple(q) for q in b.get('s', ())] not in pris]}, auto

    def habiller(self):
        """Deux maisons voisines n'ont jamais le même dessin ni le même ton ; `immeubles` [[x, y, genre, ton]] impose ceux d'un immeuble
        (moderne 'v', cinéma) ; ce qui ferme une rue au bord du cadre garde des croisées au lieu d'un mur nu."""
        FA, p = self.FA, self.p; rangee, front = FA.rangee, FA.front; self.habits = {}
        de = lambda x, y: next((k for k, (c, _) in enumerate(p.immeubles) if CR.dedans(c, x, y)), None)
        force = {de(x, y): (g, t) for x, y, g, t in self.st.get('immeubles', [])}
        if None in force: raise SystemExit('immeubles : un point hors de tout immeuble')
        ici = lambda x0, y0, x1, y1, nx, ny, a, b: (lambda L, s: de(x0 + (x1 - x0) * s / L - nx * 2.0, y0 + (y1 - y0) * s / L - ny * 2.0))(math.dist((x0, y0), (x1, y1)), (a + b) / 2)

        def varie(x0, y0, x1, y1, nx, ny, maisons, toit, graine, coupes=(0, 0), fixe=False):
            M, avant, vus = [], ('', -1), {}
            for a, b, h, ne, genre, ton in maisons:
                q = ici(x0, y0, x1, y1, nx, ny, a, b)
                if q in force: genre, ton = force[q]
                elif genre in 'hlr':
                    cle = (q, vus.get(q, 0)); vus[q] = vus.get(q, 0) + 1; k = ((q or 0) * 5 + cle[1] * 3 + graine) % len(HABITS)
                    if q is None or cle not in self.habits: self.habits[cle] = next(v for v in HABITS[k:] + HABITS[:k] if v[0] != avant[0] and v[1] != avant[1])
                    genre, ton = self.habits[cle]
                M.append((a, b, h, ne, genre, ton)); avant = (genre, ton)
            # un commerce au pied d'un immeuble moderne n'a pas de vide dans son rez vitré : `front` ne le reçoit pas
            tenu = FA.vitrines; FA.vitrines = [v for v in tenu if not any(g == 'v' and m0 < v[1] - 0.3 and m1 > v[0] + 0.3 for m0, m1, _, _, g, _ in M)]
            try: return front(x0, y0, x1, y1, nx, ny, M, toit, graine, coupes, fixe)
            finally: FA.vitrines = tenu

        def rangee_(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
            if relief == 0 and not maisons and math.dist((x0, y0), (x1, y1)) > 8: relief = 1
            if maisons and genre == 'N' and relief and any(ici(x0, y0, x1, y1, nx, ny, m[0], m[1]) in force for m in maisons):
                return varie(x0, y0, x1, y1, nx, ny, [(a, b, h, max(1, round((h - FC.A.RDC) / FC.A.ETAGE)), 'hlr'[int(e)], int(e)) for a, b, h, e in maisons], toit, graine, coupes, True)
            for i in range(1, len(maisons or [])):                                 # à plat aussi, deux voisines n'ont pas le même dessin
                if int(maisons[i][3]) == int(maisons[i - 1][3]): maisons = [*maisons[:i], (*maisons[i][:3], (int(maisons[i][3]) + 1) % 3), *maisons[i + 1:]]
            return rangee(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes, maisons, toit)
        FA.front, FA.rangee = varie, rangee_

    def immeubles_pierre(self):
        super().immeubles_pierre(); V = self.V
        for c, haut, genre, E in self.bas:
            teinte, toit = TEINTES[genre]; H = min(haut - 0.45, 3.95)
            for a, b, n, L, spans in E:
                t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); N = (n[0], n[1], 0); P = lambda s, z, d=0.0: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z)
                def mur(s0, s1, z0, z1, k=1.0, d=0.0, col=teinte):
                    if s1 - s0 > 0.02 and z1 - z0 > 0.02: V.plan([P(s0, z0, d), P(s1, z0, d), P(s1, z1, d), P(s0, z1, d)], col, N, k)
                u = 0.0
                for s0, s1, _ in spans: mur(u, s0, 0.016, H); u = s1
                mur(u, L, 0.016, H); mur(0, L, H, haut - 0.3); mur(-0.15, L + 0.15, haut - 0.3, haut, 1.06, 0.2)          # bandeau, puis corniche saillante
                for z, vers, col, k in ((haut - 0.3, -1, teinte, 0.8), (haut, 1, toit, 1.0)): V.plan([P(-0.15, z, 0.2), P(L + 0.15, z, 0.2), P(L + 0.15, z), P(-0.15, z)], col, (0, 0, vers), k)
                if spans: self.BO.poser((*a, *b, *n), [(s0, s1, H, cle) for s0, s1, cle in spans], lambda s0, s1, z0, z1: mur(s0, s1, z0, z1))
                elif genre != 'veranda' and L > 2.4:                                 # T624 : un côté sans commerce n'est plus un cube aveugle
                    k = max(1, round(L / 2.6)); w = L / k; z1 = H - 0.5 if genre == 'creme' else 3.25; mur(0, L, 0.016, 0.5, 0.7, 0.02)
                    for i in range(k): mur(i * w + 0.3, (i + 1) * w - 0.3, 0.5, z1, 1.0, 0.03, VERRE); mur(i * w + 0.3, (i + 1) * w - 0.3, z1, z1 + 0.1, 0.75, 0.06)
                elif genre == 'veranda' and L > 1.5:                                 # flancs vitrés de la terrasse couverte
                    mur(0.15, L - 0.15, 0.7, H - 0.25, 1.0, 0.03, VERRE); [mur(s, s + 0.07, 0.7, H - 0.25, 1.0, 0.05) for s in np.arange(0.15, L - 0.1, 1.5)]
                if genre == 'blanc' and haut > 5.5:                                  # bandeau vitré du socle moderne, stores bruns baissés d'un tiers ; d'un seul tenant sur les cordes d'un angle arrondi
                    e = 0.3 if L > 2.4 else 0.0; mur(e, L - e, 4.5, haut - 0.9, 1.0, 0.03, VERRE); mur(e, L - e, haut - 1.35, haut - 0.9, 1.0, 0.045, BRUN); [mur(s, s + 0.08, 4.5, haut - 0.9, 0.95, 0.05) for s in np.arange(0.3, L - 0.3, 1.7) if e]
                if genre == 'veranda' and spans:                                     # T661 : le nom entier, au-dessus des stores et des troncs
                    w = min(L - 2.0, 15.0); z = haut + 0.02; mur(L / 2 - w / 2, L / 2 + w / 2, z, z + 1.15, 1.0, 0.12)
                    V.plan([P(L / 2 - w / 2, z + 1.15, 0.12), P(L / 2 + w / 2, z + 1.15, 0.12), P(L / 2 + w / 2, z + 1.15), P(L / 2 - w / 2, z + 1.15)], teinte, (0, 0, 1), 0.8)
                    self.ecrire(NOM_BRASSERIE, lambda u, v: P(L / 2 + u, z + 0.22 + v, 0.14), 0.72, w - 1.0, CREME, N)
                self.murs_sol.append((*a, *b, *n))
            for tr in B.oreilles(c): V.plan([(*c[i], haut - 0.02) for i in tr], toit, (0, 0, 1))
            self.masse(c, haut)
        if 'cinema' in self.st:                                                      # entrée sombre et nom du cinéma, devant le rez vitré de l'immeuble moderne
            x0, y0, x1, y1 = self.st['cinema']; L = math.dist((x0, y0), (x1, y1)); n = ((y1 - y0) / L, -(x1 - x0) / L)
            self.BO.poser((x0 + n[0] * 0.12, y0 + n[1] * 0.12, x1 + n[0] * 0.12, y1 + n[1] * 0.12, *n), [(L / 2 - 4.5, L / 2 + 4.5, 3.95, 'cy-cinema')], lambda *a: None)
            # T661 : grande façade de panneaux gris pâle presque sans fenêtres (photo 3b14099f), marquise au-dessus de l'entrée, nom de jeu, cadres d'affiches sans image
            q = next((i for i, (c, _) in enumerate(self.p.immeubles) if CR.dedans(c, (x0 + x1) / 2 - n[0] * 2, (y0 + y1) / 2 - n[1] * 2)), None); Hc = FC.haut_maison(max(2, min(self.st['etages_max'], self.etages(q)))) - 0.9 if q is not None else 17.0
            t = ((x1 - x0) / L, (y1 - y0) / L); N = (n[0], n[1], 0); P = lambda s, z, d=0.0: (x0 + t[0] * s + n[0] * d, y0 + t[1] * s + n[1] * d, z); m0, m1 = L / 2 - 6.5, L / 2 + 6.5
            def pan(s0, s1, z0, z1, d, col, k=1.0): V.plan([P(s0, z0, d), P(s1, z0, d), P(s1, z1, d), P(s0, z1, d)], col, N, k)
            def dessus(s0, s1, z, d0, d1, col, vers=1, k=1.0): V.plan([P(s0, z, d1), P(s1, z, d1), P(s1, z, d0), P(s0, z, d0)], col, (0, 0, vers), k)
            def joue(s_, z0, z1, d0, d1, col, e): V.plan([P(s_, z0, d0), P(s_, z0, d1), P(s_, z1, d1), P(s_, z1, d0)], col, (t[0] * e, t[1] * e, 0), 0.85)
            pan(0, L, 4.4, Hc, 0.4, PANNEAUX); dessus(0, L, Hc, 0.0, 0.4, PANNEAUX, 1, 0.9); joue(0, 4.4, Hc, 0.0, 0.4, PANNEAUX, -1); joue(L, 4.4, Hc, 0.0, 0.4, PANNEAUX, 1)
            for s_ in np.arange(3.0, L - 0.5, 3.0): pan(s_ - 0.03, s_ + 0.03, 4.4, Hc, 0.41, JOINT)
            for z in np.arange(6.5, Hc - 0.5, 2.1): pan(0, L, z - 0.03, z + 0.03, 0.41, JOINT)
            pan(m0, m1, 3.75, 4.4, 1.7, MARQUISE); dessus(m0, m1, 4.4, 0.1, 1.7, MARQUISE, 1, 0.8); dessus(m0, m1, 3.75, 0.1, 1.7, CREME, -1); joue(m0, 3.75, 4.4, 0.1, 1.7, MARQUISE, -1); joue(m1, 3.75, 4.4, 0.1, 1.7, MARQUISE, 1)
            pan(m0 + 0.15, m1 - 0.15, 3.79, 3.85, 1.71, FILET); self.ecrire('CINÉMA', lambda u, v: P(L / 2 + u, 3.94 + v, 1.72), 0.36, 6.0, CREME, N); self.ecrire(NOM_CINEMA, lambda u, v: P(L / 2 + u, 5.35 + v, 0.43), 1.7, L - 5.0, ROUGE, N)
            for i, s_ in enumerate(np.arange(1.0, L - 2.2, 2.4)):
                if abs(s_ + 0.8 - L / 2) < 5.3: continue
                c1, c2 = AFFICHES[i % len(AFFICHES)]; pan(s_, s_ + 1.6, 0.9, 3.1, 0.45, CREME); pan(s_ + 0.1, s_ + 1.5, 1.0, 3.0, 0.46, c1); pan(s_ + 0.1, s_ + 1.5, 1.0, 1.7, 0.47, c2)
            self.ombre((x0 + x1) / 2 + n[0] * 0.9, (y0 + y1) / 2 + n[1] * 0.9, 6.5, 0.8, 3.75, 0.5)

    def ecrire(self, texte, P, haut, large, col, N, gras=0.055, pas=5):
        """T661 : un nom en lettres de volume (traits des glyphes des enseignes), centré en u = 0, pied en v = 0 ; `P(u, v)` rend le point."""
        G = [(0.5, []) if ch == ' ' else ER.glyphe(ch) for ch in texte]; k = min(haut, large / (sum(g[0] for g in G) + 0.2 * (len(G) - 1))); x = -(sum(g[0] for g in G) + 0.2 * (len(G) - 1)) * k / 2; e = gras * k
        for wl, traits in G:
            for Q in traits:
                p_ = max(1, len(Q) // pas); Q = Q[::p_] + ([Q[-1]] if (len(Q) - 1) % p_ else [])
                for a, b in zip(Q, Q[1:]):
                    ua, va, ub, vb = x + a[0] * k, a[1] * k, x + b[0] * k, b[1] * k; l = math.hypot(ub - ua, vb - va) or 1.0; du, dv = -(vb - va) / l * e, (ub - ua) / l * e
                    self.V.plan([P(ua - du, va - dv), P(ub - du, vb - dv), P(ub + du, vb + dv), P(ua + du, va + dv)], col, N)
            x += (wl + 0.2) * k

    def p_guimard(self, q):
        """Entourage Guimard d'une bouche de métro (1900, domaine public) : garde-corps de fonte verte à écussons sur trois côtés, deux tiges
        qui se recourbent vers des lampes orangées, panneau « Métropolitain » entre elles. x vers l'entrée, la trémie derrière. Non vu sur photo."""
        V = self.V; c, s = math.cos(math.radians(q['cap'])), math.sin(math.radians(q['cap'])); l, w = q.get('l', 5.2) / 2, q.get('w', 3.0) / 2
        # la bouche du relevé tombe parfois sur la chaussée du jeu (îlot que le sol n'a pas) : l'entourage va au trottoir libre le plus proche
        def libre(x, y, cap):
            c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap)); return self.ok(x, y, 0.5) and not any(self.p.lire(self.p.chaussee, x + u * c - v * s, y + u * s + v * c) for u in (-l, 0, l) for v in (-w, 0, w))
        x, y, cap = next(((x, y, cap) for r in np.arange(0.0, 20.1, 1.0) for a in np.arange(0.0, math.tau, math.pi / 8) for cap in (q['cap'], q['cap'] + 45, q['cap'] - 45, q['cap'] + 90)
                          for x, y in [(q['x'] + r * math.cos(a), q['y'] + r * math.sin(a))] if libre(x, y, cap)), (None, None, None))
        if x is None: raise SystemExit('entourage du métro (%s, %s) : aucun trottoir libre à 20 m' % (q['x'], q['y']))
        q = {**q, 'x': round(float(x), 2), 'y': round(float(y), 2), 'cap': cap}; c, s = math.cos(math.radians(cap)), math.sin(math.radians(cap)); self.metros = getattr(self, 'metros', []) + [(q['x'], q['y'], cap)]; print('  entourage du métro :', self.metros[-1])
        W = lambda x, y, z: (q['x'] + x * c - y * s, q['y'] + x * s + y * c, z); D = lambda x, y: (x * c - y * s, x * s + y * c, 0)
        def boite(x0, y0, x1, y1, z0, z1, col, k=1.0):
            for pts, vers in (([(x0, y0), (x1, y0)], (0, -1)), ([(x1, y0), (x1, y1)], (1, 0)), ([(x1, y1), (x0, y1)], (0, 1)), ([(x0, y1), (x0, y0)], (-1, 0))):
                V.plan([W(*pts[0], z0), W(*pts[1], z0), W(*pts[1], z1), W(*pts[0], z1)], col, D(*vers), k)
            V.plan([W(x0, y0, z1), W(x1, y0, z1), W(x1, y1, z1), W(x0, y1, z1)], col, (0, 0, 1), k)
        V.plan([W(-l, -w, 0.03), W(l, -w, 0.03), W(l, w, 0.03), W(-l, w, 0.03)], (34, 34, 38), (0, 0, 1))                    # la trémie, ses marches qui s'enfoncent
        for i in range(6): x = l - 0.5 - i * 0.62; V.plan([W(x - 0.3, -w + 0.1, 0.04), W(x, -w + 0.1, 0.04), W(x, w - 0.1, 0.04), W(x - 0.3, w - 0.1, 0.04)], (150, 146, 138), (0, 0, 1), 0.9 - 0.14 * i)
        for y in (-w, w):
            boite(-l, y - 0.09, l, y + 0.09, 0, 0.14, (160, 156, 146)); boite(-l, y - 0.025, l, y + 0.025, 0.14, 0.98, FONTE); boite(-l, y - 0.05, l, y + 0.05, 0.98, 1.04, FONTE, 0.8)
            for x in np.arange(-l, l + 0.01, 2 * l / 5): boite(x - 0.05, y - 0.05, x + 0.05, y + 0.05, 0.14, 1.12, FONTE, 0.7)
            for x in np.arange(-l, l - 0.01, 2 * l / 5):                                 # écussons, sur les deux faces
                for e in (-0.032, 0.032): V.plan([W(x + 0.28, y + e, 0.36), W(x + 2 * l / 5 - 0.28, y + e, 0.36), W(x + 2 * l / 5 - 0.2, y + e, 0.84), W(x + 0.2, y + e, 0.84)], FONTE, D(0, e), 1.3)
            ye = y - 0.42 * (1 if y > 0 else -1)                                         # la tige, son coude, la lampe en bouton
            V.prisme(*W(l, y, 0)[:2], 0.085, 0.055, 0, 2.9, 6, FONTE)
            for e in (-1, 1): V.plan([W(l - 0.05, y, 2.85), W(l + 0.05, y, 2.85), W(l + 0.05, ye, 3.95), W(l - 0.05, ye, 3.95)], FONTE, (D(0, e)[0], D(0, e)[1], 0.4), 0.85)
            for e in (-1, 1): V.plan([W(l, y - 0.05, 2.85), W(l, y + 0.05, 2.85), W(l, ye + 0.05, 3.95), W(l, ye - 0.05, 3.95)], FONTE, D(e, 0), 0.9)
            V.prisme(*W(l, ye, 0)[:2], 0.03, 0.13, 3.78, 3.98, 6, LAMPE); V.prisme(*W(l, ye, 0)[:2], 0.13, 0.0, 3.98, 4.3, 6, LAMPE)
        boite(-l - 0.09, -w, -l + 0.09, w, 0, 0.14, (160, 156, 146)); boite(-l - 0.025, -w, -l + 0.025, w, 0.14, 0.98, FONTE); boite(-l - 0.05, -w, -l + 0.05, w, 0.98, 1.04, FONTE, 0.8)
        boite(l - 0.09, -w, l + 0.09, w, 0, 0.14, (160, 156, 146)); boite(l - 0.025, -w, l + 0.025, w, 0.14, 0.9, FONTE, 1.15)       # grille basse fermée : on ne descend pas, et l'arrêt se voit
        y0, y1, z0, z1 = -w + 0.22, w - 0.22, 2.72, 3.24; texte = 'MÉTROPOLITAIN'
        for e in (-1, 1):
            V.plan([W(l + e * 0.02, y0, z0), W(l + e * 0.02, y1, z0), W(l + e * 0.02, y1, z1), W(l + e * 0.02, y0, z1)], PANNEAU, D(e, 0)); u = [ER.glyphe(ch)[0] for ch in texte]; k = min(0.3, (y1 - y0 - 0.3) / (sum(u) + 0.2 * (len(u) - 1))); v = -(sum(u) + 0.2 * (len(u) - 1)) * k / 2
            for ch, wl in zip(texte, u) if e > 0 else []:                          # le nom se lit du côté de l'entrée seulement
                for Q in ER.glyphe(ch)[1]:
                    pas = max(1, len(Q) // 5); Q = Q[::pas] + ([Q[-1]] if (len(Q) - 1) % pas else [])
                    for a, b in zip(Q, Q[1:]):
                        ya, za, yb, zb = e * (v + a[0] * k), z0 + 0.11 + a[1] * k, e * (v + b[0] * k), z0 + 0.11 + b[1] * k; L = math.hypot(yb - ya, zb - za) or 1.0; ey, ez = -(zb - za) / L * 0.016, (yb - ya) / L * 0.016
                        V.plan([W(l + e * 0.03, ya - ey, za - ez), W(l + e * 0.03, yb - ey, zb - ez), W(l + e * 0.03, yb + ey, zb + ez), W(l + e * 0.03, ya + ey, za + ez)], (40, 72, 52), D(e, 0))
                v += (wl + 0.2) * k
        for z in (z0 - 0.05, z1): boite(l - 0.03, y0 - 0.1, l + 0.03, y1 + 0.1, z, z + 0.05, FONTE, 0.8)
        self.solide(q['x'], q['y'], l + 0.1, w + 0.1, 'zone-kiosque', 1.1, c, s); self.prendre(q['x'], q['y'], l + 1.2); self.ombre(q['x'], q['y'], l, w, 1.0, 0.4)

    def voirie(self):
        """Marquage de la place : files de l'anneau en tirets, piste cyclable à ligne discontinue et doubles chevrons."""
        super().voirie(); p = self.p; cx, cy = CENTRE; zebres = [(a, b) for a, b, _, raye in self.traits if raye]
        libre = lambda q, m=3.4: p.lire(p.chaussee, *q) and all(B.dist(q, a, b) > m for a, b in zebres)
        for r in FILES:
            n = int(math.tau * r / 7.5); P = lambda a, d=0.0: (cx + (r + d) * math.cos(a), cy + (r + d) * math.sin(a))
            for k in range(n):
                a0, a1 = k * math.tau / n, k * math.tau / n + 3.0 / r
                if all(libre(P(a, d)) for a in (a0, a1) for d in (-1.6, 0.0, 1.6)): self.traits.append((P(a0), P(a1), 0.06, False))
        for q in self.d.get('cyclables', []):
            g = [tuple(v) for v in PLN.points(q)]; s = 0.0
            for a, b in zip(g, g[1:]):
                L = math.dist(a, b)
                if L < 0.5: continue
                t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-t[1], t[0]); P = lambda u, v: (a[0] + t[0] * u + n[0] * v, a[1] + t[1] * u + n[1] * v)
                ici = lambda q_: q_[1] > SEUIL[0] + 6 and math.dist(q_, CENTRE) < 45 and libre(q_, 2.7)
                u = (-s) % 2.4
                while u + 1.2 <= L:
                    v = 0.85 if math.dist(P(u, 0.85), CENTRE) < math.dist(P(u, -0.85), CENTRE) else -0.85      # la ligne du côté des voitures
                    if ici(P(u, v)) and ici(P(u + 1.2, v)) and p.lire(p.chaussee, *P(u + 0.6, v * 2.2)): self.traits.append((P(u, v), P(u + 1.2, v), 0.05, False))
                    u += 2.4
                u = (4.0 - s) % 11.0
                while u + 1.0 <= L:
                    if all(ici(P(u + e, v)) for e in (0.0, 1.0) for v in (-0.6, 0.6)):
                        for e in (0.0, 0.55): self.traits += [(P(u + e, v), P(u + e + 0.42, 0.0), 0.05, False) for v in (-0.45, 0.45)]
                    u += 11.0
                s += L

    def meubler_rue(self):
        for u, v in CANDELABRES:                                                    # candélabres de fonte du terre-plein (photo a637d124)
            x, y = CENTRE[0] + u, CENTRE[1] + v
            if self.ok(x, y, 0.3): F, s, m = self.boite(0.0)(x, y); rue(F, s, m).reverbere(0.0, 0.0); self.prendre(x, y, 0.5); self.ombre(x, y, 0.1, 0.1, 5.4, 0.6)
        super().meubler_rue()

    def peindre_sol(self):
        """Le sol de la place : la croisée d'abord, puis, passé le seuil, un enrobé gris sans les plaques qui le faisaient lire en
        dallage, poli sous les roues des trois files de l'anneau, rapiécé ; trottoirs et îlots gris, bordure de granit claire,
        fil d'eau sombre ; le pied du monument assombri ; l'ombre des immeubles réchauffée et adoucie."""
        super().peindre_sol(); p, Fe = self.p, self.Fe; ch, util = Fe.lire(p, p.chaussee), Fe.rgb[..., 0] != 128
        w = (np.clip((Fe.y - SEUIL[0]) / SEUIL[1], 0, 1) * util)[..., None]; R = np.hypot(Fe.x - CENTRE[0], Fe.y - CENTRE[1])
        lum = Fe.rgb @ np.array([0.299, 0.587, 0.114]); ici = ch & util & (Fe.y > SEUIL[0])
        if not ici.any(): return
        moy = float(np.median(lum[ici])); neuf = (moy + (lum - moy) * 0.6)[..., None] * np.array(ENROBE)
        files = [(ILOT + FILES[0]) / 2, (FILES[0] + FILES[1]) / 2, (FILES[1] + PISTE) / 2]; anneau = ch & (R < PISTE + 0.3)
        tr = sum(np.exp(-((R - r - e) / 0.42) ** 2) for r in files for e in (-0.85, 0.85)) * anneau; gras = sum(np.exp(-((R - r) / 0.35) ** 2) for r in files) * anneau
        neuf *= (1 + 0.075 * tr - 0.05 * gras)[..., None]
        g = np.random.RandomState(619)                                              # rapiéçages et tranchées rebouchées
        for _ in range(22):
            a, d = g.rand() * math.tau, 11.5 + g.rand() * 22; x, y = CENTRE[0] + d * math.cos(a), CENTRE[1] + d * math.sin(a); rot = g.rand() * math.pi
            hw, hh = (0.5 + g.rand() * 0.5, 3 + g.rand() * 7) if g.rand() < 0.45 else (1 + g.rand() * 1.8, 1.4 + g.rand() * 3)
            u, v = (Fe.x - x) * math.cos(rot) + (Fe.y - y) * math.sin(rot), (Fe.y - y) * math.cos(rot) - (Fe.x - x) * math.sin(rot)
            neuf[(abs(u) < hw) & (abs(v) < hh)] *= 0.88 if g.rand() < 0.6 else 1.08
        trottoir = (lum * 1.0)[..., None] * np.array(GRANIT)
        Fe.rgb[...] = Fe.rgb * (1 - w) + np.where(ch[..., None], neuf, trottoir) * w
        place = (w[..., 0] > 0.5)
        Fe.masque[..., 3] = np.where(ch & place, np.clip(tr * 170, 0, 190).astype(np.uint8), Fe.masque[..., 3])
        for x0, y0, x1, y1, nx, ny in self.aretes:                                  # bordure de granit claire, fil d'eau sombre
            d = (Fe.x - x0) * nx + (Fe.y - y0) * ny; b = place & (Fe.x >= min(x0, x1) - 0.2) & (Fe.x <= max(x0, x1) + 0.2) & (Fe.y >= min(y0, y1) - 0.2) & (Fe.y <= max(y0, y1) + 0.2)
            Fe.rgb[b & ~ch & (d <= 0) & (d > -0.5)] *= 1.09; Fe.rgb[b & ch & (d > 0) & (d < 0.6)] *= 0.86
        pied = place & ~ch & (R < ILOT + 1); Fe.rgb[pied] *= (1 - 0.3 * np.clip(1 - (R - 3.9) / 2.2, 0, 1) ** 1.5)[pied][:, None]
        doux = np.asarray(Image.fromarray((np.clip(Fe.ombre, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4)), float) / 255
        Fe.rgb *= 1 + (doux[..., None] * w) * np.array([0.07, 0.02, -0.07]); Fe.rgb[~util] = 128
