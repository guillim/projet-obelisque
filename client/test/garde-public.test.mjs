// Garde du dépôt public (T157) : chaque contrôle de garde-public.mjs échoue sur un échantillon fautif et se tait sur son témoin.
// Les échantillons sont écrits dans un dépôt Git temporaire, jamais ici, et les fausses clés sont faites de morceaux joints :
// ce fichier ne porte aucune forme de clé (ni pour la garde, ni pour la protection de GitHub à la poussée).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adressePerso, chercher, garde, metadonnees, nomRisque, REMEDE } from './garde-public.mjs';

const j = (...m) => m.join(''), A = n => 'aB3dE5gH7jK9mN1pQ2rS4tU6vW8xY0zC'.repeat(8).slice(0, n), H = n => '0a1b2c3d4e5f6789'.repeat(12).slice(0, n);
const PERSO = j('camille.martin', '@', 'courriel-prive', '.fr'), DOSSIER = j('/Us', 'ers/', 'camille');

// sorte attendue → [échantillon fautif, témoin de même allure qui ne doit rien donner]
const CAS = {
  'clé privée': [j('-----BEGIN OPENSSH PRIV', 'ATE KEY-----'), j('-----BEGIN PUB', 'LIC KEY-----')],
  'clé Anthropic': [j('sk-', 'ant-', 'api03-', A(40)), j('sk-', 'ant-', 'court')],
  'clé OpenAI': [j('sk-', 'proj-', A(40)), j('sk-', 'proj-', 'court')],
  'jeton GitHub': [j('gh', 'p_', A(36)), j('gh', 'p_', A(12))],
  'jeton Slack': [j('xo', 'xb-', '1234567890-', A(24)), j('xo', 'xb-', '12')],
  'clé AWS': [j('AK', 'IA', 'ABCDEFGH12345678'), j('AK', 'IA', 'ABCDEFGH1234')],
  'clé Google': [j('AI', 'za', A(35)), j('AI', 'za', A(20))],
  'clé Render': [j('rn', 'd_', A(32)), j('rn', 'd_', A(8))],
  'clé Cloudflare': [j('CLOUDFLARE_API_', 'TOKEN=', A(40)), j('CLOUDFLARE_API_', 'TOKEN=', '<à mettre dans les réglages>')],
  'clé Stripe': [j('sk_', 'live_', A(28)), j('sk_', 'live_', A(6))],
  'jeton JWT': [j('ey', 'J', A(20), '.ey', 'J', A(30), '.', A(40)), j('ey', 'J', A(20), '.', A(40))],
  'mot de passe dans une adresse': [j('postgres:', '//jeu:', A(16), '@', 'db.interne.fr/obelisque'), j('postgres:', '//jeu:', 'password', '@', 'db.interne.fr/obelisque')],
  'adresse e-mail': [`contact : ${PERSO}`, j('contact : 12345+compte', '@', 'users.noreply.github.com')],
  'dossier personnel': [`${DOSSIER}/projets/mh`, j('/Us', 'ers/', '<nom>/projets et /home/', 'user/projets')],
};

let racine;
const git = (...a) => execFileSync('git', a, { cwd: racine, encoding: 'utf8' }).trim();
const ecrire = (f, c) => { fs.mkdirSync(path.dirname(path.join(racine, f)), { recursive: true }); fs.writeFileSync(path.join(racine, f), c); };
const commit = (msg, mail = j('12345+compte', '@', 'users.noreply.github.com'), committer = mail) => { git('add', '-A');
  execFileSync('git', ['commit', '-q', '--allow-empty', '-m', msg], { cwd: racine, env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_NAME: 'c', GIT_COMMITTER_EMAIL: committer } }); return git('rev-parse', 'HEAD'); };
// rien que des listes vides
const propre = g => ['contenu', 'noms', 'images', 'auteurs', 'messages'].every(k => g[k].length === 0);

beforeAll(() => {
  racine = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-public-'));
  git('init', '-q'); ecrire('LISEZMOI.md', 'Un dépôt sans rien de sensible.\n'); commit('Premier commit');
});
afterAll(() => fs.rmSync(racine, { recursive: true, force: true }));
// chaque essai repart du premier commit, arbre vide de tout échantillon
const remise = base => { git('reset', '-q', '--hard', base); git('clean', '-qfdx'); };

// Segment EXIF d'un JPEG : IFD0 d'une entrée (tag donné), puis une IFD annexe d'une entrée à l'octet 26.
function jpegExif(tag, type, n, valeur, annexe) {
  const t = Buffer.alloc(64); t.write('II*\0', 0, 'latin1'); t.writeUInt32LE(8, 4); t.writeUInt16LE(1, 8);
  t.writeUInt16LE(tag, 10); t.writeUInt16LE(type, 12); t.writeUInt32LE(n, 14); if (typeof valeur === 'number') t.writeUInt32LE(valeur, 18); else t.write(valeur, 18, 'latin1');
  if (annexe) { t.writeUInt16LE(1, 26); t.writeUInt16LE(annexe, 28); t.writeUInt16LE(2, 30); t.writeUInt32LE(2, 32); t.write('N\0', 36, 'latin1'); }
  const seg = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), t]), tete = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 0]); tete.writeUInt16BE(seg.length + 2, 4);
  return Buffer.concat([tete, seg, Buffer.from([0xff, 0xd9])]);
}

describe('garde du dépôt public', () => {
  let base;
  beforeAll(() => { base = git('rev-parse', 'HEAD'); });

  it('un dépôt propre passe les cinq contrôles (témoin)', () => {
    const g = garde({ racine, exceptions: [] });
    expect(propre(g)).toBe(true); expect(g.fichiers).toBe(1); expect(g.commits).toBe(1);
  });

  it('1. chaque sorte de clé, jeton, adresse ou dossier personnel dans un fichier suivi : fichier, ligne et sorte, jamais la valeur', () => {
    remise(base);
    const sortes = Object.keys(CAS);
    sortes.forEach((s, k) => { ecrire(`cas/f${k}.md`, `ligne 1\nligne 2\nvaleur = "${CAS[s][0]}"\n`); ecrire(`temoins/f${k}.md`, `ligne 1\nvaleur = "${CAS[s][1]}"\n`); });
    git('add', '-A');
    const g = garde({ racine, exceptions: [] });
    expect(g.contenu.map(x => `${x.ou} : ${x.sorte}`).sort()).toEqual(sortes.map((s, k) => `cas/f${k}.md:3 : ${s}`).sort());
    const dit = JSON.stringify(g);
    for (const s of sortes) expect(dit.includes(CAS[s][0]), s).toBe(false);
    expect(dit).not.toContain('camille'); expect(dit).not.toContain(A(12));
    // retiré de l'index, le même fichier resté sur le disque n'est plus lu : seuls les fichiers suivis comptent
    git('rm', '-rq', '--cached', 'cas');
    expect(propre(garde({ racine, exceptions: [] }))).toBe(true);
  });

  it('1. dans un fichier binaire aussi, avec la position en octets', () => {
    remise(base);
    ecrire('outil/cache.pyc', Buffer.concat([Buffer.from([0, 1, 2, 0, 255, 0]), Buffer.from(`${DOSSIER}/mh.py\0\0${CAS['clé Render'][0]}\0`, 'latin1')]));
    ecrire('outil/temoin.bin', Buffer.concat([Buffer.from([0, 1, 2, 0, 255, 0]), Buffer.from(j('a', '@', 'b.cd\0/home/', 'user/x\0'), 'latin1')]));
    git('add', '-A');
    expect(garde({ racine, exceptions: [] }).contenu.map(x => `${x.ou} : ${x.sorte}`)).toEqual(['outil/cache.pyc (octet 6) : dossier personnel', 'outil/cache.pyc (octet 28) : clé Render']);
  });

  it('1. ce qui ressemble sans en être : adresses SSH, versions de paquets, images @2x, ports, adresses réservées', () => {
    const t = [j('git', '@', 'github.com:compte/depot.git'), j('three', '@', '0.187.0'), j('icone', '@', '2x.png'), j('node_modules/', '@', 'types/node'),
      j('http:', '//localhost:', '2600/', '@', 'x'), j('wss:', '//hote:', '443', '@', 'x'), j('quelqu.un', '@', 'example.com'), j('root', '@', 'localhost'), j('moi', '@', 'poste.local'),
      j('nore', 'ply', '@', 'anthropic.com'), j('/home/', 'runner/work'), j('C:\\Us', 'ers\\', 'Public')].join('\n');
    expect(chercher(t)).toEqual([]);
    expect(chercher(j('C:\\Us', 'ers\\', 'camille\\jeu')).map(x => x.sorte)).toEqual(['dossier personnel']);
    expect(chercher(j('/ho', 'me/', 'camille/jeu')).map(x => x.sorte)).toEqual(['dossier personnel']);
  });

  it('1. une ligne de base64 de 6 Mo est lue en entier, sans retour en arrière qui s\'emballe', () => {
    const t = A(32).repeat(190000), t0 = performance.now();
    expect(chercher(t)).toEqual([]);
    // T223 : la durée est écrite, sans échec (0,1 s au calme) ; des motifs au coût au carré dépasseraient le délai de l'essai (60 s)
    console.log(`ligne de 6 Mo : ${(performance.now() - t0).toFixed(0)} ms`);
    expect(chercher(t + ' ' + CAS['clé AWS'][0]).map(x => x.sorte)).toEqual(['clé AWS']);
  });

  it('2. noms de fichier à risque', () => {
    const risques = ['.env', '.env.local', 'server/.env.production', 'deploy/cle.pem', 'deploy/serveur.key', 'cert.p12', 'credentials.json', 'deploy/credentials', 'id_rsa', 'cles/id_rsa.pub', 'id_ed25519', '.claude/settings.local.json'];
    const sains = ['env.ts', 'client/src/keyboard.ts', 'docs/cles.md', '.claude/settings.json', 'pemmican.txt', 'client/src/environnement.ts'];
    expect(risques.filter(f => !nomRisque(f))).toEqual([]); expect(sains.filter(nomRisque)).toEqual([]);
    remise(base);
    for (const f of [...risques, ...sains]) ecrire(f, 'rien\n');
    git('add', '-A', '-f');
    expect(garde({ racine, exceptions: [] }).noms.map(x => x.ou).sort()).toEqual([...risques].sort());
  });

  it('3. position GPS ou auteur dans une image (EXIF, XMP, texte PNG), y compris une image en base64', () => {
    const gps = jpegExif(0x8825, 4, 1, 26, 1), sansGps = jpegExif(0x0112, 3, 1, 1), auteur = jpegExif(0x013b, 2, 4, 'Cam\0'), auteurVide = jpegExif(0x013b, 2, 4, '   \0');
    expect(metadonnees(gps)).toEqual(['position GPS (EXIF)']); expect(metadonnees(sansGps)).toEqual([]);
    expect(metadonnees(auteur)).toEqual(['auteur (EXIF)']); expect(metadonnees(auteurVide)).toEqual([]);
    const xmp = c => Buffer.from(`\x89PNG\r\n<x:xmpmeta><rdf:RDF><rdf:Description ${c}</rdf:Description></rdf:RDF></x:xmpmeta>`, 'latin1');
    expect(metadonnees(xmp('><dc:creator><rdf:Seq><rdf:li>C</rdf:li></rdf:Seq></dc:creator>'))).toEqual(['auteur (XMP)']);
    expect(metadonnees(xmp('exif:GPSLatitude="48,51.9N">'))).toEqual(['position GPS (XMP)']);
    expect(metadonnees(xmp('xmp:CreatorTool="outil">'))).toEqual([]);
    expect(metadonnees(Buffer.from('\x89PNG\r\n\0\0\0\x08tEXtAuthor\0C', 'latin1'))).toEqual(['auteur (texte PNG)']);
    expect(metadonnees(Buffer.from('\x89PNG\r\n\0\0\0\x08tEXtSoftware\0C', 'latin1'))).toEqual([]);
    remise(base);
    ecrire('img/photo.jpg', gps); ecrire('img/temoin.jpg', sansGps); ecrire('tex/ciel.jpg.txt', auteur.toString('base64')); ecrire('tex/temoin.jpg.txt', sansGps.toString('base64'));
    // hors image, les mêmes octets ne sont pas lus comme une image
    ecrire('img/photo.dat', gps);
    git('add', '-A');
    expect(garde({ racine, exceptions: [] }).images.map(x => `${x.ou} : ${x.sorte}`).sort()).toEqual(['img/photo.jpg : position GPS (EXIF)', 'tex/ciel.jpg.txt : auteur (EXIF)']);
  });

  it('4. adresse personnelle d\'auteur ou de committer depuis --depuis, sans l\'écrire ; les deux commandes du remède', () => {
    remise(base);
    for (const a of [PERSO, j('nore', 'ply', '@', 'github.com'), j('support', '@', 'github.com'), j('moi', '@', 'poste.lan'), j('moi', '@', 'mac.home'), j('root', '@', 'localhost'), j('moi', '@', 'machine')]) expect(adressePerso(a), a.split('@')[1]).toBe(a === PERSO);
    const c1 = commit('Auteur personnel', PERSO, j('nore', 'ply', '@', 'github.com')), c2 = commit('Committer personnel', j('moi', '@', 'poste.local'), PERSO), c3 = commit('Machine', j('moi', '@', 'mac.home'));
    const g = garde({ racine, depuis: base, exceptions: [] });
    expect(g.auteurs.map(x => `${x.ou} : ${x.sorte}`).sort()).toEqual([`${c1.slice(0, 9)} : adresse d'auteur`, `${c2.slice(0, 9)} : adresse de committer`].sort());
    expect(JSON.stringify(g)).not.toContain('camille');
    // --depuis borne la recherche ; sans lui, tout l'historique
    expect(garde({ racine, depuis: c2, exceptions: [] }).auteurs).toEqual([]);
    expect(garde({ racine, exceptions: [] }).auteurs.length).toBe(2);
    expect(c3).not.toBe(c2);
    const r = REMEDE(base);
    expect(r).toContain('git config user.email'); expect(r).toContain(`git rebase -r ${base.slice(0, 12)} --exec 'git commit --amend --no-edit --reset-author'`);
    // l'exception d'un commit le fait taire, et elle est rendue pour être affichée
    const e = [{ ou: c1.slice(0, 9), sorte: 'adresse d\'auteur', raison: 'essai' }], ge = garde({ racine, depuis: base, exceptions: e });
    expect(ge.auteurs.map(x => x.ou)).toEqual([c2.slice(0, 9)]); expect(ge.servies).toEqual(e);
  });

  it('5. clé ou adresse dans un message de commit depuis --depuis', () => {
    remise(base);
    const c1 = commit(`Réglage du serveur\n\nclé d'essai : ${CAS['clé Render'][0]}`), c2 = commit(`Relu avec ${PERSO}`), c3 = commit(j('Sans rien\n\nCo-Authored-By: X <nore', 'ply', '@', 'anthropic.com>'));
    const g = garde({ racine, depuis: base, exceptions: [] });
    expect(g.messages.map(x => `${x.ou} : ${x.sorte}`).sort()).toEqual([`${c1.slice(0, 9)} (ligne 3 du message) : clé Render`, `${c2.slice(0, 9)} (ligne 1 du message) : adresse e-mail`].sort());
    expect(JSON.stringify(g)).not.toContain(A(12)); expect(JSON.stringify(g)).not.toContain('camille');
    expect(garde({ racine, depuis: c2, exceptions: [] }).messages).toEqual([]);
    expect(c3).not.toBe(c2);
  });

  it('une exception de fichier ne vaut que pour son fichier et sa sorte', () => {
    remise(base);
    ecrire('tiers/LICENCE.txt', `Copyright ${PERSO}\n${CAS['clé AWS'][0]}\n`); ecrire('autre.md', `${PERSO}\n`);
    git('add', '-A');
    const g = garde({ racine, exceptions: [{ ou: 'tiers/LICENCE.txt', sorte: 'adresse e-mail', raison: 'essai' }] });
    expect(g.contenu.map(x => `${x.ou} : ${x.sorte}`)).toEqual(['autre.md:1 : adresse e-mail', 'tiers/LICENCE.txt:2 : clé AWS']);
  });
});

// B374 : le crochet du dépôt, lancé par un vrai `git push` vers un dépôt nu temporaire.
describe('crochet pre-push', () => {
  const RACINE = path.resolve(import.meta.dirname, '../..');
  let dossier, clone, nu;
  const g = (...a) => execFileSync('git', a, { cwd: clone, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const poser = (f, c) => { fs.mkdirSync(path.dirname(path.join(clone, f)), { recursive: true }); fs.writeFileSync(path.join(clone, f), c); };
  const signer = (msg, mail = j('12345+compte', '@', 'users.noreply.github.com')) => { g('add', '--all', '--', '.', ':!client', ':!.githooks');
    execFileSync('git', ['commit', '-q', '--allow-empty', '-m', msg], { cwd: clone, env: { ...process.env, GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: mail, GIT_COMMITTER_NAME: 'c', GIT_COMMITTER_EMAIL: mail } }); };
  // { ok, texte } : le push est-il passé, et qu'a-t-il dit ?
  const pousser = (ref = 'HEAD:refs/heads/essai') => { try { g('push', '-q', 'origin', ref); return { ok: true, texte: '' }; } catch (e) { return { ok: false, texte: String(e.stderr) }; } };
  const arrivé = () => execFileSync('git', ['for-each-ref', '--format=%(objectname)'], { cwd: nu, encoding: 'utf8' });

  beforeAll(() => {
    dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'garde-push-')); clone = path.join(dossier, 'clone'); nu = path.join(dossier, 'nu.git');
    execFileSync('git', ['init', '-q', '--bare', nu]); execFileSync('git', ['init', '-q', clone]);
    poser('client/test/garde-public.mjs', fs.readFileSync(path.join(RACINE, 'client/test/garde-public.mjs')));
    poser('.githooks/pre-push', fs.readFileSync(path.join(RACINE, '.githooks/pre-push'))); fs.chmodSync(path.join(clone, '.githooks/pre-push'), 0o755);
    g('config', 'core.hooksPath', '.githooks'); g('remote', 'add', 'origin', nu);
    poser('LISEZMOI.md', 'Rien de sensible.\n'); signer('Premier commit');
  });
  afterAll(() => fs.rmSync(dossier, { recursive: true, force: true }));

  it('le crochet versionné est exécutable ; un envoi propre passe', () => {
    expect(fs.statSync(path.join(RACINE, '.githooks/pre-push')).mode & 0o111).not.toBe(0);
    expect(pousser()).toEqual({ ok: true, texte: '' });
  });
  it('refuse, sans écrire la valeur, ce qu\'un push publierait, même effacé depuis, et rien n\'arrive', () => {
    const base = g('rev-parse', 'HEAD'), avant = arrivé();
    const essais = [
      ['adresse e-mail', () => { poser('a.txt', `contact : ${PERSO}\n`); signer('ajout'); fs.rmSync(path.join(clone, 'a.txt')); signer('retrait'); }],
      ['adresse d\'auteur', () => signer('signé à mon nom', PERSO)],
      ['dossier personnel', () => signer(`copié de ${DOSSIER}/essai`)],
      ['nom à risque', () => { poser('.env', 'A=1\n'); signer('réglages'); }],
      ['position GPS (XMP)', () => { poser('photo.jpg', 'xx exif:GPSLatitude="48,8N" xx'); signer('photo'); }],
    ];
    for (const [sorte, faire] of essais) {
      faire();
      const r = pousser();
      expect(r.ok, sorte).toBe(false);
      expect(r.texte, sorte).toContain('Envoi refusé'); expect(r.texte, sorte).toContain(sorte);
      expect(r.texte).not.toContain(PERSO); expect(r.texte).not.toContain(DOSSIER);
      expect(arrivé()).toBe(avant);
      g('reset', '-q', '--hard', base);
    }
  });
  it('ce que le dépôt distant a déjà n\'est pas relu ; une étiquette signée à un nom et la suppression d\'une branche', () => {
    g('config', 'core.hooksPath', 'aucun'); signer(`déjà publié : ${PERSO}`); expect(pousser().ok).toBe(true); g('config', 'core.hooksPath', '.githooks');
    signer('suite propre'); expect(pousser().ok).toBe(true);
    execFileSync('git', ['tag', '-a', 'v1', '-m', 'version'], { cwd: clone, env: { ...process.env, GIT_COMMITTER_NAME: 'c', GIT_COMMITTER_EMAIL: PERSO } });
    expect(pousser('refs/tags/v1').texte).toContain('adresse e-mail');
    expect(pousser(':refs/heads/essai').ok).toBe(true);
  });
});
