"""15, place Dauphine (lieu `pontneuf`, T824). `qui_est_la.py` : Restaurant Paul reste (OpenStreetMap du 23 déc. 2026, rien de plus récent contre lui).
Allure vue sur les photos Panoramax du 1er juil. 2025, regardées seulement. La boutique est entre le 13 et la porte du 15 : clef `dauphine-30`.
Mètres depuis le bord gauche vu de la place (l'est) et depuis le trottoir.

Restaurant Paul (`dauphine-30`)
  police : « RESTAURANT PAUL » en romain large, lettres blanches cernées d'un filet gris, un peu à gauche du milieu du lambrequin ; « Brasserie » à gauche en anglaise foncée (photo Panoramax `eff561cb`) et « Cave à vins » à droite en anglaise fine, grise et grande ; « RESTAURANT » terne, presque fondu dans le brun, très espacé, sur le bandeau du haut ; « RESTAURANT » noir sur la joue droite du store
  couleurs : bois brun foncé en bas, pierre peinte terre cuite patinée au-dessus, bandeau brun, store et lambrequin blancs
  forme en gros : bandeau, bossages avec une baie cintrée à gauche et une petite fenêtre à droite, grand store blanc sur toute la largeur, dessous fenêtre sombre à gauche, petite fenêtre aux pots au milieu, porte vitrée à droite
  enseigne sur la rue : la joue droite du store, en travers
  signes distinctifs : le store blanc, les fleurs rouges des deux petites baies"""
import math

from PIL import Image, ImageDraw, ImageFilter

from devantures_outils import Panneau, uni
from enseignes_rue import ecrire, glyphe, large

LIEU = 'pontneuf'

BOIS, ROC, BANDEAU, PALI = (104, 64, 44), (206, 138, 106), (178, 114, 88), (140, 100, 86)
BLANC, TOILE, ENCRE, GLACE, ROUGE = (232, 230, 224), (236, 234, 228), (14, 12, 12), (34, 36, 40), (204, 40, 40)

# l'anglaise à nous, liée : hauteur 1 = la capitale, bas de casse à 0,56 ; (avance, chemins) pour `Panneau.plume`
ANGLAISE = {
    'B': (0.82, [[(0.34, 0.92), (0.27, 0.55), (0.17, 0.08), (0.07, 0.0), (0.02, 0.1)], [(0.04, 0.72), (0.18, 0.94), (0.44, 1.02), (0.64, 0.9), (0.58, 0.66), (0.28, 0.53), (0.54, 0.48), (0.66, 0.28), (0.52, 0.06), (0.24, 0.02), (0.14, 0.14)]]),
    'C': (0.76, [[(0.66, 0.78), (0.68, 0.96), (0.5, 1.02), (0.24, 0.82), (0.08, 0.45), (0.14, 0.1), (0.36, 0.0), (0.58, 0.1), (0.74, 0.28)]]),
    'r': (0.38, [[(0.0, 0.12), (0.12, 0.38), (0.15, 0.6), (0.2, 0.52), (0.32, 0.54), (0.29, 0.3), (0.26, 0.05), (0.38, 0.1)]]),
    'a': (0.54, [[(0.4, 0.46), (0.28, 0.56), (0.12, 0.44), (0.06, 0.18), (0.14, 0.02), (0.28, 0.1), (0.42, 0.52)], [(0.42, 0.52), (0.34, 0.16), (0.38, 0.01), (0.54, 0.12)]]),
    's': (0.4, [[(0.0, 0.12), (0.14, 0.32), (0.22, 0.58), (0.3, 0.36), (0.31, 0.14), (0.19, 0.0), (0.05, 0.07)], [(0.3, 0.08), (0.4, 0.12)]]),
    'e': (0.4, [[(0.0, 0.12), (0.2, 0.26), (0.32, 0.45), (0.22, 0.57), (0.1, 0.42), (0.08, 0.16), (0.18, 0.01), (0.4, 0.12)]]),
    'i': (0.3, [[(0.0, 0.12), (0.18, 0.55), (0.11, 0.18), (0.14, 0.01), (0.3, 0.12)], [(0.23, 0.74), (0.25, 0.8)]]),
    'v': (0.48, [[(0.0, 0.4), (0.12, 0.56), (0.14, 0.3), (0.13, 0.03), (0.3, 0.14), (0.38, 0.54)], [(0.38, 0.54), (0.48, 0.44)]]),
    'n': (0.54, [[(0.0, 0.34), (0.14, 0.56), (0.1, 0.02)], [(0.11, 0.26), (0.24, 0.5), (0.36, 0.55), (0.37, 0.4), (0.33, 0.1), (0.4, 0.0), (0.54, 0.12)]]),
    ' ': (0.34, [])}
ANGLAISE['à'] = (ANGLAISE['a'][0], ANGLAISE['a'][1] + [[(0.3, 0.86), (0.4, 0.72)]])


def romaine(t, x0, x1, z, h, texte, c, e, esp, filet=None, cerne=0, empat=1.6):
    """`texte` en capitales à empattements de `x0` à `x1`, pied en `z` ; `filet` : la teinte d'un cerne de `cerne` texels autour des lettres."""
    l = large(texte, esp, e); kx = min((x1 - x0) / (l * h), 1.7); H = h * t.k; marge = 0.4 * H
    m = Image.new('L', (round(l * H + 2 * marge), round(h * 1.6 * t.k)), 0); d = ImageDraw.Draw(m); y = h * 1.3 * t.k
    ecrire(d, marge, y, H, texte, 255, e, esp, 'plume')
    x = marge
    for ch in texte:                                      # les empattements allongés, au pied et en tête de chaque fût
        w, Q = glyphe(ch)
        for q in Q:
            for p, r in ((q[0], q[1]), (q[-1], q[-2])):
                if abs(r[1] - p[1]) > 0.6 * abs(r[0] - p[0]) and (abs(p[1]) < 0.02 or abs(p[1] - 1) < 0.02 and ch != 'T'):
                    f = 0.8 if ch == 'T' else empat        # un pied de T allongé le ferait lire « I »
                    d.line([(x + (p[0] - e * f) * H, y - p[1] * H), (x + (p[0] + e * f) * H, y - p[1] * H)], fill=255, width=max(2, round(e * 0.5 * H)))
        x += (w + esp + e * 0.8) * H
    m = m.resize((max(1, round(m.width * kx)), m.height), Image.LANCZOS)
    px, pz = t.P(x0, z); o = (round(px - marge * kx), round(pz - y))
    if filet: t.im.paste(filet, o, m.filter(ImageFilter.MaxFilter(2 * cerne + 1)))
    t.im.paste(c, o, m)


def vitre(t, a, z0, b, z1, cadre=None, e=0.05):
    """Un verre sombre où le ciel se reflète en biais, dans son cadre."""
    if cadre: t.rect(a - e, z0 - e, b + e, z1 + e, cadre)
    t.rect(a, z0, b, z1, GLACE)
    t.d.polygon([t.P(a + (b - a) * 0.15, z0), t.P(a + (b - a) * 0.45, z0), t.P(a + (b - a) * 0.8, z1), t.P(a + (b - a) * 0.5, z1)], fill=(58, 64, 72))


def fleurs(t, a, b, z):
    """Une jardinière : feuilles et boules rouges."""
    t.rect(a, z, b, z + 0.035, (44, 34, 30))
    n = round((b - a) / 0.06)
    for k in range(n):
        x = a + (b - a) * (k + 0.5) / n; dz = 0.02 * (k % 3)
        for cx, cz, r, c in ((x - 0.01, z + 0.05, 0.035, (60, 100, 50)), (x + 0.008, z + 0.07 + dz, 0.028, ROUGE)):
            t.d.ellipse([*t.P(cx - r, cz + r), *t.P(cx + r, cz - r)], fill=c)


def images():
    """Les plaques, pour la feuille des boutiques ; dans les plaques du front, x va de 0 à 3,1 m et z de 0 au haut de la plaque."""
    r = {'dauphine015-bois': uni(BOIS), 'dauphine015-toile': uni(TOILE)}
    # le bas : lambris, fenêtre sombre, fenêtre aux pots, porte vitrée
    t = Panneau(3.1, 2.15, 60, BOIS)
    for a, b in ((0.08, 0.66), (0.72, 1.36), (1.5, 2.3)): t.rect(a, 0.14, b, 0.55, (104, 62, 42)); t.rect(a + 0.07, 0.2, b - 0.07, 0.49, (78, 44, 30))
    vitre(t, 0.16, 0.68, 1.3, 1.9, (26, 22, 22)); t.rect(0.72, 0.68, 0.76, 1.9, (26, 22, 22))
    vitre(t, 1.6, 0.98, 2.2, 1.62, (60, 34, 24))
    for x, l, hp, f, pot, vert in ((1.66, 0.11, 0.15, 0.2, (176, 108, 72), (74, 108, 54)), (1.81, 0.07, 0.1, 0.12, (196, 176, 130), (104, 128, 66)),
                                   (1.92, 0.1, 0.12, 0.27, (120, 116, 108), (52, 84, 48)), (2.06, 0.08, 0.17, 0.13, (210, 196, 164), (90, 112, 50))):
        t.rect(x, 1.0, x + l, 1.0 + hp, pot); t.d.ellipse([*t.P(x - 0.02, 1.0 + hp + f), *t.P(x + l + 0.02, 0.98 + hp)], fill=vert)
    t.rect(2.4, 0.0, 3.0, 2.15, (30, 22, 20)); t.rect(2.45, 0.05, 2.95, 2.1, (122, 76, 50)); vitre(t, 2.55, 0.4, 2.85, 1.92, (196, 176, 140), 0.03)
    t.rect(2.82, 0.98, 2.86, 1.12, (214, 180, 110)); t.rect(0.0, 0.0, 3.1, 0.09, (46, 30, 24))
    r['dauphine015-bas'] = t.fini()
    # le haut : bossages peints, baie cintrée dans son entourage gris, petite fenêtre
    t = Panneau(3.1, 0.75, 70, ROC); joint = (136, 80, 60)
    for k, z in enumerate((0.23, 0.48)):
        t.rect(0, z, 3.1, z + 0.028, joint)
        for i in range(6): x = 0.3 + 0.55 * i + 0.27 * k; t.rect(x, z - 0.22 if z > 0.25 else 0, x + 0.025, z, joint)
    for x, z, rx, rz, c in ((0.2, 0.62, 0.3, 0.09, (211, 144, 112)), (1.62, 0.12, 0.45, 0.08, (200, 132, 101)), (1.85, 0.6, 0.28, 0.07, (212, 146, 113)), (2.9, 0.36, 0.22, 0.12, (200, 132, 101))):
        t.d.ellipse([*t.P(x - rx, z + rz), *t.P(x + rx, z - rz)], fill=c)
    cx, z0 = 0.86, 0.36
    for a in (8, 40, 72, 108, 140, 172):                  # les claveaux : joints rayonnant autour de l'arc
        u, v = math.cos(math.radians(a)), math.sin(math.radians(a))
        t.d.line([t.P(cx + 0.52 * u, z0 + 0.37 * v), t.P(cx + 0.84 * u, z0 + 0.62 * v)], fill=joint, width=3)
    t.d.pieslice([*t.P(cx - 0.52, z0 + 0.37), *t.P(cx + 0.52, z0 - 0.37)], 180, 360, fill=(132, 126, 124))
    t.rect(cx - 0.29, z0, cx + 0.29, z0 + 0.3, (28, 24, 24)); vitre(t, cx - 0.24, z0 + 0.03, cx + 0.24, z0 + 0.26); fleurs(t, cx - 0.32, cx + 0.32, z0 - 0.02)
    vitre(t, 2.22, 0.38, 2.62, 0.69, (70, 40, 30)); fleurs(t, 2.18, 2.66, 0.33)
    r['dauphine015-haut'] = t.fini()
    # le bandeau : le mot pâli, très espacé, sur les trois quarts
    t = Panneau(3.1, 0.34, 120, BANDEAU)
    t.rect(0, 0.3, 3.1, 0.34, (92, 52, 40)); t.rect(0, 0.27, 3.1, 0.3, (170, 112, 82)); t.rect(0, 0, 3.1, 0.022, (100, 58, 44))
    romaine(t, 0.4, 2.7, 0.065, 0.165, 'RESTAURANT', PALI, 0.17, 0.36, (204, 148, 118), 1, 1.7)
    r['dauphine015-bandeau'] = t.fini()
    # le lambrequin
    t = Panneau(3.1, 0.38, 150, TOILE)
    t.plume(0.04, 0.5, 0.13, 0.13, 'Brasserie', (58, 54, 52), e=0.028, pente=0.32, alphabet=ANGLAISE)
    romaine(t, 0.56, 2.36, 0.095, 0.185, 'RESTAURANT PAUL', (255, 255, 255), 0.13, 0.3, (24, 22, 22), 3, 1.2)
    t.plume(2.41, 3.07, 0.12, 0.2, 'Cave à vins', (104, 100, 98), e=0.024, pente=0.34, alphabet=ANGLAISE)
    t.rect(0, 0, 3.1, 0.014, (190, 188, 182))
    r['dauphine015-lambrequin'] = t.fini()
    t = Panneau(0.68, 0.38, 150, TOILE); romaine(t, 0.04, 0.64, 0.14, 0.11, 'RESTAURANT', ENCRE, 0.2, 0.14); t.rect(0, 0, 0.68, 0.014, (190, 188, 182))
    r['dauphine015-joue'] = t.fini()
    return r


def paul(F, s0, s1, H):
    """Pierre peinte brun-rouge, bandeau pâli, grand store blanc ; dessous, bois sombre, deux fenêtres et la porte à droite."""
    k = (s1 - s0) / 3.1; zb, zv, zt, zh = 1.76, 2.14, 2.47, H - 0.34; d = 0.65
    F.mur(s0, s1, 0.0, 2.15, 0.04, 'dauphine015-bas')
    F.mur(s0, s1, 2.15, zh, 0.04, 'dauphine015-haut')
    F.mur(s0, s1, zh, H, 0.11, 'dauphine015-bandeau'); F.plat(s0, s1, 0.0, 0.11, H, (92, 52, 40))
    F.joue(s0, -0.02, 0.11, 0.0, H, BOIS, -1); F.joue(s1, -0.02, 0.11, 0.0, H, BOIS, 1)
    # le store : sa pente, le lambrequin, la joue droite et son mot, la joue gauche nue
    a, b = s0 - 0.04, s1 + 0.04; u0, u1, v0, v1 = F.R.uv('dauphine015-toile', 0.3, 0.7, 0.3, 0.7); coin = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
    F.E._verser(F.E.rasant, [F.q(a, d, zv), F.q(b, d, zv), F.q(b, 0.07, zt), F.q(a, 0.07, zt)], (*F.jour, 0), None, uv=coin)
    F.mur(a, b, zb, zv, d, 'dauphine015-lambrequin')
    j0, j1, w0, w1 = F.R.uv('dauphine015-joue', 0, 1, 0, 1)
    for s, g, x, y in ((b, 1, d, 0.07), (a, -1, 0.07, d)):
        n = (F.t[0] * g, F.t[1] * g, 0)
        F.E._verser(F.E.rasant, [F.q(s, x, zb), F.q(s, y, zb), F.q(s, y, zv), F.q(s, x, zv)], n, None, uv=[(j0, w0), (j1, w0), (j1, w1), (j0, w1)] if g > 0 else coin)
        F.E._verser(F.E.rasant, [F.q(s, x, zv), F.q(s, y, zv), F.q(s, 0.07, zt), F.q(s, 0.07, zt)], n, None, uv=coin)


FACADES = {'dauphine-30': paul}
# vue d'un lieu voisin : (bas, haut, saillie, teinte) ; haut `None` : l'entablement
LOIN = {'dauphine-30': ((0.0, 1.76, -0.02, BOIS), (1.76, 2.47, 0.08, TOILE), (2.46, None, 0.02, ROC))}
