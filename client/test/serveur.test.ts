// T131 : SE CONNECTER n'est actif que là où un serveur de jeu peut répondre.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SERVEUR_PUBLIC } from '@shared/proto';
import { adresseServeur, connect, disconnect, reveiller, serveurPossible } from '../src/net';

afterEach(() => { disconnect(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('serveurPossible et adresse du serveur', () => {
  it('accepte le fichier local, la machine et le réseau privé, qui gardent leur propre serveur', () => {
    expect(serveurPossible('file:', '')).toBe(true);
    for (const h of ['localhost', '127.0.0.1', '[::1]', 'mac.local', '192.168.1.20', '10.0.0.5', '172.16.0.1', '172.31.255.254']) {
      expect(serveurPossible('http:', h), h).toBe(true);
      expect(adresseServeur('http:', h, h + ':2567'), h).toBe(`ws://${h}:2567/ws`);
    }
  });
  it('la page GitHub Pages appelle le serveur public, ailleurs', () => {
    expect(serveurPossible('https:', 'guillim.github.io')).toBe(true);
    expect(adresseServeur('https:', 'guillim.github.io', 'guillim.github.io')).toBe(`wss://${SERVEUR_PUBLIC}/ws`);
  });
  it('refuse l\'artefact, les autres pages publiques et les adresses voisines des plages privées', () => {
    for (const h of ['claude.ai', 'abc.claudeusercontent.com', 'autre.github.io', SERVEUR_PUBLIC, '172.15.0.1', '172.32.0.1', '192.169.0.1', '11.0.0.1', '8.8.8.8', '10.exemple.fr', 'localhost.exemple.fr'])
      expect(serveurPossible('https:', h), h).toBe(false);
    expect(serveurPossible('blob:', '')).toBe(false);
  });
});

describe('réveil', () => {
  const essai = (hote: string) => { const f = vi.fn((..._a: unknown[]) => Promise.reject(new Error('hors ligne'))); vi.stubGlobal('fetch', f); reveiller(hote); return f; };
  it('la page publique demande /health sans rien attendre ; une panne reste muette', () => {
    const f = essai('guillim.github.io');
    expect(f.mock.calls.map(c => c[0])).toEqual([`https://${SERVEUR_PUBLIC}/health`]);
  });
  it('ailleurs, aucune requête', () => { expect(essai('localhost').mock.calls).toEqual([]); expect(essai('claude.ai').mock.calls).toEqual([]); });
});

describe('page sans serveur', () => {
  const essai = (hostname: string) => {
    vi.useFakeTimers();
    const ouvertes: string[] = [], echec = vi.fn();
    vi.stubGlobal('location', { protocol: 'https:', hostname, host: hostname });
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('WebSocket', class { constructor(u: string) { ouvertes.push(u); } close() {} });
    connect(() => ({}), echec);
    vi.advanceTimersByTime(1000);
    return { ouvertes, echec };
  };
  it('connect() n\'ouvre aucune connexion et le dit', () => {
    const { ouvertes, echec } = essai('claude.ai');
    expect(ouvertes).toEqual([]);
    expect(echec).toHaveBeenCalledTimes(1);
  });
  it('témoin : sur le réseau local, connect() ouvre la connexion', () => {
    expect(essai('192.168.1.20').ouvertes).toEqual(['wss://192.168.1.20/ws']);
  });
  it('le HTML arrive désactivé, avant tout script', () => {
    const [html] = Object.values(import.meta.glob('../index.html', { query: '?raw', import: 'default', eager: true })) as string[];
    expect(html).toContain('<button class="big alt" id="connect" disabled>SE CONNECTER<small>bientôt disponible</small></button>');
  });
});
