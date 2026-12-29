// Guarda uma cópia de todos os arquivos no aparelho, para o app abrir sem internet.
// As duas linhas abaixo são escritas por preparar.py. Não edite à mão.
const VERSAO = '98b4fcf20e';
const ARQUIVOS = ["css/estilo.css", "css/movimentos.css", "css/plano.css", "css/player.css", "data/animacoes.json", "data/fundamentos.json", "data/programa.json", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-inteiro-180.png", "icones/icone-inteiro-512.png", "index.html", "js/animacao.js", "js/app.js", "js/backup.js", "js/boneco.js", "js/cena.js", "js/combinacoes.js", "js/dias.js", "js/instalar.js", "js/plano.js", "js/player/ajustes-round.js", "js/player/avisos.js", "js/player/miniatura.js", "js/player/relogio.js", "js/store.js", "js/telas/ajustes.js", "js/telas/aula.js", "js/telas/boasvindas.js", "js/telas/combinacoes.js", "js/telas/espelho.js", "js/telas/fundamentos.js", "js/telas/hoje.js", "js/telas/progresso.js", "js/telas/registro.js", "js/telas/semana.js", "js/telas/treino.js", "js/util.js", "js/vendor/three.module.min.js", "js/visualizador.js", "manifest.json"];

const CAIXA = 'guarda-app-';
const cache = CAIXA + VERSAO;

// A versão nova só vale depois de baixar inteira. Se a internet cair no meio, continua a antiga.
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(cache).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith(CAIXA) && nome !== cache) await caches.delete(nome);
    await self.clients.claim();
  })());
});

// O app pede a troca quando a pessoa toca em "Atualizar"
self.addEventListener('message', (e) => { if (e.data === 'trocar') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const inicio = request.url.split(/[?#]/)[0] === self.registration.scope;
  e.respondWith((async () => {
    const c = await caches.open(cache);
    return await c.match(inicio ? 'index.html' : request, { ignoreSearch: true }) ?? fetch(request);
  })());
});
