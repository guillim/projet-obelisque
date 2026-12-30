"""107, rue Saint-Lazare (lieu `havre`, T971). Aucune photo de ces deux fronts : les panoramas Panoramax les plus proches sont à 41 m et les
montrent de trop biais. Devantures sobres de leur métier. Mètres depuis le bord gauche vu de la rue et depuis le trottoir.

Dr. Martiens (`marteau`), chaussures : à confirmer (charte de la marque et relevé, non vue)
  police : « Dr. Martiens » en bas de casse grasses et rondes, jaunes, au milieu du bandeau, la moitié de sa largeur
  couleurs : noir franc (bandeau, montants, soubassement), lettres et filet jaunes
  forme en gros : bandeau sur toute la largeur ; glace, porte au milieu, glace
  enseigne sur la rue : petite, carrée, noire, « Dr. M » jaune, au bout gauche
  signes distinctifs : le filet jaune sous le bandeau

Maison Bradier (`bradier`, ajoutée), boulangerie : à confirmer (allure inconnue)
  police : « Maison Bradier » crème, droite, à traits fins, au milieu du bandeau
  couleurs : brun rouge sombre (bandeau, bois), crème, la salle claire d'une boulangerie derrière la glace
  forme en gros : bandeau ; glace, porte à droite
  enseigne sur la rue : aucune
  signes distinctifs : aucun"""
from devantures_outils import Panneau, aplat, drapeau, uni
from enseignes_rue import glyphe

LIEU = 'havre'
LIGNES = {'bradier': dict(place=[[52.3, 137.1], 6.0], metier='pain', rang='T')}

NOIR, JAUNE, PIERRE = (20, 19, 19), (246, 196, 34), (214, 196, 166)
BRUN, CREME = (92, 40, 32), (240, 224, 190)
ZH, ZF = 2.85, 3.55                                                                 # haut des glaces, haut du bandeau


def images():
    r = {n: uni(c) for n, c in (('stl107-noir', NOIR), ('stl107-jaune', JAUNE), ('stl107-brun', BRUN), ('stl107-creme', CREME), ('stl107-pierre', PIERRE))}
    a = Panneau(4.4, 0.7, 56, NOIR); nom, z, h, e, esp = 'Dr. Martiens', 0.15, 0.42, 0.17, 0.22; a.baton(0.2, 4.2, z, h, nom, JAUNE, e, 0.0, esp)
    # le point du « i » se soudait à son fût : une coupure noire au-dessus de lui
    w = [glyphe(q)[0] if q != ' ' else 0.1 for q in nom]; kx = (4.0 - e * h) / (sum(w) + esp * (len(w) - 1)); x = 0.2 + e * h / 2 + (sum(w[:8]) + esp * 8) * kx
    y = z + e * h / 2 + 0.66 * h * (1 - e); a.rect(x - e * h * 0.6, y - 0.022, x + e * h * 0.6, y + 0.022, NOIR); r['stl107-martiens'] = a.fini()
    d = Panneau(0.6, 0.6, 60, NOIR); d.baton(0.07, 0.53, 0.19, 0.22, 'Dr. M', JAUNE, 0.2, 0.0, 0.2); r['stl107-drapeau'] = d.fini()
    b = Panneau(3.8, 0.7, 56, BRUN); b.baton(0.15, 3.65, 0.19, 0.34, 'Maison Bradier', CREME, 0.12, 0.0, 0.3); r['stl107-bradier'] = b.fini()
    return r


def P(F, a, b, z0, z1, d, nom): aplat(F, a, b, z0, z1, d, nom)


def bandeau(F, s0, s1, H, nom, large, fond):
    """La plaque du nom au milieu, le bandeau uni de part et d'autre, la pierre au-dessus."""
    m = (s0 + s1) / 2
    F.mur(m - large / 2, m + large / 2, ZH, ZF, 0.12, nom); P(F, s0, m - large / 2, ZH, ZF, 0.12, fond); P(F, m + large / 2, s1, ZH, ZF, 0.12, fond)
    F.plat(s0, s1, 0.0, 0.12, ZH, NOIR, False)
    if H > ZF: P(F, s0, s1, ZF, H, 0.09, 'stl107-pierre')


def piece(F, cle, a, b, z0, eb):
    """La pièce de série derrière la glace (`boutiques.garnir`) ; ses objets s'arrêtent à `eb`."""
    import boutiques as BO
    q = BO.BOUTIQUES[cle]; fond, sol, mur, pieces = BO.garnir(q); prof = BO.PROF[q['rang']]
    F.boite(a, b, z0, ZH, prof, fond, sol, mur); F.etaler(a, eb, z0, prof, pieces, q['rang'], 0); F.verre(a, b, z0, ZH, 0.0, False, prof)


def chaussures(F, s0, s1, H):
    """La pièce déjà en place derrière les glaces (`boutiques.garnir`), la porte au milieu."""
    m = (s0 + s1) / 2; a, b = s0 + 0.2, s1 - 0.2; z0 = 0.4
    P(F, s0, a, 0.0, ZH, 0.1, 'stl107-noir'); P(F, b, s1, 0.0, ZH, 0.1, 'stl107-noir')
    bandeau(F, s0, s1, H, 'stl107-martiens', 4.4, 'stl107-noir')
    P(F, a, b, ZH - 0.09, ZH - 0.02, 0.13, 'stl107-jaune')
    piece(F, 'marteau', a, b, z0, b)
    P(F, a, b, 0.0, z0, 0.06, 'stl107-noir')
    for x in (m - 0.7, m + 0.62): P(F, x, x + 0.08, 0.0, ZH, 0.05, 'stl107-noir')
    P(F, m - 0.62, m + 0.62, 2.3, 2.42, 0.04, 'stl107-noir')
    drapeau(F, s0 + 0.1, ZF, 'stl107-drapeau', 0.55, 0.55, NOIR, 0.2, NOIR)


def boulangerie(F, s0, s1, H):
    """Sobre : bandeau brun au nom crème, glace à gauche, porte à droite, les pains de la pièce de série derrière."""
    a, b = s0 + 0.22, s1 - 0.22; p = b - 1.2
    P(F, s0, a, 0.0, ZH, 0.1, 'stl107-brun'); P(F, b, s1, 0.0, ZH, 0.1, 'stl107-brun')
    bandeau(F, s0, s1, H, 'stl107-bradier', 3.8, 'stl107-brun')
    piece(F, 'bradier', a, b, 0.55, p)
    P(F, a, b, 0.0, 0.55, 0.05, 'stl107-brun'); P(F, p, p + 0.1, 0.0, ZH, 0.05, 'stl107-brun')
    P(F, a, b, 2.3, 2.4, 0.04, 'stl107-creme')


FACADES = {'marteau': chaussures, 'bradier': boulangerie}
LOIN = {c: () for c in FACADES}
