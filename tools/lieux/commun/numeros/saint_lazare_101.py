"""101, rue Saint-Lazare (lieu `havre`, T971). Vu sur les photos Panoramax du 13 août et du 23 juillet 2025, regardées seulement.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Flan's, à gauche (`flambelle`) : la brasserie de tartes flambées
  police : « Flan's » en script rond et gras, penché, blanc ; sur le store et sur la marquise noire qui le surmonte
  couleurs : store ocre-jaune, marquise et cadres noirs, lettres blanches
  forme en gros : glaces et porte sur 4 m, store en pente sur toute la largeur, marquise au-dessus
  enseigne sur la rue : la marquise noire
  signes distinctifs : le store jaune, les petits mots inclinés collés sur la vitre sombre

Cinéma 5 Caumartin, à droite (même clef) : nom réel, salle indépendante
  police : « CINEMA » en capitales très grasses à bouts ronds, bleu nuit à liseré bleu vif, sur blanc ; « 5 Caumartin » en néon cursif orange ; « 5 CAUMARTIN » une lettre par case blanche sur noir
  couleurs : blanc, bleu, orange, façade noire
  forme en gros : rangée d'affiches en haut, hall sombre ouvert en bas, pilastre de pierre à droite
  enseigne sur la rue : le grand panneau « CINEMA » en avant de la façade
  signes distinctifs : les quatre affiches, le hall en retrait, le chevalet devant l'entrée

Frie, après la porte de l'immeuble (`libre`, ajoutée) : le téléphone
  police : « FRIE » en capitales droites, orange, à même la pierre (l'écriture penchée en bas de casse copiait l'emblème vu)
  couleurs : orange vif, pierre claire au-dessus, vitrine et cadres noirs
  forme en gros : grande glace à affiche à gauche, bloc noir plus haut à droite, l'entrée sous un bandeau mat
  enseigne sur la rue : aucune
  signes distinctifs : le grand mot orange sur la pierre claire, l'affiche d'un téléphone bleuté"""
from PIL import ImageDraw

from devantures_outils import Panneau, aplat, creux, souple
from enseignes_rue import SUR, ecrire, large
from zones_outils import SLAB_H

LIEU = 'havre'
LIGNES = {'libre': dict(place=[[94.3, 138.8], 6.4], metier='telephones', rang='T')}

NOIR, BLANC, OCRE, PIERRE = (22, 20, 22), (244, 243, 238), (218, 154, 50), (214, 196, 166)
BLEU, NEON, ORANGE, CADRE = (18, 24, 104), (255, 112, 14), (255, 108, 0), (30, 28, 30)
VIF, SOMBRE = (40, 90, 240), (46, 36, 34)
# une seule plaque de teintes : chaque aplat y lit sa case
TEINTES = ('noir', 'blanc', 'ocre', 'pierre', 'sombre', 'gris', 'bleu', 'ombre')
COULEURS = (NOIR, BLANC, OCRE, PIERRE, SOMBRE, (140, 140, 142), BLEU, (184, 126, 40))

# le script de l'enseigne et celui du mot orange : traits à nous, x-hauteur 0,6, capitale 1
SCRIPT = {
    'F': (0.62, [[(0.02, 0.86), (0.2, 1.0), (0.45, 0.94), (0.68, 1.0)], [(0.34, 0.95), (0.27, 0.45), (0.15, 0.04), (0.0, 0.05)], [(0.14, 0.5), (0.34, 0.52), (0.48, 0.56)]]),
    'l': (0.3, [[(0.0, 0.3), (0.2, 0.65), (0.28, 0.95), (0.19, 0.98), (0.12, 0.6), (0.11, 0.1), (0.18, 0.01), (0.28, 0.12)]]),
    'a': (0.52, [[(0.42, 0.45), (0.3, 0.6), (0.12, 0.5), (0.03, 0.2), (0.12, 0.02), (0.3, 0.12), (0.42, 0.55)], [(0.42, 0.55), (0.36, 0.12), (0.42, 0.01), (0.54, 0.13)]]),
    'n': (0.56, [[(0.08, 0.6), (0.01, 0.0)], [(0.04, 0.35), (0.22, 0.6), (0.38, 0.54), (0.36, 0.14), (0.42, 0.01), (0.54, 0.14)]]),
    "'": (0.18, [[(0.16, 0.98), (0.08, 0.74)]]),
    's': (0.42, [[(0.36, 0.52), (0.25, 0.6), (0.12, 0.48), (0.2, 0.32), (0.3, 0.18), (0.18, 0.02), (0.0, 0.08)]]),
    'f': (0.44, [[(0.5, 0.94), (0.36, 1.0), (0.25, 0.82), (0.17, 0.3), (0.06, -0.25), (-0.06, -0.34)], [(0.05, 0.55), (0.42, 0.58)]]),
    'r': (0.42, [[(0.13, 0.62), (0.03, 0.0)], [(0.09, 0.34), (0.22, 0.57), (0.4, 0.57)]]),
    'e': (0.52, [[(0.08, 0.3), (0.42, 0.36), (0.42, 0.54), (0.28, 0.62), (0.12, 0.5), (0.04, 0.22), (0.14, 0.02), (0.3, 0.02), (0.44, 0.12)]]),
    '5': (0.46, [[(0.4, 0.98), (0.14, 0.96), (0.08, 0.6), (0.28, 0.66), (0.4, 0.45), (0.3, 0.08), (0.02, 0.06)]]),
    'C': (0.6, [[(0.54, 0.84), (0.4, 1.0), (0.18, 0.86), (0.02, 0.45), (0.08, 0.08), (0.28, 0.0), (0.48, 0.16)]]),
    'u': (0.54, [[(0.08, 0.6), (0.01, 0.16), (0.14, 0.0), (0.32, 0.14), (0.4, 0.6)], [(0.4, 0.6), (0.34, 0.14), (0.4, 0.01), (0.52, 0.13)]]),
    'm': (0.8, [[(0.08, 0.6), (0.01, 0.0)], [(0.04, 0.35), (0.2, 0.6), (0.34, 0.5), (0.3, 0.0)], [(0.33, 0.35), (0.5, 0.6), (0.64, 0.5), (0.6, 0.14), (0.66, 0.01), (0.78, 0.14)]]),
    't': (0.36, [[(0.2, 0.88), (0.1, 0.14), (0.18, 0.01), (0.34, 0.12)], [(0.02, 0.6), (0.34, 0.62)]]),
    'i': (0.24, [[(0.1, 0.6), (0.04, 0.12), (0.1, 0.01), (0.22, 0.14)], [(0.17, 0.86), (0.15, 0.78)]]),
    ' ': (0.3, []),
}


def script(p, x0, x1, z, h, texte, c, e=0.14, pente=0.12):
    """`texte` de `x0` à `x1`, pied en `z`, à traits ronds."""
    kx = (x1 - x0) / sum(SCRIPT[q][0] + 0.06 for q in texte); x = x0; w = e * h * p.k

    def trait(Q):
        R = [p.P(x + s * kx + pente * v * h, z + v * h) for s, v in Q]; p.d.line(R, fill=c, width=round(w), joint='curve')
        for X, Y in R: p.d.ellipse([X - w / 2, Y - w / 2, X + w / 2, Y + w / 2], fill=c)

    for i, q in enumerate(texte):
        for Q in SCRIPT[q][1]: trait(souple(Q) if len(Q) > 2 else Q)
        x += (SCRIPT[q][0] + 0.06) * kx


def mot(p, x0, x1, z, h, texte, c, e=0.14, esp=0.22, pente=0.0):
    """`texte` au trait égal, serré ou étiré pour tenir de `x0` à `x1`."""
    d = ImageDraw.Draw(p.im); n = large(texte, esp, e) * h
    from PIL import Image
    s = Image.new('L', (round((n + h * (e + pente + 0.2)) * p.k), round(h * 1.5 * p.k)), 0)
    ecrire(ImageDraw.Draw(s), (h * e / 2 + 0.02) * p.k, h * 1.2 * p.k, h * p.k, texte, 255, e=e, esp=esp, pente=pente)
    s = s.crop(s.getbbox()); X0, Y1 = p.P(x0, z); X1, Y0 = p.P(x1, z + h)
    s = s.resize((round(X1 - X0), round(Y1 - Y0)), Image.LANCZOS); p.im.paste(c, (round(X0), round(Y0)), s)


def lisere(p, x0, x1, z, h, texte, dehors, dedans, e0, e1, esp):
    """Capitales grasses à bouts ronds, d'une teinte `dedans` cernée de `dehors` : les deux tracés ont les mêmes axes."""
    from PIL import Image
    taille = (round((large(texte, esp, e0) + 0.4) * h * p.k), round(1.6 * h * p.k)); M = []
    for e in (e0, e1):
        s = Image.new('L', taille, 0); ecrire(ImageDraw.Draw(s), 0.2 * h * p.k, 1.3 * h * p.k, h * p.k, texte, 255, e=e, esp=esp + 0.8 * (e0 - e)); M.append(s)
    boite_ = M[0].getbbox(); X0, Y1 = p.P(x0, z); X1, Y0 = p.P(x1, z + h)
    for s, c in zip(M, (dehors, dedans)): p.im.paste(c, (round(X0), round(Y0)), s.crop(boite_).resize((round(X1 - X0), round(Y1 - Y0)), Image.LANCZOS))


def penche(p, x, z, l, h, angle, texte, main=False):
    """Un petit mot blanc, incliné de `angle` degrés, son milieu en (`x`, `z`)."""
    from PIL import Image
    q = Panneau(l, h, p.k / SUR, (0, 0, 0))
    (script if main else mot)(q, 0.04, l - 0.08, h * 0.14, h * 0.68, texte, (255, 255, 255), 0.17)
    s = q.im.convert('L').rotate(angle, resample=Image.BICUBIC, expand=True); X, Y = p.P(x, z)
    p.im.paste(BLANC, (round(X - s.width / 2), round(Y - s.height / 2)), s)


def images():
    t = Panneau(1.6, 0.2, 20, NOIR)
    for k, c in enumerate(COULEURS): t.rect(0.2 * k, 0, 0.2 * k + 0.2, 0.2, c)
    r = {'stl101-teintes': t.fini()}
    # « Flan's » : blanc sur ocre (le store), blanc sur noir (la marquise)
    for nom, fond in (('stl101-store', OCRE), ('stl101-marquise', NOIR)):
        p = Panneau(1.7, 0.5, 30, fond); script(p, 0.16, 1.5, 0.07, 0.36, "Flan's", BLANC, 0.15); r[nom] = p.fini()
    # « 5 CAUMARTIN » : une case blanche par lettre
    p = Panneau(2.0, 0.6, 30, NOIR)
    for x, z, q in [(0.91, 0.32, '5'), *((0.1 + 0.2 * k, 0.04, q) for k, q in enumerate('CAUMARTIN'))]:
        p.rect(x, z, x + 0.18, z + 0.24, BLANC); mot(p, x + (0.06 if q == 'I' else 0.03), x + (0.12 if q == 'I' else 0.15), z + 0.04, 0.16, q, NOIR, 0.2)
    r['stl101-caumartin'] = p.fini()
    # le néon orange, cursif, sur sa marquise de verre sombre
    p = Panneau(2.2, 0.66, 25, (44, 40, 42)); script(p, 0.08, 2.08, 0.14, 0.4, '5 Caumartin', NEON, 0.13, 0.16)
    r['stl101-neon'] = p.fini()
    p = Panneau(2.7, 1.45, 23, BLANC); lisere(p, 0.12, 2.58, 0.13, 1.19, 'CINEMA', VIF, BLEU, 0.26, 0.17, 0.09); r['stl101-cinema'] = p.fini()
    # quatre affiches sans un mot : fonds sombres et colorés, cadres noirs
    p = Panneau(4.3, 1.2, 8, NOIR)
    for k, (fond, a, b) in enumerate((((44, 96, 124), (214, 150, 70), (200, 212, 214)), ((112, 36, 44), (226, 176, 60), (40, 26, 30)), ((28, 62, 52), (196, 84, 50), (216, 200, 160)), ((178, 104, 36), (60, 34, 70), (228, 196, 120)))):
        x = 0.1 + 1.06 * k; p.rect(x, 0.08, x + 0.9, 1.12, fond); p.d.ellipse([*p.P(x + 0.16, 0.92), *p.P(x + 0.72, 0.36)], fill=a); p.rect(x + 0.1, 0.18, x + 0.8, 0.28, b)
    r['stl101-affiches'] = p.fini()
    # « FRIE » à même la pierre : le haut du mur entier lit un coin de cette plaque (`pierre`), donc aucun cartouche
    p = Panneau(2.6, 0.72, 28, PIERRE); mot(p, 0.2, 2.4, 0.13, 0.46, 'FRIE', (255, 118, 0), 0.2, 0.3); r['stl101-free'] = p.fini()
    # l'affiche de la glace : un téléphone pliant ouvert (sa pliure) et un autre, plié, ses deux objectifs ; aucune marque
    p = Panneau(2.6, 2.4, 7, (26, 30, 40))
    p.d.polygon([p.P(*q) for q in ((0.25, 1.1), (0.95, 2.2), (1.85, 1.7), (1.15, 0.6))], fill=(70, 96, 134))
    p.d.polygon([p.P(*q) for q in ((0.4, 1.13), (0.99, 2.05), (1.7, 1.66), (1.11, 0.74))], fill=(150, 190, 214))
    p.d.line([p.P(0.69, 1.59), p.P(1.4, 1.2)], fill=(40, 56, 84), width=round(0.09 * p.k))
    p.d.rounded_rectangle([*p.P(0.9, 0.95), *p.P(2.4, 0.2)], 0.16 * p.k, fill=(84, 116, 158))
    for x in (1.55, 2.0): p.d.ellipse([*p.P(x - 0.02, 0.78), *p.P(x + 0.34, 0.42)], fill=(190, 204, 220)); p.d.ellipse([*p.P(x + 0.06, 0.7), *p.P(x + 0.26, 0.5)], fill=(14, 16, 24))
    p.rect(1.8, 2.08, 2.4, 2.28, (80, 140, 220))
    r['stl101-telephone'] = p.fini()
    # la vitre sombre de Flan's et ses mots collés de travers
    p = Panneau(1.6, 1.4, 22, SOMBRE); penche(p, 0.76, 1.12, 1.1, 0.36, 5, "Flan's", True); penche(p, 0.8, 0.62, 1.0, 0.24, -4, 'Happy'); penche(p, 0.8, 0.26, 0.8, 0.24, -4, 'Hour')
    r['stl101-mots'] = p.fini()
    return r


def teinte(c):
    k = TEINTES.index(c); return ('stl101-teintes', ((k + 0.25) / 8, (k + 0.75) / 8), (0.25, 0.75))


def P(F, a, b, z0, z1, d, c='noir'): aplat(F, a, b, z0, z1, d, teinte(c))


def pente(F, a, b, d0, z0, d1, z1, c):
    """Un pan incliné, du mur (`d0`, `z0`) à son bord (`d1`, `z1`), d'une teinte peinte."""
    nom, u, v = teinte(c); A, B, C, E = F.R.uv(nom, *u, *v)
    F.E._verser(F.E.rasant, [F.q(a, d1, z1), F.q(b, d1, z1), F.q(b, d0, z0), F.q(a, d0, z0)], (*F.jour, 0), None, uv=[(A, C), (B, C), (B, E), (A, E)])


def cinema_flans(F, s0, s1, H):
    """Flan's et son store jaune à gauche, le cinéma et ses affiches à droite, un pilastre."""
    import boutiques as BO
    X = lambda m: s0 + m * (s1 - s0) / 9.0
    q = BO.BOUTIQUES['flambelle']; pieces = BO.garnir(q)[3]; prof = BO.PROF[q['rang']]
    # Flan's : la salle sombre derrière la porte vitrée, puis la vitre à mots collés
    a, b = X(0.12), X(2.2)
    creux(F, a, b, SLAB_H, 2.5, 0.6, CADRE, (54, 30, 24)); F.mur(a, b, SLAB_H, 2.5, -0.58, 'stl101-affiches', (0.0, 0.01), (0.0, 0.05)); F.etaler(a, b, SLAB_H, prof, pieces, q['rang'], 0); F.verre(a, b, SLAB_H, 2.5, 0.0, False, prof)
    F.mur(X(2.32), X(3.92), 0.8, 2.2, 0.03, 'stl101-mots'); P(F, X(2.32), X(3.92), 0.0, 0.8, 0.03, 'sombre'); P(F, X(2.32), X(3.92), 2.2, 2.5, 0.03, 'sombre')
    for x in (0.0, 1.09, 2.17, 3.89): P(F, X(x), X(x) + 0.16, 0.0, 2.5, 0.05)
    P(F, s0, X(4.1), 2.5, 3.6, 0.02)
    # le store, en forte pente vers la rue, et son lambrequin
    pente(F, s0, X(4.1), 0.03, 3.42, 0.95, 2.7, 'ombre')
    F.mur(X(2.2), X(3.9), 2.2, 2.7, 0.95, 'stl101-store'); P(F, s0, X(2.2), 2.2, 2.7, 0.95, 'ocre'); P(F, X(3.9), X(4.1), 2.2, 2.7, 0.95, 'ocre')
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((s0, 0), (s0, 0.95), (X(4.1), 0.95), (X(4.1), 0))])
    # la marquise noire, en avant
    F.plat(s0, X(2.3), 0.0, 0.7, 3.62, CADRE, False); F.mur(X(0.2), X(2.1), 3.62, 4.16, 0.7, 'stl101-marquise')
    P(F, s0, X(0.2), 3.62, 4.16, 0.7); P(F, X(2.1), X(2.3), 3.62, 4.16, 0.7)
    F.joue(X(2.3), 0.0, 0.7, 3.62, 4.16, CADRE, 1); F.joue(s0, 0.0, 0.7, 3.62, 4.16, CADRE, -1)
    # le cinéma : façade noire, affiches, hall ouvert
    a, b = X(4.1), X(8.55)
    P(F, a, b, 2.2, 3.55, 0.02); F.mur(a + 0.06, b - 0.06, 2.3, 3.45, 0.04, 'stl101-affiches')
    creux(F, X(4.45), X(8.3), SLAB_H, 2.2, 0.95, CADRE, (20, 14, 14))
    F.mur(X(4.7), X(6.5), 0.75, 1.8, -0.92, 'stl101-affiches', (0.5, 1.0)); F.mur(X(6.8), X(7.8), 0.55, 1.85, -0.92, 'stl101-affiches', (0.25, 0.5))
    for x, y in ((a, X(4.45)), (X(8.3), b)): P(F, x, y, 0.0, 2.2, 0.03)
    P(F, X(5.3), X(5.9), 0.3, 1.25, 0.45, 'blanc'); P(F, X(5.38), X(5.82), 0.65, 1.15, 0.46, 'ocre')     # le chevalet
    # les trois noms du cinéma
    F.mur(X(2.35), X(4.35), 2.98, 3.58, 0.9, 'stl101-caumartin')
    F.mur(X(3.55), X(5.95), 3.6, 4.32, 0.45, 'stl101-neon')
    F.mur(X(5.95), X(8.65), 3.12, 4.57, 0.55, 'stl101-cinema'); F.plat(X(5.95), X(8.65), 0.02, 0.55, 3.12, CADRE, False)
    P(F, b, s1, 0.0, H, 0.12, 'pierre')


def telephone(F, s0, s1, H):
    """La pierre claire au-dessus et son mot orange ; une grande glace, la pièce de série et l'affiche suspendue à 25 cm derrière elle ; puis le bloc noir de l'entrée, plus haut."""
    import boutiques as BO
    q = BO.BOUTIQUES['libre']; fond, sol, mur, pieces = BO.garnir(q); prof = BO.PROF[q['rang']]
    X = lambda m: s0 + m * (s1 - s0) / 6.4
    a, m, b = X(0.3), X(3.3), X(6.1)
    pierre = ('stl101-free', (0.01, 0.04), (0.3, 0.6))
    aplat(F, s0, a, 0.0, 2.65, 0.08, pierre); aplat(F, s0, m, 2.65, 3.0, 0.08, pierre)
    x, y = X(0.42), X(3.18)
    P(F, a, m, 0.0, 0.3, 0.02); P(F, a, m, 2.55, 2.65, 0.02); P(F, a, x, 0.3, 2.55, 0.02); P(F, y, m, 0.3, 2.55, 0.02)
    F.boite(x, y, 0.3, 2.55, prof, fond, sol, mur); F.verre(x, y, 0.3, 2.55, 0.0, False, prof)
    F.mur(x, x + 1.95, 0.5, 2.3, -0.25, 'stl101-telephone'); F.etaler(x + 2.0, y, 0.3, prof, pieces, q['rang'], 0)
    creux(F, m + 0.1, b - 0.1, SLAB_H, 2.5, 0.62, CADRE, (40, 34, 34)); F.etaler(m + 0.15, b - 0.15, SLAB_H, prof, pieces, q['rang'], 1); F.verre(m + 0.1, b - 0.1, SLAB_H, 2.5, -0.06, False)
    for x in (m, (m + b) / 2 - 0.04): P(F, x, x + 0.1, 0.0, 2.5, 0.04)
    P(F, b - 0.1, s1, 0.0, 2.5, 0.04)
    P(F, m, s1, 2.5, 3.0, 0.05, 'sombre')                                                  # le bandeau mat
    aplat(F, s0, s1, 3.0, 4.45, 0.07, pierre); F.mur(X(3.35), X(3.35) + 2.6, 3.1, 3.82, 0.1, 'stl101-free')


FACADES = {'flambelle': cinema_flans, 'libre': telephone}
LOIN = {c: () for c in FACADES}
