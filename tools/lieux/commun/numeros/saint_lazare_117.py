"""117, rue Saint-Lazare (lieu `havre`, T971) : de part et d'autre de la porte de l'immeuble, le poulet frit sous son nom de jeu (à gauche vu de la rue)
et le döner Beykoz, petit indépendant, sous son nom (à droite, contre le 119). OpenStreetMap (16 octobre 2026) donne les deux au 117.
Vu, regardé seulement, sur Panoramax : 15 octobre 2025 (de près, le soir), 13 août 2025 (de la chaussée).

KFD (`crousti`, `docs/details-havre.md`)
  police : romaines à empattements très grasses, capitales blanches, un peu à gauche du milieu ; le même mot en petit sur les trois stores
  couleurs : bandeau noir brillant, stores rouge vif profond, lettres blanches, montants noirs
  forme en gros : long bandeau noir en saillie, trois stores rouges séparés et inclinés (le plus profond à droite, le nom sur deux), vitres sombres
  enseigne sur la rue : aucune potence ; deux caissons noirs au même mot devant les fenêtres du premier
  signes distinctifs : les trois capotes rouges

Beykoz (`beykoz`)
  police : romaines hautes à empattements, pleins et déliés marqués, capitales rouges sur 84 % du caisson ; « DONER FAIT MAISON » en petit bâton blanc dessous à droite
  couleurs : caisson gris anthracite, lettres rouge vermillon, store vert franc à lambrequin rayé vert et blanc
  forme en gros : gros caisson en saillie, le nom répété sur ses flancs, store vert en pente dessous, devanture ouverte, porte à droite
  enseigne sur la rue : le caisson lui-même, et une petite plaque à la broche sur son dessus
  signes distinctifs : les rayures du lambrequin, le panneau noir des plats à gauche de l'entrée"""
from PIL import Image, ImageDraw

from devantures_outils import Panneau, aplat, uni
from enseignes_rue import ecrire, large

LIEU = 'havre'
NOIR, ROUGE, CADRE = (24, 23, 23), (176, 34, 26), (30, 28, 28)
CAISSON, VERMILLON, VERT, VERT_F, BLANC = (50, 51, 47), (226, 68, 34), (30, 112, 62), (22, 82, 46), (244, 244, 236)


def lettre(d, q, x, y, h, g, t, c, f):
    """La capitale `q` à empattements, pied en (x, y), haute de h : pleins `g`, déliés `t` (en hauteurs). Rend sa chasse."""
    def poly(*p): d.polygon([(x + a * h, y - b * h) for a, b in p], fill=c)
    def bloc(a0, b0, a1, b1): poly((a0, b0), (a1, b0), (a1, b1), (a0, b1))
    def panse(a, b0, b1, r):                                                        # une demi-ellipse à droite de `a`, évidée
        d.pieslice([x + (a - r) * h, y - b1 * h, x + (a + r) * h, y - b0 * h], -90, 90, fill=c)
        d.pieslice([x + (a - r + g) * h, y - (b1 - t) * h, x + (a + r - g) * h, y - (b0 + t) * h], -90, 90, fill=f)
    a0, a1 = 0.08, 0.08 + g; e = 0.075
    if q in 'BDEFK': bloc(a0, 0, a1, 1); bloc(0, 0, a1 + 0.08, e); bloc(0, 1 - e, a1 + 0.04, 1)
    if q == 'B': bloc(a1, 1 - t, 0.36, 1); bloc(a1, 0, 0.36, t); bloc(a1, 0.52 - t / 2, 0.36, 0.52 + t / 2); panse(0.36, 0.52 - t / 2, 1, 0.27); panse(0.36, 0, 0.52 + t / 2, 0.33); return 0.72
    if q == 'D': bloc(a1, 1 - t, 0.34, 1); bloc(a1, 0, 0.34, t); panse(0.34, 0, 1, 0.42); return 0.78
    if q == 'E':
        bloc(a1, 1 - t, 0.62, 1); bloc(a1, 0, 0.64, t); bloc(a1, 0.52 - t / 2, 0.47, 0.52 + t / 2); poly((0.54, 1), (0.63, 1), (0.63, 0.72)); poly((0.54, 0), (0.66, 0), (0.66, 0.3)); bloc(0.44, 0.38, 0.49, 0.66); return 0.68
    if q == 'F': bloc(a1, 1 - t, 0.6, 1); bloc(a1, 0.5 - t / 2, 0.44, 0.5 + t / 2); poly((0.5, 1), (0.61, 1), (0.61, 0.7)); bloc(0.4, 0.34, 0.46, 0.66); bloc(0, 0, a1 + 0.12, e); return 0.62
    if q == 'K':
        poly((0.6, 1), (0.6 + t * 1.3, 1), (a1, 0.36), (a1, 0.36 + t * 2)); poly((0.3, 0.62), (0.3 + g * 0.7, 0.72), (0.74, 0), (0.74 - g * 1.1, 0))
        bloc(0.5, 1 - e, 0.78, 1); bloc(0.48, 0, 0.8, e); return 0.82
    if q == 'O':
        d.ellipse([x, y - 1.02 * h, x + 0.82 * h, y + 0.02 * h], fill=c); d.ellipse([x + g * h, y - (1.02 - t) * h, x + (0.82 - g) * h, y + (0.02 - t) * h], fill=f); return 0.82
    if q == 'Y':
        poly((0.04, 1), (0.04 + g * 1.1, 1), (0.48, 0.46), (0.48 - g, 0.46)); poly((0.62, 1), (0.62 + t * 1.3, 1), (0.46, 0.46), (0.38, 0.5))
        bloc(0.42 - g / 2, 0, 0.42 + g / 2, 0.5); bloc(0.24, 0, 0.6, e); bloc(0, 1 - e, 0.28, 1); bloc(0.52, 1 - e, 0.77, 1); return 0.77
    if q == 'Z':
        bloc(0.06, 1 - t, 0.64, 1); bloc(0.04, 0, 0.66, t); poly((0.64 - g * 1.15, 1), (0.64, 1), (0.04 + g * 1.15, 0), (0.04, 0)); poly((0.06, 1), (0.15, 1), (0.06, 0.7)); poly((0.66, 0), (0.57, 0), (0.66, 0.32)); return 0.68
    raise ValueError(q)


def mot(texte, l, h, px, fond, c, g, t):
    """Le mot en capitales à empattements, sur toute la plaque (l × h), à une petite marge près."""
    p = Panneau(l, h, px, fond); hk = 600; L = 2.6 * hk * len(texte)
    im = Image.new('RGB', (round(L), hk + 24), fond); d = ImageDraw.Draw(im); x = 4
    for q in texte: x += (lettre(d, q, x, hk + 12, hk, g, t, c, fond) + 0.09) * hk
    im = im.crop((0, 0, round(x - 0.09 * hk + 4), hk + 24))
    m = round(0.04 * p.k); p.im.paste(im.resize((p.im.width - 2 * m, p.im.height - 2 * m), Image.LANCZOS), (m, m))
    return p.fini()


def petit():
    """La seconde ligne du caisson, en bâton blanc."""
    texte = 'DONER FAIT MAISON'; p = Panneau(1.5, 0.17, 54, NOIR); e, esp = 0.15, 0.22
    hk = min(0.12 * p.k, (p.im.width - 8) / (large(texte, esp, e) + e))
    ecrire(p.d, (p.im.width - (large(texte, esp, e)) * hk) / 2, p.im.height / 2 + hk / 2, hk, texte, BLANC, e, esp)
    return p.fini()


def rayures(n=9):
    """Un tiers du lambrequin, posé trois fois de suite : la feuille des boutiques compte ses rangs."""
    p = Panneau(1.6, 0.3, 20, BLANC)
    for k in range(n): p.rect(1.6 * k / n, 0, 1.6 * (k + 0.55) / n, 0.3, VERT)
    return p.fini()


def broche():
    """La plaque ronde du dessus : disque clair cerclé de sombre, et le gros cône de viande sur sa broche."""
    p = Panneau(0.6, 0.6, 28, CAISSON); d = p.d
    d.ellipse([*p.P(0.01, 0.59), *p.P(0.59, 0.01)], fill=(120, 34, 26)); d.ellipse([*p.P(0.06, 0.54), *p.P(0.54, 0.06)], fill=(240, 232, 212))
    d.polygon([p.P(*q) for q in ((0.15, 0.47), (0.45, 0.47), (0.36, 0.13), (0.24, 0.13))], fill=(160, 78, 30))
    for z in (0.39, 0.30, 0.21): d.line([p.P(0.19, z), p.P(0.41, z + 0.02)], fill=(222, 140, 64), width=round(0.035 * p.k))
    return p.fini()


def images():
    return {'117-kfd': mot('KFD', 1.5, 0.52, 36, NOIR, BLANC, 0.25, 0.14), '117-kfd-store': mot('KFD', 1.0, 0.3, 44, ROUGE, BLANC, 0.25, 0.14),
            '117-beykoz': mot('BEYKOZ', 4.2, 0.86, 27, CAISSON, VERMILLON, 0.19, 0.085), '117-doner': petit(), '117-rayures': rayures(), '117-broche': broche(),
            '117-noir': uni(NOIR), '117-rouge': uni(ROUGE), '117-caisson': uni(CAISSON), '117-vert': uni(VERT)}


def pente(F, a, b, d0, z0, d1, z1, nom):
    """Un pan en pente, de (`d0`, `z0`) au mur à (`d1`, `z1`) devant."""
    u0, u1, v0, v1 = F.R.uv(nom, 0.3, 0.7, 0.3, 0.7)
    F.E._verser(F.E.rasant, [F.q(a, d1, z1), F.q(b, d1, z1), F.q(b, d0, z0), F.q(a, d0, z0)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def capote(F, a, b, d0, z0, d1, z1, h, toile, joue):
    """Un store : sa toile en pente et ses deux joues jusqu'au bas du lambrequin."""
    pente(F, a, b, d0, z0, d1, z1, toile)
    for s, g in ((a, -1), (b, 1)): F.E.rel([F.q(s, d0, z0), F.q(s, d1, z1), F.q(s, d1, z1 - h)], (F.t[0] * g, F.t[1] * g, 0), joue)
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((a, 0), (a, d1), (b, d1), (b, 0))])


def salle(F, a, b, zs, zh, mur, haut, pieces):
    """La pièce sombre derrière la glace, sans rampe allumée : un fond uni, une bande de couleur en haut, des pièces déjà dans le lieu."""
    p = 0.62; q = F.q; F.mur(a, b, zs, zh, -p, '117-noir'); F.mur(a, b, zh - 0.5, zh - 0.22, -p + 0.01, haut)
    F.plat(a, b, -p, 0.06, zs, mur); F.plat(a, b, -p, 0.06, zh, mur, False)
    for s, g in ((a, 1), (b, -1)): F.E.rel([q(s, -p, zs), q(s, 0.06, zs), q(s, 0.06, zh), q(s, -p, zh)], (F.t[0] * g, F.t[1] * g, 0), mur)
    for m, nom in pieces: F.carte(nom, a + (b - a) * m, -0.3, zs)
    F.verre(a, b, zs, zh, 0.0, False)


def poulet(F, s0, s1, H):
    """Bandeau noir en saillie, trois capotes rouges, montants noirs, porte."""
    L = s1 - s0; X = lambda m: s0 + m * L / 8.0
    zt = H - 0.04; zb = zt - 0.84; zs, zh = 0.3, 2.5
    aplat(F, s0, s1, zb, zt, 0.3, '117-noir'); F.mur(X(2.5), X(2.5) + 1.75, zb + 0.11, zb + 0.72, 0.31, '117-kfd')
    F.plat(s0, s1, 0.0, 0.3, zt, NOIR); F.plat(s0, s1, 0.0, 0.3, zb, (70, 66, 64), False)
    for m in (1.3, 5.2):                                                              # les caissons noirs contre la pierre
        aplat(F, X(m), X(m) + 1.3, zt + 0.62, zt + 1.12, 0.2, '117-noir'); F.mur(X(m) + 0.22, X(m) + 1.08, zt + 0.72, zt + 1.02, 0.21, '117-kfd', (0.0, 1.0), (0.0, 1.0))
    for a, b, d1, dz, h, nomme in ((0.05, 1.65, 0.6, 0.32, 0.26, False), (2.15, 4.1, 0.7, 0.34, 0.28, True), (4.6, 7.95, 1.15, 0.52, 0.34, True)):
        a, b = X(a), X(b); m = (a + b) / 2; lw = h * 3.33; z1 = zb - dz
        capote(F, a, b, 0.06, zb, d1, z1, h, '117-rouge', (128, 26, 20))
        if nomme: aplat(F, a, m - lw / 2, z1 - h, z1, d1, '117-rouge'); F.mur(m - lw / 2, m + lw / 2, z1 - h, z1, d1, '117-kfd-store'); aplat(F, m + lw / 2, b, z1 - h, z1, d1, '117-rouge')
        else: aplat(F, a, b, z1 - h, z1, d1, '117-rouge')
    salle(F, X(0.2), X(7.8), zs, zh, (58, 22, 20), '117-rouge', ((0.17, 'table2'), (0.45, 'table2'), (0.83, 'table2')))
    F.pan(s0, s1, 0.0, zs, 0.06, CADRE); F.pan(s0, s1, zh, zb, 0.03, CADRE)
    for m, l in ((0.0, 0.24), (2.0, 0.12), (4.2, 0.14), (5.5, 0.1), (6.9, 0.1), (7.76, 0.24)): F.pan(X(m), X(m + l), zs, zh, 0.07, CADRE)
    F.pan(X(5.6), X(6.9), 0.0, zs, 0.075, CADRE); F.pan(X(6.22), X(6.29), zs, 2.3, 0.075, CADRE)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, zb, CADRE, g)


def flanc(F, s, g, d0, d1, z0, z1, nom):
    """Une plaque sur un flanc du caisson (`g` : -1 le gauche, 1 le droit), lue dans le bon sens."""
    a, b, c, e = F.R.uv(nom, 0, 1, 0, 1); x, y = (d1, d0) if g > 0 else (d0, d1)
    F.E._verser(F.E.rasant, [F.q(s, x, z0), F.q(s, y, z0), F.q(s, y, z1), F.q(s, x, z1)], (F.t[0] * g, F.t[1] * g, 0), None, uv=[(a, c), (b, c), (b, e), (a, e)])


def doner(F, s0, s1, H):
    """Caisson anthracite en saillie au nom rouge, plaque à la broche dessus, store vert à lambrequin rayé, entrée ouverte et panneau des plats."""
    L = s1 - s0; X = lambda m: s0 + m * L / 5.2
    zt = H + 0.02; zb = zt - 1.25; D = 1.1; a, b = X(0.1), X(5.1); zs, zh = 0.3, 2.4; z1, h, d1 = zb - 0.3, 0.34, 1.25   # pas plus : la caméra longe le mur à 1,36 m, et le store cachait le joueur (t425)
    aplat(F, a, b, zb, zt, D, '117-caisson')
    F.mur(X(0.85), X(4.35), zb + 0.36, zb + 1.07, D + 0.01, '117-beykoz')
    aplat(F, X(2.8), X(4.4), zb + 0.09, zb + 0.29, D + 0.01, '117-noir'); F.mur(X(2.85), X(4.35), zb + 0.105, zb + 0.275, D + 0.02, '117-doner')
    for s, g in ((a, -1), (b, 1)):
        F.E.rel([F.q(s, 0.0, zb), F.q(s, D, zb), F.q(s, D, zt), F.q(s, 0.0, zt)], (F.t[0] * g, F.t[1] * g, 0), CAISSON)
        flanc(F, s + 0.01 * g, g, 0.04, D - 0.04, zb + 0.54, zb + 0.755, '117-beykoz')
    F.plat(a, b, 0.0, D, zt, CAISSON); F.plat(a, b, 0.0, D, zb, CAISSON, False)
    F.mur(X(3.9), X(3.9) + 0.6, zt, zt + 0.6, D - 0.1, '117-broche')
    capote(F, a, b, 0.06, zb, d1, z1, h, '117-vert', VERT_F)
    for k in range(3): F.mur(a + (b - a) * k / 3, a + (b - a) * (k + 1) / 3, z1 - h, z1, d1, '117-rayures')
    salle(F, X(0.7), X(4.95), zs, zh, (30, 30, 30), '117-caisson', ((0.3, 'comptoir'), (0.78, 'table1')))
    F.pan(s0, s1, 0.0, zs, 0.06, CADRE); F.pan(s0, s1, zh, zb, 0.03, CADRE)
    for m, l in ((0.0, 0.7), (2.2, 0.1), (3.6, 0.1), (4.9, 0.3)): F.pan(X(m), X(m + l), zs, zh, 0.07, CADRE)
    aplat(F, X(0.2), X(0.55), 0.35, 1.85, 0.08, '117-noir'); aplat(F, X(0.24), X(0.51), 1.65, 1.77, 0.085, '117-rouge')
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, zb, CADRE, g)


LIGNES = {'crousti': dict(place=[[-64.3, 131.69], 5.8]), 'beykoz': dict(place=[[-71.0, 131.45], 5], metier='grill', rang='T')}
FACADES = {'crousti': poulet, 'beykoz': doner}
LOIN = {'crousti': (), 'beykoz': ()}
