"""Tela de instalar sem piscar, no motor do Safari (WebKitGTK). Complementa sem-piscar-chrome.cjs: o defeito foi visto num iPhone.

Serve o site montado em ritmo de internet lenta, com o navegador se apresentando como iPhone, e anota a cada quadro o que está no
centro da tela. Reprova se aparecer qualquer coisa além da tela de instalar, ou se ela só aparecer no fim do download: o WebKit segura
o primeiro desenho até a página ter mais de 200 letras à vista, coisa que o Chrome não faz. O controle negativo devolve o bloco ao fim
do arquivo, onde ficava, e tem de ser acusado. Sem rede e sem dados de aluno. Não substitui o iPhone.

Preparar (Ubuntu 24.04): apt-get install -y webkit2gtk-driver gir1.2-webkit2-4.1 python3-gi python3-gi-cairo xvfb
Uso: xvfb-run -a /usr/bin/python3.12 equipe/testes/navegador/site-instalar-direto/sem-piscar-webkit.py <pasta do site montado> [pasta das imagens]
     (pasta do site: node site-aluno/montar.cjs <pacote-assinado.agenda.json> <pasta>)
"""
import http.server, json, os, re, sys, threading, time

for v in ('http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY'):
    os.environ.pop(v, None)
os.environ.setdefault('WEBKIT_DISABLE_DMABUF_RENDERER', '1')
os.environ.setdefault('GTK_A11Y', 'none')
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2

SITE = os.path.abspath(sys.argv[1]); IMAGENS = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else None
NOVO = open(os.path.join(SITE, 'index.html'), encoding='utf-8').read()
BLOCO = re.search(r'<script id="ap-site-aluno-instalar">.*?</script>', NOVO, re.S).group(0)
ANTIGO = NOVO.replace(BLOCO, '').replace('</body></html>', BLOCO + '</body></html>').encode()
NOVO = NOVO.encode()
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'
TIPOS = {'.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.html': 'text/html; charset=utf-8'}

# Anota só as mudanças: [ms, o que a pessoa vê no centro da tela].
OLHAR = '''(function(){var log=window.__quadros=[],ultimo='';
if(__INSTALADO__)Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:function(){return true}});
function olhar(){var b=document.body,v='vazio';
 if(b){var e=document.elementFromPoint(innerWidth/2,innerHeight*.45),t=document.getElementById('apSiteInstalar');
  if(t&&e&&t.contains(e))v='INSTALAR';
  else if(e&&e.closest&&e.closest('.screen')){var p=document.querySelector('.choice:nth-child(2)');v='ENTRADA: '+(document.querySelector('.screen h1')||{}).textContent+(p&&p.getBoundingClientRect().width?' [+Professor]':'')}
  else if(e&&e!==document.documentElement&&e!==b)v='outro: '+(e.id||e.className||e.tagName)}
 if(v!==ultimo){log.push([Math.round(performance.now()),v]);ultimo=v}requestAnimationFrame(olhar)}
requestAnimationFrame(olhar)})();'''


class Servidor(http.server.BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    ritmo = 2400 * 1024  # bytes de HTML por segundo, já descomprimido: 4,1 MB em 1,7 s
    html = NOVO

    def log_message(self, *a): pass

    def do_GET(self):
        u = self.path.split('?')[0]
        try:
            if u == '/':
                html = self.html; passo = self.ritmo // 50
                self.send_response(200); self.send_header('Content-Type', TIPOS['.html']); self.send_header('Content-Length', str(len(html))); self.end_headers()
                for i in range(0, len(html), passo):
                    self.wfile.write(html[i:i + passo]); self.wfile.flush(); time.sleep(.02)
                return
            f = os.path.join(SITE, u.lstrip('/'))
            if not os.path.isfile(f):
                self.send_response(404); self.send_header('Content-Length', '0'); self.end_headers(); return
            c = open(f, 'rb').read()
            self.send_response(200); self.send_header('Content-Type', TIPOS.get(os.path.splitext(f)[1], 'application/octet-stream')); self.send_header('Content-Length', str(len(c))); self.end_headers(); self.wfile.write(c)
        except (BrokenPipeError, ConnectionResetError):
            pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Servidor); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
ENDERECO = 'http://localhost:%d/' % srv.server_address[1]


def abrir(busca, instalado=False, imagens=(), espera=600):
    """Abre o endereço e devolve {q: quadros, dcl: fim do download, h1, titulo, manifesto, app, tela}. imagens: [(ms, nome)]."""
    laco, saida = GLib.MainLoop(), {}
    gerente = WebKit2.UserContentManager()
    gerente.add_script(WebKit2.UserScript.new(OLHAR.replace('__INSTALADO__', 'true' if instalado else 'false'), WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
    ctx = WebKit2.WebContext.new_ephemeral()
    w = WebKit2.WebView(web_context=ctx, user_content_manager=gerente)
    w.get_settings().set_user_agent(IPHONE)
    janela = Gtk.Window(); janela.set_decorated(False); janela.set_default_size(390, 844); janela.add(w); janela.show_all()

    def foto(nome):
        def pronta(v, r):
            try: v.get_snapshot_finish(r).write_to_png(os.path.join(IMAGENS, nome + '.png'))
            except Exception as e: print('   (sem imagem %s: %s)' % (nome, e))
        w.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, pronta); return False

    def ler():
        def pronto(v, r):
            saida.update(json.loads(v.evaluate_javascript_finish(r).to_string())); laco.quit()
        js = ("JSON.stringify({q:window.__quadros,dcl:performance.timing.domContentLoadedEventStart-performance.timing.navigationStart,h1:(document.querySelector('.screen h1')||{}).textContent||'',titulo:document.title,"
              "manifesto:!!document.querySelector('head link[rel=manifest]')&&!!document.querySelector('head link[rel=apple-touch-icon]'),app:typeof window.APaccounts,"
              "tela:(document.getElementById('apSiteInstalar')||{}).innerText||''})")
        w.evaluate_javascript(js, -1, None, None, None, pronto); return False

    def mudou(v, ev):
        if ev == WebKit2.LoadEvent.COMMITTED and IMAGENS:
            for ms, nome in imagens: GLib.timeout_add(ms, foto, nome)
        if ev == WebKit2.LoadEvent.FINISHED: GLib.timeout_add(espera, ler)
    w.connect('load-changed', mudou)
    limite = GLib.timeout_add_seconds(50, lambda: (print('   tempo esgotado'), laco.quit()) and False)
    w.load_uri(ENDERECO + busca); laco.run()
    if GLib.MainContext.default().find_source_by_id(limite): GLib.source_remove(limite)
    janela.destroy()
    return saida


falhas = 0
def conferir(nome, certo, detalhe=''):
    global falhas
    falhas += not certo; print(('OK    ' if certo else 'FALHA ') + nome + (' — ' + detalhe if detalhe else ''))


if IMAGENS: os.makedirs(IMAGENS, exist_ok=True)
def so_instalar(r):
    return bool(r['q']) and [v for _, v in r['q']] == ['INSTALAR'] and r['q'][0][0] < r['dcl'] / 2


def resumo(r):
    return ' | '.join('%d ms %s' % tuple(x) for x in r['q']) + ' | fim do download %d ms' % r['dcl']


print('WebKitGTK %d.%d.%d | HTML %.1f MB em %.1f s' % (WebKit2.get_major_version(), WebKit2.get_minor_version(), WebKit2.get_micro_version(), len(NOVO) / 1e6, len(NOVO) / Servidor.ritmo))
for busca in ('?instalar=1', ''):
    r = abrir(busca, imagens=[(m, 'iphone-%04d' % m) for m in (300, 1200)] if busca else ())
    conferir('iPhone, link /%s: só a tela de instalar, do primeiro ao último quadro, antes de metade do download' % busca, so_instalar(r), resumo(r))
    conferir('iPhone, link /%s: o app não carrega por trás; manifesto e ícone seguem na página' % busca, r['app'] == 'undefined' and r['manifesto'] and 'Adicionar à Tela de Início' in r['tela'], r['titulo'])
r = abrir('', instalado=True)
conferir('iPhone, aberto pelo ícone: abre o app, sem a tela de instalar', r['app'] == 'object' and not r['tela'] and r['h1'] == 'Área do aluno', r['h1'])
r = abrir('?navegador=1')
conferir('reserva ?navegador=1: abre o app', r['app'] == 'object' and not r['tela'] and r['h1'] == 'Área do aluno', r['h1'])
r = abrir('?cadastro=1', espera=1200)
conferir('cadastro público ?cadastro=1: o formulário continua por cima', bool(r['q']) and r['q'][-1][1] == 'outro: apPublicRegistrationFrame', str(r['q'][-1:]))
Servidor.html = ANTIGO
r = abrir('?instalar=1', imagens=[(1400, 'controle-1400')])
conferir('controle: com o bloco no fim do arquivo, o teste acusa a entrada com o cartão Professor', not so_instalar(r) and any('Professor' in v for _, v in r['q']), resumo(r))
print('\n%s' % ('REPROVADO: %d falha(s)' % falhas if falhas else 'APROVADO'))
sys.exit(1 if falhas else 0)
