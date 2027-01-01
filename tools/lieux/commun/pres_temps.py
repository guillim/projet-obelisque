"""T1350 : où part le temps de `pres_auto.py … --rue`. Horloge et processeur, par étape ; le temps d'une étape appelée dans une autre est ôté de celle-ci.
Le processeur compte celui des programmes lancés (vitest, navigateur) : la machine est souvent partagée, l'horloge seule ne dit rien."""
import atexit, collections, contextlib, functools, os, time

CUMUL, PILE = collections.defaultdict(lambda: [0, 0.0, 0.0]), []
def instant(): return time.time(), sum(os.times()[:4])
@contextlib.contextmanager
def temps(etape):
    debut = instant(); PILE.append([0.0, 0.0])
    try: yield
    finally:
        dedans = PILE.pop(); tout = [b - a for a, b in zip(debut, instant())]
        c = CUMUL[etape]; c[0] += 1
        for k in (0, 1):
            c[k + 1] += tout[k] - dedans[k]
            if PILE: PILE[-1][k] += tout[k]
def mesurer(module, fonction, etape):
    """Remplace `module.fonction` par elle-même, chronométrée ; `etape` : un nom, ou de quoi le tirer des arguments."""
    f = getattr(module, fonction)
    @functools.wraps(f)
    def g(*a, **k):
        with temps(etape(*a) if callable(etape) else etape): return f(*a, **k)
    setattr(module, fonction, g)
def releve():
    if not CUMUL: return
    print('temps par étape (horloge, processeur, appels) :')
    for nom, (n, h, c) in sorted(CUMUL.items(), key=lambda q: -q[1][1]): print('  %6.0f s %6.0f s %4d  %s' % (h, c, n, nom))
    print('  %6.0f s %6.0f s       total mesuré' % tuple(sum(v[k] for v in CUMUL.values()) for k in (1, 2)))
atexit.register(releve)
