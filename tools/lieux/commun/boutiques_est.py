"""Commerces de l'est du boulevard Haussmann (T569, docs/lieux/opera.md) : le troisième grand magasin (la Maison et les halles), les boutiques qui ferment la
vue au-delà du carrefour, et la feuille qu'ils partagent avec le siège de la banque (`siege_banque.py`). La fiche du lieu dit où : `style.commerces_est`,
mêmes lignes que `style.commerces` (`boutiques.py`). Feuille et maillages à part de ceux de l'ouest : aucun des deux paquets ne porte la feuille de l'autre."""
import math

import numpy as np
from PIL import Image

import boutiques as BO
import devantures as DV
import enseignes_rue as ER
import grand_magasin as GM
import pieces_vitrine as PV
import siege_banque as SB
from boutiques import B
from enseignes_rue import BLANC, NOIR, E
from facades import RENVOI
from silhouettes import teinte
from zones_outils import VERS_SOLEIL, webp

ROUGE, FONTE, FUMEE = (166, 32, 42), (38, 38, 42), (92, 112, 118)
LAMPE = (255, 226, 160)


def f_halles(t):
    """Halle gourmande : mur rouge, étagères de bocaux, trois lampes rondes au-dessus de l'étal."""
    t.rect(0, 0, 3.5, 2.3, (150, 28, 34)); t.rect(0, 0, 3.5, 0.9, (92, 20, 26)); t.rect(0, 0.86, 3.5, 0.95, (226, 196, 150))
    for z in (1.32, 1.72):
        t.rect(0.1, z - 0.04, 3.4, z, (96, 22, 26))
        for k in range(17): c = ((232, 178, 74), (244, 232, 206), (104, 134, 72), (206, 92, 44), (120, 66, 40))[(k * 3 + int(z * 10)) % 5]; t.rect(0.16 + 0.19 * k, z, 0.29 + 0.19 * k, z + 0.16 + 0.05 * (k * 7 % 3), c, 0.02)
    for x in (0.6, 1.75, 2.9): t.rect(x - 0.012, 2.12, x + 0.012, 2.3, (40, 30, 30)); t.ell(x, 2.02, 0.19, 0.17, (255, 196, 88)); t.ell(x, 2.02, 0.13, 0.12, (255, 240, 200))


def f_logis(t):
    """Un intérieur de la Maison : mur bleu canard, étagère de vaisselle, tableaux, suspension."""
    t.rect(0, 0, 3.5, 2.3, (52, 96, 102)); t.rect(0, 0, 3.5, 0.12, (222, 214, 198)); t.rect(0.2, 0.5, 1.45, 2.05, (214, 178, 128), 0.02); t.rect(0.26, 0.56, 1.39, 1.99, (120, 84, 60))
    for j in range(4):
        z = 0.58 + 0.36 * j; t.rect(0.26, z - 0.03, 1.39, z, (214, 178, 128))
        for k in range(5): c = ((244, 240, 230), (226, 130, 92), (96, 146, 170), (240, 202, 110))[(k + j * 2) % 4]; t.rect(0.33 + 0.21 * k, z, 0.47 + 0.21 * k, z + 0.14 + 0.07 * ((k + j) % 3), c, 0.03)
    for x, z, l, h, c in ((1.75, 1.2, 0.5, 0.66, (240, 200, 120)), (2.35, 1.42, 0.7, 0.46, (232, 122, 90)), (2.38, 1.0, 0.36, 0.34, (244, 238, 224))): t.rect(x, z, x + l, z + h, (240, 232, 214)); t.rect(x + 0.05, z + 0.05, x + l - 0.05, z + h - 0.05, c); t.ell(x + l / 2, z + h / 2, l * 0.2, h * 0.24, teinte(c, 0.7))
    t.rect(2.98, 1.98, 3.0, 2.3, (40, 40, 44)); t.poly([(2.72, 1.74), (3.26, 1.74), (3.12, 2.0), (2.86, 2.0)], (244, 214, 150)); t.ell(2.99, 1.73, 0.16, 0.05, (255, 246, 216))


PV.FONDS.update({'f-halles': ((150, 28, 34), (150, 28, 34), f_halles), 'f-logis': ((52, 96, 102), (52, 96, 102), f_logis)})
PV.METIERS.update({'halles': (('f-halles',), (112, 60, 44), (134, 30, 36), ('comptoir', 'pains', 'bocaux', 'plateaux', 'macarons', 'coffrets')),
                   'maison': (('f-logis', 'f-cuisine'), (196, 160, 120), (206, 200, 184), ('canape', 'lampe1', 'cocottes1', 'fauteuil', 'tissus', 'table1', 'lampe2', 'cocottes2'))})
ER.RUE.update({
    'fay-maison': E('LAFAYOTTE MAISON', (24, 23, 26), (222, 214, 200), 'baton', 0.17, 0.26, part=0.62), 'fay-halles': E('LAFAYOTTE GOURMET', (24, 23, 26), (222, 214, 200), 'baton', 0.17, 0.26, part=0.62),
    'fay-angle': E('Galeries Lafayotte', (172, 34, 44), (252, 244, 230), 'main', 0.18, 0.12, 0.26, part=0.66), 'mila': E('H&N', (238, 234, 226), (206, 28, 44), 'main', 0.2, 0.12, 0.28, part=0.72),
    'etamine-est': E('Étame', (196, 34, 48), BLANC, 'plume', 0.19, 0.2, part=0.66), 'sephirine': E('SÉPHOLA', (20, 19, 21), BLANC, 'baton', 0.18, 0.5, part=0.6), 'laguna': E('BODEGA VENETA', (44, 74, 58), (240, 230, 204), 'baton', 0.17, 0.24, part=0.6),
    'unikoto': E('UNIKLO', (214, 30, 40), BLANC, 'baton', 0.24, 0.2, part=0.66), 'eglantier': E("Flores", (120, 34, 38), (250, 224, 170), 'plume', 0.17, 0.16)})
SOMBRE = dict(cadre=FONTE, bas=0.16)
BO.BOUTIQUES.update({
    'fay-maison': B('maison', 'P', FONTE, 'fay-maison', **SOMBRE), 'fay-halles': B('halles', 'P', FONTE, 'fay-halles', **SOMBRE), 'fay-angle': B('maison', 'E', FONTE, 'fay-angle', **SOMBRE),
    'mila': B('mode', 'E', (30, 28, 30), 'mila', 1, bas=0.15, fond='f-blanc', pieces=('robe1', 'manteau1', 'tailleur2')), 'etamine-est': B('lingerie', 'E', (222, 214, 200), 'etamine-est', cadre=(196, 34, 48), bas=0.2, fond='f-rose', pieces=('dessous1', 'dessous2')),
    'sephirine': B('beaute', 'E', (24, 23, 25), 'sephirine', bas=0.3, cadre=(210, 206, 200), fond='f-flacons'), 'laguna': B('sacs', 'T', (44, 74, 58), 'laguna', bas=0.3, fond='f-sable'), 'unikoto': B('mode', 'T', (232, 228, 220), 'unikoto', fond='f-blanc', pieces=('robe1', 'chemise1')),
    'eglantier': B('cafe', 'T', (112, 36, 38), 'eglantier', store=(120, 34, 38)), 'a-louer': B('vide', 'T', (62, 62, 66), pierre=False, porte=0.8)})
LOIN = {'mila': 1.5, 'etamine-est': 1.4, 'sephirine': 1.3, 'laguna': 1.0}          # hauteur du grand panneau
MAGASIN = {'fay-maison', 'fay-halles', 'fay-angle'}
Z_VERRE, Z_NOM, Z_MARQUISE, AVANCE = 3.3, 3.92, 4.02, 2.6                          # linteau des baies, haut du bandeau au nom, dessous de la marquise, sa profondeur


class Est(BO.Boutiques):
    """Les commerces de l'est, le siège et leur feuille."""
    def __init__(self, V, O, liste, EM): super().__init__(V, O, liste, plus={**SB.carreaux(), 'f-cuisine': PV.pieces()['f-cuisine']}); self.Eb, self.EM = GM.Etal(V, O), EM

    def poser(self, g, vides, pierre):
        super().poser(g, [q for q in vides if q[3] not in MAGASIN], pierre); x0, y0, x1, y1, nx, ny = g
        for s0, s1, h, cle in vides:
            if cle in LOIN:                                                       # au-delà du carrefour, à 30 m et plus : le nom en grand sur l'entresol, lisible de la barrière
                F = BO.Devanture(self.E[1 if nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > 0.3 else -1], (x0, y0), (x1, y1), self); c = BO.BOUTIQUES[cle]; l = min(self.prop(cle) * LOIN[cle], s1 - s0 - 0.3); m, z = (s0 + s1) / 2, 4.3; h = l / self.prop(cle)
                F.noms(m - l / 2, m + l / 2, z, z + h, 0.22, c['ens'], l); F.bloc(m - l / 2, m + l / 2, 0.0, 0.22, z, z + h, ER.RUE[c['ens']][1], 'gdhb')
            if cle in MAGASIN: self.magasin(BO.Devanture(self.E[-1], (x0, y0), (x1, y1), self), s0, s1, h, cle, pierre)

    def magasin(self, F, s0, s1, H, cle, pierre):
        """Rez-de-chaussée du magasin, d'après photos : piles de pierre à refends, grandes baies de fonte noire où l'on voit loin, le nom en gris sur la traverse, et
        devant, d'un bout à l'autre, une marquise plate de fer et de verre."""
        L = s1 - s0; q = F.q; b = BO.BOUTIQUES[cle]; angle = cle == 'fay-angle'; n = max(1, round(L / 5.6)); p = L / n; k0 = 0
        for k in range(n):
            a, e = s0 + p * k, s0 + p * (k + 1); large = min(p - 0.9, 4.7 if (k + (cle == 'fay-halles')) % 2 == 0 else 3.9) if not angle else p - 0.5; m = (a + e) / 2; u, v = m - large / 2, m + large / 2
            pierre(a, u, 0.0, H); pierre(v, e, 0.0, H); fond, sol, mur, P = BO.garnir({**b, 'rang0': b['rang0'] + k}); entree = angle or k % 3 == 1; w = 1.5 if entree else 0.0
            F.pan(u, v, Z_VERRE, H, 0.05, FONTE); F.plat(u, v, -0.05, 0.05, Z_VERRE, FONTE, False); l = min(self.prop(cle) * 0.5, large - 0.3) if not angle else 0
            if l: h = l / self.prop(cle) / 2; F.noms(m - l / 2, m + l / 2, Z_VERRE + 0.33 - h, Z_VERRE + 0.33 + h, 0.07, b['ens'], l)
            for x, y, porte in ([(u, m - w / 2, False), (m - w / 2, m + w / 2, True), (m + w / 2, v, False)] if entree else [(u, v, False)]):
                if y - x < 0.3: continue
                if porte: F.porte(x, y, Z_VERRE, FONTE, fond, sol, mur); continue
                z = b['bas']; F.pan(x, y, 0.0, z, 0.03, FONTE); F.plat(x, y, 0.0, 0.03, z, teinte(FONTE, 1.4)); F.boite(x, y, z, Z_VERRE, 1.3, fond, sol, mur); F.verre(x, y, z, Z_VERRE, 0.0, True, 1.3); k0 = F.etaler(x, y, z, 1.3, P, 'P', k0)
                c = max(1, math.ceil((y - x) / 1.7)); [F.pan(max(x, i - 0.03), min(y, i + 0.03), z, Z_VERRE, 0.05, teinte(FONTE, 1.25)) for i in (x + (y - x) * j / c for j in range(c + 1))]; F.pan(x, y, 2.55, 2.61, 0.05, teinte(FONTE, 1.25))
            for x, g in ((u, -1), (v, 1)): F.joue(x, -0.03, 0.05, 0.0, H, FONTE, g); F.joue(x, -0.3, 0.0, 0.0, Z_VERRE, BO.PIERRE, -g)
        self.marquise(F, s0, s1)
        h = 0.72; l = ER.prop('fay-angle') * h; Z = GM.Front(self.EM, F.a, F.q(F.L, 0.0, 0.0)[:2]); n = 0 if angle else max(1, round(L / 15))
        for k in range(n):                                                       # panneau rouge debout sur la rive de la marquise, puis une bannière : la famille du magasin d'en face
            m = s0 + L * (k + 0.5) / n; a, e = m - l / 2, m + l / 2; z = Z_MARQUISE + 0.2; F.noms(a, e, z, z + h, AVANCE + 0.05, 'fay-angle', l); F.bloc(a, e, AVANCE - 0.05, AVANCE + 0.05, z, z + h, ROUGE, 'gdh'); F.E.rel([F.q(a, AVANCE - 0.05, z), F.q(e, AVANCE - 0.05, z), F.q(e, AVANCE - 0.05, z + h), F.q(a, AVANCE - 0.05, z + h)], (-F.n[0], -F.n[1], 0), ROUGE)
            DV.banniere(Z, s0 + L * (k + (0.98 if k == n - 1 else 1.0)) / n - 0.3, 8.0, 'ban-rouge', 0.95, 2.05)

    def marquise(self, F, s0, s1):
        n = max(1, round((s1 - s0) / 1.4)); w = (s1 - s0) / n; z = Z_MARQUISE
        F.plat(s0, s1, 0.0, AVANCE, z + 0.16, FUMEE); F.plat(s0, s1, 0.0, AVANCE, z + 0.05, (150, 160, 158), False, 0.8, lampe=True); F.bloc(s0, s1, AVANCE - 0.02, AVANCE + 0.06, z - 0.06, z + 0.2, FONTE, 'fgdhb')
        for k in range(n + 1): s = min(s1 - 0.04, max(s0 + 0.04, s0 + w * k)); F.plat(s - 0.04, s + 0.04, 0.0, AVANCE, z, FONTE, False); F.joue(s - 0.04, 0.0, AVANCE, z, z + 0.05, FONTE, -1); F.joue(s + 0.04, 0.0, AVANCE, z, z + 0.05, FONTE, 1)
        for k in range(n): s = s0 + w * (k + 0.5); F.plat(s - 0.07, s + 0.07, AVANCE * 0.6, AVANCE * 0.6 + 0.14, z + 0.045, LAMPE, False, 4.0, lampe=True)
        F.E.couverts.append([F.q(*v, 0)[:2] for v in ((s0, 0), (s0, AVANCE), (s1, AVANCE), (s1, 0))])

    def rendre(self, nom):
        """(maillages, textures, matières). Trois lumières : l'ombre du boulevard, les vitrines au soleil, la pierre au soleil ; les glaces vont avec celles des magasins."""
        A = np.full((self.h, BO.L_FEUILLE, 3), 128, np.uint8); M = np.zeros((self.h // 4, BO.L_FEUILLE // 4, 4), np.uint8); M[..., 1] = 190; M[..., 3] = 255; verres = SB.masques()
        for n, (a, _) in self.images.items():
            x, y, w, h = self.cases['|' + n]; A[y:y + h, x:x + w] = a
            if n in verres: c = verres[n]; Y, X = np.arange((y + 2) // 4 + 1, (y + h - 2) // 4), np.arange((x + 2) // 4 + 1, (x + w - 2) // 4); g = c[np.clip(Y * 4 + 2 - y - 2, 0, c.shape[0] - 1)][:, np.clip(X * 4 + 2 - x - 2, 0, c.shape[1] - 1)]; M[Y[0]:Y[-1] + 1, X[0]:X[-1] + 1][g] = (0, 120, 50, 255)
        t = {'map': 'est', 'roughnessMap': 'est-m', 'metalnessMap': 'est-m'}; ombre = self.Eb.rasant; n0 = ombre.n(); o = self.E[-1].rasant; [ombre.a[k].extend(v) for k, v in o.a.items()]; ombre.idx += [i + n0 for i in o.idx]
        L = [('ombre', ombre, RENVOI), ('vitrines', self.E[1].rasant, BO.SOLEIL), ('soleil', self.Eb.soleil, (1, 1, 1))]
        return ([dict(nom='%s-est-%s' % (nom, k), mat='z-est-' + k, m=m) for k, m, _ in L if m.tri()] + [dict(nom=nom + '-est-verre', mat='z-vitrine', m=self.E[1].verre, ordre=1), dict(nom=nom + '-est-relief', mat='vcFlat', m=self.V)],
                [dict(nom='est', l=BO.L_FEUILLE, h=self.h, c=0, data=webp(np.ascontiguousarray(A[::-1]), 84), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='est-m', l=BO.L_FEUILLE // 4, h=self.h // 4, c=4, data=np.ascontiguousarray(M[::-1]).tobytes(), plans=1, rep=0, aniso=1)],
                [dict(nom='z-est-' + k, base='t38-vitres', tex=t, coul=[round(v * BO.GAIN, 4) for v in c]) for k, m, c in L if m.tri()])
