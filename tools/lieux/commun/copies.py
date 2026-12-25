"""Copies d'un modèle (sorties des Tuileries en T363) : instances (`modele`) ou cuites dans un maillage (`Moules.cuire`)."""
import math

import zones_tuileries_statues as ST
from jardin import RENVOI_TOURNE, VERT, Volumes
from mobilier_jardin import socle
from zones_outils import VERS_SOLEIL


def modele(nom, mat, fab):
    m = Volumes(local=True); fab(m); C, N = m.a['color'], m.a['normal']
    if mat == 'vcFlatP':
        for i in range(0, len(N), 3):
            if abs(N[i + 1]) < 0.5: C[i:i + 3] = [v * f for v, f in zip(C[i:i + 3], RENVOI_TOURNE)]
    return dict(nom=nom, mat=mat, m=m, modele=True)


def chaise_loin(m):
    m.plan([(-0.21, -0.21, 0.43), (0.2, -0.21, 0.43), (0.2, 0.21, 0.43), (-0.21, 0.21, 0.43)], VERT, (0, 0, 1))
    for sg in (1, -1): m.plan([(-0.21, -0.2, 0.5), (-0.21, 0.2, 0.5), (-0.27, 0.2, 0.87), (-0.27, -0.2, 0.87)], VERT, (sg, 0, 0), 1.0 if sg > 0 else 0.8)
    for y in (-0.2, 0.2):
        for sg in (1, -1): m.plan([(-0.24, y, 0), (-0.2, y, 0), (0.2, y, 0.62), (0.16, y, 0.62)], VERT, (0, sg, 0), 0.8)


def socle_statue(k):
    f = ST.FIGURES[k]; l, h = f['socle']; e = ST.ECHELLE; sy = -1 if f['miroir'] else 1
    def fab(m):
        socle(m, l, h)
        for x, y, r0, r1, z0, z1, n in f['coeur']: m.prisme(x * e, sy * y * e, r0 * e, r1 * e, h + z0 * e, h + z1 * e, n, f['pierre'], True)
    return fab


class Moules:
    """Modèles cuits : chaque `fab` n'est dessiné qu'une fois."""
    def __init__(self): self.moules = {}

    def cuire(self, dst, fab, x, y, rot, ech=1.0):
        """Copie le modèle `fab` dans le maillage `dst`, tourné de `rot` et posé en (x, y) : la pose d'une instance, cuite."""
        if fab not in self.moules: self.moules[fab] = Volumes(local=True); fab(self.moules[fab])
        m = self.moules[fab]; k = dst.n(); c, sn = math.cos(rot), math.sin(rot); P, N = m.a['position'], m.a['normal']
        for i in range(0, len(P), 3):
            dst.a['position'] += [x + (P[i] * c + P[i + 2] * sn) * ech, P[i + 1] * ech, -y + (-P[i] * sn + P[i + 2] * c) * ech]
            nr = [N[i] * c + N[i + 2] * sn, N[i + 1], -N[i] * sn + N[i + 2] * c]; dst.a['normal'] += nr
            ombre_ = nr[0] * VERS_SOLEIL[0] - nr[2] * VERS_SOLEIL[1] + nr[1] * VERS_SOLEIL[2] < 0.05 and abs(nr[1]) < 0.5
            dst.a['color'] += [v * f for v, f in zip(m.a['color'][i:i + 3], dst.rv)] if ombre_ else m.a['color'][i:i + 3]
        dst.idx += [k + q for q in m.idx]
