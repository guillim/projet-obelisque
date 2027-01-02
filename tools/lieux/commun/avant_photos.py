"""T758 (docs/lieux/devantures-hd.md, « La devanture simple suit la HD ») : le lieu tel que bâti, avant ses photos.

Les photos ré-encodent des feuilles du lieu et remplacent des maillages. Refaites sur le paquet livré, elles s'useraient l'une sur l'autre (B1161) et se compteraient
sur leur propre poids (B1162). `tools/lieux/<nom>/avant-photos.zon` (à commiter) garde donc le lieu d'avant : son document, et les seuls morceaux que les photos ont
changés, à l'octet près ; les autres sont dans le paquet livré, intacts. Paquet + source = lieu d'avant, vérifié par son empreinte. `lieu.py <nom> --pres` et `--metier`
en repartent à chaque fois et le laissent tel quel ; un bâti entier et `--annexes` le renouvellent d'eux-mêmes.

Format : zlib(« AVP1 », longueur du JSON (u32), JSON, morceaux bout à bout). JSON : `doc`, celui du lieu d'avant, avec ses places ; `long`, la taille de ses tableaux ;
`gardes` : [clé du morceau, longueur], dans l'ordre ; `sha256` du lieu d'avant (`doc` puis tableaux). Relu sans numpy par client/test/t758-*.test.mjs."""
import hashlib, json, os, struct, zlib

import annexe as AN
import fiches


def source(nom): return os.path.join(fiches.LIEUX, nom, 'avant-photos.zon')
def texte(doc): return json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
def empreinte(doc, b): return hashlib.sha256(texte(doc) + bytes(b)).hexdigest()


def morceaux(doc):
    """{clé: (place, octets)} de tous les tableaux d'un paquet."""
    return dict(tous(doc))
def tous(doc):
    """[(clé, (place, octets))] : `haussmann` porte deux fois l'image `vitrine` (T1483) ; un dictionnaire perdait la première."""
    r = []
    for m in doc['mailles']:
        for k, (o, n, _) in m['att'].items(): r.append(('maille/%s/%s' % (m['nom'], k), (o, 4 * n)))
        r.append(('maille/%s/idx' % m['nom'], (m['idx'][0], (4 if m['u32'] else 2) * m['idx'][1])))
    for t in doc['tex']: r.append(('tex/' + t['nom'], tuple(t['o'])))
    for i in doc.get('inst', []): r.append(('inst/' + i['nom'], (i['poses'][0], 4 * i['poses'][1])))
    return r


def sans_grain(doc):
    """Les matières sans `uGrainX`, la seule valeur que les photos y écrivent (`simple_pres.rogner`, T971)."""
    return [{**{k: v for k, v in m.items() if k != 'uni'}, **({'uni': u} if (u := {k: v for k, v in (m.get('uni') or {}).items() if k != 'uGrainX'}) else {})} for m in doc.get('mats') or ()]


def lire(nom, chemin):
    """Le lieu d'avant ses photos : (doc, tableaux). Un paquet sans photos (tout juste bâti, ou redécoupé par `--annexes`) est lui-même ce lieu."""
    doc, b = AN.lire(chemin); f = source(nom)
    if not doc.get('simple'): return doc, bytes(b)
    secours = 'reprendre les deux dans Git, du même commit, ou rebâtir le lieu (`python3 tools/lieux/lieu.py %s`)' % nom
    if not os.path.exists(f): raise SystemExit('%s : le paquet porte des photos et %s manque : %s' % (nom, f, secours))
    brut = zlib.decompress(open(f, 'rb').read()); n = struct.unpack('<I', brut[4:8])[0]; s, o = json.loads(brut[8:8 + n]), 8 + n; gardes = {}
    for k, l in s['gardes']: gardes[k] = brut[o:o + l]; o += l
    ici, avant = morceaux(doc), bytearray(s['long'])
    for k, (p, l) in tous(s['doc']):
        v = gardes[k] if k in gardes else bytes(b[ici[k][0]:sum(ici[k])]) if k in ici else b''
        if len(v) == l: avant[p:p + l] = v
    autres = [k for k in {**doc, **s['doc']} if k not in ('version', 'simple', 'tex', 'mailles', 'inst') and (sans_grain(doc) if k == 'mats' else doc.get(k)) != (sans_grain(s['doc']) if k == 'mats' else s['doc'].get(k))]      # ce que les photos ne touchent pas : retouché dans le paquet, il serait perdu
    if autres or empreinte(s['doc'], avant) != s['sha256']: raise SystemExit('%s : le paquet et %s ne vont pas ensemble : %s' % (nom, f, secours))
    return s['doc'], bytes(avant)


def noter(nom, doc, b, chemin):
    """Garde de `doc`, `b` (le lieu d'avant) ce que le paquet à photos `chemin` n'a plus."""
    apres, c = AN.lire(chemin); ici = morceaux(apres); gardes = [(k, b[o:o + l]) for k, (o, l) in morceaux(doc).items() if k not in ici or b[o:o + l] != c[ici[k][0]:sum(ici[k])]]
    j = texte({'doc': doc, 'long': len(b), 'gardes': [[k, len(v)] for k, v in gardes], 'sha256': empreinte(doc, b)})
    fiches.ecrire(source(nom), zlib.compress(b'AVP1' + struct.pack('<I', len(j)) + j + b''.join(v for _, v in gardes), 9))
    return os.path.getsize(source(nom))
