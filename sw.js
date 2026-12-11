// Deixa o app funcionando sem internet.
// Ao mudar qualquer arquivo do app, aumente a versão para os celulares baixarem a nova.
const VERSAO = 'meu-bilhete-v2';

const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './js/app.js',
  './js/armazenamento.js',
  './js/bilhete.js',
  './js/dinheiro.js',
  './js/tarifas.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(VERSAO)
      .then((cache) => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== VERSAO).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Responde com a cópia salva e atualiza em segundo plano quando há internet.
self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  evento.respondWith(
    caches.open(VERSAO).then(async (cache) => {
      const salvo = await cache.match(request, { ignoreSearch: true });
      const daRede = fetch(request)
        .then((resposta) => {
          if (resposta.ok) cache.put(request, resposta.clone());
          return resposta;
        })
        .catch(() => salvo ?? cache.match('./index.html'));
      if (salvo) {
        evento.waitUntil(daRede.catch(() => {}));
        return salvo;
      }
      return daRede;
    }),
  );
});
