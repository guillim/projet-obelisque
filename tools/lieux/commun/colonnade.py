"""T823, `colonnade` (étape 1) : la rue du brouillon, et dessus les grands volumes du lieu, dans son repère (u à droite, v au nord ; façade de la Colonnade
vers u -61). Plan : le relevé ; hauteurs et profondeurs marquées [S] dans docs/details-colonnade.md. La Colonnade (`colonnade_palais.py`, étape 2), son fossé creusé sous le sol, le pont et ses parapets, le passage vers la Cour Carrée, le sable et le granit de la place, l'église,
le beffroi et la mairie (`colonnade_eglise.py`, étape 3). Arbres taillés, grille et mobilier : `colonnade_place.py` (étape 4). Atlas : `atlas_colonnade.py`."""
import json, math, os

import numpy as np

import atlas_colonnade as AT
import boutiques_colonnade as BC
import brouillon as B
import chez_voisin as CV
import plan_lieu as PLN
import sol_lieu as SL
import vue_lointaine as VL
import voisin as VO
import zones_outils as ZO
from colonnade_arcs import CALDAGUES, MEMORIAL, Arcs
from colonnade_eglise import Eglise
from colonnade_palais import BAL, BOUT, CORN, CORPS, FOND, GAUCHE, PASSE, Palais
from colonnade_place import Place
from repere import oreilles
from sol_jardin import GRAIN_SABLE, sol_perce
from zones_outils import Maille, trancher

PONT = (5.1, 14.5)                                                                 # rives du pont
# bord du fossé du côté du sol : au nord puis au sud du pont, de la façade à l'angle de la rue
NORD = [(-61.9, 21.8), (-58.2, 21.8), (-56.8, 21.2), (-56.2, 19.6), (-55.3, 19.4), (-55.3, 13.4), (-46.9, 14.4), (-45.4, 14.6), (-44.8, 15.6), (-42.5, 17.8), (-40.5, 19.0), (-38.3, 19.5), (-35.9, 19.7), (-35.9, 112.7)]
SUD = [(-61.9, -3.4), (-58.2, -3.4), (-56.8, -2.9), (-56.2, -1.3), (-55.2, -1.2), (-55.2, 5.0), (-46.9, 5.1), (-46.7, 3.9), (-45.5, 3.8), (-44.0, 1.9), (-41.8, 0.2), (-39.2, -0.9), (-35.9, -1.2), (-35.5, -94.7)]
BOUTS = [(GAUCHE, 112.7), (GAUCHE, 96.0)], [(GAUCHE, -94.7), (GAUCHE, -77.9)]                    # le retour de l'aile, puis le mur qui ferme le fossé à l'ouest : sans lui, un rectangle de ciel [S]
TROUS = [NORD + [(GAUCHE, 112.7), (GAUCHE, 96.0), (-61.9, 96.0)], SUD + [(GAUCHE, -94.7), (GAUCHE, -78.4), (-61.9, -78.4)]]


class Masses:
    """Faces de l'atlas, rangées par lumière : au soleil, à l'ombre (propre ou portée), en creux."""
    feuille = (AT.ZONES, AT.L, AT.H)
    fond, vers = 41, None                                                          # au-delà, le dos d'un prisme ne se voit jamais ; `vers` : passage d'un repère tourné à celui du lieu

    def __init__(self, O): self.O = O; self.m = {k: Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}) for k in AT.COULEURS}

    def face(self, pts, n, piece, st, ou=None):
        """`st` : place de chaque sommet dans le morceau, de 0 à 1."""
        if self.vers: pts, n = [self.vers[0](p) for p in pts], self.vers[1](n)
        S = ZO.VERS_SOLEIL; d = sum(a * b for a, b in zip(n, S)); m = [sum(p[i] for p in pts) / len(pts) + n[i] * 0.05 for i in range(3)]
        if ou is None: ou = '-creux' if n[2] < -0.5 else '-dos' if d < 0.05 or bool(self.O.a_l_ombre(*m)) else ''
        dessus, dessous = n[2] > 0.5, n[2] < -0.5
        if ou: e = min(0.0, -0.02 - d); n = [a + e * b for a, b in zip(n, S)]; q = math.sqrt(sum(a * a for a in n)) or 1.0; n = [a / q for a in n]
        # un dessus de pierre à l'ombre ne prend pas le bleu du ciel : il s'éclaire comme le mur sous lui
        if ou and dessus and piece != 'toit': n = (0.9, 0.22, 0.37)
        # un dessous reçoit le renvoi de la place mêlé au ciel d'en face : tourné tout droit vers le sol, il virerait à l'or
        # (jugé sur la vraie normale : un mur au couchant tourné hors du soleil penche aussi vers le bas, il passait pour un dessous et se dessinait à l'envers)
        if ou and dessous: n = (0.66, 0.16, -0.73)
        x, y, w, h = AT.ZONES[piece]; self.m[ou].face(pts, n, uv=[((x + 0.5 + s * (w - 1)) / AT.L, (y + 0.5 + t * (h - 1)) / AT.H) for s, t in st])

    def mur(self, a, b, z0, z1, piece='mur', ou=None, nb=None, k=1.0):
        """Pan vertical de a à b, la vue à droite en marchant. `nb` : autant de travées de toute la hauteur ; sinon le morceau à sa taille, coupé au bout."""
        L = math.dist(a, b)
        if L < 0.02 or z1 - z0 < 0.02: return
        t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0.0); l, h, _ = AT.PIECES[piece]; l, h = l * k, h * k
        if nb: S, Z = [(L * i / nb, L * (i + 1) / nb, 1.0) for i in range(nb)], [(z0, z1, 1.0)]
        else: S, Z = [(s, min(L, s + l), (min(L, s + l) - s) / l) for s in np.arange(0, L - 0.02, l)], [(z, min(z1, z + h), (min(z1, z + h) - z) / h) for z in np.arange(z0, z1 - 0.02, h)]
        P = lambda s, z: (a[0] + t[0] * s, a[1] + t[1] * s, z)
        for s0, s1, u in S:
            for za, zb, v in Z: self.face([P(s0, za), P(s1, za), P(s1, zb), P(s0, zb)], n, piece, [(0, 0), (u, 0), (u, v), (0, v)], ou)

    def plat(self, x0, y0, x1, y1, z, piece='mur', haut=True, ou=None, pas=None):
        l, h, _ = AT.PIECES[piece]; l, h = (pas, pas) if pas else (l, h)
        for x in np.arange(x0, x1 - 0.02, l):
            for y in np.arange(y0, y1 - 0.02, h): X, Y = min(x1, x + l), min(y1, y + h); u, v = (X - x) / l, (Y - y) / h; self.face([(x, y, z), (X, y, z), (X, Y, z), (x, Y, z)], (0, 0, 1 if haut else -1), piece, [(0, 0), (u, 0), (u, v), (0, v)], ou)

    def bloc(self, x0, y0, x1, y1, z0, z1, piece='mur', faces='hsneo', ou=None, nb=None):
        """Boîte : h dessus, b dessous, s, n, e, o. `nb` : travées par face {'e': 5}, avec leur morceau {'e': (5, 'ogive')}."""
        c = {'s': ((x0, y0), (x1, y0)), 'e': ((x1, y0), (x1, y1)), 'n': ((x1, y1), (x0, y1)), 'o': ((x0, y1), (x0, y0))}
        for f in faces:
            if f in c: q = (nb or {}).get(f); self.mur(*c[f], z0, z1, q[1] if q else piece, ou, q[0] if q else None)
        if 'h' in faces: self.plat(x0, y0, x1, y1, z1, piece, True, ou)
        if 'b' in faces: self.plat(x0, y0, x1, y1, z0, piece, False, ou)

    def pignon(self, a, b, z0, h, piece='mur'):
        """Triangle de a à b, haut de `h`, par bandes : la pierre y garde sa taille."""
        L = math.dist(a, b); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (t[1], -t[0], 0.0); l, k, _ = AT.PIECES[piece]; S = sorted({*np.arange(0, L, l).tolist(), L / 2, L}); c = lambda s: h * (1 - abs(2 * s / L - 1)); P = lambda s, z: (a[0] + t[0] * s, a[1] + t[1] * s, z0 + z)
        for s0, s1 in zip(S, S[1:]):
            e = math.floor(s0 / l) * l; q = max(1.0, max(c(s0), c(s1)) / k)
            pts = [(s0, 0), (s1, 0)] + ([(s1, c(s1))] if c(s1) > 0.01 else []) + ([(s0, c(s0))] if c(s0) > 0.01 else []); self.face([P(*p) for p in pts], n, piece, [((s - e) / l, z / k / q) for s, z in pts])

    def toit(self, x0, y0, x1, y1, z0, h, piece='toit'):
        """Deux pans, faîte le long de x."""
        ym, d = (y0 + y1) / 2, (y1 - y0) / 2; q = math.hypot(d, h); nb = max(1, round((x1 - x0) / 9))
        for i in range(nb):
            a, b = x0 + (x1 - x0) * i / nb, x0 + (x1 - x0) * (i + 1) / nb
            for y, s in ((y0, -1), (y1, 1)): self.face([(a, y, z0), (b, y, z0), (b, ym, z0 + h), (a, ym, z0 + h)], (0, s * h / q, d / q), piece, [(0, 0), (1, 0), (1, 1), (0, 1)])

    def prisme(self, cx, cy, r0, r1, z0, z1, n, piece, rot=0.0):
        P = lambda r, i, z: (cx + r * math.cos(rot + 2 * math.pi * i / n), cy + r * math.sin(rot + 2 * math.pi * i / n), z); p = math.atan2(r0 - r1, z1 - z0)
        for i in range(n):
            a = rot + 2 * math.pi * (i + 0.5) / n
            # au fond de la place, le dos ne se voit jamais
            if cx > self.fond and math.cos(a) > 0.8: continue
            self.face([P(r0, i, z0), P(r0, i + 1, z0), P(r1, i + 1, z1), P(r1, i, z1)], (math.cos(a) * math.cos(p), math.sin(a) * math.cos(p), math.sin(p)), piece, [(0, 0), (1, 0), (1, 1), (0, 1)])


class Colonnade(Palais, Arcs, Eglise, Place, B.Brouillon):
    def volume_nu(self, v):
        if v['genre'] != 'colonnade': return super().volume_nu(v)
        M = self.M = Masses(self.O); self.miens = []
        # ce qui fait de l'ombre, avant toute face
        for y0, y1, u, _ in CORPS: self.O.boite(GAUCHE, y0, u - 0.05, y1, 0, CORN); self.ombre_poly([(GAUCHE, y0), (u, y0), (u, y1), (GAUCHE, y1)], BAL)
        self.ombres_eglise()
        self.palais(M); self.fosse(M); self.eglise(M); self.beffroi(M); self.mairie(M); self.cloture()

    def masse(self, x0, y0, x1, y1, h, sol=True):
        self.O.boite(x0 + 0.05, y0 + 0.05, x1, y1 - 0.05, 0, h)
        if sol: self.ombre_poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], h)

    def arret(self, a, b, e, z):
        """Solide dessiné : le bord de l'aire s'y arrête sans clôture de rue."""
        L = math.dist(a, b); self.solide((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, e / 2, 'zone-pavillon', z, (b[0] - a[0]) / L, (b[1] - a[1]) / L); self.miens.append((*a, *b, 0.0, 0.0))

    # ------------------------------------------------------------ le fossé, le pont
    def fosse(self, M):
        M.plat(-61.9, -94.7, -35.4, 112.8, FOND, 'fosse', ou='-creux', pas=13.3); M.plat(GAUCHE, 96.0, -61.9, 112.8, FOND, 'fosse', ou='-creux', pas=14.0); M.plat(GAUCHE, -94.7, -61.9, -78.0, FOND, 'fosse', ou='-creux', pas=14.0)
        for L, sens in ((NORD + BOUTS[0], 1), (SUD + BOUTS[1], -1)):
            for a, b in zip(L[1:], L[2:]):
                l = math.dist(a, b); n = ((b[1] - a[1]) / l * -sens, (b[0] - a[0]) / l * sens); p = (a, b) if sens < 0 else (b, a)      # n : vers le vide
                pont = abs(a[1] - b[1]) < 1.2 and a[0] < -50 < b[0]
                if pont:
                    q = [(a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5) for i in (0, 1.5, 3.5, 5)]
                    for i, (c, d) in enumerate(zip(q, q[1:])): M.mur(*((c, d) if sens < 0 else (d, c)), FOND, -0.45, 'arche' if i == 1 else 'soutien', '-creux', 1 if i == 1 else None)
                    M.mur(*p, -0.45, 0.0)
                else: M.mur(*p, FOND, 0.0, 'soutien')
                # parapet : pierre pleine de 85 cm [S], couvertine en saillie
                e, o = 0.42, 0.06; A, C = [tuple(v[i] - n[i] * e for i in (0, 1)) for v in (a, b)]; P = lambda v, d: (v[0] + n[0] * d, v[1] + n[1] * d)
                M.mur(*p, 0.0, 0.72); M.mur(*((C, A) if sens < 0 else (A, C)), 0.0, 0.72)
                for z in ((0.72, 0.86),): M.mur(P(p[0], o), P(p[1], o), *z); M.mur(*[P(v, -o) for v in ((C, A) if sens < 0 else (A, C))], *z)
                q = [P(a, o), P(b, o), P(C, -o), P(A, -o)]; k = min(1.0, l / 8.0); M.face([(*v, 0.86) for v in q], (0, 0, 1), 'mur', [(0, 0), (k, 0), (k, 0.08), (0, 0.08)])
                if l > 0.8 and a[0] > -59: self.arret(*[tuple((v[i] + w[i]) / 2 for i in (0, 1)) for v, w in ((a, A), (b, C))], 0.55, 0.86)

    def clore(self): self.murs_sol += self.miens; super().clore()

    # ------------------------------------------------------------ le sol
    def voirie(self):
        super().voirie(); p = self.p; self.vide = p.masque(TROUS); self.dalle = p.contours(~p.chaussee & ~self.vide, 0.4, 6.0)

    def peindre_sol(self):
        super().peindre_sol(); Fe, p = self.Fe, self.p; aires = lambda *k: [e['s'] for e in self.d['aires'] if e.get('surface') in k and len(e.get('s', ())) > 2]; ch = Fe.lire(p, p.chaussee); herbe = Fe.lire(p, p.herbe)
        r = np.random.RandomState(823); C = B.Image
        nap = lambda m: np.asarray(C.fromarray((r.rand(max(2, int(Fe.LY / m)), max(2, int(Fe.LX / m))) * 255).astype(np.uint8)).resize((Fe.W, Fe.H), C.BICUBIC), float) / 255 - 0.5
        s = np.clip(Fe.part(aires('compacted')) * ~ch * ~herbe, 0, 1); w = nap(9.0) * 0.16 + nap(2.4) * 0.12 + nap(0.8) * 0.07
        sable = np.array(self.st['sable'], float) * (1 + w[..., None] * np.array([1.0, 1.05, 1.3]))
        # à l'ombre du palais, le sable garde sa chaleur
        o = np.clip(Fe.ombre, 0, 1)[..., None]; sable *= 1 + o * np.array(self.st['ombre_chaude']); Fe.rgb += (sable - Fe.rgb) * s[..., None]; Fe.masque[s > 0.5] = (0, 0, GRAIN_SABLE, 0)

    def mailler_sol(self):
        p, Fe = self.p, self.Fe; sol = Maille({'position': 3, 'normal': 3, 'uv': 2}); x0, x1, y0, y1 = p.cadre; Y = p.Y[:, None] < Fe.pli; milieu = sum(PONT) / 2
        for Fe.cote, a, b, m in ((0, y0, Fe.pli, Y), (1, Fe.pli, y1, ~Y)):
            q = sorted({a, b, *([milieu] if a < milieu < b else [])}); sol_perce(sol, Fe.uv, [x0, x1], list(zip(q, q[1:])), TROUS)
            for ext, trous in p.contours(~p.chaussee & ~self.vide & m, 0.4, 6.0): SL.dalles(sol, Fe, [PLN.ponter(ext, trous)], oreilles)
        Fe.cote = None; self.rives(); uv = Fe.uv(0.0, 60.0)
        for m in self.murs_sol:
            if m in self.miens: continue
            for a, b, c, d, haut in B.MA.fonds_coupes(m, getattr(self.FA, 'retraits', ())): self.FA.fonds(sol, uv, a, b, c, d, *m[4:], haut=haut)
        # avant la porte, le sol est celui de la cour ; il ne reste que celui des deux flancs du palais
        cour, place = trancher(sol, 'x', BOUT); sud, reste = trancher(cour, 'y', -78.1)
        for m in (sud, trancher(reste, 'y', 96.3)[1]): VO.joindre(place, m)
        return place

    def rives(self):
        """Bordure de granit affleurante entre le sable, les pelouses et les dalles : dessinée, la feuille du sol (20 cm par point) la noierait."""
        p = self.p; m = p.masque([e['s'] for e in self.d['aires'] if e.get('surface') == 'compacted' and len(e.get('s', ())) > 2]) & ~p.chaussee & ~self.vide; bord = p.elargir(p.chaussee | self.vide, 1.0); vues = []
        for g in (m & ~p.herbe, p.herbe & ~p.chaussee):
            for ext, trous in p.contours(g, 0.5, 12.0):
                for L in (ext, *trous):
                    for a, b in zip(L, list(L[1:]) + [L[0]]):
                        l = math.dist(a, b); n = max(1, round(l / 7.0))
                        if l < 0.3: continue
                        x, y = (b[0] - a[0]) / l * 0.14, (b[1] - a[1]) / l * 0.14
                        for i in range(n):
                            c, d = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in (i, i + 1)]; q = ((c[0] + d[0]) / 2, (c[1] + d[1]) / 2)
                            if p.lire(bord, *q) or not self.dans_aire(q) or any(math.dist(q, v) < 1.5 for v in vues): continue
                            vues.append(q); self.V.plan([(c[0] - x + y, c[1] - y - x, 0.112), (d[0] + x + y, d[1] + y - x, 0.112), (d[0] + x - y, d[1] + y + x, 0.112), (c[0] - x - y, c[1] - y + x, 0.112)], (212, 190, 148))

    def dans_aire(self, q): return any(b[0] - 1 < q[0] < b[2] + 1 and b[1] - 1 < q[1] < b[3] + 1 for b in self.aire)

    def _matieres(self, mailles, textures, mats, copies):
        super()._matieres(mailles, textures, mats, copies); self.matieres_place(mailles, textures, mats)
        mailles += [dict(nom=self.nom + '-masses' + k, mat='z-colonnade' + k, m=m) for k, m in self.M.m.items() if m.tri()]; textures += AT.textures(); mats += AT.mats()


def troncs_nus(lieux, mailles, copies):
    """B1286 : `chez_voisin` ôte les feuilles des arbres plantés chez ces lieux, pas les copies de leurs troncs : un tronc resté sans feuilles au-dessus de lui part aussi."""
    F = CV.fiches.fiches(); B = [b for n in lieux for b in F[n]['catalogue']['aire']]; f = next(e['m'] for e in mailles if e['nom'].endswith('-platanes')); P = np.asarray(f.a['position']).reshape(-1, 3)[np.unique(f.idx)]; P = P[P[:, 1] > 3]
    for c in copies:
        if c['modele'] in ('tronc', 'platane') and B: p = np.asarray(c['poses'], float).reshape(-1, 5); nu = np.array([bool(CV.dans(B, np.array([[q[0], -q[2]]]))[0]) and np.hypot(P[:, 0] - q[0], P[:, 2] - q[2]).min() > 1.5 for q in p]); print('troncs nus ôtés :', c['modele'], int(nu.sum()), 'sur', len(p)); c['poses'] = p[~nu].reshape(-1).tolist()


def cour_au_loin(cat, mailles, textures, mats):
    """T823 : la cour au bout de la voûte, tant que `carree` n'est pas là."""
    x, y, nx, ny = (cat[k] for k in ('x', 'y', 'nx', 'ny')); a = math.degrees(math.atan2(ny, nx)); P = lambda d, l: (x + nx * d - ny * l, y + ny * d + nx * l)
    vues = [(*P(d, l), 180 + a + s, 8) for d, l, s in ((2.5, 0, 0), (2.5, 1.3, 0), (2.5, -1.3, 0), (3, 0, 25), (3, 0, -25), (15, 0, 0), (45, 6, 7), (45, -6, -7), (90, 0, 0))]
    VL.poser(mailles, textures, mats, 'carree', 'repli', vues, murs=VL.porche(x, y, nx, ny, PASSE + 0.02, 7.02) + VL.porche(*P(14, 0), nx, ny, PASSE + 0.02, 7.02), sans=('carree-jet', 'carree-eau', 'carree-ouest-fond'), zone=(1325, -60, 1466, 140), sol=(1325, 1500), k=6, k_sol=6)


def construire(nom, fiche):
    f = os.path.join(B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    lieu = Colonnade(nom, fiche, json.load(open(f, encoding='utf-8'))); BC.brancher(lieu); sim, vie, mailles, textures, *reste = lieu.rendre()
    # closes de tous côtés : déclarées, dans le repère du jeu, les passants les contournent
    vie['pelouses'] = [[[round(q, 1) for q in lieu.rl.jeu(*p)] for p in L] for L in (MEMORIAL, CALDAGUES)]
    troncs_nus(fiche['paquet']['style'].get('chez_voisin', ()), mailles, reste[2])
    vide = fiche['paquet']['style'].get('atlas_vide')
    if fiche['paquet']['style'].get('horizon_sud'): import colonnade_horizon as CH; CH.poser(lieu, mailles, reste[0])
    if vide: import atlas_serre as AS; textures = AS.serrer(mailles, textures, vide, 86)
    cour_au_loin(fiche['catalogue'], mailles, textures, reste[0])
    return (sim, vie, mailles, textures, *reste)
