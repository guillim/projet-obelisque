"""La chaîne « Burger Kinq » (nom du jeu) posée toute seule (T1392) : ses restaurants, clé par clé ; tout le reste est à `chaine_rapide.py`. Contrat : `garnitures.py`."""
import chaine_rapide as CH
import metier_kinq as M

COMMERCES = {}
BOUTIQUES = dict.fromkeys(('wa-burger', 'am-marquisam', 'marquis', 'marquisangle', 'marquisretour'), 'kinq')
def garnir(P): return CH.garnir(P, M)
