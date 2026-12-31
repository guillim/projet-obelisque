"""32, boulevard des Italiens (lieu `capucines`, T894). `qui_est_la.py` (29 déc. 2026) : « UGC Opéra » (cinéma) et « Hôtel London », OpenStreetMap, rien contre eux ;
« Jōyō » (place incertaine, n° 30 ou 32) est fermé et n'est pas dessiné. Le cinéma est une marque : « UGS OPERA » (`commerces.md`) ; l'hôtel est un indépendant : « Hôtel London » (réel).
Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement (22 à 44 m ; bus et fourgons cachent une partie du rez-de-chaussée). Mètres depuis le bord gauche vu de la rue (l'ouest) et depuis le trottoir.

Hôtel (`ita32-hotel`)
  police : « HOTEL » en capitales bâton grasses blanches, empilées sur une enseigne verticale rouge orangé, « LONDON » dans un petit cartouche blanc dessous ; au premier étage « HOTEL LONDON »
           en grandes capitales brun gris en relief, sur le mur même ; sur l'auvent, « HOTEL » sombre à empattements sur une plaque blanche, bandeau gris au-dessus
  couleurs : pierre blanche, rouge orangé, blanc, gris de l'auvent, porte en bois clair sous une imposte sombre, plantes vertes
  forme en gros : auvent profond au-dessus d'une porte étroite, plantes grimpantes et pots des deux côtés, le mur blanc jusqu'au cinéma
  enseigne sur la rue : la grande verticale rouge, haute de 3,8 m
  signes distinctifs : l'enseigne verticale « HOTEL », le nom au premier étage et les plantes qui encadrent la porte
  écart voulu : pas de store vert (le relevé en donnait un ; sur les photos, le store vert est celui du 34, à son enseigne jaune)

Cinéma (`ita32-cinema`)
  police : capitales bâton blanches sur un fond anthracite haut, au-dessus du premier étage, avec un petit emblème à gauche (inventé)
  couleurs : bandeau anthracite, grand panneau gris pâle, auvent blanc, cases d'affiches jaune pâle et sombres dans des cadres noirs, totem rose et bleu, entrée sombre sous une frise claire
  forme en gros : à gauche deux murs de cases d'affiches séparés par un totem coloré, à droite, après un pilier clair, une entrée sombre sous une casquette mince, avec un cordon bleu devant
  enseigne sur la rue : aucune
  signes distinctifs : les grilles de cases, le totem, le bandeau sombre en hauteur ; aucune affiche de film, des formes floues seulement
L'œuvre à paillettes dorées en étage n'est pas reproduite. La façade au-dessus, hors les bandeaux, est celle du jeu."""
import random
from PIL import ImageFilter
from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'capucines'

PIERRE, BRUN, ROUGE, BLANC = (230, 226, 216), (96, 82, 68), (196, 72, 42), (246, 242, 232)
NOIR, SOMBRE, VOILE, VOILE2, AUVENT, CADRE, GRIS = (30, 28, 30), (40, 38, 36), (224, 222, 214), (186, 184, 178), (232, 230, 222), (164, 168, 172), (132, 130, 126)
ANTHRACITE = (72, 68, 62)



def mot(p, texte, x, z, h, c, e=0.2, esp=0.24, l=None):
    """`texte` en bâton, centré en `x`, pied en `z`, capitales de `h` ; serré à `l` mètres s'il déborde."""
    w = large(texte, esp, e) * h
    if l and w > l: h *= l / w; w = l
    ecrire(p.d, *p.P(x - w / 2, z), h * p.k, texte, c, e, esp, 'baton')


def images():
    r = {'italiens032-' + n: uni(c) for n, c in (('pierre', PIERRE), ('noir', NOIR), ('sombre', SOMBRE), ('voile', VOILE), ('voile2', VOILE2),
                                                  ('auvent', AUVENT), ('cadre', CADRE), ('gris', GRIS), ('brun', BRUN), ('cordon', (40, 110, 196)), ('bois', (164, 130, 92)), ('anthracite', ANTHRACITE))}
    # l'enseigne verticale : cinq lettres empilées sur rouge, liseré blanc
    p = Panneau(0.85, 3.8, 40, ROUGE); p.d.rectangle([*p.P(0.04, 3.76), *p.P(0.81, 0.04)], outline=BLANC, width=round(0.035 * p.k))
    for i, q in enumerate('HOTEL'): mot(p, q, 0.425, 3.06 - i * 0.73, 0.56, BLANC, 0.27)
    r['italiens032-vertical'] = p.fini()
    p = Panneau(1.15, 0.38, 40, BLANC); p.d.rectangle([*p.P(0.02, 0.36), *p.P(1.13, 0.02)], outline=NOIR, width=round(0.03 * p.k))
    mot(p, 'LONDON', 0.575, 0.09, 0.2, NOIR, 0.2, l=1.0)
    r['italiens032-london'] = p.fini()
    # le nom en relief : le fond est la teinte du mur, chaque lettre porte son ombre
    p = Panneau(5.6, 0.72, 40, PIERRE)
    mot(p, 'HOTEL LONDON', 2.83, 0.11, 0.48, (164, 154, 140), 0.18, 0.3, l=5.3)
    mot(p, 'HOTEL LONDON', 2.8, 0.14, 0.48, BRUN, 0.18, 0.3, l=5.3)
    r['italiens032-pierre-nom'] = p.fini()
    # la plaque blanche de l'auvent : capitales sombres à empattements qui la remplissent
    p = Panneau(2.6, 0.44, 40, BLANC); w = large('HOTEL', 0.3, 0.22) * 0.3
    ecrire(p.d, *p.P(1.3 - w / 2, 0.05), 0.3 * p.k, 'HOTEL', (34, 30, 28), 0.22, 0.3, 'plume')
    r['italiens032-marquise'] = p.fini()
    # le bandeau noir du cinéma : un emblème inventé (cadre blanc à disque) et le nom
    p = Panneau(4.6, 0.92, 40, ANTHRACITE); k = p.k
    p.d.rounded_rectangle([*p.P(0.14, 0.72), *p.P(0.66, 0.2)], radius=round(0.12 * k), outline=BLANC, width=round(0.06 * k)); p.d.ellipse([*p.P(0.29, 0.57), *p.P(0.51, 0.35)], fill=BLANC)
    mot(p, 'UGS OPERA', 2.62, 0.27, 0.39, BLANC, 0.19, 0.24, l=3.3)
    r['italiens032-ciname'] = p.fini()
    # le grand panneau pâle : des halos gris, rien à lire
    a = random.Random(32)
    p = Panneau(4.4, 2.2, 5, (192, 194, 196))
    for _ in range(14):
        x, z, d = a.uniform(0, 4.2), a.uniform(0, 2.0), a.uniform(0.3, 1.1); g = a.randint(166, 214); p.d.ellipse([*p.P(x, z + d * 0.7), *p.P(x + d, z)], fill=(g, g, g + 4))
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.09 * p.k)); r['italiens032-ecran'] = p.fini()

    # les cases : `fond` puis, dans chaque case, des taches rondes et floues
    def cases(nom, l, h, nx, nz, fond, teintes, taches):
        p = Panneau(l, h, 12, fond); x = 0.0
        larges = [a.uniform(0.7, 1.3) for _ in range(nx)]
        for i in range(nx):
            w, z = larges[i] * l / sum(larges), 0.0
            hauts = [a.uniform(0.7, 1.3) for _ in range(nz)]
            for j in range(nz):
                t = hauts[j] * h / sum(hauts); p.rect(x + 0.07, z + 0.07, x + w - 0.05, z + t - 0.04, a.choice(teintes))
                for _ in range(5):
                    u, v, d = a.uniform(0.07, max(0.08, w - 0.22)), a.uniform(0.07, max(0.08, t - 0.2)), a.uniform(0.09, 0.19)
                    p.d.ellipse([*p.P(x + u, z + v + d), *p.P(x + u + d * a.uniform(0.7, 1.5), z + v)], fill=a.choice(taches))
                z += t
            x += w
        r[nom] = p.fini()

    cases('italiens032-cases', 3.6, 2.35, 6, 5, (24, 22, 22), ((246, 234, 170), (232, 214, 130), (240, 238, 226)), ((60, 56, 46), (150, 120, 60), (252, 250, 232), (96, 96, 88)))
    cases('italiens032-noires', 3.4, 2.35, 5, 5, (16, 16, 16), ((58, 62, 58), (84, 80, 60), (40, 44, 50)), ((206, 196, 70), (110, 160, 100), (196, 80, 60), (236, 236, 228), (80, 116, 160)))
    p = Panneau(0.85, 2.7, 10, (34, 34, 38))
    for i, c in enumerate(((236, 110, 160), (80, 196, 208), (236, 110, 160), (80, 196, 208))):
        z = 0.12 + (3 - i) * 0.63; p.d.rounded_rectangle([*p.P(0.08, z + 0.56), *p.P(0.77, z)], radius=round(0.1 * p.k), fill=c)
        p.d.ellipse([*p.P(0.2 + 0.1 * (i % 2), z + 0.45), *p.P(0.55 + 0.1 * (i % 2), z + 0.1)], fill=(34, 60, 90) if i % 2 == 0 else (240, 232, 214))
    p.im = p.im.filter(ImageFilter.GaussianBlur(0.02 * p.k)); r['italiens032-totem'] = p.fini()
    # une plante grimpante et ses pots blancs, sur la pierre
    p = Panneau(1.2, 2.7, 12, PIERRE); verts = ((46, 84, 42), (80, 120, 56), (122, 154, 78))
    for n, (cx, demi, z0, z1) in enumerate(((0.6, 0.17, 1.1, 2.6), (0.6, 0.48, 0.45, 1.25))):
        for _ in range((110, 170)[n]):
            x, z, d = cx + a.uniform(-demi, demi), a.uniform(z0, z1), a.uniform(0.09, 0.2)
            p.d.ellipse([*p.P(x - d / 2, z + d / 2), *p.P(x + d / 2, z - d / 2)], fill=a.choice(verts))
    for x0, teinte in ((0.1, (244, 242, 236)), (0.66, (70, 66, 62))): p.rect(x0, 0.0, x0 + 0.44, 0.5, teinte); p.rect(x0, 0.43, x0 + 0.44, 0.5, (170, 166, 158))
    r['italiens032-plantes'] = p.fini()
    return r


def a_(F, s0, s1, z0, z1, d, nom):
    aplat(F, s0, s1, z0, z1, d, 'italiens032-' + nom)


def marquise(F, s0, s1, z, saillie, pente, teinte, ep=0.3, front=None):
    """Auvent profond : dessus incliné, bandeau de front, joues ; `front` : la plaque posée sur le bas du bandeau (sinon la teinte)."""
    u0, u1, v0, v1 = F.R.uv('italiens032-' + teinte, 0.25, 0.75, 0.25, 0.75); zm = z + ep + pente
    F.E._verser(F.E.rasant, [F.q(s0, saillie, z + ep), F.q(s1, saillie, z + ep), F.q(s1, 0.05, zm), F.q(s0, 0.05, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    a_(F, s0, s1, z, z + ep, saillie, teinte)
    if front: m = (s0 + s1) / 2; F.mur(m - 1.3, m + 1.3, z - 0.1, z + 0.34, saillie + 0.01, 'italiens032-' + front)
    for s, g in ((s0, -1), (s1, 1)):
        F.E.rel([F.q(s, 0.05, z), F.q(s, saillie, z), F.q(s, saillie, z + ep), F.q(s, 0.05, zm)], (F.t[0] * g, F.t[1] * g, 0), NOIR, 1.0)


def hotel(F, s0, s1, H):
    """Auvent gris à plaque « HOTEL » sur une porte étroite, plantes des deux côtés ; nom en relief sur le mur au premier, grande enseigne verticale à droite."""
    L = s1 - s0; m = s0 + L * 0.5
    a_(F, s0, s1, 0.0, H, 0.02, 'pierre')
    # la porte : bois clair vitré sous une imposte sombre
    a_(F, s0 + 1.35, s0 + 2.65, 0.0, 2.9, 0.03, 'sombre')
    a_(F, s0 + 1.45, s0 + 2.55, 0.0, 2.3, 0.04, 'bois')
    F.verre(s0 + 1.6, s0 + 2.4, 0.3, 2.1, 0.05, False)
    for s in (s0 + 0.75, s0 + 3.25): F.mur(s - 0.6, s + 0.6, 0.0, 2.7, 0.08, 'italiens032-plantes')
    marquise(F, s0 + 0.55, s0 + 3.45, 2.85, 1.15, 0.3, 'gris', ep=0.48, front='marquise')
    # le premier étage : le mur blanc avancé devant le relief, le nom à même
    a_(F, s0, s1, 3.5, 4.8, 0.34, 'pierre')
    F.mur(m - 2.8, m + 2.8, 3.92, 4.64, 0.345, 'italiens032-pierre-nom')
    # la verticale et son cartouche
    drapeau(F, s1 - 0.5, 6.15, 'italiens032-vertical', 0.85, 3.8, ROUGE, 0.45)
    drapeau(F, s1 - 0.5, 5.68, 'italiens032-london', 1.15, 0.38, BLANC, 0.45)


def cinema(F, s0, s1, H):
    """Deux murs de cases et un totem sous un auvent blanc, un pilier clair, l'entrée sombre sous une frise claire ; au-dessus un grand panneau pâle et le bandeau du nom."""
    L = s1 - s0
    X = lambda f: s0 + f * L
    a_(F, s0, s1, 0.0, H, 0.02, 'pierre')
    a_(F, X(0.02), X(0.68), 0.35, 3.05, 0.04, 'cadre')
    F.mur(X(0.035), X(0.32), 0.55, 2.95, 0.06, 'italiens032-cases')
    F.mur(X(0.34), X(0.405), 0.1, 2.95, 0.12, 'italiens032-totem')
    F.mur(X(0.42), X(0.665), 0.55, 2.95, 0.06, 'italiens032-noires')
    marquise(F, X(0.02), X(0.68), 3.0, 0.7, 0.16, 'auvent', ep=0.42)
    # l'entrée : ouverte et sombre après un pilier, deux affiches claires sur pied et un cordon
    a_(F, X(0.73), s1, 0.0, 2.75, 0.03, 'cadre')
    a_(F, X(0.75), s1 - 0.15, 0.0, 2.6, 0.05, 'gris')
    for f in (0.82, 0.93): a_(F, X(f) - 0.04, X(f) + 0.04, 0.0, 2.6, 0.07, 'cadre')
    for f in (0.765, 0.875): a_(F, X(f) - 0.2, X(f) + 0.2, 0.9, 1.6, 0.3, 'voile')
    a_(F, X(0.75), X(0.97), 0.95, 1.05, 0.42, 'cordon')
    a_(F, X(0.71), s1 - 0.05, 2.72, 2.9, 0.5, 'anthracite')
    F.mur(X(0.69), s1 - 0.05, 2.9, 3.9, 0.08, 'italiens032-ecran')
    # au premier étage : le panneau pâle, puis le bandeau anthracite qui avance, avec le nom
    c = X(0.72)
    a_(F, c - 2.45, c + 2.45, 3.95, 6.32, 0.3, 'anthracite')
    F.mur(c - 2.2, c + 2.2, 4.05, 6.25, 0.32, 'italiens032-ecran')
    F.bloc(c - 2.5, c + 2.5, 0.02, 0.62, 6.32, 7.34, ANTHRACITE, 'fhbgd')
    F.mur(c - 2.3, c + 2.3, 6.37, 7.29, 0.63, 'italiens032-ciname')


FACADES = {'ita32-hotel': hotel, 'ita32-cinema': cinema}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'ita32-hotel': ((0.0, 2.9, -0.03, (150, 140, 120)), (2.9, 3.3, 0.05, GRIS), (3.3, None, 0.02, PIERRE)),
        'ita32-cinema': ((0.0, 3.0, -0.03, (104, 100, 88)), (3.0, 3.5, 0.05, AUVENT), (3.5, None, 0.02, ANTHRACITE))}
