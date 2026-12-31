"""113-115, rue Saint-Lazare (lieu `havre`, T971) : la brasserie 1900, sous son nom de jeu (`docs/lieux/commerces.md`).
Vu sur les photos Panoramax du 18 mai 2018, les seules à 360° là, regardées seulement. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Brasserie Morillard (`morillard`)
  police : une lettre tube fine par caisson, géométrique Art déco (O rond), blanc bleuté ; le bandeau sans texte (« SALON DE THÉ », illisible à cette taille, est omis) : le nom ne se lit qu'une fois
  couleurs : noir et anthracite, or terni au bandeau, filet violet lumineux le long de la marquise
  forme en gros : verrière sombre bombée et nervurée qui avance et monte vers la rue, frise de fer fine ; dessous le bandeau, de hautes baies sombres à montants fins, l'entrée en retrait à droite
  enseigne sur la rue : neuf caissons noirs dressés sur la marquise, la lettre de face, les flancs unis : le nom se lit une fois
  signes distinctifs : les caissons, le filet violet, la verrière, les cartes blanches collées aux glaces
Les baies ont un fond sombre uni à la place de la salle de série (reprise après le témoin) : l'intérieur est à un autre agent."""
import numpy as np

from devantures_outils import Panneau, aplat, creux, uni

LIEU = 'havre'
NOM = 'MORILLARD'
NOIR, ANTHRA, FER, FOND = (16, 16, 18), (34, 35, 38), (88, 84, 74), (8, 9, 11)
OR, TUBE, AME, VIOLET = (222, 192, 124), (140, 198, 255), (236, 248, 255), (200, 130, 255)
FACE, H_C, DOS = 0.64, 0.82, 0.3                                                     # un caisson : sa face, sa hauteur, sa profondeur
PX_C, H_B = 66, 0.4                                                        # texels par mètre des caissons ; hauteur du bandeau
SAILLIE, H_F, L_F = 1.35, 0.4, 11.4 / 8                                              # la marquise : avancée, hauteur de la frise, son motif


def arc(x, y, rx, ry, a0, a1, n=12):
    return [(float(x + rx * np.cos(np.radians(a0 + (a1 - a0) * k / n))), float(y + ry * np.sin(np.radians(a0 + (a1 - a0) * k / n)))) for k in range(n + 1)]


# les tubes des caissons, géométriques : (largeur, traits) en mètres, sur une lettre de 0,56 de haut
H_T = 0.56
TUBES = {
    'M': (0.48, [[(0.0, 0.0), (0.07, 0.56), (0.24, 0.16), (0.41, 0.56), (0.48, 0.0)]]),
    'O': (0.5, [arc(0.25, 0.28, 0.25, 0.28, 90, 450, 32)]),
    'R': (0.34, [[(0.0, 0.0), (0.0, 0.56), (0.17, 0.56)] + arc(0.17, 0.42, 0.15, 0.14, 90, -90) + [(0.0, 0.28)], [(0.15, 0.28), (0.34, 0.0)]]),
    'I': (0.0, [[(0.0, 0.0), (0.0, 0.56)]]),
    'L': (0.3, [[(0.0, 0.56), (0.0, 0.0), (0.3, 0.0)]]),
    'A': (0.46, [[(0.0, 0.0), (0.23, 0.56), (0.46, 0.0)], [(0.09, 0.2), (0.37, 0.2)]]),
    'D': (0.4, [[(0.0, 0.0), (0.0, 0.56), (0.12, 0.56)] + arc(0.12, 0.28, 0.28, 0.28, 90, -90, 20) + [(0.0, 0.0)]])}


def tube(c):
    p = Panneau(FACE, H_C, PX_C, NOIR); l, traits = TUBES[c]; x, z = (FACE - l) / 2, (H_C - H_T) / 2
    for coul, e in ((TUBE, 0.05), (AME, 0.02)):
        r = e / 2 * p.k
        for T in traits:
            R = [p.P(x + u, z + v) for u, v in T]; p.d.line(R, fill=coul, width=round(2 * r), joint='curve')
            for X, Y in R: p.d.ellipse([X - r, Y - r, X + r, Y + r], fill=coul)
    return p.fini()


def images():
    r = {'113-c' + c: tube(c) for c in sorted(set(NOM))}
    h = Panneau(L_F, H_B, 40, NOIR); h.rect(0, 0.018, L_F, 0.034, OR); h.rect(0, H_B - 0.034, L_F, H_B - 0.018, OR)  # à la largeur posée : sans étirement
    for k in range(10): h.rect(L_F * (0.06 + 0.09 * k), 0.11, L_F * (0.09 + 0.09 * k), H_B - 0.11, (110, 94, 62))
    r['113-peigne'] = h.fini()
    f = Panneau(L_F, H_F, 40, (14, 14, 16)); c, t = (112, 115, 120), f.k                  # la frise de fer : cadres et volutes fines, gris sur noir
    f.rect(0, 0, L_F, 0.03, c); f.rect(0, H_F - 0.03, L_F, H_F, c)
    for i in range(3):
        x = L_F / 3 * i; f.rect(x, 0, x + 0.025, H_F, c)
        for cx, cz, a0 in ((0.14, 0.13, 0), (0.34, 0.27, 180), (0.14, 0.27, 90), (0.34, 0.13, 270)):
            f.d.line([f.P(x + u, v) for u, v in arc(cx, cz, 0.08, 0.08, a0, a0 + 290)], fill=c, width=round(0.018 * t))
    r['113-frise'] = f.fini()
    v = Panneau(L_F, 0.7, 26, (26, 30, 38))                                           # la verrière : verre sombre, fers qui courent du mur au bord
    for k in range(4): v.rect(L_F / 4 * k, 0, L_F / 4 * k + 0.07, 0.7, (112, 112, 110))
    v.rect(0, 0, L_F, 0.05, (112, 112, 110)); r['113-verriere'] = v.fini()
    q = Panneau(0.36, 0.5, 40, (214, 212, 204))
    for k in range(8): q.rect(0.05, 0.06 + 0.048 * k, 0.31 - 0.03 * (k % 3), 0.08 + 0.048 * k, (80, 74, 68))
    q.rect(0.09, 0.42, 0.27, 0.46, (50, 36, 28)); r['113-carte'] = q.fini()
    r['113-noir'], r['113-fond'] = uni(NOIR), uni(FOND)
    return r


def pose(F, P, n, nom, u=(0, 1), v=(0, 1)):
    """Une face quelconque sur la feuille : `P` [(s, d, z)] bas gauche, bas droit, haut droit, haut gauche ; `n` (le long du mur, vers la rue)."""
    a, b, c, e = F.R.uv(nom, *u, *v); N = (F.t[0] * n[0] + F.n[0] * n[1], F.t[1] * n[0] + F.n[1] * n[1], 0)
    F.E._verser(F.E.rasant, [F.q(*p) for p in P], N, None, uv=[(a, c), (b, c), (b, e), (a, e)])


def morillard(F, s0, s1, H):
    """Verrière bombée à frise de fer et filet violet, neuf caissons noirs à tube dessus ; bandeau doré, hautes baies sombres, entrée à droite."""
    L = s1 - s0; X = lambda m: s0 + m * L / 11.4
    zs, zh = 0.45, 2.72                                                               # soubassement, haut des baies
    zm = 3.6                                                                          # le bas de la frise : au-dessus du bandeau, que la verrière ne cache pas
    # soubassement, piles
    F.pan(X(0.2), X(9.35), 0.0, zs, 0.06, ANTHRA); F.plat(X(0.2), X(9.35), 0.0, 0.06, zs, FER)
    for a, b in ((0.0, 0.2), (9.35, 9.55), (11.2, 11.4)): F.pan(X(a), X(b), 0.0, zh, 0.09, ANTHRA)
    F.joue(s0, -0.03, 0.09, 0.0, H, ANTHRA, -1); F.joue(s1, -0.03, 0.09, 0.0, H, ANTHRA, 1)
    # les baies : fond sombre en retrait, la glace, montants fins, l'imposte, les cartes
    a, b = X(0.2), X(9.35); aplat(F, a, b, zs, zh, -0.6, '113-fond'); F.plat(a, b, -0.6, 0.02, zs, ANTHRA); F.joue(a, -0.6, 0.0, zs, zh, FOND, 1); F.joue(b, -0.6, 0.0, zs, zh, FOND, -1); F.verre(a, b, zs, zh, 0.0, False)
    for k in range(1, 10): m = 0.2 + 0.915 * k; F.pan(X(m) - 0.022, X(m) + 0.022, zs, zh, 0.035, FER)
    F.pan(a, b, 2.2, 2.24, 0.036, FER); F.pan(a, b, zs, zs + 0.04, 0.036, FER)
    for m in (1.57, 5.23, 8.89): F.mur(X(m) - 0.18, X(m) + 0.18, 1.08, 1.58, 0.045, '113-carte')
    # l'entrée en retrait, à droite
    creux(F, X(9.55), X(11.2), 0.0, zh, 0.55, ANTHRA, FOND)
    for m in (9.62, 10.34, 11.07): F.pan(X(m), X(m) + 0.05, 0.0, 2.3, -0.53, FER)
    F.pan(X(9.62), X(11.13), 2.3, 2.35, -0.52, FER)
    # bandeau : le mot deux fois entre des peignes
    for k in range(8): F.mur(X(k * 1.425), X((k + 1) * 1.425), zh, zh + H_B, 0.11, '113-peigne')
    F.plat(s0, s1, 0.0, 0.11, zh, NOIR, False)
    aplat(F, s0, s1, zh + H_B, H, 0.05, '113-noir')
    # la verrière : deux pans en courbe, dessus et dessous ; la frise au bord, le filet violet
    d, z1, z2 = SAILLIE, zm, zm + H_F
    dessus = ((0.05, z2 + 0.34), (d * 0.55, z2 + 0.24), (d, z2)); dessous = ((0.05, z1 - 0.35), (d * 0.55, z1 - 0.1), (d, z1))
    for k in range(8):
        a, b = s0 + L * k / 8, s0 + L * (k + 1) / 8
        for profil in (dessus, dessous):
            for i, ((da, za), (db, zb)) in enumerate(zip(profil, profil[1:])):
                pose(F, [(a, db, zb), (b, db, zb), (b, da, za), (a, da, za)], (0, 1), '113-verriere', (0, 1), (0.5 * (1 - i), 0.5 * (2 - i)))
        F.mur(a, b, z1, z2, d, '113-frise')
    F.pan(s0, s1, z2 - 0.02, z2 + 0.07, d + 0.03, VIOLET, 2.6, True)
    for s, g in ((s0, -1), (s1, 1)):
        for (da, za), (db, zb), (dc, zc), (de, ze) in zip(dessous, dessous[1:], dessus[1:], dessus):
            F.E.rel([F.q(s, da, za), F.q(s, db, zb), F.q(s, dc, zc), F.q(s, de, ze)], (F.t[0] * g, F.t[1] * g, 0), ANTHRA)
    # les caissons : la lettre de face, les flancs et le dessus unis
    z, da, db = z2 + 0.06, d - DOS, d
    for k, c in enumerate(NOM):
        m = X(0.6 + 1.275 * k); a, b = m - FACE / 2, m + FACE / 2
        F.mur(a, b, z, z + H_C, db, '113-c' + c)
        F.joue(a, da, db, z, z + H_C, NOIR, -1); F.joue(b, da, db, z, z + H_C, NOIR, 1); F.plat(a, b, da, db, z + H_C, ANTHRA)


FACADES = {'morillard': morillard}
LOIN = {'morillard': ()}
