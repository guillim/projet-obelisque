"""4, boulevard des Capucines (lieu `capucines`, T862). `qui_est_la.py` (29 déc. 2026) : « Le Grand Café Capucines » (café), OpenStreetMap, rien de plus récent contre lui ; il reste.
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement. Indépendant : son nom tel qu'il est sur la façade. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Grand café (`cap4-cafe`)
  police : « GRAND CAFE CAPUCINES » en capitales grasses, hautes et serrées, petits empattements, or, pleines, larges (environ 0,72 m de haut et 7,3 m de large), posées devant le garde-corps au-dessus du bandeau rouge, un peu à droite du milieu ; petites lettres crème sur les lambrequins
  couleurs : rouge vif un peu orangé (bandeau, stores), crème dorée, fond sombre aux lumières chaudes, verdure, verrière gris bleu
  forme en gros : rez-de-chaussée vitré ; à gauche un long store rouge ; au milieu une entrée sous un auvent rouge cintré ; à droite une verrière à fers sur la terrasse ; au-dessus un étage de croisées à jardinières, puis le bandeau et le nom
  enseigne sur la rue : aucune
  signes distinctifs : l'auvent cintré qui porte le nom, les jardinières vertes sous les croisées (le « 4 » n'est pas peint)
La vitrine est un fond sombre uni à lueurs (B1242), sans salle. La terrasse vitrée n'est pas en volume (B1226) : seul son toit est une plaque inclinée."""
import math

import grand_magasin as GM
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

ROUGE, SOMBRE, CREME, OR = (188, 46, 30), (38, 30, 26), (244, 226, 176), (196, 160, 90)
LETTRE, VERRE, FER = (240, 196, 88), (112, 138, 156), (214, 218, 214)
NOM = 'GRAND CAFE CAPUCINES'


def mots(t, x, z, h, l, texte, c, e, esp, ombre=None):
    """`texte` à empattements, centré sur `x`, pied en `z`, capitales de `h`, serré à `l` mètres au plus (lettres hautes et étroites)."""
    w = large(texte, esp, e) * h
    im = Panneau((w + 0.4 * h), 1.6 * h, t.k / 6, (0, 0, 0))
    for d, q in (((0.07, -0.07), ombre),) if ombre else ():
        ecrire(im.d, *im.P((0.2 + d[0]) * h, (0.3 + d[1]) * h), h * im.k, texte, (128, 128, 128), e, esp, 'plume')
    for genre in ('baton', 'plume'): ecrire(im.d, *im.P(0.2 * h, 0.3 * h), h * im.k, texte, (255, 255, 255), e, esp, genre)
    k = min(1.0, l / w); taille = (round(im.im.width * k), im.im.height); g = im.im.convert('L').resize(taille)
    coin = tuple(round(v) for v in t.P(x - (w / 2 + 0.2 * h) * k, z + 1.3 * h))
    if ombre: t.im.paste(ombre, coin, g.point(lambda v: 255 if v > 60 else 0))
    t.im.paste(c, coin, g.point(lambda v: 255 if v > 190 else 0))


def images():
    r = {'capucines004-rouge': uni(ROUGE), 'capucines004-sombre': uni(SOMBRE), 'capucines004-or': uni(OR), 'capucines004-fer': uni(FER), 'capucines004-pierre': uni((188, 174, 150)), 'capucines004-vitre': uni((44, 34, 30)), 'capucines004-lueur': uni((176, 118, 56))}
    # le nom : grandes capitales or, pleines, devant le garde-corps (fond sombre du fer)
    t = Panneau(7.4, 0.84, 50, SOMBRE); mots(t, 3.7, 0.06, 0.72, 7.3, NOM, LETTRE, 0.2, 0.2); r['capucines004-nom'] = t.fini()
    # une croisée de l'étage : montants rouges, petits bois, lumière chaude, jardinière
    m = Panneau(1.3, 0.6, 24, ROUGE); m.rect(0.08, 0.04, 1.22, 0.55, (58, 40, 26))
    for x, z, a, c in ((0.16, 0.2, 0.22, (150, 104, 48)), (0.46, 0.26, 0.16, (226, 170, 84)), (0.84, 0.2, 0.28, (132, 90, 46))): m.rect(x, z, x + a, z + 0.22, c)
    for x in (0.44, 0.65, 0.86): m.rect(x - 0.015, 0.04, x + 0.015, 0.55, (34, 22, 18))
    for k in range(17):
        x, z = 0.1 + 0.067 * k, 0.11 + 0.035 * (k * 7 % 3); c = ((66, 128, 44), (98, 156, 54), (44, 96, 38))[k % 3]
        m.d.ellipse([*m.P(x - 0.1, z + 0.1), *m.P(x + 0.1, z - 0.1)], fill=c)
    m.rect(0.06, 0.0, 1.24, 0.07, SOMBRE); r['capucines004-croisee'] = m.fini()
    a = Panneau(1.0, 0.34, 56, ROUGE); a.rect(0.03, 0.31, 0.97, 0.325, OR)
    mots(a, 0.5, 0.18, 0.11, 0.94, 'GRAND CAFE', CREME, 0.17, 0.2); mots(a, 0.5, 0.04, 0.11, 0.94, 'CAPUCINES', CREME, 0.17, 0.2); r['capucines004-auvent'] = a.fini()
    v = Panneau(1.6, 0.8, 24, VERRE); v.rect(0, 0.45, 1.6, 0.8, (138, 164, 182))
    for x in (0.0, 0.53, 1.06, 1.54): v.rect(x, 0, x + 0.05, 0.8, FER)
    v.rect(0, 0, 1.6, 0.07, FER); r['capucines004-verriere'] = v.fini()
    return r


def pente(F, a, b, zm, zb, d1, nom):
    """Toile ou verre incliné, du mur (`zm`) au bord (`zb`, saillie `d1`)."""
    u0, u1, v0, v1 = F.R.uv(nom, 0, 1, 0, 1)
    F.E._verser(F.E.rasant, [F.q(a, d1, zb), F.q(b, d1, zb), F.q(b, 0.1, zm), F.q(a, 0.1, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def flancs(F, a, b, zm, zb, d1, c, h):
    for s, g in ((a, -1), (b, 1)): F.E.rel([F.q(s, 0.1, zm), F.q(s, d1, zb), F.q(s, d1, zb - h)], (F.t[0] * g, F.t[1] * g, 0), c)


def cafe(F, s0, s1, H):
    """Du bas en haut : glaces à montants dorés, store à gauche, auvent cintré de l'entrée, verrière à droite, croisées à jardinières, bandeau rouge, nom."""
    L = s1 - s0; X = lambda f: s0 + f * L; zs, zh = 0.3, 2.5
    # vitrine sombre (B1242) : la salle vue de la rue, quelques lueurs chaudes
    aplat(F, s0 + 0.15, s1 - 0.15, 0.05, zh, -0.12, 'capucines004-vitre')
    for f in (0.1, 0.27, 0.57, 0.7, 0.85): aplat(F, X(f), X(f) + 0.7, 1.55, 1.85, -0.11, 'capucines004-lueur')
    F.verre(s0 + 0.15, s1 - 0.15, zs, zh, 0.0, False)
    aplat(F, s0, s1, 0.0, zs, 0.08, 'capucines004-sombre')
    for f in (0.2, 0.39, 0.64, 0.78): aplat(F, X(f) - 0.04, X(f) + 0.04, zs, zh, 0.05, 'capucines004-or')
    for a, b, g in ((s0, s0 + 0.18, 1), (s1 - 0.18, s1, -1)):
        aplat(F, a, b, zs, 3.68, 0.1, 'capucines004-sombre'); F.joue(b if g > 0 else a, 0.0, 0.1, zs, 3.68, SOMBRE, g)
    # l'étage des croisées, puis le bandeau et le nom
    n = 6; w = (L - 0.36) / n
    for i in range(n): F.mur(s0 + 0.18 + w * i, s0 + 0.18 + w * (i + 1), 2.95, 3.68, 0.07, 'capucines004-croisee')
    aplat(F, s0, s1, 3.68, 3.86, 0.24, 'capucines004-rouge'); F.plat(s0, s1, 0.0, 0.24, 3.68, ROUGE, False); F.plat(s0, s1, 0.0, 0.24, 3.86, OR)
    a = X(0.53) - 3.7; F.mur(a, a + 7.4, 3.86, 4.7, 0.26, 'capucines004-nom'); F.plat(a, a + 7.4, 0.0, 0.26, 4.7, SOMBRE)
    for g0, g1 in ((s0, a), (a + 7.4, s1)):  # de part et d'autre du nom : la pierre et la barre du garde-corps
        aplat(F, g0, g1, 3.86, H, 0.03, 'capucines004-pierre'); aplat(F, g0, g1, 4.02, 4.1, 0.1, 'capucines004-sombre')
    # à gauche, le long store rouge
    g0, g1 = X(0.01), X(0.39); pente(F, g0, g1, 3.05, 2.38, 1.55, 'capucines004-rouge'); flancs(F, g0, g1, 3.05, 2.38, 1.55, ROUGE, 0.26)
    aplat(F, g0, g1, 2.12, 2.38, 1.55, 'capucines004-rouge'); m = (g0 + g1) / 2; F.mur(m - 0.4, m + 0.4, 2.125, 2.375, 1.56, 'capucines004-auvent')
    # à droite, la verrière puis son lambrequin
    d0, d1 = X(0.51), X(0.99); n = 3; w = (d1 - d0) / n
    for i in range(n): pente(F, d0 + w * i, d0 + w * (i + 1), 3.0, 2.45, 1.25, 'capucines004-verriere')
    aplat(F, d0, d1, 2.2, 2.45, 1.25, 'capucines004-rouge')
    F.mur(X(0.75) - 0.4, X(0.75) + 0.4, 2.2, 2.45, 1.26, 'capucines004-auvent')
    # l'entrée : auvent cintré devant le store
    c, r = X(0.45), 0.95
    F.mur(c - 0.8, c + 0.8, 2.29, 2.83, 1.62, 'capucines004-auvent')
    Q = [(c + r * math.cos(math.pi * i / 6), 2.8 + 0.68 * math.sin(math.pi * i / 6)) for i in range(7)]
    for i in range(6):
        (xa, za), (xb, zb) = Q[i], Q[i + 1]
        F.E.rel([F.q(c, 1.61, 2.8), F.q(xa, 1.61, za), F.q(xb, 1.61, zb)], (*F.n, 0), ROUGE, 1.25)
        F.E.rel([F.q(xa, 0.1, za), F.q(xa, 1.61, za), F.q(xb, 1.61, zb), F.q(xb, 0.1, zb)], (0, 0, 1), ROUGE, 1.1)
    for s in (c - 0.78, c + 0.72): F.pan(s, s + 0.06, 0.0, 2.3, 0.09, GM.OR)


FACADES = {'cap4-cafe': cafe}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'cap4-cafe': ((0.0, 2.2, -0.05, SOMBRE), (2.2, 3.0, 0.05, ROUGE), (3.0, None, 0.02, (126, 56, 36)))}
