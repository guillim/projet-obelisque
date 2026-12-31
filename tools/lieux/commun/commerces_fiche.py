"""T651 : les commerces d'un lieu décrits dans sa propre fiche, `style.boutiques`, au lieu d'une ligne de plus dans les tables communes
(`boutiques.BOUTIQUES`, `enseignes_rue.RUE`) : six lieux bâtis en même temps n'écrivent plus dans le même fichier. `style.commerces` dit toujours où
([côté, début, fin, clef]) et peut nommer une clef d'ici comme une clef commune. Un même vrai commerce garde le même nom partout : avant
d'en écrire un, regarder `docs/lieux/commerces.md` ; une clef déjà prise par un autre dessin arrête la construction.

Une entrée : { `metier` (clef de `pieces_vitrine.METIERS`), `rang` 'P', 'E' ou 'T' (fond de 1,3, 0,9 ou 0,62 m), `c` bois de la devanture,
  `nom` (texte de l'enseigne, jamais le vrai) ou `ens` (enseigne commune déjà dessinée), `fond`, `lettres` (teintes de l'enseigne), `genre` 'baton', 'main' ou 'plume',
  `graisse`, `ecart`, `pente`, `part`, `embleme` (nom d'un dessin d'`enseignes_rue`), `teinte_embleme`, `filet`,
  `store` (couleur ; le nom passe sur le lambrequin), `drapeau` (clef de `DRAPEAUX`), `porte` (0 à 1, null : aucune), `pierre`, `bas` (allège),
  `cadre`, `pieces`, `vitrine` (fond de vitrine), `rang0` (où prendre pièces et fond dans le métier), `terrasse` }."""
import boutiques as BO
import enseignes_rue as ER
import pieces_vitrine as PV

GENRES = ('baton', 'main', 'plume')
CLEFS = {'metier', 'rang', 'c', 'nom', 'ens', 'fond', 'lettres', 'genre', 'graisse', 'ecart', 'pente', 'part', 'embleme', 'teinte_embleme', 'filet', 'store', 'drapeau', 'porte', 'pierre', 'bas', 'cadre', 'pieces', 'vitrine', 'rang0', 'terrasse'}


def _t(v): return tuple(v) if v is not None else None


def enseigne(q):
    """La ligne d'`enseignes_rue.RUE` d'une entrée qui porte un `nom`."""
    assert q.get('genre', 'baton') in GENRES, 'genre de lettres inconnu : %s' % q.get('genre')
    emb = getattr(ER, q['embleme']) if q.get('embleme') else None
    return ER.E(q['nom'], _t(q.get('fond', q['c'])), _t(q.get('lettres', ER.BLANC)), q.get('genre', 'baton'), q.get('graisse', 0.18), q.get('ecart', 0.22), q.get('pente', 0.0), q.get('part', 0.64), emb, _t(q.get('teinte_embleme')), _t(q.get('filet')))


def boutique(cle, q):
    """La ligne de `boutiques.BOUTIQUES` d'une entrée."""
    assert q['metier'] in PV.METIERS, 'métier inconnu pour %s : %s' % (cle, q['metier'])
    assert not (q.get('nom') and q.get('ens')), '%s : `nom` (enseigne d\'ici) ou `ens` (enseigne commune), pas les deux' % cle
    assert q.get('ens') is None or q['ens'] in ER.RUE, '%s : enseigne commune inconnue, %s' % (cle, q.get('ens'))
    assert not q.get('store') or q.get('nom') or q.get('ens'), '%s : un store porte le nom sur son lambrequin, il lui faut `nom` ou `ens`' % cle
    assert q.get('drapeau') is None or q['drapeau'] in ER.DRAPEAUX, '%s : drapeau inconnu, %s' % (cle, q.get('drapeau'))
    return BO.B(q['metier'], q.get('rang', 'T'), _t(q['c']), cle if q.get('nom') else q.get('ens'), q.get('rang0', 0), q.get('porte', 0.5), bool(q.get('pierre')), _t(q.get('store')), q.get('drapeau'), q.get('bas', 0.42),
                _t(q.get('cadre')), _t(q.get('pieces')), q.get('vitrine'), None, _t(q.get('terrasse')))


def inscrire(table):
    """Ajoute les commerces de `style.boutiques` aux tables communes, le temps d'une construction. Rend leurs clefs."""
    for cle, q in table.items():
        inconnues = set(q) - CLEFS
        assert not inconnues, '%s : champs inconnus %s' % (cle, sorted(inconnues))
        b = boutique(cle, q)
        assert BO.BOUTIQUES.get(cle, b) == b, 'clef de commerce déjà prise par un autre dessin : ' + cle
        if q.get('nom'):
            e = enseigne(q)
            assert ER.RUE.get(cle, e) == e, 'clef d\'enseigne déjà prise par un autre dessin : ' + cle
            ER.RUE[cle] = e
        BO.BOUTIQUES[cle] = b
    return list(table)
