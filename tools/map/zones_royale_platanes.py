"""Platanes de la rue Royale et de la place de la Madeleine (T284, docs/domaines/zones.md).

Un platane d'alignement n'est pas le marronnier taillé de la place : un fût nu et pâle jusqu'à 5 ou 6 m, des charpentières
qui montent, un houppier haut, irrégulier, que le ciel et le soleil traversent. Il est fait de deux choses :
- le bois, un modèle du paquet copié par instances sur le matériau du bois de la place (`bois-arbre` : écorce tachée par pixel,
  effacement devant la caméra, vent), en trois niveaux par la distance ; l'écorce pâle en plaques est dans les sommets ;
- le houppier, des cartes de feuilles découpées cuites dans des maillages ordinaires du matériau ajouré de la place (`ajoure`,
  non éclairé, alpha testé : la lumière est dans les sommets), qui lisent une petite feuille de deux touffes peinte ici.
Le semis de feuilles est celui du jardin (`zones_tuileries_feuil.py`), importé tel quel.

Écorce (T302, B636) : le bois de la place lit une tuile de sillons (`uEcorce`), qui n'est pas l'écorce d'un platane. Le paquet
en apporte une autre, tirée d'une photo : Poly Haven, « Bark Platanus » (https://polyhaven.com/a/bark_platanus), auteur
Dimitrios Savva, licence CC0 1.0 (https://polyhaven.com/license), publiée le 5 décembre 2024, relevée le 25 décembre 2026.
Fichiers lus : bark_platanus_diff_1k.jpg et bark_platanus_disp_1k.jpg (1,5 m × 1,5 m), téléchargés dans tools/map/data/
(jamais versé au dépôt, CLAUDE.md § 3). Ni couleur ni lumière de la photo : l'écart de clarté des plaques, 128 = neutre.
"""
import io, math, os, urllib.request
import numpy as np
from PIL import Image
from zones_outils import Maille, VERS_SOLEIL
from zones_tuileries_feuil import _feuilles, bruit

L_AT, H_AT, CASE = 512, 256, 256                 # feuille de deux touffes carrées côte à côte
# ce que le shader du bois de la place fait d'un sommet (decor/feuillage.ts, `BOIS`, `BAS`) : entre la fourche et la cime du
# modèle, la hauteur est ramenée vers le dessous de la couronne de la place ; au-dessus, décalée d'autant
FOURCHE, CIME, ENTRE, BAS = 3.0, 5.9, 0.45, 4.5
NIVEAUX = [['platane-moyen', 11], ['platane-loin', 32]]   # modèle pris à partir de telle distance (m) du joueur (zones/inst.ts)
ECORCE = ((0.74, 0.68, 0.5), (0.12, 0.13, 0.075), (0.42, 0.3, 0.15))   # crème, olive, fauve (linéaire)
# le fût et ses charpentières, à l'échelle 1 dans le repère de la simulation (x, y, hauteur réelle une fois le shader passé)
FUT = ((0.0, 0.4, 0.0, 0.0), (0.22, 0.3, 0.0, 0.0), (0.9, 0.262, 0.03, 0.0), (1.6, 0.25, 0.1, 0.02), (2.4, 0.238, 0.17, 0.07), (3.2, 0.23, 0.17, 0.13), (4.0, 0.236, 0.12, 0.16))
# quatre charpentières coudées depuis la fourche (4 m, comme sur les photos de la place) : points de passage, rayon au départ
_F = (0.12, 0.16, 3.9)
CHARP = ((_F, (0.9, 0.5, 6.2), (1.3, 0.5, 8.8), (2.0, 0.8, 11.4), 0.15), (_F, (-0.6, 0.8, 6.5), (-1.2, 1.4, 9.2), (-1.3, 1.9, 12.3), 0.14),
         (_F, (-0.2, -0.7, 6.0), (-0.7, -1.6, 8.4), (-0.5, -2.2, 10.7), 0.13), (_F, (0.35, 0.1, 6.8), (0.1, -0.25, 10.5), (0.3, -0.2, 14.2), 0.14))


def atlas(qualite=60):
    """Deux touffes de feuilles de platane, RVBA en WebP (rang 0 de l'image à v = 0) : des lobes pleins, des trous de ciel,
    un bord déchiqueté ; du vert sombre du fond au jaune-vert des feuilles de devant."""
    r = np.random.RandomState(284); b = bruit(L_AT, H_AT, 14, 7, 5); b2 = bruit(L_AT, H_AT, 30, 15, 6)
    def lobe(k):
        if not k: return (CASE * (0.5 + 0.08 * (r.rand() - 0.5)), CASE * (0.5 + 0.08 * (r.rand() - 0.5)), CASE * 0.3)
        a, d = 0.785 * k + 0.5 * r.rand(), CASE * (0.2 + 0.1 * r.rand()); return (CASE / 2 + d * math.cos(a), CASE / 2 + d * math.sin(a), CASE * (0.15 + 0.1 * r.rand()))
    lobes = [[lobe(k) for k in range(9)] for _ in range(2)]
    def masse(x, y):
        c = min(1, int(x) // CASE); u = x - c * CASE
        if min(u, CASE - u, y, H_AT - y) < 9: return 0.0
        return max(1 - math.hypot(u - cx, y - cy) / ray for cx, cy, ray in lobes[c])
    def dens(x, y, p):
        m = masse(x, y); xi, yi = min(L_AT - 1, int(x)), min(H_AT - 1, int(y))
        if m + 0.4 * (b[yi, xi] - 0.5) < 0.08: return 0.0
        if b2[yi, xi] < 0.24 and m < 0.62: return 0.0                      # trous de ciel
        return (0.7 if m > 0.25 else 0.3) if p < 0.3 else 0.4 + 0.6 * b[yi, xi]   # fond sombre au coeur, paquets clairs devant
    im = _feuilles(L_AT, H_AT, 17000, 5.2, ((22, 36, 13), (118, 140, 58)), 9, dens)
    a = np.asarray(im, float).copy(); 
    # le coeur des lobes est plein et sombre (l'intérieur du houppier, pas le ciel) ; les bords et les trous restent ajourés
    coeur = np.array([[masse(x + 0.5, y + 0.5) for x in range(L_AT)] for y in range(H_AT)]); plein = (coeur > 0.42) & (b > 0.3) & (a[..., 3] < 255)
    a[plein, :3] = a[plein, :3] * (a[plein, 3:] / 255) + np.array([20, 31, 13]) * (1 - a[plein, 3:] / 255); a[plein, 3] = 255
    a[..., :3] *= (0.72 + 0.5 * bruit(L_AT, H_AT, 10, 5, 8))[..., None]
    vide = a[..., 3] < 8; a[vide, :3] = a[~vide][:, :3].mean(0)          # sous le vide, la couleur moyenne : pas de liseré sombre dans les mipmaps
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); s = io.BytesIO(); im.save(s, 'WEBP', quality=qualite, alpha_quality=60, method=6, exact=True)
    return s.getvalue(), im


ICI = os.path.dirname(os.path.abspath(__file__))
PHOTO = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/bark_platanus/'
PHOTOS = ('bark_platanus_diff_1k.jpg', 'bark_platanus_disp_1k.jpg')
PHOTO_M = 1.5              # côté de la photo
COTE_EC = 256              # texels de la tuile, que le shader du bois répète tous les mètres du modèle
PART_EC = 0.5              # part du côté de la photo que la tuile montre : 0,75 m lus comme 1 m, plaques 1,33 fois plus grandes
FLOU_EC = 0.2              # au-delà de 20 cm, la clarté appartient aux plaques par sommet (`_ton`)
ECART_EC, PAS_EC = 0.19, 8


def ecorce(dossier=None):
    """Tuile d'écorce de platane, un canal, COTE_EC × COTE_EC, raccordable : octets, rangée 0 en haut de la photo."""
    dossier = dossier or os.path.join(ICI, 'data')
    os.makedirs(dossier, exist_ok=True)
    for f in PHOTOS:
        if not os.path.exists(os.path.join(dossier, f)):
            req = urllib.request.Request(PHOTO + f, headers={'User-Agent': 'Mozilla/5.0 (compatible; generic-client)'})
            open(os.path.join(dossier, f), 'wb').write(urllib.request.urlopen(req, timeout=60).read()); print('téléchargé :', f)
    diff, disp = (np.asarray(Image.open(os.path.join(dossier, f)).convert('L'), np.float64) / 255 for f in PHOTOS)
    def passe(a):
        # passe-haut torique (la photo se raccorde) : produit dans le domaine de Fourier
        sg = FLOU_EC / PHOTO_M * a.shape[1]; fy = np.fft.fftfreq(a.shape[0])[:, None]; fx = np.fft.fftfreq(a.shape[1])[None, :]
        d = a - np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * sg) ** 2 * (fx * fx + fy * fy)))); return d / d.std()
    # les plaques d'un platane sont des taches de couleur plus que du relief : la clarté pèse plus que la hauteur
    d = 0.75 * passe(diff) + 0.25 * passe(disp)
    n = int(d.shape[0] * PART_EC); m = n // 8
    # découpe de n + m pixels ; la marge se fond dans le bord opposé, dans les deux sens : la tuile se raccorde
    c = d[:n + m, :n + m].copy(); w = np.linspace(0, 1, m)
    c[:, :m] = c[:, :m] * w[None, :] + c[:, n:n + m] * (1 - w[None, :]); c = c[:, :n]
    c[:m, :] = c[:m, :] * w[:, None] + c[n:n + m, :] * (1 - w[:, None]); c = c[:n, :]
    k = n // COTE_EC; c = c[:COTE_EC * k, :COTE_EC * k].reshape(COTE_EC, k, COTE_EC, k).mean(axis=(1, 3))
    c = (c - c.mean()) / c.std() * ECART_EC
    v = np.clip(np.round((0.5 + c) * 255 / PAS_EC) * PAS_EC, 0, 255)
    v = np.clip(v + PAS_EC * np.round((128 - v.mean()) / PAS_EC), 0, 255)
    return v.astype(np.uint8).tobytes()


def vers_modele(z):
    """Hauteur à donner au sommet du modèle pour qu'il soit à `z` m une fois passé le shader du bois, à l'échelle 1."""
    haut = BAS + ENTRE
    return z if z <= FOURCHE else FOURCHE + (z - FOURCHE) * (CIME - FOURCHE) / (haut - FOURCHE) if z <= haut else z + CIME - haut


def monde(p, x, y, rot, ech):
    """Où le jeu dessine le point `p` du modèle (x, y, hauteur à l'échelle 1) pour la copie posée en (x, y), tournée et agrandie."""
    zm = vers_modele(p[2]); t = min(1.0, max(0.0, (zm - FOURCHE) / (CIME - FOURCHE))); z = ech * (zm + (BAS / ech + ENTRE - CIME) * t)
    c, s = math.cos(rot), math.sin(rot); return (x + ech * (p[0] * c - p[1] * s), y + ech * (p[0] * s + p[1] * c), z)


def _ton(t, z, pale=1.0):
    """Écorce de platane à l'angle `t` et à la hauteur `z` : grandes plaques crème, olive et fauve en écharpe, les mêmes aux trois
    niveaux du modèle (le shader du bois ajoute de près ses taches par pixel) ; le pied plus sombre."""
    f = math.sin(2 * t + 2.9 * z + 0.5) + math.sin(3 * t - 4.3 * z + 2.0) + 0.5 * math.sin(t + 7.1 * z)
    c = ECORCE[0 if f > 0.1 else 1 if f < -0.7 else 2]; k = pale * (0.6 + 0.4 * min(1.0, z / 0.9))
    return [v * k for v in c]


def _anneau(m, c, ray, n, pale, phase=0.0, uni=None):
    k = m.n()
    for i in range(n):
        t = 2 * math.pi * i / n + phase; e = (math.cos(t), math.sin(t)); p = (c[0] + ray * e[0], c[1] + ray * e[1], c[2])
        m.a['position'] += [p[0], vers_modele(p[2]), -p[1]]; m.a['normal'] += [e[0], 0.0, -e[1]]; m.a['color'] += uni or _ton(t, c[2], pale)
    return k


def _manchon(m, a, b, n):
    for i in range(n):
        j = (i + 1) % n; m.idx += [a + i, a + j, b + j, a + i, b + j, b + i]


def _fut(m, n, rangs, uni=None):
    av = None
    for z, ray, cx, cy in rangs:
        k = _anneau(m, (cx, cy, z), ray, n, 1.0, uni=uni)
        if av is not None: _manchon(m, av, k, n)
        av = k


def _branche(m, pts, r0, n):
    """Charpentière en tronçons, anneaux horizontaux, qui s'affine jusqu'à sa pointe ; plus grise et plus sombre dans le houppier."""
    av = None
    for q, p in enumerate(pts):
        e = q / max(1, len(pts) - 1); k = _anneau(m, p, r0 * (1.0 - 0.88 * e ** 0.8), n, 0.86 - 0.22 * e, 0.5)
        if av is not None: _manchon(m, av, k, n)
        av = k


# B650 : la tuile d'écorce s'efface au-dessus de cette hauteur du modèle, sur `FONDU` m (client/src/decor/feuillage.ts `BOIS.fondu`) :
# elle est projetée à plat et tassée par le shader entre la fourche et la cime du marronnier, et rayait en travers les charpentières
FONDU = 0.7
HAUT_EC = round(vers_modele(_F[2]) - FONDU / 2, 3)


def bois():
    """Les trois niveaux du bois : (nom, maillage)."""
    A = {'position': 3, 'normal': 3, 'color': 3}; pres, moyen, loin = Maille(A), Maille(A), Maille(A)
    _fut(pres, 8, FUT)
    for *pts, e in CHARP: _branche(pres, pts, e, 3)
    _fut(moyen, 5, (FUT[0], FUT[3], FUT[5], FUT[6]))
    for *pts, e in CHARP: _branche(moyen, (pts[0], pts[-1]), e, 3)
    # de loin, un fût à trois pans de la teinte moyenne des plaques : le changement de niveau ne change pas sa clarté
    c = np.array(pres.a['color'][:8 * len(FUT) * 3]).reshape(-1, 3)[16:].mean(0); _fut(loin, 3, (FUT[0], (10.5, 0.1, 0.2, 0.0)), [float(v) for v in c])
    return [('platane', pres), ('platane-moyen', moyen), ('platane-loin', loin)]


class Houppiers(Maille):
    """Cartes de feuilles découpées (position, normale, uv, couleur linéaire : lumière cuite). `ombres` : les occulteurs de la zone."""
    def __init__(self, ombres):
        super().__init__({'position': 3, 'normal': 3, 'uv': 2, 'color': 3}); self.o = ombres; self.r = np.random.RandomState(2840)

    def carte(self, c, u, v, l, h, deux=True, k=1.0):
        """Carte centrée en `c`, de demi-axes `u` (largeur `l`) et `v` (hauteur `h`), une touffe tirée au sort, retournée ou non."""
        r = self.r; n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        P = [tuple(c[k] + su * u[k] * l / 2 + sv * v[k] * h / 2 for k in range(3)) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        case = int(r.rand() * 2); u0, u1 = (case * CASE + 1.5) / L_AT, ((case + 1) * CASE - 1.5) / L_AT
        if r.rand() < 0.5: u0, u1 = u1, u0
        U = [(u0, 1 - 1.5 / H_AT), (u1, 1 - 1.5 / H_AT), (u1, 1.5 / H_AT), (u0, 1.5 / H_AT)]
        ombre = bool(self.o.a_l_ombre(c[0], c[1], c[2])); alea = k * (0.88 + 0.24 * r.rand())
        for sens in ((1, -1) if deux else (-1,)):
            nn = tuple(sens * q for q in n); nl = sum(nn[k] * VERS_SOLEIL[k] for k in range(3))
            # face au soleil : feuilles éclairées, un peu blanchies ; à contre-jour : le soleil traverse, jaune-vert ; à l'ombre des immeubles : froid
            t = (0.46, 0.52, 0.5) if ombre else (0.88 + 0.24 * nl, 0.9 + 0.22 * nl, 0.8 + 0.2 * nl) if nl > 0 else (0.8 - 0.16 * nl, 0.9 - 0.16 * nl, 0.62 - 0.04 * nl)
            C = [[q * alea * (0.8 if k < 2 else 1.08) for q in t] for k in range(4)]
            self.face(P, nn, uv=U, color=C)

    def arbre(self, x, y, rot, ech):
        """Houppier d'un platane posé comme sa copie de bois : une touffe au bout de chaque charpentière, deux grandes cartes
        croisées en tête, une au coeur, deux nappes inclinées qu'on voit d'en dessous."""
        r = self.r; Z = (0.0, 0.0, 1.0)
        for q, (*_, b, _) in enumerate(CHARP[:3]):
            p = monde(b, x, y, rot, ech); a = r.rand() * math.pi; d = math.hypot(p[0] - x, p[1] - y) or 1.0; e = 0.5 + 0.7 * r.rand()
            c = (p[0] + (p[0] - x) / d * e, p[1] + (p[1] - y) / d * e, p[2] - 0.4 + 0.8 * r.rand())
            self.carte(c, (math.cos(a), math.sin(a), 0.0), Z, ech * (5.2 + 1.6 * r.rand()), ech * (4.6 + 1.2 * r.rand()))
        t = monde(CHARP[3][3], x, y, rot, ech); a = r.rand() * math.pi
        for q in range(2):
            b = a + q * (1.25 + 0.6 * r.rand()); c = (t[0] + 0.8 * (r.rand() - 0.5), t[1] + 0.8 * (r.rand() - 0.5), t[2] - 0.6 - 1.6 * q + 0.8 * r.rand())
            self.carte(c, (math.cos(b), math.sin(b), 0.0), Z, ech * (5.6 + 1.4 * r.rand()), ech * (5.6 + 1.2 * r.rand()))
        a = r.rand() * math.pi; self.carte((x + 0.5 * (r.rand() - 0.5), y + 0.5 * (r.rand() - 0.5), ech * (9.3 + 0.9 * r.rand())), (math.cos(a), math.sin(a), 0.0), Z, ech * (6.2 + 1.0 * r.rand()), ech * (5.0 + 0.8 * r.rand()), k=0.6)
        for q in range(2):
            a = r.rand() * 2 * math.pi; i = 0.5 + 0.25 * r.rand(); u = (math.cos(a), math.sin(a), 0.0); v = (-math.sin(a) * math.cos(i), math.cos(a) * math.cos(i), math.sin(i))
            c = (x + ech * 1.3 * math.cos(a + 1.57 + 3.14 * q), y + ech * 1.3 * math.sin(a + 1.57 + 3.14 * q), ech * (8.6 + 2.6 * q + 0.8 * r.rand()))
            self.carte(c, u, v, ech * (6.0 + 1.2 * r.rand()), ech * (5.0 + 1.0 * r.rand()), deux=q == 0, k=0.85)
