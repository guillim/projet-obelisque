"""T789 : le lieu voisin vu de loin, en rang de façade cuit. Le tri de `vue_lointaine.poser` prend les triangles du voisin un par un : une façade faite de petites
pièces (lucarnes, fenêtres, tambour d'un dôme) y perd ce qui la dessine. Ici, l'élévation de ses propres triangles, à leurs propres couleurs, est peinte dans une
seule petite image, posée sur quelques grands pans (`style.limite.vue.photo`) :
`nom` : du maillage, `<pre>-<nom>` ; `repere` [x, y, cap] : celui des cotes ci-dessous, la vue regarde vers +y ; `mat` : le matériau du voisin dont on reprend le
programme et la teinte, `clair` fois plus claire (l'image ne sature pas) ; `l`, `h` : la feuille ; `fenetres` [{ `x`, `z`, `y` [de, à], `ppm`, `en` [x, y] dans la feuille, `couchee`,
`gain` et `gains` [[x0, x1, z0, z1, gain], …] : ce qui ramène la teinte à celle du vrai, mesurée porte ouverte, `contraste` : ce que les reflets et le relief y ajoutent }] ;
`pans` [[fenêtre, [[x, y, z], …] vu de face dans le sens direct], …], `miroir` : chaque pan aussi à -x (la fenêtre ne peint que x > 0) ;
`tours` [{ `fenetre`, `x`, `y`, `pans`, `profil` [[rayon, hauteur], …], `gain` }] : la moitié d'un corps rond tournée vers nous ; `ecrans` : pans de plus qui ne font que cacher."""
import io, math

import numpy as np
from PIL import Image

import voir as VO
from repere import RepereLieu
from voisin import joindre
from zones_outils import Maille

FIN = 4                                                                           # points de trame par point d'image, en long et en large
BORD = 2                                                                          # points repris autour d'une fenêtre : les petites tailles ne bavent pas
AVANCE = 0.75                                                                     # m : les écrans passent devant les reliefs de la façade


def _lin(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def _srgb(v): v = np.clip(v, 0, 1); return np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)


class Elevation:
    def __init__(self, P, f):
        self.P, self.f, self.r = P, f, RepereLieu(*f['repere']); self.mats = {m['nom']: m for m in P.doc['mats']}; self.tex = {t['nom']: t for t in P.doc['tex']}; self.images = {}
        self.coul = np.array(self.mats[f['mat']]['coul'], float) * f.get('clair', 1); L = []
        for e in P.doc['mailles']:
            m = self.mats.get(e['mat'], {})
            if e.get('modele') or e['nom'].startswith(('loin-', 'repli', 'porte')) or not (e['mat'] in ('vcFlat', 'vcFlatP', 't111-quai') or m.get('base') == 't38-vitres'): continue
            A, i = P.maille(e['nom']); p = A['position'].astype(float); x, y = self.r.lieu(p[:, 0], -p[:, 2]); L.append((e, A, i.reshape(-1, 3), np.stack([x, y, p[:, 1]], 1)))
        self.L = L

    def _image(self, nom):
        if nom not in self.images:
            t = self.tex[nom]; a = np.asarray(Image.open(io.BytesIO(self.P.octets(t))).convert('RGB')) if not t['c'] else self.P.image(t)[..., :3]; self.images[nom] = a / 255.0
        return self.images[nom]

    def peindre(self, w):
        """Couleur (linéaire, divisée par la teinte du matériau) de la fenêtre `w`, une ligne par hauteur, de bas en haut."""
        k = w['ppm'] * FIN; (x0, x1), (z0, z1), (y0, y1) = w['x'], w['z'], w['y']; W, H = round((x1 - x0) * w['ppm']), round((z1 - z0) * w['ppm']); T, ou = [], []
        for n, (e, A, i, p) in enumerate(self.L):
            t = p[i]; c = t.mean(1); N = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); g = np.flatnonzero((N[:, 1] < 0) & (c[:, 1] > y0) & (c[:, 1] < y1) & (t[..., 0].max(1) > x0) & (t[..., 0].min(1) < x1) & (t[..., 2].max(1) > z0) & (t[..., 2].min(1) < z1))
            T.append(t[g]); ou += [(n, q) for q in g]
        T = np.concatenate(T); X, Y = (T[..., 0] - x0) * k, (T[..., 2] - z0) * k; qui = VO.trace(X, Y, 1 / (T[..., 1] - y0 + 60.0), np.ones(len(T), bool), W * FIN, H * FIN); qui = np.asarray(qui).reshape(H * FIN, W * FIN)
        C = np.zeros((*qui.shape, 3)); ou = np.array(ou); V, U = np.mgrid[0:H * FIN, 0:W * FIN] + 0.5
        for n in np.unique(ou[qui[qui >= 0], 0]):
            e, A, i, _ = self.L[n]; m = (qui >= 0) & (ou[np.maximum(qui, 0), 0] == n); q = qui[m]; a = np.stack([X[q], Y[q]], 2); u, v = a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]; d = np.stack([U[m], V[m]], 1) - a[:, 0]
            s = u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]; b1, b2 = np.clip((d[:, 0] * v[:, 1] - d[:, 1] * v[:, 0]) / s, 0, 1), np.clip((u[:, 0] * d[:, 1] - u[:, 1] * d[:, 0]) / s, 0, 1); b = np.stack([1 - b1 - b2, b1, b2], 1); lu = lambda nom: np.einsum('nk,nkc->nc', b, A[nom][i[ou[q, 1]]].astype(float))
            if 'color' in A: C[m] = lu('color')[:, :3] / self.coul; continue
            mat = self.mats[e['mat']]; r = np.mod(lu('uv'), 1.0); pris = lambda im: im[np.minimum((r[:, 1] * im.shape[0]).astype(int), im.shape[0] - 1), np.minimum((r[:, 0] * im.shape[1]).astype(int), im.shape[1] - 1)]
            C[m] = _lin(pris(self._image(mat['tex']['map']))) * mat['coul'] / self.coul
        # hors du bâti : la couleur du point le plus proche sur la ligne, sinon de la ligne du dessous
        plein = qui >= 0; f = w.get('gain', [1, 1, 1])
        for j in range(len(qui)):
            k = np.flatnonzero(plein[j])
            if len(k): q = k[np.abs(np.searchsorted(k, np.arange(qui.shape[1])).clip(0, len(k) - 1)[:, None] + np.array([-1, 0])).clip(0, len(k) - 1)]; x = np.arange(qui.shape[1])[:, None]; g = np.where(np.abs(q[:, :1] - x) < np.abs(q[:, 1:] - x), q[:, :1], q[:, 1:])[:, 0]; C[j] = C[j, g]
            elif j: C[j] = C[j - 1]
        moyen = lambda a: a.reshape(H, FIN, W, FIN, -1).mean((1, 3)); C = moyen(C) * f
        for a, b, c, d, g in w.get('gains', ()):
            Z = C[round((c - z0) * w['ppm']):round((d - z0) * w['ppm']), round((a - x0) * w['ppm']):round((b - x0) * w['ppm'])]; L = Z.mean(2, keepdims=True); Z *= g * np.clip(L / L.mean(), 0.1, 2) ** w.get('contraste', 0)
        return C

    def feuille(self):
        """La feuille de couleur."""
        f = self.f; l, h = f['l'], f['h']; C = np.zeros((h, l, 3)); pris = np.zeros((h, l), bool)
        for w in f['fenetres']:
            c = self.peindre(w)
            if w.get('couchee'): c = c.transpose(1, 0, 2)
            x, y = w['en']; H, W, _ = c.shape; b = ((BORD, BORD), (BORD, BORD), (0, 0)); ou = slice(y - BORD, y + H + BORD), slice(x - BORD, x + W + BORD)
            if x < BORD or y < BORD or x + W + BORD > l or y + H + BORD > h or pris[ou].any(): raise SystemExit('élévation : la fenêtre en %s (%d x %d) ne tient pas dans la feuille' % (w['en'], W, H))
            C[ou], pris[ou] = np.pad(c, b, 'edge'), True
        C[~pris] = C[pris].mean(0); return (_srgb(C) * 255 + 0.5).astype(np.uint8)

    def uv(self, w, x, z):
        w = self.f['fenetres'][w]; a, b = (abs(x) - w['x'][0] if self.f.get('miroir') and w['x'][0] >= 0 else x - w['x'][0]) * w['ppm'], (z - w['z'][0]) * w['ppm']
        if w.get('couchee'): a, b = b, a
        return (w['en'][0] + a) / self.f['l'], (w['en'][1] + b) / self.f['h']

    def tous(self):
        """Les pans, chacun avec son symétrique s'il y a lieu."""
        r = []
        for w, p in self.f['pans']: r.append((w, p)); r += [(w, [[-x, y, z] for x, y, z in p[::-1]])] if self.f.get('miroir') and min(q[0] for q in p) >= 0 and max(q[0] for q in p) > 0 else []
        return r

    def maille(self):
        m = Maille({'position': 3, 'normal': 3, 'uv': 2, 'aFen': 4}); m.a = {k: [] for k in m.attrs}; m.idx = []
        def sommet(w, p, n): x, y = self.r.jeu(p[0], p[1]); a, b = self.r.jeu(n[0], n[1]); o = self.r.jeu(0, 0); m.a['position'] += [x, p[2], -y]; m.a['normal'] += [a - o[0], n[2], -(b - o[1])]; m.a['uv'] += self.uv(w, p[0], p[2]); m.a['aFen'] += [0, 0, 0, 0]; return len(m.a['aFen']) // 4 - 1
        for w, p in self.tous():
            q = np.array(p, float); n = sum(np.cross(q[i] - q[0], q[i + 1] - q[0]) for i in range(1, len(q) - 1)); n = n / np.linalg.norm(n); s = [sommet(w, v, n) for v in p]; m.idx += [k for i in range(1, len(s) - 1) for k in (s[0], s[i], s[i + 1])]
        for t in self.f.get('tours', ()):
            G = []; pr = t['profil']; k = t['pans']
            for i, (r, z) in enumerate(pr):
                a, b = pr[max(i - 1, 0)], pr[min(i + 1, len(pr) - 1)]; pente = (a[0] - b[0]) / max(b[1] - a[1], 0.1); c = 1 / math.hypot(1, pente)
                G.append([sommet(t['fenetre'], (t['x'] + r * math.cos(w), t['y'] + r * math.sin(w), z), (math.cos(w) * c, math.sin(w) * c, pente * c)) for w in [math.pi * (1 + j / k) for j in range(k + 1)]])
            for A, B, (r, _) in zip(G, G[1:], pr[1:]): m.idx += [q for j in range(k) for q in ((A[j], A[j + 1], B[j + 1]) + ((A[j], B[j + 1], B[j]) if r else ()))]
        return m

    def ecrans(self):
        """Ce que les pans cachent aux yeux de la vue : les mêmes, un peu en avant, en quadrilatères."""
        r = [p for _, p in self.tous()] + self.f.get('ecrans', []); J = lambda p: (*self.r.jeu(p[0], p[1] - AVANCE), p[2])
        for t in self.f.get('tours', ()):
            for (a, z), (b, y) in zip(t['profil'], t['profil'][1:]): r.append([[t['x'] - a, t['y'] - a, z], [t['x'] + a, t['y'] - a, z], [t['x'] + b, t['y'] - a, y], [t['x'] - b, t['y'] - a, y]])
        return [[J(p[0]), J(p[i]), J(p[i + 1]), J(p[min(i + 2, len(p) - 1)])] for p in r for i in range(1, len(p) - 1, 2)]

    def poser(self, mailles, textures, mats, pre):
        c = self.feuille(); nom = '%s-%s' % (pre, self.f['nom']); s = io.BytesIO(); Image.fromarray(c).save(s, 'WEBP', quality=self.f.get('qualite', 78), method=6); d = self.mats[self.f['mat']]; m = np.tile(np.uint8([0, 235, 0, 255]), (4, 4, 1))      # poli : tout mat, le verre est déjà peint ; un métal moyenné avec la pierre claire faisait des éclats blancs et cyan
        textures += [dict(nom=nom, l=self.f['l'], h=self.f['h'], c=0, data=s.getvalue(), srgb=1, type='image/webp', rep=0, aniso=8), dict(nom=nom + '-m', l=4, h=4, c=4, data=m.tobytes(), plans=1, rep=0, aniso=2)]
        mats.append({**d, 'coul': [round(float(v), 3) for v in self.coul], 'nom': 'z-' + nom, 'tex': {'map': nom, 'roughnessMap': nom + '-m', 'metalnessMap': nom + '-m'}}); q = self.maille(); mailles.append(dict(nom=nom, mat='z-' + nom, m=q, plans=1))
        print('élévation, %s : %d triangles, image de %d octets' % (nom, q.tri(), len(s.getvalue()))); return s.getvalue()


def simples(m, P, r, liste):
    """Toutes les copies d'une zone, chacune réduite à sa moitié tournée vers la vue (T789 : le tri de `VL.poser` en gardait trois feuilles sur dix, le rang d'ifs avait des trous).
    `liste` [{ `lot`, `modele` (ses couleurs), `zone` [x0, y0, x1, y1] dans le repère `r`, `profil` [[rayon, hauteur], …], `pans`, `vers` (1 ou -1 : la vue regarde vers +y ou -y) }] ; versées dans `m`."""
    q = Maille(m.attrs); q.a = {k: [] for k in ('position', 'normal', 'color')}; q.idx = []; n = 0
    for s in liste:
        A, _ = P.maille(s['modele']); y, c = A['position'][:, 1], A['color'][:, :3]; i = next(k for k in P.doc['inst'] if k['nom'] == s['lot']); k, v = s['pans'], s.get('vers', 1); x0, y0, x1, y1 = s['zone']; tons = [c[np.abs(y - z) < np.abs(y - z).min() + 0.05].mean(0) for _, z in s['profil']]
        for a, h, b, _, e in P.lire(*i['poses'], '<f4', 0).reshape(-1, 5).astype(float):
            x, w = r.lieu(a, -b)
            if not (x0 < x < x1 and y0 < w < y1): continue
            n += 1; G = []
            for (R, z), ton in zip(s['profil'], tons):
                G.append([])
                for t in [math.pi * j / k for j in range(k + 1)] if R else [math.pi / 2]:
                    u = r.jeu(x + R * e * math.cos(t), w - v * R * e * math.sin(t)); d = r.jeu(math.cos(t), -v * math.sin(t)); o = r.jeu(0, 0)
                    q.a['position'] += [u[0], h + z * e, -u[1]]; q.a['normal'] += [d[0] - o[0], 0.0, -(d[1] - o[1])]; q.a['color'] += ton.tolist(); G[-1].append(len(q.a['color']) // 3 - 1)
            for B, H in zip(G, G[1:]):
                for j in range(k):
                    f = (B[j], B[j + 1], H[j + 1], H[j]) if len(H) > 1 else (B[j], B[j + 1], H[0]); f = f if v > 0 else f[::-1]
                    # vu de -y, x va vers la droite et t = 0 est à droite
                    q.idx += [t for l in range(1, len(f) - 1) for t in (f[0], f[l + 1], f[l])]
    joindre(m, q); print('simples : %d copies, %d triangles' % (n, q.tri()))
