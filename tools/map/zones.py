#!/usr/bin/env python3
"""Zones au-delà de la place (T180) : extraction hors ligne depuis OpenStreetMap, une zone par commande.

  python3 zones.py royale --fetch      # télécharge tools/map/data/royale.osm (brut, jamais versionné)
  python3 zones.py royale              # écrit client/public/zones/royale-v1.txt et affiche le relevé du catalogue

Repère : celui de la place (tools/map/concorde.json : origine = obélisque, y vers la rue Royale). Le paquet
contient tout ce qu'une zone apporte hors de la page : aire de jeu, solides, trottoirs, emplacements de vie
(vides pour le pilote) et maillages cuits ici (positions, normales, couleurs en linéaire, indices), que la
page ne fait que décoder (client/src/zones/). Format : docs/domaines/zones.md.

Données : © les contributeurs d'OpenStreetMap, licence ODbL. Seuls des nombres et l'étiquette « building » sont lus.
Les murs de la rue lus ici sont aussi ceux du lointain de la place (ROYALE_MURS, shared/zones.ts) : la commande
les affiche, à recopier si le relevé change. La place de la Madeleine et l'église suivent les volumes que le
lointain dessine déjà (client/src/lointain.ts), pas le relevé : T181 les refera.
"""
import base64, json, math, os, struct, sys, urllib.request, zlib

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import extract as E  # noqa: E402  (chargement de l'extrait, anneaux)

SORTIE = os.path.join(HERE, '..', '..', 'client', 'public', 'zones')
ZONES = {
    'royale': {'version': 1, 'bbox': '2.3195,48.8668,2.3275,48.8716'},
}
# --- constantes de la place, lues dans shared/world.ts et client/src/lointain.ts (ne pas les changer ici seulement) ---
BORD_PLACE = 172.0          # WORLD.halfH
RECOUVRE = 3.0              # une boîte étroite avance d'autant dans sa voisine plus large (plus de deux rayons de voiture)
DALLE = 0.10                # SLAB_H
TEMPLE = (0.0, 546.0, 21.5, 52.0)   # temple du lointain : centre, demi-largeur, demi-longueur
PLACE_X, PLACE_Y1 = 68.0, 606.0     # sol d'asphalte du lointain : ±70 de large, jusqu'à y = 610
CHAUSSEE_SUD, CHAUSSEE_NORD = 6.6, 10.0   # demi-largeur de chaussée avant et après la rue Saint-Honoré (notre dessin)
FOND_RUE = 12.0             # profondeur jouable dans les rues transversales, jusqu'à leur fermeture


def projection():
    c = json.load(open(os.path.join(HERE, 'concorde.json'), encoding='utf-8'))
    lat0, lon0 = c['origin']; rot = math.radians(c['rotDeg'])
    ky = 111132.92 - 559.82 * math.cos(2 * math.radians(lat0)) + 1.175 * math.cos(4 * math.radians(lat0))
    kx = 111412.84 * math.cos(math.radians(lat0)) - 93.5 * math.cos(3 * math.radians(lat0))
    cr, sr = math.cos(rot), math.sin(rot)
    def P(ll):
        e, n = (ll[1] - lon0) * kx, (ll[0] - lat0) * ky
        return (e * cr - n * sr, e * sr + n * cr)
    return P


def batiments(src, P):
    nodes, _, ways, rels = E.load(src)
    out = []
    for nd, t in ways.values():
        if 'building' in t and len(nd) > 3: out.append([P(nodes[i]) for i in nd])
    for mem, t in rels.values():
        if 'building' in t:
            for ring in E.rings(mem, ways): out.append([P(nodes[i]) for i in ring])
    return out


def aire_poly(p):
    return abs(sum(p[i][0] * p[i - 1][1] - p[i - 1][0] * p[i][1] for i in range(len(p)))) / 2


def murs_rue(bats, y0, y1):
    """Par côté, les tronçons [ya, yb, x] du front bâti le long de l'axe (x = 0) : balayage tous les 0,5 m."""
    res = {}
    for s in (-1, 1):
        front = []
        y = y0
        while y <= y1:
            best = None
            for p in bats:
                if aire_poly(p) < 60: continue
                for i in range(len(p)):
                    (xa, ya), (xb, yb) = p[i], p[i - 1]
                    if (ya > y) != (yb > y):
                        x = xa + (y - ya) * (xb - xa) / (yb - ya)
                        if 5 < s * x < 40 and (best is None or s * x < best): best = s * x
            front.append((y, best)); y += 0.5
        runs, cur = [], None
        for y, x in front:
            if x is None or (cur and abs(x - cur[2] / cur[3]) > 1.2):
                if cur: runs.append(cur)
                cur = None
                if x is None: continue
            if cur is None: cur = [y, y, 0.0, 0]
            cur[1] = y; cur[2] += x; cur[3] += 1
        if cur: runs.append(cur)
        # un tronçon de moins de 6 m est un décrochement : écarté, le balayage des coupes le rattache à son voisin
        res[s] = [[round(a, 1), round(b, 1), round(s * sx / n, 1)] for a, b, sx, n in runs if b - a >= 6]
    return res


def lin(hexa):
    f = lambda c: (c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return [round(f((hexa >> 16 & 255) / 255), 4), round(f((hexa >> 8 & 255) / 255), 4), round(f((hexa & 255) / 255), 4)]


class Maille:
    """Maillage cuit : repère du rendu (x, hauteur, -y), couleurs en linéaire, une normale par sommet (toujours : sans
    elle, ou avec des couleurs à quatre composantes, le matériau commun lierait un programme de plus)."""
    def __init__(self): self.pos, self.nor, self.col, self.idx = [], [], [], []
    def quad(self, a, b, c, d, n, hexa):
        k = len(self.pos) // 3; rgb = lin(hexa)
        for p in (a, b, c, d): self.pos += [p[0], p[2], -p[1]]; self.nor += [n[0], n[2], -n[1]]; self.col += rgb
        self.idx += [k, k + 1, k + 2, k, k + 2, k + 3]
    def dalle(self, x0, y0, x1, y1, z, hexa):
        self.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), (0, 0, 1), hexa)
    def boite(self, x0, y0, x1, y1, z0, z1, hexa):
        self.dalle(x0, y0, x1, y1, z1, hexa)
        self.quad((x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1), (0, -1, 0), hexa)
        self.quad((x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1), (0, 1, 0), hexa)
        self.quad((x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1), (-1, 0, 0), hexa)
        self.quad((x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1), (1, 0, 0), hexa)


ASPHALTE, TROTTOIR, BORDURE, ROUGE, BLANC = 0x8d8882, 0xc9c8ba, 0xb9b7b0, 0xc23a2e, 0xe8e6de


def separateurs(m, solides, x0, y0, x1, y1):
    """Fermeture visible et solide d'une rue : file de séparateurs rouges et blancs de 1 m de haut, 0,5 m d'épaisseur."""
    L = math.hypot(x1 - x0, y1 - y0); n = max(1, round(L / 1.5)); dx, dy = (x1 - x0) / n, (y1 - y0) / n
    ex, ey = (0.25, 0) if abs(dy) > abs(dx) else (0, 0.25)
    for i in range(n):
        ax, ay, bx, by = x0 + dx * i, y0 + dy * i, x0 + dx * (i + 1), y0 + dy * (i + 1)
        m.boite(min(ax, bx) - ex, min(ay, by) - ey, max(ax, bx) + ex, max(ay, by) + ey, 0, 1.0, ROUGE if i % 2 else BLANC)
    solides.append({'x': round((x0 + x1) / 2, 2), 'y': round((y0 + y1) / 2, 2), 'hw': round(abs(x1 - x0) / 2 + ex, 2), 'hh': round(abs(y1 - y0) / 2 + ey, 2), 'tag': 'zone-separateur', 'z': 1.0})


def royale(src, P):
    bats = batiments(src, P)
    murs = murs_rue(bats, 176, 462)
    w, e = murs[-1], murs[1]
    fin = round(min(w[-1][1], e[-1][1]), 1)                         # fin du bâti : la place commence
    trous = [(a[1], b[0]) for a, b in zip(w, w[1:]) if b[0] - a[1] > 6]
    trous_e = [(a[1], b[0]) for a, b in zip(e, e[1:]) if b[0] - a[1] > 6]
    assert len(trous) == 1 and len(trous_e) == 1, (w, e)            # une seule rue transversale : Saint-Honoré
    t0, t1 = max(trous[0][0], trous_e[0][0]), min(trous[0][1], trous_e[0][1])
    def front(runs, y):
        # le front à l'ordonnée y ; dans un décrochement écarté, celui du tronçon le plus proche
        return min(runs, key=lambda r: 0 if r[0] <= y <= r[1] else min(abs(y - r[0]), abs(y - r[1])))[2]
    coupes = sorted({BORD_PLACE, t0, t1, fin} | {r[0] for r in w + e if BORD_PLACE + 8 < r[0] < fin and not t0 - 1 < r[0] < t1 + 1})
    brut, trott, m, solides = [], [], Maille(), []
    for ya, yb in zip(coupes, coupes[1:]):
        ym = (ya + yb) / 2
        if t0 - 0.1 <= ym <= t1 + 0.1:      # carrefour : la chaussée s'ouvre de FOND_RUE dans chaque rue transversale
            xw, xe = front(w, t0 - 2) - FOND_RUE, front(e, t0 - 2) + FOND_RUE
            brut.append([xw, ya, xe, yb]); m.dalle(xw - 2, ya, xe + 2, yb, 0, ASPHALTE)
            separateurs(m, solides, xw + 0.3, ya, xw + 0.3, yb); separateurs(m, solides, xe - 0.3, ya, xe - 0.3, yb)
            continue
        xw, xe = front(w, ym), front(e, ym)
        ch = CHAUSSEE_SUD if ym < t0 else CHAUSSEE_NORD
        brut.append([xw, ya, xe, yb])
        m.dalle(-ch, ya, ch, yb, 0, ASPHALTE)
        for x0, x1 in ((xw, -ch), (ch, xe)):
            trott.append([[round(x0, 2), round(ya, 2)], [round(x1, 2), round(ya, 2)], [round(x1, 2), round(yb, 2)], [round(x0, 2), round(yb, 2)]])
            m.dalle(x0, ya, x1, yb, DALLE, TROTTOIR)
            xb = x1 if x0 < 0 else x0   # bordure côté chaussée
            m.quad((xb, ya, 0), (xb, yb, 0), (xb, yb, DALLE), (xb, ya, DALLE), (1 if x0 < 0 else -1, 0, 0), BORDURE)
    # place de la Madeleine : le sol du lointain, l'église (temple du lointain) solide, des séparateurs sur le pourtour
    brut.append([-PLACE_X, fin, PLACE_X, PLACE_Y1]); m.dalle(-PLACE_X - 2, fin, PLACE_X + 2, PLACE_Y1 + 4, 0, ASPHALTE)
    xw, xe = front(w, fin - 2), front(e, fin - 2)
    separateurs(m, solides, -PLACE_X + 0.3, fin + 0.6, -PLACE_X + 0.3, PLACE_Y1 - 0.6); separateurs(m, solides, PLACE_X - 0.3, fin + 0.6, PLACE_X - 0.3, PLACE_Y1 - 0.6)
    separateurs(m, solides, -PLACE_X, PLACE_Y1 - 0.3, PLACE_X, PLACE_Y1 - 0.3)
    separateurs(m, solides, -PLACE_X, fin + 0.3, xw - 0.5, fin + 0.3); separateurs(m, solides, xe + 0.5, fin + 0.3, PLACE_X, fin + 0.3)
    cx, cy, hw, hh = TEMPLE
    solides.append({'x': cx, 'y': cy, 'hw': hw, 'hh': hh, 'tag': 'zone-eglise', 'z': 30})
    # recouvrement : une boîte contenue en largeur dans sa voisine y avance de RECOUVRE (jamais l'inverse : elle entrerait dans le bâti)
    aire = [b[:] for b in brut]
    for i, b in enumerate(brut):
        if i == 0: aire[i][1] -= RECOUVRE                           # vers la place, plus large
        if i > 0 and brut[i - 1][0] <= b[0] and b[2] <= brut[i - 1][2]: aire[i][1] -= RECOUVRE
        if i + 1 < len(brut) and brut[i + 1][0] <= b[0] and b[2] <= brut[i + 1][2]: aire[i][3] += RECOUVRE
    boites = [[round((a + c) / 2, 2), round((b + d) / 2, 2), round((c - a) / 2, 2), round((d - b) / 2, 2)] for a, b, c, d in aire]
    sim = {'aire': boites, 'solides': solides, 'trottoirs': trott}
    return sim, [('royale-sol', 'vcFlat', m)], {'ouest': w, 'est': e, 'carrefour': [t0, t1], 'fin': fin}


def paquet(nom, version, sim, mailles, vie):
    """ZON1 : « ZON1 », longueur du JSON (u32), JSON UTF-8 bourré à 4 octets, tableaux binaires ; le tout en zlib, précédé de sa
    taille décodée (u32) ; base64 (l'hôte de l'artefact refuse les fichiers binaires, comme pour tex/)."""
    binaire, decr = b'', []
    def bloc(fmt, vals):
        nonlocal binaire
        o = len(binaire); binaire += struct.pack('<%d%s' % (len(vals), fmt), *vals); binaire += b'\0' * (-len(binaire) % 4)
        return [o, len(vals)]
    for n, mat, m in mailles:
        nv = len(m.pos) // 3
        decr.append({'nom': n, 'mat': mat, 'pos': bloc('f', m.pos), 'nor': bloc('f', m.nor), 'col': bloc('f', m.col),
                     'idx': bloc('H' if nv < 65536 else 'I', m.idx), 'u32': nv >= 65536, 'tri': len(m.idx) // 3})
    doc = {'v': 1, 'nom': nom, 'version': version, 'source': "© les contributeurs d'OpenStreetMap (ODbL)", 'sim': sim, 'vie': vie, 'mailles': decr}
    j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8'); j += b' ' * (-len(j) % 4)
    brut = b'ZON1' + struct.pack('<I', len(j)) + j + binaire
    return base64.b64encode(struct.pack('<I', len(brut)) + zlib.compress(brut, 9)), len(brut)


def main():
    nom = next((a for a in sys.argv[1:] if not a.startswith('-')), None)
    if nom not in ZONES: sys.exit('usage : zones.py <%s> [--fetch]' % '|'.join(ZONES))
    z = ZONES[nom]; src = os.path.join(HERE, 'data', nom + '.osm')
    if '--fetch' in sys.argv:
        os.makedirs(os.path.dirname(src), exist_ok=True)
        req = urllib.request.Request('https://www.openstreetmap.org/api/0.6/map?bbox=' + z['bbox'], headers={'User-Agent': 'map-extract/1.0'})
        open(src, 'wb').write(urllib.request.urlopen(req, timeout=120).read()); print('téléchargé :', src); return
    sim, mailles, releve = globals()[nom](src, projection())
    # emplacements de vie : vides pour le pilote, remplis par T181 (format : docs/domaines/zones.md)
    vie = {'gens': [], 'garees': [], 'mobilier': []}
    b64, brut = paquet(nom, z['version'], sim, mailles, vie)
    os.makedirs(SORTIE, exist_ok=True); dest = os.path.join(SORTIE, '%s-v%d.txt' % (nom, z['version']))
    open(dest, 'wb').write(b64)
    print('écrit : %s (%d octets, %d décodés, %d triangles)' % (os.path.normpath(dest), len(b64), brut, sum(len(m.idx) // 3 for _, _, m in mailles)))
    print('relevé (à recopier dans shared/zones.ts si changé) :', json.dumps(releve))
    print('aire :', json.dumps(sim['aire']))
    print('solides :', len(sim['solides']), '; trottoirs :', len(sim['trottoirs']))


if __name__ == '__main__':
    main()
