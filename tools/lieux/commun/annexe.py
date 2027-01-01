"""T600 (docs/lieux/moteur.md, « Gate annexes ») : le paquet annexe d'un passage, et la découpe du bout fermé du paquet principal.

  python3 tools/lieux/lieu.py <nom> --annexes      # sur le paquet principal déjà construit, en quelques secondes

Deux choses, depuis le paquet principal tel qu'il est : ses triangles au-delà de la porte sont rangés à la fin de leurs indices
(`coupes`, que le moteur ne dessine plus quand l'annexe les remplace : même image, pas un appel de plus) ; puis l'annexe
`<nom>-<voisin>-v<n>.txt` est écrite : barrière, vue lointaine du voisin tirée de son paquet, et les seules textures que le paquet
principal n'a pas déjà. Relancer refait la même découpe. Le paquet du voisin doit être construit.

T607 (carrefour de la rue Tronchet) : `garde` : le bout fermé sert lui-même de vue lointaine (rue de côté déjà dessinée) ; seul ce qui
ferme le passage (`ferme`, des boîtes, 1,6 m de haut au plus) est remplacé à portée par la barrière, le reste ne part qu'avec le
voisin montré (clé suivie de `GARDE`). `coupe.murs`, `coupe.large_murs` : `depuis` et `large` des maillages autres que le sol (le sol
se partage au plan de la porte, les murs un peu derrière le nu des façades). Boîtes de `retirer` : droites [x0, y0, x1, y1] ou
tournées [x, y, demi-long, demi-large, degrés], au-delà du plan seulement avec `coupe.au_dela` ; avec `garde`, le sol est taillé sur leurs bords.
`boutiques` : boîtes où tout ce qui n'est ni mur ni sol part sous 4,5 m, sans ce plan (une devanture coupée au nu du mur laissait un panneau). `garder` : polygones convexes où rien ne part hors le sol, même devant le plan (T1056 : le coin d'une façade d'ici que le voisin,
qui ôte alors la sienne, ne dessine pas : sinon un trou). `net` : contours convexes où tout sauf le sol part, taillé sur leurs côtés (T714 : un pan de mur à cheval sur la porte). Sans `barriere` : aucune barrière (celle du paquet principal sert). Les copies (arbres, potelets)
au-delà d'une porte et hors de l'aire s'en vont comme les solides : le voisin a les siennes."""
import base64, json, math, os, struct, sys, zlib

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [ICI, os.path.join(ICI, '..', '..', 'map')]
import numpy as np

import atlas_serre as AS
import bande as BA
import fiches
import maisons as MA
import raccord as RA
import salete as SA
import voisin as VS
import zones as Z
from repere import Repere, RepereLieu
from zones_outils import Ombres, ReliefRenvoi
from facades import RENVOI

OCTETS, TEXTURES = 400_000, 4 * 1024 * 1024                                       # plafonds d'une fiche, toutes annexes comprises
GARDE, HAUT_FERME, HAUT_BOUTIQUE = '/voisin', 1.6, 4.5                                                  # `GARDE` : comme client/src/zones/annexes.ts
SOL = ('z-sol', 'z-bordure', 'z-peinture')                                        # coupés au plan de la porte ; le reste part triangle par triangle


def centree(b):
    """Une boîte droite [x0, y0, x1, y1] ou tournée [x, y, demi-long, demi-large, degrés], en (x, y, demi-long, demi-large, cos, sin)."""
    if len(b) == 4: return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2, (b[2] - b[0]) / 2, (b[3] - b[1]) / 2, 1.0, 0.0
    return b[0], b[1], b[2], b[3], math.cos(math.radians(b[4])), math.sin(math.radians(b[4]))


def cle(a): return a['voisin'] + ('-' + a['porte'] if a.get('porte') else '')


def passage(nom, a, F):
    """La porte (x, y, nx, ny), direction de `nom` vers le voisin."""
    c, v, p = F[nom]['catalogue'], F[a['voisin']]['catalogue'], a.get('porte')
    if not p and v.get('parent') == nom: return v['x'], v['y'], v['nx'], v['ny']
    if not p and c.get('parent') == a['voisin']: return c['x'], c['y'], -c['nx'], -c['ny']
    for l in v.get('liens', []):
        if l['avec'] == nom and l.get('nom') == p: return l['x'], l['y'], l['nx'], l['ny']
    for l in c.get('liens', []):
        if l['avec'] == a['voisin'] and l.get('nom') == p: return l['x'], l['y'], -l['nx'], -l['ny']
    raise SystemExit('%s : aucune porte vers %s' % (nom, cle(a)))


def bords(poly):
    """T606 : les côtés d'un polygone convexe (mètres du jeu, sens quelconque) : [(point, normale vers le dedans)]."""
    p = np.array(poly, float); s = 1.0 if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, np.roll(p, -1, 0))) > 0 else -1.0
    return [(a, s * np.array([a[1] - b[1], b[0] - a[0]]) / np.linalg.norm(b - a)) for a, b in zip(p, np.roll(p, -1, 0))]


def touche_boite(T, x, y, hw, hh, c, s):
    """T710, `coupe.juste` : les triangles `T` (n, 3, 2) qui entrent vraiment dans la boîte (axes séparateurs), au lieu de leurs rectangles : les
    grands triangles du sol passent au large d'une boîte tournée, et chacun était partagé pour rien (`augustin` : 548 triangles de plus, 198 ainsi)."""
    L = np.stack([(T[..., 0] - x) * c + (T[..., 1] - y) * s, (T[..., 1] - y) * c - (T[..., 0] - x) * s], -1); r = np.ones(len(T), bool)
    for k, h in ((0, hw), (1, hh)): r &= (L[..., k].min(1) < h) & (L[..., k].max(1) > -h)
    for k in range(3):
        e = L[:, (k + 1) % 3] - L[:, k]; n = np.stack([-e[:, 1], e[:, 0]], 1); p = (L * n[:, None]).sum(-1); q = np.abs(n[:, 0]) * hw + np.abs(n[:, 1]) * hh; r &= (p.min(1) < q - 1e-3) & (p.max(1) > -q + 1e-3)
    return r


def dans_poly(q, polys):
    """Vrai pour les points `q` (..., 2) pris dans l'un des polygones convexes."""
    r = np.zeros(q.shape[:-1], bool)
    for poly in polys:
        g = np.ones(q.shape[:-1], bool)
        for a, n in bords(poly): g &= ((q - a) * n).sum(-1) > 0
        r |= g
    return r


def couper_contour(A, tris, poly):
    """Les triangles `tris` partagés le long des côtés du polygone convexe : (attributs, triangles du dedans, triangles du dehors). Ceux
    dont la boîte ne touche pas celle du polygone ne sont pas coupés : pas de triangles en plus loin de là."""
    p = np.array(poly, float); q = np.stack([A['position'][:, 0], -A['position'][:, 2]], 1)[tris]
    loin = (q.max(1) < p.min(0)).any(1) | (q.min(1) > p.max(0)).any(1); dehors, tris = [tris[loin]], tris[~loin]
    for a, n in bords(poly):
        if not len(tris): break
        d = ((np.stack([A['position'][:, 0], -A['position'][:, 2]], 1) - a) * n).sum(1); A, tris = couper_plan(A, tris, d)
        d = ((np.stack([A['position'][:, 0], -A['position'][:, 2]], 1) - a) * n).sum(1); g = d[tris].mean(1) > 0; dehors.append(tris[~g]); tris = tris[g]
    return A, tris, np.concatenate(dehors)


# ---------------------------------------------------------------- le paquet principal

def lire(chemin):
    brut = zlib.decompress(base64.b64decode(open(chemin, 'rb').read())[4:]); n = struct.unpack('<I', brut[4:8])[0]
    return json.loads(brut[8:8 + n]), brut[8 + n:]


def tableau(binaire, o, n, fmt, plans):
    """Un tableau du paquet ; `plans` : octets rangés en autant de plans (`zones.paquet`)."""
    v = np.frombuffer(binaire, np.uint8, n * np.dtype(fmt).itemsize, o)
    return (v.reshape(plans, -1).T.reshape(-1) if plans else v).copy().view(fmt)


def serrer(brut, bouts):
    """T931 : le même zlib, mieux tassé : chaque tableau comprimé avec le réglage qui lui va, l'un derrière l'autre dans un seul flux. Décompressé, pas un octet de différence."""
    out, bouts = bytearray(b'\x78\xda'), sorted({0, *bouts, len(brut)})
    for a, b in zip(bouts, bouts[1:]):
        def essai(memoire, strategie):
            c = zlib.compressobj(9, zlib.DEFLATED, -15, memoire, strategie, brut[max(0, a - 32768):a]); return c.compress(brut[a:b]) + c.flush(zlib.Z_FINISH if b == len(brut) else zlib.Z_SYNC_FLUSH)
        out += min((essai(m, s) for m, s in ((7, 0), (9, 0), (8, 0), (6, 0), (5, 0), (4, 0), (8, 1), (6, 1))), key=len)
    out += struct.pack('>I', zlib.adler32(brut)); assert zlib.decompress(out) == brut; return bytes(out)


def serree(regle):
    """Ce lieu passe par `serrer` : ses vitrines sont refaites avec leurs bords (T931), ou sa coupe le demande (`pres_coupe.serre`, T1312 : sans lui le lieu dépasse son plafond)."""
    return regle.get('bords') == 'glace' or bool(regle.get('serre'))


def ecrire(doc, ancien, neufs, chemin, poses={}, serre=False):
    """Réécrit le paquet : les tableaux des maillages de `neufs` {nom: (attributs, indices)} et les poses des lots de `poses`, les autres octets tels quels. `serre` : passe par `serrer`."""
    out = bytearray(); debuts = []
    def poser(data):
        o = len(out); debuts.append(o); out.extend(data); out.extend(b'\0' * (-len(data) % 4)); return o
    def plans(v, c): b = v.tobytes(); return b''.join(b[k::c] for k in range(c)) if c else b
    for m in doc['mailles']:
        pl, large = bool(m.get('plans')), 4 if m['u32'] else 2
        if m['nom'] in neufs:
            A, idx = neufs[m['nom']]; nv = len(next(iter(A.values()))); m['u32'] = nv >= 65536; m['tri'] = len(idx)
            for k, v in A.items():
                c = v.shape[1]; m['att'][k] = [poser(plans(v.astype('<f4').reshape(-1), 4 * c if pl else 0)), v.size, c]
            v = idx.reshape(-1).astype('<u4' if m['u32'] else '<u2'); m['idx'] = [poser(plans(v, (4 if m['u32'] else 2) if pl else 0)), v.size]
        else:
            for k, (o, n, c) in m['att'].items(): m['att'][k] = [poser(ancien[o:o + 4 * n]), n, c]
            o, n = m['idx']; m['idx'] = [poser(ancien[o:o + large * n]), n]
    for t in doc['tex']: o, n = t['o']; v = t.pop('data', None) or ancien[o:o + n]; t['o'] = [poser(v), len(v)]      # `data` (T758) : une image refaite
    for i in doc.get('inst', []): o, n = i['poses']; v = poses[i['nom']].astype('<f4').tobytes() if i['nom'] in poses else ancien[o:o + 4 * n]; i['poses'] = [poser(v), len(v) // 4]
    j = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8'); j += b' ' * (-len(j) % 4)
    brut = b'ZON1' + struct.pack('<I', len(j)) + j + bytes(out)
    b64 = base64.b64encode(struct.pack('<I', len(brut)) + (serrer(brut, [8] + [8 + len(j) + o for o in debuts]) if serre else zlib.compress(brut, 9))); fiches.ecrire(chemin, b64); return len(b64)


def couper_plan(A, tris, d):
    """Les triangles `tris` à cheval sur le plan d = 0 sont partagés (attributs interpolés) : même image. Rend (attributs, triangles)."""
    V = {k: list(v) for k, v in A.items()}; d = list(d); neufs, T = {}, []
    def entre(i, j):
        k = (min(i, j), max(i, j))
        if k not in neufs:
            a, b = k; t = d[a] / (d[a] - d[b]); neufs[k] = len(d); d.append(0.0)
            for n, v in V.items(): v.append(v[a] + (v[b] - v[a]) * t)
        return neufs[k]
    for t in tris:
        s = [d[i] for i in t]
        if max(s) <= 1e-3 or min(s) >= -1e-3: T.append(tuple(t)); continue
        for signe in (1, -1):
            P = []
            for k in range(3):
                i, j = t[k], t[(k + 1) % 3]
                if signe * d[i] >= 0: P.append(i)
                if d[i] * d[j] < 0: P.append(entre(i, j))
            T += [(P[0], P[k], P[k + 1]) for k in range(1, len(P) - 1)]
    return {k: np.array(v, 'f4').reshape(len(d), -1) for k, v in V.items()}, np.array(T, int).reshape(-1, 3)


def decouper(nom, fiche, F, chemin):
    """Range à la fin de chaque maillage ce que chaque annexe remplace. Rend le document écrit."""
    doc, binaire = lire(chemin); neufs = {}
    portes = [(cle(a), passage(nom, a, F), {'depuis': a.get('sol', (0, 0))[1], **a.get('coupe', {})}, [centree(b) for b in a.get('retirer', [])], a) for a in fiche['paquet']['annexes']]
    def dans_boite(q, b): x, y, hw, hh, c, s = b; dx, dy = q[..., 0] - x, q[..., 1] - y; return (np.abs(dx * c + dy * s) <= hw) & (np.abs(dy * c - dx * s) <= hh)
    def dedans(q, porte, sol=True, bas=True):
        _, (gx, gy, nx, ny), c, boites, a = porte; d = (q[..., 0] - gx) * nx + (q[..., 1] - gy) * ny; l = (q[..., 1] - gy) * nx - (q[..., 0] - gx) * ny
        au_dela = d > (c['depuis'] if sol else c.get('murs', c['depuis']))
        r = au_dela & (d < c.get('long', 150.0)) & (np.abs(l) < (c.get('large', 16.0) if sol else c.get('large_murs', c.get('large', 16.0))))
        for b in boites: r |= dans_boite(q, b) & au_dela if c.get('au_dela') else dans_boite(q, b)
        for b in a.get('ferme', []): r |= dans_boite(q, centree(b)) & bas          # T724 : `bas` : avec `garde` et sans `bande`, pas ce qui est tout entier au-dessus du bac (un demi-panneau d'enseigne et de façade partait avec lui)
        return r
    for de, vers in fiche['paquet'].get('fondre_mailles', []):                    # T606 : deux maillages du même matériau n'en font qu'un, un appel de moins pour l'annexe
        a, b = (next((m for m in doc['mailles'] if m['nom'] == n), None) for n in (de, vers))
        if a is None: continue                                                    # déjà fondus (découpe relancée)
        if a['mat'] != b['mat'] or sorted(a['att']) != sorted(b['att']) or any(a.get(k) != b.get(k) for k in ('ombre', 'ordre', 'portee', 'modele')): raise SystemExit('%s : %s et %s ne se fondent pas' % (nom, de, vers))
        lus = []
        for m in (b, a):
            if m['nom'] in neufs: lus.append(neufs[m['nom']]); continue          # T684 : déjà reçu une fonte, ne pas la perdre
            pl = bool(m.get('plans')); size = 4 if m['u32'] else 2
            lus.append(({k: tableau(binaire, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c) for k, (o, n, c) in m['att'].items()}, tableau(binaire, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)))
        n0 = len(lus[0][0]['position']); neufs[vers] = ({k: np.concatenate([lus[0][0][k], lus[1][0][k]]) for k in b['att']}, np.concatenate([lus[0][1], lus[1][1] + n0])); doc['mailles'].remove(a)
    for m in doc['mailles']:
        m.pop('coupes', None)
        if m.get('modele') or m['nom'].startswith(('porte', 'repli-', 'loin-')): continue
        pl = bool(m.get('plans')); size = 4 if m['u32'] else 2
        A = {k: tableau(binaire, o, n, '<f4', 4 * c if pl else 0).reshape(-1, c) for k, (o, n, c) in m['att'].items()}
        idx = tableau(binaire, *m['idx'], '<u%d' % size, size if pl else 0).astype(int).reshape(-1, 3)
        if m['nom'] in neufs: A, idx = neufs[m['nom']]
        jeu = lambda P: np.stack([P[:, 0], -P[:, 2]], 1)
        segments, reste, change = [], idx, False
        for porte in portes:
            q = jeu(A['position']); gx, gy, nx, ny = porte[1]; gx, gy = gx + nx * porte[2]['depuis'], gy + ny * porte[2]['depuis']
            if m['mat'].startswith(SOL) and porte[4].get('contours') is not None:                 # T606 : le sol suit des contours, coupé net sur leurs côtés
                n0 = len(A['position']); pris = []
                for poly in porte[4]['contours']: A, g, reste = couper_contour(A, reste, poly); pris.append(g)
                pris = np.concatenate(pris) if pris else reste[:0]; change |= len(A['position']) > n0
                if len(pris): segments.append((porte[0], pris)); change = True
                continue
            if m['mat'].startswith(SOL):
                d = (q[:, 0] - gx) * nx + (q[:, 1] - gy) * ny; pres = dedans(q[reste].mean(1), porte) | dedans(q, porte)[reste].any(1)
                if pres.any():
                    n0 = len(A['position']); A, coupes = couper_plan(A, reste[pres], d); reste = np.concatenate([reste[~pres], coupes]); change |= len(A['position']) > n0; q = jeu(A['position'])
                for x, y, hw, hh, c, s in [centree(b) for b in porte[4].get('retirer', [])] if porte[4].get('garde') else []:        # T607 : et sur les bords des boîtes, pour que le tri par centre soit net ; avec `garde` seulement (sans, `augustin` prend 1 391 triangles)
                    for u, v, w in ((c, s, hw), (-c, -s, hw), (-s, c, hh), (s, -c, hh)):
                        d = (q[:, 0] - x) * u + (q[:, 1] - y) * v - w; T = q[reste]; e = abs(hw * c) + abs(hh * s) + 1, abs(hw * s) + abs(hh * c) + 1         # seulement près de la boîte
                        pres = (d[reste].min(1) < -1e-3) & (d[reste].max(1) > 1e-3) & (T[..., 0].min(1) < x + e[0]) & (T[..., 0].max(1) > x - e[0]) & (T[..., 1].min(1) < y + e[1]) & (T[..., 1].max(1) > y - e[1])
                        if porte[2].get('juste'): pres &= touche_boite(T, x, y, hw, hh, c, s)
                        if pres.any(): A, coupes = couper_plan(A, reste[pres], d); reste = np.concatenate([reste[~pres], coupes]); change = True; q = jeu(A['position'])
            net = [] if m['mat'].startswith(SOL) else porte[4].get('net', [])       # T714 : les murs aussi, taillés sur ces contours
            for poly in net:
                n0 = len(A['position']); A, g, hors = couper_contour(A, reste, poly); reste = np.concatenate([hors, g]) if len(g) else reste
                change |= len(A['position']) > n0; q = jeu(A['position'])
            ici = dedans(q[reste].mean(1), porte, m['mat'].startswith(SOL), not porte[4].get('garde') or 'bande' in porte[4] or A['position'][:, 1][reste].min(1) < HAUT_FERME)
            if net: ici |= dans_poly(q[reste].mean(1), net)
            if porte[4].get('boutiques') and not m['mat'].startswith(SOL) and not m['nom'].startswith((nom + '-murs', nom + '-pierre')):       # devantures, leur relief et le mobilier du pied de façade
                ici |= (A['position'][:, 1][reste].max(1) < HAUT_BOUTIQUE) & np.any([dans_boite(q[reste].mean(1), centree(b)) for b in porte[4]['boutiques']], axis=0)
            if porte[4].get('oter') and not m['mat'].startswith(SOL): ici |= dans_poly(q[reste].mean(1), porte[4]['oter'])              # T606 : tout sauf le sol, par polygones
            if porte[4].get('garder') and not m['mat'].startswith(SOL): ici &= ~dans_poly(q[reste].mean(1), porte[4]['garder'])           # T1056 : le bout de façade d'ici, au coin, que le voisin ne dessine pas
            if porte[4].get('paires') == 2 and m['nom'].endswith(VS.FEUILLAGE) and len(reste) > 1: ici = VS.en_paires(reste, ici)          # T714 : une carte de feuillage part entière
            if not ici.any(): continue
            change = True
            if porte[4].get('garde'):                                             # T607 : seul ce qui ferme le passage cède à la barrière ; le reste attend le voisin
                c = q[reste].mean(1); barre = ici & (A['position'][:, 1][reste].max(1) < HAUT_FERME) & (not m['mat'].startswith(SOL)) & np.any([dans_boite(c, centree(b)) for b in porte[4].get('ferme', [])] or [np.zeros(len(c), bool)], axis=0)
                if 'bande' in porte[4] and not m['mat'].startswith(SOL) and not m['nom'].startswith((nom + '-murs', nom + '-pierre')):       # T714 : les devantures d'ici sous la bande peinte
                    barre |= ici & (A['position'][:, 1][reste].max(1) < HAUT_BOUTIQUE) & np.any([dans_boite(c, centree(b)) for b in porte[4]['bande'].get('efface', [])] or [np.zeros(len(c), bool)], axis=0)
                segments += [(k, reste[w]) for k, w in ((porte[0] + GARDE, ici & ~barre), (porte[0], barre)) if w.any()]
            else: segments.append((porte[0], reste[ici]))
            reste = reste[~ici]
            for poly, dx, dy in porte[4].get('recule', []) if m['nom'].startswith(nom + '-pierre') else []:      # T708 : un pan nu gardé (`GARDE`) au ras d'une façade du voisin : en retrait de (dx, dy) m, sur des points à lui
                for k, (c_, tri) in enumerate(segments):
                    w = dans_poly(jeu(A['position'])[tri].mean(1), [poly])
                    if not c_.startswith(porte[0]) or not w.any(): continue
                    v = np.unique(tri[w]); n0 = len(A['position']); A = {n: np.concatenate([x, x[v]]) for n, x in A.items()}; A['position'][n0:] += np.array([dx, 0, -dy], A['position'].dtype)
                    tri = tri.copy(); tri[w] = n0 + np.searchsorted(v, tri[w]); segments[k] = (c_, tri)
        if change:
            neufs[m['nom']] = (A, np.concatenate([reste, *(s for _, s in segments)]))
            if segments: m['coupes'] = [[k, len(s)] for k, s in segments]
    # les solides au-delà de la porte et hors de l'aire : personne ne les atteint aujourd'hui, et le voisin ouvert dessine autre chose là
    aire = doc['sim']['aire']
    marge = min(p[2].get('marge', 0.5) for p in portes)                              # T601 : `coupe.marge` 0 ôte aussi ce qui borde l'aire sans y être (des chaînes en travers du passage)
    def marche(s):
        for x, y, a, b, *t in aire:
            c, si = math.cos(math.radians(t[0] if t else 0)), math.sin(math.radians(t[0] if t else 0)); u, v = (s['x'] - x) * c + (s['y'] - y) * si, -(s['x'] - x) * si + (s['y'] - y) * c
            if abs(u) <= a + marge and abs(v) <= b + marge: return True
        return False
    avant = len(doc['sim']['solides'])
    doc['sim']['solides'] = [s for s in doc['sim']['solides'] if marche(s) or not any(dedans(np.array([s['x'], s['y']]), p) or dans_poly(np.array([s['x'], s['y']]), p[4].get('oter', [])) for p in portes)]
    poses = {}
    for i in doc.get('inst', []):                                                 # T607 : les copies au-delà d'une porte, hors de l'aire
        o, n = i['poses']; v = np.frombuffer(binaire, '<f4', n, o).reshape(-1, 5); garde = np.array([marche({'x': x, 'y': y}) or not any(dedans(np.array([x, y]), p) for p in portes) for x, y in zip(v[:, 0], -v[:, 2])], bool)
        if not garde.all(): poses[i['nom']] = v[garde].reshape(-1)
    vides = {i['nom'] for i in doc.get('inst', []) if not len(poses.get(i['nom'], [0] * i['poses'][1]))}                     # un lot sans copie ne coûte plus ses appels, ni ses modèles
    if vides:
        doc['inst'] = [i for i in doc['inst'] if i['nom'] not in vides]; utiles = {n for i in doc['inst'] for n in [i['modele'], *(v[0] for v in i.get('niveaux', []))]}
        doc['mailles'] = [m for m in doc['mailles'] if not m.get('modele') or m['nom'] in utiles]
        partis = [m for m in doc['mats'] if not any(e['mat'] == m['nom'] for e in doc['mailles'])]                 # T672 : et ses matériaux et textures, que plus rien ne lit (`vignon` gardait `z-platane`, 0,08 Mio)
        doc['mats'] = [m for m in doc['mats'] if m not in partis]; lues = {v for m in doc['mats'] for v in m['tex'].values()}
        doc['tex'] = [t for t in doc['tex'] if t['nom'] in lues or not any(t['nom'] in m['tex'].values() for m in partis)]
    doc['version'] = fiche['paquet']['version']
    octets = ecrire(doc, binaire, neufs, os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche)), poses)
    print('%s : %d octets ; triangles coupés %s ; %d solides ôtés au-delà d\'une porte' % (nom, octets, {k: sum(n for m in doc['mailles'] for c, n in m.get('coupes', []) if c == k) for p in portes for k in (p[0], p[0] + GARDE)}, avant - len(doc['sim']['solides'])) + ''.join(' ; %s : %d copies gardées' % (k, len(v) // 5) for k, v in poses.items()))
    return doc, lire(os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche)))[1]


# ---------------------------------------------------------------- l'annexe

class _Porte(VS.Porte):
    """La porte d'une annexe, lien compris : origine à la porte, y vers le voisin."""
    def __init__(self, x, y, nx, ny): RepereLieu.__init__(self, x, y, math.degrees(math.atan2(ny, nx))); self.retour = RepereLieu(*self.lieu(0, 0), 90.0 - math.degrees(self.a))


class _Lieu:
    """Ce que `voisin.raccorder` lit d'un lieu en construction, repris de la fiche : repère du jeu, aire, façades connues, ombres."""
    def __init__(self, nom, fiche):
        self.rl = type('R', (), {'jeu': staticmethod(lambda x, y: (x, y)), 'lieu': staticmethod(lambda x, y: (x, y))})(); self.O = Ombres()
        self.aire = [[x - a, y - b, x + a, y + b, *t] for x, y, a, b, *t in fiche['catalogue']['aire']]
        self.murs_sol = [r[:4] for r in RA.avant(nom)['rangees']]; VS.Paquet.sale_ici = bool(fiche['paquet'].get('style', {}).get('salete'))


def empreinte_tex(doc, binaire, t): o, n = t['o']; return (t['l'], t['h'], t['c'], t.get('plans', 0), bytes(binaire[o:o + n]))


def _atlas_d_ici(doc, binaire, t):
    """T1312 : le lieu d'ici est sali, pas le voisin : son atlas des façades n'est plus le même octet pour octet et l'annexe le portait en entier (11 Mio pour `havre`).
    Rend le nom de celui d'ici quand il est bien le même dessin une fois sali (2 sur 255 en moyenne, 1 % des points à plus de 40), sinon rien. L'atlas coupé (`atlas_serre`) n'a pas la même taille."""
    ici = next((e for e in doc['tex'] if e['nom'] == 'facade'), None); masque = next((e for e in doc['tex'] if e['nom'] == 'facade-m'), None)
    if not ici or not masque or (t['l'], t['h'], t['c']) != (ici['l'], ici['h'], ici['c']): return None
    lu = lambda e: bytes(binaire[e['o'][0]:e['o'][0] + e['o'][1]]); m = np.frombuffer(lu(masque), np.uint8)
    if masque.get('plans'): m = m.reshape(masque['c'], -1).T.reshape(-1)
    s = dict(t, data=bytes(t['data'])); SA.facades([s, dict(masque, data=m.tobytes())], MA); e = np.abs(VS._image(s, s['data']) - VS._image(ici, lu(ici))).mean(2)
    print('atlas du voisin, sali : écart %.2f en moyenne, %.2f %% des points à plus de 40' % (e.mean(), 100 * (e > 40).mean())); return ici['nom'] if e.mean() < 2 and (e > 40).mean() < 0.01 else None


def _atlas_coupe(doc, binaire, t, vide):
    """T1340 : le voisin est sali comme le lieu d'ici, mais son atlas est coupé (`atlas_serre`) et souvent réduit (`demi`). Rend le nom de celui d'ici quand, coupé aux mêmes rangs
    et mis à la même taille, c'est le même dessin : ses murs relus (`rendre`) y tombent juste, plus nets, et l'annexe n'en porte pas. Sinon rien : `serrer` recoupe alors leurs coordonnées."""
    ici = next((e for e in doc['tex'] if e['nom'] == 'facade'), None)
    if not ici or ici['h'] != AS.H: return None
    o, n = ici['o']; m = VS._image(ici, bytes(binaire[o:o + n])); m = np.concatenate([m[:vide[0]], m[vide[1]:]]); k = m.shape[0] // t['h']
    if m.shape[:2] != (t['h'] * k, t['l'] * k): return None
    e = np.abs(m.reshape(t['h'], k, t['l'], k, -1).mean((1, 3)) - VS._image(t, bytes(t['data']))).mean(2)
    print('atlas coupé du voisin : écart %.2f en moyenne, %.2f %% des points à plus de 40' % (e.mean(), 100 * (e > 40).mean())); return ici['nom'] if e.mean() < 4 and (e > 40).mean() < 0.01 else None


def annexe(nom, fiche, F, a, principal):
    doc, binaire = principal; k = cle(a); q = _Porte(*passage(nom, a, F)); pre = 'loin-' + k
    enfant = F[a['voisin']]['catalogue'].get('parent') == nom or any(l['avec'] == nom for l in F[a['voisin']]['catalogue'].get('liens', []))
    mailles, textures, mats = [], [], []
    if a.get('atlas_ici'):                                                        # T1299 : les façades du voisin lues dans l'atlas d'ici, déjà en mémoire (`voisin._atlas_ici`)
        for t in doc['tex']:
            if t['nom'] in ('facade', 'facade-m'): o, n = t['o']; b = bytes(binaire[o:o + n]); textures.append({**{k_: v for k_, v in t.items() if k_ != 'o'}, 'data': np.frombuffer(b, 'u1').reshape(t['c'], -1).T.tobytes() if t.get('plans') else b})
    if 'zone' in a:
        VS.raccorder(_Lieu(nom, fiche), mailles, textures, mats, a['voisin'], q, pre, 1 if enfant else -1, {**a, 'sans_bout': nom + ('-' + a['porte'] if a.get('porte') else '')})
        for e in mailles:                                                         # T606 : le sol lointain ne couvre que ce que le sol d'ici lui laisse (`contours`)
            if e['nom'] != pre + '-sol' or a.get('contours') is None: continue
            A = {n: np.array(v, 'f4').reshape(-1, e['m'].attrs[n]) for n, v in e['m'].a.items()}; reste, pris = np.array(e['m'].idx, int).reshape(-1, 3), []
            for poly in a['contours']: A, g, reste = couper_contour(A, reste, poly); pris.append(g)
            e['m'].a = {n: v.reshape(-1).tolist() for n, v in A.items()}; e['m'].idx = np.concatenate(pris).reshape(-1).tolist() if pris else []
        mailles = [e for e in mailles if e['nom'][len(pre) + 1:] not in a.get('sans', [])]           # pièces laissées pour tenir les appels et les triangles
    if 'bande' in a: m_, t_, n_, _ = BA.poser(a['voisin'], k, a['bande']); mailles += m_; textures += t_; mats += n_      # T714 : ses rez-de-chaussée peints devant le bout fermé
    P = ReliefRenvoi(Ombres(), (1, 1, 1), RENVOI, 0.4)
    if 'barriere' in a: RA.barriere(Repere(P, q.x, q.y, q.a + math.radians(a['barriere'][3] if len(a['barriere']) > 3 else 0.0)), *a['barriere'][:3])        # un quatrième nombre la tourne (degrés) : porte en biais, barrière le long du mur
    for xa, ya, xb, yb in a.get('barrieres', []): RA.barriere(Repere(P, xa, ya, math.atan2(yb - ya, xb - xa)), 0.0, math.hypot(xb - xa, yb - ya), 0.0)     # T606 : l'aire du voisin entre par un coin
    mailles.append(dict(nom='porte-' + k, mat='vcFlat', m=P))
    mailles = [e for e in mailles if e['m'].tri()]
    for e in mailles:                                                             # mêmes paliers qu'un paquet : il se comprime d'autant mieux
        e['plans'] = 1; f = e['mat'] in ('z-ajoure', 'z-feuilles'); pas = {'position': 64 if f else 512, 'normal': 128, 'uv': 2048 if f else 8192, 'color': 64 if f else 256}
        for n, v in e['m'].a.items():
            if n in pas and not e['nom'].endswith('-sol'): e['m'].a[n] = (np.round(np.asarray(v) * pas[n]) / pas[n]).tolist()
    # textures partagées par leur contenu avec le paquet principal : l'annexe les nomme comme lui et ne les porte pas
    la = {empreinte_tex(doc, binaire, t): t['nom'] for t in doc['tex']}; nom_de, gardees = {}, []
    vide, tex = VS.Paquet(a['voisin']).vide, {t['nom']: t for t in textures}
    if vide and 'facade' in tex:                                                  # T1340 : les murs relus visent l'atlas entier, celui du voisin est coupé : ils lisaient un autre étage
        ici = _atlas_coupe(doc, binaire, tex['facade'], vide)
        if ici: nom_de |= {n: n for n in ('facade', 'facade-m') if n in tex}; textures = [t for t in textures if t['nom'] not in nom_de]
        else: AS.serrer(mailles, [], vide)
    for t in textures:
        data = b''.join(t['data'][i::t['c']] for i in range(t['c'])) if t.get('plans') else bytes(t['data'])
        deja = la.get((t['l'], t['h'], t['c'], t.get('plans', 0), data))
        if not deja and t['nom'] == 'facade' and VS.Paquet.sale_ici and not VS.Paquet(a['voisin']).sale: deja = _atlas_d_ici(doc, binaire, t)
        if deja: nom_de[t['nom']] = deja
        else: gardees.append(t)
    mats = [{**m, 'tex': {u: nom_de.get(v, v) for u, v in m['tex'].items()}} for m in mats if any(e['mat'] == m['nom'] for e in mailles)]
    utiles = {v for m in mats for v in m['tex'].values()}; gardees = [t for t in gardees if t['nom'] in utiles]
    portees = {t['nom'] for t in gardees}                                         # T1312 : un matériau pareil à celui du lieu, mais dont l'annexe porte l'atlas, n'est pas le même : sans lui ses murs lisaient l'atlas d'ici, coupé (B1733)
    mats = [m for m in mats if m not in doc['mats'] or portees & set(m['tex'].values())]
    zone = '%s-%s' % (nom, k)
    b64, _ = Z.paquet(zone, a['version'], {'aire': [], 'solides': [], 'trottoirs': []}, {'gens': [], 'garees': [], 'mobilier': []}, mailles, gardees, mats)
    dest = os.path.join(fiches.SORTIE, '%s-v%d.txt' % (zone, a['version'])); fiches.ecrire(dest, b64)
    gpu = sum(t['l'] * t['h'] * (t['c'] or 4) * 4 / 3 for t in gardees)
    print('%s : %d octets, textures %.2f Mio (%d partagées), %d triangles : %s' % (os.path.basename(dest), len(b64), gpu / 1048576, len(nom_de), sum(e['m'].tri() for e in mailles), ', '.join('%s %d' % (e['nom'], e['m'].tri()) for e in mailles)))
    return len(b64), gpu


def construire(nom):
    F = fiches.fiches(); fiche = F[nom]; chemin = os.path.join(fiches.SORTIE, fiches.nom_paquet(nom, fiche))
    if not os.path.exists(chemin):                                                # nouvelle version : découpe du dernier paquet construit
        v = next((v for v in range(fiche['paquet']['version'] - 1, 0, -1) if os.path.exists(os.path.join(fiches.SORTIE, '%s-v%d.txt' % (nom, v)))), None)
        if v is None: raise SystemExit('%s : paquet principal absent, le construire d\'abord' % nom)
        os.rename(os.path.join(fiches.SORTIE, '%s-v%d.txt' % (nom, v)), chemin)
    if lire(chemin)[0].get('simple'):                                              # T758 : `--annexes` redécoupe le lieu d'avant ses photos ; elles sont reposées ensuite
        import avant_photos; doc, b = avant_photos.lire(nom, chemin); ecrire(json.loads(json.dumps(doc)), b, {}, chemin)
    principal = decouper(nom, fiche, F, chemin)
    totaux = [annexe(nom, fiche, F, a, principal) for a in fiche['paquet']['annexes']]
    fiches.empreinte(nom, fiche)
    octets, gpu = sum(o for o, _ in totaux), sum(g for _, g in totaux)
    if octets > OCTETS or gpu > TEXTURES: raise SystemExit('%s : annexes AU-DESSUS DU PLAFOND (%d octets sur %d, %.2f Mio sur 4)' % (nom, octets, OCTETS, gpu / 1048576))


if __name__ == '__main__':
    construire(sys.argv[1])
