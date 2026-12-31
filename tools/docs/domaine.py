#!/usr/bin/env python3
"""Conversion d'un doc de domaine trop gros (T1123) : un fichier court, un fichier par sujet, l'histoire à part. Recette : docs/domaines/METHODE.md.

  domaine.py decoupe <ancien.md> <plan.txt> <docs/domaines/nom>     texte déplacé tel quel vers <nom>/histoire/<sujet>.md
  domaine.py assemble <dossier des corps> <docs/domaines/nom>       corps/<sujet>.md + « Files » et « Checks » de l'histoire → <nom>/<sujet>.md
  domaine.py couverture <ancien.md> <docs/domaines/nom>             numéros T/B et noms de fichiers de l'ancien doc retrouvés dans les nouveaux

plan.txt : une ligne « <lignes> <sujet> [<sujet> …] », où <lignes> vaut « 12 », « 12-18 » ou « 12,15,20-22 » (1 = première ligne de l'ancien doc) ;
« # » ouvre un commentaire. Une sous-puce sans entrée hérite des sujets de sa puce mère ; une puce mère est recopiée une fois dans chaque sujet de
ses sous-puces. Un lot qui mêle plusieurs sujets va dans chacun. Toute ligne non vide d'une section « ## » doit avoir un sujet, sinon rien n'est écrit.
"""
import collections, os, re, sys

MAX = 15900
NOMS = r'[\w./*-]+\.(?:ts|mjs|py|c|rs|json|md|html|yml)'

def lis(f): return open(f, encoding='utf8').read()
def ecris(f, t): open(f, 'w', encoding='utf8').write(t)

def decoupe(src, plan, dom):
    L, A, nom = lis(src).split('\n'), {}, os.path.basename(dom)
    for l in lis(plan).split('\n'):
        l = l.split('#')[0].split()
        if not l: continue
        for part in l[0].split(','):
            x, _, y = part.partition('-')
            for n in range(int(x), int(y or x) + 1): A[n] = tuple(l[1:])
    sorties, ordre = collections.defaultdict(lambda: collections.defaultdict(list)), []
    section, pile, emis, sans = None, [], collections.defaultdict(set), []
    for i, l in enumerate(L, 1):
        m = re.match(r'^## (.*)', l)
        if m:
            section, pile = m.group(1), []
            ordre.append(section)
            continue
        if section is None or not l.strip(): continue
        ind = len(l) - len(l.lstrip(' '))
        while pile and pile[-1][0] >= ind: pile.pop()
        suj = A.get(i) or (pile[-1][2] if pile else None)
        if not suj:
            sans.append(i)
            continue
        pile.append((ind, i, suj))
        for s in suj:
            for (_, j, _) in pile:
                if j not in emis[s]:
                    emis[s].add(j)
                    sorties[s][section].append(L[j - 1])
    if sans: sys.exit('lignes sans sujet : ' + ' '.join(map(str, sans)))
    os.makedirs(os.path.join(dom, 'histoire'), exist_ok=True)
    for s, secs in sorted(sorties.items()):
        t = [f'# History of `{nom}`: {s}', '', f'Text moved as it was from `docs/domaines/{nom}.md` by `tools/docs/domaine.py`. Never read by default: search it '
             f'(`grep -n <word> docs/domaines/{nom}/histoire/{s}.md`). The rules in force are in `docs/domaines/{nom}/{s}.md`; a decision replaced by a later one '
             'stays only here. New history is appended at the end.', '']
        for sec in ordre:
            if sec in secs: t += [f'## {sec} (as written before the split)', '', *secs[sec], '']
        ecris(os.path.join(dom, 'histoire', s + '.md'), '\n'.join(t))
        print(s, sum(len(x.encode()) + 1 for x in t))

def section(t, nom):
    m = re.search(r'\n## ' + nom + r'[^\n]*\n(.*?)(?=\n## |\Z)', t, re.S)
    return [l for l in (m.group(1).split('\n') if m else []) if l.strip()]

def coupe(l, n):
    """Coupe une ligne à une ponctuation, referme accents graves et parenthèses, et garde les noms de fichiers perdus (« Also: … »)."""
    if len(l) <= n: return l
    c = l[:n]
    k = max(c.rfind('; '), c.rfind('. '), c.rfind(', '), c.rfind(': '))
    c = c[:k] if k > n * 0.5 else c[:c.rfind(' ')]
    if c.count('`') % 2: c = c[:c.rfind('`')]
    c = c.rstrip(' ,;:(')
    c += ')' * max(0, c.count('(') - c.count(')'))
    noms = [x for x in dict.fromkeys(re.findall('`' + NOMS + '`', l[len(c):])) if x not in c]
    return c + ' …' + (' Also: ' + ', '.join(noms) + '.' if noms else '')

def assemble(corps, dom):
    for f in sorted(os.listdir(corps)):
        s, b = f[:-3], lis(os.path.join(corps, f)).rstrip('\n')
        h = lis(os.path.join(dom, 'histoire', f))
        fich, ess = section(h, 'Files'), section(h, 'Checks')
        for nc, nf in [(nc, nf) for nf in (2000, 600, 420, 300, 220, 160) for nc in (420, 340, 280, 230, 190, 150, 120)]:
            t = b + '\n\n## Files\n\n' + '\n'.join(coupe(l, nf) for l in fich) + '\n'
            if ess: t += f'\n## Checks\n\nOne line per test; what each proves in full: `histoire/{s}.md`, "Checks".\n\n' + '\n'.join(coupe(l, nc) for l in ess) + '\n'
            t += f'\nHistory, measurements and replaced versions: `histoire/{s}.md` (search it, do not read it whole).\n'
            if len(t.encode()) <= MAX: break
        else: sys.exit(f'{s} : le corps est trop gros pour laisser place aux fichiers et aux essais')
        ecris(os.path.join(dom, f), t)
        print(s, len(t.encode()), 'essais coupés à', nc, 'fichiers à', nf)

def couverture(src, dom):
    ancien = lis(src)
    court = lis(dom + '.md')
    sujets = '\n'.join(lis(os.path.join(dom, f)) for f in sorted(os.listdir(dom)) if f.endswith('.md'))
    hd = os.path.join(dom, 'histoire')
    histoire = '\n'.join(lis(os.path.join(hd, f)) for f in sorted(os.listdir(hd)))
    for titre, motif in (('numéros T/B', r'\b[TB]\d{1,4}[a-z]?\b'), ('noms de fichiers', r'(?<=`)' + NOMS + r'(?=`)')):
        tous = sorted(set(re.findall(motif, ancien)))
        perdus = [x for x in tous if x not in court + sujets + histoire]
        loin = [x for x in tous if x not in court + sujets]
        print(f'{titre} : {len(tous)} dans l\'ancien doc, {len(perdus)} introuvables, {len(loin)} seulement dans histoire/')
        if perdus: print('  introuvables : ' + ' '.join(perdus))
        if '-v' in sys.argv: print('  seulement dans histoire/ : ' + ' '.join(loin))
    return

if __name__ == '__main__':
    cmd = {'decoupe': (decoupe, 3), 'assemble': (assemble, 2), 'couverture': (couverture, 2)}.get(sys.argv[1] if len(sys.argv) > 1 else '')
    args = [a for a in sys.argv[2:] if a != '-v']
    if not cmd or len(args) != cmd[1]: sys.exit(__doc__)
    cmd[0](*args)
