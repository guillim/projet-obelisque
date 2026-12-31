"""T1043 : bâtir chez soi puis tout remettre (docs/lieux/devantures.md, « Construire »). `lieu.py <nom> --essai` note ce que la construction change (fiche et sa version,
catalogue, paquets), `lieu.py --remettre` le défait. La note est dans le dossier Git de l'arbre : jamais suivie, elle part avec lui. Les `.py`, que l'agent écrit, ne sont jamais touchés."""
import hashlib, json, os, shutil, subprocess
import fiches as F

DOSSIERS = lambda: (F.LIEUX, F.CATALOGUE, F.SORTIE)
sceau = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest() if os.path.exists(f) else None


def note():
    """Le dossier de la note : un par arbre de travail."""
    r = subprocess.run(['git', '-C', F.RACINE, 'rev-parse', '--absolute-git-dir'], capture_output=True, text=True)
    if r.returncode: raise SystemExit('--essai et --remettre demandent un arbre Git : %s' % F.RACINE)
    return os.path.join(r.stdout.strip(), 'obelisque-essai')


def ecrits():
    """Les fichiers qu'une construction peut écrire, relatifs à l'arbre."""
    return {os.path.relpath(os.path.join(d, f), F.RACINE) for D in DOSSIERS() for d, _, N in os.walk(D) if not d.endswith('__pycache__') for f in N if not f.endswith(('.py', '.provisoire'))}


def bilan(d):
    """{fichier changé depuis la copie d'avant: son empreinte maintenant}, écrit dans la note ; la copie ne garde que ceux-là."""
    vieux = os.path.join(d, 'avant'); apres = {}
    for f in sorted({os.path.relpath(os.path.join(q, n), vieux) for q, _, N in os.walk(vieux) for n in N} | ecrits()):
        a, b = sceau(os.path.join(vieux, f)), sceau(os.path.join(F.RACINE, f))
        if a != b: apres[f] = b
        elif a: os.remove(os.path.join(vieux, f))
    F.ecrire(os.path.join(d, 'note.json'), json.dumps(apres)); return apres


def essayer(batir):
    """Lance `batir()` et garde l'état d'avant de chaque fichier changé, même si elle échoue. Un essai non remis l'est d'abord : on revient toujours à l'état d'avant le premier."""
    remettre(dire=lambda *_: None); d = note(); shutil.rmtree(d, ignore_errors=True)
    for f in ecrits(): q = os.path.join(d, 'copie', f); os.makedirs(os.path.dirname(q), exist_ok=True); shutil.copy2(os.path.join(F.RACINE, f), q)
    os.rename(os.path.join(d, 'copie'), os.path.join(d, 'avant'))                # entière, ou pas là : une construction tuée se remet aussi
    try: return batir()
    finally: bilan(d)


def remettre(dire=print):
    """Rend chaque fichier noté à son état d'avant. Un fichier repris à la main depuis l'essai arrête tout, avant d'avoir rien touché."""
    d = note(); f = os.path.join(d, 'note.json'); vieux = lambda q: os.path.join(d, 'avant', q); ici = lambda q: os.path.join(F.RACINE, q)
    if not os.path.isdir(os.path.join(d, 'avant')): dire('aucun essai à remettre'); return
    apres = json.load(open(f, encoding='utf-8')) if os.path.exists(f) else bilan(d)
    if repris := [q for q, s in apres.items() if sceau(ici(q)) not in (s, sceau(vieux(q)))]:
        raise SystemExit('rien n\'est remis, changés à la main depuis l\'essai : %s\nmettre ce changement de côté, `git checkout` ces fichiers, puis relancer --remettre' % ', '.join(repris))
    for q in apres:
        if os.path.exists(vieux(q)): F.ecrire(ici(q), open(vieux(q), 'rb').read())
        elif os.path.exists(ici(q)): os.remove(ici(q))
    shutil.rmtree(d); dire('remis comme avant l\'essai : %d fichier%s' % (len(apres), 's' * (len(apres) > 1)))
