"""Place de l'Étoile (T615) : une croisée de rues ronde. En plus : l'Arc (T617, `arc_etoile.py`), la tombe et la flamme, la couronne de bornes à chaînes et les grilles des jardins des hôtels. Constructeur `etoile`."""
import io, json, math, os

import numpy as np
from PIL import Image

import arc_etoile as AE
import augustin as A
import croisee as C
import facades as FC
import etoile_paris as PA
import etoile_sommet as SO
import hittorff as HI
import zones_royale_platanes as PL
from copies import modele
from jardin import Volumes
from repere import Repere, bandes, dedans
from sol_jardin import GRAIN_SABLE
from zones_outils import VERS_SOLEIL

BRONZE, FEU, DALLE = (70, 66, 56), (255, 150, 50), (86, 82, 80)
# T620, hors du cadre : pavé, trottoir et masse d'arbres du fond des avenues, verre des tours
PAVE, DALLAGE, MASSE, VERRE, VERRE_COTE = (152, 147, 139), (174, 168, 158), (74, 90, 66), (50, 72, 104), (30, 44, 70)
# T627, jardins des hôtels : pelouse sans éclat, allée de gravier ; grille noire sur son bahut de pierre ; bornes de pierre claire
PELOUSE, GRAVIER, FER_NOIR, BAHUT, BORNE, BORNE_HAUT = (88, 102, 62), (194, 184, 164), (24, 26, 28), (198, 188, 168), (214, 206, 188), (226, 219, 203)
# T632 : la haie. Teinte (linéaire) posée sur les feuilles de platane de l'atlas : un vert de troène, plus sombre et moins jaune ; deux
# rectangles des touffes où aucun pixel n'est troué (x0, y0, x1, y1 en pixels) : trois pour la face, pris tour à tour (une demi-plage
# de 3,5 m chacun, soit 20 à 25 pixels par mètre), un pour le dessus.
HAIE, HAIE_FACE, HAIE_DESSUS = (0.5, 0.66, 0.56), ((99, 120, 187, 148), (300, 64, 370, 88), (48, 153, 123, 181)), (59, 184, 186, 192)
# T683, la ceinture d'arbres (docs/details-etoile-photos.md §3). Le relevé de la Ville a 498 arbres, en rangs autour de l'anneau (85, 94 et
# 103 m de l'Arc) et le long des avenues. T702 : la chaussée ramenée à sa bordure (83 m), le rang de 85 m tient sur le trottoir.
# `CEINTURE` : jusqu'à ce rayon, tous ; au-delà, un sur `RESTE`. `STABILISE` : la bande de sol stabilisé sous ces rangs (rayons), sa teinte
# sur les dalles.
CEINTURE, RESTE, STABILISE, SABLE = 105.5, 5, (86.2, 106.5), (1.03, 0.975, 0.89)
# T683 : les barreaux des grilles en copies, par panneaux de `PANNEAU` barreaux, montrés à moins de `VUE_BARREAUX` mètres (2,6 cm de large :
# moins d'un demi-pixel au-delà) ; le pas du mobilier le long des bordures, par pièce (son pas dans `Brouillon.meubler_rue`), 3 sinon
PANNEAU, VUE_BARREAUX, H_GRILLE, PAS_MOBILIER = 7, 45, 1.8, {26.0: 1.5, 19.0: 0.75}
TOIT = 9.0                                                 # profondeur du comble d'un rang d'avenue hors du cadre : à 3,4 m, le premier toit se lisait comme une lame debout (T702)
PAS_GRILLE = 0.36                                          # un barreau tous les 36 cm, tous tournés vers la place
# tours du fond de l'axe ouest, sans modèle réel : [écart à l'axe, distance après le fond, largeur, profondeur, hauteur]
TOURS = ((-128, 130, 30, 26, 74), (-92, 190, 24, 24, 108), (-58, 110, 28, 22, 62), (-34, 240, 20, 20, 134), (30, 160, 26, 24, 92), (58, 260, 22, 22, 144), (90, 120, 32, 24, 70), (124, 200, 24, 24, 104))

def construire(nom, fiche):
    f = os.path.join(C.B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    e = Etoile(nom, fiche, json.load(open(f, encoding='utf-8'))); return PA.poser(e, e.rendre())


class Etoile(C.Croisee):
    p_grille = A.Augustin.p_grille
    PAS_BARRIERE = 3.8                                         # T683 : un poteau de barrière de ville tous les 3,8 m (1,9 m : 6 000 triangles au bord de l'aire)

    def __init__(self, nom, fiche, d):
        """T620 : le plan refait pour un boulevard bâti (`Brouillon`) oublie les immeubles dessinés à part (`volumes`) : ils lui sont redits.
        Les quatre pelouses du relevé débordaient de 8 m devant les grilles, floues, sur le sol où l'on marche : ôtées, `v_marechal` pose la sienne."""
        super().__init__(nom, fiche, d); self.barreaux, self.avenues, self.combles, self.fonds = [], [], [], Volumes(); cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc')
        # T702 : ce plan refait portait aussi les deux hôtels de la place de la Concorde (`PLN.HUB`), posés ici en travers de l'anneau, et la
        # chaussée du relevé de rues : 5 à 8 m trop large. Le voici sans eux, la chaussée aux bordures de la Ville.
        self.p = p = C.B.PLN.Plan(self.d, self.p.cadre, self.s, 'rue', hub=[])
        p.chaussee = p.chaussee_aux_bordures(*self.st['bordures_depuis'])
        p.herbe &= np.hypot(p.X[None, :] - cx, p.Y[:, None] - cy) > 140.0
        p.exclus = {q for q, (c, _) in enumerate(p.immeubles) if any(dedans(c, *v) for g in self.st.get('volumes', []) for v in g['dans'])}; self.rangs = p.rangees()

    def clore(self):
        """Les grilles d'abord : là où elles passent, rien d'autre ne ferme."""
        for q in self.st.get('pieces', []):
            if q['genre'] == 'grille': self.p_grille(q)
        self.st = {**self.st, 'pieces': [q for q in self.st.get('pieces', []) if q['genre'] != 'grille']}; super().clore()

    def bouts(self):
        """T620 : au bord du cadre, une avenue de `style.avenues` ne finit plus sur une façade nue : son vide est gardé pour `avenue_loin`."""
        cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc'); garde = []; self.fuites = []
        for b in super().bouts():
            cap = math.degrees(math.atan2((b[0] + b[2]) / 2 - cx, cy - (b[1] + b[3]) / 2)) % 360
            av = next((a for a in self.st.get('avenues', []) if abs((cap - a[0] + 180) % 360 - 180) < 4 and math.dist(b[:2], b[2:4]) > 30), None)
            if av: self.fuites.append((av, b[:2], b[2:4], (cx, cy)))
            else: garde.append(b)
        return garde

    def arbres(self):
        """T683 : la ceinture d'arbres. Les arbres du relevé à leur place et à leur grandeur (`arbres_releve`) : tous jusqu'à `CEINTURE`, les
        deux rangs qui bordent l'anneau, qui s'ouvrent d'eux-mêmes devant chaque avenue (l'Arc reste dégagé depuis les axes) ; un sur
        `RESTE` au-delà, pris dans l'ordre des caps. Comme avant, aucun hors du sol libre du plan."""
        cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc'); V = self.d.setdefault('ville', {}); tous = V.get('arbres', [])
        r = lambda a: math.hypot(a['p'][0] - cx, a['p'][1] - cy); libres = [a for a in tous if self.ok(*a['p'], 0.5, bord=1.0)]
        loin = sorted((a for a in libres if r(a) >= CEINTURE), key=lambda a: (round(math.atan2(a['p'][1] - cy, a['p'][0] - cx), 2), r(a)))
        V['arbres'] = [a for a in libres if r(a) < CEINTURE] + loin[::RESTE]
        try: self.arbres_releve(-1e9, 1e9, -1e9, 1e9)
        finally: V['arbres'] = tous
        # `arbres_releve` ne donne un solide qu'aux troncs du sol jouable du plan ; l'aire déborde ce sol par endroits (bouts d'avenue) : trois
        # troncs s'y traversaient (`marche-corps`)
        J = self.p.elargir(self.p.jouable, 1.0)
        for x, y, _ in self.troncs:
            if not self.p.lire(J, x, y) and any(C.B.PLN.dans_boite(b, x, y, 0.5) for b in self.aire): self.solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)

    def peindre_sol(self):
        """T683 : sous les rangs de la ceinture, hors chaussée, le sol est stabilisé : grain de sable du jeu (`GRAIN_SABLE`, sans la grille
        des dalles) et teinte chaude posée en produit, pour garder les ombres déjà cuites."""
        super().peindre_sol(); Fe, p = self.Fe, self.p; cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc'); r = np.hypot(Fe.x - cx, Fe.y - cy)
        q = (r > STABILISE[0]) & (r < STABILISE[1]) & ~Fe.lire(p, p.elargir(p.chaussee, 1.2)) & Fe.lire(p, p.jouable) & (Fe.rgb[..., 0] != 128)
        Fe.masque[q] = (0, 0, GRAIN_SABLE, 0); Fe.rgb[q] *= np.array(SABLE)

    def immeubles_pierre(self):
        self.nus = []; super().immeubles_pierre(); self.FA.vitrines, self.FA.coin, self.FA.isole, self.FA.nu = [], False, False, None
        for k, (x0, y0, x1, y1, nx, ny, h) in enumerate(self.nus):                    # T702 : les murs que le relevé laissait nus face à la place
            L = math.dist((x0, y0), (x1, y1)); self.FA.rangee(x0, y0, x1, y1, nx, ny, 'N', 0, 11 + k, (0, 0), maisons=[(0.0, L, h, k % 3)], toit=min(9.0, L))
        self.FA.isole = True
        for q in self.fuites: self.avenue_loin(*q)

    def pan_nu(self, a, b, z, h, n):
        """T702 : un mur nu du noyau d'un immeuble (`volumes.noyau`), long de plus de 4 m et vu de l'aire de jeu, reçoit une façade à fenêtres et
        son toit, dans l'alignement de l'immeuble (le noyau est 70 cm derrière), au lieu d'un aplat gris de 20 m."""
        if z or math.dist(a, b) < getattr(self, 'nu_mini', 4) or not self.p.se_voit((*a, *b, *n)): return False
        u = ((b[0] - a[0]) / math.dist(a, b) * 0.6, (b[1] - a[1]) / math.dist(a, b) * 0.6)
        self.nus.append((a[0] - u[0] + n[0] * 0.7, a[1] - u[1] + n[1] * 0.7, b[0] + u[0] + n[0] * 0.7, b[1] + u[1] + n[1] * 0.7, *n, h + 0.3)); return True

    def avenue_loin(self, av, a, b, centre):
        """T620 : l'avenue continue hors du cadre, là où l'on ne va pas. `av` : [cap vu de l'Arc (degrés du jeu), longueur, étages, arbres par
        rang, tours ?, largeur]. T681 : avec une largeur (l'avenue aux jardins, 120 m), les deux rangs s'écartent passé le cadre, un front en retour
        ferme chaque épaule, le sol porte contre-allées, pelouses et chaussée, et deux rangs d'arbres par côté tiennent les pelouses. Deux rangs de façades de l'atlas, à plat, sur la ligne des fronts du relevé ; trottoirs, pavé, arbres de la place ; au
        fond une masse basse d'arbres, et sur l'axe ouest des tours modernes. Le voile vient de l'air du jeu (`decor/air.ts`). Rien n'est solide."""
        cap, long, etages, rang = av[:4]; tours, voulu = (*av[4:], 0, 0)[:2]; t = math.radians(cap); u = (math.sin(t), -math.cos(t)); g = (-u[1], u[0]); V = self.V
        le = lambda o: (o[0] - centre[0]) * u[0] + (o[1] - centre[1]) * u[1]; tr = lambda o: (o[0] - centre[0]) * g[0] + (o[1] - centre[1]) * g[1]
        if tr(a) < tr(b): a, b = b, a
        P = lambda o, s, d=0.0: (o[0] + u[0] * s + g[0] * d, o[1] + u[1] * s + g[1] * d); graine = int(cap) * 7; D, E = [], []
        for o, cote in ((a, 1), (b, -1)):                                         # la ligne du front : l'arête d'immeuble parallèle à l'avenue la plus proche de l'axe, de ce côté
            K = [tr(m) for c, _ in self.p.immeubles for p, q in zip(c, c[1:] + c[:1]) for m in [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)]
                 if math.dist(p, q) > 8 and abs((q[0] - p[0]) * g[0] + (q[1] - p[1]) * g[1]) < 0.2 * math.dist(p, q) and le(m) > 130 and tr(m) * cote > 8 and tr(b) - 3 < tr(m) < tr(a) + 3]
            d = min(K, key=abs) if K else tr(o); E.append(d); d = cote * voulu / 2 if voulu else d; k = (d - tr(a)) / (tr(b) - tr(a)); D.append((d, (a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)))
        large = D[0][0] - D[1][0]; fin = max(le(o) for _, o in D) + long
        self.avenues.append(dict(cap=cap, etages=etages, fin=fin, g=g, u=u, bords=[(o, le(o)) for _, o in D], large=large, jardins=bool(voulu)))      # T1283 : ce que `etoile_paris.py` prolonge
        for (d, o), cote in zip(D, (-1, 1)):                                      # cote : où est l'axe, le long de g
            L = fin - le(o); k = max(1, round(L / 36)); M = [(L * i / k, L * (i + 1) / k, FC.haut_maison(etages - (graine + i * 5 + cote) % 3 % 2), (graine + i + cote) % 3) for i in range(k)]
            p0, p1 = (o, P(o, L)) if cote < 0 else (P(o, L), o)
            self.FA.rangee(*p0, *p1, g[0] * cote, g[1] * cote, 'N', 0, graine + cote, (0, 0), maisons=M if cote < 0 else [(L - q[1], L - q[0], *q[2:]) for q in M[::-1]], toit=TOIT)
            for i, ecart in [(i, e) for e in ((13.0, 27.0) if voulu else (min(7.0, large * 0.14),)) for i in range(rang + (2 if voulu else 0))]:      # arbres du trottoir, comme ceux de la place
                x, y = P(o, 7.0 + i * 16.0 + (5.0 if cote > 0 else 0.0), cote * ecart); h = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(h * 6.283, 3), round(0.95 + 0.3 * ((h * 7.3) % 1), 3)
                self.poses.setdefault('platane', []).extend([round(x, 2), 0.0, round(-y, 2), rot, ech]); self.H.arbre(round(x, 2), round(y, 2), rot, ech)
        for (d, o), e, cote in zip(D, E, (-1, 1)) if voulu else ():                 # l'épaule : du front du relevé au rang écarté, 1,5 m passé le bord du cadre, face à l'Arc
            k = (e - tr(a)) / (tr(b) - tr(a)); o0 = P((a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k), 1.5); p0, p1 = (P(o, 1.5), o0) if cote < 0 else (o0, P(o, 1.5)); L = math.dist(p0, p1)
            self.FA.rangee(*p0, *p1, (p1[1] - p0[1]) / L, -(p1[0] - p0[0]) / L, 'N', 0, graine + 3 + cote, (0, 0), maisons=[(0.0, L, FC.haut_maison(etages), (graine + cote) % 3)], toit=TOIT)
        (_, oa), (_, ob) = D; wt = max(4.0, large * 0.17) / large; La, Lb = fin - le(oa) + 34.0, fin - le(ob) + 34.0
        for f0, f1, c in ((0.0, 0.085, DALLAGE), (0.085, 0.33, PELOUSE), (0.33, 0.67, PAVE), (0.67, 0.915, PELOUSE), (0.915, 1.0, DALLAGE)) if voulu else ((0.0, wt, DALLAGE), (wt, 1.0 - wt, PAVE), (1.0 - wt, 1.0, DALLAGE)):      # le sol, 4 cm sous la feuille du lieu qu'il recouvre sur 3 m
            Q = lambda f, s: (*P((oa[0] + (ob[0] - oa[0]) * f, oa[1] + (ob[1] - oa[1]) * f), (La + (Lb - La) * f) * s), -0.04)
            V.plan([Q(f0, 0), Q(f1, 0), Q(f1, 1), Q(f0, 1)], c, (0, 0, 1))
        m = P(oa, La - 4.0, -large / 2); F = lambda d, z, s=0.0: (m[0] + g[0] * d + u[0] * s, m[1] + g[1] * d + u[1] * s, z)
        W = self.fonds; W.plan([F(large * 0.9, 0), F(-large * 0.9, 0), F(-large * 0.9, 12.0), F(large * 0.9, 12.0)], MASSE, (-u[0], -u[1], 0))      # le fond : une masse d'arbres, le ciel au-dessus. T1283 : à part, ils se couchent quand la caméra monte
        for d, s, w, e, h in TOURS if tours else ():
            W.plan([F(d + w / 2, 0, s), F(d - w / 2, 0, s), F(d - w / 2, h, s), F(d + w / 2, h, s)], VERRE, (-u[0], -u[1], 0)); q = 1 if d < 0 else -1
            W.plan([F(d - q * w / 2, 0, s), F(d - q * w / 2, 0, s + e), F(d - q * w / 2, h, s + e), F(d - q * w / 2, h, s)], VERRE_COTE, (-g[0] * q, -g[1] * q, 0))
            W.plan([F(d + w / 2, h * 0.92, s - 0.4), F(d - w / 2, h * 0.92, s - 0.4), F(d - w / 2, h * 0.95, s - 0.4), F(d + w / 2, h * 0.95, s - 0.4)], VERRE_COTE, (-u[0], -u[1], 0))

    def _grille(self, pts, h, solide=True):
        """T627 : grille de jardin, fine et noire, à pointes. On ne la voit que de la place : chaque pièce n'a qu'une face, tournée vers l'Arc
        (les barreaux de `Augustin._grille` alternaient, un sur deux se voyait). Bahut de pierre, deux lisses, un montant à fer de lance
        tous les 2,5 m, un barreau en aiguille tous les `PAS_GRILLE` mètres : un triangle, dont la pointe dépasse la lisse haute de 30 cm."""
        cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc')
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 0.3: continue
            R = Repere(self.F, *a, math.atan2(b[1] - a[1], b[0] - a[0]), self.solide); s = 1 if (cx - a[0]) * -(b[1] - a[1]) + (cy - a[1]) * (b[0] - a[0]) > 0 else -1; N = (0, s, 0)
            bande = lambda z0, z1, c, e=0.0, x0=0.0, x1=L: R.plan([(x0, s * e, z0), (x1, s * e, z0), (x1, s * e, z1), (x0, s * e, z1)], c, N)
            bande(0, 0.28, BAHUT, 0.1); R.plan([(0, s * 0.1, 0.28), (L, s * 0.1, 0.28), (L, -s * 0.1, 0.28), (0, -s * 0.1, 0.28)], BAHUT, (0, 0, 1))
            for z in (0.36, h - 0.2): bande(z, z + 0.05, FER_NOIR, 0.02)
            n = max(1, round(L / 2.5)); m = max(1, round(L / PAS_GRILLE)); m0 = max(1, round(L / 0.6))
            for k in range(n + 1): x = L * k / n; bande(0.28, h, FER_NOIR, 0.03, x - 0.035, x + 0.035); R.plan([(x - 0.065, s * 0.03, h), (x + 0.065, s * 0.03, h), (x, s * 0.03, h + 0.22)], FER_NOIR, N)
            # T683 : par panneaux entiers, les barreaux sont des copies (le modèle tourne sa face vers -y : posé au bout `b` et retourné si
            # l'Arc est de l'autre côté), à l'échelle du pas de ce segment ; le reste du segment, moins d'un panneau, est cuit comme avant
            np_ = m // PANNEAU if h == H_GRILLE else 0; e = L / m / PAS_GRILLE; t = math.atan2(b[1] - a[1], b[0] - a[0])
            for k in range(np_):
                o = R.p(L * k * PANNEAU / m, 0) if s < 0 else R.p(L - L * k * PANNEAU / m, 0); self.barreaux += [round(o[0], 3), 0.0, round(-o[1], 3), round(t if s < 0 else t + math.pi, 4), round(e, 4)]
            for k in range(np_ * PANNEAU, m): x = (L * (k + 0.5) / m) if s < 0 else L - L * (k + 0.5) / m; R.plan([(x - 0.013, 0, 0.28), (x + 0.013, 0, 0.28), (x, 0, h + 0.1)], FER_NOIR, N)
            if solide: R.solide(L / 2, 0, L / 2, 0.06, 'zone-borne', h)
            self.barres += [(a[0] + (b[0] - a[0]) * k / m0, a[1] + (b[1] - a[1]) * k / m0) for k in range(m0 + 1)]

    def v_marechal(self, v):
        """Les hôtels des Maréchaux (Hittorff), un par immeuble du relevé qui contient un point de `dans` (T620). Chacun est ramené à un
        trapèze tourné vers l'Arc : front à son rayon le plus court, flancs le long des avenues, dos sur la rue circulaire. T627 : façades et
        comble sur l'atlas des façades (`hittorff.py`), dans les murs du lieu ; un jardin entre la grille et le front. L'ombre portée se calcule
        sur un trapèze rentré de 2,3 m : les bandes droites d'un volume tourné débordaient de ses murs et le mettaient lui-même à l'ombre."""
        cx, cy = next((q['x'], q['y']) for q in self.st['pieces'] if q['genre'] == 'arc'); nb = [0, 0]; lots = []
        for c in [self.p.immeubles[i][0] for i in sorted(self.p.exclus) if any(dedans(self.p.immeubles[i][0], *d) for d in v['dans'])]:      # T702 : deux emprises qui se touchent sont les deux moitiés d'un même hôtel, de 40 m
            t = [q for q in lots if min(math.dist(m, n) for m in q for n in c) < 1.0]; lots = [q for q in lots if q not in t] + [sum(t, []) + [tuple(q) for q in c]]
        for g, c in enumerate(lots):
            mx, my = sum(q[0] for q in c) / len(c) - cx, sum(q[1] for q in c) / len(c) - cy; er = (mx / math.hypot(mx, my), my / math.hypot(mx, my)); et = (er[1], -er[0])
            Q = [((x - cx) * et[0] + (y - cy) * et[1], (x - cx) * er[0] + (y - cy) * er[1]) for x, y in c]; r0, r1 = min(q[1] for q in Q), max(q[1] for q in Q)
            av, ar = [q[0] for q in Q if q[1] < r0 + 7], [q[0] for q in Q if q[1] > r1 - 7]; W = lambda t, r: (cx + et[0] * t + er[0] * r, cy + et[1] * t + er[1] * r)
            K = [W(min(av), r0), W(max(av), r0), W(max(ar), r1), W(min(ar), r1)]; Ko = [W(min(av) + 2.3, r0 + 2.3), W(max(av) - 2.3, r0 + 2.3), W(max(ar) - 2.3, r1 - 2.3), W(min(ar) + 2.3, r1 - 2.3)]; self.ombre_poly(K, 19.0); B = []
            for xm, y0, y1 in bandes(Ko, 4.0, min(q[0] for q in Ko), max(q[0] for q in Ko)): self.O.boite(xm - 2, y0, xm + 2, y1, 0, 19.0)
            for k, (a, b) in enumerate(zip(K, K[1:] + K[:1])):
                L = math.dist(a, b); B.append(HI.facade(self.FA, a, b, 'fcdc'[k], g * 3 + k))
                self.murs_sol.append((*a, *b, (b[1] - a[1]) / L, -(b[0] - a[0]) / L)); self.perces.add(self.murs_sol[-1])
            HI.comble(self.FA, K, B); self.combles.append(K); self.jardin(W, min(av) + 1.5, max(av) - 1.5, r0); nb = [nb[0] + len(B[0]), nb[1] + len(B[1]) + len(B[3])]
        print('  hôtels des Maréchaux : %d, %d travées en relief, %d à plat' % (len(lots), *nb))

    _plein = None

    def _haie(self, P, n, rect, f, miroir=False):
        """T632 : une face de haie taillée (`P` : bas puis haut), dans le maillage des houppiers : la matière de feuillage du jeu (`z-feuilles`),
        sur un rectangle sans trou d'une touffe de l'atlas des feuilles, lumière cuite comme une carte de `Houppiers`. Ni maillage, ni texture,
        ni appel de plus ; le bloc vert uni de T627 était dans les volumes. `miroir` : le rectangle retourné, pour qu'aucun motif ne revienne tel quel."""
        if self._plein is None: self._plein = np.asarray(Image.open(io.BytesIO(PL.atlas()[0])).convert('RGBA'))[..., 3] > 200
        x0, y0, x1, y1 = rect; assert self._plein[y0 - 2:y1 + 2, x0 - 2:x1 + 2].all(), "l'atlas des feuilles a changé : ce rectangle a des trous, en choisir un autre"
        if miroir: x0, x1 = x1, x0
        c = [sum(q[k] for q in P) / 4 + n[k] * 0.1 for k in range(3)]; nl = max(0.0, sum(n[k] * VERS_SOLEIL[k] for k in range(3))); debout = abs(n[2]) < 0.5
        t = (0.5, 0.54, 0.57) if bool(self.O.a_l_ombre(*c)) else (0.84 + 0.3 * nl, 0.84 + 0.3 * nl, 0.8 + 0.26 * nl)
        C = [[q * e * f * ((0.62 if k < 2 else 1.04) if debout else 1.0) for q, e in zip(HAIE, t)] for k in range(4)]
        self.H.face(P, n, uv=[(x0 / PL.L_AT, y1 / PL.H_AT), (x1 / PL.L_AT, y1 / PL.H_AT), (x1 / PL.L_AT, y0 / PL.H_AT), (x0 / PL.L_AT, y0 / PL.H_AT)], color=C)

    def jardin(self, W, t0, t1, r0):
        """T627 : le jardin d'un hôtel, du bord de l'aire (la grille) au front : une haie taillée derrière la grille, une pelouse sans éclat en
        trois plages, une allée de gravier au pied du mur. Rien ne déborde sur le sol où l'on marche : `rj` est le rayon où l'aire finit."""
        dans = lambda t, r: any(C.B.PLN.dans_boite(q, *W(t, r), -0.3) for q in self.aire); rj = r0
        while rj > r0 - 12 and not any(dans(t0 + (t1 - t0) * k / 6, rj) for k in range(7)): rj -= 0.25
        rj += 0.25; g = r0 - rj; V = self.V
        if g < 1.6: return
        P = lambda t, r, z: (*W(t, r), z); bande = lambda a, b, ra, rb, z, c: V.plan([P(a, ra, z), P(b, ra, z), P(b, rb, z), P(a, rb, z)], c, (0, 0, 1))
        vers = (W(0, 0)[0] - W(0, 1)[0], W(0, 0)[1] - W(0, 1)[1], 0); n = max(2, round((t1 - t0) / 7.0)); h0 = rj + 0.35
        for k in range(n):                                                         # la haie, par plages de 7 m : ton et hauteur varient un peu
            a, b = t0 + (t1 - t0) * k / n, t0 + (t1 - t0) * (k + 1) / n; f = 0.92 + 0.16 * ((k * 7 + int(r0 * 10)) % 5) / 4; z = 1.1 + 0.06 * ((k * 3 + int(t0)) % 3); c = (a + b) / 2
            for j, (u, w) in enumerate(((a, c), (c, b)), 2 * k): self._haie([P(u, h0, 0), P(w, h0, 0), P(w, h0, z), P(u, h0, z)], vers, HAIE_FACE[j % 3], f, j // 3 % 2 == 1)
            self._haie([P(a, h0, z), P(b, h0, z), P(b, h0 + 0.8, z), P(a, h0 + 0.8, z)], (0, 0, 1), HAIE_DESSUS, f)
        if g < 3.4: return
        for k in range(3): a, b = t0 + (t1 - t0) * k / 3, t0 + (t1 - t0) * (k + 1) / 3; bande(a, b, h0 + 0.8, r0 - 1.2, 0.04, tuple(int(q * (0.94, 1.06, 0.98)[k]) for q in PELOUSE))
        bande(t0 - 1.5, t1 + 1.5, r0 - 1.2, r0, 0.04, GRAVIER)

    def mailler_sol(self):
        """Les boîtes tournées de l'anneau mordent par endroits sur un front : là, le mur arrête comme un solide."""
        for x0, y0, x1, y1, *_ in self.murs_sol:
            L = math.dist((x0, y0), (x1, y1))
            if L < 0.3: continue
            dedans = [s / L for s in (k * 0.5 for k in range(int(L / 0.5) + 2)) if s <= L and any(C.B.PLN.dans_boite(b, x0 + (x1 - x0) * s / L, y0 + (y1 - y0) * s / L, 0.2) for b in self.aire)]
            if not dedans: continue
            a, b = max(0.0, dedans[0] - 0.5 / L), min(1.0, dedans[-1] + 0.5 / L)
            Repere(None, x0 + (x1 - x0) * a, y0 + (y1 - y0) * a, math.atan2(y1 - y0, x1 - x0), self.solide).solide((b - a) * L / 2, 0, (b - a) * L / 2, 0.15, 'zone-pavillon', 3.0)
        return super().mailler_sol()

    def le_long(self, pas, retrait, dec=0.0, mini=14.0, principal=True):
        """Douze avenues et deux anneaux de bordures : le mobilier de rue est espacé, l'Arc et ses reliefs prendront les triangles.
        T683 : candélabres et bancs, posés en copies (`style.mobilier_copies`), sont deux et quatre fois plus serrés (`PAS_MOBILIER`)."""
        # un candélabre debout dans l'aire mais hors du sol jouable du plan serait dessiné sans arrêter : il n'est pas posé
        J = self.p.elargir(self.p.jouable, 0.5)
        return [q for q in super().le_long(pas * PAS_MOBILIER.get(pas, 3.0), retrait, dec, mini, principal) if self.p.lire(J, q[0], q[1]) or not any(C.B.PLN.dans_boite(b, q[0], q[1], -0.4) for b in self.aire)]

    def p_arc(self, q):
        """L'Arc (`arc_etoile.py`) : ses deux maillages sur l'atlas, piles et piédestaux solides où la caméra n'entre pas (`zone-palais`)."""
        x, y = q['x'], q['y']; AE.occulteurs(self.O, x, y); self.arc = AE.construire(AE.Arc(self.O, x, y)); R = Repere(self.V, x, y, 0.0, self.solide)
        for a, b, w, d, z in AE.solides():
            R.solide(a, b, w, d, 'zone-palais', z)
            if z > 30: self.ombre_poly([R.p(a - w, b - d), R.p(a + w, b - d), R.p(a + w, b + d), R.p(a - w, b + d)], 40.0)
        for a in range(-21, 22, 7):
            for b in (-6, 6): self.prendre(x + a, y + b, 7.0)
        # T620 : la crête du couronnement, une palmette de pierre tous les 1,5 m sur le ciel (le relevé donne 50 m, saillies comprises)
        # T1283 : le milieu de chaque côté reste ouvert, on saute de là ; la manche à air le dit d'en bas
        for ax, sg, u in SO.palmettes(): R.plan([(a, sg * (AE.P2 - SO.CRETE), SO.Z + b) if ax == 'e' else (sg * (AE.L2 - SO.CRETE), a, SO.Z + b) for a, b in SO.dent(u)], AE.PIERRE, (0, sg, 0) if ax == 'e' else (sg, 0, 0))
        SO.manche(lambda pts, c, v: R.plan([(n, -e, h) for e, n, h in pts], c, (v[1], -v[0], v[2])))

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies)
        if self.barreaux:
            mailles.append(modele('barreaux', 'vcFlat', lambda m: [m.plan([(x - 0.013, 0, 0.28), (x + 0.013, 0, 0.28), (x, 0, H_GRILLE + 0.1)], FER_NOIR, (0, -1, 0)) for x in ((k + 0.5) * PAS_GRILLE for k in range(PANNEAU))]))
            copies.append(dict(nom='i-barreaux', modele='barreaux', mat='vcFlat', niveaux=[['', VUE_BARREAUX]], poses=self.barreaux))
        if getattr(self, 'arc', None): mailles += [dict(nom=self.nom + '-arc', mat='z-arc', m=self.arc.soleil), dict(nom=self.nom + '-arc-dos', mat='z-arc-dos', m=self.arc.dos)]; textures += AE.textures(); mats += AE.mats()

    def p_tombe(self, q):
        """La dalle du Soldat inconnu, bordée de bronze, le bouclier de bronze et la flamme : basses, on marche autour et dessus."""
        R = Repere(self.V, q['x'], q['y'], 0.0, self.solide)

        def dalle(x0, y0, x1, y1, z0, z, c):
            R.plan([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], c, (0, 0, 1))
            for p, r, n in (((x0, y0), (x1, y0), (0, -1)), ((x1, y0), (x1, y1), (1, 0)), ((x1, y1), (x0, y1), (0, 1)), ((x0, y1), (x0, y0), (-1, 0))): R.plan([(*p, z0), (*r, z0), (*r, z), (*p, z)], c, (*n, 0))
        dalle(-2.3, -1.3, 2.3, 1.3, 0, 0.08, BRONZE); dalle(-2.15, -1.15, 2.15, 1.15, 0.08, 0.14, DALLE)
        for k in range(3): dalle(-1.5 + 0.2 * k, 0.5 - 0.42 * k, 1.5 - 0.2 * k, 0.62 - 0.42 * k, 0.14, 0.155, BRONZE)
        C = [(0.85 * math.cos(math.pi * k / 6), -2.6 + 0.85 * math.sin(math.pi * k / 6)) for k in range(12)]; R.plan([(*p, 0.16) for p in C], BRONZE, (0, 0, 1))
        for a, b in zip(C, C[1:] + C[:1]): R.plan([(*a, 0), (*b, 0), (*b, 0.16), (*a, 0.16)], BRONZE, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2.6, 0))
        dalle(-0.22, -2.82, 0.22, -2.38, 0.16, 0.3, BRONZE)
        for dx, dy in ((0.2, 0.0), (0.0, 0.2)):
            for s in (-1, 1): R.plan([(-dx, -2.6 - dy, 0.3), (dx, -2.6 + dy, 0.3), (dx * 0.5, -2.6 + dy * 0.5, 0.62), (0, -2.6, 0.86), (-dx * 0.5, -2.6 - dy * 0.5, 0.62)], FEU, (s * dy, -s * dx, 0))
        self.prendre(q['x'], q['y'], 3.6)

    def p_bornes(self, q):
        """Bornes de pierre reliées de chaînes autour du terre-plein, ouvertes devant chaque axe de `trous` (degrés) pour les piétons."""
        x, y, r = q['x'], q['y'], q['ray']; n = int(2 * math.pi * r / q['pas']); demi = q['ouvre'] / 2 / r
        pts = []
        for k in range(n):
            a = 2 * math.pi * k / n; libre = any(abs((a - math.radians(t) + math.pi) % (2 * math.pi) - math.pi) < demi for t in q['trous'])
            pts.append(None if libre else (x + r * math.cos(a), y + r * math.sin(a)))
        for p, s in zip(pts, pts[1:] + pts[:1]):
            if p is None: continue
            R = Repere(self.F, *p, math.atan2(p[1] - y, p[0] - x), self.solide)
            # T627 : borne de pierre claire à six pans, un peu plus étroite en haut, coiffée d'une pointe basse (un cube brun avant)
            R.prisme(0, 0, 0.24, 0.2, 0, 0.74, 6, BORNE, rot=math.pi / 6); R.prisme(0, 0, 0.2, 0.0, 0.74, 0.83, 6, BORNE_HAUT, rot=math.pi / 6); R.solide(0, 0, 0.22, 0.22, 'zone-borne', 0.9)
            if s is None: continue
            L = math.dist(p, s); R = Repere(self.F, *p, math.atan2(s[1] - p[1], s[0] - p[0]), self.solide)
            for v in (-1, 1): R.plan([(0, 0, 0.55), (L, 0, 0.55), (L, 0, 0.62), (0, 0, 0.62)], A.FER, (0, v, 0))
            R.solide(L / 2, 0, L / 2, 0.05, 'zone-borne', 0.7)
