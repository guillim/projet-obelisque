// T131 : SE CONNECTER n'est actif que là où un serveur de jeu peut répondre.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { connect, disconnect, HOTES_JEU, serveurPossible } from '../src/net';

afterEach(() => { disconnect(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('serveurPossible', () => {
  it('accepte le fichier local, la machine et le réseau privé', () => {
    expect(serveurPossible('file:', '')).toBe(true);
    for (const h of ['localhost', '127.0.0.1', '[::1]', 'mac.local', '192.168.1.20', '10.0.0.5', '172.16.0.1', '172.31.255.254']) expect(serveurPossible('http:', h), h).toBe(true);
  });
  it('refuse les pages publiques et les adresses voisines des plages privées', () => {
    for (const h of ['guillim.github.io', 'claude.ai', 'abc.claudeusercontent.com', '172.15.0.1', '172.32.0.1', '192.169.0.1', '11.0.0.1', '8.8.8.8', '10.exemple.fr', 'localhost.exemple.fr'])
      expect(serveurPossible('https:', h), h).toBe(false);
    expect(serveurPossible('blob:', '')).toBe(false);
  });
  it('accepte un hôte de la liste, vide tant qu\'aucun serveur n\'est déployé', () => {
    expect(HOTES_JEU).toEqual([]);
    expect(serveurPossible('https:', 'jeu.exemple.fr', ['jeu.exemple.fr'])).toBe(true);
    expect(serveurPossible('https:', 'autre.exemple.fr', ['jeu.exemple.fr'])).toBe(false);
  });
});

describe('page publique', () => {
  const essai = (hostname: string) => {
    vi.useFakeTimers();
    const ouvertes: string[] = [], echec = vi.fn();
    vi.stubGlobal('location', { protocol: 'https:', hostname, host: hostname });
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('WebSocket', class { constructor(u: string) { ouvertes.push(u); } close() {} });
    connect(() => ({}), echec);
    vi.runAllTimers();
    return { ouvertes, echec };
  };
  it('connect() n\'ouvre aucune connexion et le dit', () => {
    const { ouvertes, echec } = essai('guillim.github.io');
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
