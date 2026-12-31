"""Hôtel particulier de style Renaissance italienne (T628, T682 ; l'hôtel de la Païva, 1866) : genre 'p' de `style.fronts` (maisons.py).
D'après les photos de `docs/details-etoile-photos.md` § 1 (regardées, jamais copiées) : sur l'alignement, un corps bas d'un niveau (4,5 m),
cinq ouvertures cintrées, la porte de chêne au milieu et quatre vitrines à cartel éclairé (sans nom) ; au-dessus, une terrasse plantée
derrière un garde-corps de fer noir à cartouche doré, une pile de pierre à chaque bout ; en retrait, l'étage : trois hautes fenêtres à
fronton entre pilastres, une grande baie cintrée à chaque bout, entablement à modillons, comble d'ardoise. Pierre ocre, plus sombre et
plus jaune que les voisins. Le retrait de l'étage (`RETRAIT`, 6 m) est SUPPOSÉ : aucune mesure, estimé sur la photo.
La façade est peinte par pièces dans l'atlas des façades, de 27 à 35,5 m : les tons 2 à 4 et les croisées qu'un lieu à fronts sculptés
(T451) ne lit pas ; un lieu qui en use ne prend pas le genre 'p'."""
import math

import zones_royale_facades as A

W, RETRAIT = 3.0, 6.0                                                             # travée ; retrait de l'étage, supposé
H_MUR, H_CORN, H_GRILLE, H_PILE, H_ETAGE, H_ENT, H_REF = 4.0, 0.5, 1.1, 1.5, 4.4, 1.0, 9.9      # hauteurs du dessin, pour une corniche à 9,9 m
H_RDC = H_MUR + H_CORN                                                            # le corps bas (maisons.py : hauteur du rez-de-chaussée)
PI, CL, SOMBRE, FOND, CREUX, VOISIN = (205, 181, 134), (228, 208, 166), (124, 104, 74), (96, 98, 104), (146, 124, 90), (222, 208, 180)
NOIR, VERT, OR = (26, 26, 28), (40, 60, 36), (198, 162, 84)
# pièces de l'atlas : coin bas gauche (u, z) en mètres
ZA, ZB = 27.05, 31.65
P_BAS, P_PORTE, P_PILE, P_HAUT, P_ARC, P_HPILE, P_UNI = (0.0, ZA), (3.05, ZA), (6.1, ZA), (7.2, ZA), (10.25, ZA), (13.3, ZA), (14.4, ZA)
P_ENT, P_GRILLE, P_CART, P_CORN, P_PILIER = (0.0, ZB), (3.05, ZB), (6.1, ZB), (9.15, ZB), (12.2, ZB)
L_PILE, R_VIT, ZS_VIT, BAS_VIT, R_PORTE, ZS_PORTE = 1.05, 0.8, 2.5, 0.95, 0.95, 2.7   # demi-largeur, naissance de l'arc et allège des baies du corps bas
L_PILIER = 0.7


class _Piece:
    """Un cadre de l'atlas peint dans son propre repère (mètres depuis son coin bas gauche)."""
    def __init__(self, T, o): self.T, self.u, self.v = T, o[0], o[1]
    def R(self, x0, z0, x1, z1, c, m=None): self.T.R(self.u + x0, self.v + z0, self.u + x1, self.v + z1, c, m or self.T.PIERRE)
    def O(self, x0, z0, x1, z1, bas, haut=None): self.T.ombre(self.u + x0, self.v + z0, self.u + x1, self.v + z1, bas, haut)
    def demi(self, cx, cz, r, c, m=None): self.T.demi(self.u + cx, self.v + cz, r, c, m or self.T.PIERRE)
    def poly(self, pts, c, m=None): self.T.poly([(self.u + x, self.v + z) for x, z in pts], c, m or self.T.PIERRE)
    def trait(self, x0, z0, x1, z1, c, l=1): self.T.trait(self.u + x0, self.v + z0, self.u + x1, self.v + z1, c, l)
    def disque(self, cx, cz, r, c, m=None):
        T = self.T; b = [T.X(self.u + cx - r), T.Z(self.v + cz + r), T.X(self.u + cx + r), T.Z(self.v + cz - r)]; T.d.ellipse(b, fill=c); T.dm.ellipse(b, fill=m or T.PIERRE)
    def pierre(self, l, h, assise=0.39, ecart=0.014, joint=0.972): self.T.appareil(self.u, self.v, self.u + l, self.v + h, PI, assise, (0.9, 1.5), ecart, joint)
    def moulure(self, x0, x1, z0, z1):
        """Bandeau mouluré : filet clair en haut, corps, ombre dessous."""
        self.R(x0, z0, x1, z1, PI); self.R(x0, z1 - (z1 - z0) * 0.3, x1, z1, CL); self.O(x0, z0, x1, z0 + (z1 - z0) * 0.28, 0.74); self.O(x0, z0 - 0.07, x1, z0, 0.8, 1.0)
    def vitrage(self, cx, r, z0, zs, porte=False):
        """Baie cintrée vue de face : dormant clair, vantaux vitrés (ou porte de chêne à panneaux), imposte en éventail."""
        T = self.T; bois, verre, mv = (66, 46, 32), (50, 53, 58), (0, 60, 70); c, m = (bois, T.MAT) if porte else (A.MENUISERIE, T.PEINT)
        self.R(cx - r, z0, cx + r, zs, c, m); self.demi(cx, zs, r, c, m); e = 0.07
        A._vitre(T, self.u + cx - r + e, self.v + zs + e * 0.6, self.u + cx + r - e, self.v + zs + r * 0.5, verre, mv); self.demi(cx, zs + e * 0.6, r - e, verre, mv)
        for k in range(1, 6): t = math.pi * k / 6; self.trait(cx, zs + e, cx + math.cos(t) * (r - e), zs + e + math.sin(t) * (r - e), c, 2)
        self.demi(cx, zs + e * 0.6, r * 0.24, c, m)
        for a, b in ((cx - r + e, cx - e / 2), (cx + e / 2, cx + r - e)):
            if porte:
                for za, zb in ((z0 + 0.12, z0 + 0.95), (z0 + 1.05, zs - 0.1)): self.R(a + 0.06, za, b - 0.06, zb, (86, 62, 42), T.MAT); self.R(a + 0.12, za + 0.06, b - 0.12, zb - 0.06, (58, 40, 28), T.MAT)
            else:
                n = max(2, round((zs - z0 - 0.4) / 0.62)); h = (zs - z0 - 0.38) / n; self.R(a, z0, b, z0 + 0.3, c, m)
                for k in range(n): A._vitre(T, self.u + a, self.v + z0 + 0.34 + k * h, self.u + b, self.v + z0 + 0.3 + (k + 1) * h, verre, mv)
                x0, x1 = (a, a + (b - a) * 0.42) if a < cx - 0.1 else (b - (b - a) * 0.42, b)
                for k in range(n): self.R(x0, z0 + 0.34 + k * h, x1, z0 + 0.3 + (k + 1) * h, A.VOILAGE, T.PEINT); self.O(x0 + (x1 - x0) * 0.45, z0 + 0.34 + k * h, x0 + (x1 - x0) * 0.6, z0 + 0.3 + (k + 1) * h, 0.86)
        if porte: self.R(cx - 0.11, z0 + 1.0, cx - 0.05, z0 + 1.22, (198, 170, 104), T.MAT)
        self.O(cx - r, z0, cx - r + 0.14, zs, 0.62); self.O(cx - r, zs + r * 0.62, cx + r, zs + r, 0.6, 0.8)

    def archivolte(self, cx, r, z0, zs, e, n):
        """Chambranle et archivolte à claveaux autour d'une baie cintrée, clef saillante."""
        self.demi(cx + 0.02, zs, r + e + 0.05, SOMBRE); self.R(cx + r + e, z0, cx + r + e + 0.06, zs, SOMBRE); self.demi(cx, zs, r + e, CL); self.R(cx - r - e, z0, cx + r + e, zs, CL)
        self.demi(cx, zs, r + e * 0.5, SOMBRE); self.demi(cx + 0.012, zs, r + e * 0.5 - 0.025, PI); self.R(cx - r - e * 0.5, z0, cx + r + e * 0.5, zs, PI); self.O(cx + r, z0, cx + r + e, zs, 0.86)
        for k in range(1, n):
            t = math.pi * k / n; self.trait(cx + math.cos(t) * r, zs + math.sin(t) * r, cx + math.cos(t) * (r + e), zs + math.sin(t) * (r + e), SOMBRE, 1)
        self.poly([(cx - 0.11, zs + r - 0.04), (cx + 0.11, zs + r - 0.04), (cx + 0.16, zs + r + e + 0.16), (cx - 0.16, zs + r + e + 0.16)], CL); self.O(cx + 0.11, zs + r, cx + 0.2, zs + r + e + 0.12, 0.72)
        self.disque(cx, zs + r + e * 0.5 + 0.05, 0.07, PI)

    def balustres(self, x0, x1, z0, h):
        """Balustrade : socle, balustres ventrus sur un fond sombre, main courante."""
        self.R(x0, z0, x1, z0 + h, FOND, self.T.MAT); self.R(x0, z0, x1, z0 + h * 0.17, CL); self.R(x0, z0 + h * 0.8, x1, z0 + h, CL); self.O(x0, z0 + h * 0.72, x1, z0 + h * 0.8, 0.7)
        n = max(1, round((x1 - x0) / 0.25)); w = (x1 - x0) / n; a, b = z0 + h * 0.17, z0 + h * 0.8; q = b - a
        for k in range(n):
            x = x0 + (k + 0.5) * w; self.poly([(x - 0.04, a), (x - 0.085, a + q * 0.3), (x - 0.03, a + q * 0.78), (x - 0.06, b), (x + 0.06, b), (x + 0.03, a + q * 0.78), (x + 0.085, a + q * 0.3), (x + 0.04, a)], CL)
            self.poly([(x + 0.01, a), (x + 0.085, a + q * 0.3), (x + 0.03, a + q * 0.78), (x + 0.03, a)], PI)
        self.O(x0, z0, x1, z0 + h * 0.05, 0.8)


def peindre(T):
    """Les pièces de la façade, dans la partie de l'atlas que les fronts sculptés ne lisent pas."""
    r0, r1 = T.Z(35.5), T.Z(27.0); T.omb[r0:r1] = 1.0; T.sal[r0:r1] = 1.0; T.appareil(0, 27.0, T.AL, 35.5, PI, 0.39, (0.9, 1.5), 0.012, 0.975)
    bronze, verre, mv, cartel = (52, 46, 40), (44, 46, 50), (0, 60, 70), (252, 230, 168)
    def refends(q, l, h):
        q.pierre(l, h, 0.44, 0.03, 0.95)
        for k in range(1, int(h / 0.44) + 1): z = 0.44 * k; q.O(0, z - 0.05, l, z, 0.7); q.R(0, z - 0.09, l, z - 0.05, CL) if z > 0.6 else None
        q.R(0, 0, l, 0.5, (188, 168, 128)); q.O(0, 0.42, l, 0.5, 0.82); q.O(0, 0, l, 0.2, 0.86, 1.0)
    # --- corps bas : refends, baie cintrée ; vitrine à cartel éclairé, ou porte de chêne
    for o, porte in ((P_BAS, False), (P_PORTE, True)):
        q = _Piece(T, o); refends(q, W, H_MUR); cx = W / 2; r, zs = (R_PORTE, ZS_PORTE) if porte else (R_VIT, ZS_VIT)
        q.archivolte(cx, r, 0.5, zs, 0.22, 9); q.moulure(0, cx - r - 0.22, zs - 0.16, zs); q.moulure(cx + r + 0.22, W, zs - 0.16, zs)
        q.R(cx - r, 0, cx + r, zs, (50, 46, 42), T.MAT); q.demi(cx, zs, r, (50, 46, 42), T.MAT)
        if porte: q.vitrage(cx, r - 0.04, 0.04, zs, True)
        else:
            q.R(cx - r, 0, cx + r, BAS_VIT, PI); q.R(cx - r + 0.14, 0.18, cx + r - 0.14, BAS_VIT - 0.16, SOMBRE); q.R(cx - r + 0.18, 0.2, cx + r - 0.18, BAS_VIT - 0.18, PI); q.O(cx - r, BAS_VIT - 0.08, cx + r, BAS_VIT, 0.72)
            q.R(cx - r, BAS_VIT, cx + r, zs, bronze, T.MAT); q.demi(cx, zs, r, bronze, T.MAT)
            A._vitre(T, q.u + cx - r + 0.08, q.v + BAS_VIT + 0.08, q.u + cx + r - 0.08, q.v + zs, verre, mv); q.demi(cx, zs, r - 0.08, verre, mv)
            q.R(cx - 0.03, BAS_VIT + 0.08, cx + 0.03, zs - 0.42, bronze, T.MAT); q.R(cx - r, zs - 0.5, cx + r, zs - 0.42, bronze, T.MAT)
            q.R(cx - 0.56, zs - 0.36, cx + 0.56, zs + 0.06, bronze, T.MAT); q.R(cx - 0.52, zs - 0.32, cx + 0.52, zs + 0.02, cartel, T.MAT); q.O(cx - 0.52, zs - 0.32, cx + 0.52, zs - 0.2, 0.9, 1.0)
            q.O(cx - r, BAS_VIT, cx - r + 0.14, zs, 0.62); q.O(cx - r, zs + r * 0.62, cx + r, zs + r, 0.6, 0.8)
        q.O(0, H_MUR - 0.1, W, H_MUR, 0.76)
    refends(_Piece(T, P_PILE), L_PILE, H_MUR); _Piece(T, P_PILE).O(0, H_MUR - 0.1, L_PILE, H_MUR, 0.76)
    # --- corniche du corps bas
    q = _Piece(T, P_CORN); q.R(0, 0, W, H_CORN, PI); q.moulure(0, W, 0.0, 0.14); q.R(0, 0.14, W, 0.3, (192, 170, 126)); q.moulure(0, W, 0.3, H_CORN)
    # --- étage en retrait : pilastres, haute fenêtre à fronton ; grande baie cintrée des bouts
    def pilastres(q, l):
        for x in ((0.0, l - 0.32) if l > 2 else (0.36,)):
            q.R(x, 0, x + 0.32, H_ETAGE, CL); q.R(x + 0.32, 0, x + 0.35, H_ETAGE, SOMBRE); q.O(x + 0.2, 0.3, x + 0.32, H_ETAGE - 0.4, 0.86)
            q.R(x - 0.03, 0, x + 0.35, 0.3, CL); q.O(x - 0.03, 0.24, x + 0.35, 0.3, 0.8); q.R(x - 0.04, H_ETAGE - 0.4, x + 0.36, H_ETAGE, CL); q.O(x - 0.04, H_ETAGE - 0.4, x + 0.36, H_ETAGE - 0.33, 0.72)
            for k in range(3): q.trait(x + 0.06 + 0.1 * k, H_ETAGE - 0.3, x + 0.06 + 0.1 * k, H_ETAGE - 0.08, SOMBRE, 1)
    q = _Piece(T, P_HAUT); q.pierre(W, H_ETAGE); pilastres(q, W); cx, lf, z0, z1 = W / 2, 0.62, 0.3, 2.95
    q.R(cx - lf - 0.16, z0 - 0.1, cx + lf + 0.16, z1 + 0.14, CL); q.R(cx + lf + 0.16, z0 - 0.1, cx + lf + 0.2, z1 + 0.14, SOMBRE); q.R(cx - lf, z0, cx + lf, z1, A.MENUISERIE, T.PEINT)
    for a, b in ((cx - lf + 0.06, cx - 0.03), (cx + 0.03, cx + lf - 0.06)):
        for k in range(4): h = (z1 - z0 - 0.12) / 4; A._vitre(T, q.u + a, q.v + z0 + 0.08 + k * h, q.u + b, q.v + z0 + 0.04 + (k + 1) * h, (50, 53, 58), mv)
        x0, x1 = (a, a + (b - a) * 0.42) if a < cx - 0.1 else (b - (b - a) * 0.42, b); q.R(x0, z0 + 0.08, x1, z1 - 0.08, A.VOILAGE, T.PEINT); q.O(x0 + (x1 - x0) * 0.45, z0 + 0.08, x0 + (x1 - x0) * 0.6, z1 - 0.08, 0.86)
    q.O(cx - lf, z0, cx - lf + 0.12, z1, 0.62); q.O(cx - lf, z1 - 0.25, cx + lf, z1, 0.62, 0.9)
    q.R(cx - lf - 0.3, z1 + 0.14, cx + lf + 0.3, z1 + 0.3, CL); q.O(cx - lf - 0.3, z1 + 0.06, cx + lf + 0.3, z1 + 0.14, 0.72)
    q.poly([(cx - lf - 0.32, z1 + 0.3), (cx + lf + 0.32, z1 + 0.3), (cx, z1 + 0.86)], CL); q.poly([(cx - lf - 0.08, z1 + 0.37), (cx + lf + 0.08, z1 + 0.37), (cx, z1 + 0.72)], CREUX)
    q.trait(cx, z1 + 0.86, cx + lf + 0.32, z1 + 0.3, SOMBRE, 1); q.disque(cx, z1 + 0.5, 0.09, CL)
    for s in (-1, 1): q.poly([(cx + s * (lf + 0.16), z0 - 0.1), (cx + s * (lf + 0.3), z0 - 0.1), (cx + s * (lf + 0.16), z0 + 0.3)], CL)
    q = _Piece(T, P_ARC); q.pierre(W, H_ETAGE); pilastres(q, W); r, zs = 0.98, 2.45
    q.archivolte(cx, r, 0.2, zs, 0.18, 9); q.moulure(0.35, cx - r - 0.18, zs - 0.14, zs); q.moulure(cx + r + 0.18, W - 0.35, zs - 0.14, zs)
    q.R(cx - r, 0.2, cx + r, zs, (50, 46, 42), T.MAT); q.demi(cx, zs, r, (50, 46, 42), T.MAT); q.vitrage(cx, r - 0.03, 0.22, zs)
    for s in (-1, 1): x, z = cx + s * 0.98, zs + 1.02; q.disque(x + 0.02, z - 0.02, 0.2, SOMBRE); q.disque(x, z, 0.19, CL); q.disque(x, z, 0.13, CREUX)
    q = _Piece(T, P_HPILE); q.pierre(L_PILE, H_ETAGE); pilastres(q, L_PILE)
    # --- entablement : architrave, frise à rinceaux, denticules, modillons, cimaise
    q = _Piece(T, P_ENT); q.R(0, 0, W, H_ENT, PI); q.R(0, 0.12, W, 0.15, CL); q.O(0, 0.07, W, 0.12, 0.8); q.R(0, 0.26, W, 0.3, CL); q.O(0, 0.2, W, 0.26, 0.8); q.R(0, 0.3, W, 0.6, (214, 201, 176))
    for k in range(10):
        x = (k + 0.5) * W / 10; q.disque(x, 0.45, 0.075, CL); q.disque(x + 0.012, 0.44, 0.045, (200, 187, 162))
        q.trait(x + 0.075, 0.45, x + 0.225, 0.45, CL, 2)
    q.O(0, 0.54, W, 0.6, 0.7); q.R(0, 0.62, W, 0.7, SOMBRE)
    for k in range(30): q.R(k * 0.1 + 0.015, 0.62, k * 0.1 + 0.075, 0.7, CL)
    q.R(0, 0.7, W, 0.74, CL); q.R(0, 0.74, W, 0.88, (150, 140, 122))
    for k in range(10): x = k * 0.3 + 0.07; q.R(x, 0.74, x + 0.15, 0.88, CL); q.O(x + 0.11, 0.74, x + 0.15, 0.88, 0.78)
    q.R(0, 0.88, W, H_ENT, CL); q.O(0, 0.88, W, 0.91, 0.84)
    # --- garde-corps de la terrasse : barreaux de fer noir devant les plantations ; au milieu, le cartouche doré
    for o, cart in ((P_GRILLE, False), (P_CART, True)):
        q = _Piece(T, o); q.R(0, 0, W, H_GRILLE, VERT, T.MAT); cx = W / 2
        for k in range(46): x, z = (k * 0.377) % W, 0.16 + (k * 0.291) % 0.86; q.disque(x, z, 0.1 + 0.05 * (k % 3), (52 + 9 * (k % 4), 78 + 8 * (k % 3), 44), T.MAT)
        for k in range(30): x, z = (k * 0.613 + 0.2) % W, 0.1 + (k * 0.433) % 0.8; q.disque(x, z, 0.07, (28, 44, 26), T.MAT)
        for k in range(24): x = (k + 0.5) * W / 24; q.trait(x, 0.08, x, 0.98, NOIR, 2)
        q.R(0, 0.0, W, 0.09, NOIR, T.MAT); q.R(0, 0.5, W, 0.54, NOIR, T.MAT); q.R(0, 0.96, W, 1.02, NOIR, T.MAT)
        if cart:
            q.disque(cx, 0.58, 0.4, NOIR, T.MAT); q.disque(cx, 0.58, 0.34, OR, T.MAT); q.disque(cx, 0.58, 0.24, NOIR, T.MAT); q.disque(cx, 0.58, 0.1, OR, T.MAT)
            for s in (-1, 1): q.trait(cx + s * 0.36, 0.5, cx + s * 0.7, 0.3, OR, 2); q.trait(cx + s * 0.36, 0.66, cx + s * 0.7, 0.86, OR, 2); q.disque(cx + s * 0.74, 0.58, 0.07, OR, T.MAT)
            q.poly([(cx - 0.16, 0.94), (cx - 0.2, 1.08), (cx - 0.08, 1.02), (cx, 1.1), (cx + 0.08, 1.02), (cx + 0.2, 1.08), (cx + 0.16, 0.94)], OR, T.MAT)
    # --- pile de pierre des bouts de la terrasse ; pierre unie des joues
    q = _Piece(T, P_PILIER); q.R(0, 0, L_PILIER, H_PILE, PI); q.R(0, 0, L_PILIER, 0.16, CL); q.O(0, 0.16, L_PILIER, 0.2, 0.76); q.R(0.12, 0.34, L_PILIER - 0.12, 1.08, SOMBRE); q.R(0.15, 0.36, L_PILIER - 0.13, 1.06, PI)
    q.R(0, H_PILE - 0.26, L_PILIER, H_PILE, CL); q.O(0, H_PILE - 0.34, L_PILIER, H_PILE - 0.26, 0.72); q.O(L_PILIER - 0.1, 0, L_PILIER, H_PILE, 0.86)
    _Piece(T, P_UNI).pierre(1.6, 1.75)


def monter(face, P, p, N, G, D, sa, sb, h, toit):
    """La géométrie, de `sa` à `sb` le long du front, corniche à `h` : `face` (polygone texturé, uv en mètres de l'atlas), `P` (pierre
    peinte, pour les tableaux et les dessous) et `p` (point du front) sont ceux de `Maisons.front`."""
    l = sb - sa; w = min(W, l / 5.5); e = (l - 5 * w) / 2; kz = h / H_REF; fx = W / w; n = 6; R = -RETRAIT
    zm, zr, zn, zf, zc = H_MUR * kz, H_RDC * kz, (H_RDC + H_ETAGE) * kz, (H_RDC + H_ETAGE + 0.6) * kz, h
    vers = lambda ds, dz: (G[0] * ds, G[1] * ds, dz)
    def rect(a, b, z0, z1, o, pr, du=0.0, lu=None, hv=None, nor=N):
        """Rectangle lu dans la pièce `o` : `lu` × `hv` mètres d'atlas à partir de `du`."""
        lu = (b - a) * fx if lu is None else lu; hv = (z1 - z0) / kz if hv is None else hv
        face([(a, pr, z0), (b, pr, z0), (b, pr, z1), (a, pr, z1)], [(o[0] + du, o[1]), (o[0] + du + lu, o[1]), (o[0] + du + lu, o[1] + hv), (o[0] + du, o[1] + hv)], 0.0, n=nor)
    def joue(s, pr0, pr1, z0, z1, vers_, o=P_UNI):
        face([(s, pr0, z0), (s, pr1, z0), (s, pr1, z1), (s, pr0, z1)], [(o[0] + 0.02, o[1] + 0.02), (o[0] + 0.02 + min(1.5, abs(pr1 - pr0)), o[1] + 0.02), (o[0] + 0.02 + min(1.5, abs(pr1 - pr0)), o[1] + 0.02 + min(1.7, z1 - z0)), (o[0] + 0.02, o[1] + 0.02 + min(1.7, z1 - z0))], 0.0, n=vers_)
    def frise(a, b, z0, z1, o, pr, dv=0.0, hv=None):
        """Bande répétée par travée de 3 m d'atlas."""
        s = a
        while s < b - 0.01: t = min(b, s + w); hv_ = (z1 - z0) / kz if hv is None else hv; face([(s, pr, z0), (t, pr, z0), (t, pr, z1), (s, pr, z1)], [(o[0], o[1] + dv), (o[0] + (t - s) * fx, o[1] + dv), (o[0] + (t - s) * fx, o[1] + dv + hv_), (o[0], o[1] + dv + hv_)], 0.0); s = t
    def baie(a, z0, z1, o, pr, r, zs, bas, rec):
        """Une travée [a, a + w] × [z0, z1] lue dans `o`, sa baie cintrée renfoncée de `rec` : mur taillé autour de l'arc, fond, tableaux."""
        U = lambda s, z: (o[0] + (s - a) * fx, o[1] + (z - z0) / kz); f = lambda pts, q: face(pts, [U(*v) for v in pts], q); cx = a + w / 2; r /= fx; zs = z0 + zs * kz; zb = z0 + bas * kz
        C = [(cx - math.cos(math.pi * k / n) * r, zs + math.sin(math.pi * k / n) * r * kz * fx) for k in range(n + 1)]
        f([(a, z0), (cx - r, z0), (cx - r, z1), (a, z1)], pr); f([(cx + r, z0), (a + w, z0), (a + w, z1), (cx + r, z1)], pr)
        if zb > z0 + 0.01: f([(cx - r, z0), (cx + r, z0), (cx + r, zb), (cx - r, zb)], pr)
        for (s0, u0), (s1, u1) in zip(C, C[1:]): f([(s0, u0), (s1, u1), (s1, z1), (s0, z1)], pr)
        Q = [(cx - r, zb)] + C + [(cx + r, zb)]; f(Q, pr - rec)
        for (s0, u0), (s1, u1) in zip(Q, Q[1:] + [Q[0]]):
            if abs(s0 - s1) + abs(u0 - u1) < 1e-6 or (abs(u0 - u1) < 1e-6 and u0 < z0 + 0.01): continue
            m = ((s0 + s1) / 2, (u0 + u1) / 2); d = vers(cx - m[0], (zs if m[1] > zs else m[1]) - m[1]) if abs(u0 - u1) > 1e-6 or u0 > zb + 0.01 else (0, 0, 1)
            P.plan([p(s0, pr - rec, u0), p(s1, pr - rec, u1), p(s1, pr, u1), p(s0, pr, u0)], PI, d, 0.9 if d[2] > 0.5 else 0.62 if m[0] < cx else 0.8)
    def saillie(a, b, z0, z1, pr0, pr1, faces, c=PI):
        """Corps en saillie de pr0 à pr1 : dessus `h`, dessous `b`, joues `g` (au début) et `d` (à la fin)."""
        if 'h' in faces: P.plan([p(a, pr0, z1), p(b, pr0, z1), p(b, pr1, z1), p(a, pr1, z1)], c, (0, 0, 1), 1.0)
        if 'b' in faces: P.plan([p(a, pr0, z0), p(b, pr0, z0), p(b, pr1, z0), p(a, pr1, z0)], c, (0, 0, -1), 0.66)
        if 'g' in faces: P.plan([p(a, pr0, z0), p(a, pr1, z0), p(a, pr1, z1), p(a, pr0, z1)], c, D, 0.9)
        if 'd' in faces: P.plan([p(b, pr0, z0), p(b, pr1, z0), p(b, pr1, z1), p(b, pr0, z1)], c, G, 0.72)
    # --- corps bas sur l'alignement : deux bouts pleins, cinq baies renfoncées (la porte au milieu), corniche en saillie
    for a, b in ((sa, sa + e), (sb - e, sb)): rect(a, b, 0.0, zm, P_PILE, 0.0, lu=L_PILE)
    for k in range(5):
        a = sa + e + k * w
        if k == 2: baie(a, 0.0, zm, P_PORTE, 0.0, R_PORTE, ZS_PORTE, 0.0, 0.45)
        else: baie(a, 0.0, zm, P_BAS, 0.0, R_VIT, ZS_VIT, BAS_VIT, 0.32)
    frise(sa, sb, zm, zr, P_CORN, 0.16); saillie(sa, sb, zm, zr, 0.0, 0.16, 'hbgd')
    # --- terrasse : dalle, garde-corps (cartouche au milieu), une pile à chaque bout
    P.plan([p(sa, 0.0, zr), p(sb, 0.0, zr), p(sb, R, zr), p(sa, R, zr)], (168, 160, 144), (0, 0, 1), 0.9); zg = zr + H_GRILLE * kz; zp = zr + H_PILE * kz
    for k in range(5): a = sa + e + k * w; rect(a, a + w, zr, zg, P_CART if k == 2 else P_GRILLE, 0.04)
    for a, b, s0, s1 in ((sa, sa + L_PILIER, sa + L_PILIER, sa + e), (sb - L_PILIER, sb, sb - e, sb - L_PILIER)):
        rect(min(s0, s1), max(s0, s1), zr, zg, P_GRILLE, 0.04, lu=abs(s1 - s0)); rect(a, b, zr, zp, P_PILIER, 0.14, lu=L_PILIER)
        joue(a, -0.5, 0.14, zr, zp, D); joue(b, -0.5, 0.14, zr, zp, G); saillie(a, b, zp - 0.02, zp, -0.5, 0.14, 'h', CL)
    # --- étage en retrait : bouts, baies cintrées des extrémités, trois fenêtres à fronton ; entablement en deux ressauts
    for a, b in ((sa, sa + e), (sb - e, sb)): rect(a, b, zr, zn, P_HPILE, R, lu=L_PILE)
    for k in range(5): a = sa + e + k * w; rect(a, a + w, zr, zn, P_ARC if k in (0, 4) else P_HAUT, R)
    frise(sa, sb, zn, zf, P_ENT, R + 0.12, 0.0, 0.6); frise(sa, sb, zf, zc, P_ENT, R + 0.5, 0.6, 0.4); saillie(sa, sb, zn, zf, R, R + 0.12, 'b'); saillie(sa, sb, zf, zc, R + 0.12, R + 0.5, 'b')
    # --- comble d'ardoise derrière la corniche, terrasson de zinc, murs des voisins au-dessus de la terrasse et du toit
    f = h + 2.4; rec = 2.5; T = A.TRAVEE; fond = max(toit, RETRAIT + rec + 1.0); zv = max(12.05, f + 0.3)
    face([(sa, R + 0.5, zc), (sb, R + 0.5, zc), (sb, R - 0.7, zc), (sa, R - 0.7, zc)], [(0.0, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 1.0), (0.0, A.Z_ZINC + 1.0)], 0.0, n=(0, 0, 1))
    face([(sa, R - 0.7, h), (sb, R - 0.7, h), (sb, R - rec, f), (sa, R - rec, f)], [(0.0, A.Z_ARDOISE), (5 * T, A.Z_ARDOISE), (5 * T, A.Z_ARDOISE + A.H_ARDOISE), (0.0, A.Z_ARDOISE + A.H_ARDOISE)], 0.0, n=(N[0] * 0.87, N[1] * 0.87, 0.5))
    face([(sa, R - rec, f), (sb, R - rec, f), (sb, -fond, f), (sa, -fond, f)], [(0.0, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 0.05), (l, A.Z_ZINC + 1.0), (0.0, A.Z_ZINC + 1.0)], 0.0, n=(0, 0, 1))
    for s, v in ((sa, G), (sb, D)):
        P.plan([p(s, 0.0, zr), p(s, R, zr), p(s, R, zv), p(s, 0.0, zv)], VOISIN, v, 0.9); P.plan([p(s, R, h), p(s, -fond, h), p(s, -fond, zv), p(s, R, zv)], VOISIN, v, 0.94)
