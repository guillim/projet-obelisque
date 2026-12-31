"""Planche « noms cachés » (`docs/lieux/devantures.md`) : couleurs et forme suffisent-elles à reconnaître une boutique redessinée ?

    python3 tools/lieux/planche_aveugle.py <entree.json> <dossier des planches> <dossier des réponses> [--graine 3]
    python3 tools/lieux/planche_aveugle.py --reserve <leurres.json> <dossier de la réserve>
    python3 tools/lieux/planche_aveugle.py --corrige "A=3 B=aucun C=1" --cle <dossier des réponses>/corrige.json

La première commande écrit `manche_a.jpg` (images du jeu A, B…, photos vraies et leurres mêlées 1, 2…, noms masqués) seule dans le dossier des planches ;
`manche_b.jpg` (noms visibles, une ligne par boutique : photo puis jeu), qui donne la réponse, et la clé `corrige.json` vont dans celui des réponses.
Les deux dossiers sont hors du dépôt, ni l'un dans l'autre ni côte à côte. Au témoin : le chemin de `manche_a.jpg` seul ; celui de `manche_b.jpg`, après sa réponse.

L'entrée (chemins d'images relatifs au JSON) :

    {"boutiques": [{"nom": "…", "jeu": VUE, "photo": VUE}, …], "leurres": "<réserve>/leurres.json", ou [VUE, … au moins quatre]}
    VUE = {"image": "x.jpg", "cadre": [x0, y0, x1, y1], "masques": [[x0, y0, x1, y1], …], "flous": [[…], …]}

Tous les rectangles sont en pixels de l'image d'origine. `masques` : TOUT ce qui nomme la boutique ou une voisine (bandeau, enseigne sur la rue,
lettres sur la vitre ou le store, menu, numéro) ; chacun est agrandi au hasard, pour que sa taille ne désigne pas la paire, puis rempli de sa teinte médiane : le fond
du panneau reste, les lettres partent. UN masque par panneau, sur toute sa longueur (mot à mot, la disposition des blocs désigne la paire), sans déborder sur une
autre teinte, et plus large que les lettres : si elles en couvrent plus de la moitié, c'est leur couleur qui reste.
Une vue sans aucune lettre le dit : `"sans_lettres": true` à la place de `masques`. `flous` : visages et plaques d'immatriculation, TOUJOURS (les deux planches).
Une vue est refusée si elle est presque noire ou si ses masques, une fois agrandis, en couvrent plus d'un tiers : le témoin n'aurait rien à comparer. Un leurre
ainsi refusé est laissé de côté, et dit ; à moins de quatre lisibles, pas de planche.

La réserve (T1043) : une fois par rue, `{"leurres": [VUE avec son "adresse", …]}` devient un dossier de photos déjà cadrées, floutées et masquées, que tous les
dessinateurs de la rue partagent, et `reserve.jpg`, à REGARDER : ni passant, ni véhicule, ni masque devant ce qui fait reconnaître la boutique. Chaque planche en tire
cinq au hasard, jamais l'adresse qu'elle juge ("adresse" de la boutique, ou son "nom" s'il en est une : « 8 rue d'Amsterdam »).
Cadrer serré sur une devanture, à peu près en 5:4 (la forme d'une case), pour le jeu comme pour la photo. Images du jeu : les vues `net` de
`npm run check -- --lieu <nom> --images --net --vue x,y,cap` (la devanture doit y occuper au moins 300 px de large)."""
import argparse, json, pathlib, random, re, sys, unicodedata
from PIL import Image, ImageDraw, ImageFont, ImageStat

DEPOT = pathlib.Path(__file__).resolve().parents[2]
# manche A : trois cases par ligne, 1998 px ; manche B : deux cases plus grandes, pour juger les lettres
CASE_A, CASE_B, COLONNES, MARGE, TITRE, FOND = (650, 520), (975, 780), 3, 12, 56, (128, 128, 128)
# un masque grandit au plus de GRANDIT fois son petit côté ; au-delà de PART_MAX de la vue cachée, ou sous SOMBRE de clarté moyenne (sur 255), rien à comparer.
# Mesuré sur la planche refusée du 8 rue d'Amsterdam (T1042) : vue noire 11, les autres 93 à 147 ; masques qui cachaient tout 42 à 51 %, vues utiles 19 à 28 %
GRANDIT, PART_MAX, SOMBRE, LISIBLES, TIRES = .2, 1 / 3, 45, 4, 5


class Refus(Exception):
    pass


def rectangle(r, quoi):
    if not (isinstance(r, list) and len(r) == 4 and all(isinstance(v, (int, float)) for v in r) and r[0] < r[2] and r[1] < r[3]):
        raise Refus(f'{quoi} : rectangle [x0, y0, x1, y1] attendu, reçu {r}')
    return [round(v) for v in r]


def lire_vue(v, base, quoi):
    """Valide une VUE et rend (image, cadre, masques, flous)."""
    if not isinstance(v, dict) or 'image' not in v or 'cadre' not in v: raise Refus(f'{quoi} : il faut "image" et "cadre"')
    chemin = base / v['image']
    if not chemin.is_file(): raise Refus(f'{quoi} : fichier absent : {chemin}')
    im = Image.open(chemin).convert('RGB'); c = rectangle(v['cadre'], f'{quoi}, cadre')
    if c[0] < 0 or c[1] < 0 or c[2] > im.width or c[3] > im.height: raise Refus(f'{quoi} : cadre {c} hors de l\'image ({im.width} × {im.height})')
    if v.get('prete') is True: return im, c, [], []                              # sortie de la réserve : déjà floutée, masquée et jugée
    masques = [rectangle(r, f'{quoi}, masque') for r in v.get('masques', [])]
    if bool(masques) == (v.get('sans_lettres') is True): raise Refus(f'{quoi} : donner des "masques", ou bien "sans_lettres": true')
    for m in masques:
        if m[0] >= c[2] or m[2] <= c[0] or m[1] >= c[3] or m[3] <= c[1]: raise Refus(f'{quoi} : masque {m} hors du cadre {c}')
    return im, c, masques, [rectangle(r, f'{quoi}, flou') for r in v.get('flous', [])]


def illisible(vue):
    """Pourquoi le témoin ne pourrait rien tirer de cette vue, ou `None`. Les masques sont pris à leur plus grand agrandissement : le hasard n'y change rien."""
    im, cadre, masques, _ = vue; libre = Image.new('L', im.size, 255); d = ImageDraw.Draw(libre)
    for x0, y0, x1, y1 in masques: e = min(x1 - x0, y1 - y0) * GRANDIT + 1; d.rectangle((x0 - e, y0 - e, x1 + e - 1, y1 + e - 1), fill=0)
    libre = libre.crop(cadre); part = 1 - ImageStat.Stat(libre).mean[0] / 255
    if part > PART_MAX: return f'ses masques agrandis couvrent {part:.0%} de la vue ({PART_MAX:.0%} au plus) : cadrer plus large, ou un masque par panneau, à sa taille'
    clarte = ImageStat.Stat(im.crop(cadre).convert('L'), libre).mean[0]
    if clarte < SOMBRE: return f'trop sombre (clarté {clarte:.0f} sur 255, {SOMBRE} au moins) : prendre une autre photo'


def adresse(t):
    """« 8, rue d'Amsterdam » et « 8 Rue d’Amsterdam » sont la même."""
    return ' '.join(re.findall('[a-z0-9]+', unicodedata.normalize('NFD', t.replace('’', "'")).encode('ascii', 'ignore').decode().lower()))


def reserver(entree, dossier):
    """Une réserve de leurres prêts, partagée par les dessinateurs d'une rue. Rend le nombre de leurres ; aucun illisible n'y entre."""
    dossier = dossier.resolve()
    if dossier == DEPOT or DEPOT in dossier.parents: raise Refus('dossier dans le dépôt : ces photos n\'y entrent jamais')
    if not entree.is_file(): raise Refus(f'fichier absent : {entree}')
    q = json.loads(entree.read_text(encoding='utf-8')).get('leurres', []); vues = []
    for i, v in enumerate(q):
        if not isinstance(v, dict) or not re.search(r'\d', v.get('adresse', '')): raise Refus(f'leurre {i + 1} : il faut son "adresse", avec le numéro')
        vues.append((v['adresse'], lire_vue(v, entree.resolve().parent, f'leurre {i + 1}')))
    fautes = [f'{a} : {m}' for a, v in vues if (m := illisible(v))]
    if fautes: raise Refus('leurres refusés :\n  ' + '\n  '.join(fautes))
    if len({adresse(a) for a, _ in vues}) < LISIBLES + 2: raise Refus(f'{LISIBLES + 2} adresses au moins, pour qu\'il en reste assez à la boutique qui y est')
    hasard = random.Random(); dossier.mkdir(parents=True, exist_ok=True); sortie, cases = [], []
    for i, (a, (im, cadre, masques, flous)) in enumerate(vues):
        bout = masquer(flouter(im, flous), masques, hasard).crop(cadre); nom = f'leurre-{i + 1:02}.jpg'; bout.save(dossier / nom, quality=92)
        sortie.append({'image': nom, 'cadre': [0, 0, *bout.size], 'adresse': a, 'prete': True}); cases.append((a, case(bout, (0, 0, *bout.size), CASE_A)))
    (dossier / 'leurres.json').write_text(json.dumps({'leurres': sortie}, ensure_ascii=False, indent=1), encoding='utf-8')
    planche([('Réserve de leurres', cases)], CASE_A, COLONNES).save(dossier / 'reserve.jpg', quality=88); return len(sortie)


def lire_leurres(leurres, base, boutiques, hasard):
    """[(nom dit dans les messages, vue)] des leurres lisibles, tirés de la réserve si `leurres` est son chemin."""
    if isinstance(leurres, str):
        f = base / leurres
        if not f.is_file(): raise Refus(f'réserve absente : {f}')
        ici = {adresse(b.get('adresse', b['nom'])) for b in boutiques}
        if any(not re.search(r'\d', a) for a in ici): raise Refus('avec une réserve, chaque boutique donne son "adresse", numéro compris : elle peut y être')
        q = [v for v in json.loads(f.read_text(encoding='utf-8'))['leurres'] if adresse(v['adresse']) not in ici]; base = f.resolve().parent; q = hasard.sample(q, min(TIRES, len(q)))
    else: q = leurres
    vues = [(f'leurre {i + 1}', lire_vue(v, base, f'leurre {i + 1}')) for i, v in enumerate(q)]; fautes = [f'{n} : {m}' for n, v in vues if (m := illisible(v))]
    bons = [(n, v) for n, v in vues if not illisible(v)]; dit = ''.join('\n  ' + f for f in fautes)
    if len(bons) < LISIBLES: raise Refus(f'au moins {LISIBLES} leurres lisibles, reçu {len(bons)}{dit}')
    if fautes: print(f'leurres laissés de côté :{dit}', file=sys.stderr)
    return bons


def flouter(im, flous):
    """Rend une copie dont chaque rectangle est réduit à quelques pavés."""
    im = im.copy()
    for x0, y0, x1, y1 in flous:
        boite = (max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1))
        if boite[0] >= boite[2] or boite[1] >= boite[3]: continue
        bout = im.crop(boite); pave = max(1, max(bout.size) // 5)
        im.paste(bout.resize((max(1, bout.width // pave), max(1, bout.height // pave)), Image.BOX).resize(bout.size, Image.BILINEAR), boite[:2])
    return im


def masquer(im, masques, hasard):
    """Remplit chaque masque, agrandi au hasard par côté, de la teinte médiane du rectangle demandé : le fond du panneau, les lettres y étant minoritaires."""
    sortie = im.copy()
    for x0, y0, x1, y1 in masques:
        teinte = ImageStat.Stat(im.crop((max(0, x0), max(0, y0), min(im.width, x1), min(im.height, y1)))).median
        d = [round(min(x1 - x0, y1 - y0) * hasard.uniform(.04, GRANDIT)) + 1 for _ in range(4)]
        sortie.paste(tuple(teinte), (max(0, x0 - d[0]), max(0, y0 - d[1]), min(im.width, x1 + d[2]), min(im.height, y1 + d[3])))
    return sortie


def case(im, cadre, taille):
    """Le cadre, agrandi ou réduit sans étirement, centré sur un fond gris de la taille d'une case."""
    bout = im.crop(cadre); k = min(taille[0] / bout.width, taille[1] / bout.height)
    bout = bout.resize((max(1, round(bout.width * k)), max(1, round(bout.height * k))), Image.LANCZOS)
    fond = Image.new('RGB', taille, FOND); fond.paste(bout, ((taille[0] - bout.width) // 2, (taille[1] - bout.height) // 2))
    return fond


def police(corps):
    """DejaVu si la machine l'a : la police de secours de Pillow n'a pas les accents des noms."""
    try: return ImageFont.truetype('DejaVuSans.ttf', corps)
    except OSError: return ImageFont.load_default(size=corps)


def planche(groupes, taille, colonnes):
    """Empile des groupes (titre, [(étiquette, case)]) en lignes de `colonnes` cases, chaque case sous son étiquette."""
    lignes = [(titre if i == 0 else None, cases[i:i + colonnes]) for titre, cases in groupes for i in range(0, len(cases), colonnes)]
    large = MARGE + max(len(c) for _, c in lignes) * (taille[0] + MARGE)
    im = Image.new('RGB', (large, sum((TITRE if t else 0) + TITRE + taille[1] + MARGE for t, _ in lignes)), 'white')
    d = ImageDraw.Draw(im); fonte = police(36); y = 0
    for titre, cases in lignes:
        if titre:
            d.rectangle((0, y, large, y + TITRE - 6), fill=(30, 30, 30)); d.text((MARGE, y + 4), titre, font=fonte, fill='white'); y += TITRE
        for i, (nom, bout) in enumerate(cases):
            x = MARGE + i * (taille[0] + MARGE)
            d.text((x, y + 4), nom, font=fonte, fill='black'); im.paste(bout, (x, y + TITRE))
        y += TITRE + taille[1] + MARGE
    return im


def fabriquer(entree, planches, reponses, graine=None):
    planches, reponses = planches.resolve(), reponses.resolve()
    for d in (planches, reponses):
        if d == DEPOT or DEPOT in d.parents: raise Refus('dossier dans le dépôt : ces photos n\'y entrent jamais')
    if planches == reponses or planches in reponses.parents or reponses in planches.parents or planches.parent == reponses.parent:
        raise Refus('le dossier des réponses doit être loin des planches : ni le même, ni dedans, ni à côté')
    if not entree.is_file(): raise Refus(f'fichier absent : {entree}')
    q = json.loads(entree.read_text(encoding='utf-8')); base = entree.resolve().parent
    boutiques, leurres = q.get('boutiques', []), q.get('leurres', [])
    if not boutiques: raise Refus('aucune boutique')
    noms = [b.get('nom') for b in boutiques]
    if not all(noms) or len(set(noms)) != len(noms): raise Refus('chaque boutique a un "nom", différent des autres')
    jeux = [(b['nom'], lire_vue(b.get('jeu'), base, f'{b["nom"]}, jeu')) for b in boutiques]
    photos = [(b['nom'], lire_vue(b.get('photo'), base, f'{b["nom"]}, photo')) for b in boutiques]
    fautes = [f'{n}, {quoi} : {m}' for quoi, L in (('jeu', jeux), ('photo', photos)) for n, v in L if (m := illisible(v))]
    if fautes: raise Refus('vue illisible pour le témoin :\n  ' + '\n  '.join(fautes))
    hasard = random.Random(graine); photos += [(None, v) for _, v in lire_leurres(leurres, base, boutiques, hasard)]

    def cachee(_, vue):
        im, cadre, masques, flous = vue
        return case(masquer(flouter(im, flous), masques, hasard), cadre, CASE_A)

    ordre_jeux, ordre_photos = hasard.sample(jeux, len(jeux)), hasard.sample(photos, len(photos))
    lettres = [chr(65 + i) for i in range(len(ordre_jeux))]
    a = planche([('Images du jeu', [(k, cachee(*v)) for k, v in zip(lettres, ordre_jeux)]),
                 ('Photos de la rue', [(str(i + 1), cachee(*v)) for i, v in enumerate(ordre_photos)])], CASE_A, COLONNES)
    lignes = []
    for (nom, jeu), (_, photo) in zip(jeux, photos):
        lignes += [(nom if i == 0 else '', case(flouter(v[0], v[3]), v[1], CASE_B)) for i, v in enumerate((photo, jeu))]
    b = planche([('Noms visibles : à gauche la photo, à droite le jeu', lignes)], CASE_B, 2)
    numeros = [nom for nom, _ in ordre_photos]
    cle = {k: {'boutique': nom, 'photo': numeros.index(nom) + 1} for k, (nom, _) in zip(lettres, ordre_jeux)}
    planches.mkdir(parents=True, exist_ok=True); reponses.mkdir(parents=True, exist_ok=True)
    a.save(planches / 'manche_a.jpg', quality=90); b.save(reponses / 'manche_b.jpg', quality=90)
    (reponses / 'corrige.json').write_text(json.dumps({'photos': len(numeros), 'lettres': cle}, ensure_ascii=False, indent=1), encoding='utf-8')


def corriger(reponse, cle):
    """Une ligne par lettre, puis le total. La réponse donne chaque lettre une fois : un numéro de la planche, ou « aucun »."""
    if not cle.is_file(): raise Refus(f'clé absente : {cle}')
    q = json.loads(cle.read_text(encoding='utf-8'))
    mots = [re.fullmatch(r'([A-Z])=(\d+|aucun)', m) for m in reponse.split()]
    if not all(mots) or sorted(m[1] for m in mots) != sorted(q['lettres']) or any(m[2] != 'aucun' and not 1 <= int(m[2]) <= q['photos'] for m in mots):
        raise Refus(f'réponse attendue : {" ".join(k + "=?" for k in q["lettres"])} (1 à {q["photos"]}, ou aucun), reçu « {reponse} »')
    dit = {m[1]: m[2] for m in mots}; justes = 0; lignes = []
    for k, v in q['lettres'].items():
        bon = dit[k] == str(v['photo']); justes += bon
        lignes.append(f'{k} = {v["boutique"]} : ' + (f'juste (photo {v["photo"]})' if bon else f'FAUX (répondu {dit[k]}, c\'était la photo {v["photo"]})'))
    return '\n'.join(lignes + [f'{justes}/{len(q["lettres"])} reconnues'])


def main():
    p = argparse.ArgumentParser(); p.add_argument('chemins', nargs='*', type=pathlib.Path, help='entrée, dossier des planches, dossier des réponses')
    p.add_argument('--graine', type=int, help='fixe le mélange (essais seulement)')
    p.add_argument('--corrige', help='la dernière ligne du témoin'); p.add_argument('--cle', type=pathlib.Path)
    p.add_argument('--reserve', nargs=2, type=pathlib.Path, metavar=('leurres.json', 'dossier'), help='prépare les leurres d\'une rue, une fois pour tous'); o = p.parse_args()
    try:
        if o.corrige is not None:
            if not o.cle or o.chemins: p.error('--corrige va avec --cle, seuls')
            print(corriger(o.corrige, o.cle))
        elif o.reserve:
            if o.chemins or o.cle: p.error('--reserve va seul')
            print(f'{reserver(*o.reserve)} leurres prêts ; à regarder : {o.reserve[1].resolve() / "reserve.jpg"}')
        else:
            if len(o.chemins) != 3 or o.cle: p.error('il faut : entrée, dossier des planches, dossier des réponses')
            fabriquer(*o.chemins, graine=o.graine)
            print(o.chemins[1].resolve() / 'manche_a.jpg', o.chemins[2].resolve() / 'manche_b.jpg', sep='\n')
    except Refus as e:
        p.error(str(e))
    except json.JSONDecodeError as e:
        p.error(f'JSON illisible : {e}')


if __name__ == '__main__': main()
