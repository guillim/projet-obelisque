"""Boulevard Haussmann vers l'ouest et place Saint-Augustin (T454) : une croisée de rues, plus ses trois monuments (dessin : `monuments.py`, `cavaliere.py`, T470) et ses grilles. Cotes :
docs/details-augustin.md. Constructeur `augustin` ; pièces en plus dans `style.pieces` : `eglise`, `chapelle`, `cavaliere`, `grille`, et `style.sable` (contours en sable)."""
import math

import atlas_monuments as AT
import atlas_serre as AS
import caches as CA
import cavaliere as CV
import cercle as CR
import croisee as C
import monuments as MO
import zones_tuileries_statues as ST
from copies import modele
from mobilier_jardin import banc
from repere import Repere, bandes, dedans
from sol_jardin import GRAIN_SABLE

FER = (44, 52, 48)
SABLE, ROSIER = (196, 182, 152), [0.92, 0.86, 0.76]                                     # linéaire : des roses blanches


def construire(nom, fiche):
    import json, os
    f = os.path.join(C.B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, textures, mats, *reste = Augustin(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); mats = [k for k in mats if any(e['mat'] == k['nom'] for e in mailles) or k['nom'] in ('z-sol', 'z-platane')]; la = {t for k in mats for t in k['tex'].values()}
    mailles = CA.retirer(nom, mailles)                                         # T570
    return (sim, vie, mailles, AS.serrer(mailles, [t for t in textures if t['nom'] in la or not t['nom'].startswith('route')], fiche['paquet']['style']['atlas_vide']), mats, *reste)


class Augustin(C.Croisee):
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); self.TM, self.statues = MO.Taille(self.O, {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}), []

    def _corps(self, R, x0, y0, x1, y1, h, ombre=None):
        """Le solide d'un corps de bâtiment et son ombre au sol (`ombre` : une autre hauteur, 0 pour aucune)."""
        R.solide((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 'zone-pavillon', h); h = h if ombre is None else ombre
        if h: self.ombre_poly([R.p(x0, y0), R.p(x1, y0), R.p(x1, y1), R.p(x0, y1)], h)

    def _edifice(self, v, dessin):
        """T554 : un édifice notable à l'emprise du relevé (`dans` : un point de son immeuble), sa masse pour les ombres, ses pieds de mur."""
        p = self.p; c = [tuple(q) for q in p.immeubles[next(i for i in p.exclus if dedans(p.immeubles[i][0], *v['dans'][0]))][0]]
        for xm, a, b in bandes(c, 1.5, min(q[0] for q in c), max(q[0] for q in c)): self.O.boite(xm - 0.75, a + 0.9, xm + 0.75, b - 0.9, 0, v['haut'])
        self.ombre_poly(c, v['haut'])
        for x0, y0, x1, y1 in dessin(self.TM, v, c): l = math.dist((x0, y0), (x1, y1)); self.murs_sol.append((x0, y0, x1, y1, (y1 - y0) / l, (x0 - x1) / l))

    def v_cercle(self, v): self._edifice(v, CR.cercle)

    def v_caserne(self, v): self._edifice(v, CR.caserne)

    def p_eglise(self, q):
        R = self.TM.R = self._place(q); MO.eglise(self.TM)
        for b in ((-11.9, 0, 11.9, 18, 33), (-16, 18, 16, 60, 26), (-19, 57, 19, 94, 45)): self._corps(R, *b)

    def p_chapelle(self, q):
        """L'enclos est ouvert : on entre par le passage du pavillon et on marche dans la cour jusqu'au perron ; galeries, chapelle et rosiers arrêtent."""
        R = self.TM.R = self._place(q); MO.chapelle(self.TM); a, c, p = MO.A_, MO.COUR, MO.PASSAGE; fin = MO.GAL0 + MO.PAS * MO.NB
        for s in (-1, 1):
            for x0, y0, x1, y1, h, o in ((p, -0.7, 4.6, 7.4, 10, None), (4.6, 0, a, 6.5, 6.5, None), (c, 6.5, a, fin, 5, 4), (4.4, 32.0, 6.9, 36.4, 1.8, None), (4.4, 36.4, a, 57, 2.7, None)): u, v = sorted((s * x0, s * x1)); self._corps(R, u, y0, v, y1, h, o)
            u, v = sorted((s * 1.95, s * 3.25)); R.solide((u + v) / 2, 19.3, (v - u) / 2, 9.8, 'zone-haie', 0.9); self.ombre_poly([R.p(u, 9.5), R.p(v, 9.5), R.p(v, 29.1), R.p(u, 29.1)], 0.8)
            cap = math.atan2(*R.v(0, 1)[::-1])
            for k in range(13):                                                    # rosiers blancs le long de l'allée
                x, y = R.p(s * 2.6, 10.25 + 1.5 * k); d = R.v(-s, 0); self.CO.touffe(x, y, 0.0, 1.62, 0.86, k + (s > 0), d, 2, True); self.CO.bouquets += [(x, y, 0.3, 0.95, 0.5, cap + e + 0.2 * (k % 3), 2, ROSIER, d, e > 0, True) for e in (-0.6, 0.6)]
        self._corps(R, -4.4, 32.0, 4.4, 36.4, 1.8, 0); self._corps(R, -4.4, 36.4, 4.4, 57, 13, None); self._corps(R, -6.8, 45, 6.8, 57.4, 14); self._corps(R, -4.6, 57, 4.6, 62.6, 9); self.prendre(*R.p(0, -4), 3.0); self.prendre(*R.p(0, 20), 13.0)
        for x, y, d in ((21.4, 5.2, 0), (21.4, 16.3, 0), (21.4, 25.0, 0), (10.2, -5.0, -90), (15.8, -5.0, -90), (-10.2, -5.0, -90)): self.cuit('banc', banc, *R.p(x, y), math.radians(q['cap'] + d), 1.0, 0.9, (0.3, 0.9), (0.5, 0.5, 0.8, 0.7), 'banc')      # bancs du relevé, au pied des galeries
        self.gazons = [[R.p(s * x, y) for x, y in ((1.75, 9.0), (9.6, 9.0), (9.6, 29.6), (1.75, 29.6))] for s in (-1, 1)]

    def p_cavaliere(self, q):
        """Cavalière de bronze, épée levée, sur son piédestal ; le cheval va vers x. Une grille basse autour."""
        R = self.TM.R = self._place(q); H = 2.8; MO.socle(self.TM, H); self.statues += [q['x'], H + 0.06, -q['y'], math.radians(q['cap']), CV.ECH]
        self._grille([R.p(*p) for p in ((-4.6, -2.6), (4.6, -2.6), (4.6, 2.6), (-4.6, 2.6), (-4.6, -2.6))], 0.9, False); R.solide(0, 0, 4.65, 2.65, 'zone-pavillon', 1.0); self.prendre(q['x'], q['y'], 5.2)
        self.ombre_poly([R.p(*p) for p in ((-1.6, -0.7), (1.6, -0.7), (1.6, 0.7), (-1.6, 0.7))], 5.0)

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies); V = [e for e in mailles if e['nom'].startswith(self.nom + '-volumes')]; mailles[:] = [e for e in mailles if e not in V] + [dict(nom=self.nom + '-volumes', mat='vcFlat', m=self.V)]      # le peu de relief qui reste : un appel, pas trois
        textures += AT.textures(); mats += AT.mats()
        mailles += [dict(nom=self.nom + k, mat='z-monument' + d, m=m) for k, d, m in (('-monuments', '', self.TM.soleil), ('-monuments-dos', '-dos', self.TM.dos))]
        mats.append(dict(nom='z-statue', base='bois-arbre', tex={'uEcorce': 'grain'})); textures.append(dict(nom='grain', l=256, h=256, c=1, data=ST.grain(), rep=1, aniso=2))
        mailles += [modele('cavaliere' + k, 'z-statue', lambda m, p=p: CV.verser(m, p)) for k, p in (('', 1), ('-loin', 0))]; copies.append(dict(nom='i-cavaliere', modele='cavaliere', mat='z-statue', niveaux=[['cavaliere-loin', 32.0]], poses=self.statues))

    def _grille(self, pts, h, solide=True):
        """Grille de fer : montants tous les 2,4 m, deux lisses, barreaux plats tous les 60 cm (à l'estime)."""
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 0.3: continue
            R = Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide); n = max(1, round(L / 2.4))
            for z in (0.12, h - 0.16):
                for s in (-1, 1): R.plan([(0, 0.02 * s, z), (L, 0.02 * s, z), (L, 0.02 * s, z + 0.06), (0, 0.02 * s, z + 0.06)], FER, (0, s, 0))
            for k in range(n + 1): x = L * k / n; [R.plan([(x - 0.04, 0.03 * s, 0), (x + 0.04, 0.03 * s, 0), (x + 0.04, 0.03 * s, h + 0.08), (x - 0.04, 0.03 * s, h + 0.08)], FER, (0, s, 0)) for s in (-1, 1)]
            m = max(1, round(L / 0.6))
            for k in range(m): x = L * (k + 0.5) / m; R.plan([(x - 0.014, 0, 0.12), (x + 0.014, 0, 0.12), (x + 0.014, 0, h), (x - 0.014, 0, h)], FER, (0, 1 if k % 2 else -1, 0))
            if solide: R.solide(L / 2, 0, L / 2, 0.06, 'zone-borne', h)
            self.barres += [(a[0] + (b[0] - a[0]) * k / m, a[1] + (b[1] - a[1]) * k / m) for k in range(m + 1)]

    def p_grille(self, q): self._grille([tuple(p) for p in q['pts']], q['haut'])

    def clore(self):
        """Les grilles d'abord : là où elles passent, rien d'autre ne ferme."""
        for q in self.st.get('pieces', []):
            if q['genre'] == 'grille': self.p_grille(q)
            if q['genre'] == 'eglise': R = self._place(q); self.barres += [R.p(-12 + 0.5 * k, -1.1) for k in range(49)]     # ses marches arrêtent
        self.st = {**self.st, 'pieces': [q for q in self.st.get('pieces', []) if q['genre'] != 'grille']}; super().clore()

    def fermer_rue(self, u, w):
        """La barrière basse de la rue du Havre d'un bout à l'autre, trottoirs compris : quatre fois moins de triangles que des potelets.
        T570 : sa seule face visible, celle de l'aire, sous les commerces du boulevard."""
        L = math.dist(u, w); n = ((u[1] - w[1]) / L, (w[0] - u[0]) / L); m = ((u[0] + w[0]) / 2, (u[1] + w[1]) / 2); ici = lambda s: any(C.B.PLN.dans_boite(b, m[0] - q * n[0], m[1] - q * n[1], 0) for b in self.aire for q in (s, 2.5 * s))
        if not ici(1.2) and ici(-1.2): u, w = w, u
        C.GA.barriere(Repere(self.F, *u, math.atan2(w[1] - u[1], w[0] - u[0]), self.solide), L, pas=2.6, dos=False)

    def peindre_sol(self):
        self.p.herbe |= self.p.masque(self.gazons); super().peindre_sol(); Fe, p = self.Fe, self.p; s = Fe.lire(p, p.masque(self.st.get('sable', [])) & ~p.herbe)
        Fe.rgb[s] = [v * self.st.get('clarte', 1.2) * 0.9 for v in SABLE]; Fe.masque[s] = (0, 0, GRAIN_SABLE, 0); Fe.bruit(3.0, 0.03, 45)
