"""T826, `notredame` : le brouillon, plus la cathédrale (cathedrale.py), posée sur son axe du relevé, les masses qui bordent le parvis (ile_cite.py) et son sol."""
import json, math, os

import numpy as np
from PIL import Image, ImageFilter

import brouillon as B
import caches as CA
import cathedrale as CT
import cathedrale_sculpture as CS
import facade_parvis as FCT
import facades as FC
import hotel_dieu_arriere as HA
import ile_cite as IC
import square_notredame as SQ
import vie_notredame as VN
from croisee import FeuilleCroisee
from repere import Repere, dedans
from sol_jardin import GRAIN_SABLE
from sol_suite import prolonger
from zones_outils import SLAB_H, Maille, ReliefRenvoi

# teintes finales, posées après la `clarte` du brouillon : dalles du parvis (gris clair et beige sur les photos de 2025), pavés de l'ancienne rue et traits sombres des maisons disparues (supposés)
PARVIS, RUE, BORD = (224, 214, 190), (212, 194, 160), (182, 167, 140)
# parvis dallé du relevé, mètres du jeu ; ancienne rue Neuve-Notre-Dame, dans l'axe du portail central : large de 7 m, tracé supposé droit
DALLES, ANCIENNE = (2297, -399, 2440, -288), (2318, -333.6, 2436.5, -326.6)


class NotreDame(B.Brouillon):
    # la feuille n'est plus pliée en deux : son repli laissait vides les deux tiers des texels
    FEUILLE = FeuilleCroisee

    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); self.FA.pieces = FCT.peindre
        # T993 : une rue que le relevé arrête deux mètres avant le bord du cadre
        self.p.chaussee |= self.p.masque([[self.rl.lieu(*q) for q in c] for c in self.st.get('chaussee_aussi', [])])

    def faire_aire(self):
        super().faire_aire()
        if hasattr(self.BO, 'brancher'): self.BO.brancher(self.FA, self.V, self.st['repere'])

    def volume_nu(self, v):
        if v['genre'] == 'cathedrale':
            x, y, rot = v['pose']; self.PI, self.PH = (ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4) for _ in range(2))
            self.ND = CT.Cathedrale(self.PI, self.V, self.O, *self.rl.lieu(x, y), math.radians(rot) - self.rl.a); self.ND.batir()
            for c, h in self.ND.emprises(): self.ombre_poly(c, h)
            self.pleins = self.pied_cathedrale(v); self.murs_sol += self.pleins
        elif v['genre'] == 'masse':
            m = IC.Masse(self.PH, self.V, self.O, self.p, self.rl, v, self.FA)
            for c, h in m.batir(self.contours(v)): self.ombre_poly(c, h)
            self.murs_sol += m.murs; self.pleins += m.murs
        elif v['genre'] == 'arriere':
            HA.Arriere(self.PH, self.V, self.O, self.rl, v, self.FA).batir()
            for m in v['murs']:
                if 'plein' in m: self.mur_plein(self.rl.lieu(*m['a']), self.rl.lieu(*m['b']), *m['plein'])
        else: super().volume_nu(v)

    def mur_plein(self, a, b, s0, s1):
        """Le morceau d'un mur de clôture que le joueur peut toucher : un solide de 50 cm derrière son parement."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); s = (s0 + s1) / 2; n = (t[1], -t[0]); self.solide(a[0] + t[0] * s - n[0] * 0.25, a[1] + t[1] * s - n[1] * 0.25, (s1 - s0) / 2, 0.25, 'zone-facade', 5, *t)
        P = lambda q: (a[0] + t[0] * q, a[1] + t[1] * q); m = (*P(s0), *P(s1), *n); self.murs_sol.append(m); self.pleins.append(m)

    def meubler_rue(self):
        # les massifs d'abord : candélabres et corbeilles les évitent
        self.VP = VN.VieParvis(self); self.SQ = SQ.Square(self, self.VP); self.SQ.poser(); g = self.SQ.bords(); self.murs_sol += g; self.pleins += g; self.VP.poser(); self.st = {**self.st, 'gens': VN.gens()}; super().meubler_rue()
        if 'point_zero' in self.st: self.point_zero(*self.rl.lieu(*self.st['point_zero']))

    def point_zero(self, x, y):
        """Point zéro des routes de France : une pierre ronde en quatre quartiers, un médaillon de bronze et sa rose à huit pointes, au ras des dalles."""
        R = Repere(self.V, x, y, -self.rl.a); rond = lambda r, z, n=12: [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for i in range(n)]
        R.plan(rond(0.72, SLAB_H + 0.012), (150, 142, 126), (0, 0, 1)); R.plan(rond(0.62, SLAB_H + 0.02), (206, 197, 178), (0, 0, 1)); R.plan(rond(0.26, SLAB_H + 0.028, 8), (112, 88, 50), (0, 0, 1))
        for i in range(8):
            a, l = math.pi * i / 4, 0.24 if i % 2 else 0.4; c, s = math.cos(a), math.sin(a)
            R.plan([(0.02 * c, 0.02 * s, SLAB_H + 0.036), (0.1 * c + 0.06 * s, 0.1 * s - 0.06 * c, SLAB_H + 0.036), (l * c, l * s, SLAB_H + 0.036), (0.1 * c - 0.06 * s, 0.1 * s + 0.06 * c, SLAB_H + 0.036)], (176, 142, 84), (0, 0, 1))

    def contours(self, v): return [self.p.immeubles[i][0] for i in sorted(self.p.exclus) if any(dedans(self.p.immeubles[i][0], *d) for d in v['dans'])]

    def pied_cathedrale(self, v):
        """Arêtes du relevé qui ferment l'aire : ni potelet ni barrière devant un mur. Les trois portails, creusés plus loin que l'arrêt du joueur, gardent les leurs."""
        r = []
        for c in self.contours(v):
            if IC.aire_signee(c) < 0: c = c[::-1]
            for a, b in zip(c, c[1:] + c[:1]):
                L = math.dist(a, b); x, y = self.rl.jeu((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
                if L < 0.4 or x < 2439.5 and L > 8: continue
                n = ((b[1] - a[1]) / L, (a[0] - b[0]) / L)
                if self.p.se_voit((*a, *b, *n)): r.append((*a, *b, *n))
        return r

    def mailler_sol(self):
        """Sans le mur de fond des façades (`facades.fonds`, 6,5 m peints du sol) derrière la cathédrale et les masses : leurs murs sont pleins, il ressortait devant les travées en mouchetures."""
        tous, pleins = self.murs_sol, set(self.pleins); self.murs_sol = [m for m in tous if m not in pleins]; sol = super().mailler_sol(); self.murs_sol = tous; prolonger(self, sol)
        return sol

    def peindre_sol(self):
        """Parvis : grandes dalles calculées par le shader (B et A du masque), l'ancienne rue en pavés de rangs, et le plan des maisons disparues en traits sombres (supposé) ; pierres changées, usure, chaleur de l'ombre."""
        super().peindre_sol(); Fe, p = self.Fe, self.p; X, Y = self.rl.jeu(Fe.x, Fe.y); L = lambda m: Fe.lire(p, m); boite = lambda q, e=0.0: (X > q[0] - e) & (X < q[2] + e) & (Y > q[1] - e) & (Y < q[3] + e)
        dal = boite(DALLES) & ~L(p.chaussee) & ~L(p.elargir(p.herbe, 0.25)) & ~L(p.bati); r = np.random.RandomState(826)
        flou = lambda m, k: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(k)), float) / 255
        # un texel n'est pas carré (0,29 m du sud au nord, 0,40 d'ouest en est) : les nappes sont tirées en mètres
        nappe = lambda m: np.asarray(Image.fromarray((r.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), Image.BICUBIC), float) / 255 - 0.5
        k = 1 + 0.10 * nappe(11.0) + 0.10 * nappe(3.0) + 0.07 * nappe(1.2)
        for _ in range(170):                                                      # reprises : quelques dalles d'une autre coupe, plus claires ou plus grises
            x, y = r.uniform(DALLES[0], DALLES[2]), r.uniform(DALLES[1], DALLES[3]); k[(np.abs(X - x) < r.choice([0.6, 1.2, 2.4])) & (np.abs(Y - y) < r.choice([0.6, 1.2]))] *= r.uniform(0.9, 1.06)
        T = np.empty(Fe.rgb.shape); T[:] = PARVIS; rue = boite(ANCIENNE); trait = np.zeros(rue.shape)
        # parcelles de 5 à 9 m sur 9 à 12 m de fond, de part et d'autre : leurs murs en bandes de dalles sombres
        for cote in (0, 1):
            x, y0, s = ANCIENNE[0], (ANCIENNE[1], ANCIENNE[3])[cote], (-1, 1)[cote]
            while x < ANCIENNE[2] - 6:
                l, f = r.uniform(5, 9), r.uniform(9, 12); e = (Y - y0) * s
                trait = np.maximum(trait, ((np.abs(X - x) < 0.2) & (e > 0) & (e < f)) | ((np.abs(e - f) < 0.22) & (X > x) & (X < x + l))); x += l
            trait = np.maximum(trait, (np.abs((Y - y0) * s - 0.3) < 0.25) & (X > ANCIENNE[0]) & (X < ANCIENNE[2]))
        T[rue] = RUE; T += (np.array(BORD) - T) * 0.7 * trait[..., None]
        # le passage : traces plus sombres du fil des visiteurs, de la porte aux portails
        fil = np.clip(1 - np.abs(Y + 345 - (X - 2300) * 0.11) / 7, 0, 1) * (0.5 + nappe(4.0)); k = k * (1 - 0.07 * np.clip(fil, 0, 1))
        a = flou(dal, 0.6)[..., None] * self.seuil(Fe)[..., None]; Fe.rgb += (T * k[..., None] - Fe.rgb) * a; Fe.masque[dal] = (0, 0, 255, 255); Fe.masque[dal & rue] = (0, 255, 0, 255)
        terre, bord, q = VN.terres(X, Y, dal); Fe.rgb[terre] = (np.array(VN.TERRE) * q[..., None])[terre]; Fe.rgb[bord] = VN.KERB; Fe.masque[terre] = (0, 0, GRAIN_SABLE, 0); Fe.masque[bord] = 0
        self.SQ.peindre(Fe, X, Y, L, p)
        # l'ombre du ciel tirait au bleu sur la pierre claire
        Fe.rgb *= 1 + (flou(Fe.ombre, 1.5) * dal)[..., None] * np.array([0.10, 0.02, -0.12])

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies)
        # T993, à l'œil rien ne change : le sol, la matière la plus chère, passe après ce qui le cache ; les volumes unis, la moins chère, passent avant ce qu'ils cachent
        for m in mailles:
            if m['nom'] == 'notredame-sol': m['ordre'] = 0.5
            elif m['nom'].startswith('notredame-volumes'): m['ordre'] = -0.5
        mats.append(dict(nom='z-cathedrale', base='bois-arbre', tex={'uEcorce': 'pierre-nd'})); textures.append(dict(nom='pierre-nd', l=CT.COTE, h=CT.COTE, c=1, data=CT.tuile(), rep=1, aniso=4))
        # T993 : les masses à part de l'église (un appel de plus) : des rues de la Cité et d'Arcole, ses 14 000 triangles hors champ étaient calculés pour rien
        for k, m in (('cathedrale', self.PI), ('masses', self.PH)): salir(m); mailles.append(dict(nom=k, mat='z-cathedrale', m=m)); copies.append(dict(nom='i-' + k, modele=k, mat='z-cathedrale', poses=self.ND.poses()))
        mats += CS.MATS; textures += CS.textures()
        s, v = self.ND.S.mailles(Maille, self.ND.R, CT.Z0, CT.ECH); mailles += [dict(nom='sculpture-nd', mat='z-nd-sculpture', m=s, modele=True), dict(nom='verre-nd', mat='z-nd-verre', m=v)]; copies.append(dict(nom='i-sculpture-nd', modele='sculpture-nd', mat='z-nd-sculpture', poses=self.ND.poses()))
        self.VP.rendre(mailles, textures, mats, copies); self.SQ.rendre(mailles, textures, mats)


def salir(m):
    """Pied des murs assombri et réchauffé (éclaboussures, contact) : par la couleur des sommets du bas, le dégradé monte jusqu'à la première coupe du mur."""
    P, N, C = (np.asarray(m.a[k], float).reshape(-1, 3) for k in ('position', 'normal', 'color')); bas = (P[:, 1] < 0.3) & (np.abs(N[:, 1]) < 0.3)
    C[bas] *= (0.74, 0.70, 0.64); m.a['color'] = C.reshape(-1).tolist()


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    N = NotreDame(nom, fiche, json.load(open(f, encoding='utf-8'))); sim, vie, mailles, *reste = N.rendre()
    # les pelouses sortent du brouillon dans le repère du lieu : les passants les lisent dans celui du jeu
    vie['pelouses'] = [[[round(v, 1) for v in N.rl.jeu(*q)] for q in c] for c in vie['pelouses']]
    # la pierre passe au repère de son modèle avant le tri de ce qu'on ne voit de nulle part, qui lit le paquet
    x, y, rot = next(v for v in N.st['volumes'] if v['genre'] == 'cathedrale')['pose']
    for e in mailles:
        if e['nom'] in ('cathedrale', 'masses'): e.update(m=CT.modele(e['m'], x, y, math.radians(rot)), modele=True)
    return (sim, vie, CA.retirer(nom, mailles, modeles={'cathedrale': CT.ECH, 'masses': CT.ECH, 'sculpture-nd': CT.ECH}), *reste)
