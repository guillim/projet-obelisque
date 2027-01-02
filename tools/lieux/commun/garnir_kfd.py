"""La chaîne « KFD » (nom du jeu) posée toute seule (T1393) : ses restaurants, clé par clé ; tout le reste est à `chaine_rapide.py`. Contrat : `garnitures.py`."""
import chaine_rapide as CH
import metier_kfd as M

COMMERCES = {}
BOUTIQUES = dict.fromkeys(('crousti', 'mon20-rapide2'), 'kfd')
def garnir(P): return CH.garnir(P, M)
