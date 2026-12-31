"""T749 : les recettes d'essai de t749-interieurs-a-part.test.mjs, mises dans la copie du dépôt à la place de celles d'un vrai lieu : aucune
boutique du jeu n'y sert, elles peuvent donc toutes changer ou devenir des intérieurs à part. `temoin`, sans métier ; deux standards du même métier."""
import etalages_pres as E
import metier_boulangerie as BO
from devanture_pres import Atelier

PROF, HAUT = 3.0, 2.95
TEINTE = (60, 90, 70)
DEHORS = {'noir': (TEINTE, 'peint', 0.2, 0.34, 0.0, 0), 'laiton': ((196, 150, 84), 'brosse', 0.12, 0.36, 0.65, 3)}
A_PART = False                                                                      # la première standard, tout dans son atlas


def dehors(A):
    E.voiles(A); A.part = 'menuiserie'; E.soubassement(A, 0.2, 8.2, 0.42, 'noir'); E.cadre(A, 0.2, 8.2, 0.42, 2.66, 'noir', 2, filet='laiton'); E.pied(A, 0, 8.4)
    return A


def temoin(a, b):
    A = Atelier('temoin', a, b, {**BO.MATIERES, **DEHORS}, {**BO.COULEURS}, BO.LAMPES, BO.AMBIANCE)
    BO.peindre(A); BO.salle(A, **BO.SALLE); return dehors(A)


def standard(cle):
    def recette(a, b):
        if A_PART and cle == 'une': A = Atelier(cle, a, b, {**BO.MATIERES, **DEHORS}, {**BO.COULEURS}, BO.LAMPES, BO.AMBIANCE); BO.peindre(A)
        else: A = Atelier(cle, a, b, DEHORS, {'c-lettre': (244, 232, 204)}, BO.LAMPES, BO.AMBIANCE, metier=BO.palette(), taille=(592, 200), y0=0, libres=((512, 0, 592, 200),))
        BO.salle(A, **BO.SALLE); BO.poser(A, BO.MODELE); return dehors(A)
    return recette


RECETTES = {'temoin': (temoin, HAUT), 'une': (standard('une'), HAUT), 'deux': (standard('deux'), HAUT)}
