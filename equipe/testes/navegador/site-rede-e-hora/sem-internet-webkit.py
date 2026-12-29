"""O app do aluno sem internet no motor do Safari (WebKitGTK). Complementa sem-internet-chrome.cjs. NÃO substitui o iPhone.

Mesma bancada (site montado, SDK de verdade, emulador do Firestore, login fictício; nada sai da máquina). Roteiro: entrar, fechar, cortar a
rede, abrir sem internet, fazer o treino inteiro, voltar a rede, conferir que a ficha nova chega e que o treino vai para o professor.

Preparar (Ubuntu 24.04): apt-get install -y webkit2gtk-driver gir1.2-webkit2-4.1 python3-gi python3-gi-cairo xvfb
Uso: xvfb-run -a /usr/bin/python3.12 equipe/testes/navegador/site-rede-e-hora/sem-internet-webkit.py [pacote.agenda.json] [pasta das imagens]
"""
import json, os, shutil, subprocess, sys, tempfile, time

for v in ('http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY'):
    os.environ.pop(v, None)
os.environ.setdefault('WEBKIT_DISABLE_DMABUF_RENDERER', '1')
os.environ.setdefault('GTK_A11Y', 'none')
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2

AQUI = os.path.dirname(os.path.abspath(__file__))
PACOTE = [a for a in sys.argv[1:] if a.endswith('.json')]; IMAGENS = next((a for a in sys.argv[1:] if not a.endswith('.json')), None)
if IMAGENS: os.makedirs(IMAGENS, exist_ok=True)
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
total = falhas = 0
def ver(nome, ok, detalhe=''):
    global total, falhas; total += 1; falhas += not ok
    print(('OK     ' if ok else 'FALHOU ') + nome + ('' if ok else ' :: ' + json.dumps(detalhe, ensure_ascii=False)[:500]), flush=True)

servidor = subprocess.Popen(['node', os.path.join(AQUI, 'bancada.cjs')] + PACOTE, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
def manda(ordem): servidor.stdin.write(ordem + '\n'); return json.loads(servidor.stdout.readline())
B = json.loads(servidor.stdout.readline())

guarda = tempfile.mkdtemp(prefix='webkit-')
dados = WebKit2.WebsiteDataManager(base_data_directory=guarda + '/dados', base_cache_directory=guarda + '/cache')
dados.set_tls_errors_policy(WebKit2.TLSErrorsPolicy.IGNORE)
dados.set_network_proxy_settings(WebKit2.NetworkProxyMode.CUSTOM, WebKit2.NetworkProxySettings.new(B['proxy'], ['localhost']))
contexto = WebKit2.WebContext.new_with_website_data_manager(dados)
laco = GLib.MainLoop()
def espera(ms): GLib.timeout_add(ms, laco.quit); laco.run()

class App:
    """Uma abertura do app pelo ícone. O contexto guarda tudo entre uma e outra, como o iPhone."""
    def __init__(self):
        c = WebKit2.UserContentManager()
        c.add_script(WebKit2.UserScript.new("Object.defineProperty(Navigator.prototype,'standalone',{configurable:true,get:function(){return true}})", WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
        self.v = WebKit2.WebView(web_context=contexto, user_content_manager=c); self.v.get_settings().set_user_agent(IPHONE); self.erro = ''
        self.v.connect('load-failed', lambda v, ev, uri, e: setattr(self, 'erro', e.message) or True)
        self.j = Gtk.OffscreenWindow(); self.j.set_default_size(393, 852); self.j.add(self.v); self.j.show_all(); self.v.load_uri(B['url'])
    def js(self, codigo):
        r = {}
        def fim(v, res):
            try: r['v'] = json.loads(v.call_async_javascript_function_finish(res).to_string())
            except Exception as e: r['v'] = {'falha': str(e)}
            laco.quit()
        self.v.call_async_javascript_function('return JSON.stringify(await (async()=>{' + codigo + '})()??null)', -1, None, None, None, None, fim); laco.run(); return r['v']
    def ate(self, codigo, prazo=25):
        t = time.time()
        while time.time() - t < prazo:
            if self.js('return !!(' + codigo + ')') is True: return round((time.time() - t) * 1000)
            espera(150)
        return None
    def foto(self, nome):
        if not IMAGENS: return
        def fim(v, res): v.get_snapshot_finish(res).write_to_png(os.path.join(IMAGENS, nome + '.png')); laco.quit()
        self.v.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, fim); laco.run()
    def fecha(self): self.j.destroy(); espera(200)

FICHA = "window.__AP_STUDENT_CONTEXT?.area?.plans?.[0]?.name"
OLHAR = "return {tela:document.body.dataset.view,ficha:" + FICHA + "||null,aviso:document.getElementById('apStudentAreaHomeStatus')?.textContent||'',feitos:window.__AP_STUDENT_CONTEXT?exStore().history.length:null,salvo:Object.keys(localStorage).some(k=>k.startsWith('agenda_student_area_v2_'))}"
try:
    a = App(); a.ate("document.getElementById('apSiteEmail')")
    a.js("document.getElementById('apSiteEmail').click();document.getElementById('email').value=" + json.dumps(B['email']) + ";document.getElementById('password').value=" + json.dumps(B['senha']) + ";const r=document.getElementById('remember');if(!r.checked)r.click();document.querySelector('#form button[type=submit]').click()")
    ver('Safari: entra com internet', a.ate(FICHA) is not None, a.js(OLHAR))
    ver('Safari: a página fica guardada', a.ate("(await navigator.serviceWorker.getRegistration())?.active?.state==='activated'&&await caches.match('/')") is not None)
    a.fecha(); manda('caido')
    b = App(); ms = b.ate(FICHA + "||document.body?.dataset.view==='login'"); espera(500); v = b.js(OLHAR); b.foto('safari-sem-internet')
    ver('Safari: sem internet, abre com o treino', v.get('tela') == 'home' and v.get('ficha') == 'Ficha fictícia', [v, b.erro]); print('       tempo:', ms, 'ms')
    ver('Safari: avisa que é o treino salvo', v.get('aviso') == 'Treino salvo neste aparelho. Aguardando conexão.', v)
    b.js("route('workouts');const w=workoutsForProfile()[0];openExerciseHub(w.id);beginExerciseWorkout();toggleExerciseSet(0,0,true);toggleExerciseSet(0,1,true);toggleExerciseSet(1,0,true);finishExerciseWorkout();document.getElementById('exFinishIntensity').value='Moderada';document.getElementById('exFinishConfirm').click()")
    espera(1200); v = b.js(OLHAR); ver('Safari: faz o treino inteiro sem internet', v.get('feitos') == 1, v); espera(11000); v = b.js(OLHAR); ver('Safari: 12 s depois, o treino salvo continua no aparelho', v.get('salvo') and v.get('ficha') == 'Ficha fictícia', v)
    b.fecha(); c = App(); c.ate(FICHA); v = c.js(OLHAR); ver('Safari: fechou e abriu sem internet, o treino feito continua lá', v.get('feitos') == 1, v)
    manda('ficha Ficha nova'); manda('ok'); c.js("window.dispatchEvent(new Event('online'))"); ver('Safari: a internet volta e a ficha nova chega sozinha', c.ate(FICHA + "==='Ficha nova'", 60) is not None, c.js(OLHAR))
    n = 0; t = time.time()
    while not n and time.time() - t < 30: espera(400); n = manda('recebidos')['recebidos']
    espera(1500); ver('Safari: o treino feito chega ao professor, uma vez só', manda('recebidos')['recebidos'] == 1, n)
finally:
    servidor.stdin.close(); servidor.wait(20); shutil.rmtree(guarda, ignore_errors=True)
print(('REPROVADO: %d de %d' % (falhas, total)) if falhas else 'APROVADO: %d/%d' % (total, total)); sys.exit(1 if falhas else 0)
