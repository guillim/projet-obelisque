// Empreintes des fichiers du paquet des personnes (T120, B157) : 16 premiers chiffres hexadécimaux du SHA-256 de chaque fichier de
// client/public/tex/ tel que servi. Une copie locale (paquet-cache.ts) n'est lue ou rangée que si son contenu a cette empreinte.
// Liste tenue égale aux fichiers du dépôt par test/paquet-empreintes.test.ts ; après avoir refait le paquet :
//   EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts      (récrit ce fichier)
export const EMPREINTES: Record<string, string> = {
  'p1-h1-geo.txt': '39979ed5c5d8d6d4',
  'p1-h1-c.ktx2.txt': '2b8fd57b44046a2c',
  'p1-h1-n.ktx2.txt': '72e081df93b2270d',
  'p1-h1-r.ktx2.txt': 'e5545313d5680508',
  'p1-f1-geo.txt': '1ada4eb7f65b29ca',
  'p1-f1-c.ktx2.txt': 'cf32ff605d97c4fc',
  'p1-f1-n.ktx2.txt': '23438fcd40d98b79',
  'p1-f1-r.ktx2.txt': 'a98b2ac97d730977',
  'p1-h2-geo.txt': 'e241be8e93bb0368',
  'p1-h2-c.ktx2.txt': '9e055c2eff2946f5',
  'p1-h2-n.ktx2.txt': 'cd826126d7ebc560',
  'p1-h2-r.ktx2.txt': '6815345ed02ade4e',
  'p1-h3-geo.txt': 'f54454ef344cdd9f',
  'p1-h3-c.ktx2.txt': '415ee7390f805707',
  'p1-h3-n.ktx2.txt': '12b235eaf0f4fd5c',
  'p1-h3-r.ktx2.txt': '83f3463caa7db1cc',
  'p1-f2-geo.txt': 'a7903cfb00d954e5',
  'p1-f2-c.ktx2.txt': '9045387dbf894acb',
  'p1-f2-n.ktx2.txt': 'd78f47b048c10012',
  'p1-f2-r.ktx2.txt': 'ced93e1d9fff8751',
};
