"""T717 : les boucles de pixels écrites en C (caches.c, caches_epreuve.c), compilées à l'usage par `cc` dans un dossier temporaire : rien n'est gardé, rien ne peut être périmé.
Les mêmes flottants, dans le même ordre, que le calcul d'origine : -ffp-contract=off interdit les opérations fusionnées, que le processeur les connaisse ou non."""
import os, subprocess

ICI = os.path.dirname(os.path.abspath(__file__))


def compiler(source, sortie, *reglages):
    """`source` (nom sans .c) → `sortie`. D'abord avec toutes les instructions du processeur, sinon sans. Lève CalledProcessError, ou OSError s'il n'y a pas de `cc`."""
    args = lambda *plus: ['cc', '-O3', '-ffp-contract=off', *plus, *reglages, '-o', sortie, os.path.join(ICI, source + '.c'), '-lm']
    if subprocess.run(args('-march=native'), stderr=subprocess.DEVNULL).returncode: subprocess.run(args(), check=True)
