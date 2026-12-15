// Variante légère : Three.js est servi à part par le serveur (import map vers /vendor/three), le fichier ne contient que le code du jeu.
import { build } from 'vite';
import fs from 'node:fs';
await build({ build: { outDir: 'dist-cdn', rollupOptions: { external: [/^three/] } }, logLevel: 'warn' });
const V = JSON.parse(fs.readFileSync('node_modules/three/package.json', 'utf8')).version;
const map = `<script type="importmap">{"imports":{"three":"/vendor/three/build/three.module.js","three/addons/":"/vendor/three/examples/jsm/"}}</script>`;
let html = fs.readFileSync('dist-cdn/index.html', 'utf8');
html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + map);
fs.writeFileSync('dist-cdn/index.html', html);
console.log('dist-cdn/index.html', html.length, 'octets');
