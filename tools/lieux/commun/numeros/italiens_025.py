"""25, boulevard des Italiens (lieu `capucines`, T896). `qui_est_la.py` (29 déc. 2026) : « La Brigade » (restaurant), OpenStreetMap du 2026-08-30, rien contre lui ;
l'enseigne a plusieurs adresses : nom proche (`commerces.md`, « La Brigande »). Le nom lu sur la photo et le voisin du 27 situent le numéro.
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (15 à 18 m). L'échafaudage, provisoire, n'est pas dessiné (ni ses gaines rouges).
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Maison à viande (`ita25-restaurant`)
  police : capitales larges, très grasses, à petits empattements, crème doré, sans contour ni panneau, sur trois textes en ligne : à gauche « MAISON A VIANDE », au milieu le nom, plus haut de
           lettre, à droite « BOISSONS FESTIVES »
  couleurs : store et retombant bordeaux, poteaux rouges, fond sombre et chaud, ampoules rondes rouges, blanches et orangées
  forme en gros : store profond et incliné sur toute la largeur, son retombant porte les textes ; dessous, salle ouverte entre des poteaux rouges, sans porte ni vitrage visibles
  enseigne sur la rue : aucune
  signes distinctifs : les trois textes sur le retombant, la nuée d'ampoules rondes à plusieurs hauteurs
Salle : un fond uni sans rien dedans (ni tables, ni chaises, ni terrasse : B1226 ; ni affiche)."""
import math
import random

from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, glyphe, large

LIEU = 'capucines'

NOM, GAUCHE, DROITE = 'LA BRIGANDE', 'MAISON A VIANDE', 'BOISSONS FESTIVES'
TOILE, BANDE, ROUGE, FOND = (80, 12, 8), (64, 10, 6), (128, 34, 10), (62, 34, 6)   # bordeaux ; peu de bleu : la feuille en ajoute
LETTRE = (255, 222, 146)   # crème doré
ZB, ZL, D1 = 3.12, 2.54, 1.3   # store : au bord, bas du retombant, saillie ; au mur, il monte jusqu'à l'entablement


def texte(mot, l, h, haut, e):
    """Un texte du retombant : capitales larges et très grasses à petits empattements carrés, peintes sur la teinte même du tissu, sans panneau."""
    p = Panneau(l, h, 80, BANDE); esp = 0.26; m = e + 0.04; w = large(mot, esp, e) * haut
    im = Image.new('L', (round((w + 2 * m * haut) * p.k), round((haut * (1 + 2 * e)) * p.k)), 0); d = ImageDraw.Draw(im)
    x, pied, c = m * haut * p.k, haut * (1 + e) * p.k, haut * p.k
    ecrire(d, x, pied, c, mot, 255, e, esp, 'baton')
    for q in mot:                                                  # les empattements : au pied et en tête de chaque jambage droit ou oblique
        g, traits = glyphe(q)
        for t in traits:
            for u, v in ((t[0], t[1]), (t[-1], t[-2])):
                if abs(u[1] - v[1]) > 0.6 * math.dist(u, v) and (abs(u[1]) < 0.02 or abs(u[1] - 1) < 0.02):
                    z = pied - u[1] * c + (0.2 * e * c if u[1] < 0.5 else -0.2 * e * c)
                    d.rectangle([x + (u[0] - 0.85 * e) * c, z - 0.3 * e * c, x + (u[0] + 0.85 * e) * c, z + 0.3 * e * c], fill=255)
        x += (g + esp + e * 0.8) * c
    im = im.resize((round((l - 0.04) * p.k), im.height), Image.LANCZOS)
    p.im.paste(LETTRE, ((p.im.width - im.width) // 2, (p.im.height - im.height) // 2), im)
    return p.fini()


def ampoule(teinte):
    """Une ampoule ronde et son halo, sur le fond même de la vitrine : la plaque ne se voit pas."""
    p = Panneau(0.2, 0.2, 100, FOND); k = p.k
    halo = Image.new('L', p.im.size, 0); ImageDraw.Draw(halo).ellipse([0.05 * k, 0.05 * k, 0.15 * k, 0.15 * k], fill=210)
    p.im.paste(tuple(v * 3 // 4 for v in teinte), (0, 0), halo.filter(ImageFilter.GaussianBlur(0.022 * k))); p.d = ImageDraw.Draw(p.im)
    p.d.ellipse([0.055 * k, 0.055 * k, 0.145 * k, 0.145 * k], fill=teinte); p.d.ellipse([0.078 * k, 0.078 * k, 0.122 * k, 0.122 * k], fill=(255, 244, 218))
    return p.fini()


# les trois textes : (mot, centre en part de la largeur, l, h, capitales, graisse, nom d'image)
TEXTES = ((GAUCHE, 0.172, 2.45, 0.26, 0.19, 0.24, 'gauche'), (NOM, 0.512, 2.9, 0.4, 0.3, 0.26, 'nom'), (DROITE, 0.844, 2.45, 0.26, 0.19, 0.24, 'droite'))
POTEAUX = (0.0, 0.245, 0.55, 0.76, 1.0)   # à pas inégaux, sans symétrie
BAIES = ((0.02, 0.235, 11, 10), (0.255, 0.54, 29, 16), (0.56, 0.75, 61, 9), (0.77, 0.98, 3, 11))   # début, fin, graine, ampoules
AMPOULES = {'orange': (255, 172, 70), 'vive': (255, 72, 40), 'blanche': (255, 236, 196)}


def images():
    r = {'italiens025-' + n: uni(c) for n, c in (('toile', TOILE), ('bande', BANDE), ('rouge', ROUGE), ('fond', FOND))}
    for mot, _, l, h, haut, e, nom in TEXTES:
        r['italiens025-' + nom] = texte(mot, l, h, haut, e)
    r.update({'italiens025-' + n: ampoule(c) for n, c in AMPOULES.items()})
    return r


def a(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens025-' + nom)


def brigade(F, s0, s1, H):
    """Store profond bordeaux à trois textes crème doré ; dessous, la salle ouverte sur le trottoir, rythmée de poteaux rouges, ses ampoules à toutes les hauteurs."""
    L = s1 - s0; X = lambda f: s0 + f * L; zm = H - 0.02
    a(F, s0, s1, 0.0, zm, -0.12, 'fond')
    # les ampoules : places, hauteurs, tailles et teintes changent d'une travée à l'autre
    for f, g, graine, n in BAIES:
        r = random.Random(graine); l = X(g) - X(f); zs = [1.5 + 0.9 * (i + r.random()) / n for i in range(n)]; r.shuffle(zs)
        for i in range(n):
            x = X(f) + l * (i + r.uniform(0.25, 0.75)) / n; z = zs[i]; t = r.uniform(0.23, 0.31) + 0.14 * max(0.0, z - 1.9)
            F.mur(x - t / 2, x + t / 2, z - t / 2, z + t / 2, -0.09 + 0.001 * i, 'italiens025-' + r.choice(('orange', 'vive', 'vive', 'blanche', 'blanche')))
    for u in POTEAUX:   # poteaux rouges, du trottoir au retombant
        x = min(max(X(u), s0 + 0.14), s1 - 0.14)
        a(F, x - 0.14, x + 0.14, 0.0, ZL + 0.06, 0.1, 'rouge')
    # le store : toile inclinée, joues, retombant ; les textes à même le retombant
    b0, b1 = s0 + 0.02, s1 - 0.02
    u0, u1, v0, v1 = F.R.uv('italiens025-toile', 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(b0, D1, ZB), F.q(b1, D1, ZB), F.q(b1, 0.1, zm), F.q(b0, 0.1, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    a(F, b0, b1, ZL, ZB, D1, 'bande')
    for s, g in ((b0, -1), (b1, 1)):
        F.E.rel([F.q(s, 0.1, zm), F.q(s, D1, ZB), F.q(s, D1, ZL), F.q(s, 0.1, ZL + 0.3)], (F.t[0] * g, F.t[1] * g, 0), TOILE, 1.2)
    zc = (ZL + ZB) / 2
    for _, f, l, h, _, _, nom in TEXTES:
        F.mur(X(f) - l / 2 + 1e-5, X(f) + l / 2 - 1e-5, zc - h / 2, zc + h / 2, D1 + 0.012, 'italiens025-' + nom)


FACADES = {'ita25-restaurant': brigade}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita25-restaurant': ((0.0, ZL, -0.05, FOND), (ZL, ZB, 0.08, BANDE), (ZB, None, 0.05, TOILE))}
