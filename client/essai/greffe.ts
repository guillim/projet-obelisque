/* Page d'essai du match (T1464) : la greffe de l'écran sur l'index.html du jeu, comme charge/greffe.ts. À part de vite.config.ts,
   qui lance Git. */
const TITRE = 'PSG – Arsenal, essai';
const RECHERCHE = 'Essai sur téléphone d’un match de football en 3D, PSG contre Arsenal : on court avec le pouce gauche et l’on passe, tire et tacle d’un trait à droite. À la fin, un écran donne les images par seconde et les traits reconnus.';

/** Remplace une fois et une seule : si index.html change, la construction s'arrête au lieu de publier une page bancale. */
function mettre(html: string, quoi: RegExp, par: string): string {
  const n = html.match(new RegExp(quoi.source, quoi.flags + 'g'))?.length ?? 0;
  if (n !== 1) throw new Error(`T1464 : ${quoi} trouvé ${n} fois dans index.html`);
  return html.replace(quoi, () => par);
}
export function pageDEssai(html: string, ecran: string): string {
  // l'aperçu dans les messageries et la description du jeu parlent de Paris et renvoient au site public : pas ici
  let h = html.replace(/<meta (?:name="(?:description|claude:search|twitter:[\w:]+)"|property="og:[\w:]+")[^>]*>\n/g, '').replace(/<!-- T1261[\s\S]*?-->\n/, '');
  h = mettre(h, /<title>[^<]*<\/title>/, `<title>${TITRE}</title>
<meta name="claude:search" content="${RECHERCHE}">
<!-- Rien ne sort du téléphone : la page ne peut appeler que les fichiers posés à côté d'elle. -->
<meta http-equiv="Content-Security-Policy" content="connect-src 'self' data: blob:">
<link rel="icon" href="data:,">`);
  // ces deux-là vont chercher la version publiée du jeu et y emmènent : pas ici
  h = mettre(h, /<script id="maj">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<script id="recharge">[\s\S]*?<\/script>\n/, '');
  h = mettre(h, /<body class="foot">/, `<body class="foot">\n${ecran}`);
  return mettre(h, /\/src\/main\.ts/, '/essai/page.ts');
}
