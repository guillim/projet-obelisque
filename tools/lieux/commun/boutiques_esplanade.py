"""Devantures du lieu `esplanade` (T785, étape 5 ; relevé : docs/lieux/commerces.md) : ordinaires, sans nom peint, jusqu'à ce qu'un fichier de `numeros/`
(`LIEU = 'esplanade'`) dessine la sienne. Après toute retouche de `LISTE`, réécrire la fiche : python3 tools/lieux/commun/boutiques_esplanade.py."""
import json, os, sys

if __name__ == '__main__': sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'map')]

import boutiques as BO
import boutiques_boulevard as BL
import grand_magasin as GM
import numeros
from zones_outils import VERS_SOLEIL

PORTEE = 80                        # m : comme les encadrements de la rue, où passe le relief des devantures
RECUL = 1.0                        # m : les bandes vues de plus loin, derrière le décor des vitrines ; une façade de `numeros/` ne creuse pas plus de 0,95 m
RUES = {'FA': 135.4}               # x du nu des façades, repère du lieu : rue Fabert
BO.L_FEUILLE = 512                 # texels : la feuille des devantures, deux fois moins large qu'ailleurs (0,67 Mio par 256 de haut)
BRUN, ROUGE = (62, 42, 32), (190, 44, 36)
# (rue, y du lieu, façade en m, clef, nom relevé, métier, rang, ambiance (ici sans effet), retouches) : les champs de `boutiques_vignon.LISTE` ; largeurs estimées sur Panoramax
LISTE = [
    ('FA', 369.9, 9.0, 'nusa', 'Le Nusa', 'tables', 'E', 'K', dict(c=(222, 208, 180), cadre=BRUN, st=ROUGE, p=True, bas=0.62, fond='f-bistro', pieces=('table1', 'comptoir', 'table2'))),      # 36, rue Fabert
    ('FA', 424.5, 3.4, 'sandwicherie', 'Sandwicherie', 'pain', 'T', 'A', dict(c=(74, 76, 80), cadre=(30, 30, 32), st=ROUGE, bas=0.3, pieces=('pains', 'comptoir')))]      # 40 bis, rue Fabert
AMBIANCES = (('f-bistro', ('comptoir', 'table1')), ('f-feuilles', ('table2', 'comptoir')), ('f-salon', ('comptoir', 'table1')))
NU = numeros.charger('esplanade'); LISTE, RANGS = NU.appliquer(LISTE, AMBIANCES)
for i, (_, _, _, cle, _, metier, rang, _, o) in zip(RANGS, LISTE):
    BO.BOUTIQUES[cle] = BO.B(metier, rang, o.get('c', (60, 50, 44)), None, i, o.get('porte', 0.5), o.get('p', False), o.get('st'), None, o.get('bas', 0.42), o.get('cadre'), o.get('pieces'), o.get('fond'))


def places():
    """`style.commerces` : [[x, y], longueur, clef], repère du lieu, le milieu de chaque devanture au nu de sa façade."""
    return [[[RUES[rue], y], long, cle] for rue, y, long, cle, *_ in sorted(LISTE, key=lambda q: q[:2])]


def images():
    """Les plaques des numéros ; une trop large ferait chercher sa place sans fin (`boutiques.ranger`)."""
    r = NU.images(set(BO.PV.pieces())); larges = [n for n, q in r.items() if q[0].shape[1] > BO.L_FEUILLE - 12]
    if larges: raise SystemExit('esplanade : plaque de plus de %d texels de large : %s' % (BO.L_FEUILLE - 12, ', '.join(larges)))
    return r


class Devanture(BL.Devanture):
    """Une banne sans nom : son lambrequin est de la toile."""
    def boutique(self, s0, s1, H, cle, pierre): self.toile = BO.BOUTIQUES[cle]['store']; super().boutique(s0, s1, H, cle, pierre)

    def noms(self, s0, s1, z0, z1, d, ens, l, n=1):
        if ens: super().noms(s0, s1, z0, z1, d, ens, l, n)
        else: self.pan(s0, s1, z0, z1, d, self.toile)


class Boutiques(BL.Boutiques):
    """Le relief va dans les menuiseries de la rue et les bandes de loin dans les volumes (`verser`) : seuls le décor des vitrines et leur verre sont des appels de plus, à portée."""
    def __init__(self, V, O, liste, passage=False, arcades=(), plus=None): super().__init__(V, O, liste, passage, arcades, {**(plus or {}), **images()}); self.vus = set()

    @staticmethod
    def prop(cle): return BL.Boutiques.prop(cle) if BO.BOUTIQUES[cle]['ens'] else 1.0

    def poser(self, g, vides, pierre):
        x0, y0, x1, y1, nx, ny = g; F = Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self)
        G = Devanture(GM.Etal(self.loin, self.E[-1].O), (x0 - nx * RECUL, y0 - ny * RECUL), (x1 - nx * RECUL, y1 - ny * RECUL), self)
        for s0, s1, h, cle in vides:
            self.vus.add(cle)
            if cle in NU.facades: NU.facades[cle](F, s0, s1, h); bandes = NU.loin[cle]
            else:
                b = BO.BOUTIQUES[cle]; F.boutique(s0, s1, h, cle, pierre); mur = BO.PIERRE if b['pierre'] else b['c']
                bandes = [(0.0, 2.75, 0.0, (92, 76, 58)), (2.75, 3.3, 0.0, b['store'] or mur), (3.3, None, 0.0, mur)]
            for bas, haut, d, c in bandes: G.pan(s0, s1, bas, haut or h, d, c)

    def verser(self, joindre, relief, volumes):
        for m, autre in ((relief, self.V), (volumes, self.loin)): joindre(m, autre); autre.idx, autre.a = [], {k: [] for k in autre.a}

    def rendre(self, nom, fondu=True):
        absents = sorted({q[-1] for q in self.places} - self.vus)
        if absents: raise SystemExit('commerces sans façade à moins de 2 m : ' + ', '.join(absents))
        M, T, m = super().rendre(nom, fondu); return [dict(q, portee=PORTEE) for q in M if q['m'].tri()], T, m


if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'esplanade', 'fiche.json'); d = json.load(open(f, encoding='utf-8')); st = d['paquet']['style']
    st['boutiques'], st['commerces'] = 'boutiques_esplanade', places()
    with open(f, 'w', encoding='utf-8') as s: json.dump(d, s, ensure_ascii=False, indent=2); s.write('\n')
    print('%d devantures dans %s' % (len(st['commerces']), f))
