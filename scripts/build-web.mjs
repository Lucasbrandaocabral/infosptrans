// Copia os arquivos do app para www/, a pasta que vai dentro do APK.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'www');
const itens = ['index.html', 'manifest.webmanifest', 'sw.js', 'css', 'js', 'icons'];

rmSync(destino, { recursive: true, force: true });
mkdirSync(destino);
for (const item of itens) cpSync(join(raiz, item), join(destino, item), { recursive: true });
console.log(`App copiado para ${destino}`);
