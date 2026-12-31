"""Le carrousel de la place Saint-Pierre (T1245) : manège à étage, dessin original (losanges, rayons et festons géométriques ; aucun décor réel copié).
Emprise 11 × 11 m d'OpenStreetMap, hauteurs ESTIMÉES. Deux lots : `manege-socle` (fixe) et `manege` (tourne sur l'horloge commune, `butte-mobiles.ts`).
Repère local : origine sur l'axe, z 0 = sol. Rien ne dépasse `RAYON` ; au lieu : `butte_plan.MONUMENTS`. Interface : `monument_cuit.py`."""
import math

from sacre_coeur import RENVOI_BUTTE
from monument_cuit import SOMBRE, Monument
from repere import Repere

RAYON, SOCLE, PLATEAU, PANS = 5.4, 5.3, 5.05, 12
# hauteurs (estimées) : marche, plancher, dessous et dessus de l'étage, bas du toit, pointe
Z_SOCLE, Z_BAS, Z_ETAGE, Z_TOIT, Z_POINTE = 0.24, 0.42, 3.05, 5.45, 7.7
SOUS = -0.9
CREME, CORAIL, CANARD, OR, BOIS, MIROIR = (238, 226, 200), (196, 84, 70), (44, 116, 122), (214, 168, 74), (146, 104, 72), (168, 190, 200)
ROBES = ((236, 228, 212), (150, 98, 66), (92, 84, 82))


class Manege(Monument):
    MOBILES, places = {'manege': 'tourne'}, {'manege': [(0.0, 0.0, 0.0)]}
    # ses couleurs, sous le chapiteau, ont besoin de tout le renvoi
    RENVOI = RENVOI_BUTTE

    def masses(self):
        P = lambda r: [(r * math.cos(2 * math.pi * i / PANS), r * math.sin(2 * math.pi * i / PANS)) for i in range(PANS)]
        return [(P(SOCLE), SOUS, Z_BAS), (P(1.5), Z_BAS, Z_TOIT), (P(4.2), Z_ETAGE - 0.2, Z_ETAGE), (P(RAYON - 0.1), Z_TOIT - 0.3, Z_TOIT + 0.5)]

    def solides(self, tag='zone-kiosque'):
        """Le socle à douze pans, exactement : un rectangle par paire de côtés opposés. Haut comme l'étage : on ne monte pas, rien ne traverse les chevaux."""
        for i in range(PANS // 2): Repere(None, *self.R.p(0, 0), self.pose[2] + 2 * math.pi * (i + 0.5) / PANS, self.poser).solide(0, 0, SOCLE * math.cos(math.pi / PANS), SOCLE * math.sin(math.pi / PANS), tag, round(self.z + Z_ETAGE, 2))

    def poteau(self, a, r, z0, z1, e, c):
        """Mince barre à trois faces."""
        x, y = r * math.cos(a), r * math.sin(a); self.anneau(e, e, z0, z1, 3, c, a, x=x, y=y)

    def cheval(self, a, r, h, robe, selle):
        """Cheval au galop face au sens de la marche, `h` la hauteur du ventre."""
        ca, sa = math.cos(a), math.sin(a); F = lambda u, v, z: (r * ca - u * sa + v * ca, r * sa + u * ca + v * sa, Z_BAS + h + z); V = lambda u, v, z: (-u * sa + v * ca, u * ca + v * sa, z)
        def tube(A, B, c, bouts=''):
            """Tronçon entre deux sections (u, demi-largeur, bas, haut), haut plus étroit que le bas."""
            K = lambda S: [(S[0], -S[1], S[2]), (S[0], S[1], S[2]), (S[0] + S[4], S[1] * 0.6, S[3]), (S[0] + S[4], -S[1] * 0.6, S[3])]; a, b = K(A), K(B); m = [sum(p[j] for p in a + b) / 8 for j in range(3)]
            for f in [[a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]] for i in range(4)] + ([a] if 'a' in bouts else []) + ([b] if 'b' in bouts else []):
                g = [sum(p[j] for p in f) / 4 - m[j] for j in range(3)]; self.Q.plan([F(*p) for p in f], c, V(*g))
        tube((-0.62, 0.17, 0.05, 0.42, 0.05), (0.42, 0.18, 0.0, 0.5, 0.0), robe, 'ab')
        # encolure, puis tête tournée vers le bas
        tube((0.3, 0.12, 0.3, 0.5, -0.12), (0.62, 0.08, 0.78, 1.02, -0.12), robe); tube((0.5, 0.08, 0.76, 1.06, 0.0), (0.9, 0.05, 0.62, 0.8, 0.0), robe, 'ab')
        # selle et tapis
        tube((-0.24, 0.2, 0.2, 0.53, 0.0), (0.14, 0.2, 0.2, 0.56, 0.0), selle, 'ab')
        for u, du, s in ((0.36, 0.34, 1), (0.36, 0.1, -1), (-0.52, -0.36, 1), (-0.52, -0.12, -1)):
            # jambe : pointe à trois faces
            P0 = [(u - 0.09, s * 0.12 - 0.05, 0.16), (u + 0.09, s * 0.12 - 0.05, 0.16), (u, s * 0.12 + 0.06, 0.16)]; b = (u + du, s * 0.12, -0.5); m = [(sum(p[j] for p in P0) + b[j]) / 4 for j in range(3)]
            for i in range(3): f = [P0[i], P0[(i + 1) % 3], b]; self.Q.plan([F(*p) for p in f], robe, V(*[sum(p[j] for p in f) / 3 - m[j] for j in range(3)]))
        # queue : fuseau à trois faces
        P0 = [(-0.6, -0.05, 0.34), (-0.6, 0.05, 0.34), (-0.58, 0.0, 0.44)]; b = (-0.98, 0.0, -0.08); m = [(sum(p[j] for p in P0) + b[j]) / 4 for j in range(3)]
        for i in range(3): f = [P0[i], P0[(i + 1) % 3], b]; self.Q.plan([F(*p) for p in f], BOIS if robe is ROBES[0] else CREME, V(*[sum(p[j] for p in f) / 3 - m[j] for j in range(3)]))

    def construire(self):
        n = PANS; tour = 2 * math.pi / n; self.lot('manege-socle'); self.anneau(SOCLE, SOCLE, SOUS, Z_SOCLE, n, (176, 170, 158)); self.anneau(SOCLE, 5.0, Z_SOCLE, Z_SOCLE, n, (196, 190, 178))
        Q = self.lot('manege'); deux = lambda a, b: lambda i: (a, b)[i % 2]; C = lambda r, i, z: (r * math.cos(i * tour), r * math.sin(i * tour), z)
        self.anneau(PLATEAU, PLATEAU, Z_SOCLE - 0.05, Z_BAS, n, deux(CORAIL, CANARD)); self.anneau(PLATEAU, 1.4, Z_BAS, Z_BAS, n, BOIS)
        # fût central : panneaux peints de losanges, miroirs à l'étage
        r, ap = 1.45, 1.45 * math.cos(tour / 2)
        for z0, z1, fond, motif in ((Z_BAS, Z_ETAGE - 0.18, CREME, CORAIL), (Z_ETAGE, Z_TOIT + 0.1, CANARD, MIROIR)):
            self.anneau(r, r, z0, z1, n, fond)
            for i in range(n):
                a = (i + 0.5) * tour; m = ((ap * math.cos(a), ap * math.sin(a)), (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a))); zm, h = (z0 + z1) / 2, (z1 - z0) / 2 - 0.25
                for g, c, d in ((1.0, OR, 0.02), (0.72, motif, 0.04)): Q.plan([self.P(*m, u, z, d) for u, z in ((0, zm - h * g), (0.3 * g, zm), (0, zm + h * g), (-0.3 * g, zm))], c, (*m[2], 0))
        # étage : dessous, dessus, bandeau, garde-corps plein peint
        self.anneau(4.25, r, Z_ETAGE - 0.18, Z_ETAGE - 0.18, n, CREME, dedans=True); self.anneau(4.25, r, Z_ETAGE, Z_ETAGE, n, BOIS)
        self.anneau(4.25, 4.25, Z_ETAGE - 0.18, Z_ETAGE + 0.12, n, OR); self.anneau(4.25, 4.25, Z_ETAGE + 0.12, Z_ETAGE + 0.72, n, deux(CREME, CORAIL)); self.anneau(4.18, 4.18, Z_ETAGE, Z_ETAGE + 0.72, n, CREME, dedans=True); self.anneau(4.25, 4.18, Z_ETAGE + 0.72, Z_ETAGE + 0.72, n, OR)
        for i in range(n):
            a = (i + 0.5) * tour; b = 4.25 * math.cos(tour / 2); m = ((b * math.cos(a), b * math.sin(a)), (-math.sin(a), math.cos(a)), (math.cos(a), math.sin(a)))
            Q.plan([self.P(*m, u, Z_ETAGE + 0.42 + z, 0.03) for u, z in ((-0.62, 0), (0, -0.22), (0.62, 0), (0, 0.22))], deux(CANARD, OR)(i), (*m[2], 0))
        # toit : chapiteau rayé à deux pentes, dessous clair, lambrequin festonné
        self.anneau(RAYON, 2.6, Z_TOIT + 0.35, Z_TOIT + 1.2, 2 * n, deux(CORAIL, CREME)); self.anneau(2.6, 0.35, Z_TOIT + 1.2, Z_POINTE - 0.4, 2 * n, deux(CORAIL, CREME))
        self.anneau(RAYON - 0.05, r, Z_TOIT + 0.1, Z_TOIT + 0.1, n, CREME, dedans=True)
        for i in range(2 * n):
            A, B = (((RAYON) * math.cos(j * tour / 2), (RAYON) * math.sin(j * tour / 2)) for j in (i, i + 1)); a = (i + 0.5) * tour / 2; v = (math.cos(a), math.sin(a), 0); M = ((A[0] + B[0]) / 2, (A[1] + B[1]) / 2)
            c = (CANARD, OR)[i % 2]; z = Z_TOIT + 0.05; q = [(*A, z), (*A, Z_TOIT + 0.35), (*B, Z_TOIT + 0.35), (*B, z), (*M, z - 0.32)]
            Q.plan(q, c, v); e = 0.9992; Q.plan([(x * e, y * e, w) for x, y, w in q], CREME, (-v[0], -v[1], 0))
        self.anneau(0.35, 0.35, Z_POINTE - 0.4, Z_POINTE - 0.3, 6, OR); self.anneau(0.35, 0.02, Z_POINTE - 0.3, Z_POINTE, 6, OR)
        # colonnettes dorées, montures sur deux rangs, nacelles de l'étage
        for i in range(n): self.poteau((i + 0.5) * tour, 4.05, Z_BAS, Z_ETAGE - 0.18, 0.05, OR)
        for i in range(0, n, 2): self.poteau(i * tour, 4.22, Z_ETAGE + 0.7, Z_TOIT + 0.1, 0.05, OR)
        for i in range(8):
            a = i * math.pi / 4; self.cheval(a, 4.35 if i % 2 == 0 else 3.0, 0.78 + 0.16 * (i % 3), ROBES[i % 3], (CORAIL, CANARD, OR)[(i + i // 3) % 3]); self.poteau(a, 4.35 if i % 2 == 0 else 3.0, Z_BAS, Z_ETAGE - 0.18 if i % 2 else Z_TOIT, 0.035, OR)
        for i in range(6):
            a = (i + 0.5) * math.pi / 3; x, y = 3.2 * math.cos(a), 3.2 * math.sin(a); self.anneau(0.45, 0.62, Z_ETAGE + 0.05, Z_ETAGE + 0.75, 6, deux(CORAIL, CANARD)(i), a, x=x, y=y); self.anneau(0.62, 0.1, Z_ETAGE + 0.75, Z_ETAGE + 0.6, 6, CREME, a, x=x, y=y)
