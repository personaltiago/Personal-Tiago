# Auditoria do app do aluno no WebKitGTK (mesmo motor família Safari; NÃO é o Safari do iPhone). Complementa aluno.cjs (Chromium).
# Não altera o app: o servidor de teste injeta só um coletor de erros no HTML servido, em pasta temporária.
# Requisitos (Ubuntu 24.04): apt-get install webkit2gtk-driver xvfb; pip install selenium (em venv).
# Uso: xvfb-run -a python aluno-webkit.py <pacote.agenda.json> <saida.json>
import sys, json, os, re, tempfile, threading, http.server, functools, time
from selenium import webdriver
from selenium.webdriver.common.options import ArgOptions
pk = json.load(open(sys.argv[1], encoding='utf8')); out = sys.argv[2]
d = tempfile.mkdtemp(prefix='aud-wk-')
COLETOR = "<script>window.__apErrs=[];addEventListener('error',function(e){__apErrs.push('error: '+e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno+':'+e.colno)});addEventListener('unhandledrejection',function(e){__apErrs.push('rejection: '+(e.reason&&e.reason.message||e.reason))});var __ce=console.error;console.error=function(){__apErrs.push('console: '+[].slice.call(arguments).join(' ').slice(0,200));return __ce.apply(console,arguments)};window.open=function(){return null}</script>"
for n in ('index.html', 'cadastro.html', 'avaliacoes.html'):
    t = pk['files'][n]
    if n == 'index.html': t = re.sub(r'(<head[^>]*>)', lambda m: m.group(1) + COLETOR, t, count=1, flags=re.I)
    open(os.path.join(d, n), 'w', encoding='utf8').write(t)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=d))
threading.Thread(target=srv.serve_forever, daemon=True).start(); BASE = 'http://127.0.0.1:%d' % srv.server_address[1]
PLANOS = json.dumps([{"id":"p1","name":"Ficha A","organization":"sequence","days":[
 {"id":"d1","name":"Treino A","weekday":None,"exercises":[{"id":i,"name":n,"muscles":"Glúteo","rows":[{"reps":"10","load":None,"rest":60}]*k} for i,n,k in (("e1","Elevação de Quadril",4),("e2","Glúteo coice",3),("e3","Stiff com Halteres",3),("e4","Prancha",3))]},
 {"id":"d2","name":"Treino B","weekday":None,"exercises":[{"id":i,"name":n,"muscles":"Costas","rows":[{"reps":"10","load":None,"rest":60}]*3} for i,n in (("e6","Supino"),("e7","Remada"),("e9","Agachamento"))]}]}])
ROTAS = [('home','studentHome',"route('home')"),('agenda','agendaScreen',"route('agenda')"),('payments','paymentsScreen',"route('payments')"),('profile','profileScreen',"route('profile')"),('history','historyScreen',"route('history')"),('workouts','workoutsScreen',"route('workouts')"),('assessments','assessmentsScreen',"route('assessments')"),
 ('exercicio-lista','exerciseScreen',"openExerciseHub('p1~d1')"),('exercicio-em-curso','exerciseScreen',"openExerciseHub('p1~d1');beginExerciseWorkout()"),('exercicio-detalhe','exerciseScreen',"openExerciseHub('p1~d1');beginExerciseWorkout();openExerciseDetail(0)")]
PERIGOSO = re.compile(r'concluir|encerrar treino|exclu|apag|remov|delet|sair|logout|arquiv|encerr|limpar|restaur|zerar|resetar|enviar|publicar|sincron|importar|backup|desinstal|baixar|compartilh|whatsapp|liga', re.I)
def novo(w, h):
    o = ArgOptions(); o.set_capability('browserName', 'MiniBrowser'); o.set_capability('webkitgtk:browserOptions', {'binary': '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', 'args': ['--automation']})
    dr = webdriver.WebKitGTK(options=o) if hasattr(webdriver, 'WebKitGTK') else webdriver.Remote('http://127.0.0.1:4444', options=o)
    dr.set_window_size(w, h); return dr
def sem(dr):
    dr.get(BASE + '/index.html'); time.sleep(1.5)
    dr.execute_script("window.__AP_STUDENT_CONTEXT={role:'student',storageId:'teste',profile:{gender:'Feminino',name:'Ana Teste'},area:{version:2,enabled:true,plans:%s}};dispatchEvent(new Event('ap-student-ready'))" % PLANOS); time.sleep(1.5)
def ev(dr, js):
    try: return dr.execute_script("try{return (0,eval)(arguments[0])||'ok'}catch(e){return 'ERRO '+e.message}", js)
    except Exception as e: return 'EXC ' + str(e).splitlines()[0][:120]
rel = {'motor': None, 'pacote': pk['version'], 'viewports': {}}
for w, h in ((390, 844), (360, 640)):
    dr = novo(w, h); rel['motor'] = dr.capabilities.get('browserVersion') or dr.capabilities.get('browserName')
    ua = dr.execute_script('return navigator.userAgent'); rel['ua'] = ua
    sem(dr); telas = {}
    for rota, id_, abrir in ROTAS:
        antes = len(dr.execute_script('return window.__apErrs||[]'))
        r = ev(dr, abrir); time.sleep(0.5)
        info = dr.execute_script("""var s=document.getElementById(arguments[0]);if(!s)return null;var vis=function(e){return e.getClientRects().length>0};
          var c={};document.querySelectorAll('[id]').forEach(function(e){c[e.id]=(c[e.id]||0)+1});
          var b=[].slice.call(s.querySelectorAll('button,[role=button]')).filter(vis);
          return {ativa:vis(s),overflowX:document.documentElement.scrollWidth>innerWidth+1,imgQuebrada:[].slice.call(document.images).filter(function(i){return i.complete&&!i.naturalWidth&&vis(i)}).length,
            botoes:b.length,semNome:b.filter(function(e){return !(e.textContent||e.getAttribute('aria-label')||e.title||'').trim()}).length,dupIds:Object.keys(c).filter(function(k){return c[k]>1}).length}""", id_)
        n = dr.execute_script("return [].slice.call((document.getElementById(arguments[0])||document.body).querySelectorAll('button,[role=button]')).filter(function(e){return e.getClientRects().length>0&&!e.disabled}).map(function(e,i){return (e.textContent||e.getAttribute('aria-label')||'').replace(/\\s+/g,' ').trim().slice(0,40)})", id_)
        cl = 0; ruins = []
        for i, txt in enumerate(n[:40]):
            if PERIGOSO.search(txt): continue
            e0 = len(dr.execute_script('return window.__apErrs||[]'))
            try:
                dr.execute_script("var l=[].slice.call((document.getElementById(arguments[0])||document.body).querySelectorAll('button,[role=button]')).filter(function(e){return e.getClientRects().length>0&&!e.disabled});if(l[arguments[1]])l[arguments[1]].click()", id_, i)
                cl += 1; time.sleep(0.15)
                if len(dr.execute_script('return window.__apErrs||[]')) > e0: ruins.append(txt)
            except Exception as e:
                ruins.append(txt + ' [EXC ' + str(e).splitlines()[0][:60] + ']'); sem(dr)
            ev(dr, abrir)
        errs = dr.execute_script('return window.__apErrs||[]')
        telas[rota] = {'rota': r, 'info': info, 'clicados': cl, 'comErro': ruins, 'erros': len(errs) - antes}
    errs = dr.execute_script('return window.__apErrs||[]')
    rel['viewports']['%dx%d' % (w, h)] = {'telas': telas, 'erros': errs}; dr.quit()
json.dump(rel, open(out, 'w'), ensure_ascii=False, indent=1)
print('motor:', rel['motor'], '|', rel.get('ua'))
for vp, v in rel['viewports'].items():
    print('\n===', vp, '| erros totais', len(v['erros']))
    for t, r in v['telas'].items(): print(t.ljust(20), 'rota=' + str(r['rota']), r['info'], 'clicados=%d' % r['clicados'], 'erros=%d' % r['erros'], r['comErro'] or '')
    for e in v['erros'][:15]: print('  ERRO', e)
