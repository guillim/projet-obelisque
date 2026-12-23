// Empreintes des fichiers du paquet des personnes (T120, B157) : 16 premiers chiffres hexadécimaux du SHA-256 de chaque fichier de
// client/public/tex/ tel que servi. Une copie locale (paquet-cache.ts) n'est lue ou rangée que si son contenu a cette empreinte.
// Liste tenue égale aux fichiers du dépôt par test/paquet-empreintes.test.ts ; après avoir refait le paquet :
//   EMPREINTES=1 npx vitest run test/paquet-empreintes.test.ts      (récrit ce fichier)
export const EMPREINTES: Record<string, string> = {
  'p2-h1-geo.txt': '0be6b56222c3cdeb',
  'p2-h1-c.ktx2.txt': '2b8fd57b44046a2c',
  'p2-h1-n.ktx2.txt': '72e081df93b2270d',
  'p2-h1-r.ktx2.txt': '34ec5544aa077e45',
  'p2-f1-geo.txt': 'bc83b2bf4fcd8e3c',
  'p2-f1-c.ktx2.txt': 'cf32ff605d97c4fc',
  'p2-f1-n.ktx2.txt': '23438fcd40d98b79',
  'p2-f1-r.ktx2.txt': '648b79afedb3963f',
  'p2-h2-geo.txt': '368132be11d6020e',
  'p2-h2-c.ktx2.txt': '5f06b2c47629299e',
  'p2-h2-n.ktx2.txt': 'cd826126d7ebc560',
  'p2-h2-r.ktx2.txt': 'a461ef82f2eec1b8',
  'p2-h3-geo.txt': 'bc2d955018abdfb3',
  'p2-h3-c.ktx2.txt': '415ee7390f805707',
  'p2-h3-n.ktx2.txt': '12b235eaf0f4fd5c',
  'p2-h3-r.ktx2.txt': 'c047471b44ca747b',
  'p2-f2-geo.txt': '282676ecb366940a',
  'p2-f2-c.ktx2.txt': '9045387dbf894acb',
  'p2-f2-n.ktx2.txt': 'd78f47b048c10012',
  'p2-f2-r.ktx2.txt': '868c6f7ef2bce3be',
};
