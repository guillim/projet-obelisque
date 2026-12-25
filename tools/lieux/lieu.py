#!/usr/bin/env python3
"""Une seule entrée pour un lieu (T352, docs/lieux/fiche.md) : relevé, construction, catalogue, compte rendu.

  python3 tools/lieux/lieu.py <nom> [--releve]          # reconstruit le paquet et shared/lieux/ (--releve : retélécharge d'abord)
  python3 tools/lieux/lieu.py <nom> --nouveau --cadre x0,x1,y0,y1 --porte x,y,nx,ny [--hauteur 16] [--releve]
  python3 tools/lieux/lieu.py --catalogue               # ne refait que shared/lieux/ (aucun relevé)

Repère du jeu : origine = obélisque, x vers le jardin, y vers la Madeleine, mètres. Il faut numpy et pillow (avec WebP).
LIEUX_RACINE=<dossier> : la fiche, le catalogue et le paquet sont écrits là, hors du jeu (essai)."""
import argparse, json, math, os, subprocess, sys

ICI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(ICI, 'commun'))
sys.path.insert(0, os.path.join(ICI, '..', 'map'))
import fiches as F  # noqa: E402

CARTE = os.path.join(ICI, '..', 'map')


def bbox(cadre):
    """Emprise en degrés (ouest, sud, est, nord) d'un cadre du jeu, avec 10 m de marge."""
    from zones import projection
    c = json.load(open(os.path.join(CARTE, 'concorde.json'), encoding='utf-8'))
    lat0, lon0 = c['origin']
    P = projection()
    ex, ny = P((lat0, lon0 + 1e-3)), P((lat0 + 1e-3, lon0))
    det = ex[0] * ny[1] - ny[0] * ex[1]
    x0, x1, y0, y1 = cadre
    pts = [(lon0 + 1e-3 * (x * ny[1] - ny[0] * y) / det, lat0 + 1e-3 * (ex[0] * y - x * ex[1]) / det) for x in (x0 - 10, x1 + 10) for y in (y0 - 10, y1 + 10)]
    return [round(min(p[0] for p in pts), 4), round(min(p[1] for p in pts), 4), round(max(p[0] for p in pts), 4), round(max(p[1] for p in pts), 4)]


def nouveau(nom, cadre, porte, hauteur):
    f = os.path.join(F.LIEUX, nom, 'fiche.json')
    if os.path.exists(f): raise SystemExit('ce lieu existe déjà : %s' % f)
    x0, x1, y0, y1 = cadre
    x, y, nx, ny = porte
    rang = 1 + max((v['rang'] for v in F.fiches().values()), default=0)
    fiche = {'//': 'Brouillon de lieu.py --nouveau : porte, aire et fermeture à vérifier sur place avant de le mettre dans le jeu.', 'rang': rang,
             'paquet': {'version': 1, 'constructeur': 'brouillon', 'releve': {'bbox': bbox(cadre), 'cadre': cadre}, 'style': {'hauteur': hauteur}},
             'catalogue': {'octetsMax': 2 * 1024 * 1024, 'fermeture': 'grille', 'porte': -1, 'proto': 2, 'pietons': True, 'x': x, 'y': y, 'nx': nx, 'ny': ny,
                           'aire': [[(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]], 'remplace': []}}
    os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w', encoding='utf-8').write(json.dumps(fiche, ensure_ascii=False, indent=2) + '\n')


def lancer(*args):
    env = {**os.environ, 'PYTHONPATH': os.pathsep.join([os.path.join(ICI, 'commun'), CARTE])}
    subprocess.run([sys.executable, os.path.join(CARTE, args[0]), *args[1:]], check=True, env=env)


def main():
    a = argparse.ArgumentParser()
    a.add_argument('nom', nargs='?'); a.add_argument('--releve', action='store_true'); a.add_argument('--nouveau', action='store_true'); a.add_argument('--catalogue', action='store_true')
    liste = lambda s: [float(v) for v in s.split(',')]
    a.add_argument('--cadre', type=liste); a.add_argument('--porte', type=liste); a.add_argument('--hauteur', type=float, default=16.0)
    o = a.parse_args()
    if o.catalogue: F.generer(); return
    if not o.nom: a.error('nom du lieu attendu')
    if o.nouveau:
        if not (o.cadre and o.porte): a.error('--nouveau demande --cadre et --porte')
        nouveau(o.nom, o.cadre, o.porte, o.hauteur)
    fiche = F.fiches().get(o.nom) or a.error('lieu inconnu : %s' % o.nom)
    if o.releve:
        # la rue Royale lit l'extrait OpenStreetMap brut ; les autres lieux, le relevé complet de releves.py
        if 'osm_bbox' in fiche['paquet']: lancer('zones.py', o.nom, '--fetch')
        else: lancer('releves.py', o.nom, '--dossier', os.path.join(CARTE, 'data'), '--fetch')
    lancer('zones.py', o.nom)
    F.generer()
    paquet = os.path.join(F.SORTIE, F.nom_paquet(o.nom, fiche))
    n, plafond = os.path.getsize(paquet), fiche['catalogue']['octetsMax']
    print('\n%s : %s, %d octets sur %d%s' % (o.nom, os.path.relpath(paquet, F.RACINE), n, plafond, ' : AU-DESSUS DU PLAFOND' if n > plafond else ''))
    if n > plafond: sys.exit(1)


if __name__ == '__main__':
    main()
