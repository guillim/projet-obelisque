"""Façades et commerces du lieu `capucines` (T853, docs/details-capucines.md, « Façades ») et constructeur du lieu.
`MAISONS` : une maison par ligne, de la porte vers les Italiens ; le relevé réunit plusieurs numéros sous un seul contour, l'atlas les dessinait pareils. Leurs corniches
restent celles du relevé (`hauteurs.py`), leurs étages sont en vraie géométrie au rez-de-chaussée et au premier, croisées à `CREUX` m derrière le mur.
`LISTE` : une ligne par devanture, 9 champs comme celle de `boutiques_vignon` : (côté, y du milieu, façade, clef, nom, métier, rang, teinte, retouches). Le nom y reste vide :
enseigne et vitrine propres viennent des fichiers `numeros/capucines_<numéro>.py` et `numeros/italiens_<numéro>.py` (`docs/lieux/devantures.md`).
`python3 tools/lieux/commun/boutiques_capucines.py` récrit `style.commerces` ; puis `python3 tools/lieux/lieu.py capucines`."""
import json, math, os, sys
from types import SimpleNamespace

if __name__ == '__main__': sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]

import boutiques as BO
import boutiques_boulevard as BL
import devantures_outils as DO
import enseignes_rue as ER
import facades as FC
import grand_magasin as GM
import hauteurs as HA
import notables_capucines as NC
import numeros
import pieces_vitrine as PV
from boutiques import B
from enseignes_rue import E
from silhouettes import teinte
from zones_outils import VERS_SOLEIL

# teinte : (devanture, store, lettres)
T = {'noir': ((24, 24, 25), (28, 28, 30), (240, 238, 232)), 'or': ((22, 20, 18), (24, 22, 20), (201, 168, 90)), 'bois': ((74, 48, 32), (228, 214, 186), (234, 223, 192)), 'vert': ((34, 66, 46), (36, 84, 52), (240, 236, 224)),
     'clair': ((226, 222, 212), (236, 232, 222), (40, 38, 38)), 'rouge': ((120, 30, 28), (168, 38, 34), (240, 226, 196)), 'gris': ((58, 62, 66), (62, 66, 70), (236, 236, 232)), 'beige': ((206, 190, 164), (206, 194, 172), (90, 88, 84))}
ROUGE, MARINE, CREME, FER = (172, 34, 32), (30, 42, 78), (234, 224, 200), (40, 42, 44)
# les nus de façade du boulevard, repère du lieu : (y0, y1, x à y0, x à y1)
NUS = {'N': ((2.9, 91.7, -16.3, -16.2), (91.7, 98.0, -16.8, -17.0), (124.3, 158.2, -16.6, -17.0), (174.2, 239.7, -17.1, -17.4), (259.4, 282.3, -17.4, -17.5), (282.8, 302.3, -14.4, -14.5), (322.8, 340.6, -17.9, -17.9)),
       'S': ((3.9, 81.1, 18.8, 17.8), (81.5, 107.8, 16.3, 16.3), (140.8, 145.5, 18.6, 19.3), (167.9, 240.2, 18.6, 17.9), (250.9, 308.1, 17.9, 17.7), (331.4, 343.1, 14.5, 14.5), (343.1, 353.85, 17.4, 17.4))}
# (y de fin, genre et dessin de `Maisons.front`, étages au-dessus du rez-de-chaussée) ; deux voisines n'ont jamais le même dessin. PATINE : les maisons (par leur y de fin) à la pierre du
# second ton de la place (facades.py `TON_B`)
MAISONS = {'N': ((22.0, 'h', 0, 6), (40.3, 'r', 2, 5), (56.6, 'l', 1, 6), (73.3, 'h', 0, 5), (91.65, 'r', 2, 6), (100.0, 'l', 1, 5), (124.5, 'a', 1, 4), (146.0, 'a', 1, 4), (160.0, 'h', 0, 5), (192.0, 'r', 2, 5), (215.8, 'h', 0, 6), (241.0, 'l', 1, 5),
                 (269.6, 'h', 0, 5), (282.5, 'r', 2, 6), (291.9, 'l', 1, 4), (304.0, 'h', 0, 5), (999.0, 'a', 1, 5)),
           'S': ((22.0, 'r', 2, 5), (38.2, 'h', 0, 6), (56.4, 'l', 1, 5), (81.3, 'r', 2, 6), (110.0, 'h', 0, 5), (150.0, 'c', 1, 5), (183.2, 'r', 2, 4), (198.4, 'l', 1, 5), (219.8, 'h', 0, 4), (230.0, 'r', 2, 5), (242.0, 'l', 1, 4),
                 (309.0, 'h', 0, 6), (343.1, 'r', 2, 5), (999.0, 'l', 1, 6))}
PATINE = {'N': (40.3, 73.3, 100.0, 160.0, 215.8, 269.6, 291.9), 'S': (38.2, 81.3, 183.2, 219.8, 242.0, 343.1)}
COIN = (16.3, 107.8, 18.6, 108.88)                                                 # pan coupé du 1 bd des Capucines, que le relevé laisse ouvert : un mur de refends
CREUX = 0.36                                                                       # croisées et portes derrière le mur ; `Maisons.front` les met à 0,24 et 0,27 m
# retouches : c devanture, st store (raye : seconde laize ; bord : lambrequin), p piles et bandeau de pierre, porte (place, None sans), bas (allège), pieces, fond, cadre, terrasse (rangs), mq marquise, marche (saillie d'une marche de pierre), bouche (vitrines bouchées)
LISTE = [
    # --- boulevard des Capucines, côté nord
    ('N', 12.6, 17.6, 'cap8-magasin', '', 'vide', 'T', 'noir', dict(bouche=(206, 180, 140), porte=0.5)), ('N', 26.7, 7.4, 'cap8-vetements1', '', 'mode', 'T', 'noir', dict(st=(112, 114, 116), bas=0.2)), ('N', 35.4, 8.6, 'cap8-vetements2', '', 'mode', 'T', 'noir', dict(bas=0.14, pieces=('manteau2', 'robe2'), porte=0.5)),
    ('N', 48.6, 13.6, 'cap6-parfumerie', '', 'beaute', 'T', 'noir', dict(bouche=(208, 178, 162), porte=0.5)), ('N', 65.2, 12.6, 'cap6-vetements', '', 'mode', 'T', 'clair', dict(p=True, bas=0.16, cadre=FER, pieces=('robe1', 'tailleur1'), porte=0.5)),
    ('N', 82.4, 15.6, 'cap4-cafe', '', 'brasserie', 'T', 'or', dict(st=ROUGE, cadre=(190, 154, 84))), ('N', 94.8, 4.6, 'cap2-cinema', '', 'image', 'T', 'clair', dict(p=True, cadre=FER, porte=0.5, marche=0.35)),
    # --- côté sud
    ('S', 13.0, 16.4, 'cap11-bijouterie', '', 'bijoux', 'T', 'or', dict(cadre=(196, 160, 84), bas=0.6, porte=0.5)), ('S', 26.6, 7.8, 'cap9-telephonie', '', 'telephones', 'T', 'beige', dict(p=True, cadre=(120, 116, 110), porte=0.15)), ('S', 34.6, 6.2, 'cap7-telephonie', '', 'telephones', 'T', 'noir', dict(bas=0.2)),
    ('S', 47.2, 7.6, 'cap5-maison', '', 'cuisine', 'T', 'gris', dict(c=(40, 46, 44), bas=0.24)), ('S', 66.0, 14.0, 'cap3-cafe', '', 'cafe', 'T', 'gris', dict(st=(44, 46, 50), bouche=(188, 164, 128), porte=0.5)), ('S', 94.6, 22.0, 'cap1-restaurant', '', 'tables', 'T', 'noir', dict(st=ROUGE, porte=0.5, pieces=('table2', 'comptoir'), fond='f-salon')),
    # --- boulevard des Italiens, côté sud
    ('S', 143.2, 4.0, 'ita31-banque', '', 'banque', 'T', 'beige', dict(c=(150, 124, 96), cadre=(70, 60, 50), bas=0.7)),
    ('S', 175.4, 13.0, 'ita29-restaurant', '', 'comptoir-japonais', 'T', 'noir', dict(st=(26, 26, 28))), ('S', 190.8, 12.8, 'ita29-brasserie', '', 'tables', 'T', 'beige', dict(st=(196, 186, 168), cadre=(150, 34, 30), pieces=('table1', 'comptoir'), fond='f-bistro')),
    ('S', 205.6, 12.6, 'ita27-rapide', '', 'grill', 'T', 'noir', dict(c=(52, 78, 66), mq=True, bas=0.2, cadre=(44, 48, 48), porte=0.5)), ('S', 216.0, 5.6, 'ita27-restaurant', '', 'comptoir-japonais', 'T', 'noir', {}),
    ('S', 224.8, 8.6, 'ita25-restaurant', '', 'grill', 'T', 'rouge', dict(c=(98, 24, 26), pieces=('table2',))), ('S', 233.2, 5.0, 'ita23-bar', '', 'tables', 'T', 'noir', dict(st=ROUGE, pieces=('comptoir', 'table1'), fond='f-bistro')), ('S', 237.9, 3.6, 'ita23-restaurant', '', 'comptoir-japonais', 'T', 'rouge', dict(c=(168, 32, 30))),
    ('S', 280.0, 9.0, 'ita19-banque', '', 'banque', 'T', 'beige', dict(p=True, cadre=(38, 62, 52), bas=0.8, porte=0.5)),
    ('S', 337.2, 10.4, 'ita15-cafe', '', 'brasserie', 'T', 'or', dict(st=MARINE, cadre=(190, 154, 84))), ('S', 348.2, 8.6, 'ita15-cafe-b', '', 'brasserie', 'T', 'or', dict(st=MARINE, raye=(232, 232, 228), cadre=(190, 154, 84), porte=None)),
    # --- côté nord
    ('N', 130.0, 8.8, 'ita38-vetements', '', 'homme', 'T', 'noir', dict(st=MARINE, bas=0.2)), ('N', 150.8, 7.6, 'ita38-musee', '', 'ecran', 'T', 'clair', dict(p=True, st=MARINE, cadre=(150, 40, 104), porte=0.5)),
    ('N', 179.2, 9.0, 'ita36-rapide', '', 'grill', 'T', 'rouge', dict(c=(104, 44, 34), mq=True, porte=0.5)), ('N', 187.8, 6.6, 'ita34-rapide', '', 'grill', 'T', 'gris', dict(c=(46, 50, 44), bas=0.2, pieces=('hamburger',))),
    ('N', 196.8, 6.4, 'ita32-hotel', '', 'hotel', 'T', 'beige', dict(p=True, st=(38, 92, 60), cadre=(96, 70, 46), porte=0.5)), ('N', 207.4, 12.6, 'ita32-cinema', '', 'image', 'T', 'noir', dict(c=(30, 30, 34), cadre=(180, 150, 86), bas=0.14, porte=0.5)),
    ('N', 221.4, 9.4, 'ita30-restaurant1', '', 'comptoir-japonais', 'T', 'clair', dict(st=(236, 234, 226), bord=(30, 30, 32), cadre=(70, 66, 60))), ('N', 231.0, 7.6, 'ita30-restaurant2', '', 'tables', 'T', 'vert', dict(st=(46, 104, 58), pieces=('plateaux', 'comptoir'), fond='f-feuilles')),
    ('N', 237.4, 3.6, 'ita26-restaurant', '', 'tables', 'T', 'rouge', dict(c=(150, 44, 36), pieces=('table1',), fond='f-feuilles')), ('N', 264.4, 9.2, 'ita26-cafe', '', 'cafe', 'T', 'rouge', dict(st=ROUGE, porte=0.15)),
    ('N', 276.2, 11.4, 'ita28-restaurant', '', 'tables', 'T', 'bois', dict(st=CREME, bord=(166, 40, 36), pieces=('table1', 'comptoir'), fond='f-bistro', porte=0.5)), ('N', 287.4, 8.0, 'ita28-restaurant-b', '', 'tables', 'T', 'bois', dict(st=CREME, bord=(166, 40, 36), pieces=('comptoir', 'table1'), fond='f-bistro', porte=None)),
    ('N', 297.1, 9.6, 'ita24-bar', '', 'brasserie', 'T', 'bois', dict(st=CREME, raye=(214, 142, 116))), ('N', 326.4, 6.4, 'ita22-banque', '', 'banque', 'T', 'clair', dict(p=True, cadre=(70, 78, 84), bas=0.7))]
AMBIANCES = (('f-bistro', ('comptoir', 'table1')), ('f-salon', ('table2', 'comptoir')), ('f-feuilles', ('table2', 'comptoir')))
NU = numeros.charger('capucines'); LISTE, RANGS = NU.appliquer(LISTE, AMBIANCES)
LETTRES = {'baton': (0.2, 0.22, 0.0, 0.64), 'plume': (0.18, 0.26, 0.0, 0.64), 'main': (0.17, 0.14, 0.2, 0.68)}
RETOUCHES = {}
for i, (_, _, _, cle, texte, metier, rang, tn, o) in zip(RANGS, LISTE):
    if texte is None: assert cle in BO.BOUTIQUES, cle; continue
    c0, st0, l0 = T[tn]; c = o.get('c', c0); store = st0 if o.get('st') is True else o.get('st'); pierre = o.get('p', False); nom = texte and cle not in NU.facades; genre = o.get('g', ('baton', 'plume')[i % 2]); RETOUCHES[cle] = o
    if nom: ER.RUE[cle] = E(texte, o.get('f', store or (ER.PIERRE if pierre else c)), o.get('l', l0), genre, *LETTRES[genre], emb=o.get('emb'))
    BO.BOUTIQUES[cle] = B(metier, rang, c, cle if nom else None, i, o.get('porte', (0.5, 0.15, 0.85)[i % 3]), pierre, store, o.get('dr'), o.get('bas', (0.42, 0.3, 0.5)[i % 3]), o.get('cadre'), o.get('pieces'), o.get('fond'), None, o.get('terrasse'))


def mur(cote, y):
    """x du nu de façade d'un côté du boulevard à `y`, None devant une rue."""
    return next((x0 + (x1 - x0) * (y - y0) / (y1 - y0) for y0, y1, x0, x1 in NUS[cote] if y0 <= y <= y1), None)


def places():
    """`style.commerces` : [[x, y], longueur, clef] dans le repère du lieu, au nu de la façade ; deux voisines ne se recouvrent pas, aucune n'est à cheval sur deux maisons."""
    r = []
    for cote in 'NS':
        L = sorted([y - l / 2, y + l / 2, cle] for c_, y, l, cle, *_ in LISTE if c_ == cote)
        for a, b in zip(L, L[1:]):
            if a[1] > b[0] - 0.3: m = (a[1] + b[0]) / 2; a[1], b[0] = m - 0.15, m + 0.15
        for y0, y1, cle in L:
            y = (y0 + y1) / 2; x = mur(cote, y); fins = [q[0] for q in MAISONS[cote] if y0 + 0.05 < q[0] < y1 - 0.05]
            if x is None: raise SystemExit('%s : pas de façade à y %.1f' % (cle, y))
            if fins: raise SystemExit('%s est à cheval sur deux maisons (y %.1f)' % (cle, fins[0]))
            r.append([[round(x, 2), round(y, 2)], round(y1 - y0, 2), cle])
    return r


def maisons_de(cote, y0, y1, mesures):
    """Les maisons d'un front qui va de `y0` à `y1` : [(s0, s1, corniche, étages, genre, dessin)] pour `Maisons.front`. `mesures` : [(s0, s1, _, corniche relevée)].
    Un bout de moins de 2,5 m va à sa voisine."""
    L = abs(y1 - y0); r = []; d = min(y0, y1); debut = -999.0
    for fin, genre, dessin, etages in MAISONS[cote]:
        a, b = max(debut, d), min(fin, d + L); debut = fin
        if b - a > 0.05: r.append([a - d, b - d, genre, dessin, etages])
    while len(r) > 1 and r[0][1] - r[0][0] < 2.5: r[1][0] = r[0][0]; del r[0]
    while len(r) > 1 and r[-1][1] - r[-1][0] < 2.5: r[-2][1] = r[-1][1]; del r[-1]
    r[-1][1] = L
    if y1 < y0: r = [[L - b, L - a, *q] for a, b, *q in reversed(r)]
    haut = lambda s: next((h for a, b, _, h in mesures if a <= s <= b), mesures[-1][3])
    return [(a, b, haut((a + b) / 2), max(2, min(n, round((haut((a + b) / 2) - 4.3) / 2.65))), g, q) for a, b, g, q, n in r]


class Devanture(BL.Devanture):
    """La devanture ordinaire du boulevard, avec trois choses que ces numéros demandent : un store sans nom (rayé ou bordé), une marquise, des vitrines bouchées."""
    def store(self, s0, s1, z0, cle, d1):
        b = BO.BOUTIQUES[cle]
        if b['ens']: super().store(s0, s1, z0, cle, d1); return
        o = RETOUCHES.get(cle, {}); c, q = b['store'], self.q; h, d0 = 0.3, 0.15; z1 = max(2.75 + h, z0 - 0.16 - 0.24 * d1); z0 = max(z0, z1 + 0.12); bord = o.get('bord', c); raye = o.get('raye'); n = max(3, round((s1 - s0) / 0.55) | 1) if raye else 1
        for k in range(n):
            u, v = s0 + (s1 - s0) * k / n, s0 + (s1 - s0) * (k + 1) / n; t = raye if k % 2 else c; self.plat(u, v, d0, d1, z0, t, z1=z1); self.pan(u, v, z1 - h, z1, d1, t if raye else bord)
        self.plat(s0, s1, d0, d1, z0 - 0.02, teinte(c, 0.9), False, 1.1, z1=z1 - 0.02); self.E.rel([q(s0, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1 - h), q(s1, d1 - 0.01, z1), q(s0, d1 - 0.01, z1)], (-self.n[0], -self.n[1], 0), teinte(bord, 0.8))
        for s, g in ((s0, -1), (s1, 1)): self.E.rel([q(s, d0, z0), q(s, d1, z1), q(s, d1, z1 - h)], (self.t[0] * g, self.t[1] * g, 0), c)
        self.E.couverts.append([q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))])

    def bouchee(self, s0, s1, H, cle, c):
        """Rez-de-chaussée dont les vitrines sont bouchées (travaux, vitrophanie) : panneaux de 2,4 m dans la devanture, porte au milieu, bandeau sombre."""
        b = BO.BOUTIQUES[cle]; bois = b['c']; zh = min(3.1, H - 0.8); zf = zh + 0.62; m = (s0 + s1) / 2; fond, sol, mur_, _ = BO.garnir(b); self.porte(m - 0.7, m + 0.7, zh, bois, fond, sol, mur_)
        for a, e in ((s0 + 0.2, m - 0.8), (m + 0.8, s1 - 0.2)):
            n = max(1, round((e - a) / 2.4)); w = (e - a) / n
            for k in range(n): u, v = a + w * k + 0.05, a + w * (k + 1) - 0.05; self.pan(u, v, 0.3, zh, -0.1, teinte(c, (1.0, 0.94)[k % 2])); [self.joue(x, -0.1, 0.1, 0.3, zh, bois, g, 0.8) for x, g in ((u, 1), (v, -1))]
            for k in range(n + 1): self.pan(a + w * k - 0.05, a + w * k + 0.05, 0.3, zh, 0.1, bois)
            self.pan(a - 0.05, e + 0.05, 0.0, 0.3, 0.1, bois); self.plat(a, e, -0.1, 0.1, 0.3, bois)
        for a, e in ((s0, s0 + 0.15), (m - 0.85, m - 0.7), (m + 0.7, m + 0.85), (s1 - 0.15, s1)): self.pan(a, e, 0.0, zh, 0.1, bois)
        for x, g in ((s0, -1), (s1, 1)): self.joue(x, -0.03, 0.14, 0.0, H, bois, g)
        self.pan(s0, s1, zh, zf, 0.14, bois); self.plat(s0, s1, 0.0, 0.14, zh, teinte(bois, 0.7), False); self.bloc(s0, s1, 0.0, 0.24, zf, zf + 0.09, teinte(bois, 1.15), 'fhb'); self.pan(s0, s1, zf + 0.09, H, 0.05, bois)
        if b['store']: self.store(s0 + 0.05, s1 - 0.05, zf - 0.04, cle, 1.1)

    def boutique(self, s0, s1, H, cle, pierre):
        o = RETOUCHES.get(cle, {})
        if 'bouche' in o: self.bouchee(s0, s1, H, cle, o['bouche']); return
        super().boutique(s0, s1, H, cle, pierre)
        if o.get('marche'): self.bloc(s0, s1, 0.0, o['marche'], 0.0, 0.16, (176, 170, 158), 'fhj')
        if o.get('mq'): self.marquise(s0 + 0.1, s1 - 0.1, min(3.1, H - 0.8) + 0.8)


class Boutiques(BL.Boutiques):
    """Les commerces du lieu, les numéros dessinés un à un (`numeros/`) à la place de la devanture ordinaire."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None): super().__init__(V, O, liste, passage, arcades, {**(plus or {}), **NU.images(set(PV.pieces()))}); self.vus = set()

    def poser(self, g, vides, pierre):
        x0, y0, x1, y1, nx, ny = g; F = Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); G = BL.Devanture(GM.Etal(self.loin, self.E[-1].O), (x0, y0), (x1, y1), self)
        for s0, s1, h, cle in vides:
            b = BO.BOUTIQUES[cle]; self.vus.add(cle)
            if cle in NC.Notables.COMMERCES: continue
            if cle in NU.facades: NU.facades[cle](F, s0, s1, h); DO.loin(G, s0, s1, h, NU.loin[cle]); continue
            F.boutique(s0, s1, h, cle, pierre); bas = RETOUCHES.get(cle, {}).get('bouche', (92, 76, 58))
            G.pan(s0, s1, 0.0, 2.8, -0.05, bas); G.pan(s0, s1, 2.8, 3.46, 0.02, b['store'] or b['c']); G.pan(s0, s1, 3.46, h, 0.0, BO.PIERRE if b['pierre'] else b['c'])

    def rendre(self, nom, fondu=True):
        absents = sorted({q[-1] for q in self.places} - self.vus)
        if absents: raise SystemExit('commerces sans façade à moins de 2 m (non posés) : ' + ', '.join(absents))
        M, T_, m = super().rendre(nom, fondu); return [q for q in M if q['m'].tri()], T_, m


def feu(F, solide, mobilier, x, y, sy):
    """Feu tricolore : mât et boîte gris-vert, visières et optiques nettes (celui de `mobilier_rue`, presque noir, n'était plus qu'une silhouette)."""
    F.prisme(x, y, 0.1, 0.07, 0, 3.4, 6, (126, 138, 128)); F.prisme(x, y, 0.15, 0.13, 0, 0.7, 6, (104, 116, 108)); F.bloc(x - 0.17, y - 0.13, x + 0.17, y + 0.13, 2.4, 3.42, (92, 102, 94), 'hbsnoe'); yf = y + sy * 0.135
    for z, c in ((3.12, (214, 48, 36)), (2.82, (196, 136, 34)), (2.52, (70, 226, 128))):
        F.plan([(x + 0.11 * math.cos(k * math.pi / 3), yf, z + 0.11 * math.sin(k * math.pi / 3)) for k in range(6)], c, (0, sy, 0)); F.bloc(x - 0.13, min(yf, yf + sy * 0.14), x + 0.13, max(yf, yf + sy * 0.14), z + 0.115, z + 0.14, (66, 74, 68), 'hb')
    solide(x, y, 0.1, 0.1, 'zone-feu', 3.4); mobilier.append(['feu', round(x, 2), round(y, 2), sy])

# --- T921 : arbres et vie. Repère du lieu, en mètres.
# décalage de chaque tronc le long du trottoir (y du relevé : décalage), 2 m au plus, None : arbre retiré : aucun ne passe devant un nom vu de face, de la chaussée
DECALES = {
    'N': {23.9: -0.5, 35.8: 1.8, 53.9: 0.4, 59.5: -0.2, 76.2: -0.4, 82.2: None, 93.7: -1.4, 131.2: -0.9, 137.2: -2.0, 147.6: -0.7, 153.4: -1.7, 177.8: 1.5, 183.3: 0.4, 189.0: -0.8, 224.8: -0.8,
          230.2: -1.7, 236.8: -1.1, 265.8: -0.1, 272.2: -2.0, 276.8: -1.2, 288.9: 0.6, 294.9: -0.7, 300.3: 1.9},
    'S': {43.9: -0.1, 83.2: -0.5, 88.4: -1.3, 100.8: -0.9, 169.6: -0.6, 200.7: -0.4, 208.7: 1.1, 213.4: 0.8, 224.8: 1.5, 229.1: 1.5, 234.1: 1.1, 239.1: 0.8, 334.6: -1.4}}
LAMPES = {'N': {83: 7.5, 128: 1.8, 198: 3.6, 224: 2.3, 276: -3.0, 302: 2.6}, 'S': {29: 2.8, 203: 1.4}}      # de même pour les réverbères (y arrondi)
# terrasses des cafés : côté, nu de la devanture au sol, de y0 à y1, distance de la première table au nu
TERRASSES = [('N', -16.25, 75.0, 80.2, 0.55), ('N', -16.25, 83.2, 89.8, 0.55), ('S', 16.2, 84.6, 93.4, 0.75), ('S', 16.2, 98.6, 104.8, 0.75),
             ('N', -17.0, 178.6, 183.4, 0.8), ('N', -17.05, 188.0, 191.8, 0.8), ('N', -17.2, 217.2, 225.6, 0.8), ('N', -17.3, 228.0, 234.4, 0.8), ('S', 17.6, 220.8, 228.8, 1.2),
             ('N', -17.4, 271.2, 281.2, 1.9), ('N', -14.35, 284.0, 290.8, 0.8), ('N', -14.4, 292.8, 301.4, 0.8), ('S', 14.5, 332.6, 341.8, 0.8), ('S', 17.35, 344.4, 351.8, 0.8)]
# mobilier du relevé de la Ville et d'OpenStreetMap : pièce, x, y (glissé d'un mètre et demi au plus)
RELEVE = [('abri', 11.0, 212.0), ('abri', -11.8, 268.0), ('arret', -14.55, 39.6), ('kiosque', 15.0, 124.0), ('kiosque', -11.6, 241.0), ('colonne', 12.4, 74.9), ('colonne', -11.2, 357.0)]
BANCS = [(-11.0, 278.6)]


def abri(F, solide, mobilier, x, y, sens):
    """Abri d'autobus sans affiche, dos à la façade, ouvert vers la chaussée (`sens` : signe de x vers elle) : toit mince, trois montants, lisse et banquette."""
    G, T_, d = (70, 78, 76), (58, 66, 66), -sens * 0.55
    for v in (-1.5, 0.0, 1.5): F.bloc(x + d - 0.04, y + v - 0.04, x + d + 0.04, y + v + 0.04, 0, 2.72, G, 'snoe')
    F.bloc(x - 0.75, y - 1.7, x + 0.75, y + 1.7, 2.72, 2.82, T_, 'hbsnoe')
    for z in (0.9, 1.5): F.bloc(x + d - 0.02, y - 1.5, x + d + 0.02, y + 1.5, z, z + 0.06, G, 'hsnoe')
    F.bloc(x + d * 0.94 - 0.17, y - 1.1, x + d * 0.94 + 0.17, y + 1.1, 0.42, 0.48, (150, 116, 78), 'hbsnoe')
    for v in (-0.9, 0.9): F.bloc(x + d * 0.94 - 0.04, y + v - 0.04, x + d * 0.94 + 0.04, y + v + 0.04, 0, 0.42, G, 'snoe')
    solide(x + d, y, 0.25, 1.54, 'zone-abri', 2.8); mobilier.append(['abri', round(x, 2), round(y, 2), 0])


def arret(F, solide, mobilier, x, y, sens):
    """Poteau d'arrêt d'autobus : mât gris et drapeau rond, sans texte."""
    F.prisme(x, y, 0.05, 0.05, 0, 2.7, 5, (92, 100, 98)); F.bloc(x - 0.24, y - 0.03, x + 0.24, y + 0.03, 2.25, 2.7, (52, 122, 106), 'hbsnoe'); F.bloc(x - 0.16, y - 0.04, x + 0.16, y + 0.04, 1.1, 1.75, (206, 208, 200), 'hbsnoe')
    solide(x, y, 0.07, 0.07, 'zone-potelet', 2.7); mobilier.append(['arret', round(x, 2), round(y, 2), 0])


def construire(nom, fiche):
    """Constructeur du lieu (`paquet.constructeur`)."""
    import brouillon as BR

    class Lieu(BR.Brouillon):
        def __init__(self, *a):
            super().__init__(*a); FA = self.FA; nue = FA.rangee; self.mesures, self.faits = {}, set(); self.notables = NC.Notables(self)

            def rangee(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
                """Les maisons de `MAISONS` sur les fronts du boulevard ; les autres (rues de côté, pans coupés) à plat, croisées posées sur le mur : leur creux coûtait 3 900 triangles."""
                g = (x0, y0, x1, y1)
                if self.notables.prendre(*g): self.faits.add(g); return                 # T914 : Crédit lyonnais et Palais Berlitz
                L = math.dist(g[:2], g[2:]); cote = 'N' if nx > 0.95 else 'S' if nx < -0.95 else None
                if not cote or L < 4 or abs(x0) > 22 or genre != 'N' or g not in self.mesures: return nue(x0, y0, x1, y1, nx, ny, genre, min(relief, 1), graine, coupes, maisons, toit)
                if math.dist(g[:2], COIN[:2]) < 0.1: FA.refends(COIN[2], COIN[3], *g[:2], -0.42, 0.91)(0.0, math.dist(COIN[:2], COIN[2:]), 0.0, self.mesures[g][0][3]); self.solide(17.5, 108.45, 1.2, 0.3, 'zone-mur', 20.0, 0.91, 0.42)
                self.faits.add(g); tenu = FA.variantes, FA.sobre, FA.perces; FA.variantes, FA.sobre, FA.perces = True, True, 1; avant = [m.n() for m in HA.mailles(FA)]
                FA.front(x0, y0, x1, y1, nx, ny, maisons_de(cote, y0, y1, self.mesures[g]), max(toit, 7.5), graine, coupes, True); FA.variantes, FA.sobre, FA.perces = tenu
                for m, n0 in zip(HA.mailles(FA), avant):                               # croisées et portes reculées de `CREUX`
                    P = m.a['position']
                    for v in range(n0, m.n()):
                        if P[3 * v + 1] < 10.5 and -0.275 < (d := (P[3 * v] - x0) * nx + (-P[3 * v + 2] - y0) * ny) < -0.235: P[3 * v] -= nx * (CREUX + d); P[3 * v + 2] += ny * (CREUX + d)
                self.patiner(cote, avant)
            FA.rangee = rangee

        def arbres_releve(self, x0, x1, y0, y1):
            """T921 : chaque arbre à la hauteur du relevé, les platanes tirés entre trois teintes un peu jaunies (`style.essences`), le tronc décalé selon `DECALES`."""
            faits = {'N': set(), 'S': set()}; L = []
            for a in self.d['ville']['arbres']:
                x, y = a['p']; a = dict(a)
                if x0 <= x <= x1 and y0 <= y <= y1:
                    c = 'N' if x < 0 else 'S'; k = next((k for k in DECALES[c] if abs(k - y) < 0.3), None)
                    if k is not None: faits[c].add(k)
                    if k is not None and DECALES[c][k] is None: continue
                    if k is not None: a['p'] = [x, y + DECALES[c][k]]
                    if a.get('genre') == 'Platanus': a['genre'] = 'Platanus-%d' % (int(y * 7.3) % 3)
                L.append(a)
            for c in 'NS':
                if absents := set(DECALES[c]) - faits[c]: raise SystemExit('arbres décalés absents du relevé, côté %s : %s' % (c, sorted(absents)))
            garde = self.d['ville']['arbres']; self.d['ville']['arbres'] = L
            try: super().arbres_releve(x0, x1, y0, y1)
            finally: self.d['ville']['arbres'] = garde

        def le_long(self, pas, retrait, *a, **k):
            """T921 : les réverbères de `LAMPES` décalés le long du trottoir."""
            r = super().le_long(pas, retrait, *a, **k)
            return [(x, y + LAMPES['N' if x < 0 else 'S'].get(round(y), 0.0), *q) for x, y, *q in r] if (pas, retrait) == (26.0, 0.9) else r

        def meubler_rue(self):
            """T921 : le mobilier du relevé d'abord, puis les terrasses (par `BO.tables`, chaises en vrais sièges), puis la rue ordinaire, qui se pose dans ce qui reste."""
            for x, y in BANCS:
                n = len(self.mobilier); self.banc_simple(x, y, math.pi if x < 0 else 0.0)
                if len(self.mobilier) == n: raise SystemExit('banc sans place : (%.1f ; %.1f)' % (x, y))
            for nom, x, y in RELEVE:
                pts, ray = ([-1.2, 0.0, 1.2], 0.75) if nom == 'abri' else ([0.0], {'kiosque': 1.6, 'colonne': 0.9, 'arret': 0.15}[nom])
                q = next(((x + dx, y + dy) for dy in (0, 0.5, -0.5, 1, -1, 1.5, -1.5) for dx in (0, 0.4, -0.4, 0.8, -0.8) if self.p.lire(self.p.jouable, x + dx, y + dy) and all(self.ok(x + dx, y + dy + v, ray, bord=0.1) for v in pts)), None)
                if not q: raise SystemExit('%s sans place : (%.1f ; %.1f)' % (nom, x, y))
                F, s, m = self.boite(0.0)(*q)
                if nom in ('abri', 'arret'): globals()[nom](F, s, m, 0.0, 0.0, 1 if x < 0 else -1)
                else: getattr(BR.rue(F, s, m), nom)(0.0, 0.0)
                self.pris += [(q[0], q[1] + v, ray) for v in pts]; self.ombre(*q, 0.7, 1.7 if nom == 'abri' else 0.7, 2.4, 0.5)
            for c, x, a, b, d in TERRASSES: self.BO.tables.append((x, (a + b) / 2, 1.0 if c == 'N' else -1.0, 0.0, b - a, (d,)))
            super().meubler_rue()

        def patiner(self, cote, avant):
            """Les maisons de `PATINE` passent aux mailles du second ton (deux appels de plus au lieu, aucun programme), leurs reliefs de pierre à la même teinte."""
            FA, bornes = self.FA, [(max([q[0] for q in MAISONS[cote] if q[0] < e], default=-99.0), e) for e in PATINE[cote]]; dans = lambda y: any(a < y < b for a, b in bornes)
            for m, but, n0 in zip((FA.soleil, FA.dos), (FA.soleil_b, FA.dos_b), avant):
                P = m.a['position']; reste, sort = [], []
                for k in range(0, len(m.idx), 3): t = m.idx[k:k + 3]; (sort if min(t) >= n0 and dans(-sum(P[3 * i + 2] for i in t) / 3) else reste).extend(t)
                vus = {}; tailles = {c: len(v) // m.n() for c, v in m.a.items()}
                for i in sort:
                    if i not in vus: vus[i] = but.n(); [but.a[c].extend(m.a[c][i * k:i * k + k]) for c, k in tailles.items()]
                    but.idx.append(vus[i])
                garde = sorted(set(reste)); rang = {i: j for j, i in enumerate(garde)}; m.a.update({c: [x for i in garde for x in m.a[c][i * k:i * k + k]] for c, k in tailles.items()}); m.idx[:] = [rang[i] for i in reste]
            m = FA.P; P, C = m.a['position'], m.a['color']; k = len(C) // m.n()
            for v in range(avant[6], m.n()):
                if dans(-P[3 * v + 2]): C[k * v:k * v + 3] = [c * q for c, q in zip(C[k * v:k * v + 3], FC.TON_B)]

        def rendre(self):
            moi = self; garde = BR.BL, BR.HA, BR.rue
            def mesurer(bat, g, m): r = HA.maisons(bat, g, m); moi.mesures[tuple(g[:4])] = r; return r
            def etirer(M, avant, g, R, plat): return None if tuple(g[:4]) in moi.faits else HA.etirer(M, avant, g, R, plat)
            ep = self.p.epaisseur; self.p.epaisseur = lambda x0, y0, x1, y1, *a, **q: min(ep(x0, y0, x1, y1, *a, **q), 5.0 if math.dist(((x0 + x1) / 2, (y0 + y1) / 2), NC.Notables.DOREE[0]) < 16 else 99.0)      # T1326 : le pignon des voisins de la rue Taitbout, profond de 12 m, flottait au-dessus de la terrasse
            BR.BL, BR.HA = sys.modules[__name__], SimpleNamespace(corniche=lambda bat, q: moi.notables.noyau(bat, q) or HA.corniche(bat, q), maisons=mesurer, mailles=HA.mailles, etirer=etirer)
            def rue(F, solide, mobilier): R = garde[2](F, solide, mobilier); R.feu = lambda x, y, sy: feu(F, solide, mobilier, x, y, sy); return R
            BR.rue = rue
            try: return super().rendre()
            finally: BR.BL, BR.HA, BR.rue = garde

        def _matieres(self, mailles, textures, mats, copies):
            self.notables.verifier(); F = self.F                                   # le relief des devantures et les volumes dans les blocs du mobilier : autant d'appels de moins
            for m in (self.V, self.BO.V):
                if m is not F: n = F.n(); F.idx += [i + n for i in m.idx]; [v.extend(m.a[k]) for k, v in F.a.items()]; m.idx, m.a = [], {k: [] for k in m.a}
            return super()._matieres(mailles, textures, mats, copies)

    f = os.path.join(BR.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    if fiche['paquet']['style'].get('commerces') != places(): raise SystemExit('la fiche ne suit plus la liste des commerces : python3 tools/lieux/commun/boutiques_capucines.py, puis relancer')
    return Lieu(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'capucines', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); st = d['paquet']['style']
    st['commerces'] = places(); json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open(f, 'a').write('\n'); print('%d devantures dans %s' % (len(st['commerces']), f))
