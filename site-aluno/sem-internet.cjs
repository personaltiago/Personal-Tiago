'use strict';
// Abrir o app do aluno sem internet (pedido do Tiago, 29/12/2026). Só na cópia servida do site; o pacote assinado e o APK não mudam.
//
// O treino já ficava guardado no celular, mas o app não abria sem internet por dois motivos:
//  1. A página não vinha: o navegador mostrava o erro dele. Agora /sw.js (SERVICO, abaixo) guarda uma cópia da página principal.
//  2. Mesmo com a página, a entrada lê o cadastro no servidor antes de mostrar qualquer coisa. Sem resposta, o aluno conectado caía na
//     tela de login, inclusive com sinal fraco. Agora o cadastro lido na última vez fica guardado, e a entrada usa essa cópia.
//
// Com internet vale sempre o servidor: a página é buscada na rede primeiro e o cadastro é conferido assim que ele responde. Aluno
// bloqueado, desligado ou excluído sai na hora em que a internet volta. O que é novo (treino novo, mensagem, foto) só chega com ela.
//
// Cuidado com o banco do Firebase: sem internet ele responde "este documento não existe" (exists() falso, metadata.fromCache
// verdadeiro). O app levava ao pé da letra. No cadastro, entendia que o aluno foi desligado: se a rede caísse logo na abertura, ele era
// tirado da conta com "Seu acesso precisa ser liberado pelo professor.". No treino, entenderia que a ficha foi retirada e apagaria a
// cópia do celular. Essa resposta, que não veio do servidor, passa a ser ignorada.
//
// A cota grátis do banco também conta. Quando ela acaba, o servidor atende e recusa cada leitura (resource-exhausted). O app tratava como
// recusa de acesso: quem abria caía no login com "Quota exceeded.", e quem estava treinando era tirado da conta. Agora, com treino na tela,
// falha passageira do servidor não derruba ninguém; o app volta a perguntar a cada minuto.
//
// Desligar tudo, se um dia precisar: LIGADO = false e publicar de novo. O /sw.js passa a ser o que se apaga sozinho dos celulares.
const LIGADO = true;

const initialize = function initialize(win) {
  'use strict';
  const COPIA = 'ap_site_cadastro_v1_', AREA = 'agenda_student_area_v2_';
  // Um prazo só, contado desde que o Firebase carregou: o login gasta até 3 s dele (limite do próprio app), o cadastro usa o que sobrar.
  const PRAZO = 3500, MINIMO = 500, DE_NOVO = 60000;
  // Só o que a entrada usa, e que o treino guardado (AREA) já tem.
  const CAMPOS = ['perfil', 'professorId', 'ativo', 'nome', 'email', 'whatsapp', 'nascimento', 'genero'];
  const AVISO = 'Treino salvo neste aparelho. Aguardando conexão.';
  // Os erros que o próprio SDK trata como passageiros. Recusa de verdade (permission-denied, unauthenticated) segue para o app.
  const PASSAGEIRO = /^(unavailable|resource-exhausted|deadline-exceeded|internal|unknown|cancelled)$/;
  let entrouComCopia = false, inicio = 0;

  function ler(uid) {
    try {
      const c = JSON.parse(win.localStorage.getItem(COPIA + uid) || 'null');
      return c && c.perfil === 'aluno' && win.localStorage.getItem(AREA + uid) ? c : null;
    } catch (_) { return null; }
  }
  function guardar(uid, foto) {
    try {
      if (!foto.exists()) return win.localStorage.removeItem(COPIA + uid);
      const d = foto.data(), c = {};
      if (d.perfil !== 'aluno') return;
      for (const k of CAMPOS) if (d[k] !== undefined) c[k] = d[k];
      win.localStorage.setItem(COPIA + uid, JSON.stringify(c));
    } catch (_) {}
  }
  function esquecer() {
    try { for (const k of Object.keys(win.localStorage)) if (k.startsWith(COPIA)) win.localStorage.removeItem(k); } catch (_) {}
  }
  const passageiro = e => PASSAGEIRO.test(e && e.code || '');
  function comTreino() {
    const ctx = win.__AP_STUDENT_CONTEXT;
    return !!(ctx && ctx.role === 'student' && ctx.area);
  }
  function avisar() {
    if (comTreino() && win.APstudentUI) win.APstudentUI.status(AVISO);
  }

  // usuarios/{uid} → cadastro; usuarios/{uid}/treinos/atual → treino. O resto do app não passa por aqui.
  function doAluno(ref) {
    const m = /^usuarios\/([A-Za-z0-9_-]{1,128})(\/treinos\/atual)?$/.exec(ref && ref.path || '');
    return m && {uid: m[1], cadastro: !m[2]};
  }
  const doServidor = foto => !(foto.metadata && foto.metadata.fromCache);

  function proteger(banco) {
    function getDoc(ref) {
      const alvo = doAluno(ref), pedido = banco.getDoc.apply(banco, arguments);
      if (!alvo || !alvo.cadastro) return pedido;
      const guardado = pedido.then(foto => { if (doServidor(foto)) guardar(alvo.uid, foto); return foto; });
      // Só na entrada (ainda sem aluno na tela). As outras leituras do cadastro continuam falhando sem internet, como antes.
      const copia = win.__AP_STUDENT_CONTEXT ? null : ler(alvo.uid);
      if (!copia) return guardado;
      return new Promise((ok, erro) => {
        const usar = () => {
          entrouComCopia = true;
          ok({id: alvo.uid, ref, exists: () => true, data: () => Object.assign({}, copia), get: k => copia[k], metadata: {fromCache: true, hasPendingWrites: false}});
        };
        const relogio = win.setTimeout(usar, Math.max(MINIMO, PRAZO - (win.performance.now() - inicio)));
        guardado.then(foto => { win.clearTimeout(relogio); ok(foto); },
          e => { win.clearTimeout(relogio); if (passageiro(e)) usar(); else erro(e); });
      });
    }
    function onSnapshot(ref) {
      const a = Array.prototype.slice.call(arguments), alvo = doAluno(ref), i = a.findIndex(x => typeof x === 'function');
      if (!alvo || i < 1) return banco.onSnapshot.apply(banco, a);
      const seguir = a[i], falhar = a[i + 1];
      let parar = null, relogio = 0;
      a[i] = function (foto) {
        if (!foto.exists() && !doServidor(foto)) { avisar(); return undefined; }
        if (alvo.cadastro && doServidor(foto)) guardar(alvo.uid, foto);
        return seguir.apply(this, arguments);
      };
      a[i + 1] = function (e) {
        if (!passageiro(e) || !comTreino()) return falhar ? falhar.apply(this, arguments) : undefined;
        avisar();
        relogio = win.setTimeout(escutar, DE_NOVO); // depois de um erro o SDK não escuta mais
        return undefined;
      };
      function escutar() { parar = banco.onSnapshot.apply(banco, a); }
      escutar();
      return () => { win.clearTimeout(relogio); parar(); };
    }
    return Object.assign({}, banco, {getDoc, onSnapshot});
  }

  // O login começa enquanto a página ainda está sendo lida: APloadFirebase é embrulhado no instante em que o app o cria.
  let carregar, vindo = null, pronto = null;
  function embrulhar(original) {
    return function () {
      return original.apply(this, arguments).then(modulos => {
        if (vindo !== modulos[2]) {
          vindo = modulos[2]; inicio = win.performance.now();
          const login = modulos[1];
          pronto = [modulos[0], Object.assign({}, login, {signOut: a => { esquecer(); return login.signOut(a); }}), proteger(modulos[2])];
        }
        return pronto;
      });
    };
  }
  Object.defineProperty(win, 'APloadFirebase', {
    configurable: true, enumerable: true,
    get: () => carregar,
    set: f => { carregar = typeof f === 'function' ? embrulhar(f) : f; }
  });
  win.addEventListener('ap-student-ready', () => { if (entrouComCopia) { entrouComCopia = false; avisar(); } });

  // O cadastro público (?cadastro=1) não é o app do aluno.
  if (win.navigator.serviceWorker && new URL(win.location.href).searchParams.get('cadastro') !== '1') win.addEventListener('load', () => {
    win.setTimeout(() => win.navigator.serviceWorker.register('/sw.js', {updateViaCache: 'none'}).catch(() => {}), 1500);
  });
};

// /sw.js: roda fora da página, no navegador do aluno.
const servico = function servico(self) {
  'use strict';
  const CAIXA = 'ap-site-aluno-v1', PAGINA = '/', ESPERA = 3000;
  // SDK de reserva do Firebase, só para celulares antigos em que o embutido não abre (ap-firebase-loader). O endereço tem a versão.
  const SDK = /^https:\/\/www\.gstatic\.com\/firebasejs\/[0-9.]+\/firebase-[a-z]+\.js$/;
  const caixa = () => self.caches.open(CAIXA);
  const copia = () => caixa().then(c => c.match(PAGINA));

  // Guarda a página inteira, uma vez por versão. Página cortada, de erro ou que não seja o app nunca substitui a cópia boa.
  async function guardar(resposta) {
    const c = await caixa(), antes = await c.match(PAGINA), etag = resposta.headers.get('etag');
    if (antes && etag && antes.headers.get('etag') === etag) { if (resposta.body) resposta.body.cancel().catch(() => {}); return; }
    const texto = await resposta.text();
    if (!texto.includes('id="ap-site-aluno-atualiza"') || !texto.trimEnd().endsWith('</html>')) return;
    const h = new self.Headers(resposta.headers);
    h.delete('content-encoding'); h.delete('content-length');
    await c.put(PAGINA, new self.Response(texto, {status: 200, headers: h}));
  }
  async function abrir(e) {
    const rede = (async () => {
      const r = (await e.preloadResponse) || await self.fetch(e.request);
      if (r.ok) e.waitUntil(guardar(r.clone()).catch(() => {}));
      return r;
    })();
    e.waitUntil(rede.catch(() => {}));
    let relogio;
    const demora = new Promise(ok => { relogio = self.setTimeout(ok, ESPERA); });
    try {
      const r = await Promise.race([rede, demora]);
      if (r && (r.ok || r.type === 'opaqueredirect')) return r;
      return (await copia()) || r || await rede;
    } catch (erro) {
      const c = await copia();
      if (c) return c;
      throw erro;
    } finally { self.clearTimeout(relogio); }
  }

  self.addEventListener('install', e => {
    // A página acabou de abrir: vem do cache do navegador, sem baixar de novo.
    e.waitUntil(self.fetch(PAGINA, {cache: 'force-cache'}).then(r => r.ok ? guardar(r) : undefined).catch(() => {}).then(() => self.skipWaiting()));
  });
  self.addEventListener('activate', e => {
    e.waitUntil((async () => {
      for (const nome of await self.caches.keys()) if (nome !== CAIXA) await self.caches.delete(nome);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    })());
  });
  self.addEventListener('fetch', e => {
    const q = e.request;
    if (q.method !== 'GET') return;
    if (SDK.test(q.url)) {
      e.respondWith(caixa().then(c => c.match(q.url).then(g => g || self.fetch(q).then(r => { if (r.ok) e.waitUntil(c.put(q.url, r.clone())); return r; }))));
      return;
    }
    const u = new URL(q.url);
    if (u.origin !== self.location.origin) return;
    if (q.mode === 'navigate') {
      if ((u.pathname === '/' || u.pathname === '/index.html') && u.searchParams.get('cadastro') !== '1') e.respondWith(abrir(e));
    } else if (u.pathname === '/cadastro.html' || u.pathname === '/avaliacoes.html') {
      // Desenhos do pet e tela de avaliação: sem internet, a cópia que o navegador já tiver.
      e.respondWith(self.fetch(q).catch(() => self.fetch(u.pathname, {cache: 'force-cache'})));
    }
  });
};

// Versão desligada: apaga a cópia, sai do celular e não atende mais nada.
const servicoDesligado = function servicoDesligado(self) {
  'use strict';
  self.addEventListener('install', () => self.skipWaiting());
  self.addEventListener('activate', e => {
    e.waitUntil(self.caches.keys().then(l => Promise.all(l.map(n => self.caches.delete(n)))).then(() => self.registration.unregister()));
  });
};

const rodar = (f, alvo) => '(' + f.toString() + ')(' + alvo + ');';
const SERVICO = '// Agenda Personal, site do aluno: abre o app sem internet. Fonte: site-aluno/sem-internet.cjs\n' + rodar(LIGADO ? servico : servicoDesligado, 'self') + '\n';
const BLOCO_SEM_INTERNET = LIGADO ? '<script id="ap-site-aluno-sem-internet">' + rodar(initialize, 'window') + '</script>' : '';
module.exports = {initialize, servico, servicoDesligado, SERVICO, BLOCO_SEM_INTERNET, LIGADO};
