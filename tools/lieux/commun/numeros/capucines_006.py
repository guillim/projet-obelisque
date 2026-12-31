"""6, boulevard des Capucines (lieu `capucines`, T874). `qui_est_la.py` (adresse en 75009) : un parfumeur (OSM d'octobre 2025) et un magasin de vêtements (OSM de septembre 2026), tous deux
sur les photos du 29 oct. 2026 ; noms changés : « Nocibay » et « Mangue » (`commerces.md`). Photos Panoramax regardées seulement ; la nacelle de travaux n'est pas dessinée.

Nocibay (`cap6-parfumerie`)
  police : « NOCIBAY » en capitales fines sans empattement, hautes et étroites, blanches ; une seule fois, au-dessus de l'entrée ; plus haut, « L'INSTITUT » crème sous un emblème, sur panneau rouge sombre
  couleurs : noir (bandeau, montants, pilier), vitrines entièrement voilées de beige rosé, rouge sombre et or de l'institut
  forme en gros : front noir ; à gauche deux larges vitrines voilées autour d'un pilier noir à quatre ronds, à droite la porte vitrée double à cadres noirs entre deux voiles
  enseigne sur la rue : aucune ; le panneau rouge est à l'entresol
  signes distinctifs : les voiles beige rosé, le pilier aux quatre ronds, le panneau rouge

Mangue (`cap6-vetements`)
  police : « MANGUE » en capitales sans empattement, très grasses, rondes, serrées, blanches ; deux fois, au-dessus de chaque porte ; lettres hautes de la moitié du bandeau ; aucune ligne secondaire
  couleurs : devanture gris neutre (bandeau, piliers, grand pan), menuiseries sombres et fines, intérieur doré en haut, brun sombre en bas ; bande orangée à l'étage
  forme en gros : deux travées de trois baies hautes et étroites (2,2 fois plus hautes que larges), la porte ouverte au milieu, la première baie sur allège ; un grand pan gris entre elles
  enseigne sur la rue : aucune
  signes distinctifs : le grand pan gris à droite de la première porte, l'entresol vitré à lames claires et bande orangée
  largeurs lues sur la photo redressée (travée de gauche, en mètres sur les 12,6 de la boutique) : `BAIES` ; la fin de la travée de droite, cachée, est estimée"""
import numpy as np
from PIL import ImageFilter

import boutiques as BO
from devantures_outils import Panneau, aplat, uni
from enseignes_rue import glyphe

LIEU = 'capucines'
NOCI, MANG = 'cap6-parfumerie', 'cap6-vetements'
NOIR, NOIR2 = (26, 30, 25), (48, 52, 46)
VOILE, VOILE2 = (214, 196, 164), (198, 180, 148)
NOIRP = (36, 34, 22)                                              # le noir peint : la feuille tire au bleu
ROUGE, OR, BLANC = (128, 34, 44), (214, 176, 112), (246, 246, 242)
GRIS, GRIS2 = (164, 160, 146), (118, 115, 105)
SOMBRE, CREME = (44, 40, 30), (248, 236, 208)
# Mangue : les baies (bas, début, fin) en mètres, la hauteur du linteau, le fond de la pièce ; les portes sont les baies sans allège du milieu de chaque travée
LARGE, LINTEAU, FOND = 12.6, 2.9, 0.6
BAIES = ((0.6, 0.28, 1.16), (0.0, 1.72, 2.98), (0.0, 3.5, 4.87), (0.0, 6.35, 7.72), (0.0, 8.42, 9.79), (0.0, 10.49, 11.86))
PORTES = (1, 4)


def nom(t, texte, x0, x1, z, h, c, e, esp):
    """Capitales au trait égal ; l'apostrophe, absente des glyphes, est un petit trait."""
    g = [(0.12, [[(0.06, 1.0), (0.04, 0.72)]]) if q == "'" else glyphe(q) for q in texte]
    kx = (x1 - x0 - e * h) / (sum(w + esp for w, _ in g) - esp); x = x0 + e * h / 2; ep = round(e * h * t.k)
    for w, T in g:
        for Q in T:
            R = [t.P(x + a * kx, z + e * h / 2 + b * h * (1 - e)) for a, b in Q]
            t.d.line(R, fill=c, width=ep, joint='curve')
            for X, Y in (R[0], R[-1]): t.d.ellipse([X - ep / 2, Y - ep / 2, X + ep / 2, Y + ep / 2], fill=c)
        x += (w + esp) * kx


def dedans():
    """Ce qu'on devine derrière les six baies, 1,4 m chacune : doré en haut, brun sombre en bas, masses floues ; aucun produit lisible."""
    t = Panneau(8.4, LINTEAU, 16, (120, 86, 54)); haut, bas = np.array((214, 168, 102)), np.array((92, 62, 40))
    for k in range(29): z = k * 0.1; f = min(1.0, max(0.0, (z - 0.5) / 1.7)); t.rect(0, z, 8.4, z + 0.1, tuple(int(v) for v in bas + (haut - bas) * f))
    NUIT, BRUN, BOIS, PALE = (46, 34, 28), (96, 64, 42), (196, 158, 108), (236, 212, 168)
    for x0, x1, z0, z1, c in (
            (0.08, 0.42, 0.6, 1.95, NUIT), (0.62, 1.22, 0.6, 1.25, BOIS), (0.5, 0.95, 1.3, 1.46, (58, 72, 104)),                 # la vitrine sur allège
            (1.4, 1.68, 0.0, 2.1, BRUN), (2.42, 2.8, 0.0, 2.0, NUIT), (1.74, 2.36, 0.0, 1.9, (150, 112, 70)), (1.86, 2.24, 0.0, 1.8, (190, 150, 98)),   # la porte : l'allée claire entre deux portants
            (2.86, 3.48, 0.0, 2.4, BOIS), (3.54, 4.14, 0.0, 2.4, (184, 146, 98)), (3.48, 3.54, 0.0, 2.4, BRUN), (2.8, 4.2, 1.3, 1.36, BRUN), (3.0, 3.5, 0.0, 0.8, NUIT),
            (4.25, 4.75, 0.3, 1.5, NUIT), (4.9, 5.5, 0.2, 1.1, BRUN), (4.3, 5.5, 1.62, 1.68, BRUN),
            (5.6, 5.95, 0.0, 2.1, NUIT), (6.0, 6.66, 0.0, 1.9, (150, 112, 70)), (6.14, 6.5, 0.0, 1.8, (190, 150, 98)), (6.72, 7.0, 0.0, 2.0, BRUN),
            (7.0, 8.4, 1.9, 2.9, (206, 176, 124)), (7.47, 7.83, 0.75, 1.5, PALE), (7.58, 7.72, 1.56, 1.76, PALE), (7.52, 7.63, 0.05, 0.75, PALE), (7.67, 7.78, 0.05, 0.75, PALE), (7.05, 7.3, 0.0, 1.5, NUIT), (8.0, 8.35, 0.0, 1.2, BRUN)):
        t.rect(x0, z0, x1, z1, c)
    t.im = t.im.filter(ImageFilter.GaussianBlur(0.045 * t.k)); return t.fini()


def etage():
    """L'entresol vitré au-dessus du bandeau : une fenêtre brune par baie, ses lames claires, la bande orangée au tiers bas."""
    t = Panneau(LARGE, 1.25, 20, GRIS)
    for _, a, b in BAIES:
        t.rect(a - 0.14, 0.06, b + 0.14, 1.19, (126, 106, 70)); t.rect(a - 0.14, 0.12, b + 0.14, 0.5, (222, 164, 92)); t.rect(a - 0.14, 0.46, b + 0.14, 0.5, (246, 200, 128))
        for k in (1, 2, 3): x = a - 0.14 + (b - a + 0.28) * k / 4; t.rect(x - 0.03, 0.06, x + 0.03, 1.19, (208, 200, 182))
    return t.fini()


def images():
    r = {}
    t = Panneau(2.3, 0.8, 52, NOIRP); nom(t, 'NOCIBAY', 0.06, 2.24, 0.07, 0.66, BLANC, 0.085, 0.3); r['cap006-nocibay'] = t.fini()
    p = Panneau(0.6, 1.9, 28, NOIRP)
    for k in range(4):
        z = 0.32 + 0.42 * k; p.d.ellipse([*p.P(0.15, z + 0.15), *p.P(0.45, z - 0.15)], fill=(176, 180, 172)); p.d.ellipse([*p.P(0.23, z + 0.07), *p.P(0.37, z - 0.07)], fill=(64, 66, 62))
    r['cap006-ronds'] = p.fini()
    i = Panneau(2.5, 1.5, 40, ROUGE)                                  # emblème à nous : quatre points en losange
    for x, z in ((1.25, 1.3), (1.25, 0.92), (1.06, 1.11), (1.44, 1.11)): i.d.ellipse([*i.P(x - 0.11, z + 0.11), *i.P(x + 0.11, z - 0.11)], outline=CREME, width=round(0.06 * i.k))
    nom(i, "L'INSTITUT", 0.12, 2.38, 0.2, 0.45, CREME, 0.16, 0.25); r['cap006-institut'] = i.fini()
    m = Panneau(5.0, 0.82, 40, GRIS); nom(m, 'MANGUE', 0.04, 4.96, 0.09, 0.64, BLANC, 0.285, 0.13); r['cap006-mangue'] = m.fini()
    for n, c in (('cap006-voile', VOILE), ('cap006-voile2', VOILE2)):     # panneaux occultants : joints et barre d'imposte
        v = Panneau(1.6, 2.56, 24, c)
        for x in (0.53, 1.07): v.rect(x, 0.0, x + 0.05, 2.56, tuple(k - 24 for k in c))
        v.rect(0.0, 2.0, 1.6, 2.1, SOMBRE); v.rect(0.0, 2.1, 1.6, 2.56, tuple(k - 14 for k in c)); r[n] = v.fini()
    r['cap006-dedans'], r['cap006-etage'] = dedans(), etage()
    for n, c in (('cap006-gris', GRIS), ('cap006-noir', NOIRP)): r[n] = uni(c)
    return r


def nocibay(F, s0, s1, H):
    """Front noir : deux voiles et leur pilier à ronds, l'entrée à droite, le nom au-dessus d'elle, le panneau rouge à l'entresol."""
    b = BO.BOUTIQUES[NOCI]; fond, sol, mur, _ = BO.garnir(b); L = s1 - s0; u = lambda f: s0 + f * L
    zh = min(2.8, H - 0.7); p0, p1 = u(0.71), u(0.85)
    F.porte(p0, p1, zh, NOIR, fond, sol, mur)
    pm = (p0 + p1) / 2; F.pan(pm - 0.05, pm + 0.05, 0.3, zh - 0.25, -0.22, NOIR)                 # porte à deux battants
    for a, e, v in ((u(0.02), u(0.21), 'cap006-voile'), (u(0.225), u(0.405), 'cap006-voile2'), (u(0.475), u(0.655), 'cap006-voile'), (u(0.875), u(0.98), 'cap006-voile')):
        aplat(F, a, e, 0.24, zh, 0.02, v)
    F.mur(u(0.415), u(0.465), 0.24, zh, 0.09, 'cap006-ronds')
    for a, e in ((s0, u(0.02)), (u(0.21), u(0.225)), (u(0.405), u(0.415)), (u(0.465), u(0.475)), (u(0.655), p0), (p1, u(0.875)), (u(0.98), s1)):
        F.pan(a, e, 0.0, zh, 0.08, NOIR)
    for a, e in ((u(0.02), u(0.405)), (u(0.475), u(0.655)), (u(0.875), u(0.98))): F.pan(a, e, 0.0, 0.24, 0.07, NOIR)
    aplat(F, s0, s1, zh, H, 0.11, 'cap006-noir'); F.plat(s0, s1, 0.0, 0.11, zh, NOIR2, False)
    z = (zh + H) / 2
    F.mur(pm - 1.15, pm + 1.15, z - 0.4, z + 0.4, 0.125, 'cap006-nocibay')
    F.mur(pm - 1.25, pm + 1.25, H + 0.1, H + 1.6, 0.34, 'cap006-institut')
    F.bloc(s0, s1, 0.0, 0.16, H - 0.05, H + 0.04, NOIR2, 'fhb')
    F.joue(s0, -0.03, 0.11, 0.0, H, NOIR, -1); F.joue(s1, -0.03, 0.11, 0.0, H, NOIR, 1)


def peint(F, Q, n, nom, u, v):
    """Un rectangle quelconque pris dans la feuille ; `Q` : (s, saillie, hauteur) `n` : le côté vu ; il reçoit la lumière du front."""
    a, b, c, e = F.R.uv(nom, *u, *v); F.E._verser(F.E.rasant, [F.q(*q) for q in Q], (*n, 0), [(*F.jour, 0)] * 4, uv=[(a, c), (b, c), (b, e), (a, e)])


def mangue(F, s0, s1, H):
    """Gris neutre : deux travées de trois baies hautes, la porte ouverte au milieu, un grand pan plein entre elles, l'entresol vitré ; derrière, une pièce brune et dorée à elle seule."""
    k = (s1 - s0) / LARGE; X = lambda x: s0 + x * k; zh = min(LINTEAU, H - 0.8); fin = 0.0
    for i, (zs, a, b) in enumerate(BAIES):
        aplat(F, X(fin), X(a), 0.0, zh, 0.09, 'cap006-gris'); fin = b; a, b = X(a), X(b); u = lambda f: (i + f) / 6; v = (zs / LINTEAU, 1.0)
        F.mur(a, b, zs, zh, -FOND, 'cap006-dedans', (u(0.02), u(0.98)), v)
        for x, g, d0, d1, f in ((a, 1, 0.09, -FOND, 0.03), (b, -1, -FOND, 0.09, 0.93)):    # joues : les tons du bord de la pièce
            peint(F, [(x, d0, zs), (x, d1, zs), (x, d1, zh), (x, d0, zh)], (F.t[0] * g, F.t[1] * g), 'cap006-dedans', (u(f), u(f + 0.04)), v)
            F.pan(min(x, x + 0.05 * g), max(x, x + 0.05 * g), zs, zh, 0.03, SOMBRE)
        F.plat(a, b, -FOND, 0.09, zh, (226, 184, 116), False, 1.0, lampe=True); F.plat(a, b, -FOND, 0.09, zs + 0.02, (150, 116, 80) if not zs else GRIS2)
        F.pan(a, b, zh - 0.5, zh - 0.43, 0.03, SOMBRE)
        if zs: aplat(F, a, b, 0.0, zs, 0.07, 'cap006-gris')
        if i not in PORTES: F.verre(a, b, zs, zh, 0.0, False, FOND)
    aplat(F, X(fin), s1, 0.0, zh, 0.09, 'cap006-gris'); aplat(F, s0, s1, zh, H, 0.11, 'cap006-gris')
    z = (zh + H) / 2
    for i in PORTES: m = X(sum(BAIES[i][1:]) / 2); F.mur(m - 1.64, m + 1.64, z - 0.269, z + 0.269, 0.125, 'cap006-mangue')
    F.mur(s0, s1, H + 0.04, H + 1.29, 0.34, 'cap006-etage'); F.plat(s0, s1, 0.0, 0.34, H + 0.04, GRIS2, False)
    for x, g in ((s0, -1), (s1, 1)): F.joue(x, -0.03, 0.11, 0.0, H, GRIS2, g); F.joue(x, 0.0, 0.34, H + 0.04, H + 1.29, GRIS2, g)


FACADES = {NOCI: nocibay, MANG: mangue}
LOIN = {NOCI: ((0.0, 2.8, -0.05, VOILE2), (2.8, None, 0.02, NOIR)), MANG: ((0.0, LINTEAU, -0.05, (104, 80, 54)), (LINTEAU, None, 0.02, GRIS2))}
