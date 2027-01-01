"""La chaîne « Quik » (nom du jeu) posée toute seule (T1391) : ses restaurants, clé par clé ; tout le reste est à `chaine_rapide.py`. Contrat : `garnitures.py`."""
import chaine_rapide as CH
import metier_quik as M

COMMERCES = {}
BOUTIQUES = dict.fromkeys(('cy-burger', 'vif', 'ita27-rapide'), 'quik')
def garnir(P): return CH.garnir(P, M)
