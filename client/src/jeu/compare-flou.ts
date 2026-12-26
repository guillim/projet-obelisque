// TEMPORAIRE (T560) : bouton « Flou : oui / non » pour que le propriétaire compare en roulant. À supprimer après son verdict, avec sa
// ligne dans main.ts et son nom dans jeu-domaines.test.ts. Montré seulement avec `?compare=flou`, ou si la page a posé `window.OBELISQUE_COMPARE = 'flou'` avant le jeu.
import { flouActif, setFlou } from '../decor/flou';

if (new URLSearchParams(location.search).get('compare') === 'flou' || (window as { OBELISQUE_COMPARE?: string }).OBELISQUE_COMPARE === 'flou') {
  const b = document.createElement('button'), dire = (): void => { b.textContent = `Flou : ${flouActif() ? 'oui' : 'non'}`; };
  b.id = 'compareFlou'; dire();
  b.style.cssText = 'position:fixed;z-index:3;top:calc(6px + var(--st));left:calc(110px + var(--sl));height:44px;padding:0 14px;border:1px solid #fff9;border-radius:22px;background:#0009;color:#fff;font:700 14px system-ui;touch-action:none';
  b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); setFlou(!flouActif()); dire(); });
  document.body.appendChild(b);
}
