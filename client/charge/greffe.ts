/* Page de charge (T1100) : la greffe de l'écran sur l'index.html du jeu. À part de vite.config.ts, qui lance Git :
   l'essai qui l'importerait tournerait à chaque pull request (T766). */
const TITRE = 'Test de charge';
const RECHERCHE = 'Page de mesure du jeu Obélisque pour téléphone. Elle ajoute des triangles, des appels de dessin, des pixels puis des ombres à la vraie scène du jeu, et dit à partir de quelle charge l’image passe sous 60 puis sous 30 images par seconde. Les résultats restent sur le téléphone.';

/** Remplace une fois et une seule : si index.html change, la construction s'arrête au lieu de publier une page bancale. */
function mettre(html: string, quoi: RegExp, par: string): string {
  const n = html.match(new RegExp(quoi.source, quoi.flags + 'g'))?.length ?? 0;
  if (n !== 1) throw new Error(`T1100 : ${quoi} trouvé ${n} fois dans index.html`);
  return html.replace(quoi, () => par);
}
export function pageDeCharge(html: string, ecran: string): string {
  let h = mettre(html, /<title>[^<]*<\/title>/, `<title>${TITRE}</title>
<!-- Rien ne sort du téléphone : la page ne peut appeler que les fichiers posés à côté d'elle. -->
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' data: blob:">`);
  h = mettre(h, /<meta name="claude:search"[^>]*>/, `<meta name="claude:search" content="${RECHERCHE}">`);
  // ces deux-là vont chercher la version publiée du jeu et y emmènent : pas ici
  h = mettre(h, /<script id="maj">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<script id="recharge">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<body class="foot">/, `<body class="foot">\n${ecran}`);
  return mettre(h, /\/src\/main\.ts/, '/charge/page.ts');
}
