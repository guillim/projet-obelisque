"""1, rue du Havre (lieu `havre`, T971). Vu sur les photos Panoramax du 15 octobre 2026, regardées seulement.
Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Banque, à l'angle (`banque`) : SG
  police : capitales blanches demi-grasses, puis un emblème (le nôtre), l'ensemble petit et centré
  couleurs : pierre beige à grands panneaux (bandeau et piles), baie presque noire
  forme en gros : bandeau long sur une grande baie noire, deux distributeurs sombres à fronton clair à droite
  enseigne sur la rue : un petit carré à notre emblème, en potence au bout droit du bandeau
  signes distinctifs : le noir de la baie dans le beige, les deux distributeurs

Esthète (`isaure`) : le cachemire
  police : capitales bâton, bleu nuit, très espacées ; « CACHEMIRE » deux fois plus petit dessous
  couleurs : panneau beige pierre uni, lettres bleu nuit, vitrine sombre aux montants noirs
  forme en gros : grand panneau clair sur une vitrine sombre, entrée à gauche
  enseigne sur la rue : un carré noir en potence, à gauche
  signes distinctifs : le nom sur deux lignes au milieu du panneau, les mannequins (pièces gardées)
  (la marquise de la photo est celle de l'abribus)

BRED, dans OpenStreetMap au 1 : sur l'immeuble d'en face de la rue transversale, sans mur dans ce lieu ; non dessinée."""
import devantures_outils as DV
from devantures_outils import Panneau, aplat, creux, drapeau, uni
from enseignes_rue import ecrire, large
from zones_outils import SLAB_H

LIEU = 'havre'

# les petits aplats dans une seule plaque (teintes voisines proches : au loin elles bavent) ; les deux grands fonds ont chacun la leur
COULEURS = dict(noir=(16, 16, 18), anthracite=(46, 46, 52), ecran=(68, 86, 100), joint=(122, 106, 88), pierre=(206, 188, 160), blanc=(226, 226, 222))
BEIGE, CREME = (172, 150, 122), (212, 196, 172)                                    # bandeau et piles de la banque ; panneau du cachemire
NOIR, BLANC, OR, NUIT = COULEURS['noir'], (244, 244, 240), (226, 176, 72), (26, 26, 62)
LB, HB = 1.32, 0.31                                                                 # le nom de la banque
LE, HE = 2.04, 0.7                                                                  # les deux lignes du cachemire


def ligne(p, x0, x1, z, h, texte, c, e, esp):
    """`texte` au bâton de `x0` à `x1`, capitales de `h`, pied en `z` : serré ou étiré d'un cinquième au plus par l'appelant."""
    from PIL import Image, ImageDraw
    hk = h * p.k; n = large(texte, esp, e) + e
    m = Image.new('L', (round(n * hk) + 4, round(hk * 1.6)), 0); ecrire(ImageDraw.Draw(m), e * hk / 2 + 2, hk * 1.35, hk, texte, 255, e, esp)
    X0, Y = p.P(x0, z); m = m.resize((round((x1 - x0) * p.k), m.height), Image.LANCZOS); p.im.paste(c, (round(X0), round(Y - hk * 1.35)), m)


def embleme(p, x, z, c):
    """Le nôtre : trois jetons dorés empilés en marches (ni carré ni barre rouge : ce serait celui de l'enseigne vue)."""
    for k in range(3):
        for j in range(k + 1): p.rect(x + c * 0.36 * k, z + c * 0.36 * j, x + c * (0.36 * k + 0.28), z + c * (0.36 * j + 0.28), OR)


def images():
    r = {'hav001-beige': uni(BEIGE), 'hav001-nuit': uni((13, 13, 16)), 'hav001-creme': uni(CREME)}
    t = Panneau(0.4 * len(COULEURS), 0.4, 20, NOIR)
    for k, c in enumerate(COULEURS.values()): t.rect(0.4 * k, 0, 0.4 * k + 0.4, 0.4, c)
    r['hav001-teintes'] = t.fini()
    p = Panneau(LB, HB, 56, BEIGE)
    ligne(p, 0.02, 1.0, 0.05, 0.21, 'BANQUE', BLANC, 0.16, 0.16)
    embleme(p, 1.08, 0.055, 0.21)
    r['hav001-banque'] = p.fini()
    p = Panneau(0.5, 0.5, 32, BEIGE); embleme(p, 0.09, 0.1, 0.32); r['hav001-carre'] = p.fini()
    p = Panneau(LE, HE, 44, CREME)
    ligne(p, 0.05, 1.99, 0.34, 0.255, 'ESTHÈTE', NUIT, 0.15, 0.55); ligne(p, 0.36, 1.68, 0.06, 0.112, 'CACHEMIRE', NUIT, 0.17, 0.6)
    r['hav001-esthete'] = p.fini()
    p = Panneau(0.62, 0.66, 32, NOIR); ligne(p, 0.05, 0.57, 0.29, 0.11, 'ESTHÈTE', BLANC, 0.17, 0.3); r['hav001-potence'] = p.fini()
    return r


def P(F, a, b, z0, z1, d, c):
    k = list(COULEURS).index(c); aplat(F, a, b, z0, z1, d, ('hav001-teintes', ((k + 0.3) / len(COULEURS), (k + 0.7) / len(COULEURS)), (0.3, 0.7)))


def salle(F, cle, a, b, z0, z1):
    """La boutique gardée derrière sa glace, fond et joues sombres."""
    import boutiques as BO
    q = BO.BOUTIQUES[cle]; _, sol, _, pieces = BO.garnir(q); prof = BO.PROF[q['rang']]
    F.boite(a, b, z0, z1, prof, 'hav001-nuit', sol, (46, 40, 38)); F.etaler(a, b, z0, prof, pieces, q['rang'], 0); F.verre(a, b, z0, z1, 0.0, False, prof)


def banque(F, s0, s1, H):
    """Les piles et le bandeau de pierre beige, la baie presque noire, deux distributeurs à droite."""
    X = lambda m: s0 + m * (s1 - s0) / 6.6
    a, b, zb, zh = X(0.95), X(5.95), 2.66, min(3.34, H - 0.2)
    for x, y in ((s0, a), (b, s1)): aplat(F, x, y, 0.0, zb, 0.09, 'hav001-beige')
    aplat(F, s0, s1, zb, zh, 0.09, 'hav001-beige'); P(F, s0, s1, zh, zh + 0.1, 0.11, 'noir')
    if H > zh + 0.1: P(F, s0, s1, zh + 0.1, H, 0.06, 'pierre')
    for z in (1.05, 2.05):
        for x, y in ((s0, a), (b, s1)): P(F, x, y, z, z + 0.025, 0.095, 'joint')
    for x in (a, X(2.3), X(4.6), b - 0.025): P(F, x, x + 0.025, zb, zh, 0.095, 'joint')
    c = (a + b) / 2; F.mur(c - LB / 2, c + LB / 2, zb + 0.19, zb + 0.19 + HB, 0.1, 'hav001-banque')
    drapeau(F, X(6.4), zb + 0.08, 'hav001-carre', 0.5, 0.5, BEIGE, 0.12)
    creux(F, a, b, SLAB_H, zb, 0.62, (12, 12, 14), (10, 10, 12)); F.verre(a, b, SLAB_H, zb, -0.05, False)
    for x, y in ((a, c), (c, b)): F.mur(x, y, SLAB_H, zb, -0.6, 'hav001-nuit')                  # le fond sombre de la salle
    for x in (a, X(2.2), b - 0.07): P(F, x, x + 0.07, 0.0, zb, 0.02, 'anthracite')
    # les distributeurs : corps sombre, écran, fronton clair
    for m in (4.0, 5.0):
        P(F, X(m), X(m + 0.78), 0.0, 1.72, 0.04, 'anthracite'); P(F, X(m), X(m + 0.78), 1.72, 1.95, 0.07, 'blanc')
        P(F, X(m + 0.16), X(m + 0.62), 1.12, 1.52, 0.06, 'ecran'); P(F, X(m + 0.16), X(m + 0.62), 0.86, 0.99, 0.08, 'noir')


def esthete(F, s0, s1, H):
    """Le panneau beige et son nom bleu nuit, la vitrine sombre, l'entrée à gauche."""
    X = lambda m: s0 + m * (s1 - s0) / 4.1
    a, b, zb, zh = X(0.14), X(3.96), 2.48, min(3.62, H - 0.1)
    for x, y in ((s0, a), (b, s1)): P(F, x, y, 0.0, H, 0.08, 'pierre')
    aplat(F, a, b, zb, zh, 0.09, 'hav001-creme')
    if H > zh: P(F, a, b, zh, H, 0.07, 'pierre')
    z = 2.78                                                                        # assez haut pour passer au-dessus de la barre du trottoir, vu de 8 m
    F.mur((a + b - LE) / 2, (a + b + LE) / 2, z, z + HE, 0.095, 'hav001-esthete')
    drapeau(F, s0 + 0.05, zb + 0.2, 'hav001-potence', 0.62, 0.66, NOIR, 0.12)
    creux(F, X(0.24), X(1.24), SLAB_H, zb, 0.62, NOIR, (24, 22, 22)); F.verre(X(0.24), X(1.24), SLAB_H, zb, -0.05, False)
    F.mur(X(0.24), X(1.24), SLAB_H, zb, -0.6, 'hav001-nuit')                                    # le dedans sombre derrière la porte
    P(F, X(1.34), b, 0.0, 0.34, 0.04, 'noir'); salle(F, 'isaure', X(1.34), b - 0.08, 0.34, zb)
    P(F, a, b, zb - 0.08, zb, 0.1, 'noir'); P(F, a, X(0.24), 0.0, zb, 0.04, 'noir')
    for x in (X(1.24), X(2.6), b - 0.1): P(F, x, x + 0.09, 0.0, zb, 0.045, 'noir')


FACADES = {'banque': banque, 'isaure': esthete}
LOIN = {c: () for c in FACADES}
