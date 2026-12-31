"""Rue de la Pépinière, rue de Rome, bout nord de la rue de l'Arcade (T586) : la croisée de `croisee.py`, plus ce que ces rues ont en propre.
- `volumes` de genre `cercle_rue` : le front du Cercle national des armées sur la rue (`pied` : avant-corps, angle, bout ; dessin de `cercle.py`,
  celui du lieu `augustin`), dont le rez-de-chaussée reçoit les commerces du relevé à la place du café ; maillages `<lieu>-cercle*` ;
- `pieces` de genre `guimard` : l'entourage du métro, balustrade de fonte, deux candélabres et l'enseigne entre eux ;
- le couloir de bus le long de la rive droite de la rue de la Pépinière (bordure, hachures), et les consoles d'éclairage en façade, en quinconce ;
- T605 : l'immeuble plat du côté sud (`PLAT`), les bannières verticales et le drapeau uni du consulat (`PENDUS`).
Les commerces sont dans `boutiques_pepiniere.py`. Ce qui est vu sur photo ou à l'estime : docs/details-pepiniere.md."""
import json, math, os

import atlas_monuments as AT
import boutiques_pepiniere  # noqa: F401  (ses commerces et ses enseignes entrent dans les tables à l'import)
import caches as CA
import cercle as CR
import croisee as C
import facade_relief as FR
import facades as FC
import monuments as MO
import voisin as VS
from repere import Repere

VERT, VERT_CLAIR, BOUTON, JAUNE, PIERRE, FER = (52, 86, 68), (78, 116, 94), (232, 96, 44), (234, 208, 122), (176, 170, 158), (38, 40, 42)
COULOIR, BORDURE, ZEBRA = 3.4, 0.45, (5, 1.2, 1.6, 0.22)                                  # largeur du couloir, de sa bordure ; hachures : nombre, pas, biais, largeur
PLAT, CLAIR = (28.0, 85.0), (226, 220, 206)                                                # T605 : l'immeuble plus récent et plus plat du côté sud, le long de la rue
# T605 : ce qui pend aux façades, vu sur les photos (docs/details-pepiniere.md) : (x, y du commerce, côté ±x, genre, teinte) ; unies, sans lettres
PENDUS = ((9.45, 140.5, 1, 'banniere', (60, 64, 70)), (-11.05, 122.94, -1, 'banniere', (22, 40, 34)), (-7.93, 217.54, -1, 'banniere', (24, 24, 26)), (10.0, 157.6, 1, 'banniere', (244, 206, 50)),
          (9.1, 128.0, 1, 'drapeau', (36, 112, 70)))
CONSOLES = (((0.0, 19.0), (0.0, 1.0), 8), ((-5.0, 272.0), (0.813, 0.582), 6), ((48.0, 298.9), (0.998, -0.07), 3))      # départ, sens, nombre : une tous les 30 m


def construire(nom, fiche):
    f = os.path.join(C.B.DONNEES, nom + '.json')
    if not os.path.exists(f): raise SystemExit('relevé absent : python3 tools/lieux/lieu.py %s --releve' % nom)
    sim, vie, mailles, *reste = Pepiniere(nom, fiche, json.load(open(f, encoding='utf-8'))).rendre(); return (sim, vie, CA.retirer(nom, mailles), *reste)      # T597 : sans les faces qu'on ne voit de nulle part (`caches.py`)


class SansCafe(CR.Ruban):
    """Le ruban du Cercle, dessiné à partir de `debut` seulement (avant l'angle, le mur tourne le dos à la rue) ; le long de la rue (`rue` vrai),
    ni café ni stores : `vides` garde la place [s0, s1] des commerces."""
    def __init__(self, T, Ch, debut): super().__init__(T, Ch); self.vides, self.rue, self.debut = [], False, debut

    def bande(self, s0, s1, z0, z1, nom='pierre', *a, **k):
        if s1 <= self.debut: return None
        if self.rue and nom == 'c-cafe': self.vides.append((s0, s1)); return None
        return super().bande(s0, s1, z0, z1, nom, *a, **k)

    def suite(self, s0, s1, z0, z1, nom, *a, **k): return None if s1 <= self.debut or self.rue and nom in ('c-store', 'c-lambrequin') else super().suite(s0, s1, z0, z1, nom, *a, **k)


def serrer(mailles, part=0.7):
    """L'atlas des monuments (rangé de bas en haut) réduit aux rangées que lisent `mailles`, le Cercle n'en lisant qu'une partie, puis à `part` de sa taille : sa texture,
    les `uv` des maillages suivent. Un triangle lit des rangées qui se suivent, la coupe ne passe donc dans aucun."""
    from zones_outils import webp
    H = AT.H; garde = [False] * H
    for m in mailles:
        v = m.a['uv'][1::2]
        for i in range(0, len(m.idx), 3):
            r = [(1 - v[j]) * H for j in m.idx[i:i + 3]]
            for y in range(max(0, int(min(r)) - 2), min(H, int(max(r)) + 3)): garde[y] = True
    rang, n = [], 0
    for g in garde: rang.append(n); n += g
    for m in mailles:
        uv = m.a['uv']
        for i in range(1, len(uv), 2): y = (1 - uv[i]) * H; k = min(H - 1, int(y)); uv[i] = 1 - (rang[k] + (y - k)) / n
    import numpy as np
    from PIL import Image
    l, h = round(AT.L * part), round(n * part); neuf = np.asarray(Image.fromarray(np.asarray(AT.atlas())[np.array(garde[::-1])]).resize((l, h), Image.LANCZOS))
    return [dict(t, l=l, h=h, data=webp(neuf, 82)) if t['nom'] == 'monuments' else t for t in AT.textures()]


class Pepiniere(C.Croisee):
    def __init__(self, nom, fiche, d):
        super().__init__(nom, fiche, d); self.TM = MO.Taille(self.O, {'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}, {'aFen': (0.0, 0.0, 0.0, 0.0)})

        nue = self.FA.rangee

        def rangee(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes=(0, 0), maisons=None, toit=FC.TOIT):
            """T605 : sur le front sud, de y `PLAT[0]` à `PLAT[1]`, un seul immeuble plat : le dessin à enduit de l'atlas, sans balcon filant."""
            L = math.dist((x0, y0), (x1, y1)); M = maisons or FC.maisons_tirees(L, graine); s = sorted(max(0.0, min(L, (y - y0) / ((y1 - y0) or 1e-9) * L)) for y in PLAT)
            if genre != 'N' or relief != 2 or nx > -0.5 or not 0 < (x0 + x1) / 2 < 20 or s[1] - s[0] < 8 or L < 7 and not self.FA.coin: return nue(x0, y0, x1, y1, nx, ny, genre, relief, graine, coupes, maisons, toit)
            bords = [0.0] + [q[1] for q in M]; sa, sb = (min(bords, key=lambda q: abs(q - v)) if min(abs(q - v) for q in bords) < 3 else v for v in s)
            et = lambda h: max(1, round((h - FC.A.RDC) / FC.A.ETAGE)); h = max(q[2] for q in M if q[0] < sb and q[1] > sa)
            r = sorted([(u, v, q[2], et(q[2]), 'hlr'[int(q[3])], int(q[3])) for q in M for u, v in ((q[0], min(q[1], sa)), (max(q[0], sb), q[1])) if v - u > 0.05] + [(sa, sb, h, et(h), 'l', 3)])
            tenus = FC.A.DESSINS, FR.TONS, FR.FEN, FR.BALCON; FC.A.DESSINS, FR.TONS, FR.FEN, FR.BALCON = (*tenus[0], tenus[0][1]), [*tenus[1], CLAIR], [*tenus[2], tenus[2][1]], [*tenus[3], ()]
            try: return self.FA.front(x0, y0, x1, y1, nx, ny, r, toit, graine, coupes, True)
            finally: FC.A.DESSINS, FR.TONS, FR.FEN, FR.BALCON = tenus; print('immeuble plat : s %.1f à %.1f sur %.1f m (y %.1f à %.1f), %d maisons' % (sa, sb, L, y0, y1, len(r)))
        self.FA.rangee = rangee

    # --------------------------------------------------------------- le front du Cercle
    def v_cercle_rue(self, v):
        T = self.TM; T.R = Repere(None, 0.0, 0.0, 0.0); Ch = CR.Chemin([tuple(q) for q in v['pied']], v['rayons']); R = SansCafe(T, Ch, Ch.angles[0][0] - 0.4)
        d = Ch.angles[0][1] + 1.2; k = d / (3 * CR.A_ + 4 * CR.B_); fin = CR._aile(R, 0.0, [(g, (CR.A_ if g == 'A' else CR.B_) * k) for g in 'BABABAB'], range(2, 7))
        R.rue = True; CR._rue(R, fin, Ch.L); R.rue = False; CR._horizontales(R, R.debut, Ch.L, (False, True))
        for a, b in zip(Ch.P, Ch.P[1:]): l = math.dist(a, b); self.murs_sol.append((*a, *b, (b[1] - a[1]) / l, (a[0] - b[0]) / l))
        # les commerces du relevé, deux par groupe de baies entre les travées géantes, dans l'ordre de la rue
        G = []
        for s0, s1 in sorted(R.vides):
            if G and s0 - G[-1][1] < 0.05: G[-1][1] = s1
            else: G.append([s0, s1])
        L = [q[3] for q in sorted((q for q in self.st['commerces'] if len(q) == 4 and q[0] == -1), key=lambda q: q[1])]; n = len(G); vides = []
        for i, (s0, s1) in enumerate(G):
            ici = L[round(i * len(L) / n):round((i + 1) * len(L) / n)]; p = (s1 - s0) / max(1, len(ici)); vides += [(s0 - fin + j * p, s0 - fin + (j + 1) * p, CR.BAS, cle) for j, cle in enumerate(ici)]
        (x0, y0), nor = Ch.q(fin); (x1, y1), _ = Ch.q(Ch.L); l = math.dist((x0, y0), (x1, y1)); t = ((x1 - x0) / l, (y1 - y0) / l)
        pierre = lambda a, b, z0, z1: b > a and self.V.plan([(x0 + t[0] * u, y0 + t[1] * u, z) for u, z in ((a, z0), (b, z0), (b, z1), (a, z1))], FC.PIERRE, (*nor, 0))
        self.BO.poser((x0, y0, x1, y1, *nor), vides, pierre); self.profonds.append(self.murs_sol[-1])

    def _matieres(self, mailles, textures, mats, copies):
        """Le Cercle d'un seul maillage, au ton des murs dos au soleil (sa face sur la rue l'est), et le peu de relief des volumes d'un seul aussi :
        trois appels de moins qu'en blocs."""
        super()._matieres(mailles, textures, mats, copies); V = [e for e in mailles if e['nom'].startswith(self.nom + '-volumes')]; mailles[:] = [e for e in mailles if e not in V] + [dict(nom=self.nom + '-volumes', mat='vcFlat', m=self.V)]
        m = self.TM.dos
        if not m.tri(): return
        if self.TM.soleil.tri(): VS.joindre(m, self.TM.soleil, True)
        textures += serrer([m]); mats += [q for q in AT.mats() if q['nom'] == 'z-monument-dos']; mailles.append(dict(nom=self.nom + '-cercle', mat='z-monument-dos', m=m))

    # --------------------------------------------------------------- peinture : le couloir de bus
    def voirie(self):
        super().voirie(); p = self.p; avant = None; mots = []
        for y in range(10, 230, 4):
            bord = next((k * 0.25 for k in range(4, 64) if not p.lire(p.chaussee, k * 0.25, y)), None)
            x = bord - COULOIR if bord is not None and bord > COULOIR + 2.5 and p.lire(p.chaussee, bord - COULOIR, y) and all(math.dist((bord - COULOIR, y), m) > 8 for m in self.passages) else None
            if x is not None and avant is not None and abs(x - avant) < 1.0: self.traits.append(((avant, y - 4), (x, y), BORDURE, False)); mots.append((x, y))
            avant = x
        n, pas, biais, e = ZEBRA
        for x, y in mots[4::14]:                                                    # T605 : des hachures en biais (zébras des photos) à la place du mot BUS
            self.traits += [((x + BORDURE / 2 + 0.3, y - i * pas), (x + COULOIR - 0.3, y - i * pas - biais), e, False) for i in range(n)]
        print('hachures du couloir : ' + ' ; '.join('%.1f,%.1f' % q for q in mots[4::14]))

    # --------------------------------------------------------------- mobilier : consoles d'éclairage, entourage du métro
    def meubler_rue(self):
        super().meubler_rue(); p = self.p
        for (x, y), (ux, uy), n in CONSOLES:
            for i in range(n):
                g = 1 if i % 2 else -1; a, b = x + ux * 30 * i, y + uy * 30 * i; nx, ny = -uy * g, ux * g; d = next((k * 0.25 for k in range(8, 72) if p.lire(p.bati, a + nx * k * 0.25, b + ny * k * 0.25)), None)
                if d is None: continue
                R = Repere(self.F, a + nx * (d - 0.1), b + ny * (d - 0.1), math.atan2(-ny, -nx)); R.bloc(0, -0.035, 1.25, 0.035, 6.55, 6.63, FER, 'hbsn'); R.bloc(0, -0.03, 0.07, 0.03, 5.9, 6.6, FER, 'sne')
                R.bloc(1.0, -0.17, 1.38, 0.17, 6.2, 6.55, FER, 'hsnoe'); R.plan([(1.03, -0.14, 6.19), (1.35, -0.14, 6.19), (1.35, 0.14, 6.19), (1.03, 0.14, 6.19)], (250, 240, 204), (0, 0, -1))

        for x, y, g, genre, c in PENDUS:
            d = next((k * 0.25 for k in range(0, 40) if p.lire(p.bati, x + g * (k * 0.25 - 4.0), y)), None)
            if d is None: continue
            R = Repere(self.F, x + g * (d - 4.1), y, math.pi if g > 0 else 0.0)
            if genre == 'banniere':                                                 # bannière verticale entre deux potences, au-dessus de la devanture
                for z in (4.7, 7.26): R.bloc(0, -0.02, 0.8, 0.02, z, z + 0.04, FER, 'hbsn')
                R.bloc(0.14, -0.015, 0.76, 0.015, 4.74, 7.26, c, 'sn')
            else: R.bloc(0, -0.02, 1.5, 0.02, 6.0, 6.04, FER, 'hbsn'); R.bloc(0.32, -0.012, 1.44, 0.012, 5.22, 6.0, c, 'sn')      # drapeau uni pendu à sa hampe, au balcon

    def p_guimard(self, q):
        """Entourage de fonte d'une bouche de métro de 1900 : socle de pierre, balustrade à écussons sur trois côtés, deux candélabres à bouton orangé
        de part et d'autre de l'entrée (-y) et l'enseigne jaune tendue entre eux. `hw`, `hh` : demi-largeur et demi-longueur."""
        R = self._place(q, self.F); hw, hh = q['hw'], q['hh']; R.solide(0, 0, hw, hh, 'zone-pavillon', q['haut'])
        R.plan([(-hw, -hh, 0.03), (hw, -hh, 0.03), (hw, hh, 0.03), (-hw, hh, 0.03)], (34, 34, 36), (0, 0, 1))
        for i in range(4): R.plan([(-hw + 0.1, -hh + i * 0.34, 0.04), (hw - 0.1, -hh + i * 0.34, 0.04), (hw - 0.1, -hh + i * 0.34 + 0.3, 0.04), (-hw + 0.1, -hh + i * 0.34 + 0.3, 0.04)], tuple(150 - i * 30 for _ in range(3)), (0, 0, 1))
        def cote(a, b):
            """Un côté de la balustrade, de `a` à `b` : socle, lisses, montants, un écusson entre deux montants."""
            l = math.dist(a, b); n = max(1, round(l / 1.15)); e = 0.045; box = lambda u0, u1, z0, z1, c, ep=e: R.bloc(min(a[0] + (b[0] - a[0]) * u0 / l, a[0] + (b[0] - a[0]) * u1 / l) - ep, min(a[1] + (b[1] - a[1]) * u0 / l, a[1] + (b[1] - a[1]) * u1 / l) - ep, max(a[0] + (b[0] - a[0]) * u0 / l, a[0] + (b[0] - a[0]) * u1 / l) + ep, max(a[1] + (b[1] - a[1]) * u0 / l, a[1] + (b[1] - a[1]) * u1 / l) + ep, z0, z1, c, 'hbsnoe')
            box(0, l, 0.0, 0.2, PIERRE, 0.11); box(0, l, 1.0, 1.07, VERT); box(0, l, 0.3, 0.35, VERT, 0.03)
            for i in range(n + 1): box(l * i / n, l * i / n, 0.2, 1.0, VERT)
            for i in range(n): m = l * (i + 0.5) / n; box(m - 0.3, m + 0.3, 0.45, 0.88, VERT_CLAIR, 0.015)
        cote((-hw, -hh), (-hw, hh)); cote((hw, -hh), (hw, hh)); cote((-hw, hh), (hw, hh))
        for g in (-1, 1):
            x = g * (hw + 0.02); R.bloc(x - 0.06, -hh - 0.06, x + 0.06, -hh + 0.06, 0, 3.75, VERT, 'snoe'); R.bloc(min(x, x - g * 0.42) - 0.04, -hh - 0.04, max(x, x - g * 0.42) + 0.04, -hh + 0.04, 3.75, 3.84, VERT, 'hbsnoe')
            R.bloc(x - g * 0.42 - 0.13, -hh - 0.13, x - g * 0.42 + 0.13, -hh + 0.13, 3.36, 3.75, BOUTON, 'hbsnoe')
        R.bloc(-hw + 0.1, -hh - 0.025, hw - 0.1, -hh + 0.025, 2.62, 3.14, JAUNE, 'sn'); [R.bloc(-hw + 0.06, -hh - 0.04, hw - 0.06, -hh + 0.04, z, z + 0.06, VERT, 'hbsn') for z in (2.58, 3.12)]
        self.prendre(q['x'], q['y'], max(hw, hh) + 1); self.ombre(q['x'], q['y'], hw, hh, 1.1, 0.5)
