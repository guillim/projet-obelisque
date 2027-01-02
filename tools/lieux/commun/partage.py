"""Un lieu en biais coupé en deux par le travers (T559, docs/lieux/opera.md), comme `zones_madeleine.py` pour la rue Royale. Le brouillon bâtit la
rue entière, un seul soleil et un seul tirage ; `construire` en rend l'un ou l'autre bout, coupé à la porte, plus ce qu'on voit de l'autre quand il
n'est pas chargé : les mêmes triangles et la même feuille de sol, donc rien ne change de forme ni de teinte quand la porte s'ouvre.

Fiche du lieu entier : `style.partage` { `enfant`, `y` : la porte, `murs` [x, y] : les murs à gauche de x sont coupés à cet y (la limite de deux
immeubles) }. Fiche de l'enfant : `constructeur` "partage", `releve_de`. Bâtir les deux à tout changement de l'un."""
import copy, io, json, math, os

import numpy as np
from PIL import Image

import atlas_magasins as AM
import fiches as F
import limite as LM
import raccord as RA
from brouillon import DONNEES, Brouillon
from facades import RENVOI
from repere import Repere, RepereLieu
from voisin import joindre
from zones_madeleine import dallage, morceau, vus
from zones_outils import KERB_H, Maille, ReliefRenvoi, lin, trancher, webp

RECOUVRE, PRES, PIXELS = 3.0, 34.0, 14                                            # recouvrement des aires ; troncs du voisin en vraies copies ; plus petit triangle gardé, toutes vues comprises
VIDE = ((1496, 1576), (1272, 1396), (1168, 1200))                                                               # rangs de l'atlas des façades (2048, du pied vers le haut) qu'aucune façade de l'enfant ne lit ; T1270 : 1207 à 1264, le pied éclaboussé, est lu
AU_SOL = ('z-sol', 'z-bordure', 'z-peinture')
# les tons à moins d'un appel : une ombre portée passe au ton des murs dos au soleil (T455)
TONS = {'z-mur-ombre': 'z-mur-dos', 'z-mur-b': 'z-mur', 'z-mur-ombre-b': 'z-mur-dos', 'z-mur-dos-b': 'z-mur-dos', 'z-magasin-ombre': 'z-magasin'}

CUITS = {'z-mur-opera': ('opera', 1.0), 'z-est-ombre': ('est', 1.35), 'z-est-vitrines': ('est', 0.84), 'z-est-soleil': ('est', 1.35)}      # T569 : vues de l'autre bout, ces pièces n'ont plus de texture ; éclat de leur matériau
PIERRE = {'vcFlatP': 'vcFlat'}                                                    # le même matériau dans un lieu, sans la photo de la place


class Entier(Brouillon):
    """La rue entière ; son aire est écrite, coupée, par `construire`."""
    def catalogue(self, aire): pass


def vues(porte, x, sens):
    """D'où l'on regarde l'autre bout, `sens` 1 vers l'est : (x, y, z, cap en degrés, 90 vers l'est)."""
    r = []
    for d, z, X, C in ((1.5, 3.4, (-13, 0, 13), (-35, 0, 35)), (6, 2.4, (-13, -5, 5, 13), (-40, 0, 40)), (18, 2.4, (-13, -4, 4, 13), (-12, 12)), (40, 2.6, (-13, 0, 13), (0,)), (75, 2.6, (-13, -4, 4, 13), (0,)), (120, 2.6, (-13, 0, 13), (0,)), (170, 2.8, (-12, 0, 12), (0,)), (230, 3.0, (0,), (0,))):
        r += [(x + a, porte - sens * d, z, 90 * sens + c) for a in X for c in C]
    return r


def entiere(entier):
    """La fiche de la rue entière : celle du parent, plus ce que l'enfant dit de son bout (T569 : `volumes`, `commerces_est`), pour que chacun garde ses listes."""
    f = copy.deepcopy(F.fiches()[entier]); st = f['paquet']['style']; e = F.fiches()[st['partage']['enfant']]['paquet']['style']
    for k in ('volumes', 'commerces_est', 'voisin', 'fronts_au_voisin', 'aire', 'sans_fermeture', 'bornes', 'bornes_plus', 'ilots', 'kiosques_releve'):      # T625, T651 : et le bras d'aire, la vue et la porte de son propre enfant ; T710 : ses bornes au pied des pans coupés
        if k in e: st[k] = [*st.get(k, []), *e[k]]
    return f


def percer(m, x0, y0, x1, y1):
    """T652 : ôte du maillage (repère du dessin) les triangles contenus dans ce rectangle, sauf ceux posés au sol (le mur de fond des façades est du matériau du sol)."""
    p = np.asarray(m.a['position'], float).reshape(-1, 3); t = np.asarray(m.idx, int).reshape(-1, 3); d = (p[:, 0] > x0) & (p[:, 0] < x1) & (-p[:, 2] > y0) & (-p[:, 2] < y1); t = t[~(d[t].all(1) & (p[:, 1][t].max(1) > 0.5))]
    s, inv = np.unique(t, return_inverse=True); m.idx = [int(i) for i in inv.reshape(-1)]; m.a = {k: np.asarray(v, float).reshape(len(p), -1)[s].reshape(-1).tolist() for k, v in m.a.items()}


def construire(nom, fiche):
    entier = fiche['paquet'].get('releve_de', nom); f = entiere(entier)
    # T729 : la borne de l'enfant ne va que dans son paquet ; le parent est rendu sans elle
    # T1270 : l'immeuble de la porte est dans les deux paquets, l'un sali et l'autre non le dessineraient de deux teintes
    e = F.fiches()[f['paquet']['style']['partage']['enfant']]['paquet']['style']
    if bool(e.get('salete')) != bool(f['paquet']['style'].get('salete')): raise SystemExit('`style.salete` : la même valeur dans les deux fiches de la rue')
    if nom == entier: f['paquet']['style']['bornes'] = F.fiches()[entier]['paquet']['style'].get('bornes', [])
    B = Entier(entier, f, json.load(open(os.path.join(DONNEES, entier + '.json'), encoding='utf-8')))
    sim, vie, mailles, textures, mats, comptes, copies = B.rendre()
    p = f['paquet']['style']['partage']; ici = 0 if nom == entier else 1; Y = p['y']; rl = B.rl
    retour = RepereLieu(*rl.lieu(0, 0), 90.0 - math.degrees(rl.a)); poses = np.array(next(c for c in copies if c['nom'] == 'platanes')['poses'], float).reshape(-1, 5)
    A = np.array([(*rl.lieu(q[0], -q[2]), q[4]) for q in poses]); parts = ([], [])
    for e in mailles:
        if e.get('modele') and not e['nom'].startswith('du-voisin-'): continue
        m = e['m']; retour.maille(m)
        # T652 : la façade qui ferme le bord du cadre là où la rue de l'enfant continue ; ôtée après coup, sol et ombres restent les mêmes à l'octet dans les deux lieux
        # T960 : jamais dans les murs cuits d'une vue lointaine (`loin-*`, vcFlat) : le rectangle qui ferme la rue La Fayette ouvrait 20 m de façade dans l'image de
        # cette même rue. Le sol de la vue (`sol_ici`) reste percé : il porte le mur de fond de la façade ôtée, 6,5 m de haut en travers de la rue
        if ici == 1 and not (e['nom'].startswith('loin-') and e['mat'] == 'vcFlat'):
            for r in fiche['paquet']['style'].get('sans_fermeture', []): percer(m, *r)
        if e.get('modele'):                                                        # T570 : les commerces en plat, pour les lieux d'à côté ; l'enfant les voit ainsi au loin
            parts[0].append(e if ici == 0 else {**e, 'modele': False}); continue
        if e['nom'] == entier + '-platanes':                                       # un houppier reste d'un seul tenant, avec son arbre
            c = np.array(m.a['position']).reshape(-1, 3)[np.array(m.idx).reshape(-1, 3)].mean(1); q = np.concatenate([((c[k:k + 512, 0, None] - A[None, :, 0]) ** 2 + (-c[k:k + 512, 2, None] - A[None, :, 1]) ** 2).argmin(1) for k in range(0, len(c), 512)]); g = A[q, 1] < Y; d = (morceau(m, g), morceau(m, ~g))
        elif e['mat'].startswith(AU_SOL) or not e['nom'].startswith(entier): d = trancher(m, 'y', Y)
        else:
            d = (Maille(m.attrs, m.fixes), Maille(m.attrs, m.fixes)); xm, ym = p['murs']
            for lot, y in zip(trancher(m, 'x', xm), (ym, Y)):
                for a, b in zip(d, trancher(lot, 'y', y)): joindre(a, b)
                # l'immeuble du nord, tout au parent, est aussi dans l'enfant là où l'on passe à son pied : mêmes faces, mêmes teintes, rien ne se voit quand les deux sont là ; ses commerces y ont leur relief, et du plat pour leurs images, qui voudraient leur feuille (T570)
                if y > Y and not e['nom'].endswith(('-boutiques-ombre', '-boutiques-verre')): joindre(d[1], trancher(trancher(lot, 'y', Y - RECOUVRE)[1], 'y', y)[0])
        for k in (0, 1):
            if d[k].tri(): parts[k].append(dict(e, m=d[k]))
    moi, lui = parts[ici], parts[1 - ici]; pre = 'loin-' + p['enfant'] if ici == 0 else 'repli'
    moi = fusionner(moi, entier, nom, bool(fiche['paquet']['style'].get('relief_a_part'))); far = lointain(B, moi, lui, pre, Y, 1 - 2 * ici, A, textures, mats)
    pans = F.fiches()[p['enfant']]['paquet']['style'].get('aire_pans') if ici else None      # T710 : l'aire de l'enfant écrite boîte à boîte, avec les pans coupés des raccords de largeur : le parent garde la sienne
    aire = [q for q in ([a, *((b, min(e, Y)) if ici == 0 else (max(b, Y - RECOUVRE), e)), c, *t] for a, b, c, e, *t in pans or B.aire) if q[2] - q[1] > 1.0]
    aire = [rl.boite([(a + c) / 2, (b + e) / 2, (c - a) / 2, (e - b) / 2, *t]) for a, b, e, c, *t in aire]
    V = lambda x, y: rl.lieu(x, y)[1]; J = lambda q: [[round(v, 2) for v in rl.jeu(*c)] for c in q]
    def etendue(s):
        x, y = rl.lieu(s['x'], s['y'])
        if 'r' in s: return y - s['r'], y + s['r']
        a = math.atan2(s.get('sa', 0.0), s.get('ca', 1.0)) - rl.a; d = abs(s['hw'] * math.sin(a)) + abs(s['hh'] * math.cos(a)); return y - d, y + d
    solides = [s for s in sim['solides'] if (etendue(s)[0] < Y if ici == 0 else etendue(s)[1] > Y - RECOUVRE)]
    trottoirs = [J(q) for q in (dallage([rl.lieu(*c) for c in t], Y if ici == 0 else Y - RECOUVRE, 1 if ici else -1) for t in sim['trottoirs']) if q]
    vie = {**vie, **{k: [m for m in vie[k] if (V(*m[i:i + 2]) < Y) == (ici == 0)] for k, i in (('garees', 0), ('mobilier', 1), ('velos', 0))}}
    k = next(e for e in moi if e['mat'] == 'z-feuilles'); [joindre(k['m'], e['m']) for e in far if e['mat'] == 'z-feuilles']; far = [e for e in far if e['mat'] != 'z-feuilles']
    tout = moi + far; textures, mats = matieres(tout, textures, mats, ici, bool(f['paquet']['style'].get('salete')))
    # T651 : le sel du lieu enfant est le sien (`style.sel` de sa fiche), pas celui du lieu entier : on le change quand le base64 de son paquet écrit par hasard un nom refusé
    if ici and 'sel' in F.fiches()[nom]['paquet']['style']: mats[0]['sel'] = F.fiches()[nom]['paquet']['style']['sel']
    for e in tout: rl.maille(e['m'])
    q = f['catalogue'] if ici == 0 else F.fiches()[nom]['catalogue']; P = ReliefRenvoi(B.O, (1, 1, 1), RENVOI, 0.4); C = F.fiches()[p['enfant']]['catalogue']; cap = math.atan2(C['ny'], C['nx']) - math.pi / 2; x0, x1 = p['barriere']; d = 0.45 if ici == 0 else -RECOUVRE - 0.45
    RA.barriere(Repere(P, C['x'] + C['nx'] * d, C['y'] + C['ny'] * d, cap), x0, x1, 0.0); tout.append(dict(nom='porte-' + p['enfant'] if ici == 0 else 'porte', mat='vcFlat', m=P))
    for e in tout:
        e['plans'] = 1; v = np.asarray(e['m'].a['position']); e['m'].a['position'] = (np.round(v * 1024) / 1024).tolist()
    d = (A[:, 1] - Y) * (1 if ici else -1); copies = [dict(c, poses=poses[d > -PRES].reshape(-1).tolist()) if c['nom'] == 'platanes' else c for c in copies]
    L = F.fiches()[nom]['paquet']['style'].get('limite') if ici else None
    if L:                                                                         # T625 : la porte de l'enfant de ce bout, sa barrière, et ce qui est chez lui rangé dans `loin-<enfant>-*`
        g = F.fiches()[L['enfant']]['catalogue']; P = ReliefRenvoi(B.O, (1, 1, 1), RENVOI, 0.4)
        RA.barriere(Repere(P, g['x'] + g['nx'] * 0.45, g['y'] + g['ny'] * 0.45, math.atan2(g['ny'], g['nx']) - math.pi / 2), *L['barriere'], 0.0); tout.append(dict(nom='porte-' + L['enfant'], mat='vcFlat', m=P, plans=1))
        tout = LM.partager(L, tout, copies, solides, lambda: ReliefRenvoi(B.O, (1, 1, 1), RENVOI, 0.4), troncs=poses)
        for e in tout: e['plans'] = 1
    ff = os.path.join(F.LIEUX, nom, 'fiche.json'); j = json.load(open(ff, encoding='utf-8')); j['catalogue']['aire'] = aire; F.ecrire(ff, json.dumps(j, ensure_ascii=False, indent=2) + '\n')
    return {'aire': aire, 'solides': solides, 'trottoirs': trottoirs}, vie, tout + [e for e in mailles if e.get('modele') and not e['nom'].startswith('du-voisin-')], textures, mats, {**comptes, 'solides': len(solides), 'arbres': int((d > 0).sum())}, copies


def fusionner(lots, entier, nom, relief=False):
    """Les maillages de ce bout. Les feuilles vues au loin sont versées avec celles d'ici, pour de bon : le lieu voisin ouvert dessine les mêmes triangles à la même
    place, avec la même image, et rien ne change ; un appel de moins à chaque porte. Un seul lot par matière bâtie (le bout est court : les blocs de T282 ne servent plus), un nom à lui.
    `relief` (`style.relief_a_part`, T1483) : le relief des devantures garde son maillage, `<nom>-boutiques-relief` : versé dans les volumes, la pose automatique ne le reconnaissait pas et fermait des bouts déjà fermés. Un appel de plus."""
    r, par = [], {}
    for e in lots:
        if e['nom'] == 'loin-augustin-feuilles': joindre(par['z-feuilles']['m'], e['m']); continue
        if not e['nom'].startswith(entier + '-'): r.append(e); continue
        if e['mat'].startswith(AU_SOL) or relief and e['nom'].endswith('-boutiques-relief'): r.append(dict(e, nom=nom + e['nom'][len(entier):])); continue
        k = PIERRE.get(e['mat'], e['mat'])
        if k in par: joindre(par[k]['m'], e['m'])
        else: par[k] = dict(e, mat=k, nom=nom + ('-volumes' if k == 'vcFlat' else e['nom'][len(entier):].rstrip('123'))); r.append(par[k])
    return r


def lointain(B, moi, lui, pre, Y, sens, A, textures, mats):
    """Les maillages `pre-*` : ce qu'on voit de l'autre bout (`lui`) depuis ici, `moi` cachant le reste. Le sol, sa tranche de trottoir et les passages peints en sont."""
    bati = [e for e in lui if not e['mat'].startswith(('z-sol', 'z-bordure', 'z-peinture', 'z-loin', 'z-repli')) and e['mat'] != 'z-vitrine' and not e['nom'].startswith('porte') and '-boutiques-' not in e['nom']]; x = 0.0
    gardes = vus([e['m'] for e in moi if not e['mat'].startswith(('z-sol', 'z-bordure', 'z-peinture', 'z-loin', 'z-repli', 'z-feuilles', 'z-vitrine')) and not e['nom'].startswith('porte')], [e['m'] for e in bati], vues(Y, x, sens), [PIXELS] * len(bati))
    V, L = ReliefRenvoi(B.O, (1, 1, 1), RENVOI, 0.4), {}
    for e, g in zip(bati, gardes):
        k = TONS.get(e['mat'], e['mat'])
        if k == 'z-magasin-soleil' and g.sum() < 60: k = 'z-magasin'
        if k in CUITS: cuire(V, morceau(e['m'], g), textures, *CUITS[k])
        elif g.any(): joindre(V if k in ('vcFlat', 'vcFlatP') else L.setdefault(k, Maille(e['m'].attrs)), morceau(e['m'], g), 'ombre' in e['mat'] and k != e['mat'] and L[k].n() > 0)
    for a, b, ech in A:
        if (b - Y) * sens > PRES: V.prisme(a, b, 0.24 * ech, 0.16 * ech, 0, 5.6 * ech, 4, (158, 150, 130))
    for a, b, demi, raye in B.traits:                                            # les bandes des passages : sans elles, ils n'apparaissent qu'à l'ouverture
        if not raye or ((a[1] + b[1]) / 2 - Y) * sens <= 0: continue
        l = math.dist(a, b); u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = int(l + 0.5); s0 = (l - n + 0.5) / 2; P = lambda s, t: (a[0] + u[0] * s - u[1] * t, a[1] + u[1] * s + u[0] * t, 0.03)
        for i in range(n): V.plan([P(s0 + i, -demi), P(s0 + i + 0.5, -demi), P(s0 + i + 0.5, demi), P(s0 + i, demi)], (214, 212, 204), (0, 0, 1))
    S = Maille({'position': 3, 'normal': 3, 'uv': 2}); [joindre(S, e['m']) for e in lui if e['mat'] == 'z-sol' and e['nom'].endswith('-sol')]
    def poser(P, N):                                                             # une face de plus dans le sol, lue dans la feuille à l'endroit où elle est
        B.Fe.cote = int(sum(q[1] for q in P) / len(P) >= B.Fe.pli); n = S.n(); S.idx += [n, n + 1, n + 2]
        for q, k in zip(P, N): S.a['position'] += [q[0], q[2], -q[1]]; S.a['normal'] += k; S.a['uv'] += B.Fe.uv(q[0], q[1])
        B.Fe.cote = None
    for e in lui:
        if not e['mat'].startswith('z-bordure'): continue
        p, n = np.array(e['m'].a['position']).reshape(-1, 3), np.array(e['m'].a['normal']).reshape(-1, 3)
        for t in np.array(e['m'].idx).reshape(-1, 3): poser([(p[i][0], -p[i][2], p[i][1]) for i in t], [n[i].tolist() for i in t])
    if sens < 0:                                                                 # au-delà du carrefour, la chaussée des rues d'après, sous les façades du fond
        uv = B.Fe.uv(3.0, 60.0); S.face([(-60, -500, -0.15), (60, -500, -0.15), (60, -60, -0.15), (-60, -60, -0.15)], (0, 0, 1), uv=[uv] * 4)
    return [dict(nom=pre + '-sol', mat='z-sol', m=S, ombre=1), dict(nom=pre + '-volumes', mat='vcFlat', m=V)] + [dict(nom=pre + k[1:], mat=k, m=m) for k, m in L.items() if m.tri()]


def cuire(V, m, textures, feuille, gain):
    """Une pièce lointaine sans sa texture : chaque triangle à la teinte moyenne de ce qu'il en montrait. Pour l'aile de l'Opéra, à 110 m et plus : un appel et 1,8 Mio de moins."""
    if not m.tri(): return
    im = np.asarray(Image.open(io.BytesIO(next(t for t in textures if t['nom'] == feuille)['data'])).convert('RGB'), float) / 255; im = np.where(im <= 0.04045, im / 12.92, ((im + 0.055) / 1.055) ** 2.4); H, W, _ = im.shape
    p, uv, n = (np.array(m.a[k]).reshape(-1, c) for k, c in (('position', 3), ('uv', 2), ('normal', 3))); K = [np.array(q) for q in ((0.8, 0.1, 0.1), (0.1, 0.8, 0.1), (0.1, 0.1, 0.8), (0.34, 0.33, 0.33), (0.45, 0.45, 0.1), (0.1, 0.45, 0.45), (0.45, 0.1, 0.45))]
    for t in np.array(m.idx).reshape(-1, 3):
        c = np.mean([im[int(np.clip(q[1] * H, 0, H - 1)), int(np.clip(q[0] * W, 0, W - 1))] for q in (k @ uv[t] for k in K)], 0); V.plan([(a, -b, z) for a, z, b in p[t]], (c * gain).tolist(), (n[t[0]][0], -n[t[0]][2], n[t[0]][1]))


def matieres(tout, textures, mats, resserrer, salete=False):
    """Les textures et matériaux que ces maillages emploient ; `resserrer` : l'atlas des grands magasins réduit aux carreaux d'ici, ceux de la vue lointaine à moitié."""
    if resserrer: textures = facade(tout, magasins(tout, textures, salete), VIDE)
    m = [k for k in mats if any(e['mat'] == k['nom'] for e in tout) or k['nom'] in ('z-sol', 'z-platane')]; la = {t for k in m for t in k['tex'].values()}
    if resserrer:      # T1270 : la nappe des vitrines vient de deux constructeurs, la même image ; une seule paie les 72 rangs de pied de mur rendus à l'atlas (0,33 Mio)
        vus_ = {}; textures = [t for t in textures if vus_.setdefault(t['nom'], t) is t or t['data'] != vus_[t['nom']]['data']]; m = list({json.dumps(k, sort_keys=True): k for k in m}.values())
    return [t for t in textures if t['nom'] in la], m


def facade(tout, textures, vides, H=2048):
    """L'atlas des façades sans les rangs `vides` [(du pied, au haut)], du plus haut au plus bas (1,6 Mio)."""
    for a, b in vides:
        for e in tout:
            if not e['mat'].startswith('z-mur') or e['mat'] == 'z-mur-opera': continue
            uv = np.array(e['m'].a['uv'], float).reshape(-1, 2); v = uv[:, 1] * H; T = v[np.array(e['m'].idx).reshape(-1, 3)]; assert ((T.max(1) < a - 4) | (T.min(1) > b + 4)).all(), e['nom']
            uv[:, 1] = np.where(v > b, v - (b - a), v) / (H - b + a); e['m'].a['uv'] = uv.reshape(-1).tolist()
        def couper(t):
            k = H // t['h']; n = lambda v: np.concatenate([v[:a // k], v[b // k:]])
            if t['c']: return dict(t, h=t['h'] - (b - a) // k, data=n(np.frombuffer(bytes(t['data']), np.uint8).reshape(t['h'], t['l'], t['c'])).tobytes())
            return dict(t, h=t['h'] - (b - a) // k, data=n(t['data'] if isinstance(t['data'], np.ndarray) else np.asarray(Image.open(io.BytesIO(t['data'])).convert('RGB'))))
        textures = [couper(t) if t['nom'] in ('facade', 'facade-m') else t for t in textures]; H -= b - a
    # T1270 : 86, la qualité de l'atlas relu ; à 90 il pesait 33 ko de plus et s'en écartait davantage (1,72 niveau contre 1,57)
    return [dict(t, data=webp(np.ascontiguousarray(t['data']), 86)) if t['nom'] == 'facade' else t for t in textures]


def magasins(tout, textures, salete):
    """L'atlas des grands magasins, repeint et réduit aux carreaux d'ici ; `salete` (T1270) : sali comme celui du parent."""
    C = {n: q for n, q in AM.CARREAUX.items()}; noms = list(C); R = np.array([(q[0], AM.H - q[1] - q[3], q[0] + q[2], AM.H - q[1]) for q in C.values()], float); lots = [e for e in tout if e['mat'].startswith('z-magasin')]; pris = {}
    qui = []
    for e in lots:
        uv = np.array(e['m'].a['uv']).reshape(-1, 2) * (AM.W, AM.H); c = uv[np.array(e['m'].idx).reshape(-1, 3)].mean(1); d = np.maximum(np.maximum(R[None, :, 0] - c[:, None, 0], c[:, None, 0] - R[None, :, 2]), np.maximum(R[None, :, 1] - c[:, None, 1], c[:, None, 1] - R[None, :, 3])); k = d.argmin(1); assert d.min(1).max() < 1.0
        qui.append(k); [pris.__setitem__(noms[i], pris.get(noms[i], True) and e['nom'].startswith('repli')) for i in set(k.tolist())]
    T = {n: (C[n][2] // (2 if loin else 1), C[n][3] // (2 if loin else 1)) for n, loin in pris.items()}; h = next(h for h in range(256, AM.H + 1, 16) if tient(T, h)); N = AM.ranger(T, AM.W, h); a, m = AM.atlas(salete); a, m = np.asarray(a)[::-1], np.repeat(np.repeat(np.asarray(m)[::-1], 4, 0), 4, 1); A, M = np.zeros((h, AM.W, 3), np.uint8), np.zeros((h, AM.W, 4), np.uint8); M[..., 1] = 235; M[..., 3] = 255; A[:] = a.reshape(-1, 3).mean(0)
    for n, (x, y, l, k, *_) in N.items():
        u, v, L, K = C[n][:4]; g = AM.MARGE.get(n, 0); f = L // l
        for S, D in ((a, A), (m, M)):
            q = S[v:v + k * f, u:u + l * f].astype(float).reshape(k, f, l, f, -1).mean((1, 3)).round().astype(np.uint8); D[y - g:y + k + g, x - g:x + l + g] = np.pad(q, ((g, g), (g, g), (0, 0)), 'edge')
    for e, k in zip(lots, qui):                                                  # un sommet partagé par deux carreaux ne l'est plus
        o = e['m']; idx = np.array(o.idx); par = np.repeat(k, 3); cle = idx.astype(np.int64) * len(noms) + par; _, s, inv = np.unique(cle, return_index=True, return_inverse=True); src = idx[s]; q = [noms[i] for i in par[s]]; uv = np.array(o.a['uv']).reshape(-1, 2)[src] * (AM.W, AM.H)
        o.a = {c: np.asarray(v, float).reshape(-1, o.attrs[c])[src].reshape(-1).tolist() for c, v in o.a.items()}; o.idx = [int(i) for i in inv.reshape(-1)]
        W = [((N[n][0] + (u - C[n][0]) * N[n][2] / C[n][2]) / AM.W, 1 - (N[n][1] + (AM.H - v - C[n][1]) * N[n][3] / C[n][3]) / h) for n, (u, v) in zip(q, uv)]; o.a['uv'] = [c for w in W for c in w]
    r = []
    for t in textures:
        if t['nom'] == 'magasins': t = dict(t, h=h, data=webp(np.ascontiguousarray(A[::-1]), 80))
        elif t['nom'] == 'magasins-m': q = M[::-1].astype(float).reshape(h // 4, 4, AM.W // 4, 4, 4).mean((1, 3)).round().astype(np.uint8); t = dict(t, h=h // 4, data=q.tobytes())
        r.append(t)
    return r


def tient(T, h):
    try: AM.ranger(T, AM.W, h); return True
    except ValueError: return False
