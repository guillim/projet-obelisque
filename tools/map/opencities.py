#!/usr/bin/env python3
"""Hauteurs d'égout et commerces d'OpenCities pour le relevé d'un lieu neuf (T633, docs/lieux/opencities.md).

On ne prend que deux tableaux de leur carte de Paris, jamais leur ville, leurs façades ni leurs modèles :
- `scene.json` : `buildings` = [identifiant OSM, haut, x, y, x, y…] ; `parts` = [haut, bas, toit, montée, tour, aspect, mur,
  couleur du toit, groupe, identifiant OSM ou 0, x, y…]. Hauteurs et cotes en DEMI-mètres, est et nord depuis `CENTRE`.
  Le haut d'une section à toit compte une montée de comble estimée : égout = (haut - montée) / 2.
- `street.json` : `shops` = { id, name, kind, at [lat, lon], address, hours, checked }.

Les hauteurs viennent de la BD TOPO de l'IGN (hauteur à la gouttière). Rien de téléchargé n'est versionné : tout va dans le
dossier du relevé, hors dépôt. Les vrais noms des commerces ne sortent que dans `<lieu>-commerces.md` de ce dossier, pour le
tableau de `docs/details-<lieu>.md` (docs/lieux/enseignes.md) : jamais dans le relevé, le code, la fiche ni un paquet.

Données : OpenCities (opencities.dev), © les contributeurs d'OpenStreetMap, licence ODbL ; hauteurs : IGN, BD TOPO, Licence Ouverte 2.0.
"""
import json, math, os, urllib.request

# version figée : un lieu se reconstruit à l'identique tant que cette ligne ne change pas
COMMIT = '13e46f744c3fdb38fab3d25cb6a2d7aa247d0710'
SOURCE = 'https://raw.githubusercontent.com/william-wei-zhu/opencities/%s/places/fr/paris/' % COMMIT
FICHIERS = ('scene.json', 'street.json')
CENTRE = (48.8635, 2.3225)
METRES = 111320.0
# un égout hors de ces bornes, ou une halle de plus de GRAND m² donnée plus basse que BAS_GRAND, n'est pas cru : repli sur les étages
EGOUT_MIN, EGOUT_MAX, GRAND, BAS_GRAND = 3.0, 50.0, 1000.0, 7.0
CREDIT = 'OpenCities (opencities.dev), © les contributeurs d\'OpenStreetMap (ODbL) ; hauteurs : IGN, BD TOPO (Licence Ouverte 2.0)'


def dossier_de(dossier): return os.path.join(dossier, 'opencities')


def present(dossier): return all(os.path.exists(os.path.join(dossier_de(dossier), f)) for f in FICHIERS)


def telecharger(dossier):
    """Les deux fichiers, une fois pour tous les lieux (15 Mo)."""
    d = dossier_de(dossier); os.makedirs(d, exist_ok=True)
    for f in FICHIERS:
        c = os.path.join(d, f)
        if os.path.exists(c): continue
        with urllib.request.urlopen(urllib.request.Request(SOURCE + f, headers={'User-Agent': 'map-survey/1.0'}), timeout=300) as r: brut = r.read()
        json.loads(brut)
        open(c, 'wb').write(brut)


def lire(dossier):
    d = dossier_de(dossier)
    return json.load(open(os.path.join(d, 'scene.json'), encoding='utf-8')), json.load(open(os.path.join(d, 'street.json'), encoding='utf-8'))


def vers_jeu(P):
    """Demi-mètres est et nord d'OpenCities → mètres du jeu, par la latitude et la longitude (P = zones.projection())."""
    kx = METRES * math.cos(math.radians(CENTRE[0]))
    return lambda x, y: P((CENTRE[0] + y / 2 / METRES, CENTRE[1] + x / 2 / kx))


def aire(r): return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2


def milieu(r): return (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))


def dedans(p, x, y):
    r = False
    for i in range(len(p)):
        (xa, ya), (xb, yb) = p[i], p[i - 1]
        if (ya > y) != (yb > y) and x < xa + (y - ya) * (xb - xa) / (yb - ya): r = not r
    return r


def sections(scene, G):
    """[(identifiant, égout en mètres, anneau dans le jeu)] de tout ce qui part du sol."""
    S = []
    for b in scene.get('buildings', []):
        S.append((b[0], b[1] / 2, [G(*b[i:i + 2]) for i in range(2, len(b) - 1, 2)]))
    for p in scene.get('parts', []):
        if p[1]: continue
        S.append((p[9], (p[0] - (p[3] if p[2] else 0)) / 2, [G(*p[i:i + 2]) for i in range(10, len(p) - 1, 2)]))
    return [s for s in S if len(s[2]) >= 3]


def plausible(egout, m2): return EGOUT_MIN <= egout <= EGOUT_MAX and not (m2 > GRAND and egout < BAS_GRAND)


def joindre(batis, scene, P, cadre=None):
    """Pose `egout` (mètres, à 0,1 près) sur les immeubles du relevé. `batis` : [(objet du relevé avec `s`, identifiant OSM 'w…' ou 'r…')].
    Par identifiant d'abord (la section dont le milieu tombe dans l'anneau, sinon la plus grande), sinon par position (la plus
    grande section dont le milieu tombe dans l'anneau). Rend les comptes ; `refuses` : égouts écartés par `plausible`, l'immeuble garde ses étages."""
    S = sections(scene, vers_jeu(P))
    if cadre: x0, x1, y0, y1 = cadre; S = [s for s in S if x0 - 150 <= s[2][0][0] <= x1 + 150 and y0 - 150 <= s[2][0][1] <= y1 + 150]
    par_id = {}
    for s in S:
        if s[0]: par_id.setdefault(s[0], []).append(s)
    M = [(milieu(s[2]), aire(s[2]), s) for s in S]
    n = dict(immeubles=0, par_id=0, par_position=0, sans=0, refuses=0); E = []
    for b, ident in batis:
        r = b.get('s') or []
        if len(r) < 3: continue
        n['immeubles'] += 1; c = par_id.get(ident)
        if c:
            ici = [s for s in c if dedans(r, *milieu(s[2]))] or c; s = max(ici, key=lambda s: aire(s[2])); n['par_id'] += 1
            if len(c) == 1: E.append(math.dist(milieu(s[2]), milieu(r)))
        else:
            ici = [(a, s) for m, a, s in M if dedans(r, *m)]
            if not ici: n['sans'] += 1; continue
            s = max(ici, key=lambda t: t[0])[1]; n['par_position'] += 1
        if plausible(s[1], aire(r)): b['egout'] = round(s[1], 1)
        else: n['refuses'] += 1
    # écart médian entre les milieux des anneaux joints par identifiant : dit si les deux repères sont bien calés
    if E: n['ecart_median_m'] = round(sorted(E)[len(E) // 2], 1)
    return n


def commerces(street, P, cadre):
    """Les commerces du cadre : [(x, y, adresse, métier, nom réel, date de la donnée)], rangés par adresse."""
    x0, x1, y0, y1 = cadre; L = []
    for s in street.get('shops', []):
        x, y = P(tuple(s['at']))
        if x0 <= x <= x1 and y0 <= y <= y1: L.append((round(x, 1), round(y, 1), s.get('address', ''), s.get('kind', ''), s.get('name', ''), s.get('checked', '')))
    return sorted(L, key=lambda l: (l[2].split(' ', 1)[-1], l[2], l[4]))


def ecrire_commerces(lieu, dossier, L):
    """Le tableau de l'étape b d'`enseignes.md`, prérempli : à recouper (photos de moins de deux ans, site du commerce) avant de le
    coller dans docs/details-<lieu>.md ; les colonnes vides sont au relevé."""
    f = os.path.join(dossier, lieu + '-commerces.md'); net = lambda v: str(v).replace('|', '/').replace('\n', ' ')
    T = ['# Commerces de %s, préremplis (à recouper ; ce fichier reste hors du dépôt)' % lieu, '', 'Source : %s, version %s.' % (CREDIT, COMMIT[:8]), '',
         '| x, y | adresse | façade (m) | métier | nom réel | nom du jeu | teintes | enseigne | vitrine | source et date |', '|---|---|---|---|---|---|---|---|---|---|']
    T += ['| %s, %s | %s |  | %s | %s |  |  |  |  | OpenCities/OSM %s |' % (x, y, net(a), net(k), net(nom), net(date) or 'sans date') for x, y, a, k, nom, date in L]
    open(f, 'w', encoding='utf-8').write('\n'.join(T) + '\n')
    return f
