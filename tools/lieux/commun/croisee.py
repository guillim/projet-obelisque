"""Croisée de rues (T387) : brouillon d'un lieu à plusieurs tronçons, de caps différents, dans un seul repère tourné (`style.repere`).
Les boîtes de l'aire portent chacune leur angle ; le mobilier suit toutes les bordures ; les rues qui filent hors de l'aire se ferment
par des barrières basses de ville, jamais par des bacs plantés ; les voitures garées suivent des lignes données ; la feuille de sol est
d'un seul tenant (un cadre presque carré n'a rien à replier). Pièces : gare.py. Champs : docs/lieux/fiche.md, « Croisée de rues »."""
import json, math, os

import numpy as np

import brouillon as B
import bulle as BU
import contresens as CS
import facades as FC
import facade_gare as FG
import gare as GA
import impasse as IM
import lorette
import moncey as MC
import grand_magasin as GM
import oeuvres as OE
import plan_lieu as PLN
import plaque_mur as PM
import sol_lieu as SL
import vitrage as VT
import volumes as VO
from boutiques import PORTES
from mobilier_rue import rue
from repere import Repere, RepereLieu, aire_s, bandes, dedans, oreilles
from sol_jardin import sol_perce
from sol_lieu import LX, LY
from zones_outils import Maille


class FeuilleCroisee(SL.FeuilleLieu):
    """Feuille de sol tournée d'une seule colonne : `rendre` ne replie rien ; bordures et peinture gardent leurs pages dans le jeu."""
    def _droite(self, cadre, fond, taille):
        x0, x1, y0, y1 = cadre; self.pliee = self.tourne = False; self.W, self.H = taille; self.pli = y1
        self.LX, self.LY, self.X0, self.Y0 = x1 - x0 + 6.0, y1 - y0 + 6.0, x0 - 3.0, y0 - 3.0; self.ech = max(self.LX / LX, self.LY / LY)
        self.x = np.broadcast_to(self.X0 + (np.arange(self.W) + 0.5) / self.W * self.LX, (self.H, self.W)).copy()
        self.y = np.broadcast_to((self.Y0 + (np.arange(self.H) + 0.5) / self.H * self.LY)[:, None], (self.H, self.W)).copy()
        self.rgb = np.empty((self.H, self.W, 3)); self.rgb[:] = fond; self.masque = np.zeros((self.H, self.W, 4), np.uint8); self.masque[..., 1] = 255; self.ombre = np.zeros((self.H, self.W))
        c = [self.monde(x, y) for x in (x0, x1) for y in (y0, y1)]; self.origine = (min(q[0] for q in c), min(q[1] for q in c))

    def uv(self, x, y): return self.local(x, y)

    def rendre(self): plein, demi, masque = self.plans(); self.plein, self.masq = plein, masque; return self._cartes(plein, demi, masque, self.W, self.H)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    return Croisee(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre()


class Croisee(B.Brouillon):
    FEUILLE, FERMETURE_LEGERE, PAS_BARRIERE = FeuilleCroisee, True, 1.9      # `PAS_BARRIERE` : d'un poteau à l'autre des barrières de ville (`_bacs`)

    def __init__(self, nom, fiche, d):
        st = fiche['paquet']['style']; j = RepereLieu(*st['repere']).jeu
        # vérandas, kiosques et édicules du relevé ne sont pas des immeubles ; `bordures` ferme celles que la Ville laisse ouvertes
        d = {**d, 'batiments': [b for b in d['batiments'] if len(b.get('s', ())) > 2 and abs(aire_s(b['s'])) > 60 and not any(dedans([tuple(p) for p in b['s']], *j(*q)) for q in st.get('retirer', []))]}
        d['ville'] = {**d['ville'], 'bordures': d['ville']['bordures'] + [{'l': [list(j(*l[k:k + 2])) for k in range(0, len(l), 2)]} for l in st.get('bordures', [])]}
        super().__init__(nom, fiche, d); self.FA = FG.Monuments(self.O, self.F, 0.4); self.FA.souches_une = st.get('souches_une', 0); self.FA.salete = bool(st.get('salete')); self.FA.pied_nu = self.FA.salete and bool(st.get('pied_nu')); self.modeles, self.perces, self.bulle = [], set(), None   # T453 : modèles vus de près ; murs percés de vitres, sans mur de fond
        for q in st.get('bordures_aussi', []): self.p.chaussee |= self.p.chaussee_aux_bordures(*q)     # une voie que ses bordures séparent des autres
        self.p.chaussee &= ~self.p.masque(st.get('trottoirs_aussi', []))                                     # un parvis que la Ville ne borde pas de tous côtés
        q = st.get('profil', {})
        if q.get('baies'):
            # T654, étape 2 : baies de stationnement creusées dans le trottoir de droite (`profil.baies`), à pans coupés, le long de l'axe décalé
            ec = lambda y: float(np.interp(y, [k[0] for k in q['axe']], [k[1] for k in q['axe']])) if q.get('axe') else 0.0; xa, xb = q['droite'] - 0.4, q['fond']
            self.p.chaussee |= self.p.masque([[(xa + ec(a), a)] + [(xb + ec(y), y) for y in (a + 0.8, *np.linspace(a, b, int((b - a) / 4) + 2)[1:-1], b - 0.8)] + [(xa + ec(b), b)] for a, b in q['baies']])

    # --------------------------------------------------------------- volumes
    def volume_nu(self, v):
        f = getattr(self, 'v_' + v['genre'], None)
        return f(v) if f else super().volume_nu(v)

    def pieds(self, R, L):
        for x0, y0, x1, y1 in L: a, b = R.p(x0, y0), R.p(x1, y1); l = math.dist(a, b); self.murs_sol.append((*a, *b, (b[1] - a[1]) / l, -(b[0] - a[0]) / l))

    def masse(self, c, h):
        """Le volume qui fait de l'ombre : des bandes droites pour les murs, son contour pour le sol."""
        for xm, a, b in bandes(c, 4.0, min(q[0] for q in c), max(q[0] for q in c)): self.O.boite(xm - 2, a + 0.4, xm + 2, b, 0, h)
        self.ombre_poly(c, h)

    def v_eglise_loin(self, v):
        """Notre-Dame-de-Lorette, la même de tous les lieux qui la voient (`lorette.py`, B1080). `axe` [x, y, cap] : milieu du portail et sens de la nef ; `rue` : le sol que le lieu n'a pas."""
        lorette.poser(self.V, self.rl.lieu, v['axe'], v.get('rue'))

    def v_voisin(self, v):
        """Grand volume que dessine le lieu voisin : ici, son ombre seule (T402)."""
        p = self.p; self.masse(VO.emprise([q for i in p.exclus for q in p.immeubles[i][0] if any(dedans(p.immeubles[i][0], *d) for d in v['dans'])]), v['haut'])

    def v_gare(self, v):
        x, y, rot = v['axe']; R = FG.Rasant(self.FA.P, x, y, math.radians(rot)); (a, b), (c, d) = v['pavillons']; e, f, av = v['centre']; r = v['retrait']; P = lambda *q: [R.p(*k) for k in q]
        for m, h in ((P((a, 0.6), (b, 0.6), (b, 16), (a, 16)), v['haut'] + 4), (P((c, 0.6), (d, 0.6), (d, 16), (c, 16)), v['haut'] + 4), (P((d, r + 0.6), (a, r + 0.6), (a, 16), (d, 16)), v['haut_centre'])): self.masse(m, h)
        k = len(self.murs_sol); self.pieds(R, FG.gare(self.FA, R, v)); self.perces |= {tuple(m) for m in self.murs_sol[k:k + 5]}

    def v_hotel(self, v):
        """Îlot rectangulaire [x, y, demi-longueur, demi-profondeur, degrés], aux façades de l'atlas sur ses quatre côtés."""
        x, y, a, b, rot = v['ilot']; R = Repere(None, x, y, math.radians(rot)); c = [R.p(*q) for q in ((-a, -b), (a, -b), (a, b), (-a, b))]; h = FC.haut_maison(v['etages']); self.masse(c, h + 2)
        for i, (p, q) in enumerate(zip(c, c[1:] + c[:1])):
            L = math.dist(p, q); t = ((q[0] - p[0]) / L, (q[1] - p[1]) / L); n = (t[1], -t[0]); self.murs_sol.append((*p, *q, *n)); self.perces.add(self.murs_sol[-1]); r = math.atan2(t[1], t[0]); R = (FG.Rasant if i == 0 else Repere)(self.FA.P, *p, r); FG.hotel(self.FA, R, L, h, 40 + i, b)
            if i == 0 and 'arcades' in v: self.BO.arcades(p, q, R.nor(0, -1), max(3, round(L / 4.6)), v['arcades'])      # T557

    def v_bas(self, v):
        """Front bas le long de `front` [x0, y0, x1, y1], la rue à sa droite."""
        a, b = v['front'][:2], v['front'][2:]; R = GA.front(self.FA.P, a, b, self.solide); L = math.dist(a, b); self.masse([R.p(0, 0), R.p(L, 0), R.p(L, 12), R.p(0, 12)], v['haut']); FG.front_bas(self.FA, R, L, v['haut']); self.pieds(R, [(0, 0, L, 0)])

    def v_passage(self, v):
        """Immeuble ordinaire dont la travée `arche` [x0, y0, x1, y1] ouvre sur un passage couvert ; ses autres fronts dans `fronts`."""
        a, b = v['arche'][:2], v['arche'][2:]; h = FC.haut_maison(v['etages']); R = GA.front(self.FA.P, a, b); L = math.dist(a, b); FG.bouche_passage(self.FA, R, L, h); self.BO.entree(R, L, 7.0); self.pieds(R, [(0, 0, L / 2 - 2.7, 0), (L / 2 + 2.7, 0, L, 0)])
        self.murs_sol.append((*R.p(0, PORTES), *R.p(L, PORTES), *R.v(0, -1)))      # T571 : ses portes de verre ferment l'aire (sans ce mur, des potelets devant elles)
        self.masse(v['masse'], h)
        for i, (x0, y0, x1, y1) in enumerate(v['fronts']):
            l = math.dist((x0, y0), (x1, y1)); n = ((y1 - y0) / l, -(x1 - x0) / l); m = [(0.0, l, h, i % 3)]; self.FA.vitrines = self.BO.sur(x0, y0, x1, y1, *n); self.FA.front(x0, y0, x1, y1, *n, [(0.0, l, h, v['etages'] - 1, 'hrl'[i % 3], i % 3)], 8.0, 50 + i); self.murs_sol.append((x0, y0, x1, y1, *n)); self.rangees.append((x0, y0, x1, y1, *n, 50 + i, m, 8.0))
            if self.FA.vitrines: self.BO.poser((x0, y0, x1, y1, *n), self.FA.vides, self.FA.mur_nu); self.profonds.append(self.murs_sol[-1])      # T557

    # --------------------------------------------------------------- ce qui ferme, ce qui est garé
    def _bacs(self, a, b, n):
        L = math.dist(a, b); pres = self.p.elargir(self.p.bati, 0.75)                # contre un mur ou dedans, c'est lui qui arrête
        if L > 0.5 and not all(self.p.lire(pres, a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8) for k in range(9)): GA.barriere(Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide), L, pas=self.PAS_BARRIERE)

    def garees(self):
        """Voitures le long des lignes `garees_lignes` [x0, y0, x1, y1], dans leur sens, 5 m libres devant chacune (T300)."""
        p, r = self.p, []; dans = lambda x, y: any(PLN.dans_boite(b, x, y, 1.0) for b in self.aire)
        for x0, y0, x1, y1 in self.st.get('garees_lignes', []):
            L = math.dist((x0, y0), (x1, y1)); u = ((x1 - x0) / L, (y1 - y0) / L); s = 2.4
            while s < L - 2:
                x, y = x0 + u[0] * s, y0 + u[1] * s; bon = lambda e: dans(x + u[0] * e, y + u[1] * e) and p.lire(p.chaussee, x + u[0] * e, y + u[1] * e)
                if all(bon(e) for e in (-2.2, 0, 2.2, 5.0)) and all(math.dist((x, y), g) > 6 for g in self.passages): r.append([round(x, 2), round(y, 2), round(math.atan2(u[1], u[0]), 4), len(r) * 7 % 2, B.GARE[len(r) * 5 % len(B.GARE)] if x0 not in self.st.get('taxis', []) else (0xe6e4dc, 0xd9dbda, 0xc9ccc9)[len(r) % 3]])
                s += 7.6
        return r

    def le_long(self, pas, retrait, dec=0.0, mini=14.0, principal=True): return super().le_long(pas, retrait, dec, mini, False)

    # --------------------------------------------------------------- pièces posées à la main, avant le mobilier de rue
    def meubler_rue(self):
        for q in self.st.get('pieces', []): getattr(self, 'p_' + q['genre'])(q)
        for x, y, cap in self.st.get('mats_cap', []):                              # la tête du côté du cap donné
            if self.ok(x, y, 0.2): F, s, m = self.boite(math.radians(cap))(x, y); rue(F, s, m).mat(0.0, 0.0, 1.0); self.prendre(x, y, 0.3); self.ombre(x, y, 0.08, 0.08, 7.0, 0.6)
        for q in self.st.get('bancs_cap', []):                                    # un siège se lit le long de y dans le jeu (assis.ts) : ces bancs y sont remis
            if self.ok(q[0], q[1], 1.4): F, s, m = self.boite(-self.rl.a)(q[0], q[1]); rue(F, s, m).banc(0.0, 0.0, 3.6); self.prendre(q[0], q[1], 2.2); self.ombre(q[0], q[1], 0.5, 1.6, 0.8, 0.5)
        for x, y in self.st.get('kiosques', []):
            if self.ok(x, y, 1.6): self.R.kiosque(x, y); self.prendre(x, y, 3.0); self.ombre(x, y, 1.4, 1.4, 3.2, 0.7)
        super().meubler_rue()
        # T652 : double sens cyclable d'une rue tournée (après le mobilier, qui lit les passages dans `traits`)
        for q in self.st.get('contresens', []): self.traits += CS.traits(self.p, q, self.passages)

    def _matieres(self, mailles, textures, mats, copies):
        """T453 : les vitres à reflet, leurs ouvrants et les œuvres vus de près, et les baies peintes que seul le lieu voisin reprend (voisin.py)."""
        super()._matieres(mailles, textures, mats, copies); VI = self.FA.VT
        if VI.verre.tri():
            if self.bulle: VI.sol = BU.percer(BU.dallage(self.dalles_bulle, VI.case(VT.DALLES)), self.bulle[1])
            mailles.append(dict(nom=self.nom + '-verre', mat='z-verre', m=VI.maille())); textures.append(VT.texture(self.bulle[0])); mats.append(VT.MATIERE); m = OE.Metal(); VT.ouvrants(m); m.centrer(*VT.PIVOT); self.modeles.append(('ouvrants', m, VI.poses, VT.PORTEE))
            mailles += [dict(nom='du-voisin-' + k, mat={'soleil': 'z-mur', 'dos': 'z-mur-dos', 'ombre': 'z-mur-ombre'}[k], m=m, modele=True) for k, m in self.FA.loin.items() if m.tri()]
        if self.bulle: mailles.append(dict(nom=self.nom + '-bulle', mat='z-verre', m=BU.verre(*self.bulle, VI.case(VT.DOME)), ordre=1))      # après les autres vitres : on les voit au travers
        for nom, m, poses, portee in self.modeles: mailles.append(dict(nom=nom, mat='vcMetal', m=m, modele=True)); copies.append(dict(nom='i-' + nom, modele=nom, mat='vcMetal', niveaux=[['', portee]], poses=poses))

    def remettre(self, mailles, copies):
        super().remettre(mailles, copies); [(e['m'].a.pop('normal'), e['m'].attrs.pop('normal')) for e in mailles if e['mat'] == 'z-verre']      # les nappes de la place n'ont pas de normales

    def _place(self, q, cible=None): return Repere(cible or self.F, q['x'], q['y'], math.radians(q.get('cap', 0.0)), self.solide)

    def p_impasse(self, q): IM.poser(self, q)

    def p_plaques(self, q): PM.poser(self, q)

    def p_passerelle(self, q): GA.passerelle_fer(self.V, q)

    def p_bulle(self, q):
        """Bulle de verre au-dessus d'un accès au sous-sol (T581) : demi-axes `a` le long de x et `b`, hauteur `haut`, dallage du parvis dans `parvis` [x0, y0, x1, y1], `corbeilles` [[x, y]]."""
        x, y = q['x'], q['y']; b = BU.Bulle(q['a'], q['b'], q['haut']); R = Repere(self.V, x, y, 0.0); self.bulle = (b, R); BU.solides(b, R, self.solide); BU.cercle(self.V, R, b); self.prendre(x, y, q['a'] + 1); self.ombre(x, y, q['a'] * 0.75, q['b'] * 0.75, q['haut'] * 0.6, 0.16)
        self.modeles.append(('bulle-dedans', BU.dedans(b), [x, BU.PIVOT, -y, 0.0, 1.0], BU.PORTEE)); poses = []
        for u, v in q['corbeilles']:
            if self.ok(u, v, 0.4): poses += [u, SL.SLAB_H, -v, 0.0, 1.0]; self.solide(u, v, 0.3, 0.3, 'zone-corbeille', 1.0); self.prendre(u, v, 0.8); self.ombre(u, v, 0.25, 0.25, 0.9, 0.6); self.mobilier.append(['corbeille', u, v, 0])
        self.modeles.append(('corbeille-fil', BU.corbeille(), poses, 24.0)); p = self.p; x0, y0, x1, y1 = q['parvis']
        self.parvis = ~p.elargir(p.chaussee, 0.4) & ~p.bati & p.masque([[(x0, y0), (x1, y0), (x1, y1), (x0, y1)]]); self.dalles_bulle = [PLN.ponter(e, t) for e, t in p.contours(self.parvis, 0.9, 30.0)]

    def p_moncey(self, q): MC.monument(self, q)

    def p_hotel(self, q): self.FA.VT.enseigne(q['a'], q['b'], q['z'], q['haut'])

    def p_oeuvre(self, q, ray, haut):
        """Une œuvre de oeuvres.py : son décor toujours dessiné, et son modèle de près, retenu pour `_matieres`."""
        nom, m = getattr(OE, q['genre'])(self, q['x'], q['y'], q['cap']); self.modeles.append((nom, m, [q['x'], OE.PIVOT, -q['y'], math.radians(q['cap']), 1.0], OE.PORTEE)); self.prendre(q['x'], q['y'], ray + 0.8); self.ombre(q['x'], q['y'], ray * 0.8, ray * 0.8, haut, 0.75)

    def p_horloges(self, q): self.p_oeuvre(q, 0.8, 6.0)

    def p_valises(self, q): self.p_oeuvre(q, 1.6, 6.0)

    def p_potelets(self, q): GA.potelets(self.F, self.solide, q['a'], q['b'], q['n']); [self.prendre(q['a'][0] + (q['b'][0] - q['a'][0]) * k / (q['n'] - 1), q['a'][1] + (q['b'][1] - q['a'][1]) * k / (q['n'] - 1), 0.15) for k in range(q['n'])]

    def p_edicule(self, q): GA.edicule(self._place(q, self.V), q['hw'], q['hh'], q['haut'], self.FA.VT.claire); self.prendre(q['x'], q['y'], max(q['hw'], q['hh']) + 1); self.ombre(q['x'], q['y'], q['hw'], q['hh'], q['haut'], 0.6)

    def p_abri(self, q): GA.abri(self._place(q), lambda P: self.BO.E[1].verre.face(P, (0, 0, 1), uv=[(0.01, 0.51), (0.99, 0.51), (0.99, 0.99), (0.01, 0.99)])); self.prendre(q['x'], q['y'], 2.4); self.ombre(q['x'], q['y'], 2.0, 0.8, 2.4, 0.5)

    def p_autocar(self, q): GA.autocar(self._place(q)); self.ombre(q['x'], q['y'], 3.0, 1.5, 2.8, 0.7)

    # --------------------------------------------------------------- sol d'un seul tenant
    def peindre_sol(self):
        """T388 : au pas de 0,46 m, le grain de l'enrobé peint texel par texel devenait de grandes taches sombres : il ne reste ici que son usure
        lente, le grain fin vient du shader. Puis caniveaux, et calepinage des cours (`calepins` [[x, y, demi-largeur, demi-profondeur, degrés, pas]])."""
        pr, self.profil = self.profil, None; super().peindre_sol(); self.profil = pr; p, Fe = self.p, self.Fe; ch, util = Fe.lire(p, p.chaussee), Fe.rgb[..., 0] != 128
        def lisse(a, k):
            g = np.exp(-0.5 * (np.arange(-int(3 * k + 1), int(3 * k + 2)) / k) ** 2); g /= g.sum()
            for axe in (0, 1): a = np.apply_along_axis(np.convolve, axe, np.asarray(a, float), g, 'same')
            return a
        w = lisse(ch * 1.0, 2.5) + 1e-3; m = ch & util
        if m.any():
            moy = np.median(Fe.rgb[m], 0)
            for k in range(3): v = lisse(np.where(ch, Fe.rgb[..., k], 0), 2.5) / w; Fe.rgb[..., k] = np.where(m, moy[k] + (v - moy[k]) * 0.35 + (Fe.rgb[..., k] - v) * 0.1, Fe.rgb[..., k])
        rive = m & (lisse(ch * 1.0, 0.8) < 0.8); Fe.rgb[rive] *= 0.86
        if self.bulle: q = Fe.lire(p, self.parvis) & util; Fe.masque[q] = (0, 0, 255, 0); Fe.rgb[q] *= np.array([1.1, 1.1, 1.1])      # T581 : les dalles y sont celles de bulle.py, pas la grille du shader
        for x, y, hw, hh, rot, pas in self.st.get('calepins', []):
            c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot)); u, v = (Fe.x - x) * c + (Fe.y - y) * s, (Fe.y - y) * c - (Fe.x - x) * s
            b = (abs(u) < hw) & (abs(v) < hh) & ~ch & util; bande = ((u % pas) < 0.6) | ((v % pas) < 0.6); Fe.rgb[b] *= np.array([0.86, 0.895, 0.975]); Fe.rgb[b & bande] *= np.array([0.86, 0.86, 0.87]); Fe.rgb[b & ~bande & ((np.floor(u / pas) + np.floor(v / pas)) % 2 == 0)] *= np.array([1.05, 1.03, 0.98])
        # T652 : l'usure du profil vient après le lissage ci-dessus, qui n'en laissait qu'un dixième
        if self.profil: self.profil.user(Fe, ch)
        for q in self.st.get('contresens', []): CS.user(Fe, ch, q)

    def mailler_sol(self):
        p, Fe = self.p, self.Fe; sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); x0, x1, y0, y1 = p.cadre; sol_perce(sol, Fe.uv, [x0, x1], [(y0, y1)], [])
        for ext, trous in p.contours(~p.chaussee, 0.4, 6.0): SL.dalles(sol, Fe, [PLN.ponter(ext, trous)], oreilles)
        if self.bulle: sol = BU.percer(sol, self.bulle[1])
        uv = Fe.uv(*next((x, y) for x, y in ((p.X[i], p.Y[j]) for j in range(40, p.h, 37) for i in range(40, p.l, 37)) if p.lire(p.jouable & ~p.chaussee, x, y)))
        for m in self.murs_sol:
            if tuple(m) in self.perces: continue
            x0, y0, x1, y1, *n = m
            if m in self.profonds:                                                     # T570 : derrière les vitrines, pas devant leur fond peint ; plus court aux deux bouts, sinon il coupe la boutique du pan coupé voisin
                k = GM.FOND_VIT - 0.45; l = math.dist((x0, y0), (x1, y1)); u = min(k, max(0.0, l / 2 - 2.2)) / l; x0, y0, x1, y1 = x0 + (x1 - x0) * u - n[0] * k, y0 + (y1 - y0) * u - n[1] * k, x1 - (x1 - x0) * u - n[0] * k, y1 - (y1 - y0) * u - n[1] * k
            self.FA.fonds(sol, uv, x0, y0, x1, y1, *n)
        return sol
