"""Quel triangle se voit à chaque pixel d'une petite image : la boucle de `voisin._voir`, en Rust (`voir.rs`, T720), la même en Python en secours.

La bibliothèque est compilée au premier besoin par `rustc` seul, dans ~/.cache/projet-obelisque (hors du dépôt), sous un nom tiré de la source, des
réglages et de la version de rustc : une source changée se recompile, et des constructions en parallèle peuvent la poser en même temps."""
import ctypes, functools, hashlib, os, subprocess, tempfile

import numpy as np

SOURCE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voir.rs')
REGLAGES = ('--crate-name', 'voir', '--crate-type', 'cdylib', '--edition', '2021', '-O', '-C', 'panic=abort')


def trace_python(X, Y, W, ok, L, H):
    """[H, L] : le rang du triangle le plus proche, -1 où il n'y en a pas. `X`, `Y` [n, 3] en pixels, `W` l'inverse de la profondeur, `ok` [n] : à dessiner."""
    Z = np.full((H, L), 0.0); qui = np.full((H, L), -1)
    for i in np.flatnonzero(ok):
        x, y, w = X[i], Y[i], W[i]; a, b = max(0, int(x.min() - 0.5)), min(L - 1, int(x.max() + 0.5)); c, e = max(0, int(y.min() - 0.5)), min(H - 1, int(y.max() + 0.5))
        q = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(q) < 1e-9 or b < a or e < c: continue
        px, py = np.arange(a, b + 1)[None, :] + 0.5, np.arange(c, e + 1)[:, None] + 0.5
        u = ((y[1] - y[2]) * (px - x[2]) + (x[2] - x[1]) * (py - y[2])) / q; v = ((y[2] - y[0]) * (px - x[2]) + (x[0] - x[2]) * (py - y[2])) / q; z = u * w[0] + v * w[1] + (1 - u - v) * w[2]
        m = (np.minimum(np.minimum(u, v), 1 - u - v) >= -1e-6) & (z > Z[c:e + 1, a:b + 1]); Z[c:e + 1, a:b + 1][m] = z[m]; qui[c:e + 1, a:b + 1][m] = i
    return qui


def _compiler():
    """Le chemin de la bibliothèque, compilée si elle manque ; écrite à côté puis renommée d'un coup, jamais lue à moitié."""
    version = subprocess.run(['rustc', '-vV'], check=True, capture_output=True).stdout; source = open(SOURCE, 'rb').read()
    clef = hashlib.sha256(b'\0'.join((source, ' '.join(REGLAGES).encode(), version))).hexdigest()[:16]
    dossier = os.path.join(os.environ.get('XDG_CACHE_HOME') or os.path.expanduser('~/.cache'), 'projet-obelisque'); lib = os.path.join(dossier, 'voir-%s.so' % clef)
    if not os.path.exists(lib):
        os.makedirs(dossier, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dossier) as d:
            neuve = os.path.join(d, 'voir.so'); subprocess.run(['rustc', *REGLAGES, '-o', neuve, SOURCE], check=True, capture_output=True); os.replace(neuve, lib)
    return lib


@functools.lru_cache(None)
def bibliotheque():
    """La fonction de `voir.rs`, ou None (dit une fois) si rustc manque ou échoue."""
    try: f = ctypes.CDLL(_compiler()).tracer_c
    except (OSError, subprocess.CalledProcessError, AttributeError) as x:
        print('voir.rs non compilé, boucle Python bien plus lente : %s' % ((getattr(x, 'stderr', b'') or b'').decode(errors='replace').strip() or x), flush=True); return None
    t = lambda d, **k: np.ctypeslib.ndpointer(d, flags=('C_CONTIGUOUS', *k.get('plus', ())))
    f.argtypes = [ctypes.c_size_t, t(np.float64), t(np.float64), t(np.float64), t(np.bool_), ctypes.c_size_t, ctypes.c_size_t, t(np.int64, plus=('WRITEABLE',))]; f.restype = None
    return f


def trace_rust(X, Y, W, ok, L, H):
    """Comme `trace_python`, au pixel près."""
    X, Y, W, ok = (np.ascontiguousarray(q, t) for q, t in ((X, float), (Y, float), (W, float), (ok, bool))); n = len(ok); qui = np.full((H, L), -1, np.int64)
    if not X.shape == Y.shape == W.shape == (n, 3): raise ValueError('voir : tailles différentes : %s %s %s %d' % (X.shape, Y.shape, W.shape, n))
    bibliotheque()(n, X, Y, W, ok, L, H, qui)
    return qui


def trace(*a): return (trace_rust if bibliotheque() else trace_python)(*a)
