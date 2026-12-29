"""Pet em 3D (1.12.413) no motor do Safari (WebKitGTK): o aluno usa o aplicativo pelo site no iPhone, e o Chrome não acusa o que só falha lá.

Abre o index.html do pacote com um aluno FICTÍCIO, na janela de um iPhone, e confere: o cartão com o botão Brincar, a abertura do jogo
(descompressão, WebGL e texturas), o corpo 3D certo, o pet andando até o toque, a comida, a compra e a prova de roupa, a bola e a volta ao
cartão já vestido. Sem rede. Não substitui o iPhone: aqui a placa de vídeo é simulada, e o tempo de abertura não vale como medida.

Preparar (Ubuntu 24.04): apt-get install -y webkit2gtk-driver gir1.2-webkit2-4.1 python3-gi python3-gi-cairo xvfb
Uso: xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 equipe/testes/navegador/pet-3d-413/pet-3d-webkit.py <pacote.agenda.json> [pasta das imagens ou -] [pet]
"""
import http.server, json, os, re, sys, threading, time

for v in ('http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY'):
    os.environ.pop(v, None)
os.environ.setdefault('WEBKIT_DISABLE_DMABUF_RENDERER', '1')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE', '1')
os.environ.setdefault('GALLIUM_OVERRIDE_CPU_CAPS', 'sse4.1')  # a placa simulada (llvmpipe) derruba a página em máquina virtual que anuncia AVX e não o aceita
os.environ.setdefault('GTK_A11Y', 'none')
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2

PACOTE = json.load(open(sys.argv[1], encoding='utf-8')); PAGINAS = {k: v.encode() for k, v in PACOTE['files'].items()}
CANTOS = sorted(['abajur', 'guia', 'senta'] + (['sol'] if PACOTE['sequence'] >= 524 else []) + (['som'] if PACOTE['sequence'] >= 525 else []))  # os três do pet; da 1.12.418 em diante, o sol, que é do lugar; da 1.12.419 em diante, o som
IMAGENS = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] != '-' else None
SO = sys.argv[3] if len(sys.argv) > 3 else ''
if IMAGENS: os.makedirs(IMAGENS, exist_ok=True)


class Servidor(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def do_GET(self):
        c = PAGINAS.get(self.path.split('?')[0].lstrip('/') or 'index.html')
        self.send_response(200 if c else 404); self.send_header('Content-Type', 'text/html; charset=utf-8'); self.send_header('Content-Length', str(len(c or b''))); self.end_headers()
        try: self.wfile.write(c or b'')
        except (BrokenPipeError, ConnectionResetError): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Servidor); srv.daemon_threads = True
threading.Thread(target=srv.serve_forever, daemon=True).start()
ERROS = 'window.__erros=[];addEventListener("error",e=>__erros.push(e.message+" "+(e.error&&e.error.stack||"").slice(0,300)));addEventListener("unhandledrejection",e=>__erros.push("promessa: "+(e.reason&&e.reason.message||e.reason)));'


class Pagina:
    def __init__(self, tamanho=(390, 844)):
        g = WebKit2.UserContentManager(); g.add_script(WebKit2.UserScript.new(ERROS, WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
        self.w = WebKit2.WebView(web_context=WebKit2.WebContext.new_ephemeral(), user_content_manager=g); s = self.w.get_settings()
        s.set_user_agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1'); s.set_enable_webgl(True)
        s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
        self.j = Gtk.Window(); self.j.set_decorated(False); self.j.set_default_size(*tamanho); self.j.add(self.w); self.j.show_all()
        laco = GLib.MainLoop(); self.w.connect('load-changed', lambda v, e: e == WebKit2.LoadEvent.FINISHED and laco.quit())
        self.w.load_uri('http://localhost:%d/' % srv.server_address[1]); fim = GLib.timeout_add_seconds(60, lambda: laco.quit() and False); laco.run()
        if GLib.MainContext.default().find_source_by_id(fim): GLib.source_remove(fim)

    def js(self, corpo, limite=90, **dados):
        """Roda o corpo de uma função assíncrona na página e devolve o valor (JSON)."""
        laco, r = GLib.MainLoop(), {}
        def pronto(v, res):
            try: r['v'] = json.loads(v.call_async_javascript_function_finish(res).to_string())
            except GLib.Error as e: r['e'] = e.message
            laco.quit()
        d = 'const D=JSON.parse(%s);const ate=async(f,ms=40000)=>{const t=Date.now();for(;;){let v;try{v=await f()}catch(e){}if(v)return v;if(Date.now()-t>ms)throw Error("tempo: "+f);await new Promise(r=>setTimeout(r,60))}};const dorme=ms=>new Promise(r=>setTimeout(r,ms));' % json.dumps(json.dumps(dados))
        self.w.call_async_javascript_function(d + 'return JSON.stringify((await(async()=>{' + corpo + '})())??null)', -1, None, None, None, None, pronto)
        fim = GLib.timeout_add_seconds(limite, lambda: (r.setdefault('e', 'tempo esgotado'), laco.quit()) and False); laco.run()
        if GLib.MainContext.default().find_source_by_id(fim): GLib.source_remove(fim)
        if 'e' in r: raise RuntimeError(r['e'])
        return r['v']

    def foto(self, nome):
        if not IMAGENS: return
        laco = GLib.MainLoop()
        def pronta(v, r):
            try: v.get_snapshot_finish(r).write_to_png(os.path.join(IMAGENS, nome + '.png'))
            except Exception as e: print('   (sem imagem %s: %s)' % (nome, e))
            laco.quit()
        self.w.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, pronta); laco.run()


falhas = total = 0
def conferir(nome, certo, detalhe=''):
    global falhas, total
    total += 1; falhas += not certo; print(('  OK     ' if certo else '  FALHA  ') + nome + (' — ' + str(detalhe) if detalhe != '' else ''), flush=True)


ENTRA = '''await ate(()=>window.APmascot&&window.APstudentUI);
window.__AP_STUDENT_CONTEXT={role:'student',storageId:'aluno-teste',profile:{name:'Aluno Fictício',gender:'Feminino'},area:{version:2,enabled:true,plans:[]}};
APstudentStorage.setItem('agenda_demo_pet_v1',JSON.stringify(D.pet));APstudentUI.activate();route('home');
await ate(()=>APMascotArt.ready()&&document.querySelector('#apMascotHome image[data-mascot-photo]'));await dorme(400);
return{webgl:!!document.createElement('canvas').getContext('webgl'),descomprime:typeof DecompressionStream,botao:!!document.querySelector('#apMascotHome .ap-habitat-play')}'''
CENA = 'const J=AP_PET_BRINCAR.jogo.aberto(),Q=J.palco(),al=Q.pet.alma,S=al.S,tela=()=>document.querySelector("#apPetJogo canvas"),pet=()=>JSON.parse(APstudentStorage.getItem("agenda_demo_pet_v1"));'
DEDO = '''const dedo=async(l,ja)=>{const t=tela(),R=t.getBoundingClientRect(),ev=(n,[x,y])=>t.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:7,pointerType:"touch",isPrimary:true,clientX:R.left+x,clientY:R.top+y,button:0,buttons:n==="pointerup"?0:1}));ev("pointerdown",l[0]);for(const p of l.slice(1)){await dorme(24);ev("pointermove",p)}if(!ja)await dorme(24);ev("pointerup",l.at(-1))};'''
COMPRA = '''const q=s=>document.querySelector("#apPetJogo "+s),gaveta=async n=>{if(q("[data-gaveta="+n+"]").getAttribute("aria-expanded")!=="true"){q("[data-gaveta="+n+"]").click();await dorme(500)}},item=async(g,i)=>{await gaveta(g);q("[data-item="+i+"]").click();await dorme(300);const n=q(".apj-faz").textContent.trim();q(".apj-faz").click();return n};'''

print('WebKitGTK %d.%d.%d' % (WebKit2.get_major_version(), WebKit2.get_minor_version(), WebKit2.get_micro_version()))
for especie, xp, fase in (('kitten', 900, 'teen'), ('wolf', 2000, 'adult'), ('capybara', 100, 'baby')):
    if SO and SO != especie: continue
    print(especie)
    p = Pagina()
    try:
        r = p.js(ENTRA, pet={'schema': 1, 'species': especie, 'name': 'Nino', 'goal': 3, 'xp': xp, 'xpSpent': 0, 'colorShop': 1, 'coins': 740, 'colors': {}, 'poses': {}, 'owned': ['home-yard'], 'food': {},
                             'equipped': {'home': 'home-yard'}, 'rewards': [], 'weeks': {}, 'events': [], 'messageRotation': {}, 'petRevision': 1})
        conferir('cartão com o botão Brincar; o motor tem WebGL e descompressão', r['webgl'] and r['descomprime'] == 'function' and r['botao'], r); p.foto(especie + '-1-cartao')
        r = p.js('const t=performance.now();document.querySelector("#apMascotHome .ap-habitat-play").click();await ate(()=>document.querySelector("#apPetJogo.pronto"));const a=Math.round(performance.now()-t);await dorme(900);return a')
        conferir('o jogo abre', r > 0, '%d ms, com vídeo simulado' % r); p.foto(especie + '-2-jogo')
        r = p.js(CENA + 'const n=Q.numeros();return{especie:Q.pet.d.especie,fase:Q.pet.d.fase,triangulos:n.triangulos,webgl2:n.webgl2,nivel:n.nivel}')
        conferir('corpo 3D do pet na fase em que ele está', r['especie'] == especie and r['fase'] == fase and r['triangulos'] > 9000, r)
        r = p.js(CENA + '''const g=Q.gl,w=g.drawingBufferWidth,h=g.drawingBufferHeight;Q.est.parado=true;Q.pinta(.016);const px=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,px);Q.est.parado=false;let v=0,n=0;const cores=new Set();for(let i=0;i<px.length;i+=4*97){n++;if(px[i]+px[i+1]+px[i+2]>12)v++;cores.add(px[i]>>4<<8|px[i+1]>>4<<4|px[i+2]>>4)}return{cheio:v/n,cores:cores.size,erro:g.getError()}''')
        conferir('a cena foi desenhada de verdade (pixels, sem erro do WebGL)', r['cheio'] > .95 and r['cores'] > 150 and r['erro'] == 0, r)
        # a câmera acompanha o pet: o destino é o que o jogo leu quando atendeu o toque. Para o jogo, toque é o que dura menos de 0,3 s; com a máquina cheia, o dedo simulado passa disso, toca de novo e, da quarta vez em diante, solta na hora
        r = p.js(CENA + DEDO + '''let foi=null,longe=0;const f=al.vaiPara;al.vaiPara=(x,z)=>{foi=al.lugar.dentro(x,z);longe=Math.hypot(foi[0]-S.x,foi[1]-S.z);return f(x,z)};
for(let i=0;i<9;i++){const c=[[60,640],[330,640],[70,560],[320,560]].filter(([x,y])=>!Q.acerta(x,y)&&Q.noPlano(x,y)).map(([x,y])=>{const q=Q.noPlano(x,y);return[x,y,Math.hypot(q[0]-S.x,q[2]-S.z)]}).sort((a,b)=>b[2]-a[2])[0],t=performance.now();await dedo([[c[0],c[1]]],i>2);if(performance.now()-t<280)break;await dorme(400)}
al.vaiPara=f;if(!foi)throw Error("o jogo não atendeu ao toque no gramado");const t=performance.now();await ate(()=>Math.hypot(S.x-foi[0],S.z-foi[1])<.7);return[longe,performance.now()-t]''')
        conferir('toque no gramado: ele anda até lá', r[0] > 1, 'andou %.1f em %.1f s' % (r[0], r[1] / 1000))
        r = p.js(CENA + r"""const antes=APstudentStorage.getItem("agenda_demo_pet_v1"),b=k=>document.querySelector("#apPetJogo [data-canto="+k+"]"),tenta=async(f,ms)=>{try{await ate(f,ms);return true}catch(_){return false}},pes=()=>Q.pet.bi.pernas.map(q=>al.noMundo(q.onde)),R={cantos:[...document.querySelectorAll("#apPetJogo .apj-canto")].map(b=>b.dataset.canto).sort(),texto:[...document.querySelectorAll("#apPetJogo .apj-canto")].map(b=>b.textContent.trim()).join("")};
b("abajur").click();R.dorme=await tenta(()=>S.estado==="Sleep"&&S.cara.pisca>.95&&Q.lume.nt===1,40000);const q=pes();await dorme(1500);R.patas=Math.max(...pes().map((v,i)=>Math.hypot(...v.map((u,j)=>u-q[i][j]))));Q.pinta(.016);R.erro=Q.gl.getError();b("abajur").click();R.espreguica=await tenta(()=>S.estado==="Stretch",15000);R.acorda=await tenta(()=>!["Sleep","WakeUp","Stretch"].includes(S.estado)&&Q.lume.nt===0,20000);
b("senta").click();R.senta=await tenta(()=>S.estado==="Sit"&&Q.pet.bi.e.senta>.98&&S.ouve>0,25000);b("senta").click();R.levanta=await tenta(()=>S.estado!=="Sit"&&Q.pet.bi.e.senta<.05,15000);
const g=b("guia"),r=g.getBoundingClientRect(),d=(n,x,y)=>g.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:9,pointerType:"touch",isPrimary:true,clientX:x,clientY:y})),x0=r.left+r.width/2,y0=r.top+r.height/2,x1=innerWidth*.36,y1=innerHeight*.74;d("pointerdown",x0,y0);for(let i=1;i<=10;i++){await dorme(30);d("pointermove",x0+(x1-x0)*i/10,y0+(y1-y0)*i/10)}R.segue=await tenta(()=>S.estado==="Follow"&&Q.guia.k>.9,8000);R.chega=await tenta(()=>!S.v&&Math.hypot(Q.guia.x-S.x,Q.guia.z-S.z)<al.T.corpo+1.3,25000);d("pointerup",x1,y1);R.solta=await tenta(()=>S.estado!=="Follow"&&Q.guia.k<.02,15000);R.guardou=APstudentStorage.getItem("agenda_demo_pet_v1")!==antes;return R""", limite=260)
        conferir('abajur, setinha e círculo' + (', o sol' if 'sol' in CANTOS else '') + (', o som' if 'som' in CANTOS else '') + ': todos na cena, sem texto', r['cantos'] == CANTOS and not r['texto'], r); conferir('abajur: dorme com as patas paradas, acorda e se espreguiça', r['dorme'] and r['patas'] < .002 and r['erro'] == 0 and r['espreguica'] and r['acorda'], r); conferir('setinha: senta e presta atenção; de novo, levanta', r['senta'] and r['levanta'], r); conferir('círculo: segue o dedo, chega e volta à vida dele; nada foi guardado', r['segue'] and r['chega'] and r['solta'] and not r['guardou'], r)
        r = p.js(CENA + COMPRA + '''const fome=J.cuidado().barriga,n=await item("comida","fruit");await ate(()=>pet().coins<740);await ate(()=>J.cuidado().barriga>fome+5,70000);return{botao:n,moedas:pet().coins,barriga:[Math.round(fome),Math.round(J.cuidado().barriga)]}''')
        conferir('compra e come: 25 moedas', r['moedas'] == 715, r)
        p.js(CENA + COMPRA + 'for(const i of ["cap","shirt"]){await item("roupas",i);await dorme(700)}return 1')
        r = p.js(CENA + 'await dorme(700);return[pet().equipped,pet().coins,Q.pet.M.veste?Q.pet.M.veste.pecas.length:0]'); conferir('compra e veste boné e camiseta no corpo 3D', r[0]['head'] == 'cap' and r[0]['body'] == 'shirt' and r[1] == 385 and r[2] >= 2, r[1:]); p.foto(especie + '-3-roupa')
        r = p.js(CENA + COMPRA + DEDO + '''await item("brinquedos","ball");const B=Q.bola;await ate(()=>B.tem&&B.parada&&!document.querySelector(".apj-gaveta").offsetHeight,30000);await dorme(300);const k=S.trouxe;
const[x,y]=Q.projeta([B.x,B.y,B.z]),l=[];for(let i=0;i<7;i++)l.push([x+(x>195?-1:1)*i*18,y-i*34]);await dedo(l);let boca=false,d=0,x0=0;await ate(()=>{if(B.boca){if(!boca){boca=true;x0=S.percorrido}d=S.percorrido-x0}return S.trouxe>k},70000);return[boca,d]''')
        conferir('bola lançada: ele busca, morde e traz', r[0], 'andou %.1f com a bola na boca' % r[1])
        r = p.js('''document.querySelector("#apPetJogo button").click();await ate(()=>!document.getElementById("apPetJogo"));await ate(()=>document.querySelectorAll("#apMascotHome image[data-pet-roupa]").length===2,20000);await dorme(500);return document.querySelectorAll("#apMascotHome image[data-pet-roupa]").length''')
        conferir('volta ao cartão, já vestido', r == 2, r); p.foto(especie + '-4-cartao-vestido')
    except RuntimeError as e:
        conferir('sem interrupção', False, e); p.foto(especie + '-falha')
    erros = [e for e in p.js('return window.__erros') if 'fetch' not in e.lower() and 'load failed' not in e.lower()]; conferir('sem erro de JavaScript', not erros, erros or ''); p.j.destroy()
# 1.12.414 em diante: a roupa também aparece nas outras poses do cartão (só com o terceiro argumento "poses")
if SO == 'poses':
    for especie, xp, pose in (('wolf', 2000, 'sit'), ('capybara', 2000, 'sit'), ('kitten', 100, 'rest'), ('capybara', 900, 'play')):
        p = Pagina()
        p.js(ENTRA, pet={'schema': 1, 'species': especie, 'name': 'Nino', 'goal': 3, 'xp': xp, 'xpSpent': 0, 'colorShop': 1, 'coins': 740, 'colors': {}, 'poses': {especie: pose}, 'owned': ['home-yard', 'pose-%s-%s' % (especie, pose), 'cap', 'shades', 'shirt'], 'food': {},
                         'equipped': {'home': 'home-yard', 'head': 'cap', 'face': 'shades', 'body': 'shirt'}, 'rewards': [], 'weeks': {}, 'events': [], 'messageRotation': {}, 'petRevision': 1})
        r = p.js('await ate(()=>document.querySelectorAll("#apMascotHome image[data-pet-roupa]").length===2,30000);await dorme(500);return[APMascotModel.pose(APmascot.state()).id,[...document.querySelectorAll("#apMascotHome image[data-pet-roupa]")].map(n=>n.getAttribute("href").length),window.__erros.filter(e=>!/fetch|load failed/i.test(e))]')
        conferir('%s, pose %s: cartão vestido' % (especie, pose), r[0] == pose and len(r[1]) == 2 and min(r[1]) > 500 and not r[2], r); p.foto('pose-%s-%s-%d' % (especie, pose, xp)); p.j.destroy()
    # lobo e gato sentados trocam de ilustração no carinho e no toque: a roupa troca junto em todos os quadros (mesma leitura do teste do Chromium)
    LE = re.sub(r'^//.*\n', '', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../pet-poses-414/gesto-pagina.js'), encoding='utf-8').read(), flags=re.M).strip()
    for especie, xp in (('wolf', 2000), ('kitten', 900)):
        p = Pagina()
        p.js(ENTRA, pet={'schema': 1, 'species': especie, 'name': 'Nino', 'goal': 3, 'xp': xp, 'xpSpent': 0, 'colorShop': 1, 'coins': 740, 'colors': {}, 'poses': {especie: 'sit'}, 'owned': ['home-yard', 'pose-%s-sit' % especie, 'beanie', 'glasses', 'shirt'], 'food': {},
                         'equipped': {'home': 'home-yard', 'head': 'beanie', 'face': 'glasses', 'body': 'shirt'}, 'rewards': [], 'weeks': {}, 'events': [], 'messageRotation': {}, 'petRevision': 1})
        # espera a roupa dos gestos ficar pronta. O Safari grava em PNG, mais pesado, e pode não guardá-la no aparelho: quem diz que está pronta é o próprio cartão
        p.js('await ate(()=>document.querySelectorAll("#apMascotHome image[data-pet-roupa]").length===2,30000);const h=document.getElementById("apMascotHome");await ate(async()=>{APMascotPetting.respond(h,APmascot.state(),"paw");await dorme(500);const v=h.querySelector("[data-pet-gesto=pata]");await ate(()=>!h.dataset.petAffection,9000);return v},40000);await dorme(400);return 1')
        r = p.js('const k=Object.keys(localStorage).find(k=>k.startsWith("agenda_pet_roupa_v1_"));return[!!JSON.parse(localStorage.getItem(k)).g,localStorage.getItem(k).length]'); conferir('%s sentado: a roupa dos gestos fica guardada para a próxima abertura' % especie, r[0], r)
        # aparelho lento: 26 ms parado depois de cada animação que o aplicativo começa. O Safari conta o tempo da animação pelo relógio, e a roupa não pode ficar atrás do desenho por isso
        for gesto, nome, trava in (('react', 'carinho', 0), ('paw', 'pata', 0), ('react', 'carinho com o aparelho lento', 26)):
            r = p.js('const A=SVGAnimationElement.prototype,b=A.beginElement;if(D.t)A.beginElement=function(){b.call(this);const t=performance.now();while(performance.now()-t<D.t);};try{return await (%s)(D.g)}finally{A.beginElement=b}' % LE, g=gesto, t=trava); conferir('%s sentado, %s: vestido nos %d quadros' % (especie, nome, r['quadros']), r['quadros'] > 10 and not r['nus'] and r['desenho'] and r['igual'] and r['topo'][0] == r['topo'][1], r)
        r = p.js('return window.__erros.filter(e=>!/fetch|load failed/i.test(e))'); conferir('%s sentado: sem erro de JavaScript' % especie, not r, r or ''); p.j.destroy()
print('\n%d/%d' % (total - falhas, total)); sys.exit(1 if falhas else 0)
