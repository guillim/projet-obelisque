"""119, rue Saint-Lazare (lieu `havre`, T971) : la restauration rapide, sous son nom de jeu (`docs/lieux/commerces.md`).
Vu, regardé seulement, sur Panoramax : 15 octobre 2025 (de près, le soir), 13 août 2025 (de la chaussée), 18 mai 2018. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

McDonard's (`mcdonard`)
  police : bâton gras à bouts ronds, bas de casse, blanc lumineux, au tiers droit du bandeau ; à gauche un « M » crème et fin (notre lettre droite, pas leur emblème) ; le même mot, crème et penché, à gauche sur le lambrequin
  couleurs : bandeau vert-noir, store vert olive sombre, lettres blanches et crème, M crème (jaune, il rappelait trop l'emblème) ; au-dessus le bois brun chaud de la maison
  forme en gros : bandeau plein sur toute la largeur, grand store très avancé dessous, vitres à montants sombres, porte à droite du milieu
  enseigne sur la rue : une potence carrée sombre au « M » crème, au bout droit, au-dessus du bandeau
  signes distinctifs : la balustrade de bois (main courante saillante, balustres sur le noir) juste au-dessus du bandeau"""
import numpy as np

import boutiques as BO
from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import ecrire, large

LIEU = 'havre'
NOM = "McDonard's"
FOND, LAMBREQUIN, CADRE = (32, 40, 34), (38, 46, 30), (26, 30, 28)
OLIVE_HAUT, OLIVE_BAS, OLIVE_JOUE, CREME = (32, 40, 26), (60, 70, 42), (36, 44, 26), (244, 228, 180)
BLANC, BOIS, VIDE = (252, 252, 248), (134, 102, 78), (14, 10, 8)
LN, HN, PN = 3.0, 0.42, 90                                                          # le mot du bandeau : largeur, hauteur, texels par mètre
LV, HV = 2.5, 0.36                                                                  # le mot du lambrequin
C_M = 0.7                                                                           # le côté du M
LB, HB = 9.0, 0.5                                                                  # la balustrade


def mot(l, h, px, fond, haut, e, c, pente=0.0):
    """Le nom au trait gras à bouts ronds, serré à la largeur de sa plaque sans changer sa hauteur de capitales `haut` ; `pente` : il se couche."""
    from PIL import Image, ImageDraw
    p = Panneau(l, h, px, fond); esp = 0.16; n = large(NOM, esp, e) + e + pente; hk = haut * p.k
    im = Image.new('L', (round(n * hk) + 4, p.im.size[1]), 0); ecrire(ImageDraw.Draw(im), e * hk / 2 + 2, (h / 2 + haut / 2) * p.k, hk, NOM, 255, e, esp, 'baton', pente)
    lw = round((l - 0.1) * p.k); p.im.paste(c, (round(0.05 * p.k), 0), im.resize((lw, im.height), Image.LANCZOS))
    return p.fini()


LETTRE_M = ((0.13, 0.12), (0.17, 0.59), (0.36, 0.3), (0.55, 0.59), (0.59, 0.12))


def lettre_m(p):                                                                    # un M droit, à nous : deux jambages et un V, au trait fin à bouts ronds
    Q = LETTRE_M
    p.d.line([p.P(*q) for q in Q], fill=CREME, width=round(0.072 * p.k), joint='curve')
    for q in Q: x, y = p.P(*q); r = 0.036 * p.k; p.d.ellipse([x - r, y - r, x + r, y + r], fill=CREME)


def toile():                                                                        # le dégradé du store : sombre au mur (le haut), clair devant
    t = np.linspace(0, 1, 12)[:, None]; im = (np.array(OLIVE_HAUT) * (1 - t) + np.array(OLIVE_BAS) * t).astype(np.uint8)
    return np.repeat(im[:, None, :], 4, axis=1), 1, 1, None


def images():
    r = {'119-mot': mot(LN, HN, PN, FOND, 0.3, 0.17, BLANC), '119-store-mot': mot(LV, HV, 64, LAMBREQUIN, 0.23, 0.17, CREME, 0.18)}
    m = Panneau(C_M, C_M, 66, FOND); lettre_m(m); r['119-m'] = m.fini()
    b = Panneau(LB, HB, 22, VIDE)                                                    # balustres tournés détachés sur le vide noir
    b.rect(0, 0, LB, 0.07, BOIS)
    for k in range(27): x = 0.33 * k + 0.11; b.rect(x + 0.025, 0.07, x + 0.095, HB, BOIS); b.rect(x, 0.13, x + 0.12, 0.26, BOIS)
    for k in range(4): x = (LB - 0.2) * k / 3; b.rect(x, 0, x + 0.2, HB, BOIS)
    r['119-balustre'] = b.fini()
    r['119-fond'], r['119-toile'], r['119-lambrequin'], r['119-blanc'] = uni(FOND), toile(), uni(LAMBREQUIN), uni((214, 214, 206))
    return r


def pente(F, a, b, d0, z0, d1, z1, nom):
    """Un pan en pente, de (`d0`, `z0`) au mur à (`d1`, `z1`) devant ; le bas de l'image est devant."""
    u0, u1, v0, v1 = F.R.uv(nom, 0.3, 0.7, 0.04, 0.96)
    F.E._verser(F.E.rasant, [F.q(a, d1, z1), F.q(b, d1, z1), F.q(b, d0, z0), F.q(a, d0, z0)], (*F.jour, 0), None, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])


def facade(F, s0, s1, H):
    """Balustrade de bois, bandeau vert-noir au M crème et au nom blanc, grand store en pente, vitres à montants, porte, potence."""
    L = s1 - s0; X = lambda m: s0 + m * L / 9.0
    zt = H - 0.04; zb1 = zt; zb0 = zb1 - 0.76; z1, h, d1 = 2.3, 0.36, 1.5; zs, zh = 0.42, 2.36
    F.mur(s0, s1, zb1, zb1 + HB, 0.14, '119-balustre'); F.bloc(s0, s1, 0.0, 0.3, zb1 + HB, zb1 + HB + 0.09, BOIS, 'fhb')   # la balustrade et sa main courante saillante
    aplat(F, s0, s1, zb0, zb1, 0.1, '119-fond')
    F.mur(X(1.0), X(1.0) + C_M, zb0 + 0.03, zb0 + 0.03 + C_M, 0.11, '119-m')
    F.mur(X(4.7), X(4.7) + LN, zb0 + 0.18, zb0 + 0.18 + HN, 0.11, '119-mot')
    pente(F, s0, s1, 0.1, zb0, d1, z1, '119-toile')
    aplat(F, s0, X(0.45), z1 - h, z1, d1, '119-lambrequin'); F.mur(X(0.45), X(0.45) + LV, z1 - h, z1 - h + HV, d1, '119-store-mot'); aplat(F, X(0.45) + LV, s1, z1 - h, z1, d1, '119-lambrequin')
    F.plat(s0, s1, d1 - 0.01, d1 + 0.01, z1 + 0.012, (112, 122, 88))                # la barre du store : une arête claire
    for s, g in ((s0, -1), (s1, 1)): F.E.rel([F.q(s, 0.1, zb0), F.q(s, d1, z1), F.q(s, d1, z1 - h)], (F.t[0] * g, F.t[1] * g, 0), OLIVE_JOUE)
    F.E.couverts.append([F.q(*v, 0)[:2] for v in ((s0, 0), (s0, d1), (s1, d1), (s1, 0))])
    # sous le store : la salle de série derrière la glace, le soubassement, les montants, la porte
    q = BO.BOUTIQUES['mcdonard']; fond, sol, mur, P = BO.garnir(q); prof = BO.PROF[q['rang']]
    a, b = X(0.25), X(8.75); F.boite(a, b, zs, zh, prof, fond, sol, mur); F.etaler(a, b, zs, prof, P, q['rang'], 0); F.verre(a, b, zs, zh, 0.0, False)
    F.pan(s0, s1, 0.0, zs, 0.06, CADRE)
    for m, l in ((0.0, 0.28), (2.2, 0.1), (4.2, 0.12), (6.6, 0.12), (8.72, 0.28)): F.pan(X(m), X(m + l), zs, zh, 0.07, CADRE)
    F.pan(X(4.32), X(6.6), 1.9, 2.0, 0.075, CADRE); F.pan(X(5.42), X(5.5), zs, 1.9, 0.075, CADRE); F.pan(X(4.32), X(6.6), 0.0, zs, 0.075, CADRE)
    aplat(F, X(4.72), X(4.8), 0.9, 1.5, 0.08, '119-blanc'); aplat(F, X(6.1), X(6.18), 0.9, 1.5, 0.08, '119-blanc')
    F.pan(s0, s1, zh, zb0, 0.03, CADRE)
    for s, g in ((s0, -1), (s1, 1)): F.joue(s, -0.03, 0.1, 0.0, zt, CADRE, g)
    drapeau(F, s1 - 0.14, zb1 + 0.06, '119-m', 0.66, 0.66, FOND, 0.24)


LIGNES = {'mcdonard': dict(place=[[-78, 131], 9], metier='grill', rang='T')}
FACADES = {'mcdonard': facade}
HD = ('mcdonard',)                                                                  # T1397 : sa HD (`havre/pres.py`) suit cette façade, cote pour cote : changer l'une, c'est changer l'autre
LOIN = {'mcdonard': ()}
