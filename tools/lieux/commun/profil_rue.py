"""T651 : profil en travers d'une rue à sens unique, dans le repère de la rue (y le long, x vers la droite de la marche). La fiche
(`style.profil`) donne les largeurs ; les rives viennent du plan. Piste cyclable à contresens derrière une bordurette, couloir de bus
à pointillés jaunes, files en tirets, pictogrammes, chevrons dans les carrefours, zigzag d'arrêt ; et l'usure de l'enrobé : reprises
de tranchées, piste refaite, film gras avant les passages et à l'arrêt."""
import math

import numpy as np

BORDURETTE_H = 0.07
ROUE, TRAIT = 0.24, 0.035
# T710, suites (B959) : « BUS » en grand, chaque lettre en lignes brisées dans un carré d'unité (de gauche à droite, du pied à la tête)
BUS = (((0, 0), (0, 1), (0.7, 1), (1, 0.88), (1, 0.63), (0.7, 0.52), (0, 0.52)), ((0.7, 0.52), (1, 0.4), (1, 0.12), (0.7, 0), (0, 0))), (((0, 1), (0, 0.12), (0.3, 0), (0.7, 0), (1, 0.12), (1, 1)),), \
    (((1, 0.88), (0.7, 1), (0.3, 1), (0, 0.88), (0, 0.63), (0.3, 0.53), (0.7, 0.47), (1, 0.37), (1, 0.12), (0.7, 0), (0.3, 0), (0, 0.12)),)
LETTRE, ESPACE, LONG = 0.52, 0.24, 2.8


def tenus(ys, v, mini=6.0, saut=0.3):
    """Tronçons [(ya, yb, x)] où la rive `v` reste droite (moins de `saut` m d'un mètre au suivant) sur `mini` mètres au moins."""
    out, i = [], 0
    for k in range(1, len(ys) + 1):
        if k == len(ys) or abs(v[k] - v[k - 1]) > saut or ys[k] - ys[k - 1] > 1.5:
            if ys[k - 1] - ys[i] >= mini: out.append((float(ys[i]), float(ys[k - 1]), float(np.median(v[i:k]))))
            i = k
    return out


def moins(ya, yb, trous, garde):
    """[ya, yb] privé de ± `garde` autour de chaque trou."""
    out = [(ya, yb)]
    for t in sorted(trous): out = [k for a, b in out for k in ((a, min(b, t - garde)), (max(a, t + garde), b)) if k[1] - k[0] > 1.0]
    return out


class Profil:
    def __init__(self, p, q, passages):
        self.y0, self.y1 = y0, y1 = q['de'], q['a']
        # T654 : `axe` [[y, x], …], le décalage d'une rue qui s'infléchit ; tout se calcule en x redressé, les traits sont rendus décalés
        # T653 : `x`, l'abscisse où chercher la chaussée quand la rue ne passe pas par l'origine du repère (0 d'office)
        self.axe = q.get('axe'); pas = float(p.X[1] - p.X[0]); j0 = int(np.argmin(np.abs(p.X - q.get('x', 0.0)))); ys, g, d = [], [], []
        # T654, étape 2 : `suit_axe`, la chaussée se lit au droit de l'axe décalé (après un coude, la colonne x = 0 est dans les immeubles)
        suit = q.get('suit_axe')
        for j in np.where((p.Y >= y0) & (p.Y <= y1))[0]:
            r = p.chaussee[j]; a = b = int(np.argmin(np.abs(p.X - self.ecart(p.Y[j])))) if suit else j0
            if not r[a]: continue
            while a > 0 and r[a - 1]: a -= 1
            while b < len(r) - 1 and r[b + 1]: b += 1
            ys.append(float(p.Y[j])); g.append(p.X[a] - pas / 2 - self.ecart(p.Y[j])); d.append(p.X[b] + pas / 2 - self.ecart(p.Y[j]))
        # une rive tenue à plus de 2 m de la médiane est le fond d'une rue de côté ou un refuge, pas la bordure
        # T654 : redressée, une rive en biais saute d'un pas de la grille
        saut = 0.3 + pas if self.axe else 0.3; self.p = p; self.G = [k for k in tenus(ys, g, saut=saut) if abs(k[2] - np.median(g)) < 2.0]; self.D = [k for k in tenus(ys, d, saut=saut) if abs(k[2] - np.median(d)) < 2.0]
        # T654, étape 2 : `droite`, le bord de la file quand des baies (`baies` [[de, à]], jusqu'à `fond`) découpent la rive droite
        self.xd = float(q['droite']) if 'droite' in q else float(np.median(d)); self.baies, self.fond = q.get('baies', []), q.get('fond', 0.0); self.piste, self.bw = q['piste']; self.xa = self.xd - q['bus'][0]; self.b0, self.b1 = q['bus'][1:]; self.voies = []
        for a, b, x in self.G:                                                    # autant de files d'au moins `file` m que la largeur en laisse
            l = self.xa - (x + self.piste + self.bw); n = max(1, int(l / q['file'])); self.voies.append((a, b, [self.xa - l / n * k for k in range(1, n)]))
        self.z0, self.z1 = q.get('zigzag', (0, 0)); self.sel = q.get('sel', 651); self.mot = q.get('mot_bus')
        self.passages = sorted(y for x, y in passages if -5 < x - self.ecart(y) < 5 and y0 - 6 < y < y1 + 6)
        self.pleins = [(*k, x) for a, b, x in self.G for k in moins(a, b, self.passages, 3.2)]
        self.ouverts = [(*k, (x0 + x1) / 2) for (_, a, x0), (b, _, x1) in zip(self.G, self.G[1:]) if b - a >= 4 for k in moins(a, b, self.passages, 3.2)]
        self.traits, self.bordurettes = [], []; self._piste(); self._files(); self._zigzag(); self._baies()
        r = lambda L: ' '.join('%d-%d:%.2f' % k for k in L)
        print('profil : rive gauche %s ; rive droite %s ; files %s, couloir à %.2f ; carrefours %s ; passages %s ; %d traits, %d bordurettes' % (r(self.G), r(self.D), ' '.join('%d-%d:%s' % (a, b, '/'.join('%.2f' % x for x in xs)) for a, b, xs in self.voies), self.xa, r(self.ouverts), [round(y) for y in self.passages], len(self.traits), len(self.bordurettes) // 4))

    def ecart(self, y): return np.interp(y, [a for a, _ in self.axe], [b for _, b in self.axe]) if self.axe else 0.0

    def rive(self, y): return next((x for a, b, x in self.G if a - 8 <= y <= b + 8), self.G[0][2])

    def dans(self, x, y):
        x -= self.ecart(y); return self.rive(y) - 0.5 < x < self.xd + 0.5 and self.y0 - 4 < y < self.y1 + 4

    def reserve(self, x, y):
        """Pas de voiture garée ici : la piste, le couloir de bus, l'arrêt."""
        if not self.y0 - 6 < y < self.y1 + 6: return False
        x -= self.ecart(y)
        return x < self.rive(y) + self.piste + self.bw + 0.4 or (x > self.xa - 0.4 and (self.b0 - 6 < y < self.b1 + 6 or self.z0 - 4 < y < self.z1 + 4))

    def trait(self, a, b, demi=TRAIT, jaune=False):
        """Un ruban peint, sauf sur un refuge ou un trottoir."""
        n = max(1, int(abs(b[1] - a[1]) / 4) + 1) if self.axe else 1
        pts = [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n + 1)]
        pts = [(x + self.ecart(y), y) for x, y in pts] if self.axe else [a, b]
        for a, b in zip(pts, pts[1:]):
            if all(self.p.lire(self.p.chaussee, *k) for k in (a, b)): self.traits.append((a, b, demi, False, jaune))

    def tirets(self, x, ya, yb, plein, vide, demi, jaune=False):
        y = ya
        while y + plein <= yb: self.trait((x, y), (x, y + plein), demi, jaune); y += plein + vide

    def picto(self, x, y):
        """Vélo vu de côté, en travers de la piste, et sa flèche vers le contresens (-y)."""
        ar, av = (x - 0.4, y), (x + 0.4, y)
        for cx, cy in (ar, av):
            c = [(cx + ROUE * math.cos(k * math.pi / 3), cy + ROUE * math.sin(k * math.pi / 3)) for k in range(6)]
            for a, b in zip(c, c[1:] + c[:1]): self.trait(a, b)
        selle, ped, guidon = (x - 0.16, y + 0.48), (x - 0.04, y + 0.02), (x + 0.27, y + 0.5)
        for a, b in ((ar, selle), (selle, ped), (ped, ar), (ped, guidon), (selle, guidon), (guidon, av), ((x - 0.28, y + 0.52), (x - 0.06, y + 0.52)), ((x + 0.18, y + 0.6), (x + 0.38, y + 0.56))): self.trait(a, b)
        f = y - 1.1
        for a, b in (((x, f), (x, f - 1.3)), ((x, f - 1.3), (x - 0.3, f - 0.9)), ((x, f - 1.3), (x + 0.3, f - 0.9))): self.trait(a, b, 0.05)

    def bus(self, x, y):
        """« BUS » centré sur la file, le pied des lettres en y, lu par qui roule vers -y comme la flèche du vélo ; étiré : on le voit de biais."""
        for i, lettre in enumerate(BUS):
            pt = lambda u, v: (x - (i - 1) * (LETTRE + ESPACE) - (u - 0.5) * LETTRE, y - v * LONG)
            for ligne in lettre:
                for a, b in zip(ligne, ligne[1:]): self.trait(pt(*a), pt(*b), 0.06)

    def _piste(self):
        m = self.bw / 2; h = BORDURETTE_H
        for a, b, xg in self.pleins:
            a, b = a + 0.6, b - 0.6; x1, x2 = xg + self.piste, xg + self.piste + self.bw
            # T654 : largeur de bordurette nulle, un couloir sans séparateur, bordé de tirets
            if not self.bw: self.tirets(x2, a, b, 3.0, 1.33, 0.06)
            else:
                self.bordurettes += [(x2, a, x2, b, 1, 0, h, m), (x1, b, x1, a, -1, 0, h, m), (x2, b, x1, b, 0, 1, h, 0.01), (x1, a, x2, a, 0, -1, h, 0.01)]
                self.trait((x2 + 0.14, a), (x2 + 0.14, b), 0.06)                      # la ligne blanche qui la double, côté voitures
            if b - a > 9:
                for y in ([b - 2.5] if b - a < 70 else [b - 2.5, (a + b) / 2]):
                    self.picto(xg + self.piste / 2, y)
                    if self.mot and y - 4.5 - LONG > a + 1: self.bus(xg + self.piste / 2, y - 4.5)
        for a, b, xg in self.ouverts:
            for x in (xg + 0.12, xg + self.piste + m): self.tirets(x, a, b, 0.5, 0.7, 0.06)
            for y in np.arange(a + 1.5, b - 1.0, 3.0):
                for k in (-1, 1): self.trait((xg + self.piste / 2 + 0.42 * k, y + 0.42), (xg + self.piste / 2, y), 0.05)

    def _files(self):
        # files en tirets de 3 m tous les 13 m ; celle du couloir de bus en pointillés jaunes sur son tronçon, en tirets ensuite
        for ya, yb, xs in self.voies:
            for a, b in moins(ya, yb, self.passages, 4.5):
                for i, x in enumerate(xs): self.tirets(x, a + 1 + 4 * (i % 2), b, 3.0, 10.0, 0.06)
        for a, b in moins(self.y0, self.y1, self.passages, 4.5):
            c, e = max(a, self.b0), min(b, self.b1)
            if e - c > 2: self.tirets(self.xa, c, e, 1.0, 1.0, 0.1, True)
            if b > self.b1 + 6: self.tirets(self.xa, max(a, self.b1 + 4) + 1, b, 3.0, 10.0, 0.06)

    def _zigzag(self):
        if self.z1 <= self.z0: return
        pts = [(self.xd - (0.35 if i % 2 else 1.15), self.z0 + i) for i in range(int(self.z1 - self.z0) + 1)]
        for a, b in zip(pts, pts[1:]): self.trait(a, b, 0.05, True)

    def _baies(self):
        """T654 : les places d'une baie de stationnement, un trait en travers à chaque limite et son retour le long de la file."""
        for a, b in self.baies:
            a, b = a + 0.9, b - 0.9; n = max(1, round((b - a) / 5.0))
            for k in range(n + 1):
                y = a + (b - a) * k / n; self.trait((self.xd + 0.05, y), (self.fond - 0.25, y), 0.05); self.trait((self.xd + 0.05, y - 0.5), (self.xd + 0.05, y + 0.5), 0.05)

    def user(self, Fe, ch):
        """Usure peinte dans la feuille de sol : la piste refaite plus sombre, des reprises de tranchées à bords francs le long et en
        travers, un film gras au centre des files avant chaque passage et à l'arrêt de bus."""
        x, y = Fe.x - self.ecart(Fe.y), Fe.y; xg = np.vectorize(self.rive)(y[:, :1]) if y.shape[1] > 1 and (y == y[:, :1]).all() else np.vectorize(self.rive)(y)
        ici = ch & (y > self.y0 - 2) & (y < self.y1 + 8) & (x > xg - 0.3) & (x < self.xd + 0.3); f = np.ones(x.shape); r = np.random.RandomState(self.sel)
        gauche = float(max(k[2] for k in self.G)) + self.piste + self.bw; f[x < xg + self.piste] = 0.9; tons = (0.87, 0.91, 0.94, 1.06, 1.09)
        for _ in range(int((self.y1 - self.y0) / 16)):
            cx, cy, l, w = r.uniform(gauche + 1.0, self.xd - 0.9), r.uniform(self.y0, self.y1), r.uniform(5, 26), r.uniform(0.45, 0.8)
            f[(np.abs(x - cx) < w) & (np.abs(y - cy) < l / 2)] = tons[r.randint(len(tons))]
        for _ in range(int((self.y1 - self.y0) / 38)):
            cy, w, xa = r.uniform(self.y0, self.y1), r.uniform(0.35, 0.6), r.uniform(gauche, self.xa - 3)
            f[(np.abs(y - cy) < w) & (x > xa)] = tons[r.randint(3)]
        for ya, yb, xs in self.voies:
            bords = [self.rive(ya) + self.piste + self.bw, *sorted(xs), self.xa, self.xd]
            for c in [(a + b) / 2 for a, b in zip(bords, bords[1:])]:
                for py in self.passages:
                    d = py - 3.0 - y; f *= 1 - 0.08 * np.exp(-((x - c) / 0.5) ** 2) * np.clip(1 - d / 18, 0, 1) * ((d > 0) & (y > ya - 5) & (y < yb + 5))
        if self.z1 > self.z0: f *= 1 - 0.1 * np.exp(-((x - (self.xd - 1.3)) / 0.7) ** 2) * ((y > self.z0) & (y < self.z1))
        Fe.rgb[ici] *= f[ici][:, None]
        if self.baies:
            # T654 : une baie garde son vieil enrobé, plus sombre que la file, et une tache d'huile sous chaque moteur
            b = np.zeros(x.shape, bool)
            for ya, yb in self.baies: b |= (y > ya) & (y < yb)
            b &= ch & (x > self.xd + 0.1) & (x < self.fond + 0.3); f = 0.93 - 0.13 * np.exp(-((x - (self.xd + self.fond) / 2) / 0.4) ** 2) * np.clip(np.sin(y * 1.21 + 0.7 * np.sin(y * 0.37)), 0, 1) ** 3
            Fe.rgb[b] *= f[b][:, None]
