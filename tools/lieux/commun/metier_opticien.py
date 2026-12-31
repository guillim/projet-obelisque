"""T841 (docs/lieux/devantures-hd.md, « L'opticien ») : le dedans des opticiens et des lunetiers, téléchargé une fois pour toutes les adresses.

Même contrat que `metier_boulangerie.py`. Deux genres dans le même atlas (`STYLES`) : `clair`, l'opticien d'aujourd'hui (rayons rétroéclairés, chêne,
corail), et `lunetier`, la boutique de quartier ou de créateur (noyer, bleu canard, petits tiroirs, échelle de lecture) ; `salle(A, style=…)` choisit.
Une monture a ses vraies cotes (14 cm) et ses vrais trous : un cercle évidé par œil, un pont, deux branches ; seuls les verres solaires sont pleins.
Plus fine que la maille de la lumière cuite (4,5 cm), elle porte un éclat imposé (`luit`, repris des bijoux comme le petit mobilier)."""
import math, random

import numpy as np
from PIL import Image, ImageDraw

import enseignes_rue as ER
import etalages_pres as E
from devanture_pres import Atelier, HAUT as RANG, Palette, Peinture, lin
from etalages_pres import SOL, teinte
from metier_bijoux import applique, bureau, comptoir, dossier, etal, fauteuil, luit, miroir, orchidee, pan3, poly, rampe, retourne, socle, suspension, tube

NOM, L, PROF, HAUT, AMBIANCE, CHAUD = 'opticien', 8.4, 3.0, 2.95, 0.5, (1.08, 1.0, 0.88)          # la boutique modèle
LAMPES = [(s, -0.3, 2.55, 0.9) for s in (0.7, 1.7, 2.7, 3.7, 4.7, 7.6)] + [(s, -1.5, 2.5, 0.9) for s in (1.3, 3.4, 5.5, 7.4)] + [(s, -2.4, 2.75, 0.8) for s in (0.9, 2.9, 4.9, 6.9)]
MUR, HAUTEUR, MEUBLE = 6.9, HAUT - SOL, 0.92                                       # largeur peinte du mur (m), sa hauteur, le dessus du meuble bas
ETAL, COMPTOIR, FOND = 0.86, 1.06, -PROF + 0.004                                   # dessus de l'étal de vitrine et du comptoir ; le nu du mur du fond
STYLES = {                                                                         # sol, étal, son tapis, écran, comptoir, part du mur peint, dessus du meuble bas
    'clair': dict(sol='chene', etal='laque', tapis='suede', ecran='suede', bar='laque', mur=(0.0, 3.45), bas='chene', haut='laque'),
    'lunetier': dict(sol='chene', etal='acajou', tapis='velours', ecran='suede', bar='acajou', mur=(3.45, 6.9), bas='acajou', haut='acajou')}

MATIERES = {
    'dorure': ((204, 160, 90), 'brosse', 0.1, 0.32, 0.65, 3), 'acajou': ((104, 62, 38), 'bois', 0.28, 0.5, 0.0, 4), 'laque': ((230, 227, 218), 'peint', 0.03, 0.6, 0.0, 5), 'velours': ((26, 58, 66), 'toile', 0.1, 0.95, 0.0, 6),
    'suede': ((184, 174, 158), 'toile', 0.05, 0.95, 0.0, 7), 'chene': ((176, 136, 92), 'bois', 0.16, 0.6, 0.0, 9), 'ecaille': ((126, 66, 26), 'pierre', 0.75, 0.45, 0.0, 10)}
COULEURS = {'lumiere': (255, 248, 232), 'c-noir': (26, 26, 30), 'c-blanc': (242, 240, 234, 0.6), 'c-ivoire': (220, 208, 188), 'c-or': (240, 188, 98, 0.3), 'c-argent': (204, 208, 214, 0.28), 'c-miel': (222, 142, 52, 0.45), 'c-rouge': (158, 22, 40, 0.45),
            'c-bleu': (30, 74, 168, 0.45), 'c-vert': (22, 104, 78, 0.45), 'c-cristal': (232, 196, 190, 0.45), 'c-corail': (214, 106, 78), 'c-feuille': (62, 100, 56), 'c-glace': (178, 194, 200, 0.45), 'c-petale': (240, 206, 214), 'c-rubis': (196, 18, 44, 0.45)}
METAL = {'c-or': 0.35, 'c-argent': 0.35}                                           # ceux-là renvoient la rue : chacun ses normales


# ---------------------------------------------------------------- la forme d'un verre
# demi-largeur, demi-hauteur (m), carrure (2 : un ovale), coin du dehors relevé, bas resserré
FORMES = {'ronde': (0.0225, 0.0218, 2.0, 0.0, 0.0), 'panto': (0.024, 0.0212, 2.5, 0.0, 0.14), 'carree': (0.0268, 0.021, 4.6, 0.0, 0.07), 'fine': (0.0265, 0.0152, 3.8, 0.0, 0.06),
          'papillon': (0.0265, 0.0192, 2.8, 0.011, 0.12), 'aviateur': (0.0285, 0.0252, 2.5, 0.0, 0.2), 'large': (0.0292, 0.0256, 3.2, 0.004, 0.09), 'hexa': (0.0245, 0.0222, 0.0, 0.0, 0.0)}


def contour(forme, n=12, plus=0.0):
    """Le tour du verre droit autour de son milieu, le dehors du visage vers +x ; `plus` : la largeur du cercle ajoutée tout autour."""
    a, b, e, leve, bas = FORMES[forme]
    if forme == 'hexa': return [((a + plus * 1.15) * math.cos(t), (b + plus * 1.15) * math.sin(t) * 1.06) for t in (math.pi * k / 3 for k in range(6))]
    P = []
    for t in (2 * math.pi * (k + 0.5) / n for k in range(n)):
        c, s = math.cos(t), math.sin(t); u, v = math.copysign(abs(c) ** (2 / e), c), math.copysign(abs(s) ** (2 / e), s); P.append(((a + plus) * u * (1 + bas * v) + (0.0025 if forme == 'aviateur' and v < 0 else 0), (b + plus) * v + leve * max(0.0, u) ** 1.5 * max(0.0, v + 0.35)))
    return P


# ---------------------------------------------------------------- les images
def dessine(d, x, y, l, forme, c, verre=None, kx=1.0, ky=1.0, trait=0.09, branches=True):
    """Une monture vue de face au trait, `l` de large (unités de l'image, `kx` et `ky` pixels par unité), son pied à `y` pixels ; `verre` : sa teinte."""
    a, b, *_ = FORMES[forme]; q = l / (4 * a + 0.022); g = max(2, round(trait * l * kx * 0.55)); cy = y - (b + 0.003) * q * ky
    for s in (-1, 1):
        P = [(x + s * (a + 0.0095 + u) * q * kx, cy - v * q * ky) for u, v in contour(forme, 24 if forme != 'hexa' else 6)]
        if verre: d.polygon(P, fill=verre)
        d.line(P + P[:2], fill=c, width=g, joint='curve')
        if branches: X = x + s * (2 * a + 0.0095) * q * kx; d.line([(X, cy - b * 0.45 * q * ky), (X + s * 0.05 * l * kx, cy - b * 0.5 * q * ky)], fill=c, width=g)
    d.line([(x - 0.011 * q * kx, cy - b * 0.3 * q * ky), (x, cy - b * 0.5 * q * ky), (x + 0.011 * q * kx, cy - b * 0.3 * q * ky)], fill=c, width=g)
TONS = ((24, 24, 28), (24, 24, 28), (112, 58, 24), (112, 58, 24), (150, 24, 40), (32, 66, 142), (24, 92, 70), (206, 128, 48), (186, 140, 62), (120, 124, 132))
VERRES = ((38, 40, 46), (92, 56, 34), (46, 74, 58), (50, 76, 118))
def tirage(R, solaire): return R.choice(('ronde', 'panto', 'carree', 'fine', 'papillon', 'aviateur', 'large', 'hexa')), R.choice(TONS), R.choice(VERRES) if R.random() < solaire else None
def lettres(d, x, y, l, h, encre, rangs=('E', 'HZ', 'NKV', 'RDOS', 'CVHKZ')):
    """Une échelle de lecture : des capitales de plus en plus petites, qui ne font aucun mot ; (x, y) : le milieu du haut."""
    t = 0.235 * h; y += 0.05 * h
    for r in rangs:
        y += t; pas = max(t * 1.12, l * 0.74 / max(3, len(r)))
        for i, c in enumerate(r): w = ER.large(c, 0.3) * t; ER.ecrire(d, x + (i - (len(r) - 1) / 2) * pas - w / 2, y, t, c, encre, 0.2)
        y += max(0.03 * h, t * 0.34); t *= 0.68
def optotype(d, l, h): d.rectangle([0, 0, l, h], fill=(250, 248, 240)); lettres(d, l / 2, 0.02 * h, l, h * 0.97, (22, 22, 26)); d.line([(l * 0.12, h * 0.93), (l * 0.5, h * 0.93)], fill=(176, 40, 44), width=int(h * 0.012)); d.line([(l * 0.5, h * 0.93), (l * 0.88, h * 0.93)], fill=(36, 120, 78), width=int(h * 0.012))
def portrait(d, l, h):
    """L'affiche : un visage en aplats, de grandes solaires ; dessinée ici, aucun texte."""
    e = lambda x, y, rx, ry, c: d.ellipse([(x - rx) * l, (y - ry) * h, (x + rx) * l, (y + ry) * h], fill=c); d.rectangle([0, 0, l, h], fill=(222, 128, 92)); e(0.5, 0.45, 0.46, 0.33, (240, 178, 120))
    e(0.5, 0.4, 0.33, 0.27, (44, 30, 32)); d.rectangle([0.17 * l, 0.4 * h, 0.83 * l, 0.68 * h], fill=(44, 30, 32)); d.polygon([(0.41 * l, 0.6 * h), (0.59 * l, 0.6 * h), (0.61 * l, 0.84 * h), (0.39 * l, 0.84 * h)], fill=(196, 134, 100)); e(0.5, 1.0, 0.44, 0.21, (30, 78, 88))
    e(0.5, 0.47, 0.22, 0.215, (226, 168, 132)); d.pieslice([0.26 * l, 0.2 * h, 0.74 * l, 0.5 * h], 180, 360, fill=(44, 30, 32)); d.line([(0.5 * l, 0.47 * h), (0.475 * l, 0.545 * h), (0.51 * l, 0.55 * h)], fill=(184, 118, 88), width=int(0.012 * l)); e(0.5, 0.608, 0.075, 0.017, (176, 40, 48))
    dessine(d, 0.5 * l, 0.53 * h, 0.52 * l, 'papillon', (24, 22, 26), (40, 58, 74), trait=0.07); [d.line([(x * l, 0.44 * h), ((x - 0.05) * l, 0.49 * h)], fill=(150, 180, 196), width=int(0.018 * l)) for x in (0.38, 0.65)]
def essais(d, l, h):
    """La boîte des verres d'essai vue de dessus : des rangs de petits verres cerclés dans leurs fentes."""
    R = random.Random(8); d.rectangle([0, 0, l, h], fill=(48, 34, 28))
    for j in range(4):
        d.rectangle([0.03 * l, (0.05 + 0.235 * j) * h, 0.97 * l, (0.245 + 0.235 * j) * h], fill=(92, 34, 40) if j % 2 else (30, 60, 66))
        for i in range(13):
            if R.random() < 0.07: continue
            x, y, r = (0.075 + 0.0708 * i) * l, (0.147 + 0.235 * j) * h, 0.031 * l; d.ellipse([x - r, y - r, x + r, y + r], fill=(202, 218, 222), outline=((222, 178, 96), (196, 200, 208), (206, 56, 52))[(i // 4 + j) % 3], width=int(0.009 * l)); d.line([(x - r * 0.5, y + r * 0.2), (x + r * 0.2, y - r * 0.5)], fill=(255, 255, 255), width=int(0.006 * l))
def plateau(k):
    """Un plateau de comptoir : trois rangs de montures sur le velours (0 : de vue, 1 : solaires), filet de laiton."""
    R = random.Random(50 + k); fond = ((218, 208, 190), (36, 74, 82))[k]
    def f(d, l, h):
        for j in range(3):
            y = (0.3 + 0.31 * j) * h; d.rectangle([0.02 * l, y + 0.012 * h, 0.98 * l, y + 0.03 * h], fill=tuple(int(v * 0.72) for v in fond))
            for i in range(4):
                forme, c, v = tirage(R, k); c = ((236, 190, 100), (226, 226, 230), (222, 146, 66), (240, 232, 214))[R.randrange(4)] if k else c; dessine(d, (0.135 + 0.243 * i) * l, y, 0.19 * l, forme, c, v, trait=0.085)
        d.rectangle([0, 0, l - 1, h - 1], outline=(214, 168, 92), width=int(0.018 * l))
    return E.feuille(152, 96, fond, f) * 1.45
def verre(c, bas, reflet, n=24):
    """Un verre solaire : teinte dégradée, le reflet du ciel en biais."""
    y, x = np.mgrid[0:n, 0:n] / (n - 1); v = lin(c) * (1 - y[..., None]) + lin(bas) * y[..., None]; r = np.exp(-(((x + 0.55 * y - 0.62) / 0.09) ** 4)) * 0.75 + np.exp(-(((x + 0.55 * y - 0.9) / 0.035) ** 2)) * 0.5; return v * 1.2 + (lin(reflet) * r[..., None] + 0.05) * (1.1 - 0.7 * y[..., None])


def _mur(A):
    """Deux murs bout à bout : 0 à 3,45 m, les rayons rétroéclairés de l'opticien clair ; 3,45 à 6,9 m, noyer, bleu canard, petits tiroirs et échelle de lecture."""
    M, S = MUR / 2, 4; p = Peinture(MUR, HAUTEUR, (704, 256), (198, 208, 200)); R = random.Random(17); im = Image.new('RGBA', (704 * S, 256 * S)); d = ImageDraw.Draw(im); kx, ky = 704 * S / MUR, 256 * S / HAUTEUR; Y = lambda y: (HAUTEUR - y) * ky
    OR, NOYER, CHENE = (214, 168, 92), (112, 68, 42), (186, 146, 100); baies = []
    def rayons(x0, x1, y0, y1, n, fond, bois, solaire, jour):
        """Une baie de montures : `n` tablettes, une monture tous les 19 cm, quelques places vides ou un étui."""
        baies.append((x0, x1, y0, y1, n, jour)); z = p._zone(x0, x1, y0, y1)[0]; p.e[z] = 0.0; p.c[z] = lin(fond); h = (y1 - y0) / n
        for i in range(n):
            y = y0 + h * i; p.boite(x0, x1, y - 0.018, y, 0.06, bois); m = int((x1 - x0 - 0.04) / 0.19); w = (x1 - x0) / m
            for j in range(m):
                x = x0 + w * (j + 0.5) + R.uniform(-0.008, 0.008); t = R.random()
                if t < 0.05: continue
                if t < 0.1: c = R.choice(((150, 48, 44), (34, 70, 84), (60, 42, 34))); p.boite(x - 0.065, x + 0.065, y, y + 0.05, 0.05, c); p.boite(x - 0.065, x + 0.065, y + 0.028, y + 0.032, 0.055, OR); continue
                forme, c, v = tirage(R, solaire); d.ellipse([(x - 0.075) * kx, Y(y + 0.008), (x + 0.075) * kx, Y(y - 0.004)], fill=(40, 28, 22, 70)); dessine(d, x * kx, Y(y + 0.006), 0.158 * kx, forme, (*c, 255), (*v, 255) if v else (255, 255, 255, 60), ky=ky / kx, trait=0.085)
    # le mur clair
    p.boite(0, M, 0, 0.1, 0.03, (120, 116, 108)); p.boite(0, M, 2.5, HAUTEUR, 0.05, (222, 226, 218)); p.boite(0, M, 2.47, 2.5, 0.07, CHENE)
    for x0, x1, fond, solaire in ((0.09, 1.42, (250, 244, 230), 0.12), (2.03, 3.36, (226, 138, 106), 0.55)): p.boite(x0 - 0.045, x1 + 0.045, 0.94, 2.44, 0.1, CHENE); rayons(x0, x1, 0.985, 2.4, 6, fond, (246, 242, 232), solaire, 1.0)
    p.boite(1.52, 1.93, 0.98, 2.4, 0.03, CHENE); z, X, V = p._zone(1.545, 1.905, 1.005, 2.375); p.e[z] = 0.03; q = 0.62 + 0.3 * np.clip(V - 1.0, 0, 1.4) / 1.4 + 0.28 * (np.abs(X - 1.7 + 0.28 * (V - 1.7)) < 0.05) + 0.16 * (np.abs(X - 1.82 + 0.28 * (V - 1.7)) < 0.015); p.c[z] = lin((178, 198, 200)) * q[..., None]      # la glace en pied
    for k in range(5):
        x = 0.03 + 0.68 * k; [p.boite(x, x + 0.655, y, y + 0.245, 0.05, teinte(R, (232, 229, 219), 0.02)) for y in (0.12, 0.385, 0.65)]; [p.boite(x + 0.2, x + 0.455, y + 0.205, y + 0.222, 0.06, CHENE) for y in (0.12, 0.385, 0.65)]
    # le mur du lunetier
    p.boite(M, MUR, 0, HAUTEUR, 0.0, (34, 74, 82)); p.boite(M, MUR, 0, 0.1, 0.05, (62, 38, 26)); p.boite(M, MUR, 2.5, HAUTEUR, 0.05, (40, 84, 92)); p.boite(M, MUR, 2.48, 2.53, 0.12, NOYER); p.boite(M, MUR, 2.53, 2.545, 0.13, OR)
    for k in range(4): p.boite(M + 0.06 + 0.85 * k, M + 0.84 + 0.85 * k, 2.58, 2.8, 0.03, (34, 74, 82)); p.boite(M + 0.085 + 0.85 * k, M + 0.815 + 0.85 * k, 2.605, 2.775, 0.05, (44, 90, 98))
    for x0, x1, solaire in ((M + 0.09, M + 1.42, 0.2), (M + 2.03, M + 3.36, 0.35)): p.boite(x0 - 0.055, x1 + 0.055, 0.92, 2.46, 0.1, NOYER); rayons(x0, x1, 0.985, 2.4, 6, (232, 204, 160), (132, 82, 50), solaire, 0.0)
    for k in range(9):                                                             # les petits tiroirs, un bouton et une étiquette chacun
        for j in range(4): x, y = M + 0.03 + 0.377 * k, 0.12 + 0.2 * j; p.boite(x, x + 0.357, y, y + 0.183, 0.05, teinte(R, NOYER, 0.12)); p.boite(x + 0.13, x + 0.227, y + 0.1, y + 0.142, 0.055, (232, 220, 190)); p.boule(x + 0.1785, y + 0.055, 0.02, 0.02, 0.06, OR)
    x0 = M + 1.545; p.boite(x0 - 0.025, x0 + 0.385, 1.24, 2.34, 0.09, NOYER); p.boite(x0, x0 + 0.36, 1.265, 2.315, 0.1, (250, 247, 236), 1.0); lettres(d, (x0 + 0.18) * kx, Y(2.3), 0.36 * kx, 1.0 * ky, (24, 24, 28, 255), ('E', 'HZ', 'NKV', 'RDOS'))
    def lampe(X, Y):
        v = np.where(X < M, 0.9 + 0.22 * np.exp(-((Y - 2.5) / 0.35) ** 2), 0.78 + 0.3 * np.exp(-((Y - 2.55) / 0.3) ** 2)); o = x0 + 0.18; v = np.where((np.abs(X - o) < 0.18) & (np.abs(Y - 1.79) < 0.525), 1.75, v)
        for a, b, y0, y1, n, jour in baies: q = ((Y - y0) / (y1 - y0) * n) % 1; v = np.where((X > a) & (X < b) & (Y > y0) & (Y < y1), (1.35 if jour else 1.05) + 0.55 * q ** 2, v)      # une réglette sous chaque tablette
        return v
    fond = p.finir(lampe) * np.array((1.04, 1.0, 0.93)); T = np.asarray(im, float); a = T[..., 3:] / 255; C = lin(T[..., :3]) * a * 1.25; r = lambda t: t.reshape(256, S, 704, S, -1).mean((1, 3)); A.fond(fond * (1 - r(a)) + r(C))


ATLAS = dict(taille=(704, 640), y0=256, libres=((512, 256, 704, 640), (0, 512, 512, 640)))
SOLAIRES = {'v-gris': ((26, 28, 34), (70, 74, 84), (170, 196, 220)), 'v-brun': ((62, 32, 18), (170, 112, 66), (240, 214, 180)), 'v-vert': ((22, 46, 36), (64, 104, 80), (186, 220, 200)), 'v-bleu': ((22, 44, 92), (92, 142, 190), (206, 226, 250)), 'v-feu': ((150, 44, 60), (240, 160, 62), (255, 236, 196))}
def palette():
    """L'atlas du métier : changer une matière, une couleur ou leur ordre change tous les paquets qui s'en servent (nouvelle version du métier, adresses refaites)."""
    A = Palette('metier-' + NOM, MATIERES, COULEURS, CHAUD, **ATLAS); peindre(A); return A
def peindre(A):
    """Les images du métier et ses petits métaux, dans une palette ou dans l'atelier d'un intérieur à part."""
    P = A.palettes[A.pal] if hasattr(A, 'palettes') else A
    for n, m in METAL.items(): x, l, y, long, _ = P.mat[n]; P.mat[n] = (x, l, y, long, True); P.masque[y // 4:(y + RANG) // 4, int(x - 4) // 4:int(x + 28) // 4, 2] = round(m * 255)
    _mur(A); A.tuile('optotype', E.feuille(96, 144, (250, 248, 240), optotype) * 1.9, 0.6); A.tuile('portrait', E.feuille(96, 144, (222, 128, 92), portrait) * 1.35, 0.7); [A.tuile('plateau-%d' % k, plateau(k), 0.6) for k in (0, 1)]; A.tuile('essais', E.feuille(144, 96, (48, 34, 28), essais) * 1.5, 0.5)
    P.tuiles['plateau-2'], P.tuiles['plateau-3'] = P.tuiles['plateau-0'], P.tuiles['plateau-1']          # le comptoir et la table des bijoux en attendent quatre
    [A.tuile(n, verre(*c), 0.45) for n, c in SOLAIRES.items()]


# ---------------------------------------------------------------- les montures
def monture(A, forme, mat, verre_=None, C=(0, 0, 0), t=1.0, e=0.0042, n=12, pliees=False, k=1.05, mat_branche=None, ouvre=0.0):
    """Une paire de lunettes, face à la rue, posée sur le bas des verres et le bout des branches (z = 0). `forme` : `FORMES` ; `verre_` : un verre solaire de
    l'atlas, sinon le cercle est vide et l'on voit au travers ; `e` : la largeur du cercle ; `pliees` : les branches rabattues derrière ; `t` : l'échelle."""
    a, b, *_ = FORMES[forme]; cx = a + e + 0.0085; h = b + e; ep = 0.0036 if e > 0.0025 else 0.0022; O = np.array(C, float); mb = mat_branche or mat; long = A.mat[mat][3]
    def P(x, y, z): return O + np.array((x, y - 1.3 * x * x, z + h)) * t
    I, D = contour(forme, n), contour(forme, n, e); m = len(I)
    for s in (-1, 1):
        for i in range(m):
            j = (i + 1) % m; (u0, v0), (u1, v1), (x0, z0), (x1, z1) = I[i], I[j], D[i], D[j]; g = lambda x: s * (cx + x); q = np.array((s * (z1 - z0), 0, x0 - x1)); q = q / (np.linalg.norm(q) + 1e-9)
            if q[0] * s * (x0 + x1) + q[2] * (z0 + z1) < 0: q = -q
            pan3(A, [P(g(x0), ep, z0), P(g(x1), ep, z1), P(g(u1), ep, v1), P(g(u0), ep, v0)], mat, (q[0] * 0.5, 1, q[2] * 0.5), k)
            if q[2] > -0.1 and e > 0.0025: pan3(A, [P(g(x0), ep, z0), P(g(x1), ep, z1), P(g(x1), 0, z1), P(g(x0), 0, z0)], mat, q, k * 1.1)      # la tranche ; dessous, personne ne la voit, ni celle d'un fil de métal
        if verre_: poly(A, [P(s * (cx + u), ep * 0.55, v) for u, v in I], verre_, [((s * u / a + 1) / 2 * 0.96 + 0.02, min(1.0, max(0.0, (v / b + 1) / 2 * 0.9 + 0.02))) for u, v in I], (0, 1, 0.05))
        else: A.face([P(s * cx + x * a, ep * 0.5, z * b) for x, z in ((-0.5, 0.05), (-0.36, 0.05), (0.12, 0.72), (-0.02, 0.72))], 'c-blanc', (0, 1, 0), k=2.3)      # l'éclat d'un verre qu'on ne voit pas
        # la branche : tenon au coin du dehors, tige, bout qui descend derrière l'oreille
        X, zh = 2 * a + 2 * e + 0.0085, b * 0.42 + (FORMES[forme][3] * 0.5); w = 0.0021 if e > 0.0025 else 0.0011
        Q = [(s * X, 0.001, zh), (s * (X - 0.004), -0.088, zh - 0.004), (s * (X - 0.008), -0.132, 0.004 - h)] if not pliees else [(s * X, 0.001, zh), (s * (X - 0.012), -0.006 - 0.004 * (s > 0), zh), (-s * (X - 0.03), -0.012 - 0.004 * (s > 0), zh - 0.006)]
        if ouvre and not pliees: Q = [(x + s * ouvre * -y, y, z) for x, y, z in Q]
        for i, (p, q) in enumerate(zip(Q, Q[1:])):
            p, q = P(*p), P(*q); p[1], q[1] = O[1] + Q[i][1] * t - 1.3 * X * X * t, O[1] + Q[i + 1][1] * t - 1.3 * X * X * t; v = q - p; N = np.cross(v, (0, 0, 1)); N /= np.linalg.norm(N); H = np.cross(N, v); H /= np.linalg.norm(H); H *= math.copysign(1, H[2]); w0, w1 = w * t, w * t * 0.8; f = N * 0.0009 * t
            for g in (-1, 1): pan3(A, [p - H * w0 + f * g, q - H * w1 + f * g, q + H * w1 + f * g, p + H * w0 + f * g], mb, N * g + (0, 0, 0.35), k * 1.1)
            if e > 0.0025: pan3(A, [p + H * w0 - f, q + H * w1 - f, q + H * w1 + f, p + H * w0 + f], mb, H, k * 1.1)
    G = cx - a - e * 0.4; z0 = b * 0.22; w = e * 0.62                                  # le pont, en deux pans, et la barre d'une aviateur
    for y0, y1, W in ((z0, z0 + 0.0035, w), *(((b * 0.93, b * 0.93, 0.0011),) if forme == 'aviateur' else ())):
        G_ = G if W == w else cx - a * 0.55
        for s in (-1, 1): pan3(A, [P(s * G_, ep, y0 - W), P(0, ep, y1 - W), P(0, ep, y1 + W), P(s * G_, ep, y0 + W)], mat, (0, 1, 0.2), k); pan3(A, [P(s * G_, ep, y0 + W), P(0, ep, y1 + W), P(0, 0, y1 + W), P(s * G_, 0, y0 + W)], mat, (0, 0, 1), k)
def lunettes(*a, **o): return lambda A: monture(A, *a, **o)


# ---------------------------------------------------------------- les présentoirs, autour de (0, 0, 0) : `s` à droite, `d` vers la rue, `z` depuis leur support
NEZ = 0.03                                                                         # ce que le nez d'un support dépasse au-dessus du bas des verres
def nez(A, z, mat, y=0.0, k=None):
    """Le petit nez qui porte une monture dont le bas des verres est à `z` : un coin arrondi, sous le pont et derrière lui."""
    o = (0, y - 0.004, z + NEZ); B = [(-0.0075, y - 0.002, z), (0.0075, y - 0.002, z), (0.0075, y - 0.02, z - 0.004), (-0.0075, y - 0.02, z - 0.004)]
    for i, n in enumerate(((0, 1, 0.3), (1, 0, 0.3), (0, -1, 0.3), (-1, 0, 0.3))): pan3(A, [B[i], B[(i + 1) % 4], o], mat, n, 1.2, 0.4)
def porte(h, mat):
    """Un support à une monture : galette, tige, nez ; la monture se pose à z = `h`."""
    return lambda A: (A.tour(0, -0.012, 0, [(0.038, 0), (0.038, 0.006), (0.0, 0.009)], mat, 10), A.tour(0, -0.012, 0.006, [(0.0042, 0), (0.0042, h)], mat, 5), nez(A, h, mat))
def totem(mat, pied, rangs=4, pas=0.145):
    """Une réglette debout à `rangs` montures, 0,68 m : une planche claire plus étroite qu'une monture (les branches passent de chaque côté), ses nez de laiton ; le rang i se garnit à z = 0,1 + 0,145 i, d = 0,032."""
    def f(A):
        H = 0.1 + pas * rangs; A.bloc(-0.1, 0.1, -0.07, 0.07, 0, 0.018, pied, 'fgdha'); A.bloc(-0.043, 0.043, -0.008, 0.008, 0.018, H, mat, 'fgdha', 0.3); [A.bloc(g * 0.0465 - 0.0035, g * 0.0465 + 0.0035, -0.011, 0.011, 0.018, H + 0.004, 'dorure', 'fgdh') for g in (-1, 1)]
        for i in range(rangs): z = 0.1 + pas * i; A.bloc(-0.004, 0.004, 0.008, 0.026, z - 0.004, z + 0.006, 'dorure', 'gdhb'); nez(A, z, 'dorure', 0.032)
    return f
def gradin(mat):
    """Trois marches gainées, 0,84 m : 8, 16 et 24 cm, chacune assez profonde (17 cm) pour une monture ouverte ; bords à d = 0,255, 0,085 et -0,085."""
    def f(A):
        for i in range(3): d = 0.255 - 0.17 * i; z = 0.08 * (i + 1); A.pan(-0.42, 0.42, z - 0.08, z, d, mat, 0.45); A.plat(-0.42, 0.42, d - 0.17, d, z, mat, True, 0.45); [A.joue(g * 0.42, d - 0.17, d, 0, z, mat, g) for g in (-1, 1)]; A.pan(-0.42, 0.42, z - 0.006, z, d + 0.0015, 'dorure')
        A.pan(-0.42, 0.42, 0, 0.24, -0.255, mat, dos=True)
    return f
def tete(mat, garnir, pied='dorure'):
    """Une tête d'étalage sans traits : cou, menton, nez, crâne ; `garnir(A)` lui met ses lunettes (les yeux à z = 0,245)."""
    H = ((0.0, 0.0, 0.056, 0.06), (0.05, -0.008, 0.047, 0.05), (0.105, -0.004, 0.045, 0.052), (0.128, 0.018, 0.046, 0.066), (0.165, 0.014, 0.063, 0.082), (0.235, 0.004, 0.0735, 0.093), (0.295, -0.004, 0.071, 0.091), (0.335, -0.01, 0.054, 0.072), (0.36, -0.014, 0.024, 0.034)); n = 10
    def f(A):
        A.tour(0, 0, 0, [(0.075, 0), (0.075, 0.012), (0.05, 0.014)], pied, 14); S = [[np.array((rx * math.sin(t), y + ry * math.cos(t), z + 0.012)) for t in (2 * math.pi * (i + 0.5) / n for i in range(n))] for z, y, rx, ry in H]
        for a, b in zip(S, S[1:]):
            for i in range(n): j = (i + 1) % n; N = lambda q: (math.sin(q), math.cos(q), 0.15); t0, t1 = 2 * math.pi * (i + 0.5) / n, 2 * math.pi * (i + 1.5) / n; A.face([a[i], a[j], b[j], b[i]], mat, N((t0 + t1) / 2), normales=[N(t0), N(t1), N(t1), N(t0)])
        [A.face([S[-1][0], S[-1][i], S[-1][i + 1]], mat, (0, 0, 1), u=[0, 0.01, 0.02] if A.mat[mat][3] else None) for i in range(1, n - 1)]
        o, h, l = np.array((0, 0.118, 0.205)), np.array((0, 0.094, 0.258)), 0.0135                       # le nez
        for g in (-1, 1): q = np.array((g * l, 0.09, 0.2)); A.face([o, q, h], mat, (g, 0.6, 0.2), u=[0, 0.01, 0.02] if A.mat[mat][3] else None); A.face([o, q, (0, 0.088, 0.196)], mat, (0, 0.3, -1), u=[0, 0.01, 0.02] if A.mat[mat][3] else None)
        garnir(A)
    return f
def coiffe(forme, mat, v, t=1.12): return lambda A: monture(A, forme, mat, v, C=(0, 0.103, 0.245 - (FORMES[forme][1] + 0.0045) * t), t=t, e=0.0052 if mat[2:] not in ('or', 'argent') else 0.0023, ouvre=0.05, k=0.8 if mat == 'c-noir' else 1.05)
def etui(A, s, d, z, mat, l=0.16, p=0.066, h=0.042):
    """Un étui fermé, bombé, sa ligne de fermeture et son bouton."""
    A.moulure(s - l / 2, s + l / 2, [(d + p / 2, z), (d + p / 2, z + h * 0.72), (d + p * 0.26, z + h), (d - p * 0.26, z + h), (d - p / 2, z + h * 0.72), (d - p / 2, z)], mat); A.pan(s - l / 2, s + l / 2, z + h * 0.48, z + h * 0.52, d + p / 2 + 0.0008, 'c-noir'); A.bloc(s - 0.007, s + 0.007, d + p / 2, d + p / 2 + 0.003, z + h * 0.36, z + h * 0.62, 'dorure', 'fgdh')
    for g in (-1, 1): x = s + g * l / 2; A.face([(x, d - p / 2, z), (x, d + p / 2, z), (x, d + p / 2, z + h * 0.72), (x, d - p / 2, z + h * 0.72)], mat, (g, 0, 0)); A.face([(x, d - p / 2, z + h * 0.72), (x, d + p / 2, z + h * 0.72), (x, d + p * 0.26, z + h), (x, d - p * 0.26, z + h)], mat, (g, 0, 0))
def etuis(*mats): return lambda A: [etui(A, (0.012, -0.01, 0.004)[i % 3], (0.0, 0.006, -0.004)[i % 3], 0.042 * i, m) for i, m in enumerate(mats)]
def etui_ouvert(mat, forme, m, v=None):
    """Un étui ouvert, son couvercle relevé derrière, la monture repliée sur le velours."""
    def f(A):
        l, p, h = 0.17, 0.075, 0.026; A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h, mat, 'fgda'); A.plat(-l / 2 + 0.005, l / 2 - 0.005, -p / 2 + 0.005, p / 2 - 0.005, h - 0.012, 'suede', k=1.2); b = 0.005; y = -p / 2
        for q in ((-l / 2, l / 2, p / 2 - b, p / 2), (-l / 2, l / 2, -p / 2, -p / 2 + b), (-l / 2, -l / 2 + b, -p / 2 + b, p / 2 - b), (l / 2 - b, l / 2, -p / 2 + b, p / 2 - b)): A.plat(*q, h, mat)
        A.pan(-l / 2 + b, l / 2 - b, h - 0.012, h, -p / 2 + b, 'suede', k=0.9); [A.joue(g * (l / 2 - b), -p / 2 + b, p / 2 - b, h - 0.012, h, 'suede', -g, k=0.8) for g in (-1, 1)]
        T = lambda x, z, e=0.0: (x, y - 0.35 * z - e, h + z); A.face([T(-l / 2, 0), T(l / 2, 0), T(l / 2, p), T(-l / 2, p)], 'suede', (0, 1, 0.35), k=1.35); A.face([T(-l / 2, 0, 0.012), T(l / 2, 0, 0.012), T(l / 2, p, 0.012), T(-l / 2, p, 0.012)], mat, (0, -1, -0.35)); A.face([T(-l / 2, p), T(l / 2, p), T(l / 2, p, 0.012), T(-l / 2, p, 0.012)], mat, (0, 0, 1)); [A.face([T(g * l / 2, 0), T(g * l / 2, p), T(g * l / 2, p, 0.012), T(g * l / 2, 0, 0.012)], mat, (g, 0, 0)) for g in (-1, 1)]
        monture(A, forme, m, v, C=(0, 0.004, h - 0.012), pliees=True)
    return f
def caisson_lumineux(A):
    """L'échelle de lecture rétroéclairée, 0,36 × 0,54 m, dans son cadre ; `d` = 0 : son dos."""
    A.bloc(-0.19, 0.19, 0, 0.045, 0, 0.57, 'acajou', 'fgdhba'); A.face([(-0.175, 0.047, 0.015), (0.175, 0.047, 0.015), (0.175, 0.047, 0.555), (-0.175, 0.047, 0.555)], ('optotype', (0, 0, 1, 1)), (0, 1, 0))
def echelle(A):
    """La même sur un pied de laiton, à poser dans une vitrine : 0,84 m."""
    A.tour(0, 0, 0, [(0.12, 0), (0.12, 0.012), (0.02, 0.022), (0.009, 0.03), (0.009, 0.27)], 'dorure', 12)
    with haussee(A, 0, -0.022, 0.27): caisson_lumineux(A)
class haussee:
    """Décale ce qu'on bâtit dedans, dans une pièce."""
    def __init__(self, A, s, d, z): self.A, self.v = A, np.array((s, d, z), float)
    def __enter__(self): self.n = len(self.A.F)
    def __exit__(self, *_):
        A = self.A; v = A.tourner(self.v[None])[0] if A.pose is not None else self.v
        for i in range(self.n, len(A.F)): P, *r = A.F[i]; A.F[i] = (np.asarray(P) + v, *r)
def affiche(A):
    """Le portrait aux grandes solaires, 0,5 × 0,75 m, cadre de laiton ; `d` = 0 : le mur, ou le pied d'un chevalet."""
    A.bloc(-0.26, 0.26, 0, 0.02, 0, 0.77, 'dorure', 'fgdhba'); A.face([(-0.25, 0.0215, 0.01), (0.25, 0.0215, 0.01), (0.25, 0.0215, 0.76), (-0.25, 0.0215, 0.76)], ('portrait', (0, 0, 1, 1)), (0, 1, 0))
def affiche_table(A):
    """La même en petit, 0,28 × 0,42 m, penchée sur sa béquille, à poser sur un étal."""
    l, h, y = 0.14, 0.42, -0.07; T = lambda x, z, e=0.0: (x, y * z / h + e, z + 0.004)
    A.face([T(-l, 0), T(l, 0), T(l, h), T(-l, h)], ('portrait', (0, 0, 1, 1)), (0, 1, 0.17)); A.face([T(-l, 0, -0.012), T(l, 0, -0.012), T(l, h, -0.012), T(-l, h, -0.012)], 'acajou', (0, -1, 0)); A.face([T(-l, h), T(l, h), T(l, h, -0.012), T(-l, h, -0.012)], 'dorure', (0, 0, 1))
    for g in (-1, 1): A.face([T(g * l, 0), T(g * l, h), T(g * l, h, -0.012), T(g * l, 0, -0.012)], 'dorure', (g, 0, 0)); A.face([T(g * l, 0, 0.001), T(g * (l - 0.008), 0, 0.001), T(g * (l - 0.008), h, 0.001), T(g * l, h, 0.001)], 'dorure', (0, 1, 0.17))
    A.face([T(-l, 0, 0.001), T(l, 0, 0.001), T(l, 0.008, 0.001), T(-l, 0.008, 0.001)], 'dorure', (0, 1, 0.17)); A.face([T(-l, h - 0.008, 0.001), T(l, h - 0.008, 0.001), T(l, h, 0.001), T(-l, h, 0.001)], 'dorure', (0, 1, 0.17)); tube(A, [T(0, 0.3, -0.012), (0, -0.2, 0.004)], 0.004, 'dorure', 4)
def boite_essais(A):
    """La boîte des verres d'essai ouverte : quatre rangs de petits verres cerclés, couvercle de velours relevé."""
    l, p, h = 0.36, 0.24, 0.05; A.bloc(-l / 2, l / 2, -p / 2, p / 2, 0, h, 'acajou', 'fgda'); b = 0.01
    for q in ((-l / 2, l / 2, p / 2 - b, p / 2), (-l / 2, l / 2, -p / 2, -p / 2 + b), (-l / 2, -l / 2 + b, -p / 2 + b, p / 2 - b), (l / 2 - b, l / 2, -p / 2 + b, p / 2 - b)): A.plat(*q, h, 'acajou')
    z = h - 0.004; A.face([(-l / 2 + b, p / 2 - b, z), (l / 2 - b, p / 2 - b, z), (l / 2 - b, -p / 2 + b, z), (-l / 2 + b, -p / 2 + b, z)], ('essais', (0, 0, 1, 1)), (0, 0, 1)); T = lambda x, v, e=0.0: (x, -p / 2 - 0.3 * v - e, h + v); y = 0.17
    A.face([T(-l / 2, 0), T(l / 2, 0), T(l / 2, y), T(-l / 2, y)], 'acajou', (0, 1, 0.3)); A.face([T(-l / 2 + b, b, -0.001), T(l / 2 - b, b, -0.001), T(l / 2 - b, y - b, -0.001), T(-l / 2 + b, y - b, -0.001)], 'velours', (0, 1, 0.3), k=1.6); A.face([T(-l / 2, 0, 0.016), T(l / 2, 0, 0.016), T(l / 2, y, 0.016), T(-l / 2, y, 0.016)], 'acajou', (0, -1, 0)); A.face([T(-l / 2, y), T(l / 2, y), T(l / 2, y, 0.016), T(-l / 2, y, 0.016)], 'acajou', (0, 0, 1))
    [A.face([T(g * l / 2, 0), T(g * l / 2, y), T(g * l / 2, y, 0.016), T(g * l / 2, 0, 0.016)], 'acajou', (g, 0, 0)) for g in (-1, 1)]; A.bloc(-0.015, 0.015, p / 2, p / 2 + 0.004, h - 0.022, h - 0.004, 'dorure', 'fgdhb')
def geante(forme, mat, v=None):
    """L'enseigne du dedans : une monture géante, 0,8 m, pendue à deux fils ; posée à z = 2,05, ses fils finissent au plafond de 2,95."""
    def f(A):
        a, b, *_ = FORMES[forme]; t = 5.6; monture(A, forme, mat, v, t=t, e=0.0062, n=20, pliees=True, k=1.2)
        for g in (-1, 1): tube(A, [(g * (a + 0.0147) * t, 0.004, (2 * b + 0.011) * t), (g * (a + 0.0147) * t, 0.004, HAUT - 2.05)], 0.003, 'c-noir', 3)
    return f


# ---------------------------------------------------------------- le mobilier
def table(A):
    """La table de vente claire, 1,3 × 0,65 m : plateau de chêne, pieds d'acier en A, sous-main de feutre."""
    h = 0.75; A.bloc(-0.65, 0.65, -0.325, 0.325, h - 0.035, h, 'chene', 'fgdahb', 0.65); A.plat(-0.3, 0.3, -0.05, 0.26, h + 0.002, 'velours')
    for g in (-1, 1): [tube(A, [(g * 0.56, y * 0.28, 0), (g * 0.52, y * 0.2, h - 0.035)], 0.014, 'c-noir', 5, k=1.3, dur=0.4) for y in (-1, 1)]
def chaise(mat, pied):
    """Une chaise coque : assise galbée, dossier enveloppant ouvert en bas, quatre pieds fuselés ; le dossier est vers la rue (`d` > 0)."""
    def f(A):
        z = 0.45; [tube(A, [(x * 1.25, y * 1.2, 0), (x, y, z - 0.03)], 0.012, pied, 4, k=1.1, dur=0.3) for x in (-0.16, 0.16) for y in (-0.15, 0.15)]; A.tour(0, 0, z - 0.035, [(0.19, 0), (0.225, 0.028), (0.2, 0.058), (0.0, 0.052)], mat, 13)
        n = 7; T = [0.15 * math.pi + 0.7 * math.pi * i / n for i in range(n + 1)]; P = lambda t, r, h: ((r + 0.1 * (h - z)) * math.cos(t), (r + 0.1 * (h - z)) * math.sin(t), h); H = lambda t: z + 0.2 + 0.18 * math.sin((t - T[0]) / (T[-1] - T[0]) * math.pi) ** 0.6; B = lambda t: z + 0.1
        for a, b in zip(T, T[1:]):
            for r, g in ((0.228, 1), (0.208, -1)): N = lambda t: (g * math.cos(t), g * math.sin(t), 0.1); A.face([P(a, r, B(a)), P(b, r, B(b)), P(b, r, H(b)), P(a, r, H(a))], mat, N((a + b) / 2), normales=[N(a), N(b), N(b), N(a)])
            A.face([P(a, 0.228, H(a)), P(b, 0.228, H(b)), P(b, 0.208, H(b)), P(a, 0.208, H(a))], mat, (0, 0, 1)); A.face([P(a, 0.228, B(a)), P(b, 0.228, B(b)), P(b, 0.208, B(b)), P(a, 0.208, B(a))], mat, (0, 0, -1))
        for t, g in ((T[0], 1), (T[-1], -1)): A.face([P(t, 0.228, B(t)), P(t, 0.208, B(t)), P(t, 0.208, H(t)), P(t, 0.228, H(t))], mat, (g, -0.4, 0))
        [tube(A, [(0.19 * math.cos(t), 0.19 * math.sin(t), z), P(t, 0.216, z + 0.13)], 0.009, pied, 3, k=1.0, dur=0.3) for t in (0.3 * math.pi, 0.7 * math.pi)]
    return f
def plante(A):
    """Une plante à longues feuilles dans un pot clair, 0,55 m."""
    R = random.Random(4); A.tour(0, 0, 0, [(0.065, 0), (0.09, 0.15), (0.082, 0.15), (0.078, 0.125), (0, 0.125)], 'c-blanc', 12)
    for i in range(11):
        a = 2.4 * i; h, l = R.uniform(0.2, 0.42), R.uniform(0.09, 0.2); c, q = math.cos(a), math.sin(a); w = R.uniform(0.018, 0.028); V = [(0.02 * c, 0.02 * q, 0.12), (l * 0.45 * c, l * 0.45 * q, 0.12 + h * 0.75), (l * c, l * q, 0.12 + h)]; M = V[1]; g, d_ = (M[0] - w * q, M[1] + w * c, M[2]), (M[0] + w * q, M[1] - w * c, M[2])
        for F, k in (([V[0], g, V[2]], 1.5), ([V[0], d_, V[2]], 0.95)): [A.face(F, 'c-feuille', n, k=k * R.uniform(0.8, 1.15)) for n in ((c, q, 0.6), (-c, -q, -0.6))]


PIECES = {
    # de vue : le cercle est vide
    'vue-ronde-or': lunettes('ronde', 'c-or', e=0.0023, k=1.3), 'vue-ronde-ecaille': lunettes('ronde', 'ecaille', k=1.15), 'vue-panto-miel': lunettes('panto', 'c-miel'), 'vue-carree-noire': lunettes('carree', 'c-noir', k=0.8), 'vue-papillon-rouge': lunettes('papillon', 'c-rouge', e=0.0046), 'vue-fine-bleue': lunettes('fine', 'c-bleu'),
    'vue-hexa-argent': lunettes('hexa', 'c-argent', e=0.0023, k=1.3), 'vue-large-cristal': lunettes('large', 'c-cristal', e=0.0046), 'vue-panto-verte': lunettes('panto', 'c-vert', k=1.2),
    # solaires
    'sol-aviateur-or': lunettes('aviateur', 'c-or', 'v-vert', e=0.0021, k=1.3), 'sol-aviateur-feu': lunettes('aviateur', 'c-argent', 'v-feu', e=0.0021, k=1.3), 'sol-carree-noire': lunettes('carree', 'c-noir', 'v-gris', e=0.0054, k=0.8), 'sol-papillon-ecaille': lunettes('papillon', 'ecaille', 'v-brun', e=0.0054, k=1.15), 'sol-ronde-bleue': lunettes('ronde', 'c-or', 'v-bleu', e=0.0023, k=1.3),
    'sol-large-rouge': lunettes('large', 'c-rouge', 'v-brun', e=0.0052), 'sol-large-blanche': lunettes('large', 'c-blanc', 'v-gris', e=0.0054, k=1.05),
    'porte-bas': porte(0.07, 'dorure'), 'porte-moyen': porte(0.14, 'dorure'), 'porte-haut': porte(0.22, 'dorure'), 'totem-clair': totem('laque', 'chene'), 'totem-bois': totem('suede', 'acajou'),
    'tete-claire': tete('c-blanc', coiffe('large', 'c-noir', 'v-gris')), 'tete-corail': tete('c-corail', coiffe('papillon', 'c-blanc', 'v-brun')), 'tete-bleue': tete('velours', coiffe('aviateur', 'c-or', 'v-feu')), 'tete-ivoire': tete('c-ivoire', coiffe('panto', 'ecaille', None)),
    'etuis-1': etuis('c-corail', 'c-ivoire', 'velours'), 'etuis-2': etuis('acajou', 'c-vert'), 'etui-ouvert-1': etui_ouvert('c-rouge', 'papillon', 'ecaille', 'v-brun'), 'etui-ouvert-2': etui_ouvert('velours', 'ronde', 'c-or'),
    'echelle': echelle, 'echelle-murale': caisson_lumineux, 'affiche': affiche, 'affiche-table': affiche_table, 'boite-essais': boite_essais, 'geante-ecaille': geante('panto', 'ecaille'), 'geante-corail': geante('large', 'c-corail'),
    'socle-1': socle(0.3, 0.24, 0.1, 'c-blanc', 'chene'), 'socle-2': socle(0.26, 0.24, 0.22, 'c-corail', 'chene'), 'socle-3': socle(0.24, 0.24, 0.36, 'c-blanc', 'chene'), 'socle-bois-1': socle(0.3, 0.24, 0.1, 'acajou'), 'socle-bois-2': socle(0.26, 0.24, 0.24, 'acajou'),
    'gradin-clair': gradin('suede'), 'gradin-velours': gradin('velours'), 'table': table, 'chaise-corail': chaise('c-corail', 'chene'), 'chaise-bleue': chaise('velours', 'acajou'), 'bureau': bureau, 'fauteuil': fauteuil, 'miroir': miroir, 'orchidee': orchidee, 'plante': plante,
    'rampe': rampe, 'suspension': suspension, 'applique': applique}
MURALES = ('echelle-murale', 'affiche', 'applique')
PIECES.update({n + '-soleil': retourne(PIECES[n]) for n in MURALES})


# ---------------------------------------------------------------- garnir
def portee(nom, taille, s, d, z, a=0): return [('porte-' + taille, s, d, z, a), (nom, s, d, z + {'bas': 0.07, 'moyen': 0.14, 'haut': 0.22}[taille], a)]
def totem_garni(genre, s, d, z, noms, a=0): c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); return [('totem-' + genre, s, d, z, a), *[(n, s - 0.032 * q, d + 0.032 * c, z + 0.1 + 0.145 * i, a) for i, n in enumerate(noms) if n]]
def rangee(noms, s, pas, d, z, jeu=5): return [(n, s + pas * i, d, z, jeu * ((3 * i) % 5 - 2)) for i, n in enumerate(noms)]
VUE, SOLEIL = [n for n in PIECES if n.startswith('vue-')], [n for n in PIECES if n.startswith('sol-')]


# la boutique modèle, 8,4 m : toutes les pièces y sont, c'est là que leur lumière est cuite
SIEGES = {'chaise-corail': (0, -1), 'chaise-bleue': (0, -1), 'fauteuil': (0, -1)}  # la sonde : de quel côté on s'y assoit, à 0° ; None : sans dossier
EN_LAIR = ('rampe', 'vue-', 'sol-')  # la sonde : le rail tient au linteau, les lunettes à leur support, trop fin pour elle
MODELE = [
    ('gradin-clair', 0.7, -0.42, ETAL), ('gradin-velours', 1.65, -0.42, ETAL), *rangee(VUE[:4], 0.42, 0.19, -0.175, ETAL + 0.08), *rangee(VUE[4:8], 1.37, 0.19, -0.175, ETAL + 0.08), *rangee(SOLEIL[:4], 0.42, 0.19, -0.515, ETAL + 0.24), *rangee(SOLEIL[4:], 1.45, 0.2, -0.515, ETAL + 0.24), (VUE[8], 2.0, -0.515, ETAL + 0.24),
    *[('porte-' + n, 2.3 + 0.2 * i, -0.3, ETAL) for i, n in enumerate(('bas', 'moyen', 'haut'))], ('totem-clair', 3.0, -0.4, ETAL), ('totem-bois', 3.3, -0.4, ETAL), ('socle-1', 3.7, -0.4, ETAL), ('socle-2', 4.05, -0.4, ETAL), ('socle-3', 4.4, -0.4, ETAL), ('socle-bois-1', 4.75, -0.4, ETAL), ('socle-bois-2', 5.1, -0.4, ETAL),
    ('tete-claire', 3.7, -0.4, ETAL + 0.1), ('tete-corail', 4.4, -0.4, ETAL + 0.36), ('tete-ivoire', 4.75, -0.4, ETAL + 0.1), ('tete-bleue', 5.1, -0.4, ETAL + 0.24), ('etuis-1', 7.1, -0.25, ETAL), ('etuis-2', 7.35, -0.25, ETAL), ('etui-ouvert-1', 7.6, -0.25, ETAL), ('etui-ouvert-2', 7.85, -0.25, ETAL),
    ('echelle', 7.2, -0.55, ETAL), ('affiche-table', 7.6, -0.5, ETAL), ('boite-essais', 7.98, -0.52, ETAL), ('geante-ecaille', 1.2, -0.35, 2.05), ('geante-corail', 4.2, -0.35, 2.05), ('rampe', 2.6, -0.3, 2.5), ('suspension', 4.4, -1.5, 2.1), ('table', 1.5, -1.8, SOL), ('chaise-corail', 1.2, -1.15, SOL), ('chaise-bleue', 1.8, -1.15, SOL), ('bureau', 6.7, -2.0, SOL), ('fauteuil', 6.7, -1.35, SOL),
    ('miroir', 1.9, -1.9, SOL + 0.75), ('orchidee', 5.2, -1.95, COMPTOIR), ('plante', 4.0, -1.95, COMPTOIR), ('echelle-murale', 6.0, FOND, 1.4), ('affiche', 6.8, FOND, 1.3), ('applique', 7.5, FOND, 1.9), *[(n + '-soleil', s, FOND, z, 180) for n, s, z in (('echelle-murale', 6.0, 1.4), ('affiche', 6.8, 1.3), ('applique', 7.5, 1.9))]]


# ---------------------------------------------------------------- l'adresse
def salle(A, etals=(), comptoirs=(), dossiers=(), style='clair', depart=0.0, meuble=True, prof=PROF, haut=HAUT):
    """La pièce à ses vraies cotes, dans l'un des deux `STYLES`. `etals` [(s0, s1)] : les tables de vitrine, dessus à `ETAL` ; `dossiers` [(s0, s1, z)] : un écran
    tendu derrière un étal ; `comptoirs` [(s0, s1)] : vitrines-comptoirs garnies, dessus à `COMPTOIR`. Le mur peint fait le tour, à l'échelle, lu depuis `depart`
    dans la part du style, repris du début au bout (jamais à l'envers : il porte des lettres) ; au fond, sous `MEUBLE`, ses tiroirs avancent de 32 cm (`meuble`) : on y pose des têtes, une plante, un miroir."""
    S = STYLES[style]; s0, s1 = 0.06, A.L - 0.06; m0, m1 = S['mur']
    if haut > HAUT + 1e-9: raise SystemExit('%s : plafond à %.2f m, le mur peint finit à %.2f' % (A.cle, haut, HAUT))
    with A.dedans():
        n = round((prof - 0.07) / 0.4)
        for i in range(n): a, b = -prof + (prof - 0.07) * i / n, -prof + (prof - 0.07) * (i + 1) / n; A.part = 'sol%d' % i; A.plat(s0, s1, a, b, SOL, S['sol'], True, 1.6)
        A.part = 'piece'; A.plat(s0, s1, -prof, -0.07, haut, 'c-blanc', False, 1.1); A.pan(s0, s1, 2.62, haut, -0.08, 'c-blanc', 1.5, dos=True); A.moulure(s0, s1, [(-prof, haut - 0.09), (-prof + 0.05, haut - 0.05), (-prof + 0.05, haut)], S['haut'], fin=2.0)
        def pose(run, l, place, n, za=SOL, zb=haut):
            """Le mur peint sur `l` m, de `za` à `zb`, à partir du point `run` du tour de la pièce."""
            x, w = 0.0, m1 - m0
            while x < l - 1e-6:
                v = (run + x + 1e-9) % w; q = min(w - v, l - x); a, b = v, v + q; P, Q = place(x), place(x + q); A.face([(*P, za), (*Q, za), (*Q, zb), (*P, zb)], ('fond', ((m0 + a) / MUR, (za - SOL) / HAUTEUR, (m0 + b) / MUR, (zb - SOL) / HAUTEUR)), n); x += q
        r = depart + 4 * (m1 - m0); c = prof - 0.07; av = 0.32 if meuble else 0.0; pose(r, s1 - s0, lambda x: (s0 + x, -prof), (0, 1, 0), MEUBLE if meuble else SOL)
        if meuble: pose(r, s1 - s0, lambda x: (s0 + x, -prof + av), (0, 1, 0), SOL, MEUBLE - 0.03); A.moulure(s0, s1, [(-prof + av - 0.01, MEUBLE - 0.03), (-prof + av + 0.02, MEUBLE - 0.03), (-prof + av + 0.02, MEUBLE), (-prof, MEUBLE)], S['bas'], fin=1.6)
        pose(r - c, c, lambda x: (s0, -0.07 - x), (1, 0, 0)); pose(r + s1 - s0, c, lambda x: (s1, -prof + x), (-1, 0, 0))
        for a, b in etals: etal(A, a, b, S)
        for a, b, z in dossiers: dossier(A, a, b, z, S)
        for i, (a, b) in enumerate(comptoirs): comptoir(A, a, b, S, i)
def poser(A, liste):
    for nom, *pose in liste:
        with A.dedans(nom, (*pose, 0)[:4]): PIECES[nom](A)
SALLE = dict(etals=((0.2, 5.44), (6.95, 8.2)), comptoirs=((3.2, 5.6),))


def modele():
    """La boutique modèle, pièces posées et lumière cuite : une devanture ordinaire (soubassement, montants, porte, bandeau, banne) y cache le ciel comme ailleurs."""
    A = Atelier(NOM, (0, 0), (L, 0), {}, {}, LAMPES, AMBIANCE, metier=palette()); salle(A, **SALLE); poser(A, MODELE)
    with A.dedans():
        for a, b in ((0.2, 5.45), (6.95, 8.2)): A.bloc(a, b, -0.07, 0.08, SOL, 0.6, 'acajou', 'fah'); A.bloc(a, b, -0.07, 0.05, 2.59, 2.66, 'acajou', 'fab')
        for a, b in ((0.0, 0.2), (2.79, 2.86), (5.44, 5.64), (6.76, 6.95), (8.2, 8.4)): A.bloc(a, b, -0.07, 0.1, SOL, 2.66, 'acajou', 'fagd')
        A.bloc(0, L, 0, 0.14, 2.66, 3.45, 'acajou', 'fbh')
    A.cuire(PROF, HAUT); return A


# T776 : les boutiques de démonstration du banc (banc_metier.py) ; `modele()` ne les lit pas, le paquet n'en dépend pas
DEMOS = {
    # le lunetier de quartier : noyer, tiroirs, l'échelle de lecture, une monture d'écaille géante
    'etroite': dict(largeur=4.6, porte=(3.3, 4.4), salle=dict(style='lunetier', etals=((0.2, 3.12),), depart=1.9), pieces=[
        ('geante-ecaille', 1.0, -0.3, 2.05), ('echelle', 0.45, -0.59, ETAL), ('boite-essais', 0.5, -0.24, ETAL, 5),
        ('gradin-velours', 1.42, -0.42, ETAL), *rangee(('vue-ronde-or', 'sol-papillon-ecaille', 'vue-panto-miel', 'sol-aviateur-or'), 1.12, 0.2, -0.175, ETAL + 0.08), *rangee(('vue-ronde-ecaille', 'vue-carree-noire', 'vue-papillon-rouge'), 1.16, 0.25, -0.345, ETAL + 0.16), *rangee(('sol-ronde-bleue', 'vue-panto-verte', 'sol-large-rouge'), 1.2, 0.22, -0.515, ETAL + 0.24),
        ('socle-bois-2', 2.08, -0.52, ETAL), ('tete-ivoire', 2.08, -0.52, ETAL + 0.24, -8), ('etui-ouvert-2', 2.12, -0.22, ETAL, -8), *portee('vue-hexa-argent', 'moyen', 2.36, -0.36, ETAL, 4), *portee('sol-carree-noire', 'bas', 2.52, -0.22, ETAL, -4), *totem_garni('bois', 2.76, -0.5, ETAL, ('vue-fine-bleue', 'sol-aviateur-feu', 'vue-ronde-or', 'sol-papillon-ecaille'), -6), ('etuis-2', 2.93, -0.24, ETAL, 12),
        ('rampe', 2.3, -0.28, 2.5), ('bureau', 1.9, -2.05, SOL), ('fauteuil', 1.75, -1.42, SOL, 14), ('miroir', 2.25, -2.1, SOL + 0.773, 8), ('suspension', 1.9, -2.0, 2.1), ('tete-bleue', 3.9, -2.83, MEUBLE)]),
    # l'opticien clair : rayons rétroéclairés, socles blancs et corail, tables de vente
    'large': dict(largeur=10.6, porte=(4.6, 5.9), salle=dict(style='clair', etals=((0.2, 4.45), (6.05, 10.4)), comptoirs=((7.0, 9.4),), depart=0.0),
        lampes=[(s, -0.3, 2.55, 1.0) for s in (0.7, 1.7, 2.7, 3.7, 6.6, 7.7, 8.8, 9.9)] + [(s, -1.5, 2.5, 1.0) for s in (1.4, 3.3, 5.3, 7.2, 9.2)] + [(s, -2.4, 2.75, 0.8) for s in (0.9, 2.9, 4.9, 6.9, 8.9)], pieces=[
        ('socle-3', 0.5, -0.5, ETAL), ('tete-corail', 0.5, -0.5, ETAL + 0.36, 8), ('socle-1', 0.95, -0.36, ETAL), ('vue-panto-miel', 0.95, -0.32, ETAL + 0.1, -6), *totem_garni('clair', 1.5, -0.45, ETAL, ('vue-carree-noire', 'vue-papillon-rouge', 'sol-large-blanche', 'vue-panto-verte')),
        ('affiche-table', 2.05, -0.5, ETAL, 5), ('etuis-1', 2.1, -0.22, ETAL, -8), ('socle-2', 2.65, -0.45, ETAL), ('sol-carree-noire', 2.65, -0.38, ETAL + 0.22, 6), *portee('vue-large-cristal', 'moyen', 3.05, -0.36, ETAL, 5), *portee('vue-ronde-or', 'bas', 3.28, -0.24, ETAL, -6), ('plante', 4.0, -0.45, ETAL),
        ('geante-corail', 7.0, -0.32, 2.05), ('gradin-clair', 6.75, -0.42, ETAL), *rangee(('vue-ronde-or', 'sol-aviateur-or', 'vue-papillon-rouge'), 6.5, 0.24, -0.175, ETAL + 0.08), *rangee(('sol-aviateur-feu', 'vue-fine-bleue'), 6.6, 0.3, -0.515, ETAL + 0.24),
        ('etui-ouvert-1', 7.6, -0.3, ETAL, -6), *totem_garni('clair', 8.15, -0.45, ETAL, ('sol-carree-noire', 'vue-large-cristal', 'sol-ronde-bleue', 'vue-hexa-argent'), -5), ('socle-2', 8.85, -0.5, ETAL), ('sol-large-rouge', 8.85, -0.44, ETAL + 0.22, -8), ('socle-1', 9.5, -0.36, ETAL), ('sol-papillon-ecaille', 9.5, -0.3, ETAL + 0.1, -5), ('affiche-table', 10.0, -0.5, ETAL, -8),
        ('table', 2.3, -1.85, SOL), ('chaise-corail', 2.6, -1.25, SOL, -12), ('miroir', 2.05, -1.95, SOL + 0.75, 6)]),
}
