"""Feuilles des façades de `bourbon` (T783, `bourbon_facades.py`) : une travée par édifice, sculptée en hauteurs puis éclairée une fois
(`facade_relief.Modele`), un nuancier dont chaque case est une face d'un volume, et la feuille ajourée des balustres et des barreaux. Rien
n'y est peint d'après un pixel de photo : ce qui a été vu est écrit dans `docs/details-bourbon.md`."""
import math

import numpy as np
from PIL import Image, ImageDraw

import facade_relief as FR
from facade_relief import BOIS, FER, PEINT, PIERRE
from facades_paix_atlas import CHAMB, MAT, _arc, _bandeau, _corniche, _coulures, _fenetre, _poser
from zones_outils import webp

L, H, LM, HM, E = 512, 640, 64, 80, 24                                            # la feuille, son masque de rugosité et de métal, texels par mètre
LF, HF = 64, 256                                                                  # la feuille ajourée
MINISTRE, LASSAY, PALAIS = (214, 199, 169), (206, 194, 170), (208, 197, 174)      # trois pierres : beige chaud, plus grise, blonde
MARBRE, SOMBRE, CHENE, MARBRE_BLANC = (104, 58, 48), (44, 40, 38), (70, 48, 34), (226, 220, 208)
PM, PL, PP, PG = 2.84, 3.2, 3.4, 3.0                                              # le pas des travées : ministère, Lassay, palais, corps de garde
PAV = 5.0                                                                         # demi-pavillon du ministère
HM_, HL, HP, HG = 21.5, 15.0, 11.2, 7.5                                           # hauteurs, balustrade comprise
# les percées : (bas, haut, demi-largeur, cintre), en mètres au-dessus du sol
N_MIN = [(0.45, 1.15, 0.5, 0), (2.6, 6.65, 0.7, 0), (10.6, 14.85, 0.7, 0)]
N_PAV = [(0.5, 6.9, 1.3, 1), (10.6, 16.5, 1.1, 1)]
N_LAS = [(1.0, 5.35, 0.8, 1), (7.4, 11.5, 0.7, 0)]
N_PAL = [(0.9, 4.6, 0.75, 1), (6.4, 9.3, 0.62, 0)]
N_GAR = [(1.3, 4.9, 0.7, 0)]
N_FET = [(1.0, 8.4, 1.0, 1)]
# nom : (x, y du coin haut gauche en texels, largeur, hauteur en mètres, pied en mètres)
PIECES = {'min-a': (2, 2, PM, HM_, 0), 'min-b': (74, 2, PM, HM_, 0), 'pav': (146, 2, PAV, HM_, 0), 'las-a': (270, 2, PL, HL, 0), 'las-b': (351, 2, PL, HL, 0), 'pal': (432, 2, 3.25, HP, 0), 'gar': (432, 275, PG, HG, 0),
          'mur': (270, 366, 6.0, 6.0, 0), 'fut': (270, 514, 2.0, 0.3, 0), 'lucarne': (418, 521, 1.7, 2.3, 0), 'fete': (2, 522, 4.2, 4.6, 5.0)}
FACES = ('dessus', 'face', 'clair', 'sombre', 'dessous')
MATIERES = {'min': MINISTRE, 'las': LASSAY, 'pal': PALAIS, 'blanc': MARBRE_BLANC, 'brique': (150, 92, 70), 'ardoise': (92, 98, 108), 'chene': CHENE, 'noir': SOMBRE}
CASE, NX, NY = 8, 466, 521                                                        # le nuancier


def uv(nom, x, z):
    px, py, _, h, z0 = PIECES[nom]; return ((px + x * E) / L, 1 - (py + (h - (z - z0)) * E) / H)


def case(mat, face): return ((NX + (FACES.index(face) + 0.5) * CASE) / L, 1 - (NY + (list(MATIERES).index(mat) + 0.5) * CASE) / H)


class _Toile:
    def __init__(self, img, msk, nom): self.img, self.msk = img, msk; self.p = PIECES[nom]

    def X(self, x): return self.p[0] + int(round(x * E))

    def Z(self, z): return self.p[1] + int(round((self.p[3] - z) * E))


def _modele(img, msk, nom, ton, graine):
    M = FR.Modele(_Toile(img, msk, nom), 0, 0, PIECES[nom][2], PIECES[nom][3], ton, graine); z0 = PIECES[nom][4]; M.Z = M.Z + z0; M.h = M.h + z0; M.rid = 0.5
    return M


def _balustres(M, x0, x1, z0, z1, ton, pas=0.3, fond=0.72):
    """Balustrade vue de face : la baie sombre, ses balustres ventrus, sa tablette."""
    M.rect(x0, z0, x1, z1, -0.16, tuple(v * fond for v in ton), PIERRE); n = max(1, int(round((x1 - x0) / pas))); p = (x1 - x0) / n; h = z1 - z0
    for i in range(n):
        x = x0 + (i + 0.5) * p; k = p * 0.36; M.c[M.s(x - k, z0, x + k, z1)] = ton
        M.bosse(x, z0 + h * 0.36, k, h * 0.3, 0.17, -0.1); M.bosse(x, z0 + h * 0.76, k * 0.55, h * 0.26, 0.14, -0.1); M.rect(x - k, z0, x + k, z0 + h * 0.08, 0.02); M.rect(x - k, z1 - h * 0.08, x + k, z1, 0.02)


def _medaillon(M, x, z, r):
    """Médaillon de marbre clair dans sa couronne sculptée ; le profil y est une bosse, sans portrait."""
    A = lambda q: [(x + q * math.cos(t), z + q * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]
    M.forme(A(r * 1.3), 0.06, m=PIERRE)
    for k in range(18): t = k * math.pi / 9; M.bosse(x + r * 1.13 * math.cos(t), z + r * 1.13 * math.sin(t), r * 0.17, r * 0.17, 0.05, 0.06)
    M.forme(A(r * 0.96), -0.03, (178, 164, 142), PIERRE, 'pose'); M.forme(A(r * 0.86), 0.0, MARBRE_BLANC, PIERRE, 'pose'); M.bosse(x + r * 0.05, z + r * 0.14, r * 0.38, r * 0.46, 0.09); M.bosse(x, z - r * 0.5, r * 0.5, r * 0.3, 0.07)


def _figure(M, x, z0, h, ton, base=-0.12):
    """Figure debout, drapée, d'un seul contour : plis du manteau, un bras replié, la tête."""
    P = [(-0.17, 0), (-0.19, 0.12), (-0.15, 0.36), (-0.2, 0.52), (-0.19, 0.7), (-0.13, 0.8), (-0.05, 0.835), (0.05, 0.835), (0.14, 0.8), (0.21, 0.66), (0.17, 0.5), (0.16, 0.36), (0.2, 0.12), (0.18, 0)]
    M.forme([(x + u * h, z0 + v * h) for u, v in P], base, ton, PIERRE, bombe=0.17); s = M.s(x - 0.22 * h, z0, x + 0.22 * h, z0 + 0.62 * h); q = M.z[s] > base + 0.02
    M.z[s] -= q * 0.03 * (np.sin((M.X[s[1]][None, :] - x) * 44 / h * 1.5 + (M.Z[s[0]][:, None] - z0) * 2.2 / h) > 0.2); M.forme([(x - 0.16 * h, z0 + 0.6 * h), (x + 0.12 * h, z0 + 0.5 * h), (x + 0.13 * h, z0 + 0.56 * h), (x - 0.14 * h, z0 + 0.68 * h)], base + 0.2, ton, PIERRE)
    t = M.s(x - 0.07 * h, z0 + 0.84 * h, x + 0.07 * h, z0 + h); M.bosse(x, z0 + 0.915 * h, 0.062 * h, 0.085 * h, 0.16, base); M.c[t] = np.where((M.z[t] > base + 0.01)[..., None], np.array(ton, np.float32), M.c[t])


def _niche(M, x, w, z0, z1, ton):
    P = [(x - w, z0)] + _arc(x, w, z1 - w)[::-1] + [(x + w, z0)]; G = [(x - w - 0.14, z0)] + _arc(x, w + 0.14, z1 - w)[::-1] + [(x + w + 0.14, z0)]
    M.forme(G, 0.07, m=PIERRE); M.forme(P, -0.22, tuple(v * 0.66 for v in ton), PIERRE, 'pose'); M.rect(x - 0.42, z0 + 0.02, x + 0.42, z0 + 0.2, 0.0, ton); _figure(M, x, z0 + 0.2, (z1 - z0) * 0.8, (206, 198, 182))


def _ministere(M, k):
    """Une travée du corps central : colonnes au bord (posées en géométrie), croisée, table de marbre, médaillon."""
    l, x, t = PM, PM / 2, MINISTRE; M.assises(0, 0, l, HM_, 0.42, (0.8, 1.3), 0.005, 0.014, 0.014); M.profil(0, 0, l, 0.3, [(0, 0.05), (1, 0.05)]); M.ombre(0, 0, l, 1.0, 0.84, 1.0)
    za, zb, w, _ = N_MIN[0]; M.rect(x - w, za, x + w, zb, -0.25, (34, 32, 32), PEINT); [M.rect(x - w + 0.1 + 0.16 * i, za, x - w + 0.14 + 0.16 * i, zb, -0.04, (30, 30, 32), FER) for i in range(6)]
    M.profil(0, 1.35, l, 1.62, [(0, 0.02), (0.4, 0.1), (1, 0.12)])
    for i, (za, zb, w, _) in enumerate(N_MIN[1:]):
        z0 = (1.62, 9.6)[i]; M.rect(x - w - 0.12, z0, x + w + 0.12, za - 0.14, 0.02); _balustres(M, x - w, x + w, z0 + 0.12, za - 0.16, t); _fenetre(M, x, w, za, zb, 0, t, 3)
        M.profil(x - w - 0.26, zb + 0.18, x + w + 0.26, zb + 0.36, [(0, 0.05), (0.4, 0.1), (0.5, 0.2), (1, 0.24)])
        q = M.s(0, z0 + 0.5, l, zb + 1.0); M.o[q] *= (1 - 0.34 * np.clip(1 - (np.minimum(M.X, l - M.X) - 0.3) / 0.36, 0, 1))[None, :]      # l'ombre douce des colonnes
    M.rect(x - 0.62, 7.14, x + 0.62, 7.82, 0.05); M.rect(x - 0.54, 7.22, x + 0.54, 7.74, 0.0, MARBRE)
    _corniche(M, l, 8.2, 9.6, 0.24, t); _medaillon(M, x, 16.2, 0.56); _corniche(M, l, 17.7, 20.0, 0.4, t); M.rect(0, 20.0, l, HM_, 0.0, t); M.profil(0, 20.0, l, 20.25, [(0, 0.05), (1, 0.05)])
    _balustres(M, 0.32, l - 0.32, 20.25, 21.25, t); M.profil(0, 21.25, l, HM_, [(0, 0.08), (0.5, 0.12), (1, 0.12)]); _coulures(M, l, 2, 17, 6)


def _pavillon(M):
    """La moitié gauche d'un pavillon, son axe au bord droit : porte cintrée et balcon, niches à figure, médaillons."""
    l, t = PAV, MINISTRE; M.assises(0, 0, l, HM_, 0.42, (0.8, 1.3), 0.005, 0.014, 0.014); M.ombre(0, 0, l, 1.0, 0.84, 1.0); M.profil(0, 1.35, 3.0, 1.62, [(0, 0.02), (0.4, 0.1), (1, 0.12)])
    M.refends(0, 1.7, 0.75, 8.1, 0.46, 0.04); M.refends(0, 9.7, 0.75, 17.6, 0.46, 0.04)
    za, zb, w, _ = N_PAV[0]; zs = zb - w; A_ = _arc(l, w, zs, 24); G = _arc(l, w + 0.34, zs, 24)
    for k in range(24): M.forme([A_[k], A_[k + 1], G[k + 1], G[k]], 0.1, t, PIERRE)
    M.rect(l - w - 0.34, za, l - w, zs, 0.1); M.forme([(l - w, za)] + A_[::-1] + [(l, za)], -0.35, CHENE, BOIS, 'pose')
    for a, b in ((0.9, 2.2), (2.4, 4.2), (4.4, 5.2)): M.rect(l - w + 0.16, a, l - 0.1, b, -0.31, tuple(v * 1.25 for v in CHENE)); M.rect(l - w + 0.26, a + 0.1, l - 0.2, b - 0.1, -0.36, CHENE)
    M.rect(l - 0.05, za, l, 5.4, -0.42); M.rect(l - w, 5.45, l, 5.62, -0.26, CHENE); M.guirlande(l - w + 0.25, l - 0.1, 6.1, 0.1, -0.33)
    _niche(M, 1.72, 0.52, 2.5, 5.7, t); _medaillon(M, 1.72, 7.0, 0.46); _corniche(M, l, 8.2, 9.6, 0.24, t)
    za, zb, w, _ = N_PAV[1]; M.rid = 0.3; M.cadre(l - w, za, l + w, zb, 0.2, CHAMB); M.croisee(l, w, za, zb, 0.3, 3); zs = zb - w; A_ = _arc(l, w, zs, 24); G = _arc(l, w + 0.26, zs, 24); M.forme([*A_[12:], (l - w, zb)], 0.0, t, PIERRE, 'pose')
    for k in range(24): M.forme([A_[k], A_[k + 1], G[k + 1], G[k]], 0.09, t, PIERRE)
    M.rect(l - w, zs - 0.08, l, zs + 0.06, -0.24, FR.BLANC, BOIS); [M.forme([(l, zs), (l - w * math.cos(q) - 0.03, zs + w * math.sin(q)), (l - w * math.cos(q) + 0.03, zs + w * math.sin(q) + 0.03)], -0.24, FR.BLANC, BOIS, 'pose') for q in (0.5, 1.05)]
    _niche(M, 1.72, 0.52, 11.0, 14.2, t); _medaillon(M, 1.72, 15.9, 0.46); _corniche(M, l, 17.7, 20.0, 0.4, t); M.rect(0, 20.0, l, HM_, 0.0, t); _balustres(M, 0.5, 2.5, 20.25, 21.25, t); _balustres(M, 3.0, l, 20.25, 21.25, t); M.profil(0, 21.25, l, HM_, [(0, 0.08), (0.5, 0.12), (1, 0.12)]); _coulures(M, l, 2, 17, 9)


def _lassay(M, k):
    l, x, t = PL, PL / 2, LASSAY; M.assises(0, 0, l, HL, 0.4, (0.7, 1.2), 0.005, 0.014, 0.018); M.refends(0, 0.95, l, 6.1, 0.47, 0.05, debout=1.2); M.ombre(0, 0, l, 0.9, 0.8, 1.0); M.rect(x - 0.4, 0.25, x + 0.4, 0.65, -0.2, (34, 32, 32), PEINT)
    za, zb, w, a = N_LAS[0]; _fenetre(M, x, w, za, zb, a, t, 3); M.cartouche(x, zb + 0.16, 0.15, 0.1); _bandeau(M, l, 6.1, 6.62)
    za, zb, w, a = N_LAS[1]; M.rect(x - w - 0.1, 6.7, x + w + 0.1, za - 0.14, 0.02); _balustres(M, x - w, x + w, 6.76, za - 0.16, t); _fenetre(M, x, w, za, zb, a, t, 3); M.clef(x, zb + 0.02, 0.4, 0.26, 0.13)
    for s in (0, l):                                                             # pilastres nus, table en creux
        M.rect(s - 0.42, 6.7, s + 0.42, 12.5, 0.07); M.rect(s - 0.26, 7.3, s + 0.26, 11.9, 0.03)
    if k: M.guirlande(x - 0.6, x - 0.2, 12.1, 0.12); M.guirlande(x + 0.2, x + 0.6, 12.1, 0.12)
    _corniche(M, l, 12.7, 13.75, 0.4, t); M.rect(0, 13.75, l, HL, 0.0, t); _balustres(M, 0.35, l - 0.35, 13.95, 14.75, t); M.profil(0, 14.75, l, HL, [(0, 0.08), (0.5, 0.12), (1, 0.12)]); _coulures(M, l, 1, 12.5, 7)


def _palais(M):
    l, x, t = 3.25, 1.625, PALAIS; M.assises(0, 0, l, HP, 0.45, (0.8, 1.3), 0.006, 0.014, 0.02); M.refends(0, 0.7, l, 5.2, 0.45, 0.045); M.ombre(0, 0, l, 0.9, 0.8, 1.0); M.profil(0, 0, l, 0.6, [(0, 0.05), (0.9, 0.05), (1, 0.0)])
    _fenetre(M, x, *[N_PAL[0][i] for i in (2, 0, 1, 3)], t, 3); _bandeau(M, l, 5.2, 5.75); _fenetre(M, x, *[N_PAL[1][i] for i in (2, 0, 1, 3)], t, 3)
    M.profil(x - 0.9, 9.55, x + 0.9, 9.72, [(0, 0.05), (0.4, 0.1), (0.5, 0.18), (1, 0.21)]); _corniche(M, l, 10.2, HP, 0.4, t); _coulures(M, l, 1, 10, 8)


def _garde(M):
    l, x, t = PG, PG / 2, PALAIS; M.assises(0, 0, l, HG, 0.45, (0.8, 1.3), 0.006, 0.014, 0.02); M.ombre(0, 0, l, 0.9, 0.8, 1.0); M.profil(0, 0, l, 0.9, [(0, 0.06), (0.9, 0.06), (1, 0.0)])
    _fenetre(M, x, *[N_GAR[0][i] for i in (2, 0, 1, 3)], t, 4); M.profil(x - 1.0, 5.15, x + 1.0, 5.34, [(0, 0.05), (0.4, 0.1), (0.5, 0.2), (1, 0.24)]); _corniche(M, l, 6.3, HG, 0.3, t); _coulures(M, l, 1, 6, 5)


def _fete(M):
    """Galerie des fêtes : le haut d'une grande arcade vitrée ; le bas la prolonge en pierre d'assises."""
    l, x, t = 4.2, 2.1, PALAIS; M.assises(0, 5.0, l, 9.6, 0.45, (0.8, 1.3), 0.006, 0.014, 0.02); za, zb, w, a = N_FET[0]; _fenetre(M, x, w, 5.0, zb, a, t, 2); M.rect(x - w - 0.3, 5.0, x + w + 0.3, 5.05, 0.0)


def feuille():
    """(couleur en webp, masque en octets nus), ligne 0 = pied."""
    img, msk = Image.new('RGB', (L, H), PALAIS), Image.new('RGB', (L, H), FR.MASQUE[PIERRE]); M = lambda nom, ton, g: _modele(img, msk, nom, ton, g)
    for nom, ton, g, f in (('min-a', MINISTRE, 1, lambda m: _ministere(m, 0)), ('min-b', MINISTRE, 2, lambda m: _ministere(m, 1)), ('pav', MINISTRE, 3, _pavillon), ('las-a', LASSAY, 4, lambda m: _lassay(m, 0)), ('las-b', LASSAY, 5, lambda m: _lassay(m, 1)),
                           ('pal', PALAIS, 6, _palais), ('gar', PALAIS, 7, _garde), ('fete', PALAIS, 8, _fete)): m = M(nom, ton, g); f(m); m.coller()
    m = M('mur', PALAIS, 9); m.assises(0, 0, 6, 6, 0.5, (1.1, 1.7), 0.004, 0.014, 0.012); m.refends(0, 0, 6, 6, 0.5, 0.016, 0.02); _coulures(m, 6, 0.5, 6, 10); m.coller()
    m = M('lucarne', LASSAY, 11); m.rid = 0.2; _fenetre(m, 0.85, 0.5, 0.3, 1.85, 1, LASSAY, 2); m.coller()
    m = M('fut', MINISTRE, 12)                                                    # un demi-fût cannelé déroulé : la lumière tourne avec lui
    t = np.linspace(-1, 1, m.W); m.c *= ((0.98 - 0.26 * (t > 0.1) * (t - 0.1) - 0.1 * t * t) * (1 - 0.13 * (np.mod(t * 7, 1) < 0.3)))[None, :, None]; _poser(m)
    d, dm = ImageDraw.Draw(img), ImageDraw.Draw(msk)
    for j, (nom, c) in enumerate(MATIERES.items()):
        for i, k in enumerate((1.1, 0.98, 0.94, 0.7, 0.46)):
            b = [NX + i * CASE, NY + j * CASE, NX + (i + 1) * CASE - 1, NY + (j + 1) * CASE - 1]; d.rectangle(b, fill=tuple(int(min(255, v * k)) for v in c)); dm.rectangle(b, fill=FR.MASQUE[PIERRE])
    a = np.asarray(img).copy()
    for px, py, l, h, _ in PIECES.values():                                       # deux texels de marge autour de chaque pièce
        x1, y1 = px + int(round(l * E)), py + int(round(h * E))
        for k in (1, 2): a[py:y1, max(0, px - k)] = a[py:y1, px]; a[py:y1, min(L - 1, x1 - 1 + k)] = a[py:y1, x1 - 1]
        for k in (1, 2): a[max(0, py - k), max(0, px - 2):x1 + 2] = a[py, max(0, px - 2):x1 + 2]; a[min(H - 1, y1 - 1 + k), max(0, px - 2):x1 + 2] = a[y1 - 1, max(0, px - 2):x1 + 2]
    mm = np.asarray(msk.resize((LM, HM), Image.BOX)).copy(); mm[..., 1] = np.minimum(mm[..., 1], MAT); mm = np.dstack([mm, np.full(mm.shape[:2], 255, np.uint8)])      # plafond MAT : voir facades_paix_atlas.feuille
    return np.ascontiguousarray(a[::-1]), np.ascontiguousarray(mm[::-1])


# la feuille ajourée : bande → (première ligne, lignes, longueur d'un tour en mètres)
BANDES = {'balustre-soleil': (4, 64, 0.68), 'balustre-ombre': (76, 64, 0.68), 'barreaux': (148, 104, 0.54)}
SOLEIL, OMBRE = (238, 222, 188), (150, 138, 118)


def _balustre(d, x, y0, y1, c, K):
    """Un balustre ventru, en colonnes de gris : clair à gauche, sombre à droite."""
    h = y1 - y0; P = [(0, 0.44), (0.09, 0.44), (0.1, 0.24), (0.2, 0.34), (0.36, 0.42), (0.52, 0.36), (0.68, 0.2), (0.82, 0.17), (0.86, 0.3), (0.9, 0.3), (0.91, 0.44), (1, 0.44)]; pas = 32 * K
    for y in range(int(y0), int(y1)):
        r = np.interp((y1 - y) / h, *zip(*P)) * pas
        for i in range(8): u, v = x - r + 2 * r * i / 8, x - r + 2 * r * (i + 1) / 8; k = (0.9, 1.04, 1.06, 1.0, 0.92, 0.8, 0.68, 0.56)[i] * (0.8 + 0.2 * min(1, (y - y0) / (0.25 * h))); d.rectangle([u, y, v, y], fill=(*[int(min(255, q * k)) for q in c], 255))


def feuille_fer():
    K = 4; im = Image.new('RGBA', (LF * K, HF * K), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for nom, c in (('balustre-soleil', SOLEIL), ('balustre-ombre', OMBRE)):
        y, h, _ = BANDES[nom]; [_balustre(d, (i + 0.5) * 32 * K, y * K, (y + h) * K, c, K) for i in range(2)]
    y, h, _ = BANDES['barreaux']; fer, dore, m = (26, 28, 30, 255), (176, 138, 62, 255), LF * K / 0.54; Y = lambda z: (y + h * (1 - z)) * K       # z : part de la hauteur
    for i in range(4):
        x = (i + 0.5) * LF * K / 4; e = 0.017 * m; d.rectangle([x - e, Y(0.87), x + e, Y(0)], fill=fer); d.polygon([(x - e * 1.2, Y(0.87)), (x - e * 1.6, Y(0.91)), (x, Y(1.0)), (x + e * 1.6, Y(0.91)), (x + e * 1.2, Y(0.87))], fill=dore)
    for z in (0.04, 0.72, 0.84): d.rectangle([0, Y(z + 0.011), LF * K, Y(z - 0.011)], fill=fer)
    q = np.asarray(im, float); al = q[..., 3:]; q = np.concatenate([q[..., :3] * al / 255, al], 2).reshape(HF, K, LF, K, 4).mean((1, 3)); a = q[..., 3:]
    fond = np.zeros((HF, 1, 3)); [fond.__setitem__(slice(max(0, y - 4), y + h + 4), c[:3]) for (y, h, _), c in zip(BANDES.values(), (SOLEIL, OMBRE, fer))]
    c = np.where(a > 1, q[..., :3] * 255 / np.maximum(a, 1), fond); return np.ascontiguousarray(np.clip(np.round(np.concatenate([c, a], 2)), 0, 255).astype(np.uint8)[::-1])


def textures(q=78):
    a, m = feuille(); return [dict(nom='bourbon', l=L, h=H, c=0, data=webp(a, q), rep=0, aniso=8, srgb=1, type='image/webp'), dict(nom='bourbon-m', l=LM, h=HM, c=4, data=m.tobytes(), rep=0, aniso=1), dict(nom='bourbon-fer', l=LF, h=HF, c=4, data=feuille_fer().tobytes(), rep=1, aniso=4, srgb=1)]


def mats(renvoi): return [dict(nom='z-monument-fronts', base='t38-vitres', tex={'map': 'bourbon', 'roughnessMap': 'bourbon-m', 'metalnessMap': 'bourbon-m'}, coul=list(renvoi)), dict(nom='z-grille-bourbon', base='grille-fer', tex={'map': 'bourbon-fer'}), dict(nom='z-monument-quai', base='t111-quai', tex={})]      # `z-monument` : ce que `caches.py` sait élaguer
