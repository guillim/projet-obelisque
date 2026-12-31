"""Le Rond-Point des Champs-Élysées (T612, T625) : le brouillon `boulevard`, plus ses six bassins à jets, la fontaine du Cirque,
le théâtre du Rond-Point (`rondpoint_theatre.py`), ses fronts à la hauteur de chaque immeuble et leurs commerces
(`boutiques_rondpoint.py`). Le théâtre Marigny est dessiné par `champs` : ici son emprise reste vide. Cotes :
docs/details-rondpoint.md. Constructeur `rondpoint`."""
import json
import math
import os
import zlib

import numpy as np

import boutiques_rondpoint  # noqa: F401  (ses commerces entrent dans `BOUTIQUES`)
import brouillon as B
import caches as CA
import facades as FC
import fiches
import raccord as RA
import raccord_loin as RL
import rideau_taille as RT
import rondpoint_allees as AL
import rondpoint_jardin as JA
import rondpoint_theatre as TH
import rue_loin as RU
import sol_lieu as SL
import voisin as VS
import vue_lointaine as VL
from jardin import massif_solide
from repere import Repere, dedans
from sol_jardin import GRAIN_SABLE
from zones_outils import Maille, ReliefRenvoi, trancher

MARIGNY, THEATRE, CIRQUE = (-638.0, 84.0), (-782.0, -101.0), (-709.0, 87.0)       # un point dans chaque emprise du relevé
GRAND_PALAIS = (-640.0, -120.0)                                                      # T684 : son aile nord-ouest est dessinée par `champs` ; des immeubles posés sur son emprise la dépassaient
PALAIS_VISE = (-645, -95), (-700, -125), (-700, -200)                                # T701b : son angle nord-ouest, ce qu'on y regarde depuis les jardins
PIERRE = (208, 198, 176)
COEUR, PIED = (38, 58, 30), 0.012                                                # T701 : le coeur d'une haie, derrière ses feuilles ; son pied, au-dessus de ce que la caméra n'efface jamais (`DEVANT.ras`, 8 mm)
SABLE = (1.02, 0.95, 0.83)                                                          # T701 : la teinte du stabilisé, en produit sur le ton des dalles
GENRES = 'hlrat'                                                                  # d'une maison à sa voisine, jamais deux fois le même


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = RondPoint(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); return (sim, vie, CA.retirer(nom, mailles), *reste)      # T630 : sans les faces qu'on ne voit de nulle part (`rondpoint/caches.txt`)


def souder(m):
    """T701b : réunit les sommets identiques en tout, dans leur ordre ou dans celui où les triangles les prennent : le plus léger une fois comprimé. Même dessin, au bit près."""
    def poids(a, idx): return sum(len(zlib.compress(b.reshape(-1, c).T.tobytes(), 9)) for b, c in [(np.asarray(v, '<f4').view(np.uint8), 4 * m.attrs[k]) for k, v in a.items()] + [(np.asarray(idx, '<u2').view(np.uint8), 2)])
    n = m.n(); A = {k: np.asarray(v, float).reshape(n, -1) for k, v in m.a.items()}; I = np.array(m.idx, int)
    _, d, inv = np.unique(np.concatenate(list(A.values()), 1), axis=0, return_index=True, return_inverse=True); I = d[inv.reshape(-1)][I]; essais = [(m.a, m.idx)]
    for ordre in (np.unique(I), I[np.sort(np.unique(I, return_index=True)[1])]):
        r = np.zeros(n, int); r[ordre] = np.arange(len(ordre)); essais.append(({k: v[ordre].reshape(-1).tolist() for k, v in A.items()}, r[I].tolist()))
    m.a, m.idx = min(essais, key=lambda e: poids(*e))


class RondPoint(B.Brouillon):
    def __init__(self, nom, fiche, d):
        # premier jet : sous les budgets ; T625 : un `building=roof` du relevé est un abri sans murs, pas un immeuble de 20 m dans le jardin (B935)
        d = {**d, 'bancs': d['bancs'][::3], 'lampes': d['lampes'][::2], 'batiments': [b for b in d['batiments'] if b.get('building') != 'roof']}
        super().__init__(nom, fiche, d)
        self.a_part = {k: i for k, pt in (('marigny', MARIGNY), ('theatre', THEATRE), ('palais', GRAND_PALAIS)) for i, (c, _) in enumerate(self.p.immeubles) if dedans(c, *pt)}
        self.p.exclus = set(self.a_part.values()); self.rangs = self.p.rangees()
        for x0, y0, x1, y1 in self.st.get('fronts_en_plus', []):                 # T625 : un mur que le plan ne rend pas et qu'on voit du rond-point, entre deux rangées
            a = min((r[2:4] for r in self.rangs), key=lambda q: math.dist(q, (x0, y0))); b = min((r[:2] for r in self.rangs), key=lambda q: math.dist(q, (x1, y1))); L = math.dist(a, b); ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            self.rangs.append([*a, *b, uy, -ux, [(0.0, L, next(k for k, (c, _) in enumerate(self.p.immeubles) if dedans(c, (a[0] + b[0]) / 2 - uy * 2, (a[1] + b[1]) / 2 + ux * 2)))]])
        # T630 : des six grands massifs du relevé, près des bassins, il reste une plate-bande étroite ; le reste, et les deux petits, sont de la pelouse.
        p = self.p; self.haies, self.cloisons, self.r_haies = [], [], np.random.RandomState(701); self.massifs = sorted((JA.emprise(g) for g in p.fleurs if abs(JA.aire_s(g)) > 100), key=lambda P: math.atan2(P[0][1] + 2, P[0][0] + 896)); p.fleurs = []

    def allees(self):
        """T701 : les rangs taillés de l'avenue, et le sable sous eux au lieu de la pelouse. Pelouses au contour simplifié (1 m), le même pour la peinture
        du sol et pour sa bordure ; la peinture déborde de 0,5 m : au bord vrai le sol est vert franc, et la bordure couvre le dégradé."""
        p = self.p; self.gardes, self.en_rideau, lignes = AL.choisir(self.a_portee(), *self.st['allees']); self.sable = AL.sable(p, lignes); C = p.contours(p.herbe & ~self.sable, 1.0, 12.0)
        p.herbe = p.elargir(p.masque([c for c, _ in C]) & ~p.masque([t for _, T in C for t in T]), 0.5); self.bords = [q for c, T in C for q in [c] + T]

    def a_portee(self):
        """T630 : les arbres du relevé à moins de 8 m de l'aire, dans un ordre fixe ; les autres sont derrière les fronts.
        Ni sur le seuil de `champs` : le plan s'arrête à 6 m du bord, un tronc y serait sans solide."""
        y0, y1 = self.porte_large(); seuil = lambda x, y: x > self.s['x'] - 2.0 and y0 - 1 < y < y1 + 1
        return [a for a in sorted(self.d['ville']['arbres'], key=lambda a: (a['p'][1], a['p'][0])) if any(u - 8 < a['p'][0] < w + 8 and v - 8 < a['p'][1] < z + 8 for u, v, w, z, *_ in self.aire) and not seuil(*a['p'])]

    def en_rang(self, x, y): return (x, y) in self.en_rideau

    def arbres_releve(self, x0, x1, y0, y1):
        """T701 : les arbres choisis par `rondpoint_allees.py` (les 811 du relevé passent quatre fois le budget)."""
        tous, self.d['ville']['arbres'] = self.d['ville']['arbres'], self.gardes
        super().arbres_releve(x0, x1, y0, y1); self.d['ville']['arbres'] = tous

    def arbres_voisins(self):
        """T701 : les rideaux d'`elysees` se poursuivent ici : leurs derniers arbres comptent dans les rangs."""
        return [(x, y) for x, y, *_ in VS.copies('elysees', 'platanes') if x > self.porte_ouest()[0] - 30]

    def peindre_sol(self):
        """T701 : sous les rangs, le grain de sable du jeu et sa teinte, posée en produit pour garder les ombres déjà cuites."""
        super().peindre_sol(); Fe, p = self.Fe, self.p; q = Fe.lire(p, self.sable & ~p.herbe); Fe.masque[q] = (0, 0, GRAIN_SABLE, 0); Fe.rgb[q] *= np.array(SABLE)
        # le pied des haies : une ombre de contact, en produit sur le sol qu'elle couvre, qui les pose sur les dalles comme sur l'herbe. T701b : la terre brune d'avant
        # faisait de grandes taches floues (texel de 0,4 m) aux pieds du joueur quand la caméra, dos à la haie, l'efface.
        for a, b in self.haies:
            L = math.dist(a, b); t = ((Fe.x - a[0]) * (b[0] - a[0]) + (Fe.y - a[1]) * (b[1] - a[1])) / L; e = np.abs((Fe.y - a[1]) * (b[0] - a[0]) - (Fe.x - a[0]) * (b[1] - a[1])) / L
            Fe.rgb *= (1 - 0.18 * np.clip((0.75 - e) / 0.3, 0, 1) * ((t > -0.2) & (t < L + 0.2)))[..., None]

    def fronts_de(self, G):
        """T625 : chaque front à la hauteur de son immeuble (niveaux du relevé moins rez-de-chaussée et comble, 3,2 m par étage au-dessus
        d'un rez-de-chaussée commercial `style.rdc`), coupé en maisons de 20 m dont le genre change de l'une à l'autre ; `style.publics` :
        un point dans chaque hôtel particulier, sans boutique (genre « c »). Les pavillons d'un ou deux niveaux restent au brouillon."""
        super().fronts_de(G); p = self.p; self.FA.perces = min(self.FA.perces, self.st.get('perces', 2)); publics = {k for k, (c, _) in enumerate(p.immeubles) if any(dedans(c, *pt) for pt in self.st.get('publics', []))}
        tour = sorted({q for g in G for *_, q in g[8]}, key=lambda q: math.atan2(sum(v[1] for v in p.immeubles[q][0]) / len(p.immeubles[q][0]) + 2, sum(v[0] for v in p.immeubles[q][0]) / len(p.immeubles[q][0]) + 896))
        for i, g in enumerate(G):
            L = math.dist(g[:2], g[2:4]); m = []
            if g[6] != 'N' or not g[8] or L < 5 or i in self.fronts or any(q in p.exclus or self.etages(q) < 3 for *_, q in g[8]): continue
            for sa, sb, q in sorted(g[8]):
                ne = max(1, min(7, self.etages(q) - 2)); n = max(1, round((sb - sa) / 20.0))
                for k in range(n):
                    genre = 'c' if q in publics else next(v for j in range(3) for v in [GENRES[(tour.index(q) * 2 + k + j) % 5]] if not m or v != m[-1][4])
                    m.append([sa + (sb - sa) * k / n, sa + (sb - sa) * (k + 1) / n, round(self.st['rdc'] + 1.1 + 3.2 * ne, 2), ne, genre, (tour.index(q) + k) % 5])
            m[0][0], m[-1][1] = 0.0, L
            for a, b in zip(m, m[1:]): a[1] = b[0]
            self.fronts[i] = [tuple(v) for v in m]

    def bouts(self):
        """T689 : une bouche de `style.fuites` ne finit pas sur une façade au bord du cadre : la rue ou le jardin y file (`rue_loin.py`)."""
        return [b for b in super().bouts() if not RU.ferme(self.st.get('fuites', []), b)]

    def immeubles_pierre(self):
        super().immeubles_pierre()
        for q in self.st.get('fuites', []): RU.poser(self, q)
        self.theatre(self.p.immeubles[self.a_part['theatre']][0])
        for q in self.p.bassins:
            xs, ys = [v[0] for v in q], [v[1] for v in q]; w, h = max(xs) - min(xs), max(ys) - min(ys); long = max(w, h) > 1.5 * min(w, h)
            if long: self.solide((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, w / 2 - 1.0, h / 2 + 0.7, 'zone-bassin', 0.45)     # le bassin long : ses bouts restaient à portée de pied
            elif len(q) > 16: q = q[::len(q) // 16]
            ext, (cx, cy, zw) = self.EA.bassin(q, 0.45, 0.55 if w > 8 else 0.4, 0.13); self.EA.clore(ext, 0.45, 2.4)
            if math.dist((cx, cy), CIRQUE) < 3: TH.cirque(Repere(self.F, cx, cy, 0.0, self.solide), self.EA.jet, cx, cy, zw); continue
            self.EA.jet_eau(cx, cy, zw, 4.2 if w > 8 else 3.4)
            if w > 8 and not long: TH.jets(self.EA.jet, cx, cy, zw, 2.9, 5)           # les six bassins du rond-point : une couronne de cinq petits jets
        for k, P in enumerate(self.massifs): JA.massif(self.F, self.H, P, SL.SLAB_H, (JA.ROUGE, JA.ROSE)[k % 2], k); massif_solide(self.solide, P)      # T630 : on ne les traverse plus

    def mailler_sol(self):
        """T630 : le sol peint rend flou le bord des pelouses (texel de 0,25 à 0,4 m). Sur chaque côté de leur contour, une bande du
        sol de 1 m, 2 cm plus haut, lit sa texture 1,15 m plus loin, où les dalles sont franches : le bord de l'herbe est une arête."""
        sol = super().mailler_sol(); garder = lambda x, y: any(a - 0.5 < x < c + 0.5 and b - 0.5 < y < d + 0.5 for a, b, c, d, *_ in self.aire)
        self.nb_bordures = JA.bordures(sol, self.Fe.uv, self.bords, garder, SL.SLAB_H + 0.02)
        # T688 : dos au bord nord, la caméra sort du cadre et voyait un sol sans dessin (T423) ; une bande de 4,5 m y relit en miroir le sol qui la
        # précède, 3 cm plus bas que les fonds de façade qu'elle croise
        x0, x1, _, y1 = self.p.cadre; P = [(x0, y1), (x1, y1), (x1, y1 + 4.5), (x0, y1 + 4.5)]
        sol.face([(x, y, -0.03) for x, y in P], (0, 0, 1), uv=[self.Fe.uv(x, 2 * y1 - y) for x, y in P]); RU.miroirs(self.st.get('fuites', []), sol, self.Fe.uv); return sol

    def theatre(self, c):
        """Solides au contour du relevé, un par pan ; le dessin (`rondpoint_theatre.py`) le suit à moins de 0,6 m."""
        for a, b in zip(c, c[1:] + c[:1]):
            L = math.dist(a, b)
            if L < 0.3: continue
            ux, uy = (b[0] - a[0]) / L, (b[1] - a[1]) / L; self.solide((a[0] + b[0]) / 2 - uy * 0.4, (a[1] + b[1]) / 2 + ux * 0.4, L / 2, 0.45, 'zone-pavillon', 6.5, ux, uy)
        TH.theatre(self.F, self.FA); self.remplir(c, 6.5); self.ombre_poly(c, 9.0); self.dessines.append(c)
        cx, cy = TH.CENTRE; self.ombre_poly([(cx + 9 * math.cos(k * math.pi / 4), cy + 9 * math.sin(k * math.pi / 4)) for k in range(8)], 15.0)

    def _bacs(self, a, b, n):
        """Ce qui barre une rue ou un jardin au bord du cadre. T701 : une haie qui sort de terre, au lieu d'un bac gris comme les dalles sous une bande
        verte (de près, la bande semblait flotter) : un coeur sombre et, 9 cm devant, des feuilles prises dans la touffe des houppiers, du sol au faîte.
        Le dedans du coeur est dessiné lui aussi : quand la caméra en efface le bout (`decor/devant.ts`), la coupe montre du plein, pas du vide."""
        X, y0, y1 = self.porte_ouest(); ouest = max(a[0], b[0]) < X + 12
        if ouest and max(a[0], b[0]) < X: return                                  # T685 : la porte d'`elysees`, d'un mur à l'autre de l'avenue
        L = math.dist(a, b); cap = math.atan2(b[1] - a[1], b[0] - a[0]); F, s, _ = self.boite(cap - math.pi / 2)((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        F.bloc(-0.36, -L / 2, 0.36, L / 2, PIED, 1.4, COEUR, 'hsnoe'); s(0.0, 0.0, 0.45, L / 2, 'zone-jardiniere', 1.5); self.haies.append((a, b))
        u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); v = (-u[1], u[0]); P = lambda t, e, z: (a[0] + u[0] * t + v[0] * e, a[1] + u[1] * t + v[1] * e, z)
        m = max(1, round(L / 3.6)); r = self.r_haies; vers = -(v[0] * n[0] + v[1] * n[1])
        for k in range(m):
            t0, t1 = L * k / m, L * (k + 1) / m; z = 1.46 + 0.07 * r.rand()
            for c in ((1, -1) if abs(vers) < 0.5 else (1,) if vers > 0 else (-1,)):   # des feuilles du côté où l'on marche ; de l'autre, vu de loin, le coeur suffit
                N = (c * v[0], c * v[1], 0.0); Q = [P(t0, c * 0.45, PIED), P(t1, c * 0.45, PIED), P(t1, c * 0.42, z), P(t0, c * 0.42, z)]
                RT._quad(self.H, r, Q if c < 0 else [Q[1], Q[0], Q[3], Q[2]], N, RT._ton(self.H, P((t0 + t1) / 2, c * 0.8, 1.2), N, 0.95), 0.5, 1.0, True)
            RT._quad(self.H, r, [P(t0, -0.42, 1.45), P(t1, -0.42, 1.45), P(t1, 0.42, 1.45), P(t0, 0.42, 1.45)], (0, 0, 1), RT._ton(self.H, P((t0 + t1) / 2, 0, 1.8), (0, 0, 1), 1.0), 0.95, 0.95, True)
        self.cloisons += [([P(0, c * 0.35, 0.06), P(L, c * 0.35, 0.06), P(L, c * 0.35, 1.39), P(0, c * 0.35, 1.39)], (-c * v[0], -c * v[1], 0)) for c in (1, -1)]

    def porte_ouest(self):
        """T685 : la porte d'`elysees` dans le bord ouest : son x, et les y entre lesquels l'aire d'`elysees` la touche (chaussée et trottoirs)."""
        c = fiches.fiches()['elysees']['catalogue']; B = [b for b in c['aire'] if len(b) == 4 and b[0] + b[2] > c['x'] + 2]
        return c['x'], min(b[1] - b[3] for b in B), max(b[1] + b[3] for b in B)

    def vers_elysees(self, mailles, textures, mats, copies):
        """T685 : le raccord à `elysees`, d'un mur à l'autre de l'avenue. La barrière est 0,45 m passé la porte et, tant qu'`elysees` n'est pas là,
        ses triangles mêmes, vus du rond-point, tiennent sa place (`loin-elysees-*`, décrits par `style.raccord_ouest`, `raccord_loin.py`)."""
        X, y0, y1 = self.porte_ouest(); F = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4)
        RA.barriere(Repere(F, X - 0.45, (y0 + y1) / 2, math.pi / 2), (y0 - y1) / 2, (y1 - y0) / 2, 0.0); mailles.append(dict(nom='porte-elysees', mat='vcFlat', m=F, plans=1))
        r = self.st['raccord_ouest']; RL.raccorder(self, mailles, textures, mats, r['nom'], r['nom'], 'loin-' + r['nom'], 1, r, copies)

    PIXELS = 24

    def _matieres(self, mailles, textures, mats, copies):
        """T680 : le sol s'arrête à la porte de `champs` ; tant que `champs` n'est pas là, ses triangles mêmes, vus de l'avenue, tiennent sa place (`repli-*`)."""
        super()._matieres(mailles, textures, mats, copies); x, y, nom = self.s['x'], self.s['y'], self.nom
        for e in mailles:
            if e['nom'].startswith(tuple(nom + '-' + k for k in ('sol', 'bordures', 'peinture'))): e['m'] = trancher(e['m'], 'x', x)[0]
        mailles[:] = [e for e in mailles if e['m'].tri()]
        # contre la barrière (un paquet en retard) et dans l'avenue, puis d'où `champs` n'est plus dessiné (à plus de 150 m de la porte), d'un bord à l'autre du rond-point :
        # de là on voit de biais le théâtre Marigny, que `champs` dessine à l'ouest de la porte
        poses = [(px, py, a, q) for px, q in ((x - 2, 4 * self.PIXELS), (x - 40, self.PIXELS), (x - 110, self.PIXELS)) for py in (y - 30, y - 8, y + 8, y + 30) for a in (-22, 0, 22)]
        poses += [(px, py, a, self.PIXELS) for px in (x - 150, x - 200, x - 270, x - 350) for py in (y - 60, y - 8, y + 35, y + 85) for a in (-40, -20, 0, 20, 40)]
        n = VL.poser(mailles, textures, mats, 'champs', 'repli', poses, k=4, sans=('champs-peinture', 'champs-eau', 'champs-jet', 'champs-palais-ouest'), zone=(x - 130, -230, -100, 140), sol=(x, -100), k_sol=6, modeles=[('tronc-loin', 'i-tronc')], tout=(x - 130, -230, x - 6.0, 140))
        # T701b : le relief du Grand Palais (`champs-palais-ouest`), qu'on longe quand `champs` s'ouvre, y est tel quel, moins ce qu'on ne voit d'aucun point des jardins ;
        # payé par les sommets réunis (`souder`), sans rien arrondir
        VL.V.joindre(next(e['m'] for e in mailles if e['nom'] == 'repli-volumes'), self.palais_vu())
        copies.append(VL.arbres_loin('champs', 'houppiers', 'repli-arbres')); print('vue lointaine de champs : %d triangles' % n)
        self.vers_elysees(mailles, textures, mats, copies)

    def palais_vu(self):
        """T701b : les triangles de `champs-palais-ouest` vus d'au moins un point des jardins, tous les 12 m, sur 3 pixels ou plus de l'image d'essai."""
        A, idx = VL.V.Paquet('champs').maille('champs-palais-ouest'); idx = idx.reshape(-1, 3); p = A['position'].astype(float); T = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1)[idx]
        ou = [(x, y) for x in range(-770, -608, 12) for y in range(-112, -40, 12) if any(a - 4 < x < c + 4 and b - 4 < y < d + 4 for a, b, c, d, *_ in self.aire)]
        idx = idx[VL.vus(T, [(x, y, math.degrees(math.atan2(v - y, u - x)), 3) for x, y in ou for u, v in PALAIS_VISE]) >= 1]; s, inv = np.unique(idx, return_inverse=True)
        m = Maille({k: a.shape[1] for k, a in A.items()}); m.a = {k: a[s].reshape(-1).tolist() for k, a in A.items()}; m.idx = [int(i) for i in inv.reshape(-1)]
        print('Grand Palais : %d triangles de relief sur %d' % (len(idx), len(T))); return m

    def porte_large(self):
        """T684 : la porte prend l'avenue entière, chaussée et promenades : (y0, y1), `style.porte_large`."""
        y, g = self.s['y'], self.s['gorge']; return tuple(self.st.get('porte_large', (y - g, y + g)))

    def rendre(self):
        sim, vie, mailles, *reste = super().rendre()
        x, y, g = self.s['x'], self.s['y'], self.s['gorge']
        F = ReliefRenvoi(self.O, (1, 1, 1), FC.RENVOI, 0.4)
        RA.barriere_large(Repere(F, x + 3.45, y, math.pi / 2), y, g, *self.porte_large()); mailles.append(dict(nom='porte', mat='vcFlat', m=F, plans=1))
        for c, d in self.cloisons: F.plan(c, COEUR, d, 0.8)                      # avec la porte : `caches.py` les ôterait, on ne les voit que dans une haie coupée
        # T684 : un arceau à vélos passé l'ancien bord (x -606), dans la porte élargie, n'a pas de dessin : son solide arrêtait sans rien montrer
        sim['solides'] = [q for q in sim['solides'] if not (q['tag'] == 'zone-borne' and q['hw'] == 0.1 and q['x'] > x - 6.0)]
        for e in mailles: souder(e['m'])
        return (sim, vie, mailles, *reste)

    def bord_est(self):
        """Les tronçons (y) où l'aire touche son bord du côté de `champs` (x -606)."""
        r = []
        for a, b in sorted((b[1], b[3]) for b in self.aire if abs(b[2] - (self.s['x'] - 6)) < 1.0):
            if r and a <= r[-1][1]: r[-1][1] = max(r[-1][1], b)
            else: r.append([a, b])
        return r

    def faire_aire(self):
        super().faire_aire()
        x, (y0, y1) = self.s['x'], self.porte_large()
        for b in self.aire: b[2] = min(b[2], x - 6.0)                           # un seul bord du côté de `champs` ; on n'en sort que par la porte
        self.aire.append([x - 15.0, y0, x + 3.0, y1])                      # jusqu'à la porte, 3 m dans `champs`
        X, s0, s1 = self.porte_ouest(); self.aire.append([X, s0, X + 9.5, s1])   # T685 : jusqu'à la porte d'`elysees`, à sa largeur (pas de ressaut pour qui longe le mur)
        for b in self.aire:                                                     # T689 : au nord les deux boîtes voisines finissaient 0,35 m plus haut que la porte : un arrêt sans dessin contre le mur
            if s1 < b[3] < s1 + 1: b[3] = s1
        self.p.jouable |= self.p.libre & self.p.masque([[(X, s0), (X + 9.5, s0), (X + 9.5, s1), (X, s1)]])      # le plan s'arrêtait à 6 m du bord : arbres et réverbères y étaient sans solide
        for px, py, e in self.st.get('rues_etroites', []):                        # T625 : une rue en biais dans une boîte droite : la boîte entrait de 1,1 m dans ses fronts
            for b in self.aire:
                if b[0] < px < b[2] and b[1] < py < b[3] and b[2] - b[0] < 14: b[0] += e; b[2] -= e
        for a, b in self.bord_est():                                             # hors de la porte, le bord vers `champs` est barré (dans le mobilier : un appel de moins)
            for u, v in ((a, min(b, y0)), (max(a, y1), b)):
                if v - u > 1: self.F.bloc(x - 6.0, u, x - 5.7, v, 0.0, 0.9, PIERRE, 'hsnoe'); self.solide(x - 5.85, (u + v) / 2, 0.15, (v - u) / 2, 'zone-borne', 0.9)
        self.allees()
