"""La chaîne « McDonard's » (nom du jeu) posée toute seule (T1390) : ses restaurants, clé par clé ; tout le reste est à `chaine_rapide.py`. Contrat : `garnitures.py`."""
import chaine_rapide as CH
import metier_mcdonard as M

COMMERCES = {}
BOUTIQUES = dict.fromkeys(('wa-donard', 'mcdonard', 'macadams', 'macadams-g', 'ita34-rapide'), 'mcdonard')
def garnir(P): return CH.garnir(P, M)
