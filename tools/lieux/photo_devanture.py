"""Regarder une vraie devanture avant de la dessiner (`docs/lieux/devantures.md`) : photos de Panoramax face à une adresse, les 360° redressées.

    python3 tools/lieux/photo_devanture.py "8 rue Godot-de-Mauroy 75009" <dossier hors du dépôt> [--large 40] [--tourne 25]

La photo ne dit que l'allure. Qui est là aujourd'hui : `qui_est_la.py`, avec les noms lus ici et leur date (`--vu`).
Écrit une image par prise de vue (les trois 360° les plus proches de la campagne la plus récente, puis la plus proche de la précédente, puis deux vues planes récentes) et dit de chacune sa date, sa distance et sa licence.
À regarder seulement : jamais dans le dépôt, ni copiée, ni décalquée (photos CC BY-SA) ; ni visage ni plaque."""
import argparse, io, json, math, pathlib, urllib.parse
import numpy as np
from PIL import Image
from qui_est_la import geocoder, lire

DEPOT = pathlib.Path(__file__).resolve().parents[2]


def redresser(im, vers, haut, large, w=1400, h=1100):
    """Vue plane de `large` degrés, tournée de `vers` degrés depuis le milieu du panorama et levée de `haut`."""
    H, W = im.shape[:2]; f = w / 2 / math.tan(math.radians(large / 2)); a = math.radians(haut)
    u, v = np.meshgrid(np.arange(w) - w / 2, np.arange(h) - h / 2)
    y, z = f * math.sin(a) - v * math.cos(a), f * math.cos(a) + v * math.sin(a)
    lon, lat = np.degrees(np.arctan2(u, z)) + vers, np.degrees(np.arctan2(y, np.hypot(u, z)))
    return im[np.clip((.5 - lat / 180) * H, 0, H - 1).astype(int), ((lon / 360 + .5) % 1 * W).astype(int) % W]


def choisir(trouvees, x, y):
    """Les prises à montrer, [(jour, mètres, cap vers l'adresse dans la photo, licence, champ, photo)] : les trois 360° les plus proches de la campagne
    la plus récente et la plus proche de la précédente, puis les deux vues planes les plus proches qui regardent l'adresse, de leur campagne la plus récente
    (B1454 : des campagnes entières sont en vues planes)."""
    kx, ky = 111320 * math.cos(math.radians(y)), 111200
    rondes, planes = [], []
    for f in trouvees:
        q = f['properties']; champ = q.get('pers:interior_orientation', {}).get('field_of_view')
        if not champ or 'view:azimuth' not in q: continue
        e, n = (x - f['geometry']['coordinates'][0]) * kx, (y - f['geometry']['coordinates'][1]) * ky
        if math.hypot(e, n) > 27: continue
        vers = (math.degrees(math.atan2(e, n)) - q['view:azimuth'] + 180) % 360 - 180
        t = (q['datetime'][:10], math.hypot(e, n), vers, q.get('license'), champ, f)
        if champ == 360: rondes.append(t)
        elif abs(vers) <= champ / 2 - 10: planes.append(t)
    def par_campagne(L, *combien):
        jours = sorted({t[0] for t in L}, reverse=True)
        return [t for k, j in zip(combien, jours) for t in sorted((t for t in L if t[0] == j), key=lambda t: t[1])[:k]]
    return par_campagne(rondes, 3, 1) + par_campagne(planes, 2)


def main():
    p = argparse.ArgumentParser(); p.add_argument('adresse'); p.add_argument('dossier', type=pathlib.Path)
    p.add_argument('--large', type=float, default=80, help='champ en degrés : 80 la devanture, 40 le lettrage')
    p.add_argument('--haut', type=float, default=8, help='degrés au-dessus de l\'horizon')
    p.add_argument('--tourne', type=float, default=0, help='degrés vers la droite (négatif : la gauche), si la boutique est à côté du numéro'); o = p.parse_args()
    ici = o.dossier.resolve()
    if ici == DEPOT or DEPOT in ici.parents: p.error('dossier dans le dépôt : ces photos n\'y entrent jamais')
    ici.mkdir(parents=True, exist_ok=True)
    lieu, (x, y) = geocoder(o.adresse); kx, ky = 111320 * math.cos(math.radians(y)), 111200
    print(lieu['label'], f'({y}, {x})')
    d = 40; zone = f'{x - d / kx},{y - d / ky},{x + d / kx},{y + d / ky}'
    print('Panoramax (l\'allure seulement) :')
    trouvees = json.loads(lire(f'https://api.panoramax.xyz/api/search?limit=500&bbox={zone}'))['features']
    choix = choisir(trouvees, x, y)
    if not choix: raise SystemExit('aucune photo à moins de 27 m qui montre l\'adresse : chercher sur Wikimedia Commons, ou le dire')
    for jour, m, vers, licence, champ, f in choix:
        photo = Image.open(io.BytesIO(lire(f['assets']['hd']['href']))).convert('RGB')
        nom = ici / f'{jour}-{m:.0f}m-{f["id"][:8]}-{o.large:.0f}-{o.tourne:.0f}.jpg'
        if champ == 360: image = Image.fromarray(redresser(np.asarray(photo), vers + o.tourne, o.haut, o.large))
        else: photo.thumbnail((1400, 1400)); image, nom = photo, ici / f'{jour}-{m:.0f}m-{f["id"][:8]}-plate.jpg'
        image.save(nom, quality=90); print(nom, f'{m:.1f} m', licence, '' if champ == 360 else f'(vue plane de {champ:.0f}°, telle quelle)')


if __name__ == '__main__': main()
