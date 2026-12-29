"""Façades de `bourbon` (T783) : l'hôtel du ministre, l'hôtel de Lassay, les murs du palais hors portique. Le dessin de chaque travée vient de
`bourbon_atlas.py` ; le creux des baies, les encadrements, colonnes engagées, corniches, balcons, lucarnes et souches sont en vraie géométrie.
Un seul appel pour toute la pierre (`t38-vitres`). Ces façades tournent le dos au soleil de l'après-midi : toutes leurs faces portent la
normale du mur, et c'est le nuancier qui dit le dessus, les flancs et le dessous. Les façades au soleil restent en `vcFlatP` (`mur_nu`)."""
import math

import bourbon_atlas as AT
from bourbon_atlas import N_FET, N_GAR, N_LAS, N_MIN, N_PAL, N_PAV, PIECES
from zones_outils import Maille

CREUX, AVANCE, CADRE = 0.38, 0.08, 0.15                                           # fond des baies, saillie et largeur de l'encadrement (m)


class Fronts(Maille):
    """Un point est (long du mur, de gauche à droite vu de la rue ; avancée devant le nu ; hauteur). `miroir` : l'axe d'une moitié retournée."""
    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)}); self.miroir = None; self.lire('mur', 0.0, 1.0)

    def mur(self, a, b, n): l = math.dist(a, b); self.o, self.t, self.N, self.l = a, ((b[0] - a[0]) / l, (b[1] - a[1]) / l), n, l; return self

    def lire(self, nom, s0, ech): self.nom, self.s0, self.ech = nom, s0, ech

    def p(self, s, a, z): s = s if self.miroir is None else 2 * self.miroir - s; return (self.o[0] + self.t[0] * s + self.N[0] * a, self.o[1] + self.t[1] * s + self.N[1] * a, z)

    def dir(self, s, a, z): s = s if self.miroir is None else -s; return (self.t[0] * s + self.N[0] * a, self.t[1] * s + self.N[1] * a, z)

    def pan(self, Q, vers, uvs): n = self.n(); self.face([self.p(*q) for q in Q], self.dir(*vers), uv=uvs); self.a['normal'][n * 3:] = [self.N[0], 0.0, -self.N[1]] * len(Q)

    def teinte(self, Q, mat, face, vers=None):
        if self.miroir is not None and vers is None: vers = {'clair': (-1, 0, 0), 'sombre': (1, 0, 0)}.get(face); face = {'clair': 'sombre', 'sombre': 'clair'}.get(face, face)
        self.pan(Q, vers or {'dessus': (0, 0, 1), 'face': (0, 1, 0), 'clair': (-1, 0, 0), 'sombre': (1, 0, 0), 'dessous': (0, 0, -1)}[face], [AT.case(mat, face)] * len(Q))

    def morceau(self, pts, a=0.0): self.pan([(s, a, z) for s, z in pts], (0, 1, 0), [AT.uv(self.nom, (s - self.s0) / self.ech, z) for s, z in pts])

    def rect(self, sa, sb, za, zb, a=0.0):
        if sb - sa > 1e-3 and zb - za > 1e-3: self.morceau([(sa, za), (sb, za), (sb, zb), (sa, zb)], a)

    def nappe(self, nom, sa, sb, za, zb, a=0.0):
        """Pierre d'assises, coupée à chaque tour de sa pièce."""
        l = PIECES[nom][2]; coupes = lambda u, v: [u, *[k * l for k in range(math.floor(u / l) + 1, math.ceil(v / l)) if u + 1e-3 < k * l < v - 1e-3], v]
        for s, t in zip(coupes(sa, sb), coupes(sa, sb)[1:]):
            for y, w in zip(coupes(za, zb), coupes(za, zb)[1:]): ds, dz = math.floor((s + t) / 2 / l) * l, math.floor((y + w) / 2 / l) * l; self.pan([(s, a, y), (t, a, y), (t, a, w), (s, a, w)], (0, 1, 0), [AT.uv(nom, u - ds, v - dz) for u, v in ((s, y), (t, y), (t, w), (s, w))])

    def boite(self, sa, sb, a0, a1, za, zb, mat, faces='dfgeb'):
        """d dessus, f face, g flanc gauche, e flanc droit, b dessous."""
        if 'f' in faces: self.teinte([(sa, a1, za), (sb, a1, za), (sb, a1, zb), (sa, a1, zb)], mat, 'face')
        if 'd' in faces: self.teinte([(sa, a0, zb), (sb, a0, zb), (sb, a1, zb), (sa, a1, zb)], mat, 'dessus')
        if 'b' in faces: self.teinte([(sa, a0, za), (sb, a0, za), (sb, a1, za), (sa, a1, za)], mat, 'dessous')
        for f, s, n in (('g', sa, 'clair'), ('e', sb, 'sombre')):
            if f in faces: self.teinte([(s, a0, za), (s, a1, za), (s, a1, zb), (s, a0, zb)], mat, n)

    def profil(self, sa, sb, P, mat, bouts=(1, 1)):
        """Moulure : `P` [(avancée, hauteur)] de bas en haut."""
        for (a, z), (b, w) in zip(P, P[1:]):
            f = 'face' if w - z > abs(b - a) else 'dessous' if b > a else 'dessus'; self.teinte([(sa, a, z), (sb, a, z), (sb, b, w), (sa, b, w)], mat, f, (0, w - z, a - b))
            for s, n, q in ((sa, 'clair', bouts[0]), (sb, 'sombre', bouts[1])):
                if q and w - z > 1e-3 and min(a, b) > 1e-3: self.teinte([(s, 0, z), (s, a, z), (s, b, w), (s, 0, w)], mat, n)

    def colonne(self, s, z0, z1, mat, r=0.3, a=0.06):
        """Colonne engagée : base (sa face seule : 50 m au moins), fût cannelé à trois pans, chapiteau."""
        self.boite(s - r * 1.3, s + r * 1.3, 0, a + r * 1.3, z0, z0 + 0.34, mat, 'f'); self.boite(s - r * 1.35, s + r * 1.35, 0, a + r * 1.35, z1 - 0.4, z1, mat, 'fgeb'); f = lambda t: AT.uv('fut', 1 - math.cos(t), 0.15)
        for k in range(3):
            u, v = math.pi * k / 3, math.pi * (k + 1) / 3; m = (u + v) / 2; q = lambda t, r, z: (s - r * math.cos(t), a + r * math.sin(t), z)
            self.pan([q(u, r, z0 + 0.34), q(v, r, z0 + 0.34), q(v, r * 0.86, z1 - 0.4), q(u, r * 0.86, z1 - 0.4)], (-math.cos(m), math.sin(m), 0), [f(u), f(v), f(v), f(u)])

    def baie(self, sc, w, za, zb, arc, mat, demi=False, cadre=CADRE):
        """Une baie ouverte dans le nu : tableau, fond, encadrement. `demi` : la moitié gauche seule. Rend son bord, du pied gauche au pied droit."""
        n, flancs = 6 if w > 1.2 or demi else 4, za < 6; e = self.ech; w = w * e; T = lambda g: [(sc - g, za), *([(sc - g * math.cos(math.pi * k / n), zb - w + g * math.sin(math.pi * k / n)) for k in range(n + 1)] if arc else [(sc - g, zb + g - w), (sc + g, zb + g - w)]), (sc + g, za)]
        B, G = T(w), T(w + cadre)
        if demi: k = len(B) // 2; h = zb if arc else zb; B, G = B[:k] + ([(sc, h)] if B[k - 1][0] < sc - 1e-6 else []), G[:k] + ([(sc, zb + cadre)] if G[k - 1][0] < sc - 1e-6 else [])
        for (s, z), (t, y) in zip(B, B[1:]):
            v = (y - z, 0, s - t); f = 'dessous' if v[2] < -0.5 * math.hypot(v[0], v[2]) else 'sombre' if v[0] > 0 else 'clair'
            if self.miroir is not None: f = {'clair': 'sombre', 'sombre': 'clair'}.get(f, f)
            self.teinte([(s, AVANCE, z), (t, AVANCE, y), (t, -CREUX, y), (s, -CREUX, z)], mat, f, v)
        self.teinte([(B[0][0], 0.0, za), (B[-1][0], 0.0, za), (B[-1][0], -CREUX, za), (B[0][0], -CREUX, za)], mat, 'dessus'); self.morceau(B + ([(sc, za)] if demi else []), -CREUX)
        for k in range(len(B) - 1):
            self.morceau([B[k], B[k + 1], G[k + 1], G[k]], AVANCE); (s, z), (t, y) = G[k], G[k + 1]; v = (z - y, 0, t - s)
            if flancs and (not arc or abs(t - s) < 1e-6): self.teinte([(s, 0, z), (t, 0, y), (t, AVANCE, y), (s, AVANCE, z)], mat, 'dessus' if v[2] > abs(v[0]) else 'clair' if v[0] < 0 else 'sombre', v)
        return B

    def travee(self, sa, sb, z0, z1, baies, mat, demi=False):
        """Le nu [sa, sb] × [z0, z1] et ses baies empilées, toutes dans le même axe : le milieu, ou le bord droit d'une demi-travée."""
        sc = sb if demi else (sa + sb) / 2; z = z0
        for za, zb, w, arc in baies:
            self.rect(sa, sb, z, za); B = self.baie(sc, w, za, zb, arc, mat, demi); g = w * self.ech; zs = zb - g if arc else zb; self.rect(sa, sc - g, za, zb)
            if not demi: self.rect(sc + g, sb, za, zb)
            if arc:
                for (s, y), (t, v) in zip(B[1:], B[2:]):
                    if abs(t - s) > 1e-6: self.morceau([(s, y), (t, v), (t, zb), (s, zb)] if min(zb - y, zb - v) > 1e-6 else [(s, y), (t, v), (s, zb)] if zb - y > 1e-6 else [(s, y), (t, v), (t, zb)])
            z = zb
        self.rect(sa, sb, z, z1)

    def bandeau(self, sa, sb, z0, z1, a, mat, corniche=0.0, bouts=(1, 1)):
        """Entablement avancé de `a`, lu dans la pièce (`rect` par travée, posé par l'appelant), son dessous, ses bouts, son larmier."""
        self.teinte([(sa, 0, z0), (sb, 0, z0), (sb, a, z0), (sa, a, z0)], mat, 'dessous')
        for s, n, q in ((sa, 'clair', bouts[0]), (sb, 'sombre', bouts[1])):
            if q: self.teinte([(s, 0, z0), (s, a, z0), (s, a, z1), (s, 0, z1)], mat, n)
        if corniche: h = min(0.5, (z1 - z0) * 0.32); self.profil(sa - corniche * bouts[0], sb + corniche * bouts[1], [(a, z1 - h), (a + corniche * 0.8, z1 - h + 0.04), (a + corniche, z1), (0, z1 + 0.02)], mat, bouts)
        else: self.teinte([(sa, 0, z1), (sb, 0, z1), (sb, a, z1), (sa, a, z1)], mat, 'dessus')


def _pas(l, pas): n = max(1, round(l / pas)); return n, l / n


def _attique(M, z0, z1, a, mat, bouts):
    """La balustrade du couronnement : avancée de `a`, sa tablette."""
    M.boite(0, M.l, -0.3, a + 0.08, z1 - 0.22, z1, mat, 'dfb' + 'g' * bouts[0] + 'e' * bouts[1])
    for s, n, q in ((0, 'clair', bouts[0]), (M.l, 'sombre', bouts[1])):
        if q: M.teinte([(s, -0.3, z0), (s, a, z0), (s, a, z1 - 0.22), (s, -0.3, z1 - 0.22)], mat, n)


def ministere(M, perce=True, bouts=(0, 0)):
    """Le corps central : treize travées ; colonnes doriques en bas, ioniques en haut. De côté (`perce` faux) : les mêmes travées, à plat."""
    n, w = _pas(M.l, AT.PM); e = w / AT.PM; c = 0.42 if perce else 0.12
    for i in range(n):
        s = i * w; M.lire('min-ab'[:4] + 'ab'[(i * 5 // 3) % 2], s, e)
        if perce: M.travee(s, s + w, 0.0, 8.2, [N_MIN[1]], 'min'); M.travee(s, s + w, 9.6, 17.7, [N_MIN[2]], 'min')
        else: M.rect(s, s + w, 0.0, 8.2); M.rect(s, s + w, 9.6, 17.7)
        for z0, z1, a in ((8.2, 9.6, c), (17.7, 20.0, c), (20.0, 21.28, 0.2)): M.rect(s, s + w, z0, z1, a)
    if perce:
        for i in range(n + 1): s = min(max(i * w, 0.36), M.l - 0.36); M.colonne(s, 1.62, 8.2, 'min'); M.colonne(s, 9.6, 17.7, 'min', 0.27)
        M.profil(0, M.l, [(0, 1.3), (0.12, 1.36), (0.14, 1.62), (0, 1.62)], 'min', bouts)
    M.bandeau(0, M.l, 8.2, 9.6, c, 'min', 0.14, bouts); M.bandeau(0, M.l, 17.7, 20.0, c, 'min', 0.32, bouts); _attique(M, 20.0, AT.HM_, 0.2, 'min', bouts)


def pavillon(M, fer):
    """Un pavillon d'angle : deux moitiés en miroir ; porte cintrée, balcon, niches, grande croisée cintrée."""
    h = M.l / 2; e = h / AT.PAV
    for cote in (0, 1):
        M.miroir = h if cote else None; M.lire('pav', 0.0, e); M.travee(0, h, 0.0, 8.2, [N_PAV[0]], 'min', True); M.travee(0, h, 9.6, 17.7, [N_PAV[1]], 'min', True)
        for z0, z1, a in ((8.2, 9.6, 0.42), (17.7, 20.0, 0.42), (20.0, 21.28, 0.2)): M.rect(0, h, z0, z1, a)
        for s in (0.36, 2.9): M.colonne(s * e if s > 1 else s, 1.62, 8.2, 'min'); M.colonne(s * e if s > 1 else s, 9.6, 17.7, 'min', 0.27)
        M.profil(0, 3.05, [(0, 1.3), (0.12, 1.36), (0.14, 1.62), (0, 1.62)], 'min', (0, 1)); M.boite(3.15, 3.55, 0, 0.95, 8.1, 9.25, 'min', 'fgeb')      # console du balcon
        M.boite(h - 0.62 * e, h, 0, 0.3, 7.0, 8.0, 'min', 'fgb')                                    # la clef sculptée
    M.miroir = None; M.bandeau(0, M.l, 8.2, 9.6, 0.42, 'min', 0.14); M.bandeau(0, M.l, 17.7, 20.0, 0.42, 'min', 0.32); _attique(M, 20.0, AT.HM_, 0.2, 'min', (1, 1))
    a, b = h - 2.3, h + 2.3; M.boite(a, b, 0.4, 1.25, 9.25, 9.6, 'min'); M.boite(a, b, 1.0, 1.25, 10.45, 10.62, 'min')
    for s in (a, h - 0.1, b - 0.2): M.boite(s, s + 0.2, 1.02, 1.22, 9.6, 10.45, 'min', 'fge')
    fer.pan(M.p(a, 1.12, 0)[:2], M.p(b, 1.12, 0)[:2], 9.6, 10.45, 'balustre-ombre')
    for k in range(2): M.boite(h - 2.1 + 0.3 * k, h + 2.1 - 0.3 * k, 0, 1.6 - 0.6 * k, 0.24 * k, 0.24 * (k + 1), 'pal', 'dfge')


def lassay(M, perce=True, bouts=(1, 1), lucarnes=True):
    """Rez-de-chaussée à refends et baies cintrées, étage à pilastres (à plat : on ne l'approche pas à moins de 50 m), balustrade à vases, lucarnes et souches de brique derrière."""
    n, w = _pas(M.l, AT.PL); e = w / AT.PL
    for i in range(n):
        s = i * w; M.lire('las-' + 'ab'[i % 2], s, e)
        if perce: M.travee(s, s + w, 0.0, 6.1, [N_LAS[0]], 'las'); M.rect(s, s + w, 6.62, 12.7)
        else: M.rect(s, s + w, 0.0, 6.1); M.rect(s, s + w, 6.62, 12.7)
        for z0, z1, a in ((6.1, 6.62, 0.14), (12.7, 13.75, 0.16), (13.75, 14.78, 0.1)): M.rect(s, s + w, z0, z1, a)
        if perce and i % 2: M.boite(s - 0.26, s + 0.26, -0.15, 0.3, AT.HL, AT.HL + 0.2, 'las', 'fge'); vase(M, s, 0.08, AT.HL + 0.2)
        if lucarnes and i % 2:
            s += w / 2; M.boite(s - 0.8, s + 0.8, -3.2, -1.2, 14.6, 17.0, 'ardoise', 'ge'); M.pan([(s - 0.8, -1.2, 14.8), (s + 0.8, -1.2, 14.8), (s + 0.8, -1.2, 17.0), (s - 0.8, -1.2, 17.0)], (0, 1, 0), [AT.uv('lucarne', x, z) for x, z in ((0.05, 0), (1.65, 0), (1.65, 2.3), (0.05, 2.3))])
            M.profil(s - 0.95, s + 0.95, [(-1.2, 17.0), (-1.0, 17.05), (-1.05, 17.25), (-3.4, 17.6)], 'ardoise', (0, 0))
        if lucarnes and i % 5 == 3: M.boite(s - 0.9, s + 0.9, -5.2, -4.4, 16.4, 19.6, 'brique', 'dfge'); M.boite(s - 1.0, s + 1.0, -5.3, -4.3, 19.6, 19.85, 'las')
    M.bandeau(0, M.l, 6.1, 6.62, 0.14, 'las', 0.0, bouts); M.bandeau(0, M.l, 12.7, 13.75, 0.16, 'las', 0.34, bouts); _attique(M, 13.75, AT.HL, 0.1, 'las', bouts); M.profil(0, M.l, [(0.08, 0.0), (0.08, 0.86), (0, 0.95)], 'las', (0, 0))


def vase(M, s, a, z):
    """Vase d'amortissement : trois pans vus de la rue."""
    for z0, z1, r0, r1 in ((0, 0.65, 0.12, 0.3), (0.65, 1.0, 0.3, 0.2)):
        for k, f in enumerate(('clair', 'face', 'sombre')):
            u, v = math.pi * k / 3, math.pi * (k + 1) / 3; m = (u + v) / 2; q = lambda t, r, y: (s - r * math.cos(t), a + r * math.sin(t), z + y); M.teinte([q(u, r0, z0), q(v, r0, z0), q(v, r1, z1), q(u, r1, z1)], 'las', f, (-math.cos(m), math.sin(m), 0))


def aile(M, h, perce=True, bouts=(1, 1)):
    """Ailes du palais : baie cintrée dans les refends, étage à fenêtres encadrées, corniche."""
    n, w = _pas(M.l, AT.PP); e = w / PIECES['pal'][2]
    for i in range(n):
        s = i * w; M.lire('pal', s, e)
        if perce: M.travee(s, s + w, 0.0, 10.2, N_PAL, 'pal')
        else: M.rect(s, s + w, 0.0, 10.2)
        M.rect(s, s + w, 10.2, AT.HP, 0.12)
    M.bandeau(0, M.l, 10.2, max(h, AT.HP), 0.12, 'pal', 0.34, bouts); M.profil(0, M.l, [(0.0, 5.25), (0.14, 5.3), (0.16, 5.68), (0, 5.72)], 'pal', bouts)


def garde(M, perce=True, bouts=(1, 1)):
    """Pavillon de garde du quai : un seul niveau de hautes fenêtres ; à plat (`perce` faux) sur la cour fermée."""
    n, w = _pas(M.l, AT.PG); e = w / AT.PG
    for i in range(n): s = i * w; M.lire('gar', s, e); M.travee(s, s + w, 0.0, 6.3, N_GAR, 'pal') if perce else M.rect(s, s + w, 0.0, 6.3); M.rect(s, s + w, 6.3, AT.HG, 0.1)
    M.bandeau(0, M.l, 6.3, AT.HG, 0.1, 'pal', 0.3, bouts); M.profil(0, M.l, [(0.08, 0.0), (0.08, 0.86), (0, 0.92)], 'pal', (0, 0))


def galerie(M, h):
    """Galerie des fêtes : grandes arcades vitrées entre des piles d'assises."""
    n, w = _pas(M.l, 4.2); e = w / 4.2; za, zb, d, _ = N_FET[0]
    for i in range(n):
        s = i * w; c = s + w / 2; M.lire('fete', s, e); M.travee(s, s + w, 5.0, 9.6, [(5.0, zb, d, 1)], 'pal'); g = d * e; M.nappe('mur', s, c - g, 0.0, 5.0); M.nappe('mur', c + g, s + w, 0.0, 5.0); M.nappe('mur', c - g, c + g, 0.0, za)
        for q, f in ((c - g, 'sombre'), (c + g, 'clair')): M.teinte([(q, 0, za), (q, -CREUX, za), (q, -CREUX, 5.0), (q, 0, 5.0)], 'pal', f, (1 if q < c else -1, 0, 0))
        M.pan([(c - g, -CREUX, za), (c + g, -CREUX, za), (c + g, -CREUX, 5.0), (c - g, -CREUX, 5.0)], (0, 1, 0), [AT.uv('gar', x, z) for x, z in ((0.82, 1.35), (2.18, 1.35), (2.18, 4.3), (0.82, 4.3))])
    M.nappe('mur', 0, M.l, 9.6, h); M.profil(0, M.l, [(0, h - 0.9), (0.18, h - 0.8), (0.2, h - 0.5), (0.55, h - 0.42), (0.6, h), (-0.4, h + 0.03)], 'pal')


def flanc(M, z0, h, table=False, bouts=(1, 1)):
    """Mur plein d'assises régulières, sa corniche et son attique nu ; `table` : le bas-relief qui flanque le portique."""
    M.nappe('mur', 0, M.l, z0, h); c = min(h - 0.25, 18.4 + 0.9) if h > 18 else h - 0.05; M.profil(0, M.l, [(0, c - 1.1), (0.16, c - 1.0), (0.18, c - 0.55), (0.6, c - 0.45), (0.66, c), (0, c + 0.04)], 'pal', bouts); M.profil(0, M.l, [(0, h - 0.02), (0.1, h), (-0.5, h + 0.02)], 'pal', (0, 0))
    if table:                                                                      # (maillage du portique, nom du relief) : sa feuille porte les deux
        S, nom = table; w, m = 3.7, M.l / 2; za, zb = 7.9, 10.8; mur = S.o, S.t, S.N, S.l; S.o, S.t, S.N, S.l = M.o, M.t, M.N, M.l; S.image(nom, m - w, m + w, za, zb, 0.1); S.o, S.t, S.N, S.l = mur
        M.boite(m - w, m + w, 0, 0.1, za, zb, 'pal', 'dgeb'); M.profil(m - w - 0.25, m + w + 0.25, [(0, zb), (0.3, zb + 0.1), (0.34, zb + 0.3), (0, zb + 0.35)], 'pal')


class Fers(Maille):
    """Balustres et barreaux, à plat, une face par côté (le matériau ne se voit que de face)."""
    def __init__(self): super().__init__({'position': 3, 'normal': 3, 'uv': 2})

    def pan(self, a, b, z0, z1, bande, dos=None, ecart=0.0):
        """De `a` à `b` en plan ; `dos` : la bande lue de l'autre côté ; `ecart` : la distance entre les deux faces."""
        l = math.dist(a, b); n = (-(b[1] - a[1]) / l, (b[0] - a[0]) / l)
        for k, nom in ((1, bande), (-1, dos or bande)):
            y, h, tour = AT.BANDES[nom]; pas = tour / (4 if nom == 'barreaux' else 2); u = max(1, round(l / pas)) * pas / tour; v0, v1 = 1 - (y + h) / AT.HF, 1 - y / AT.HF; e = k * ecart / 2; q = lambda p, z: (p[0] + n[0] * e, p[1] + n[1] * e, z)
            self.face([q(a, z0), q(b, z0), q(b, z1), q(a, z1)], (n[0] * k, n[1] * k, 0), uv=[(0, v0), (u, v0), (u, v1), (0, v1)])


def mur_nu(Q, a, b, n, z0, z1, pas, baies, teintes, croisee=(66, 64, 62), creux=CREUX):
    """Façade au soleil, en couleurs de sommet : baies percées (bas, haut, demi-largeur), encadrées, leur croisée au fond."""
    pierre, pale, sous = teintes; l = math.dist(a, b); t = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); P = lambda s, d, z: (a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d, z); N, w = _pas(l, pas)
    R = lambda s0, s1, y0, y1, c, d=0.0: Q.plan([P(s0, d, y0), P(s1, d, y0), P(s1, d, y1), P(s0, d, y1)], c, (*n, 0)) if s1 - s0 > 1e-3 and y1 - y0 > 1e-3 else None
    for i in range(N):
        s, m = i * w, (i + 0.5) * w; z = z0
        for za, zb, g in baies:
            R(s, s + w, z, za, pierre); R(s, m - g, za, zb, pierre); R(m + g, s + w, za, zb, pierre); R(m - g, m + g, za, zb, croisee, -creux); z = zb
            for q, v in ((m - g, 1), (m + g, -1)): Q.plan([P(q, 0.08, za), P(q, -creux, za), P(q, -creux, zb), P(q, 0.08, zb)], pierre, (t[0] * v, t[1] * v, 0))
            Q.plan([P(m - g, 0.08, zb), P(m + g, 0.08, zb), P(m + g, -creux, zb), P(m - g, -creux, zb)], sous, (0, 0, -1)); Q.plan([P(m - g, 0, za), P(m + g, 0, za), P(m + g, -creux, za), P(m - g, -creux, za)], pale, (0, 0, 1))
            R(m - g - 0.18, m - g, za, zb + 0.2, pale, 0.08); R(m + g, m + g + 0.18, za, zb + 0.2, pale, 0.08); R(m - g, m + g, zb, zb + 0.2, pale, 0.08); R(m - 0.05, m + 0.05, za, zb, (196, 190, 176), 0.04 - creux)
        R(s, s + w, z, z1, pierre)
