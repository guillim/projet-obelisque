// T303 : tout ce qui se charge après le début du jeu (paquets de `public/tex/`, zones de `public/zones/`) reste sous la limite du
// propriétaire, 15 Mo, comptée comme le téléphone le télécharge : en gzip, tel que le site sert ces fichiers de texte (décision de
// l'orchestrateur, 25 déc. ; la taille des fichiers eux-mêmes est affichée à côté). Sans navigateur.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public'), LIMITE = 15_000_000;
/** Fichiers d'un dossier de `public/`, avec leur taille et leur taille en gzip (niveau 6, celui d'un serveur ordinaire). */
const peser = dossier => fs.readdirSync(path.join(PUBLIC, dossier)).map(nom => { const b = fs.readFileSync(path.join(PUBLIC, dossier, nom)); return { nom: `${dossier}/${nom}`, brut: b.length, gzip: zlib.gzipSync(b, { level: 6 }).length }; });

describe('poids de ce qui se charge après le début du jeu (T303)', () => {
  it('paquets et zones : moins de 15 Mo téléchargés', () => {
    const f = [...peser('tex'), ...peser('zones')], brut = f.reduce((a, x) => a + x.brut, 0), gzip = f.reduce((a, x) => a + x.gzip, 0);
    if (process.env.POIDS_MESURE) process.stderr.write(`${f.length} fichiers, ${brut} octets, ${gzip} téléchargés\n` + f.sort((a, b) => b.gzip - a.gzip).slice(0, 8).map(x => `  ${x.nom} ${x.brut} → ${x.gzip}`).join('\n') + '\n');
    expect(f.length).toBeGreaterThan(20);
    expect(gzip).toBeLessThan(LIMITE);
    // la mesure compte bien une compression : ces fichiers sont du texte en base64, qui ne tombe jamais sous les trois quarts de
    // sa taille ni au-dessus d'elle ; une mesure qui lirait autre chose (dossier vide, fichiers déjà compressés) sort de là
    expect(gzip / brut).toBeGreaterThan(0.5); expect(gzip / brut).toBeLessThan(0.8);
  }, 60000);
});
