"""Demonstração no motor do Safari (WebKitGTK), janela de iPhone. Pega o que só falha lá (WebGL, descompressão, toque); não substitui o iPhone.
Uso: xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 tools/pets-3d/prova/webkit.py [repetições] [imagem.png] [começa na repetição]   (antes: node demo/monta.cjs)"""
import json, os, sys, time
for v in ('http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY'): os.environ.pop(v, None)
for k, v in (('WEBKIT_DISABLE_DMABUF_RENDERER', '1'), ('LIBGL_ALWAYS_SOFTWARE', '1'), ('GTK_A11Y', 'none')): os.environ.setdefault(k, v)
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2
VEZES = int(sys.argv[1]) if len(sys.argv) > 1 else 3; DE1 = int(sys.argv[3]) if len(sys.argv) > 3 else 1; LUGARES = ['home-yard', 'home-bamboo', 'home-forest', 'home-lake', 'home-cabin', 'home-night', 'estudio']; PAG = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '../demo/pets-3d.html')); certas = falhas = 0
def ok(v, t, x=''):
    global certas, falhas
    if v: certas += 1
    else: falhas += 1
    print(('  certo  ' if v else '  FALHOU ') + t + (f'  [{x}]' if x != '' else ''), flush=True)
g = WebKit2.UserContentManager(); g.add_script(WebKit2.UserScript.new('window.PETS3D_TESTE={nivel:4,guarda:true};try{localStorage.setItem("pets3d-jogou","1")}catch(_){};window.__erros=[];addEventListener("error",e=>__erros.push(e.message));addEventListener("unhandledrejection",e=>__erros.push("promessa: "+(e.reason&&e.reason.message)))', WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
w = WebKit2.WebView(web_context=WebKit2.WebContext.new_ephemeral(), user_content_manager=g); s = w.get_settings(); s.set_enable_webgl(True); s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
s.set_user_agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1')
j = Gtk.Window(); j.set_decorated(False); j.set_default_size(390, 780); j.add(w); j.show_all(); laco = GLib.MainLoop(); w.connect('load-changed', lambda v, e: e == WebKit2.LoadEvent.FINISHED and laco.quit()); w.load_uri(PAG); GLib.timeout_add_seconds(60, laco.quit); laco.run()
def js(corpo, limite=60):
    l, r = GLib.MainLoop(), {}
    def pronto(v, res):
        try: r['v'] = json.loads(v.call_async_javascript_function_finish(res).to_string())
        except GLib.Error as e: r['e'] = e.message
        l.quit()
    d = '''const P=window.PETS3D,S=()=>PETS3D.pet.alma.S,esp=ms=>new Promise(r=>setTimeout(r,ms)),ate=async(f,ms=9000)=>{const t=Date.now();for(;;){let v;try{v=f()}catch(e){}if(v)return true;if(Date.now()-t>ms)return false;await esp(50)}},$=q=>document.querySelector(q),tela=$('#tela'),
      dedo=(n,x,y)=>{const r=tela.getBoundingClientRect();tela.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:x+r.left,clientY:y+r.top}))},noPet=()=>{const q=PETS3D.projeta(PETS3D.cabeca());return [q[0],q[1]+26]},naBola=()=>{const b=PETS3D.bola;return PETS3D.projeta([b.x,b.y,b.z])};'''
    w.call_async_javascript_function(d + 'return JSON.stringify((await(async()=>{' + corpo + '})())??null)', -1, None, None, None, None, pronto); GLib.timeout_add_seconds(limite, l.quit); l.run()
    if 'v' not in r: raise RuntimeError(r.get('e', 'tempo esgotado'))
    return r['v']
t0 = time.time()
try:
    ok(js("return ate(()=>PETS3D&&PETS3D.pet,40000)"), 'abre'); print('  ', js("const n=PETS3D.numeros();return {webgl2:n.webgl2,triangulos:n.triangulos,abrir:n.abrir,montar:n.montar}"))
    for r in range(DE1, DE1 + VEZES):
        for i, p in enumerate(('capivara', 'lobo', 'gato')):
            l = LUGARES[(i * 2 + (r - 1) * 3) % 7]; t = f'{p}, {l} ({r}ª vez): '
            ok(js(f"$('#pets button:nth-child({i + 1})').click();if(!await ate(()=>PETS3D.pet.id==='{p}'&&S().t>.2,20000))return false;$('#lugares button:nth-child({LUGARES.index(l) + 1})').click();return ate(()=>PETS3D.onde==='{l}'&&PETS3D.pet.alma.lugar.id==='{l}'&&S().t>.2,9000)"), t + 'troca de pet e de ambiente')
            ok(js("PETS3D.pinta(.02);const g=PETS3D.gl,q=new Uint8Array(4),h=noPet(),k=tela.width/tela.getBoundingClientRect().width;g.readPixels(h[0]*k,tela.height-h[1]*k,1,1,g.RGBA,g.UNSIGNED_BYTE,q);return q[3]===255&&q[0]+q[1]+q[2]>30"), t + 'o pet aparece na tela')
            ok(js("if($('#movimento').getAttribute('aria-pressed')!=='true')$('#movimento').click();const a={x:S().x,z:S().z};return ate(()=>Math.hypot(S().x-a.x,S().z-a.z)>.5,16000)"), t + 'anda sozinho')
            ok(js("$('#movimento').click();await esp(900);const h=noPet();dedo('pointerdown',...h);await esp(40);dedo('pointerup',...h);const a=await ate(()=>S().estado==='Angry',1500);return a&&await ate(()=>S().estado!=='Angry',5000)"), t + 'toque irrita e passa')
            ok(js("const h=noPet();dedo('pointerdown',...h);for(let i=1;i<20;i++){dedo('pointermove',h[0]+14*Math.sin(i*.8),h[1]);await esp(60)}const v=S().estado==='Petting'&&S().cara.pisca>.8;dedo('pointerup',...h);return v&&await ate(()=>S().estado!=='Petting',4000)"), t + 'carinho fecha os olhos e termina')
            ok(js("$('#acoes button:nth-child(1)').click();return ate(()=>S().estado==='Sit',4000)"), t + 'senta')
            ok(js("$('#acoes button:nth-child(4)').click();if(!await ate(()=>PETS3D.bola.tem&&PETS3D.bola.parada,6000))return false;await esp(400);const [x,y]=naBola();dedo('pointerdown',x,y);await esp(80);for(let i=1;i<9;i++){dedo('pointermove',x,y-i*12);await esp(40)}await esp(400);const q=naBola();return PETS3D.bola.mao&&Math.abs(q[0]-x)<8&&q[1]<y-90"), t + 'o dedo segura a bola')
            ok(js("const n=S().trouxe,[x,y]=naBola(),x0=PETS3D.bola.x;let t0=performance.now(),t=0;while(t<140){await esp(12);t=performance.now()-t0;dedo('pointermove',x-t*.7,y+30-t*.2)}dedo('pointerup',x-t*.7,y+30-t*.2);await esp(250);const foi=PETS3D.bola.x<x0-.3,v=await ate(()=>S().trouxe>n,28000);PETS3D.tiraBola();return foi&&v"), t + 'jogada para a esquerda, ele busca com a boca e traz')
    e = js('return window.__erros'); ok(not e, 'nenhum erro na página', e[0] if e else '')
    if len(sys.argv) > 2:
        l = GLib.MainLoop(); w.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, lambda v, res: (v.get_snapshot_finish(res).write_to_png(sys.argv[2]), l.quit())); l.run()
except Exception as e: ok(False, 'a prova parou', str(e)[:300])
print(f'webkit: {certas} certas, {falhas} falhas, {time.time() - t0:.0f} s'); sys.exit(1 if falhas else 0)
