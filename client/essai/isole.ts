/* Page d'essai (T1464) : rien ne sort du téléphone, comme charge/isole.ts. Seuls les paquets posés à côté de la page (tex/, match/)
   sont lus ; le reste (records, comptage, version) répond « absent » sans quitter la page. Un paquet refusé est noté. */
import { noter } from './journal';

const demander = window.fetch.bind(window);
window.fetch = (quoi, options) => {
  const u = new URL(quoi instanceof Request ? quoi.url : String(quoi), document.baseURI);
  if (/^(blob|data):$/.test(u.protocol)) return demander(quoi, options);
  if (u.origin !== location.origin || !/\/(tex|match)\/[^/]+$/.test(u.pathname)) return Promise.resolve(new Response('', { status: 404 }));
  const nom = u.pathname.split('/').pop()!;
  return demander(quoi, options).then(
    r => { if (!r.ok) noter(`${nom} : HTTP ${r.status}`); return r; },
    (e: unknown) => { if ((e as Error)?.name !== 'AbortError') noter(`${nom} : ${(e as Error)?.message ?? e}`); throw e; });
};
addEventListener('error', e => noter(`erreur : ${e.message}`));
addEventListener('unhandledrejection', e => noter(`erreur : ${(e.reason as Error)?.message ?? e.reason}`));
