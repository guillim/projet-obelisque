"""T826, `notredame` : la vie du parvis. Massifs de buis taillés et leurs murets de pierre, bancs du côté de l'Hôtel-Dieu, terre stabilisée au pied des marronniers,
essences des arbres du relevé (marronnier, tilleul taillé, petit cerisier), et les gens arrêtés. Tout est en mètres du jeu ; le dessin et le solide se posent ensemble."""
import io, math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import square_notredame as SQ
from mobilier_jardin import banc, banc_pierre
from repere import Repere
from zones_outils import Maille

HAUT, MURET, COTE, METRES = 0.86, 0.45, 256, 1.6                                  # haies et murets (m, à l'estime sur photos) ; tuile de feuilles : pixels, mètres
PIERRE, DESSUS = (196, 184, 158), (212, 202, 178)
# massifs du relevé (x0, y0, x1, y1) : deux U ouverts au sud, et une longue bande ; l'intérieur du U est bordé d'un muret où l'on s'assied
U = [((2332.7, -355.4, 2350.9, -346.4), (2336.2, 2347.3, -350.2)), ((2354.7, -355.4, 2373.0, -346.4), (2358.2, 2369.4, -350.2))]
BANDE = (2330.0, -337.7, 2333.1, -311.4)
# bancs à dossier [x, y, cap] : ceux du relevé sur les flancs nord et sud, puis ceux du square. Les cinq du parvis (y = -312,8) tournent le dos à l'Hôtel-Dieu (sens supposé), le devant libre (B1386)
DOSSIERS = [(x, -312.8, -90) for x in (2341.5, 2352.1, 2362.5, 2372.6, 2382.3)] + [(2443.7, -297.9, 90), (2476.3, -392.6, 90), (2506.0, -289.8, -90), (2520.0, -393.0, 90), (2548.0, -392.0, 90)] + SQ.BANCS
# blocs de pierre au bord de la terre des marronniers, une dizaine de mètres entre eux, d'après photos (places à l'estime)
BLOCS = [(x, -300.4, -90) for x in (2331.6, 2341.9, 2352.0, 2363.4, 2373.5, 2383.7, 2394.1, 2404.4)]
# terre stabilisée des deux rangs de marronniers, coupée aux passages (x) ; entre les deux, l'allée
TERRES, PASSAGES, TERRE, KERB = ((-293.7, -290.2), (-301.2, -296.3)), (2297, 2325.0, 2328.0, 2355.6, 2359.0, 2388.0, 2390.4, 2418.5), (196, 172, 130), (176, 170, 156)
# trois silhouettes du même arbre : (essence du relevé, largeur sur échelle, teintes du dessous et du bois)
ESSENCES = {'Tilia': ('tilleuls', 0.78, None), 'Prunus': ('cerisiers', 1.22, {'voute': [1.12, 1.0, 0.92], 'bois': [0.86, 0.66, 0.6]})}


def tuile():
    """Buis vu de dessus, 1,6 m de côté, sans couture : petites feuilles ovales du sombre au vert jaune, des creux entre les touffes."""
    r = np.random.RandomState(1826); n = COTE; im = Image.new('RGB', (n, n), (34, 50, 20)); d = ImageDraw.Draw(im)
    for couche, (nb, c0, c1) in enumerate(((1500, (44, 66, 24), (62, 88, 30)), (1700, (70, 100, 32), (96, 128, 40)), (1000, (106, 138, 44), (150, 172, 62)))):
        T = r.uniform(0, n, (70, 2))                                              # touffes : les feuilles claires s'y serrent
        for _ in range(nb):
            t = T[r.randint(70)]; x, y = (t + r.normal(0, 15, 2)) % n if couche else r.uniform(0, n, 2); a, l, w, k = r.uniform(0, math.pi), r.uniform(2.4, 4.2), r.uniform(1.2, 2.1), r.uniform(); c = tuple(int(u + (v - u) * k) for u, v in zip(c0, c1))
            o = [(l * math.cos(t_) * math.cos(a) - w * math.sin(t_) * math.sin(a), l * math.cos(t_) * math.sin(a) + w * math.sin(t_) * math.cos(a)) for t_ in np.linspace(0, 2 * math.pi, 7)[:-1]]
            for dx in (-n, 0, n):
                for dy in (-n, 0, n):
                    if -6 < x + dx < n + 6 and -6 < y + dy < n + 6: d.polygon([(x + dx + u, y + dy + v) for u, v in o], fill=c)
    b = io.BytesIO(); im.save(b, 'WEBP', quality=78, method=6); return b.getvalue()


class VieParvis:
    def __init__(self, B): self.B, self.M, self.l = B, Maille({'position': 3, 'normal': 3, 'uv': 2, 'color': 3}), B.rl.lieu

    # ------------------------------------------------------------ buis
    def pan(self, P, uv, k, vers, teinte=(1, 1, 1)):
        """Un pan de haie : la lumière est dans la couleur (`k` par sommet), comme la sculpture de la même matière ; `teinte` la nuance."""
        O = self.B.O; cx, cy, cz = (sum(p[i] for p in P) / len(P) for i in range(3)); X, Y = self.l(cx + vers[0] * 0.1, cy + vers[1] * 0.1); s = 0.5 if O.a_l_ombre(X, Y, cz + 0.1) else 1.0
        # l'ombre du ciel est froide : bleue sur le vert, elle éteint le jaune
        c = [(v * s * teinte[0], v * s * teinte[1], v * (s if s == 1 else s * 1.25) * teinte[2]) for v in k]; n0 = self.M.n(); self.M.face([(*self.l(p[0], p[1]), p[2]) for p in P], (*[a - b for a, b in zip(self.l(*[u + v for u, v in zip((cx, cy), vers[:2])]), self.l(cx, cy))], vers[2]), uv=[(u / METRES, v / METRES) for u, v in uv], color=c)
        m = self.M.n() - n0; self.M.a['normal'][n0 * 3:] = [0.0, 1.0, 0.0] * m

    def haie(self, boite, bords, pas=1.75, haut=HAUT):
        """Pavé de buis taillé : dessus à peine bosselé et nuancé, arêtes rentrées de 9 cm, flancs sombres au pied. `bords` : les côtés visibles (`o`, `e`, `s`, `n`)."""
        x0, y0, x1, y1 = boite; f = lambda a, b: np.linspace(a, b, max(1, round((b - a) / pas)) + 1).tolist(); X, Y = f(x0, x1), f(y0, y1); h = lambda x, y: math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1.0
        def som(x, y):
            dx = 0.09 * ((x == x0) * ('o' in bords) - (x == x1) * ('e' in bords)); dy = 0.09 * ((y == y0) * ('s' in bords) - (y == y1) * ('n' in bords))
            return x + dx, y + dy, haut + 0.07 * (h(round(x, 2), round(y, 2)) - 0.5)
        ton = lambda x, y: 0.86 + 0.34 * h(round(y, 2), round(x, 2))
        for a, b in zip(X, X[1:]):
            for c, d in zip(Y, Y[1:]): Q = [(a, c), (b, c), (b, d), (a, d)]; self.pan([som(*q) for q in Q], Q, [ton(*q) for q in Q], (0, 0, 1))
        for k, ligne, vers, clair in (('s', [(x, y0) for x in X], (0, -1, 0), 0.66), ('n', [(x, y1) for x in X], (0, 1, 0), 0.42), ('o', [(x0, y) for y in Y], (-1, 0, 0), 0.74), ('e', [(x1, y) for y in Y], (1, 0, 0), 0.40)):
            if k not in bords: continue
            for p, q in zip(ligne, ligne[1:]):
                P = [(*p, 0.0), (*q, 0.0), som(*q), som(*p)]; s = (lambda v: v[0]) if k in 'sn' else (lambda v: v[1]); self.pan(P, [(s(p), 0.0), (s(q), 0.0), (s(q), haut), (s(p), haut)], [clair * 0.45, clair * 0.45, clair * ton(*q), clair * ton(*p)], vers)
        self.solide((x0, y0, x1, y1), 'zone-haie', haut)

    def solide(self, q, tag, z):
        """Boîte du jeu (droite) dans le repère du lieu, tourné d'un quart de tour ou non."""
        (a, b), (c, d) = self.l(q[0], q[1]), self.l(q[2], q[3]); self.B.solide((a + c) / 2, (b + d) / 2, abs(a - c) / 2, abs(b - d) / 2, tag, z)

    def massif(self, b, creux):
        x0, y0, x1, y1 = b; u, v, w = creux; m = 0.5                               # muret de 50 cm sur les trois côtés du creux : le bas de la haie est derrière
        self.haie((x0, w + m, x1, y1), 'oens'); self.haie((x0, y0, u - m, w + m), 'oes'); self.haie((v + m, y0, x1, w + m), 'oes'); V = Repere(self.B.V, *self.l(0, 0), -self.B.rl.a)
        for q, faces in (((u - m, w, v + m, w + m), 's'), ((u - m, y0, u, w), 'es'), ((v, y0, v + m, w), 'os')):
            a, e, c, d = q; P = {'s': ([(a, e), (c, e)], (0, -1, 0)), 'e': ([(c, e), (c, d)], (1, 0, 0)), 'o': ([(a, e), (a, d)], (-1, 0, 0))}
            V.plan([(a, e, MURET), (c, e, MURET), (c, d, MURET), (a, d, MURET)], DESSUS, (0, 0, 1))
            for k in faces: (p, r), n = P[k]; V.plan([(*p, 0), (*r, 0), (*r, MURET), (*p, MURET)], PIERRE, n)
        # le muret est un siège : des places de 1,8 m, regard vers le creux, assez loin des coins pour que les genoux ne se touchent pas
        n = int((v - u - 2.0) / 1.8); t = (v - u - n * 1.8) / 2
        for i in range(n): self.place(u + t + 1.8 * (i + 0.5), w + m / 2, -90)
        self.solide((u - m, w, u + t, w + m), 'zone-muret', MURET); self.solide((v - t, w, v + m, w + m), 'zone-muret', MURET)
        for x, cap in ((u - m / 2, 0), (v + m / 2, 180)):
            self.place(x, y0 + 1.3, cap); self.solide((x - m / 2, y0, x + m / 2, y0 + 0.4), 'zone-muret', MURET); self.solide((x - m / 2, y0 + 2.2, x + m / 2, w), 'zone-muret', MURET)

    def place(self, x, y, cap):
        """Une place assise du muret, déjà dessiné : son solide et sa note, sans dossier."""
        X, Y = self.l(x, y); q = (0.9, 0.25) if cap % 180 else (0.25, 0.9); self.solide((x - q[0], y - q[1], x + q[0], y + q[1]), 'zone-banc', MURET); self.B.mobilier.append(['banc', round(X, 2), round(Y, 2), round(math.radians(cap) - self.B.rl.a, 2), 'pierre']); self.B.degager(X, Y, math.radians(cap) - self.B.rl.a, 0.55)

    # ------------------------------------------------------------ bancs
    def bancs(self):
        B = self.B
        for L, nom, fab in ((DOSSIERS, 'banc', banc), (BLOCS, 'banc-pierre', banc_pierre)):
            for x, y, cap in L:
                a = math.radians(cap); h = a - B.rl.a
                # un bloc trop près d'un tronc glisse le long du rang ; sans place, il manque et la fabrique le dit
                q = next((q for d in (0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, 2.0, -2.0) for q in [self.l(x - d * math.sin(a), y + d * math.cos(a))] if B.ok(*q, 0.95) and B.devant(*q, h, 0.55)), None)
                if q is None: print('banc sans place', nom, x, y); continue
                B.cuit('banc', fab, *q, h, 0.95, 0.9 if nom == 'banc' else MURET, (0.3, 0.9) if nom == 'banc' else (0.25, 0.9), (0.5, 0.5, 0.8, 0.7), nom); B.degager(*q, h, 0.55)

    def poser(self):
        for q, creux in U: self.massif(q, creux)
        self.haie(BANDE, 'oesn'); self.bancs()
        for x0, y0, x1, y1 in [q for q, _ in U] + [BANDE]:
            c = [self.l(*p) for p in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]; self.B.ombre_poly(c, HAUT)
            # rien d'autre ne se pose dans un massif ni contre lui
            for x in np.arange(x0, x1 + 1.5, 1.5):
                for y in np.arange(y0, y1 + 1.5, 1.5):
                    if self.dans(min(x, x1), min(y, y1)): self.B.prendre(*self.l(min(x, x1), min(y, y1)), 1.0)

    @staticmethod
    def dans(x, y): return not any(a < x < b and y < c for _, (a, b, c) in U)

    def rendre(self, mailles, textures, mats, copies):
        """Le buis et sa tuile ; les arbres rangés par essence, un lot chacune."""
        mailles.append(dict(nom='buis', mat='z-buis', m=self.M)); mats.append(dict(nom='z-buis', base='ajoure', tex={'map': 'buis'})); textures.append(dict(nom='buis', l=COTE, h=COTE, c=0, data=tuile(), rep=1, aniso=4, srgb=1, type='image/webp'))
        tous = next(c for c in copies if c['nom'] == 'arbres-pres'); V = self.B.d['ville']['arbres']; lots = {}
        for k in range(0, len(tous['poses']), 5):
            q = tous['poses'][k:k + 5]; a = min(V, key=lambda a: math.dist(a['p'], (q[0], -q[2]))); lots.setdefault(a.get('genre') if a.get('genre') in ESSENCES else None, []).extend(q)
        tous['poses'] = lots.pop(None)
        for g, P in lots.items(): nom, large, t = ESSENCES[g]; copies.append(dict(nom=nom, modele='arbre', poses=P, large=large, **({'teinte': t} if t else {})))


def terres(X, Y, dal):
    """Terre stabilisée des marronniers : deux bandes à bouts ronds entre les passages, leur bordure, des feuilles et des creux."""
    r = np.random.RandomState(2826); bruit = np.asarray(Image.fromarray((r.rand(*[max(2, n // 6) for n in X.shape]) * 255).astype(np.uint8)).resize(X.shape[::-1], Image.BICUBIC), float) / 255 - 0.5; e = np.full(X.shape, 9.0)
    for y0, y1 in TERRES:
        for x0, x1 in zip(PASSAGES[::2], PASSAGES[1::2]):
            c = 1.4; dx, dy = np.abs(X - (x0 + x1) / 2) - (x1 - x0) / 2 + c, np.abs(Y - (y0 + y1) / 2) - (y1 - y0) / 2 + c; e = np.minimum(e, np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) + np.minimum(np.maximum(dx, dy), 0) - c)
    sol, bord = dal & (e < 0), dal & (e >= 0) & (e < 0.4); k = (1 + 0.24 * bruit + r.normal(0, 0.03, X.shape)) * (0.9 + 0.1 * np.clip(-e / 0.8, 0, 1))
    return sol, bord, k


def gens():
    """Les gens arrêtés du parvis [x, y, cap en degrés] : la file de l'entrée, deux par deux ; des groupes qui se parlent ; des curieux tournés vers les tours."""
    r = np.random.RandomState(3826); G = []; loin = lambda x, y, d: all(math.dist((x, y), g[:2]) > d for g in G)
    def poser(x, y, cap, d=0.7):
        if loin(x, y, d): G.append([round(float(x), 2), round(float(y), 2), round(float(cap) % 360, 1)])
    # la file : au sud de l'axe du portail, le premier rang à huit mètres des portes
    for i in range(11):
        for s in (-0.45, 0.45): poser(2430.5 - 1.55 * i + r.uniform(-0.25, 0.25), -352.5 + s + 0.05 * i + r.uniform(-0.1, 0.1), r.normal(0, 22))
    # groupes de deux à quatre, en rond, à 60 cm du milieu : serrés vers les portes, plus rares vers l'ouest
    for x, y, n in ((2425, -318, 3), (2419, -339, 4), (2414, -331, 2), (2408, -344, 3), (2404, -319, 3), (2399, -334, 2), (2394, -324, 4), (2388, -341, 3), (2383, -330, 2), (2378, -339, 3), (2371, -322, 3), (2357, -341, 3), (2347, -326, 2), (2340, -341, 3), (2318, -343, 3),
                    (2462, -389, 2), (2505, -388.5, 3), (2532, -389, 2), (2606, -331, 3), (2615, -350, 2)):
        a = r.uniform(0, 360)
        for i in range(n): t = a + 360 / n * i + r.uniform(-14, 14); poser(x + 0.62 * math.cos(math.radians(t)), y + 0.62 * math.sin(math.radians(t)), t + 180, 0.5)
    # curieux seuls ou à deux, le nez vers les tours
    for x, y in ((2422, -326), (2416, -347), (2411, -313), (2396, -345), (2391, -315), (2385, -336), (2374, -331), (2367, -343), (2360, -319), (2352, -335), (2337, -333)):
        c = math.degrees(math.atan2(-334 - y, 2442 - x)) + r.normal(0, 9); poser(x, y, c)
        if r.rand() < 0.45: poser(x + 0.1, y + 0.75, c + r.normal(0, 12))
    return G
