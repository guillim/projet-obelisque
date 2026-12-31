"""Pavillons de Marsan et de Flore et leurs ailes (T496), vus du jardin du Carrousel : des travées prises dans une bande de l'atlas découpé (matériau ajouré,
non éclairé : la lumière du soleil est cuite par face), une corniche et un socle en relief dans la pierre, des combles d'ardoise à deux pentes, des lucarnes
sculptées découpées et des souches hautes. Relevé : contours d'OpenStreetMap ; hauteurs estimées sur photos (aucune mesure trouvée)."""
import math

import numpy as np
from PIL import Image

import atlas_monuments as AT
import zones_royale_sculpture as U
from zones_outils import VERS_SOLEIL
from zones_tuileries_feuil import uv

BANDE, HAUT = 'ailes', 256
# case : (première colonne, colonnes, largeur m, hauteur m)
CASES = {'rdc': (0, 128, 4.6, 7.6), 'etage': (128, 128, 4.6, 6.4), 'attique': (256, 128, 4.6, 5.6), 'toit': (384, 128, 4.6, 5.8), 'noble': (512, 128, 4.6, 6.4), 'lucarne': (640, 192, 7.4, 9.0), 'ardoise': (832, 96, 4.0, 11.0), 'souche': (928, 48, 2.6, 12.0), 'mur': (976, 48, 2.4, 6.0)}
PIERRE, VITRE, ARDOISE = np.array([214, 200, 170.0]), np.array([44, 50, 58.0]), np.array([98, 104, 112.0])
NORD, SUD = 1, -1


class Champ(AT.Champ):
    """Champ de hauteur d'une case, compté en mètres."""
    def __init__(self, nom, graine, teinte=PIERRE):
        _, w, l, h = CASES[nom]; self.l, self.h = w * U.SUR, HAUT * U.SUR; self.r = np.random.RandomState(graine); self.mx, self.mz = self.l / l, self.h / h
        self.X, self.Y = np.meshgrid(np.arange(self.l) + 0.5, self.h - np.arange(self.h) - 0.5); self.z = np.zeros((self.h, self.l)); self.x, self.y = self.X / self.mx, self.Y / self.mz; self.t = np.ones((self.h, self.l, 1)) * np.asarray(teinte, float)

    def croisee(self, x, w, y0, y1, arc=False, cadre=0.24):
        """Fenêtre : encadrement saillant, tableau en creux, vitres sombres à petits bois."""
        m = self.arche(x, w + cadre, y0 - 0.12, y1) if arc else (np.abs(self.x - x) < w + cadre) & (self.y > y0 - 0.12) & (self.y < y1 + cadre); self.z[m] = self.z[m] + 4
        v = self.arche(x, w, y0, y1) if arc else (np.abs(self.x - x) < w) & (self.y > y0) & (self.y < y1); self.met(v, -16, VITRE); haut = y1 + (w if arc else 0)
        for a in (-w * 0.98, 0.0, w * 0.98): self.pan(x + a - 0.05, y0, x + a + 0.05, haut, -11, (150, 142, 122), v)
        for k in range(1, 5): b = y0 + (haut - y0) * k / 5; self.pan(x - w, b - 0.035, x + w, b + 0.035, -11, (146, 138, 118), v)
        clair = v & (self.y > y0 + (haut - y0) * 0.55) & (self.z < -14); self.t[clair] = VITRE * 1.0 + np.array([26, 32, 40]) * self.r.rand()


def _rdc():
    c = Champ('rdc', 1); c.assises(0.5, 1.5, relief=1.5); c.met(c.arche(2.3, 1.62, 0, 4.5), 5); c.croisee(2.3, 1.18, 0.9, 4.5, True, 0.3); c.pan(0, 0, 4.6, 0.7, 6); c.pan(2.05, 5.5, 2.55, 6.35, 12)
    for a, b, z in ((6.5, 6.7, 6), (6.7, 7.3, 2), (7.3, 7.6, 10)): c.pan(0, a, 4.6, b, z)
    for a in (0, 4.15): c.pan(a, 0.7, a + 0.45, 6.5, 6)
    return c.fin(suie=0.22)


def _etage(noble=False):
    c = Champ('noble' if noble else 'etage', 2 + noble); c.assises(0.46, 1.2, relief=0.6); c.pan(0, 0, 4.6, 0.95, 4)
    for k in range(12): c.boule((0.2 + 0.38 * k) * c.mx, 0.5 * c.mz, 0.11 * c.mx, 2, 0.3 * c.mz)
    if noble: c.croisee(2.3, 0.85, 1.05, 4.0, True); cols = (0.22, 0.86, 3.74, 4.38)
    else: c.croisee(2.3, 0.78, 1.05, 4.3); cols = (0.3, 4.3); c.met((np.abs(c.x - 2.3) < 1.35) & (c.y > 4.65) & (c.y < 5.5 - 0.62 * np.abs(c.x - 2.3)), 10); c.pan(0.95, 4.5, 3.65, 4.68, 12)
    for x in cols: c.boudin((x * c.mx, 1.0 * c.mz), (x * c.mx, 5.0 * c.mz), 0.2 * c.mx, 0.17 * c.mx, 3); c.pan(x - 0.3, 5.0, x + 0.3, 5.5, 14); c.pan(x - 0.28, 0.9, x + 0.28, 1.1, 12)
    for a, b, z in ((5.6, 5.8, 6), (5.8, 6.15, 3), (6.15, 6.4, 12)): c.pan(0, a, 4.6, b, z)
    if noble: c.figure(1.62 * c.mx, 4.75 * c.mz, 0.95 * c.mz, 1, 'couchee', 3); c.figure(2.98 * c.mx, 4.75 * c.mz, 0.95 * c.mz, -1, 'couchee', 3)
    return c.fin(suie=0.22)


def _attique():
    c = Champ('attique', 5); c.assises(0.46, 1.2, relief=0.6); c.croisee(2.3, 0.66, 0.7, 2.9)
    for x in (0.55, 4.05): c.met(c.dist(x, 1.9) < 0.42, 6); c.met(c.dist(x, 1.9) < 0.26, -2); c.pan(x - 0.12, 0.6, x + 0.12, 1.4, 5)
    for a, b, z in ((3.5, 3.7, 6), (3.7, 4.3, 2), (4.3, 4.5, 7), (4.95, 5.3, 16), (5.3, 5.6, 20)): c.pan(0, a, 4.6, b, z)
    for k in range(10): c.pan(0.08 + 0.46 * k, 4.5, 0.32 + 0.46 * k, 4.95, 14)
    return c.fin(suie=0.25)


def _ardoises(c): c.t[:] = ARDOISE; c.assises(0.26, 0.42, relief=0.8, ton=0.06)


def _toit():
    c = Champ('toit', 6, ARDOISE); _ardoises(c); g = PIERRE * 0.96; c.pan(0, 0, 4.6, 0.95, 6, g)
    for k in range(11): c.pan(0.12 + 0.42 * k, 0.22, 0.3 + 0.42 * k, 0.74, -6, g * 0.42)
    c.pan(1.35, 0.6, 3.25, 3.7, 14, g); m = (np.abs(c.x - 2.3) < 1.2) & (c.y >= 3.7) & (c.y < 4.7 - 0.75 * np.abs(c.x - 2.3)); c.met(m, 18, g); c.croisee(2.3, 0.52, 1.05, 2.7, True, 0.16); c.pan(0, 5.45, 4.6, 5.8, 8, (142, 146, 146))
    return c.fin(suie=0.2, ao=(5,))


def _lucarne():
    """Grande lucarne des pavillons : baie cintrée entre deux figures, fronton courbe chargé de sculptures ; découpée."""
    c = Champ('lucarne', 7); x = c.x - 3.7; hors = (np.abs(x) > 3.55) | (c.y > 3.9) & (np.abs(x) > 2.9) | (c.y > 5.6) & (np.hypot(x / 2.95, (c.y - 5.6) / 2.9) > 1) | (c.y > 1.2) & (np.abs(x) > 2.55 + 1.0 * np.clip((3.9 - c.y) / 2.7, 0, 1) ** 2) & (c.y < 3.9)
    c.pan(0, 0, 7.4, 1.0, 6); c.croisee(3.7, 1.0, 1.1, 3.7, True, 0.35)
    for s in (-1, 1): c.boudin(((3.7 + s * 1.7) * c.mx, 1.0 * c.mz), ((3.7 + s * 1.7) * c.mx, 4.7 * c.mz), 0.26 * c.mx, 0.22 * c.mx, 6); c.figure((3.7 + s * 2.35) * c.mx, 1.1 * c.mz, 2.7 * c.mz, -s, 'debout', 4); c.figure((3.7 + s * 1.3) * c.mx, 5.75 * c.mz, 1.5 * c.mz, -s, 'assise', 6)
    c.pan(0.75, 4.75, 6.65, 5.2, 10); c.pan(0.6, 5.2, 6.8, 5.55, 18); d = np.hypot(x / 2.95, (c.y - 5.6) / 2.9); c.met((c.y > 5.55) & (d > 0.86) & (d < 1.0), 16); c.boule(3.7 * c.mx, 6.7 * c.mz, 0.62 * c.mx, 8, 0.85 * c.mz)
    a = np.asarray(Image.fromarray(np.where(hors, 0, 255).astype(np.uint8)).resize((192, HAUT), Image.BOX), float); return c.fin(suie=0.25), a


def _ardoise():
    c = Champ('ardoise', 8, ARDOISE); _ardoises(c)
    for x in (0.0, 3.8): c.pan(x, 0, x + 0.2, 11, 6, (128, 132, 134))
    c.pan(0, 10.4, 4, 11, 12, (140, 144, 142)); c.pan(0, 0, 4, 0.4, 8, (140, 144, 142)); c.met(c.dist(2.0, 6.2) < 0.75, 10, PIERRE * 0.9); c.met(c.dist(2.0, 6.2) < 0.45, -4, VITRE); return c.fin(suie=0.18, ao=(5,))


def _souche():
    c = Champ('souche', 9); c.assises(0.46, 0.9, relief=0.8)
    for a, b, z in ((0, 0.6, 8), (8.2, 8.6, 10), (10.6, 10.9, 8), (10.9, 11.3, 14)): c.pan(0, a, 2.6, b, z)
    c.pan(0.5, 1.4, 2.1, 7.6, 5); c.pan(0.75, 1.7, 1.85, 7.3, 0); c.boule(1.3 * c.mx, 9.5 * c.mz, 0.6 * c.mx, 4, 0.8 * c.mz); c.pan(0, 11.3, 2.6, 12, 0, (134, 92, 66)); return c.fin(suie=0.3)


def _mur():
    c = Champ('mur', 10); c.assises(0.46, 1.2, relief=1.0); return c.fin(suie=0.2)


def peindre(l, h):
    """La bande de l'atlas, RVBA."""
    a = np.zeros((h, l, 4)); a[..., 3] = 255
    for nom, f in dict(rdc=_rdc, etage=_etage, noble=lambda: _etage(True), attique=_attique, toit=_toit, lucarne=_lucarne, ardoise=_ardoise, souche=_souche, mur=_mur).items():
        im = f(); x, w = CASES[nom][:2]
        if isinstance(im, tuple): a[:, x:x + w, 3] = im[1]; im = im[0]
        a[:, x:x + w, :3] = np.asarray(im, float)
    return a


# ------------------------------------------------------------------ volumes
def _ton(n, g=1.0):
    """Lumière cuite d'une face : le soleil, sinon le ciel et le gravier clair (teinte chaude)."""
    e = max(0.0, sum(a * b for a, b in zip(n, VERS_SOLEIL))); return [g * v for v in (0.62 + 0.62 * e, 0.59 + 0.60 * e, 0.53 + 0.56 * e)]


def case(G, nom, a, b, z0, z1, n, g=1.0, recul=0.0, u0=0.0, u1=1.0, t0=0.0, t1=1.0):
    """Pan de façade de a à b, une fois la case ; `recul` : le haut penché de tant vers le dedans (combles)."""
    x, w = CASES[nom][:2]; h = math.hypot(z1 - z0, recul); m = (n[0] * (z1 - z0) / h, n[1] * (z1 - z0) / h, recul / h); U = lambda f: x + 1.5 + f * (w - 3); c = _ton(m, g); d = (-n[0] * recul, -n[1] * recul)
    G.face([(*a, z0), (*b, z0), (b[0] + d[0], b[1] + d[1], z1), (a[0] + d[0], a[1] + d[1], z1)], m, uv=[uv(BANDE, U(u0), t0), uv(BANDE, U(u1), t0), uv(BANDE, U(u1), t1), uv(BANDE, U(u0), t1)], color=[c] * 4)


def front(G, a, b, n, etages, z=0.0, r=None):
    """Travées de a à b (normale `n`) : `etages` [(case, hauteur, recul)] de bas en haut. Rend la hauteur atteinte."""
    L = math.dist(a, b); nb = max(1, round(L / 4.6)); P = lambda f: (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)
    for nom, h, recul in etages:
        for i in range(nb): case(G, nom, P(i / nb), P((i + 1) / nb), z, z + h, n, 0.97 + 0.06 * (r.rand() if r else 0.5), recul)
        z += h
    return z


def saillies(T, a, b, n, L):
    """Bandeaux et corniches en relief : `L` [(z0, z1, avancée)], pierre claire."""
    for z0, z1, e in L:
        A, B = [(p[0] + n[0] * e, p[1] + n[1] * e) for p in (a, b)]
        T.plan([(*A, z0), (*B, z0), (*B, z1), (*A, z1)], (222, 208, 178), (*n, 0)); T.plan([(*a, z1), (*b, z1), (*B, z1), (*A, z1)], (222, 208, 178), (0, 0, 1)); T.plan([(*a, z0 - e * 0.5), (*b, z0 - e * 0.5), (*B, z0), (*A, z0)], (176, 160, 130), (n[0], n[1], -1.2), 0.8)


PROCHE_Y = 125.0                                                                         # façades longées à pied (nord) : relief en volume ; les autres restent à plat


def travees(T, a, b, n, z1=7.15):
    """Rez-de-chaussée en volume : entre les piles saillantes de 40 cm, chaque baie est au fond d'un renfoncement ; socle, imposte et clé en relief."""
    L = math.dist(a, b); nb = max(1, round(L / 4.6)); t = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); P = lambda s, e, z: (a[0] + t[0] * s + n[0] * e, a[1] + t[1] * s + n[1] * e, z); c, o = (218, 204, 172), (190, 174, 142); e = 0.4
    for i in range(nb + 1):
        s = L * i / nb; w0, w1 = max(0.0, s - 0.62), min(L, s + 0.62); T.plan([P(w0, e, 0), P(w1, e, 0), P(w1, e, z1), P(w0, e, z1)], c, (*n, 0))
        for w, sg in ((w0, -1), (w1, 1)):
            if 0 < w < L: T.plan([P(w, 0, 0), P(w, e, 0), P(w, e, z1), P(w, 0, z1)], o, (t[0] * sg, t[1] * sg, 0), 0.9)
        for za, zb, d in ((0, 0.7, 0.12), (4.35, 4.65, 0.1)): T.plan([P(w0 - 0.06, e + d, za), P(w1 + 0.06, e + d, za), P(w1 + 0.06, e + d, zb), P(w0 - 0.06, e + d, zb)], (226, 212, 182), (*n, 0)); T.plan([P(w0 - 0.06, e, zb), P(w1 + 0.06, e, zb), P(w1 + 0.06, e + d, zb), P(w0 - 0.06, e + d, zb)], (226, 212, 182), (0, 0, 1))
    T.plan([P(0, e, 6.5), P(L, e, 6.5), P(L, e, z1), P(0, e, z1)], c, (*n, 0), 1.02); T.plan([P(0, 0, 6.5), P(L, 0, 6.5), P(L, e, 6.5), P(0, e, 6.5)], o, (0, 0, -1), 0.7)
    for i in range(nb):                                                                    # étage : appui et fronton de chaque fenêtre, en saillie
        s = L * (i + 0.5) / nb; T.plan([P(s - 1.25, 0.34, 8.45), P(s + 1.25, 0.34, 8.45), P(s + 1.25, 0.34, 8.7), P(s - 1.25, 0.34, 8.7)], c, (*n, 0)); T.plan([P(s - 1.25, 0, 8.7), P(s + 1.25, 0, 8.7), P(s + 1.25, 0.34, 8.7), P(s - 1.25, 0.34, 8.7)], c, (0, 0, 1))
        T.plan([P(s - 1.35, 0.36, 12.15), P(s + 1.35, 0.36, 12.15), P(s, 0.36, 12.95)], c, (*n, 0), 1.03); T.plan([P(s - 1.35, 0, 12.1), P(s + 1.35, 0, 12.1), P(s + 1.35, 0.36, 12.15), P(s - 1.35, 0.36, 12.15)], o, (0, 0, -1), 0.7)


AILE = [('rdc', 7.6, 0), ('etage', 6.4, 0), ('attique', 5.6, 0), ('toit', 5.8, 1.9)]
PAVILLON = [('rdc', 7.6, 0), ('noble', 6.4, 0), ('noble', 6.4, 0), ('attique', 5.6, 0)]


def aile(T, G, a, b, n, r, fond=12.0):
    z = front(G, a, b, n, AILE, r=r); saillies(T, a, b, n, [(7.15, 7.6, 0.32), (13.7, 14.0, 0.28), (19.0, 19.6, 0.7)] if a[1] < PROCHE_Y else [(7.15, 7.6, 0.55), (13.7, 14.0, 0.28), (19.0, 19.6, 0.7)])
    if a[1] > PROCHE_Y and n[1] < -0.5: travees(T, a, b, n)
    d = (-n[0], -n[1]); q = lambda p, e: (p[0] + d[0] * e, p[1] + d[1] * e, z)
    T.plan([q(a, 1.9), q(b, 1.9), q(b, fond), q(a, fond)], (150, 154, 156), (0, 0, 1))


def pavillon(T, G, x0, x1, y0, y1, faces, r):
    """Pavillon d'angle : `faces` parmi 'o', 's', 'n', 'e' ; grand comble d'ardoise tronqué, lucarne sculptée par face, quatre souches."""
    C = {'s': ((x0, y0), (x1, y0), (0, -1)), 'n': ((x1, y1), (x0, y1), (0, 1)), 'o': ((x0, y1), (x0, y0), (-1, 0)), 'e': ((x1, y0), (x1, y1), (1, 0))}; z = 26.0; zf = 37.0; e = 4.6
    for f in faces:
        a, b, n = C[f]; front(G, a, b, n, PAVILLON, r=r); saillies(T, a, b, n, [(7.15, 7.6, 0.35), (13.6, 14.0, 0.35), (20.0, 20.4, 0.35), (25.3, 26.0, 0.85)] if a[1] < PROCHE_Y else [(7.15, 7.6, 0.55), (13.6, 14.0, 0.35), (20.0, 20.4, 0.35), (25.3, 26.0, 0.85)])
        if a[1] > PROCHE_Y and n[1] < -0.5: travees(T, a, b, n)
        m = ((a[0] + b[0]) / 2 + n[0] * 0.05, (a[1] + b[1]) / 2 + n[1] * 0.05); t = ((b[0] - a[0]) / math.dist(a, b), (b[1] - a[1]) / math.dist(a, b)); p, q = [(m[0] + s * t[0] * 4.4, m[1] + s * t[1] * 4.4) for s in (-1, 1)]; case(G, 'lucarne', p, q, z, z + 10.2, n, 1.0)
        # retour de la lucarne vers le comble
        for w in (p, q): k = (w[0] - m[0]) * 0.72 + m[0], (w[1] - m[1]) * 0.72 + m[1]; sg = 1 if w is q else -1; T.plan([(*k, z), (k[0] - n[0] * 2.4, k[1] - n[1] * 2.4, z), (k[0] - n[0] * 2.4, k[1] - n[1] * 2.4, z + 5.4), (*k, z + 5.4)], (196, 182, 152), (t[0] * sg, t[1] * sg, 0))
    # comble : quatre pentes à arêtes, terrasse à crête
    A = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]; B = [(x0 + e, y0 + e), (x1 - e, y0 + e), (x1 - e, y1 - e), (x0 + e, y1 - e)]
    for i, (nx, ny) in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
        j = (i + 1) % 4; L = math.dist(A[i], A[j]); nb = max(1, round(L / 4.0)); h = math.hypot(zf - z, e); m = (nx * (zf - z) / h, ny * (zf - z) / h, e / h); c = _ton(m); x, w = CASES['ardoise'][:2]; P = lambda Q, f: (Q[i][0] + (Q[j][0] - Q[i][0]) * f, Q[i][1] + (Q[j][1] - Q[i][1]) * f)
        for k in range(nb): f0, f1 = k / nb, (k + 1) / nb; G.face([(*P(A, f0), z), (*P(A, f1), z), (*P(B, f1), zf), (*P(B, f0), zf)], m, uv=[uv(BANDE, x + 1.5, 0), uv(BANDE, x + w - 1.5, 0), uv(BANDE, x + w - 1.5, 1), uv(BANDE, x + 1.5, 1)], color=[c] * 4)
    T.bloc(x0 + e - 0.3, y0 + e - 0.3, x1 - e + 0.3, y1 - e + 0.3, zf, zf + 0.5, (140, 146, 146), 'hsnoe')
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):                                   # souches : aux quatre angles du comble, plus hautes que lui
        cx, cy = (x0 + 2.5 if sx < 0 else x1 - 2.5), (y0 + 5.4 if sy < 0 else y1 - 5.4); hw, hh = 1.0, 2.0
        for a, b, n in (((cx - hw, cy - hh), (cx + hw, cy - hh), (0, -1)), ((cx + hw, cy - hh), (cx + hw, cy + hh), (1, 0)), ((cx + hw, cy + hh), (cx - hw, cy + hh), (0, 1)), ((cx - hw, cy + hh), (cx - hw, cy - hh), (-1, 0))): case(G, 'souche', a, b, 27.0, 40.0, n)
        T.plan([(cx - hw, cy - hh, 40.0), (cx + hw, cy - hh, 40.0), (cx + hw, cy + hh, 40.0), (cx - hw, cy + hh, 40.0)], (120, 92, 74), (0, 0, 1))


# contours : façades vues du jardin (OpenStreetMap), le pavillon puis l'aile, jusqu'à x = 1000 (le lieu suivant prend la suite)
MARSAN, FLORE = (825.6, 847.7, 133.8, 164.3), (826.6, 852.6, -161.6, -133.2)
AILES = {NORD: [(847.7, 134.6), (948.6, 134.6), (948.6, 142.6), (1000.0, 142.6)], SUD: [(852.6, -133.4), (925.8, -125.5), (946.9, -123.2), (948.6, -110.0), (1000.0, -104.2)]}


def construire(T, G):
    r = np.random.RandomState(1600)
    pavillon(T, G, *MARSAN, 'osn', r); pavillon(T, G, *FLORE, 'osn', r)
    for cote, L in AILES.items():
        for a, b in zip(L, L[1:]):
            d = math.dist(a, b); n = ((b[1] - a[1]) / d * cote, -(b[0] - a[0]) / d * cote); aile(T, G, a, b, n, r)


def occulteurs(O):
    for x0, x1, y0, y1 in (MARSAN, FLORE): O.boite(x0, y0, x1, y1, 0, 26); O.boite(x0 + 3, y0 + 3, x1 - 3, y1 - 3, 26, 36)
    O.boite(847, 134.6, 948.6, 148, 0, 24); O.boite(948, 142.6, 1010, 156, 0, 24)
    for x0, y0, x1, y1 in ((852.6, -133.4, 925.8, -125.5), (925.8, -125.5, 947, -123.2), (948.6, -110.0, 1012, -102.8)):                       # murs de biais : une boîte tous les 4 m
        n = math.ceil((x1 - x0) / 4)
        for k in range(n): xa, xb = x0 + (x1 - x0) * k / n, x0 + (x1 - x0) * (k + 1) / n; ym = y0 + (y1 - y0) * (k + 0.5) / n; O.boite(xa, ym - 13, xb, ym, 0, 24)
