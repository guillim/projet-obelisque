"""11, boulevard des Italiens (lieu `montmartre`, T883). `qui_est_la.py` (29 déc. 2026) : « Café Le Marivaux » (photo du 29 oct. 2026, Sirene et la Ville ; absent d'OpenStreetMap au numéro : à confirmer), indépendant, son vrai nom ;
le caviste (OpenStreetMap du 3 sept. 2026 et photo) est une marque : VINICOLAS (`commerces.md`) ; « merci Jérôme ! » (photo et Sirene ; à confirmer). Vu sur les photos Panoramax du 29 oct. 2026, regardées seulement.
Parts de la largeur depuis le bord gauche vu de la rue. Ni étages ni porte de l'immeuble. La terrasse n'est pas en volume.

Café (`mita11-cafe`, à l'angle de la rue de Marivaux, à droite)
  police : « LE MARIVAUX » en capitales sans empattement grasses et serrées, blanc rosé, sur le bandeau vert-noir au-dessus du premier niveau, à peu près au milieu ; « CAFE », « LE MARIVAUX » et « RESTAURANT » blancs sur le lambrequin
  couleurs : store rouge franc à filet doré, bandeau vert-noir, montants bruns et laiton, salle très sombre à lueurs chaudes, chaises rouges
  forme en gros : deux niveaux : baies sombres sous un long store rouge profond ; au-dessus, un entresol vitré sombre et, à gauche, une ardoise noire à lettres dorées ; puis le bandeau noir
  enseigne sur la rue : « FONDUE RACLETTE » en potence à gauche, lettres orange et jaunes autour d'une marmite
  signes distinctifs : les petites lampes rouges sous le store, les noms blancs sur le store et sur le bandeau

Caviste (`mita11-caviste`, au milieu)
  police : « VINICOLAS » en capitales à empattements dorées dans un cartouche arrondi à double filet doré, un peu à gauche du milieu
  couleurs : devanture rouge bordeaux, or, vitres sombres
  forme en gros : étroit ; montants rouges, porte ouverte au milieu, petit store rouge à droite au lambrequin à lettres et ligne dorées, plaque jaune au pilier gauche, plinthe rouge
  enseigne sur la rue : petite enseigne carrée rouge à lettre dorée en potence à gauche
  signes distinctifs : le cartouche doré, le petit store
  (le 29 oct. 2026, des panneaux de contreplaqué bouchent les glaces : provisoire, non dessiné)

Boulangerie (`mita11-boulangerie`, à gauche, après la porte)
  police : « merci jérôme ! » en bas de casse crème rosé, petites et rondes, à droite du milieu du bandeau noir
  couleurs : devanture noir franc, pierre claire autour, reflets clairs sur les vitres
  forme en gros : front étroit ; bandeau plat débordant, vitrine à gauche, porte très en retrait au milieu, pilier noir à droite, puis pilier de pierre
  enseigne sur la rue : aucune
  signes distinctifs : le globe blanc rond à droite de l'entrée, le porte-menu blanc incliné"""
from devantures_outils import Panneau, aplat, uni, drapeau
from enseignes_rue import ecrire, large

LIEU = 'montmartre'

ROUGE, NOIR, CREME, BORDEAUX, OR = (184, 24, 30), (20, 19, 20), (196, 178, 136), (142, 24, 38), (232, 182, 70)
VERT, JAIS = (15, 29, 14), (25, 14, 3)   # le bandeau vert-noir du café ; le noir franc de « merci jérôme ! »


def mot(t, x, z, h, texte, c, e, esp=0.14, genre='baton', l=None, ombre=None):
    """`texte` centré sur `x`, pied en `z`, capitales de `h` ; serré à `l` mètres au plus. `ombre` : un liseré derrière."""
    w = large(texte, esp, e) * h; k = min(1.0, l / w) if l else 1.0; h *= k; w *= k
    if ombre: ecrire(t.d, *t.P(x - w / 2, z), h * t.k, texte, ombre, e * 1.5, esp, genre)
    ecrire(t.d, *t.P(x - w / 2, z), h * t.k, texte, c, e, esp, genre)


def lueurs(t, L):
    for x, z, a, c in L: t.d.ellipse([*t.P(x - a / 2, z + a / 3), *t.P(x + a / 2, z - a / 3)], fill=c)


def images():
    r = {'italiens011-' + n: uni(c) for n, c in (('rouge', ROUGE), ('noir', NOIR), ('creme', CREME), ('bordeaux', BORDEAUX), ('or', OR), ('lampe', (255, 112, 62)), ('bois', (40, 28, 24)), ('pierre', (206, 190, 160)), ('vert', VERT), ('jais', JAIS), ('store', (168, 30, 48)), ('jaune', (255, 196, 0)), ('huisserie', (74, 56, 38)))}
    # le café : le grand nom rose à liseré rouge
    t = Panneau(3.9, 0.66, 40, VERT); mot(t, 1.95, 0.09, 0.48, 'LE MARIVAUX', (250, 228, 222), 0.2, 0.11, l=3.72)
    mot(t, 1.95, 0.09, 0.48, 'LE MARIVAUX', (255, 242, 236), 0.15, 0.11, l=3.72); r['italiens011-nom'] = t.fini()
    # le lambrequin rouge : filet doré en haut, deux noms blancs
    t = Panneau(8.8, 0.46, 30, ROUGE); t.rect(0, 0.41, 8.8, 0.46, (238, 186, 90))
    mot(t, 1.4, 0.07, 0.28, 'CAFE', (248, 242, 234), 0.2, l=1.5); mot(t, 5.45, 0.07, 0.29, 'LE MARIVAUX', (248, 242, 234), 0.2, 0.1, l=2.8); mot(t, 7.95, 0.1, 0.18, 'RESTAURANT', (248, 232, 214), 0.17, 0.1, l=1.6); r['italiens011-lambrequin'] = t.fini()
    # la salle : très sombre, lueurs chaudes inégales ; au bas, les dossiers rouges de la terrasse
    t = Panneau(9.0, 2.5, 8, (22, 14, 11))
    lueurs(t, ((0.8, 1.7, 0.5, (96, 56, 26)), (2.1, 1.5, 0.22, (255, 196, 110)), (3.3, 1.2, 0.7, (62, 38, 22)), (4.6, 1.85, 0.2, (232, 150, 70)), (5.5, 1.4, 0.45, (112, 62, 30)), (6.7, 1.9, 0.18, (255, 210, 140)), (7.9, 1.3, 0.6, (70, 46, 24))))
    for x, h, c in ((0.5, 0.82, (132, 30, 32)), (1.35, 0.74, (150, 40, 36)), (2.5, 0.86, (110, 24, 28)), (3.6, 0.72, (148, 112, 66)), (4.3, 0.84, (136, 32, 34)), (5.6, 0.78, (120, 28, 30)), (6.5, 0.86, (146, 108, 62)), (7.4, 0.76, (134, 30, 32)), (8.4, 0.82, (112, 26, 28))):
        t.d.ellipse([*t.P(x - 0.27, h), *t.P(x + 0.27, h - 0.42)], fill=c); t.rect(x - 0.22, 0.12, x - 0.13, h - 0.3, c); t.rect(x + 0.13, 0.12, x + 0.22, h - 0.3, c)
    r['italiens011-salle'] = t.fini()
    # l'entresol : glaces sombres aux reflets pâles, l'ardoise à lettres dorées à gauche
    t = Panneau(9.0, 0.9, 24, (24, 24, 18))
    # des glaces presque noires, quelques reflets inégaux de la façade d'en face
    for u, w, z0, z1, c in ((2.25, 0.34, 0.2, 0.83, (116, 112, 100)), (3.15, 0.14, 0.07, 0.5, (74, 80, 86)), (3.8, 0.55, 0.34, 0.83, (138, 130, 112)), (5.35, 0.2, 0.07, 0.62, (92, 96, 100)), (6.3, 0.62, 0.45, 0.83, (64, 70, 60)), (7.95, 0.3, 0.12, 0.74, (104, 96, 80))):
        t.rect(u, z0, u + w, z1, c); t.rect(u + 0.07, z0, u + 0.11, z1 - 0.1, (34, 34, 30))
    for u, w in ((2.12, 0.08), (2.75, 0.04), (3.55, 0.1), (4.7, 0.05), (5.75, 0.09), (7.35, 0.05), (8.45, 0.08)): t.rect(u, 0.05, u + w, 0.85, (92, 76, 50))
    t.rect(0.12, 0.05, 1.85, 0.86, (16, 15, 15)); mot(t, 0.98, 0.5, 0.25, 'Happy', (222, 180, 90), 0.15, 0.1, 'main', l=1.5); mot(t, 0.98, 0.2, 0.22, 'Hours', (222, 180, 90), 0.15, 0.1, 'main', l=1.5)
    r['italiens011-entresol'] = t.fini()
    # la potence : marmite bleu gris sur flamme rouge, mots orange et jaunes
    t = Panneau(0.9, 1.3, 40, (30, 22, 24))
    mot(t, 0.45, 1.05, 0.18, 'FONDUE', (255, 176, 40), 0.22, 0.1, l=0.84); mot(t, 0.45, 0.07, 0.17, 'RACLETTE', (255, 214, 60), 0.22, 0.1, l=0.84)
    t.d.ellipse([*t.P(0.14, 0.66), *t.P(0.76, 0.28)], fill=(204, 44, 34)); t.d.rounded_rectangle([*t.P(0.2, 0.92), *t.P(0.7, 0.45)], radius=0.12 * t.k, fill=(104, 126, 150)); t.rect(0.16, 0.86, 0.74, 0.96, (222, 190, 60))
    t.rect(0.41, 0.6, 0.49, 0.82, (232, 230, 224)); t.rect(0.34, 0.67, 0.56, 0.75, (232, 230, 224)); r['italiens011-potence'] = t.fini()
    # le caviste : cartouche doré
    t = Panneau(3.6, 0.82, 40, BORDEAUX)
    t.d.rounded_rectangle([*t.P(0.04, 0.78), *t.P(3.56, 0.04)], radius=0.16 * t.k, outline=(255, 204, 0), width=round(0.065 * t.k))
    mot(t, 1.8, 0.17, 0.5, 'VINICOLAS', (255, 208, 0), 0.23, 0.34, 'plume', l=3.28); r['italiens011-cartouche'] = t.fini()
    t = Panneau(1.9, 0.36, 40, BORDEAUX); t.rect(0, 0.02, 1.9, 0.07, (255, 200, 30)); mot(t, 0.95, 0.14, 0.17, 'Vins - Champagnes', (255, 206, 60), 0.19, 0.08, l=1.8); r['italiens011-bavette'] = t.fini()
    t = Panneau(0.55, 0.55, 40, BORDEAUX); t.d.rectangle([*t.P(0.04, 0.51), *t.P(0.51, 0.04)], outline=OR, width=round(0.045 * t.k)); mot(t, 0.275, 0.12, 0.31, 'V', (255, 208, 90), 0.2, genre='plume'); r['italiens011-carre'] = t.fini()
    # ses glaces : sombres, des rangs de bouteilles à peine éclairés
    t = Panneau(4.4, 2.2, 14, (26, 17, 15))
    for z in (0.55, 1.05, 1.55):
        t.rect(0.2, z - 0.05, 4.2, z, (74, 48, 30))
        for k in range(17): x = 0.28 + 0.235 * k; t.rect(x, z, x + 0.09, z + 0.24 + 0.05 * (k * 3 % 3), ((70, 30, 30), (38, 56, 32), (110, 72, 34), (48, 26, 24))[(k * 5 + int(z * 2)) % 4])
    lueurs(t, ((1.0, 1.85, 0.4, (170, 112, 52)), (3.2, 1.9, 0.25, (240, 190, 110))))
    r['italiens011-cave'] = t.fini()
    # « merci jérôme ! » : le nom crème rosé sur le bandeau noir franc
    t = Panneau(2.4, 0.5, 40, JAIS); mot(t, 1.2, 0.14, 0.29, 'merci jérôme !', (255, 198, 164), 0.18, 0.1, l=2.3); r['italiens011-jerome'] = t.fini()
    # les vitres noires et leurs reflets clairs verticaux ; l'affiche claire au bas de la vitrine
    t = Panneau(1.4, 2.0, 24, (23, 13, 3))
    for u, w, z0, z1, c in ((0.2, 0.09, 0.3, 1.9, (150, 156, 150)), (0.38, 0.04, 0.6, 1.8, (104, 110, 108)), (0.95, 0.16, 0.9, 1.95, (84, 88, 82)), (1.02, 0.04, 0.9, 1.95, (170, 172, 160))): t.rect(u, z0, u + w, z1, c)
    r['italiens011-vitre'] = t.fini()
    t = Panneau(0.6, 0.8, 24, (206, 204, 196))
    for k, w in enumerate((0.4, 0.46, 0.3, 0.42, 0.26)): t.rect(0.08, 0.64 - 0.12 * k, 0.08 + w, 0.68 - 0.12 * k, (60, 66, 84))
    r['italiens011-menu'] = t.fini()
    # le globe, rond, sur le noir du pilier
    t = Panneau(0.5, 0.5, 48, JAIS); t.d.ellipse([*t.P(0.04, 0.46), *t.P(0.46, 0.04)], fill=(255, 250, 236)); r['italiens011-boule'] = t.fini()
    return r


def pente(F, a, b, zm, zb, d1, nom):
    """Toile inclinée, du mur (`zm`) au bord (`zb`, saillie `d1`)."""
    u0, u1, v0, v1 = F.R.uv(nom, 0.25, 0.75, 0.25, 0.75)
    F.E._verser(F.E.rasant, [F.q(a, d1, zb), F.q(b, d1, zb), F.q(b, 0.1, zm), F.q(a, 0.1, zm)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def flancs(F, a, b, zm, zb, d1, c, h):
    for s, g in ((a, -1), (b, 1)): F.E.rel([F.q(s, 0.1, zm), F.q(s, d1, zb), F.q(s, d1, zb - h)], (F.t[0] * g, F.t[1] * g, 0), c)


def cafe(F, s0, s1, H):
    L = s1 - s0; X = lambda f: s0 + f * L
    F.mur(s0, s1, 0.0, 2.5, -0.14, 'italiens011-salle'); F.verre(s0, s1, 0.95, 2.5, 0.0, False)
    for f in (0.0, 0.2, 0.47, 0.72, 0.987): aplat(F, X(f), X(f) + 0.11, 0.0, 2.6, 0.05, 'italiens011-noir')
    aplat(F, s0, s1, 2.5, 3.08, 0.04, 'italiens011-vert')
    # l'entresol et ses montants crème
    F.mur(s0, s1, 3.08, 3.98, 0.05, 'italiens011-entresol')
    for f, w in ((0.235, 0.14), (0.55, 0.09), (0.76, 0.14), (0.975, 0.11)): aplat(F, X(f), X(f) + w, 3.08, 3.98, 0.1, 'italiens011-huisserie')
    # le bandeau noir, son filet orange, le grand nom vers l'angle
    aplat(F, s0, s1, 3.98, 4.74, 0.2, 'italiens011-vert'); F.plat(s0, s1, 0.0, 0.2, 3.98, VERT, False); F.plat(s0, s1, 0.0, 0.2, 4.74, VERT)
    a = X(0.54) - 1.95; aplat(F, s0, s1, 3.98, 4.03, 0.215, 'italiens011-huisserie'); F.mur(a, a + 3.9, 4.03, 4.69, 0.22, 'italiens011-nom')
    if H > 4.74: aplat(F, s0, s1, 4.74, H, 0.03, 'italiens011-creme')
    # le long store rouge, profond
    g0, g1 = X(0.008), X(0.992); pente(F, g0, g1, 3.06, 2.5, 1.35, 'italiens011-rouge'); flancs(F, g0, g1, 3.06, 2.5, 1.35, ROUGE, 0.46)
    F.mur(g0, g1, 2.04, 2.5, 1.35, 'italiens011-lambrequin')
    for k in range(9):
        x = g0 + 0.45 + (g1 - g0 - 0.9) * k / 8 + 0.07 * (k * 7 % 3 - 1); aplat(F, x - 0.06, x + 0.06, 1.91, 2.02, 1.34, 'italiens011-lampe')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.14, 0.1, 0.0, 3.98, VERT, g)
    drapeau(F, s0 + 0.12, 3.2, 'italiens011-potence', 0.9, 1.3, (60, 44, 40), d0=0.28)


def caviste(F, s0, s1, H):
    L = s1 - s0; X = lambda f: s0 + f * L
    p0, p1 = X(0.42), X(0.66)
    F.mur(s0, p0, 0.4, 2.55, -0.1, 'italiens011-cave', (0, 0.45), (0, 1)); F.mur(p1, s1, 0.4, 2.55, -0.1, 'italiens011-cave', (0.65, 1), (0, 1)); F.verre(s0, p0, 0.4, 2.55, 0.0, False); F.verre(p1, s1, 0.4, 2.55, 0.0, False)
    aplat(F, p0, p1, 0.0, 2.55, -0.3, 'italiens011-bois'); F.joue(p0, -0.3, 0.06, 0.0, 2.55, BORDEAUX, 1); F.joue(p1, -0.3, 0.06, 0.0, 2.55, BORDEAUX, -1)
    for a, b in ((s0, p0), (p1, s1)): aplat(F, a, b, 0.0, 0.42, 0.08, 'italiens011-bordeaux'); F.plat(a, b, -0.1, 0.08, 0.42, BORDEAUX)
    for a in (s0, p0 - 0.09, p1, s1 - 0.26): aplat(F, a, a + (0.26 if a in (s0, s1 - 0.26) else 0.09), 0.42 if a in (s0, s1 - 0.26) else 0.0, 2.55, 0.09, 'italiens011-bordeaux')
    aplat(F, s0, s1, 2.55, 3.55, 0.1, 'italiens011-bordeaux'); F.plat(s0, s1, -0.1, 0.1, 2.55, (90, 16, 26), False); F.plat(s0, s1, 0.0, 0.1, 3.55, BORDEAUX)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.1, 0.1, 0.0, 3.55, BORDEAUX, g)
    if H > 3.55: aplat(F, s0, s1, 3.55, H, 0.02, 'italiens011-pierre')
    a = X(0.48) - 1.8; F.mur(a, a + 3.6, 2.7, 3.52, 0.12, 'italiens011-cartouche')
    g0, g1 = X(0.54), X(0.97); pente(F, g0, g1, 2.66, 2.32, 0.95, 'italiens011-store'); flancs(F, g0, g1, 2.66, 2.32, 0.95, (120, 18, 34), 0.36)
    F.mur(g0, g1, 1.96, 2.32, 0.95, 'italiens011-bavette')
    aplat(F, s0 + 0.01, s0 + 0.25, 1.25, 1.62, 0.11, 'italiens011-jaune')
    drapeau(F, s0 + 0.1, 2.7, 'italiens011-carre', 0.55, 0.55, OR, d0=0.2)


def boulangerie(F, s0, s1, H):
    # étroite : la pierre claire à gauche, et son pilier à droite
    a0, b0 = s0 + 2.1, s1 - 0.65; X = lambda f: a0 + f * (b0 - a0)
    aplat(F, s0, a0, 0.0, 3.2, 0.02, 'italiens011-pierre'); aplat(F, b0, s1, 0.0, 3.2, 0.14, 'italiens011-pierre'); F.joue(b0, 0.0, 0.14, 0.0, 3.2, (150, 136, 112), -1)
    p0, p1 = X(0.28), X(0.7)
    # la vitrine de gauche, son affiche ; la porte loin en retrait, ses joues et ses deux vantaux
    F.mur(a0, p0, 0.45, 2.55, -0.04, 'italiens011-vitre'); F.verre(a0, p0, 0.45, 2.45, 0.0, False); aplat(F, a0, p0, 0.0, 0.45, 0.07, 'italiens011-jais')
    F.mur(a0 + 0.25, a0 + 0.8, 0.55, 1.3, 0.02, 'italiens011-menu')
    F.mur(p0, p1, 0.0, 2.55, -0.4, 'italiens011-vitre'); F.joue(p0, -0.4, 0.06, 0.0, 2.55, (96, 74, 50), 1); F.joue(p1, -0.4, 0.06, 0.0, 2.55, (60, 46, 32), -1)
    m = (p0 + p1) / 2
    for x in (p0 + 0.14, m - 0.04, p1 - 0.22): aplat(F, x, x + 0.09, 0.0, 2.2, -0.37, 'italiens011-huisserie')
    aplat(F, p0, p1, 2.18, 2.28, -0.36, 'italiens011-huisserie'); F.plat(p0, p1, -0.4, 0.06, 0.04, (150, 136, 112))
    for x in (a0, p0 - 0.1, p1): aplat(F, x, x + 0.1, 0.0, 2.55, 0.08, 'italiens011-jais')
    # le pilier noir de droite et son globe blanc
    aplat(F, p1, b0, 0.0, 2.55, 0.06, 'italiens011-jais')
    g = X(0.79); F.mur(g - 0.25, g + 0.25, 1.82, 2.32, 0.1, 'italiens011-boule')
    # le bandeau plat, débordant, sa corniche et le nom
    aplat(F, a0, b0, 2.55, 3.2, 0.26, 'italiens011-jais'); F.plat(a0, b0, -0.4, 0.26, 2.55, (30, 22, 14), False); aplat(F, a0, b0, 3.13, 3.2, 0.29, 'italiens011-huisserie')
    for s, g in ((a0, -1), (b0, 1)): F.joue(s, 0.0, 0.26, 2.55, 3.2, JAIS, g)
    n = X(0.62) - 1.2; F.mur(n, n + 2.4, 2.61, 3.11, 0.27, 'italiens011-jerome')
    if H > 3.2: aplat(F, s0, s1, 3.2, H, 0.02, 'italiens011-pierre')
    # le porte-menu blanc, incliné, devant le pilier
    u0, u1, v0, v1 = F.R.uv('italiens011-menu', 0, 1, 0, 1); x = b0 - 0.75
    F.E._verser(F.E.rasant, [F.q(x, 0.34, 0.04), F.q(x + 0.55, 0.34, 0.04), F.q(x + 0.37, 0.16, 1.05), F.q(x - 0.18, 0.16, 1.05)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


FACADES = {'mita11-cafe': cafe, 'mita11-caviste': caviste, 'mita11-boulangerie': boulangerie}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'mita11-cafe': ((0.0, 2.05, -0.05, (34, 24, 20)), (2.05, 3.06, 0.05, ROUGE), (3.06, 3.98, 0.02, (60, 62, 68)), (3.98, 4.74, 0.04, VERT), (4.74, None, 0.02, CREME)),
        'mita11-caviste': ((0.0, 2.55, -0.05, (50, 24, 24)), (2.55, 3.55, 0.05, BORDEAUX), (3.55, None, 0.02, CREME)),
        'mita11-boulangerie': ((0.0, 2.55, -0.05, (32, 24, 16)), (2.55, 3.2, 0.05, JAIS), (3.2, None, 0.02, (206, 190, 160)))}
