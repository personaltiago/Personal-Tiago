"""O jogo completo no motor do Safari (WebKitGTK), janela de iPhone. Pega o que só falha lá (WebGL, descompressão, toque); não substitui o iPhone.
Com a máquina cheia, esperar entre um evento e outro deixa o dedo simulado torto (um toque de 0,9 s, um arremesso de um movimento só). Por isso o arremesso tem ritmo próprio,
sem depender dos quadros, e o toque que passou de 0,3 s, que para o jogo já não é toque, se repete.
O arremesso sai do meio da tela, e a prova acompanha a bola quadro a quadro: na ponta do gramado ela bate na beira e, meio segundo depois, já voltou para depois de onde saiu.
Uso: xvfb-run -a -s '-screen 0 1280x1024x24' /usr/bin/python3.12 tools/pets-3d/prova/webkit.py [repetições] [imagem.png ou -] [começa na repetição] [pet]   (antes: node demo/monta.cjs)"""
import http.server, json, os, sys, threading, time
for v in ('http_proxy', 'https_proxy', 'all_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY'): os.environ.pop(v, None)
for k, v in (('WEBKIT_DISABLE_DMABUF_RENDERER', '1'), ('LIBGL_ALWAYS_SOFTWARE', '1'), ('GTK_A11Y', 'none')): os.environ.setdefault(k, v)
import gi
gi.require_version('Gtk', '3.0'); gi.require_version('WebKit2', '4.1')
from gi.repository import GLib, Gtk, WebKit2
A = sys.argv[1:] + [''] * 4; VEZES, FOTO, DE1, SO = int(A[0] or 3), A[1] if A[1] != '-' else '', int(A[2] or 1), A[3]; LUGARES = ['home-yard', 'home-bamboo', 'home-forest', 'home-lake', 'home-cabin', 'home-night', 'estudio']; FASES = ['baby', 'teen', 'adult']; NOME = {'capybara': 'capivara', 'wolf': 'lobo', 'kitten': 'gato'}; certas = falhas = 0
DADOS = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../demo/pets-3d.html'), 'rb').read()
class Pagina(http.server.BaseHTTPRequestHandler):
    def do_GET(self): self.send_response(200); self.send_header('content-type', 'text/html; charset=utf-8'); self.send_header('content-length', str(len(DADOS))); self.end_headers(); self.wfile.write(DADOS)
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Pagina); threading.Thread(target=srv.serve_forever, daemon=True).start()
def ok(v, t, x=''):
    global certas, falhas
    if v: certas += 1
    else: falhas += 1
    print(('  certo  ' if v else '  FALHOU ') + t + (f'  [{x}]' if x != '' else ''), flush=True)
g = WebKit2.UserContentManager(); g.add_script(WebKit2.UserScript.new('window.__erros=[];addEventListener("error",e=>__erros.push(e.message));addEventListener("unhandledrejection",e=>__erros.push("promessa: "+(e.reason&&e.reason.message)))', WebKit2.UserContentInjectedFrames.TOP_FRAME, WebKit2.UserScriptInjectionTime.START, None, None))
w = WebKit2.WebView(web_context=WebKit2.WebContext.new_ephemeral(), user_content_manager=g); s = w.get_settings(); s.set_enable_webgl(True); s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
s.set_user_agent('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1')
j = Gtk.Window(); j.set_decorated(False); j.set_default_size(390, 780); j.add(w); j.show_all(); laco = GLib.MainLoop(); w.connect('load-changed', lambda v, e: e == WebKit2.LoadEvent.FINISHED and laco.quit()); w.load_uri(f'http://127.0.0.1:{srv.server_port}/?guarda&nivel=4'); GLib.timeout_add_seconds(60, laco.quit); laco.run()
def js(corpo, limite=70):
    l, r = GLib.MainLoop(), {}
    def pronto(v, res):
        try: r['v'] = json.loads(v.call_async_javascript_function_finish(res).to_string())
        except GLib.Error as e: r['e'] = e.message
        l.quit()
    d = '''const D=window.DEMO,P=D&&D.P,S=()=>D.P.pet.alma.S,esp=ms=>new Promise(r=>setTimeout(r,ms)),ate=async(f,ms=9000)=>{const t=Date.now();for(;;){let v;try{v=f()}catch(e){}if(v)return true;if(Date.now()-t>ms)return false;await esp(50)}},$=q=>document.querySelector(q),tela=P&&P.gl.canvas,
      dedo=(n,x,y)=>{const r=tela.getBoundingClientRect();tela.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:x+r.left,clientY:y+r.top}))},noPet=()=>{const q=P.projeta(P.cabeca());return [q[0],q[1]+20]},naBola=()=>{const b=P.bola;return P.projeta([b.x,b.y,b.z])},
      abre=async g=>{$(`[data-gaveta=${g}]`).click();await esp(350)},carta=async i=>{$(`[data-item=${i}]`).click();await esp(150)},faz=()=>$('.apj-faz').click(),J=()=>D.J,c=()=>D.J.cuidado(),
      toque=async f=>{for(let i=0;i<9;i++){const h=f(),t=performance.now();dedo('pointerdown',...h);if(i<3)await esp(40);dedo('pointerup',...h);if(performance.now()-t<280)return true;await esp(300)}return false},
      ritmo=(ms,cada,f)=>{const t0=performance.now();let k=0,t=0;while(t<ms){while(performance.now()-t0<k*cada);t=performance.now()-t0;f(t);k++}return t};'''
    w.call_async_javascript_function(d + 'return JSON.stringify((await(async()=>{' + corpo + '})())??null)', -1, None, None, None, None, pronto); GLib.timeout_add_seconds(limite, l.quit); l.run()
    if 'v' not in r: raise RuntimeError(r.get('e', 'tempo esgotado'))
    return r['v']
DENS = ('den-wood', 'den-tent', 'den-igloo', 'den-mushroom', 'den-castle'); t0 = time.time()
try:
    ok(js("return ate(()=>window.DEMO&&DEMO.P&&DEMO.P.pet,45000)"), 'abre'); print('  ', js("const n=P.numeros();return {webgl2:n.webgl2,triangulos:n.triangulos,abrir:n.abrir,montar:n.montar}"))
    for r in range(DE1, DE1 + VEZES):
        for i, p in enumerate(('capybara', 'wolf', 'kitten')):
            if SO and p != SO: continue
            l = LUGARES[(i * 2 + (r - 1) * 3) % 7]; f = FASES[(i + r) % 3]; t = f'{NOME[p]} {f}, {l} ({r}ª vez): '
            ok(js(f"const v=D.v;v.pet=D.M.read({{...v.pet,species:'{p}',xp:{{baby:0,teen:700,adult:1900}}['{f}'],coins:900,owned:['ball','home-yard'],food:{{}},equipped:{{...v.pet.equipped,head:'',face:'',neck:'',body:'',back:'',feet:'',den:''}},dyes:{{}}}});v.fase='{f}';v.lugar='{l}';v.cuidado={{barriga:35,alegria:40,racao:'',dica:2,bola:'ball',em:Date.now()}};await D.aplica();return ate(()=>D.P&&D.P.pet&&D.P.pet.d.especie==='{p}'&&D.P.pet.d.fase==='{f}'&&D.P.onde==='{l}'&&S().t>.2,25000)"), t + 'troca de pet, fase e ambiente')
            ok(js("P.pinta(.02);const g=P.gl,q=new Uint8Array(4),h=noPet(),k=tela.width/tela.getBoundingClientRect().width;g.readPixels(h[0]*k,tela.height-h[1]*k,1,1,g.RGBA,g.UNSIGNED_BYTE,q);return q[3]===255&&q[0]+q[1]+q[2]>30&&g.getError()===0"), t + 'o pet aparece na tela')
            ok(js("if($('#movimento').getAttribute('aria-pressed')!=='true')$('#movimento').click();const a={x:S().x,z:S().z};return ate(()=>Math.hypot(S().x-a.x,S().z-a.z)>.5,16000)"), t + 'anda sozinho')
            ok(js("$('#movimento').click();await esp(900);if(!await toque(noPet))return false;const a=await ate(()=>S().estado==='Angry',1500);return a&&await ate(()=>S().estado!=='Angry',5000)"), t + 'toque irrita e passa')
            ok(js("const a0=c().alegria,h=noPet();dedo('pointerdown',...h);for(let i=1;i<22;i++){dedo('pointermove',h[0]+14*Math.sin(i*.8),h[1]);await esp(60)}const v=S().estado==='Petting'&&S().cara.pisca>.8;dedo('pointerup',...h);return v&&await ate(()=>S().estado!=='Petting',4000)&&c().alegria>a0"), t + 'carinho fecha os olhos, alegra e termina')
            ok(js("await ate(()=>!['Angry','Petting'].includes(S().estado),6000);const b=$('.apj-abajur');b.click();const a=await ate(()=>S().estado==='Sleep'&&S().cara.pisca>.95&&P.lume.nt===1,25000),l=b.getAttribute('aria-checked')==='true',q=P.pet.bi.pernas.map(q=>P.pet.alma.noMundo(q.onde));await esp(1500);const m=Math.max(...P.pet.bi.pernas.map((k,i)=>Math.hypot(...P.pet.alma.noMundo(k.onde).map((v,j)=>v-q[i][j]))));P.pinta(.02);const e=P.gl.getError();return a&&l&&m<.002&&e===0||[a,l,m,e,S().estado].join()") is True, t + 'abajur aceso: deita, dorme com as patas paradas e anoitece')
            ok(js("$('.apj-abajur').click();const a=await ate(()=>S().estado==='Stretch',12000),b=await ate(()=>!['Sleep','WakeUp','Stretch'].includes(S().estado)&&P.lume.nt===0,14000);return a&&b&&$('.apj-abajur').getAttribute('aria-checked')==='false'||[a,b,S().estado].join()") is True, t + 'abajur apagado: acorda, se espreguiça e o dia volta')
            ok(js("const b=$('.apj-senta');b.click();const a=await ate(()=>S().estado==='Sit'&&P.pet.bi.e.senta>.98&&S().ouve>0,16000),l=b.getAttribute('aria-pressed')==='true';b.click();const c=await ate(()=>S().estado!=='Sit'&&P.pet.bi.e.senta<.05,9000);return a&&l&&c||[a,l,c,S().estado].join()") is True, t + 'setinha: senta e presta atenção; de novo, levanta')
            ok(js("const b=$('.apj-guia'),r=b.getBoundingClientRect(),d=(n,x,y)=>b.dispatchEvent(new PointerEvent(n,{bubbles:true,cancelable:true,pointerId:9,pointerType:'touch',isPrimary:true,clientX:x,clientY:y})),x0=r.left+r.width/2,y0=r.top+r.height/2,x1=innerWidth*.36,y1=innerHeight*.72;d('pointerdown',x0,y0);for(let i=1;i<=10;i++){await esp(30);d('pointermove',x0+(x1-x0)*i/10,y0+(y1-y0)*i/10)}const a=await ate(()=>S().estado==='Follow'&&P.guia.k>.9,6000),c=await ate(()=>!S().v&&Math.hypot(P.guia.x-S().x,P.guia.z-S().z)<P.pet.alma.T.corpo+1.3,16000);d('pointerup',x1,y1);const e=await ate(()=>S().estado!=='Follow'&&P.guia.k<.02,12000);return a&&c&&e&&b.getAttribute('aria-pressed')==='false'||[a,c,e,S().estado].join()") is True, t + 'círculo puxado: segue o dedo, chega, e solto volta à vida dele')
            ok(js("await abre('comida');await carta('fruit');const txt=$('.apj-faz').textContent;faz();if(!await ate(()=>P.prato.tem,2500))return 'sem prato';const v=await ate(()=>c().barriga>64,45000);return v&&D.v.pet.coins===875&&txt==='Servir · 25'||[v,D.v.pet.coins,txt,c().barriga].join()") is True, t + 'compra a comida, come tudo e enche a barriguinha')
            ok(js("await abre('roupas');for(const k of ['beanie','shades','medal','hoodie']){await carta(k);faz();await esp(250)}const m=P.pet.M.veste,u=D.v.pet.equipped;await esp(300);P.pinta(.02);const e=P.gl.getError();$('[data-gaveta=roupas]').click();await esp(300);return m&&m.pecas.length>=5&&u.head==='beanie'&&u.body==='hoodie'&&D.v.pet.coins===125&&e===0||[m&&m.pecas.length,D.v.pet.coins,e].join()") is True, t + 'veste gorro, óculos, medalha e moletom')
            ok(js("await abre('roupas');await carta('hoodie');const n=document.querySelectorAll('.apj-cores:not([hidden]) .apj-cor').length;$('[data-cor=purple]').click();await esp(300);P.pinta(.02);const e=P.gl.getError(),m=D.v.pet.coins;$('[data-gaveta=roupas]').click();await esp(300);return n>=11&&D.v.pet.dyes.hoodie==='purple'&&m===125&&e===0||[n,JSON.stringify(D.v.pet.dyes),m,e].join()") is True, t + 'painel de cor: o moletom fica roxo, sem custo')
            if l != 'estudio':
                d = DENS[(i + r) % 5]
                ok(js(f"D.v.pet.coins=2000;await abre('casinha');await carta('{d}');const m0=D.v.pet.coins;faz();const p={{'den-wood':250,'den-tent':300,'den-igloo':450,'den-mushroom':550,'den-castle':800}}['{d}'],a=await ate(()=>P.toca.id==='{d}'&&P.toca.cresce>=1,20000);P.pinta(.02);const e=P.gl.getError();return a&&m0===2000&&D.v.pet.coins===2000-p&&D.v.pet.equipped.den==='{d}'&&e===0||[a,m0,D.v.pet.coins,e].join()") is True, t + 'compra a casinha e ela sobe no gramado: ' + d)
                q_ = js("await ate(()=>S().estado!=='Happy'&&!S().v,15000);const l=()=>{const q=[];for(let y=80;y<innerHeight-90;y+=8)for(let x=6;x<innerWidth;x+=8)if(P.naToca(x,y)&&!P.acerta(x,y)&&document.elementFromPoint(x,y)===tela)q.push([x,y]);return q[q.length>>1]};if(!l())return 'casinha fora da vista';if(!await toque(l))return 'sem toque';const t0=S().t,la=()=>S().toca==='dentro'&&S().estado==='Sleep';await ate(()=>la()||S().t-t0>30,150000);const a=la();/* 30 s do relógio do jogo, como em demo.cjs */P.pinta(.02);const e=P.gl.getError();$('.apj-abajur').click();await esp(300);$('.apj-abajur').click();const b=await ate(()=>!S().toca&&S().estado!=='Sleep',30000);return a&&b&&e===0||[a,b,e,S().estado,S().toca].join()"); ok(q_ is True, t + 'toque na casinha: entra e dorme; o abajur o acorda e ele sai', '' if q_ is True else q_)
                js("D.v.pet.equipped.den='';P.casinha('');return true"); ok(js("return ate(()=>!P.toca.id,20000)"), t + 'casinha guardada')
                js("D.v.pet.coins=125;return true")
            ok(js("await abre('brinquedos');await carta('ball');faz();if(!await ate(()=>P.bola.tem&&P.bola.parada,8000))return false;await esp(400);const [x,y]=naBola();dedo('pointerdown',x,y);await esp(80);for(let i=1;i<9;i++){dedo('pointermove',x,y-i*12);await esp(40)}await esp(400);const q=naBola();return P.bola.mao&&Math.abs(q[0]-x)<8&&q[1]<y-90"), t + 'a bola sai da gaveta e o dedo a segura')
            ok(js("const n=S().trouxe,[a,y]=naBola(),x=innerWidth*.55;for(let i=1;i<9;i++){dedo('pointermove',a+(x-a)*i/8,y);await esp(40)}await esp(300);const x0=P.bola.x,t=ritmo(140,12,t=>dedo('pointermove',x-t*.7,y+30-t*.2));dedo('pointerup',x-t*.7,y+30-t*.2);const g0=S().t,vx=P.bola.vx;let m=x0;const olha=()=>{m=Math.min(m,P.bola.x);if(S().t<g0+.5)requestAnimationFrame(olha)};olha();await ate(()=>S().t>g0+.5,6000);const foi=vx<-3&&m<x0-.3,v=await ate(()=>S().trouxe>n,32000);P.tiraBola();return foi&&v||[foi,v,vx.toFixed(1),(m-x0).toFixed(2),S().estado].join()") is True, t + 'jogada para a esquerda, vestido ele busca com a boca e traz')
    # os ambientes novos e o fim de tarde: a luz muda de verdade, sem erro da placa, e desligada volta ao mesmo
    for l in ('home-lake', 'home-beach', 'home-snow', 'home-autumn'):
        q = js(f"D.v.lugar='{l}';await D.aplica();await ate(()=>D.J.pronto(),20000);const foto=()=>{{P.pinta(0,true);const g=P.gl,W=g.drawingBufferWidth,H=g.drawingBufferHeight,q=new Uint8Array(W*H*4);g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,q);return q}},dif=(a,b)=>{{let s=0;for(let i=0;i<a.length;i+=4)s+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return s/a.length*4/3}},era=P.est.efeitos;P.movimento(false);P.est.parado=true;P.est.efeitos=false;P.tarde(false,true);P.vive(.02);const a=foto();P.tarde(true,true);const b=foto(),e=P.gl.getError();P.tarde(false,true);const c=foto();P.est.efeitos=era;P.est.parado=false;return [dif(a,b),dif(a,c),e]"); ok(q[0] > 12 and q[1] == 0 and q[2] == 0, f'{l}: o fim de tarde chega e vai embora sem deixar rastro', ' '.join(f'{v:.1f}' for v in q))
    ok(js("window.G_=P.gl;window.Q_=G_.getExtension('WEBGL_lose_context');Q_.loseContext();await esp(400);const caiu=!$('.apj-espera').hidden;Q_.restoreContext();return caiu&&await ate(()=>D.P&&D.P.gl===G_&&!G_.isContextLost()&&D.P.pet.M.veste&&S().t>0,8000)"), 'imagem perdida e recuperada, com o pet ainda vestido')
    e = js('return window.__erros'); ok(not e, 'nenhum erro na página', e[0] if e else '')
    if FOTO:
        l = GLib.MainLoop(); w.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, lambda v, res: (v.get_snapshot_finish(res).write_to_png(FOTO), l.quit())); l.run()
except Exception as e: ok(False, 'a prova parou', str(e)[:300])
print(f'webkit: {certas} certas, {falhas} falhas, {time.time() - t0:.0f} s'); srv.shutdown(); sys.exit(1 if falhas else 0)
