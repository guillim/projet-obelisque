"""Façades en relief d'un grand volume (T656) : un mur droit (`Front`) qu'on perce de baies droites ou cintrées, avec tableaux, voussures,
saillies et joints, le tout sur le relief du mobilier (`vcFlat`) : ni texture, ni matière, ni appel de plus. `trame` en fait un immeuble
récent à fenêtres en creux ou à ailettes ; la gare du Nord (`gare_nord.py`) s'en sert pour sa pierre.
Clefs d'un style de `trame` : `travee`, `etage`, `rdc`, `large`, `haut`, `allege` (mètres), `prof` (creux des fenêtres ; 0 : vitrage entre
ailettes), `mur`, `verre`, `chassis`, `socle` (teintes sRVB), `pied` (`baies`, `plein` ou `pilotis`), `ailettes` [saillie, épaisseur, teinte],
`bandeau` (saillie à chaque plancher), `joints` (panneaux), `meneaux` (par fenêtre), `stores` (part), `acrotere`, `bloc` (longueur d'un corps
entre deux failles vitrées)."""
import math

import numpy as np

import vitre_sobre as VS

CIEL, STORE, HALL = (150, 174, 204), (212, 208, 198), (120, 110, 94)
DEFAUT = {'travee': 3.6, 'etage': 3.4, 'rdc': 4.4, 'large': 2.0, 'haut': 1.9, 'allege': 0.95, 'prof': 0.3, 'mur': (228, 224, 214), 'verre': (84, 98, 112), 'chassis': (60, 62, 66),
          'socle': None, 'pied': 'baies', 'ailettes': None, 'bandeau': 0.0, 'joints': False, 'meneaux': 0, 'stores': 0.1, 'acrotere': 0.7, 'bloc': 0.0}


def ton(c, k): return tuple(max(0, min(255, int(v * k))) for v in c)


def mele(c, d, k): return tuple(int(a + (b - a) * k) for a, b in zip(c, d))


class Front:
    """Un mur droit de `a` à `b`, la rue à sa droite. Cotes : s le long du mur, avancée vers la rue (négative : en creux), z."""
    def __init__(self, F, a, b):
        self.F, self.a, self.L = F, a, math.dist(a, b); self.t = ((b[0] - a[0]) / self.L, (b[1] - a[1]) / self.L); self.n = (self.t[1], -self.t[0])
        self.N, self.G, self.D = (*self.n, 0), (*self.t, 0), (-self.t[0], -self.t[1], 0)

    def p(self, s, av, z): return (self.a[0] + self.t[0] * s + self.n[0] * av, self.a[1] + self.t[1] * s + self.n[1] * av, z)

    def rect(self, s0, s1, z0, z1, av, c, k=1.0): self.F.plan([self.p(s0, av, z0), self.p(s1, av, z0), self.p(s1, av, z1), self.p(s0, av, z1)], c, self.N, k)

    def cotes(self, s0, s1, z0, z1, a0, a1, c, quoi='gdhb', creux=False, k=1.0):
        """Les faces de côté d'un volume entre les avancées a0 < a1 : g et d (bouts s0 et s1), h dessus, b dessous ; `creux` : vues du dedans."""
        P, e = self.p, -1 if creux else 1
        if 'g' in quoi: self.F.plan([P(s0, a0, z0), P(s0, a1, z0), P(s0, a1, z1), P(s0, a0, z1)], c, tuple(-e * v for v in self.G), k)
        if 'd' in quoi: self.F.plan([P(s1, a0, z0), P(s1, a1, z0), P(s1, a1, z1), P(s1, a0, z1)], c, tuple(e * v for v in self.G), k * 0.85)
        if 'h' in quoi: self.F.plan([P(s0, a0, z1), P(s1, a0, z1), P(s1, a1, z1), P(s0, a1, z1)], c, (0, 0, e), k * (0.7 if creux else 1.0))
        if 'b' in quoi: self.F.plan([P(s0, a0, z0), P(s1, a0, z0), P(s1, a1, z0), P(s0, a1, z0)], c, (0, 0, -e), k * (1.0 if creux else 0.7))

    def saillie(self, s0, s1, z0, z1, av, c, quoi='hb', k=1.0, de=0.0): self.rect(s0, s1, z0, z1, av, c, k); self.cotes(s0, s1, z0, z1, de, av, c, quoi, False, k)

    def arc(self, sm, zt, r, av, n=8): return [self.p(sm + r * math.cos(math.pi * i / n), av, zt + r * math.sin(math.pi * i / n)) for i in range(n + 1)]

    def anneau(self, sm, zt, r0, r1, av, c, n=8):
        A, B = self.arc(sm, zt, r0, av, n), self.arc(sm, zt, r1, av, n)
        for i in range(n): self.F.plan([A[i], B[i], B[i + 1], A[i + 1]], c, self.N)

    def mur(self, z0, z1, baies, c, av=0.0, s0=0.0, s1=None, k=1.0):
        """Le mur de z0 à z1 percé de `baies` [(sa, sb, zb, zt, cintre)] triées : trumeaux, allèges, linteaux ; une baie cintrée a sa
        naissance à zt et sa clef sous z1."""
        s1 = self.L if s1 is None else s1; s = s0; P = self.p
        for sa, sb, zb, zt, cintre in baies:
            if sa > s + 1e-3: self.rect(s, sa, z0, z1, av, c, k)
            if zb > z0 + 1e-3: self.rect(sa, sb, z0, zb, av, c, k)
            if cintre:
                sm = (sa + sb) / 2; A = self.arc(sm, zt, (sb - sa) / 2, av)
                self.F.plan([P(sb, av, z1), P(sm, av, z1), A[4], A[3], A[2], A[1], A[0]], c, self.N, k); self.F.plan([P(sa, av, z1), A[8], A[7], A[6], A[5], A[4], P(sm, av, z1)], c, self.N, k)
            elif zt < z1 - 1e-3: self.rect(sa, sb, zt, z1, av, c, k)
            s = sb
        if s1 > s + 1e-3: self.rect(s, s1, z0, z1, av, c, k)

    def creux(self, sa, sb, zb, zt, prof, c, fond=None, cintre=False, av=0.0, k=0.8, appui=True):
        """Tableaux, appui et dessous (ou voussure) d'une baie profonde de `prof` ; `fond` : la teinte d'un fond plein."""
        P, F = self.p, self.F
        if zt > zb + 1e-3: self.cotes(sa, sb, zb, zt, av - prof, av, c, 'gd', True, k)
        if appui: F.plan([P(sa, av - prof, zb), P(sb, av - prof, zb), P(sb, av, zb), P(sa, av, zb)], c, (0, 0, 1))
        if cintre:
            sm, r = (sa + sb) / 2, (sb - sa) / 2; A, B = self.arc(sm, zt, r, av), self.arc(sm, zt, r, av - prof)
            for i in range(8): tm = math.pi * (i + 0.5) / 8; F.plan([B[i], B[i + 1], A[i + 1], A[i]], c, (-self.G[0] * math.cos(tm), -self.G[1] * math.cos(tm), -math.sin(tm)), k * (0.62 + 0.3 * abs(math.cos(tm))))
            if fond is not None: F.plan(B, fond, self.N)
        else: F.plan([P(sa, av - prof, zt), P(sb, av - prof, zt), P(sb, av, zt), P(sa, av, zt)], c, (0, 0, -1), k * 0.7)
        if fond is not None and zt > zb + 1e-3: self.rect(sa, sb, zb, zt, av - prof, fond)


def trame(Fr, sa, sb, h, spec, graine, leger=False):
    """Un corps d'immeuble récent de `sa` à `sb`, corniche à `h` ; `leger` : un front qu'on ne longe pas, vitrages à fleur de mur. Au-dessus
    du deuxième étage, une glace plus large que sa baie remplace les tableaux (le creux reste, pas le vide sur ses côtés). Rend le nombre de travées."""
    q = dict(DEFAUT, **spec); r = np.random.RandomState(graine); l = sb - sa; mur, verre, chassis = (tuple(q[k]) for k in ('mur', 'verre', 'chassis')); socle = tuple(q['socle'] or ton(mur, 0.82))
    nb = max(1, round(l / q['travee'])); w = l / nb; rdc = min(q['rdc'], h - 2.5); ac = q['acrotere']; ne = max(1, round((h - rdc - ac) / q['etage'])); e = (h - rdc - ac) / ne
    lg, al, pf = min(q['large'], w - 0.25), q['allege'], q['prof']; hf = min(q['haut'], e - al - 0.25); glace = lambda k: mele(ton(verre, 0.78 + 0.4 * r.rand()), CIEL, 0.1 + 0.25 * k / ne + 0.1 * r.rand())
    # --- rez-de-chaussée
    haut = rdc - 0.55; entree = nb // 2; gr = np.random.RandomState(graine + 5003); cadre = ton(chassis, 1.5) if sum(chassis) < 300 else ton(chassis, 0.8)
    if leger:
        Fr.rect(sa, sb, 0.0, haut, 0.0, socle)
        for j in range(nb): VS.piece(Fr.rect, sa + j * w + 0.45, sa + (j + 1) * w - 0.45, 0.7, haut - 0.5, 0.02, cadre, gr, 0)
    elif q['pied'] == 'pilotis':
        Fr.cotes(sa, sb, 0.0, haut, -1.0, 0.0, ton(mur, 0.7), 'gdh', True); Fr.rect(sa, sb, 0.0, 1.1, -0.12, ton(mur, 0.82)); Fr.cotes(sa, sb, 0.0, 1.1, -1.0, -0.12, ton(mur, 0.82), 'h')
        # la glace en retrait d'un mètre, une pièce entre deux piles
        for j in range(0, nb, 2): VS.piece(Fr.rect, sa + j * w, min(sb, sa + (j + 2) * w), 1.1, haut, -1.0, cadre, gr, 2)
        for j in range(0, nb + 1, 2): s = min(sb - 0.3, max(sa + 0.3, sa + j * w)); Fr.rect(s - 0.3, s + 0.3, 0.0, haut, -0.1, mur); Fr.cotes(s - 0.3, s + 0.3, 0.0, haut, -0.7, -0.1, mur, 'gd')
    else:
        plein = q['pied'] == 'plein'; B = [(sa + j * w + 0.45, sa + (j + 1) * w - 0.45, haut - 1.5 if plein and j != entree else 0.12 if j == entree else 0.7, haut - 0.5, False) for j in range(nb)]
        Fr.mur(0.0, haut, B, socle, s0=sa, s1=sb)
        for j, (a, b, zb, zt, _) in enumerate(B):
            Fr.creux(a, b, zb, zt, 0.3, ton(socle, 0.92), HALL if j == entree else None)
            if j != entree: VS.piece(Fr.rect, a, b, zb, zt, -0.3, cadre, gr, 1 if b - a < 3 else 2)
            if j == entree: Fr.rect((a + b) / 2 - 0.03, (a + b) / 2 + 0.03, zb, zt, -0.27, ton(chassis, 1.3)); Fr.saillie(a - 0.2, b + 0.2, zt + 0.15, zt + 0.27, 1.1, chassis, 'gdhb')
    Fr.saillie(sa, sb, haut, rdc, 0.08, mur)
    # --- étages
    for k in range(ne):
        z0 = rdc + k * e; za = z0 + al; zb = za + hf if pf else z0 + e - 0.28
        Fr.rect(sa, sb, z0, za, 0.0, mur if pf else ton(mur, 0.95 + 0.06 * (k % 2))); Fr.rect(sa, sb, zb, z0 + e, 0.0, mur)
        if pf and leger: Fr.rect(sa, sb, za, zb, 0.0, mur)
        for j in range(nb):
            a, b = (sa + (j + 0.5) * w - lg / 2, sa + (j + 0.5) * w + lg / 2) if pf else (sa + j * w, sa + (j + 1) * w); fond = 0.02 if pf and leger else -pf if pf else -0.06; d = 1.5 * pf if k > 1 and not leger else 0.0
            if pf and not leger:
                Fr.rect(sa + j * w if j == 0 else a - (w - lg), a, za, zb, 0.0, mur)
                if k < 2: Fr.creux(a, b, za, zb, pf, ton(mur, 0.92), appui=k == 0)
                else: Fr.cotes(a, b, za, zb, -pf, 0.0, ton(mur, 0.92), 'h', True, 0.8)
                if j == nb - 1: Fr.rect(b, sb, za, zb, 0.0, mur)
            Fr.rect(a - d, b + d, za - d / 3, zb, fond, glace(k))
            if r.rand() < q['stores']: Fr.rect(a + 0.03, b - 0.03, zb - (0.3 + 0.6 * r.rand()) * (zb - za), zb, fond + 0.02, ton(STORE, 0.9 + 0.1 * r.rand()))
            for m in range(0 if leger else q['meneaux']): s = a + (b - a) * (m + 1) / (q['meneaux'] + 1); Fr.rect(s - 0.03, s + 0.03, za, zb, fond + 0.03, chassis)
        if q['bandeau'] and k: Fr.saillie(sa, sb, z0 - 0.14, z0 + 0.14, q['bandeau'], ton(mur, 1.06))
        if q['joints'] and k: Fr.rect(sa, sb, z0 - 0.02, z0 + 0.02, 0.02, ton(mur, 0.8))
    for j in range(1, nb) if q['joints'] else (): s = sa + j * w; Fr.rect(s - 0.015, s + 0.015, rdc, h - ac, 0.02, ton(mur, 0.82))
    if q['ailettes']:
        av, ep, c = q['ailettes']
        for j in range(nb + 1): s = min(sb - ep / 2, max(sa + ep / 2, sa + j * w)); Fr.saillie(s - ep / 2, s + ep / 2, rdc, h - ac, av, tuple(c), 'gd')
    Fr.rect(sa, sb, h - ac, h, 0.0, mur); Fr.saillie(sa, sb, h - 0.12, h, 0.07, ton(chassis, 1.5))
    return nb


def blocs(Fr, sa, sb, h, spec, graine, leger=False):
    """`trame`, coupée en corps de `bloc` mètres par des failles vitrées de 1,8 m ; un corps sur deux un ton plus bas."""
    q = dict(DEFAUT, **spec); l = sb - sa; n = max(1, round(l / q['bloc'])) if q['bloc'] else 1; w = (l - 1.8 * (n - 1)) / n; verre = tuple(q['verre'])
    for i in range(n):
        a = sa + i * (w + 1.8); trame(Fr, a, a + w, h, dict(spec, mur=ton(q['mur'], 1.0 - 0.045 * (i % 2))), graine + 7 * i, leger)
        if i + 1 < n:
            Fr.rect(a + w, a + w + 1.8, 0.0, h - 0.9, -0.7, ton(verre, 0.62)); Fr.cotes(a + w, a + w + 1.8, 0.0, h - 0.9, -0.7, 0.0, ton(q['mur'], 0.86), 'gdh', True); Fr.rect(a + w, a + w + 1.8, h - 0.9, h, 0.0, tuple(q['mur']))
            for z in np.arange(q['rdc'], h - 1.2, q['etage']): Fr.rect(a + w, a + w + 1.8, z - 0.1, z + 0.1, -0.66, ton(q['chassis'], 1.2))
