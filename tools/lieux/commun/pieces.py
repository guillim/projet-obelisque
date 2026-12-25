"""Pièces de bibliothèque d'un lieu (T352, docs/lieux/fiche.md) : sol, rangée de façades, arbres. Chacune rend le dessin et le solide
ensemble. Les façades, les platanes et le mobilier sont ceux de la rue Royale, jugés bons ; ici on les pose sur un relevé."""
import math

import numpy as np

import zones_royale_facades as A
import zones_royale_platanes as PL
from zones_outils import Bordures, Feuille, Maille, Murs, Ombres, PIERRE_SOLEIL, lin, ombre_mur, webp  # noqa: F401
from zones_tuileries import aire_s, dedans, oreilles

DALLE, ENROBE = (206, 198, 182), (118, 116, 114)
RENVOI, TON_B = (2.3, 1.95, 1.6), (0.8, 0.75, 0.68)
ARDOISE = (92, 100, 114)


class Sol:
    """Dalle au sol du cadre (x0, y0, x1, y1), 213 × 344 m au plus, avec des rubans de chaussée (enrobé et bordures de granit)."""

    def __init__(self, cadre, fond=DALLE):
        x0, y0, x1, y1 = cadre
        if x1 - x0 > Feuille.LX or y1 - y0 > Feuille.LY: raise ValueError('cadre de plus de 213 × 344 m : découper le lieu')
        F = type('FeuilleCadre', (Feuille,), {'X0': x0, 'Y0': y0})
        self.cadre, self.f = cadre, F(lambda x, y: np.zeros(x.shape, bool), fond)
        self.f.masque[:] = (0, 255, 0, 0)
        self.maille, self.bord = Maille({'position': 3, 'normal': 3, 'uv': 2}), Bordures()
        self.maille.face([(x, y, 0) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], (0, 0, 1), uv=[self.f.uv(x, y) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))])

    def chaussee(self, ligne, large=7.0):
        """Ruban d'enrobé le long d'une ligne du relevé, bordé des deux côtés (sans trottoir surélevé : brouillon)."""
        f, demi = self.f, large / 2
        x0, y0, x1, y1 = self.cadre
        for (ax, ay), (bx, by) in zip(ligne, ligne[1:]):
            L = math.hypot(bx - ax, by - ay)
            if L < 0.5: continue
            tx, ty = (bx - ax) / L, (by - ay) / L
            s = np.clip((f.x - ax) * tx + (f.y - ay) * ty, 0, L)
            m = (f.x - ax - s * tx) ** 2 + (f.y - ay - s * ty) ** 2 <= demi ** 2
            f.rgb[m] = ENROBE; f.masque[m] = (0, 0, 255, 0)
            for k in (-1, 1):
                p = [(ax - ty * demi * k, ay + tx * demi * k), (bx - ty * demi * k, by + tx * demi * k)]
                if all(x0 <= x <= x1 and y0 <= y <= y1 for x, y in p): self.bord.bord(*p[0], *p[1], ty * k, -tx * k)

    def rendre(self, nom):
        """(mailles, textures, matériaux) du sol."""
        self.f.bruit(3.0, 0.045, 3)
        plein, demi, masque = self.f.plans()
        plein[..., 0] = np.minimum(255, plein[..., 0] // 3 * 3 + 1)
        mailles = [dict(nom=nom + '-sol', mat='z-sol', m=self.maille, ombre=1)]
        if self.bord.tri(): mailles.append(dict(nom=nom + '-bordures', mat='z-bordure', m=self.bord, ombre=1))
        textures = [dict(nom='sol', l=self.f.W, h=self.f.H, c=2, data=plein.tobytes(), rep=1, aniso=8), dict(nom='sol-c', l=self.f.W // 2, h=self.f.H // 2, c=2, data=demi.tobytes(), rep=1, aniso=4),
                    dict(nom='sol-m', l=self.f.W // 2, h=self.f.H // 2, c=4, data=masque.tobytes(), rep=1, aniso=1)]
        mats = [dict(nom='z-sol', base='sol', tex={'map': 'sol', 'groundC': 'sol-c', 'matMask': 'sol-m'}, sel=1), dict(nom='z-bordure', base='bordure', tex={'solCarte': 'sol'})]
        return mailles, textures, mats


class Rangees:
    """Immeubles de pierre posés sur leurs emprises : façades de l'atlas de la rue Royale (arcades, étages), toit d'ardoise plat,
    un solide mince le long de chaque mur. Pas d'ombres portées cuites (brouillon)."""

    def __init__(self, toit):
        self.toit = toit
        M = Murs(Ombres(), A.AL, A.AH)
        self.M, self.soleil, self.dos = M, M.soleil, Maille(M.soleil.attrs, M.soleil.fixes)

    def immeuble(self, contour, haut, solide):
        p = contour if aire_s(contour) > 0 else contour[::-1]
        etages = max(2, min(6, round((haut - A.RDC) / A.ETAGE) + 1))
        h, u = A.RDC + A.ETAGE * (etages - 1) + 0.1, 0.0
        for (ax, ay), (bx, by) in zip(p, p[1:] + p[:1]):
            L = math.hypot(bx - ax, by - ay)
            if L < 0.3: continue
            tx, ty = (bx - ax) / L, (by - ay) / L
            self.M.soleil = self.soleil if ty * -0.92 - tx * -0.39 > 0 else self.dos
            self.M.mur(ax, ay, bx, by, ty, -tx, h, u0=u); u += L
            solide((ax + bx) / 2, (ay + by) / 2, L / 2, 0.3, 'zone-mur', round(h, 1), ca=round(tx, 4), sa=round(ty, 4))
        self.M.soleil = self.soleil
        for a, b, c in oreilles(p): self.toit.plan([(*p[a], h), (*p[b], h), (*p[c], h)], ARDOISE, (0, 0, 1))

    def rendre(self, nom):
        rgb, masque = A.atlas_rue()
        nl = 0.92 * math.cos(math.atan(1 / 1.7))
        mailles = [dict(nom=nom + k, mat=mat, m=m) for k, mat, m in (('-murs', 'z-mur', self.soleil), ('-murs-dos', 'z-mur-dos', self.dos), ('-murs-ombre', 'z-mur-ombre', self.M.ombre)) if m.tri()]
        textures = [dict(nom='facade', l=rgb.shape[1], h=rgb.shape[0], c=0, data=webp(rgb), rep=1, aniso=8, srgb=1, type='image/webp'),
                    dict(nom='facade-m', l=masque.shape[1], h=masque.shape[0], c=4, data=masque.tobytes(), rep=1, aniso=4)]
        carte = {'map': 'facade', 'roughnessMap': 'facade-m', 'metalnessMap': 'facade-m'}
        ombre = [round(v * r, 4) for v, r in zip(ombre_mur(nl, PIERRE_SOLEIL), RENVOI)]
        mats = [dict(nom=n, base='t38-vitres', tex=carte, coul=c) for n, c in (('z-mur', [1, 1, 1]), ('z-mur-dos', list(RENVOI)), ('z-mur-ombre', ombre)) if any(q['mat'] == n for q in mailles)]
        return mailles, textures, mats


def platanes(nom, points, solide):
    """Grands platanes : bois instancié à trois niveaux, houppiers de cartes découpées, tronc solide. (mailles, textures, matériaux, copies)."""
    if not points: return [], [], [], []
    H, poses = PL.Houppiers(Ombres()), []
    for x, y in points:
        g = (int(x * 7.3) * 31 + int(y * 5.1) * 17) % 100 / 100; rot, ech = round(g * 6.283, 3), round(0.92 + 0.34 * ((g * 7.3) % 1), 3)
        poses += [round(x, 2), 0.0, round(-y, 2), rot, ech]; solide(x, y, 0.3, 0.3, 'zone-arbre', 3.0)
        H.arbre(round(x, 2), round(y, 2), rot, ech)
    mailles = [dict(nom=nom + '-platanes', mat='z-feuilles', m=H, plans=1), *[dict(nom=n, mat='z-platane', m=m, modele=True) for n, m in PL.bois()]]
    textures = [dict(nom='feuilles', l=PL.L_AT, h=PL.H_AT, c=0, data=PL.atlas()[0], rep=0, aniso=4, srgb=1, type='image/webp'),
                dict(nom='ecorce-platane', l=PL.COTE_EC, h=PL.COTE_EC, c=1, data=PL.ecorce(), rep=1, aniso=4)]
    mats = [dict(nom='z-feuilles', base='ajoure', tex={'map': 'feuilles'}), dict(nom='z-platane', base='bois-arbre', tex={'uEcorce': 'ecorce-platane'}, uni={'uEcHaut': PL.HAUT_EC})]
    return mailles, textures, mats, [dict(nom='platanes', modele='platane', mat='z-platane', niveaux=PL.NIVEAUX, poses=poses)]
