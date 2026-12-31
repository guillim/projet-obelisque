"""Façades de pierre ornées d'une rue (T260 à T302, sorties de la rue Royale en T363) : murs texturés sur l'atlas de
`zones_royale_facades.py`, taillés le long de l'ombre portée, baies renfoncées, encadrements, bandeaux, corniches, balcons, devantures,
bannes, combles à lucarnes et souches. Un mur n'est pas un solide : c'est l'aire de jeu qui s'y arrête (docs/domaines/zones.md)."""
import math

import numpy as np

import zones_royale_facades as A
from repere import Repere
from zones_outils import DOS, PIERRE_SOLEIL, VERS_SOLEIL, Maille, Murs, ReliefRenvoi, ombre_mur, webp

PIERRE, PIERRE_C = (211, 200, 177), (228, 218, 198)
# Lumière chaude renvoyée par les façades au soleil vers les murs qui n'en ont pas (T271) : gain de l'éclairage d'ambiance, par canal
RENVOI = (2.3, 1.95, 1.6)
FER_N = (30, 31, 35)
TOIT = 12.0                                       # profondeur du terrasson dessiné derrière le brisis
Z_RDC, REC_ARC, REC_DROITE = 5.8, 0.42, 0.3         # T282 : sommet des arcs du rez-de-chaussée ; renfoncement des baies en plein cintre et des devantures droites
ARDOISE, PLOMB, BRIQUE = (92, 100, 114), (150, 156, 162), (164, 130, 110)
TOILES = [(30, 30, 34), (96, 26, 32), (26, 58, 46), (222, 214, 192), (32, 46, 86), (120, 30, 36)]
# T302 (B443) : des immeubles moins pareils sans autre atlas. Une maison du nord ou de la place sur trois environ a une pierre
# plus grise et plus chaude (non ravalée) : ses murs vont dans trois maillages aux mêmes matériaux, d'une autre couleur (même
# programme, trois appels de dessin au plus) ; son relief de pierre prend le même ton par ses couleurs de sommet.
TON_B = (0.8, 0.75, 0.68)
PIERRE_B, PIERRE_CB = (tuple(int(v * t ** (1 / 2.2)) for v, t in zip(c, TON_B)) for c in (PIERRE, PIERRE_C))
DEVANTURES = [(28, 54, 44), (24, 30, 52), (64, 24, 28), (30, 30, 34), (70, 52, 32), (16, 40, 50)]
BALCONS = ((1, 4), (2, 4), (1,), (2, 5))            # étages des balcons filants, par immeuble
PROF = 30.0                                       # profondeur des immeubles pour les ombres
FOND_MUR = (0.55, 6.5)                            # T284 : mur de fond derrière les façades : recul (au-delà des baies renfoncées), hauteur


def haut_maison(etages): return A.RDC + A.ETAGE * (etages - 1) + 0.1


def etages_de(haut): return max(4, min(7, round((haut - A.RDC) / A.ETAGE) + 1))


def maisons_tirees(L, graine, larg=(18.4, 13.8, 20.7, 16.1, 23.0, 11.5), et=(6, 7, 6, 5, 7, 6, 5)):
    """Immeubles tirés le long d'un mur de L m : [(s0, s1, hauteur, dessin de l'atlas)]."""
    r, sa, i = [], 0.0, graine
    while sa < L - 1e-6:
        sb = sa + larg[i % len(larg)]
        if L - sb < 9.0: sb = L
        r.append((sa, sb, haut_maison(et[(i * 3 + graine) % len(et)]), i % 3)); sa = sb; i += 1
    return r


H_PLAT = 3.56                                      # B961 : bas de l'entablement du dessin, au-dessus d'un rez-de-chaussée posé à part
H_VIT, VIDE = 4.16, 5.8                            # T566 : bas du mur au-dessus des commerces ; vide entre deux commerces à partir duquel l'immeuble garde son rez-de-chaussée dessiné


def trous(vitrines, L):
    """Les vides de plus de `VIDE` m laissés le long d'un front de L m par ses commerces."""
    r, s = [], 0.0
    for u, v, *_ in [*sorted(vitrines), (L, L)]:
        if u - s >= VIDE: r.append((s, u))
        s = max(s, v)
    return r


class Facades:
    """`O` : occulteurs (Ombres), à remplir avant ; `F` : relief du mobilier (bannes, souches, fers) ; `ordre` : corniche, faîte et recul
    du comble de l'ordonnance 'S' ; `comble` : recul et hauteur du comble des immeubles 'N' ; `porte` : place de la première porte cochère."""
    def __init__(self, O, F, rebond=0.4, ordre=(16.0, 19.5, 2.3), comble=(2.0, 3.3), porte=30.9):
        self.O, self.F, self.ordre, self.comble, self.porte = O, F, ordre, comble, porte
        self.isole = False                                                         # T551 : façade seule, sans immeuble du relevé derrière elle
        self.pignon = lambda a, b: True                                           # T402 : ce pignon, de `a` à `b`, est-il à dessiner ?
        self.P = ReliefRenvoi(O, PIERRE_SOLEIL, RENVOI, rebond)
        self.M = M = Murs(O, A.AL, A.AH)
        self.balcons = BALCONS
        self.nu = None                                                            # T570 : (s0, s1, z0, z1), le mur nu d'un rez-de-chaussée resté à plat
        self.vitrines, self.baies, self.bois = [], [], None                        # T566 : commerces du front en cours [(s0, s1, clef, lieu)] ; baies laissées ouvertes [(milieu, arc ?, clef)] ; façades de bois continues : (clefs, haut)
        self.rez_plat = None                                                      # B961 : pose le rez-de-chaussée d'une maison à plat (sinon celui du dessin de l'atlas), jusqu'à `H_PLAT`
        self.souches_une = 0                                                      # T554 : une souche par immeuble au lieu de deux jusqu'à ce relief
        self.sans_souche = []
        self.souche_fine = True                                                   # couronnement et mitron des souches
        self.second_ton = True                                                    # deux tons de pierre pour les genres 'N' (trois appels)
        neuf = lambda: Maille(M.soleil.attrs, M.soleil.fixes)
        self.soleil, self.dos, self.ombre = M.soleil, neuf(), M.ombre              # murs au soleil ; murs qui lui tournent le dos ; ombre portée
        self.soleil_b, self.dos_b, self.ombre_b = neuf(), neuf(), neuf()           # T302 : pierre du second ton

    def occulter(self, x0, y0, x1, y1, nx, ny, h, f, rec, prof=PROF):
        """Volume d'un immeuble derrière sa façade (x0, y0)–(x1, y1) de normale (nx, ny) : corps jusqu'à la corniche, comble en retrait."""
        self.O.boite(x0, y0, x1 - nx * prof, y1 - ny * prof, 0, h); self.O.boite(x0 - nx * rec, y0 - ny * rec, x1 - nx * prof, y1 - ny * prof, 0, f)

    def rangee(self, x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=TOIT):
        """Mur texturé d'une rangée de l'atlas, son relief et son comble. Genres : 'S' la rue au sud du carrefour (une ordonnance de
        16 m, brisis d'ardoise à lucarnes), 'N' immeubles distincts du nord et de la place (`maisons`), 'P' flanc des palais (24 m,
        sans comble). Relief : 2 = bandeaux, corniche, balcons, devantures en applique, stores ; 1 = bandeaux et corniche ; 0 = mur nu.
        `coupes` : le comble tourne au début, à la fin (part de son recul : 1 à angle droit) ; `maisons` : [(s0, s1, hauteur, dessin)] des genres 'N' et 'P'."""
        O, M, P, F, AL, AH = self.O, self.M, self.P, self.F, A.AL, A.AH
        MUR_SOLEIL, MUR_DOS, OMBRE_A, MUR_SOLEIL_B, MUR_DOS_B, OMBRE_B = self.soleil, self.dos, self.ombre, self.soleil_b, self.dos_b, self.ombre_b
        L = math.hypot(x1 - x0, y1 - y0); tx, ty = (x1 - x0) / L, (y1 - y0) / L
        p = lambda s, pr, z: (x0 + tx * s + nx * pr, y0 + ty * s + ny * pr, z)
        face = 'o' if nx < 0 else 'e' if nx > 0 else 's' if ny < 0 else 'n'; bouts = 'sn' if ny == 0 else 'oe'
        soleil = nx * VERS_SOLEIL[0] + ny * VERS_SOLEIL[1] > DOS
        M.soleil = MUR_SOLEIL if soleil else MUR_DOS; M.ombre = OMBRE_A
        envers = tx * ny - ty * nx < 0                                             # le mur court de gauche à droite pour qui le regarde
        rep = Repere(None, x0, y0, math.atan2(ty, tx) if envers else math.atan2(-ty, -tx))
        def quad(sa, sb, pa, za, pb, zb, ua, ub, va, vb, n=None):
            M.soleil.face([p(sa, pa, za), p(sb, pa, za), p(sb, pb, zb), p(sa, pb, zb)], n or (nx, ny, 0), uv=[(ua / AL, va / AH), (ub / AL, va / AH), (ub / AL, vb / AH), (ua / AL, vb / AH)])
        def decoupe(pts, pr, u0, z0):
            """Morceau de façade avancé de `pr`, qui relit l'atlas à sa place : [(s, z)] le long du mur."""
            M.soleil.face([p(s_, pr, z) for s_, z in pts], (nx, ny, 0), uv=[((u0 + s_) / AL, (z0 + z) / AH) for s_, z in pts])
        def chambranle(sc, w, z0, z1, u0, v0, pr=0.09, lg=0.17, corniche=False):
            """Encadrement de fenêtre en relief (T271) : cadre avancé, ses retours vers la baie, appui et corniche en saillie."""
            a, b = sc - w, sc + w; zb = z0 - 0.02
            for q in ([(a - lg, zb), (a, zb), (a, z1), (a - lg, z1 + lg)], [(b, zb), (b + lg, zb), (b + lg, z1 + lg), (b, z1)], [(a, z1), (b, z1), (b + lg, z1 + lg), (a - lg, z1 + lg)]): decoupe(q, pr, u0, v0)
            for s_, v in ((a, (tx, ty, 0)), (b, (-tx, -ty, 0))): P.plan([p(s_, 0, zb), p(s_, pr, zb), p(s_, pr, z1), p(s_, 0, z1)], PIERRE, v)
            P.plan([p(a, 0, z1), p(b, 0, z1), p(b, pr, z1), p(a, pr, z1)], PIERRE, (0, 0, -1))
            saillie(P, a - 0.26, b + 0.26, z0 - 0.19, z0 - 0.02, 0.2, PIERRE_C, 'hb' + bouts)
            if corniche: saillie(P, a - 0.36, b + 0.36, z1 + 0.31, z1 + 0.5, 0.3, PIERRE_C, 'hb' + bouts)
        def archivolte(sc, ray, zs, u0, v0, pr=0.12, lg=0.26, n=9, rec=0.0):
            """Archivolte et piédroits en relief d'une baie en plein cintre, avec l'intrados."""
            C = [(sc - ray, 0.66)] + [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)] + [(sc + ray, 0.66)]
            D = [(sc - ray - lg, 0.66)] + [(sc - math.cos(math.pi * k / n) * (ray + lg), zs + math.sin(math.pi * k / n) * (ray + lg)) for k in range(n + 1)] + [(sc + ray + lg, 0.66)]
            for k in range(n + 2):
                decoupe([C[k], C[k + 1], D[k + 1], D[k]], pr, u0, v0)
                ds, dz = C[k + 1][0] - C[k][0], C[k + 1][1] - C[k][1]; v = (tx * dz, ty * dz, -ds)
                P.plan([p(C[k][0], -rec, C[k][1]), p(C[k + 1][0], -rec, C[k + 1][1]), p(C[k + 1][0], pr, C[k + 1][1]), p(C[k][0], pr, C[k][1])], PIERRE, v, 0.9)
        def pan(sa, sb, z0, z1):
            """Pan de mur droit de z0 à z1 (T282), taillé le long de l'ombre portée s'il en reçoit."""
            gs, gz = np.meshgrid(np.linspace(sa + 0.2, sb - 0.2, max(2, int((sb - sa) / 1.7))), np.linspace(z0 + 0.3, z1 - 0.3, max(2, int((z1 - z0) / 1.3))))
            if soleil and O.a_l_ombre(x0 + tx * gs + nx * 0.06, y0 + ty * gs + ny * 0.06, gz).any():
                M.mur(x0 + tx * sa, y0 + ty * sa, x0 + tx * sb, y0 + ty * sb, nx, ny, z1, u0=u0 + sa, z0=z0, v0=(za + z0) / AH, v1=(za + z1) / AH)
            else: quad(sa, sb, 0, z0, 0, z1, u0 + sa, u0 + sb, za + z0, za + z1)
        def fond(pts, rec):
            """Polygone en éventail depuis son premier point, reculé de `rec` derrière le mur, qui relit l'atlas à sa place (T282)."""
            c = p(sum(q[0] for q in pts) / len(pts), 0.06, sum(q[1] for q in pts) / len(pts))
            m = M.ombre if soleil and bool(O.a_l_ombre(*c)) else M.soleil
            m.face([p(s_, -rec, z) for s_, z in pts], (nx, ny, 0), uv=[((u0 + s_) / AL, (za + z) / AH) for s_, z in pts])
        chez = lambda sc: next((q[2] for q in self.vitrines if q[0] <= sc <= q[1]), None)
        continu = [(q[0], q[1]) for q in self.vitrines if self.bois and q[2] in self.bois[0]]
        def bas(sa, sb):
            """Le mur entre deux baies, ôté derrière une façade de bois continue (T566)."""
            for u, v in continu:
                if u < sb and v > sa:
                    a, b = max(sa, u), min(sb, v)
                    if a - sa > 0.02: pan(sa, a, 0.0, Z_RDC)
                    pan(a, b, self.bois[1], Z_RDC)
                    if sb - b > 0.02: pan(b, sb, 0.0, Z_RDC)
                    return
            pan(sa, sb, 0.0, Z_RDC)
        def baie_arc(sc, ray=1.3, zs=4.5, n=9, vide=0.0, du=0.0):
            """Baie en plein cintre renfoncée de REC_ARC (T282) : le mur est ouvert, le fond relit la porte ou la boutique de l'atlas."""
            C = [(sc - math.cos(math.pi * k / n) * ray, zs + math.sin(math.pi * k / n) * ray) for k in range(n + 1)]; G, D = (sc - ray, Z_RDC), (sc + ray, Z_RDC); m = n // 2 + 1
            fond([G] + C[:m + 1] + [D], 0.0); fond([D] + C[m:], 0.0)
            if vide:                                                             # T566 : seule la demi-lune relit l'atlas, `du` plus loin ; la vitrine se loge dessous
                M.soleil.face([p(s_, -REC_ARC, z) for s_, z in [(sc - ray, vide), (sc + ray, vide)] + C[::-1]], (nx, ny, 0), uv=[((u0 + s_ + du) / AL, (za + z) / AH) for s_, z in [(sc - ray, vide), (sc + ray, vide)] + C[::-1]])
            else: fond([(sc - ray, 0.0), (sc + ray, 0.0)] + C[::-1], REC_ARC)
            archivolte(sc, ray, zs, u0, za, rec=REC_ARC)
            for s_, v in ((sc - ray, (tx, ty, 0)), (sc + ray, (-tx, -ty, 0))): P.plan([p(s_, -REC_ARC, 0), p(s_, 0, 0), p(s_, 0, 0.66), p(s_, -REC_ARC, 0.66)], PIERRE, v, 0.9)
        def baie_droite(sc, w=1.1, zt=3.55, vide=False):
            """Devanture droite renfoncée de REC_DROITE (T282) sous son linteau : tableaux et sous-face de pierre."""
            if not vide: fond([(sc - w, 0.0), (sc + w, 0.0), (sc + w, zt), (sc - w, zt)], REC_DROITE)
            pan(sc - w, sc + w, zt, Z_RDC)
            for s_, v in ((sc - w, (tx, ty, 0)), (sc + w, (-tx, -ty, 0))): P.plan([p(s_, -REC_DROITE, 0), p(s_, 0, 0), p(s_, 0, zt), p(s_, -REC_DROITE, zt)], PIERRE, v, 0.9)
            P.plan([p(sc - w, -REC_DROITE, zt), p(sc + w, -REC_DROITE, zt), p(sc + w, 0, zt), p(sc - w, 0, zt)], PIERRE, (0, 0, -1), 0.9)
        droit = min(abs(nx), abs(ny)) < 1e-3
        if not droit: face, bouts = 's', 'oe'                                     # mur en biais : boîtes dans le repère du mur (x le long, -y vers la rue)
        def saillie(m, sa, sb, z0, z1, pr, c, faces='hb', k=1.0):
            if not droit: rep.cible = m; rep.bloc(sa if envers else -sb, -pr, sb if envers else -sa, 0.0, z0, z1, c, faces + face, k); return
            xa, ya = x0 + tx * sa, y0 + ty * sa; xb, yb = x0 + tx * sb + nx * pr, y0 + ty * sb + ny * pr
            m.bloc(min(xa, xb), min(ya, yb), max(xa, xb), max(ya, yb), z0, z1, c, faces + face, k)
        def store(sc, zt, c, demi=1.25, av=0.95):
            """Banne de boutique (T282) : toile unie à faible pente, lambrequin droit, sous-face claire, joues ; ni bras ni inscription."""
            a, b = sc - demi, sc + demi; ze = zt - 0.34; clair = tuple(int(v * 0.8) for v in c)
            F.plan([p(a, 0.02, zt), p(b, 0.02, zt), p(b, av, ze), p(a, av, ze)], c, (nx, ny, 2))
            F.plan([p(a, 0.02, zt - 0.02), p(b, 0.02, zt - 0.02), p(b, av, ze - 0.02), p(a, av, ze - 0.02)], clair, (-nx, -ny, -2), 1.1)
            F.plan([p(a, av, ze), p(b, av, ze), p(b, av, ze - 0.2), p(a, av, ze - 0.2)], c, (nx, ny, 0), 0.9)
            F.plan([p(a, av - 0.012, ze - 0.02), p(b, av - 0.012, ze - 0.02), p(b, av - 0.012, ze - 0.2), p(a, av - 0.012, ze - 0.2)], clair, (-nx, -ny, 0), 0.9)
            for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, 0.02, zt), p(s_, av, ze), p(s_, av, ze - 0.2)], c, v, 0.8)
        def applique(sa, sb, z1, ua, ub, zr, c, pr=0.17):
            """Devanture de bois en applique : la boutique avance de `pr` devant le mur (sa face relit l'atlas), joues et dessus peints."""
            quad(sa, sb, pr, 0.0, pr, z1, ua, ub, zr, zr + z1)
            F.plan([p(sa, 0, z1), p(sb, 0, z1), p(sb, pr, z1), p(sa, pr, z1)], c, (0, 0, 1))
            for s_, v in ((sa, (-tx, -ty, 0)), (sb, (tx, ty, 0))): F.plan([p(s_, 0, 0), p(s_, pr, 0), p(s_, pr, z1), p(s_, 0, z1)], c, v, 0.8)
        def comble(sa, sb, h, f, rec, c0, c1, ardoise, ua, ub):
            """Brisis (ardoise à lucarnes ou zinc), terrasson et pignons d'un immeuble."""
            bas = h if relief or self.isole else 12.0                           # T551 : sous le pignon d'une façade nue, un mur jusqu'aux voisins (il flottait) ; T571 : une façade seule a son bout dessiné, plus bas
            zb, hb = (A.Z_ARDOISE, A.H_ARDOISE) if ardoise else (A.Z_ZINC, A.H_ZINC)
            M.soleil.face([p(sa, -0.3, h + 0.02), p(sb, -0.3, h + 0.02), p(sb - c1 * rec, -rec, f), p(sa + c0 * rec, -rec, f)], (nx * 0.87, ny * 0.87, 0.5),
                          uv=[(ua / AL, zb / AH), (ub / AL, zb / AH), (ub / AL, (zb + hb) / AH), (ua / AL, (zb + hb) / AH)])
            MUR_SOLEIL.face([p(sa + c0 * rec, -rec, f), p(sb - c1 * rec, -rec, f), p(sb - c1 * rec, -toit, f), p(sa + c0 * rec, -toit, f)], (0, 0, 1),
                          uv=[(0, A.Z_ZINC / AH), ((sb - sa) / AL, A.Z_ZINC / AH), ((sb - sa) / AL, (A.Z_ZINC + A.H_ZINC) / AH), (0, (A.Z_ZINC + A.H_ZINC) / AH)])
            for bout, coupe, v in ((sa, c0, (-tx, -ty, 0)), (sb, c1, (tx, ty, 0))):   # pignon de pierre là où le comble ne tourne pas
                if not coupe: P.plan([p(bout, -0.3, bas), p(bout, -0.3, h), p(bout, -rec, f), p(bout, -toit, f), p(bout, -toit, bas)] if bas < h and self.pignon(p(bout, 0, 0), p(bout, -toit, 0)) else [p(bout, -0.3, h), p(bout, -rec, f), p(bout, -toit, f), p(bout, -toit, h)], PIERRE, v, 0.92)
        def souches(sa, sb, f, rec, pas, dec):
            k = 0; sc = sa + dec
            while sc < sb - 1.0:                                                 # souches de brique et de pierre en travers du toit, aux mitoyens
                if sc > sa + 1.0:
                    hs = f + 2.3 + 0.7 * ((k * 53 + graine * 17) % 7) / 7; q = [p(sc - 0.42, -rec - 0.2, 0), p(sc + 0.42, -rec - 2.9, 0)]
                    xa, xb, ya, yb = min(q[0][0], q[1][0]), max(q[0][0], q[1][0]), min(q[0][1], q[1][1]), max(q[0][1], q[1][1])
                    if any(math.dist(((xa + xb) / 2, (ya + yb) / 2), q) < 1.5 for q in self.sans_souche): sc += pas; k += 1; continue      # T992 : `style.sans_souche`
                    F.bloc(xa, ya, xb, yb, f - 0.6, hs, BRIQUE, 'snoe')
                    if not self.souche_fine: sc += pas; k += 1; continue
                    F.bloc(xa - 0.08, ya - 0.08, xb + 0.08, yb + 0.08, hs, hs + 0.22, (214, 206, 190), 'hsnoe')
                    for j in (1,):                                              # T302 : un mitron par souche (trois avant), plus gros
                        q = p(sc, -rec - 0.6 - j * 0.95, 0); F.prisme(q[0], q[1], 0.21, 0.15, hs + 0.22, hs + 0.8, 3, (172, 124, 100), rot=math.atan2(ny, nx) + math.pi / 3)
                sc += pas; k += 1
        if genre == 'S':
            (h, f, rec), za = self.ordre, A.Z_SUD
            # la porte cochère du module (travée 2) tombe à 30,9 m du début de la rue, comme celles du relevé à l'est
            u0 = (2.5 * A.TRAVEE - self.porte) % AL if relief == 2 else 0.0
            sa = 0.0
            while sa < L - 1e-6:                                                 # mur, bandeau et corniche par tronçons d'un module
                sb = min(L, sa + AL); fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                pan(sa, sb, Z_RDC if relief == 2 else 0.0, h)
                if relief:
                    saillie(P, sa, sb, 6.7, 6.95, 0.16, PIERRE_C, fb); saillie(P, sa, sb, 15.45, 15.62, 0.24, PIERRE, 'b' + fb[2:]); saillie(P, sa, sb, 15.62, 16.02, 0.6, PIERRE_C, fb)
                sa = sb
            bord = 0.0
            for i in range(int((L + u0) / A.TRAVEE) + 1):
                sc = (i + 0.5) * A.TRAVEE - u0; hz = (i * 7919 + graine * 104729) % 97 / 97.0; dedans = 1.6 < sc < L - 1.6
                if relief == 2 and dedans:                                        # T282 : baies renfoncées, le mur du rez-de-chaussée entre elles
                    w = 1.3 if i % 2 == 0 else 1.1; bas(bord, sc - w); bord = sc + w
                    if cle := chez(sc):
                        self.baies.append((sc, i % 2 == 0, cle)); large_ = any(a < sc < b for a, b in continu)
                        if i % 2 == 0: baie_arc(sc, vide=self.bois[1] if large_ else 3.72, du=2 * A.TRAVEE if i % 6 == 2 else 0.0)
                        else: baie_droite(sc, zt=self.bois[1] if large_ else 3.35, vide=True)
                    elif i % 2 == 0: baie_arc(sc)
                    else:
                        baie_droite(sc)
                        if hz < 0.6: store(sc, 3.9, TOILES[(i * 5 + graine) % len(TOILES)], 1.2)
                    chambranle(sc, 0.7, 7.5, 10.6, u0, za, corniche=True); chambranle(sc, 0.65, 12.15, 14.15, u0, za)
                if relief == 2 and dedans:                                        # balconnet de l'étage noble : dalle, lisses et barreaux de fer
                    saillie(P, sc - 0.95, sc + 0.95, 7.3, 7.42, 0.32, PIERRE_C, 'hb' + bouts)
                    for z in (7.5, 8.34): F.plan([p(sc - 0.92, 0.29, z), p(sc + 0.92, 0.29, z), p(sc + 0.92, 0.29, z + 0.05), p(sc - 0.92, 0.29, z + 0.05)], FER_N, (nx, ny, 0))
                    for j in range(7): F.plan([p(sc - 0.9 + j * 0.3 - 0.018, 0.29, 7.42), p(sc - 0.9 + j * 0.3 + 0.018, 0.29, 7.42), p(sc - 0.9 + j * 0.3 + 0.018, 0.29, 8.34), p(sc - 0.9 + j * 0.3 - 0.018, 0.29, 8.34)], FER_N, (nx, ny, 0))
                if 1.2 + coupes[0] * rec < sc < L - 1.2 - coupes[1] * rec:        # lucarne en relief : face sur l'atlas, joues d'ardoise, dessus de plomb
                    a, b, z0, z1 = sc - 0.95, sc + 0.95, h + 0.12, h + 2.72; pr0 = -0.36; pr1 = -(0.3 + (z1 - h) * (rec - 0.3) / (f - h))
                    quad(a, b, pr0, z0, pr0, z1, u0 + a, u0 + b, A.Z_ARDOISE + 0.1, A.Z_ARDOISE + 2.84)
                    for s_, v in ((a, (-tx, -ty, 0)), (b, (tx, ty, 0))): F.plan([p(s_, pr0, z0), p(s_, pr0, z1 - 0.5), p(s_, pr1, z1 - 0.5)], ARDOISE, v, 0.9)
                    F.plan([p(a + 0.1, pr0, z1 - 0.55), p(b - 0.1, pr0, z1 - 0.55), p(b - 0.1, pr1, z1 - 0.5), p(a + 0.1, pr1, z1 - 0.5)], PLOMB, (0, 0, 1))
            if relief == 2: bas(bord, L)
            comble(0.0, L, h, f, rec, coupes[0], coupes[1], True, u0, u0 + L); souches(coupes[0] * rec, L, f, rec, AL / 2, (AL / 2 - u0) % (AL / 2))
            return
        for im, (sa, sb, h, d) in enumerate(maisons or maisons_tirees(L, graine)):
            ux, nb, bay = A.DESSINS[d]; n = max(1, int(round((sb - sa) / bay))); wb = (sb - sa) / n
            ton_b = genre == 'N' and self.second_ton and (im * 5 + graine * 3) % 7 in (1, 4, 6)
            M.soleil = (MUR_SOLEIL_B if soleil else MUR_DOS_B) if ton_b else (MUR_SOLEIL if soleil else MUR_DOS); M.ombre = OMBRE_B if ton_b else OMBRE_A
            pi, pc = (PIERRE_B, PIERRE_CB) if ton_b else (PIERRE, PIERRE_C)
            ras = genre == 'N' and self.rez_plat and not self.vitrines
            for c in range(0, n, nb):                                            # le dessin de l'immeuble, répété sur sa largeur
                m = min(nb, n - c); quad(sa + c * wb, sa + (c + m) * wb, 0, z0 := H_VIT if self.vitrines else H_PLAT if ras else 0, 0, h, ux, ux + m * bay, A.Z_NORD + z0, A.Z_NORD + h)
            if ras: self.rez_plat(M.soleil, p, (nx, ny, 0), (tx, ty, 0), sa, sb, n, im + graine, relief)
            if self.vitrines:                                                    # T566 : rez-de-chaussée ouvert ; le dessin de l'immeuble n'y reste que sur les travées entières des longs vides
                for ga, gb in trous(self.vitrines, L):
                    for b in range(n):
                        a_, b_ = sa + b * wb, sa + (b + 1) * wb
                        if a_ > ga - 0.05 and b_ < gb + 0.05: quad(a_, b_, 0, 0, 0, H_VIT, ux + b % nb * bay, ux + (b % nb + 1) * bay, A.Z_NORD, A.Z_NORD + H_VIT)
                        else:
                            x_, y_ = max(a_, ga), min(b_, gb)
                            if y_ - x_ > 0.02 and self.nu: self.nu(x_, y_, 0, H_VIT)
                            elif y_ - x_ > 0.02: P.plan([p(x_, 0, 0), p(y_, 0, 0), p(y_, 0, H_VIT), p(x_, 0, H_VIT)], pi, (nx, ny, 0))
            if genre == 'P': continue
            if relief:
                fb = 'hb' + (bouts if sa == 0 or sb == L else '')
                saillie(P, sa, sb, h - 0.42, h - 0.14, 0.28, pi, 'b' + fb[2:]); saillie(P, sa, sb, h - 0.14, h + 0.04, 0.55, pc, fb)
                for bo, sg in ((sa, -1), (sb, 1)):                                 # pignons au-dessus des voisins
                    if not (coupes[0] if bo == 0 else coupes[1] if bo == L else 0) and self.pignon(p(bo, 0, 0), p(bo, -toit, 0)): P.plan([p(bo, 0, 12.0), p(bo, -toit, 12.0), p(bo, -toit, h), p(bo, 0, h)], pi, (tx * sg, ty * sg, 0), 0.94)
            if relief == 2:
                if d != 1:                                                       # balcons filants des 2e et 5e étages : dalle et garde-corps
                    for k in self.balcons[(im * 3 + graine) % len(self.balcons)]:
                        z = A.RDC + k * A.ETAGE
                        if z + 2.0 > h: continue
                        saillie(P, sa + 0.15, sb - 0.15, z - 0.12, z + 0.08, 0.55, pc, 'hb' + bouts)
                        M.mur(x0 + tx * (sa + 0.2) + nx * 0.5, y0 + ty * (sa + 0.2) + ny * 0.5, x0 + tx * (sb - 0.2) + nx * 0.5, y0 + ty * (sb - 0.2) + ny * 0.5, nx, ny, z + 1.0, z0=z + 0.08,
                              v0=(A.Z_FER + 0.02) / AH, v1=(A.Z_FER + 0.97) / AH)
                for b in range(0 if ras else n):                                 # devantures en applique et stores des boutiques droites
                    sc = sa + (b + 0.5) * wb; hz = (b * 7919 + (im + graine) * 104729) % 97 / 97.0; bd = b % nb
                    if self.vitrines and not any(ga - 0.05 < sc - wb / 2 and sc + wb / 2 < gb + 0.05 for ga, gb in trous(self.vitrines, L)): continue
                    if d == 1 and bd == 0: applique(sc - 1.45 * wb / bay, sc + 1.45 * wb / bay, 3.6, ux + 0.5 * bay - 1.45, ux + 0.5 * bay + 1.45, A.Z_NORD, DEVANTURES[(b * 3 + im * 5 + graine) % len(DEVANTURES)])
                    if (d == 2 or (d == 1 and bd == 0)) and hz < 0.55: store(sc, 3.95, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.5)
                    elif d == 0 and hz < 0.3: store(sc, 3.3, TOILES[(b * 5 + im + graine) % len(TOILES)], 1.2, 0.9)
            nd = max(1, int(round((sb - sa) / 3.7)))
            for bo, sg in ((0.0, -1), (L, 1)) if self.isole else ():              # T571 : le bout d'une façade seule porte ses fenêtres (un pan nu de 26 m barrait une rue)
                if bo not in (sa, sb): continue
                v = (tx * sg, ty * sg, 0); u = ux + max(1, round(toit / bay)) * bay; vb = [(ux / AL, A.Z_NORD / AH), (u / AL, A.Z_NORD / AH), (u / AL, (A.Z_NORD + h) / AH), (ux / AL, (A.Z_NORD + h) / AH)]
                (MUR_SOLEIL if v[0] * VERS_SOLEIL[0] + v[1] * VERS_SOLEIL[1] > DOS else MUR_DOS).face([p(bo, 0, 0), p(bo, -toit, 0), p(bo, -toit, h), p(bo, 0, h)], v, uv=vb)
            comble(sa, sb, h, h + self.comble[1], self.comble[0], coupes[0] if sa == 0 else 0, coupes[1] if sb == L else 0, d != 1, 0.0, nd * A.TRAVEE if d != 1 else sb - sa)
            if relief: souches(sa, sb, h + self.comble[1], self.comble[0], max(6.0, (sb - sa) / (2 if relief > self.souches_une else 1)), 0.6)

    def fonds(self, sol, uv, x0, y0, x1, y1, nx, ny, rec=FOND_MUR[0], haut=FOND_MUR[1]):
        """T284 : mur de fond derrière une façade. Quand le décor se trame entre la caméra et le joueur adossé à une devanture
        (decor/devant.ts), on voyait par les trous le vide clair derrière le mur. Ce fond est dans le maillage du sol, dont le
        matériau ne se trame jamais (zones.ts) ; il lit un texel du sol (`uv`), sort sombre dans le jeu (constaté sur capture, cause non cherchée) et ne se voit que de la rue (une seule face)."""
        L = math.hypot(x1 - x0, y1 - y0)
        if L < 3: return
        ux, uy = (x1 - x0) / L, (y1 - y0) / L; a = (x0 + ux * 0.6 - nx * rec, y0 + uy * 0.6 - ny * rec); b = (x1 - ux * 0.6 - nx * rec, y1 - uy * 0.6 - ny * rec)
        if uy * nx - ux * ny < 0: a, b = b, a
        sol.face([(a[0], a[1], 0.0), (b[0], b[1], 0.0), (b[0], b[1], haut), (a[0], a[1], haut)], (0, 0, 1), uv=[uv] * 4)

    def mailles(self, nom):
        return [dict(nom=nom + k, mat=m, m=q) for k, m, q in (('-murs', 'z-mur', self.soleil), ('-murs-dos', 'z-mur-dos', self.dos), ('-murs-ombre', 'z-mur-ombre', self.ombre), ('-murs-b', 'z-mur-b', self.soleil_b),
                                                             ('-murs-dos-b', 'z-mur-dos-b', self.dos_b), ('-murs-ombre-b', 'z-mur-ombre-b', self.ombre_b), ('-pierre', 'vcFlatP', self.P)) if q.tri()]

    def atlas(self): return A.atlas_rue()

    def textures(self):
        rgb, masque = self.atlas(); h, l, n = masque.shape; masque = np.ascontiguousarray(masque.reshape(h // 2, 2, l // 2, 2, n).mean((1, 3)).round().astype(np.uint8))      # T530 : rugosité et métal au quart de l'atlas (2 Mio de moins)
        return [dict(nom='facade', l=rgb.shape[1], h=rgb.shape[0], c=0, data=webp(rgb), rep=1, aniso=8, srgb=1, type='image/webp'),
                dict(nom='facade-m', l=masque.shape[1], h=masque.shape[0], c=4, data=masque.tobytes(), rep=1, aniso=4)]

    def mats(self):
        # l'ombre portée sur un mur tourné vers l'ouest (soleil.ts `ombreMur`, avec le gain de la pierre au soleil)
        nl_o = 0.92 * math.cos(math.atan(1 / 1.7)); ombre = [v * r for v, r in zip(ombre_mur(nl_o, PIERRE_SOLEIL), RENVOI)]
        t = lambda: {'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}
        r = [dict(nom='z-mur', base='t38-vitres', tex=t(), coul=[1, 1, 1]), dict(nom='z-mur-ombre', base='t38-vitres', tex=t(), coul=[round(v, 4) for v in ombre]), dict(nom='z-mur-dos', base='t38-vitres', tex=t(), coul=list(RENVOI))]
        if any(m.tri() for m in (self.soleil_b, self.dos_b, self.ombre_b)):
            r += [dict(nom=n + '-b', base='t38-vitres', tex=t(), coul=[round(v * q, 4) for v, q in zip(c, TON_B)]) for n, c in (('z-mur', (1, 1, 1)), ('z-mur-ombre', ombre), ('z-mur-dos', RENVOI))]
        return r
