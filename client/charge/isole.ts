/* Page de charge (T1100) : rien ne sort du téléphone. Le jeu demande ses records et la version publiée ;
   ici, seuls les paquets posés à côté de la page (tex/) sont lus, le reste répond « absent » sans quitter la page. */
const demander = window.fetch.bind(window);
window.fetch = (quoi, options) => {
  const u = new URL(quoi instanceof Request ? quoi.url : String(quoi), document.baseURI);
  if (/^(blob|data):$/.test(u.protocol) || (u.origin === location.origin && /\/tex\/[^/]+$/.test(u.pathname))) return demander(quoi, options);
  return Promise.resolve(new Response('', { status: 404 }));
};
export {};
