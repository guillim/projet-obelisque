// T564 : le bouton MONTER garde le même mot devant une voiture et devant une trottinette ; son icône et son nom lu doivent changer.
import { expect, it, vi } from 'vitest';
const H = vi.hoisted(() => ({ hud: null as null | (() => void), usage: null as unknown, btn: { innerHTML: 'VOITURE', aria: '', classList: { toggle() {} }, setAttribute(_: string, v: string) { this.aria = v; } } }));
const classes = { classList: { toggle: () => {} } };
vi.mock('../src/jeu/actions', () => ({ action: (a: { hud: () => void }) => { H.hud = a.hud; } }));
vi.mock('../src/jeu/monde', () => ({ body: classes, cars: [{ s: { vf: 0 }, drift: { t: 0 } }], el: () => H.btn, meBody: { fly: { ph: 0 } }, exitBtn: classes }));
vi.mock('../src/jeu/voiture', () => ({ driving: 0, enterCar: () => {}, exitCar: () => {}, exitBtn: classes, mode: 'foot', nearCar: 0, usageMonter: () => H.usage }));
vi.mock('../src/jeu/calins', () => ({ lulled: () => false }));
vi.mock('../src/jeu/icones', () => ({ icone: (i?: string) => `<${i}>` }));

it('voiture → trottinette → voiture : l\'icône suit, le mot reste MONTER', async () => {
  await import('../src/jeu/actions/voiture');
  H.usage = { libelle: () => 'MONTER', aria: () => 'Monter sur la trottinette', icone: 'trott' }; H.hud!();
  expect(H.btn.innerHTML).toBe('<trott><b>MONTER</b>'); expect(H.btn.aria).toBe('Monter sur la trottinette');
  H.usage = null; H.hud!();
  expect(H.btn.innerHTML).toBe('<monter><b>MONTER</b>'); expect(H.btn.aria).toBe('Monter en voiture');
});
