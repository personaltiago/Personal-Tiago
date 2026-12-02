// 1.12.336 (Tiago, 02/12/2026 17:55–17:58): "quero continuar do mesmo jeito: pego a atualização, subo e clico para mandar para
// Android e iPhone". Saída do ChatGPT: o botão "Publicar para Android e iPhone" não envia mais o arquivo ao servidor do ChatGPT.
// Ele pede ao GitHub para publicar a MESMA versão (fluxo publicar-site-aluno.yml), que pega o pacote ASSINADO da Release oficial
// e põe no site do Firebase (manifesto, pacote e site do aluno), e espera o site confirmar a versão. Chave de publicação do GitHub
// (token só com Actions: leitura e escrita neste repositório) guardada só neste aparelho; nunca vai para o repositório.
(function () {
  "use strict";
  const e = "https://agenda-personal-bdb58.web.app";
  const GH_REPO = "personaltiago/Personal-Tiago",
    GH_WORKFLOW = "publicar-site-aluno.yml",
    GH_KEY = "ap-publicacao-github";
  const chave = {
    ler() {
      try {
        return localStorage.getItem(GH_KEY) || "";
      } catch (e) {
        return "";
      }
    },
    gravar(v) {
      try {
        if (v) localStorage.setItem(GH_KEY, v);
        else localStorage.removeItem(GH_KEY);
        return true;
      } catch (e) {
        return false;
      }
    },
  };
  const chaveValida = (v) => /^(github_pat_[A-Za-z0-9_]{20,255}|gh[pousr]_[A-Za-z0-9]{30,255})$/.test(v || "");
  const a = () => window.Android || window.APWebPlatform;
  const t = 24 * 1024 * 1024,
    o = ["index.html", "professor.html", "avaliacoes.html", "cadastro.html"];
  let n = false,
    i = null,
    s = null,
    r = 0;
  const l = (e) => document.getElementById(e);
  function u(e, a = "info") {
    const t = l("apPublishStatus");
    if (t) {
      t.hidden = !e;
      t.textContent = e;
      t.dataset.kind = a;
    }
  }
  function d() {
    const e = l("apPublishProgress");
    if (e) {
      e.hidden = true;
      delete e.dataset.state;
      l("apPublishProgressBar").value = 0;
      l("apPublishProgressPercent").textContent = "0%";
    }
  }
  function c(e, a, t, o = null) {
    const n = l("apPublishProgress");
    if (!n) return;
    const i = n.hidden;
    n.hidden = false;
    n.dataset.state = e;
    if (i) n.scrollIntoView?.({ block: "nearest" });
    let s = t > 0 ? Math.min(100, Math.floor((a / t) * 100)) : 0;
    const r = (e) =>
      (e / 1048576).toLocaleString("pt-BR", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
    if (e === "authorizing") {
      n.dataset.lastPercent = "0";
      n.dataset.lastBytes = "0";
      n.dataset.lastTotal = "0";
    } else if (e === "error") {
      const g = Math.max(0, Math.min(100, Number(n.dataset.lastPercent) || 0));
      s = Math.min(g, 99);
      t = Number(n.dataset.lastTotal) || t;
      a = Math.min(Number(n.dataset.lastBytes) || 0, t);
      n.dataset.reachedUpload = g >= 100 ? "1" : "0";
    } else if (t > 0) {
      n.dataset.lastPercent = String(s);
      n.dataset.lastBytes = String(Math.min(a, t));
      n.dataset.lastTotal = String(t);
    }
    l("apPublishProgressTitle").textContent =
      e === "confirming"
        ? "Publicando pelo GitHub"
        : e === "done"
          ? "Publicação concluída"
          : e === "error"
            ? "Publicação não confirmada"
            : e === "authorizing"
              ? "Preparando publicação"
              : "Pedindo ao GitHub";
    const u = l("apPublishProgressBar");
    if (e === "authorizing" || !t) {
      u.removeAttribute("value");
      l("apPublishProgressPercent").textContent = "—";
    } else {
      u.value = s;
      l("apPublishProgressPercent").textContent =
        e === "error"
          ? n.dataset.reachedUpload === "1"
            ? "Pedido feito, sem confirmação"
            : "Parou em " + s + "%"
          : s + "%";
    }
    l("apPublishProgressDetails").textContent =
      t > 0
        ? "Etapa " + Math.min(a, t) + " de " + t
        : e === "authorizing"
          ? "Confirmando sua sessão…"
          : "Medindo os dados enviados…";
    let d =
      e === "confirming"
        ? "O GitHub confere a assinatura e publica no site. Aguarde."
        : e === "done"
          ? "Versão confirmada no site para Android, iPhone e navegador."
          : e === "error"
            ? "Confira a mensagem abaixo."
            : e === "authorizing"
              ? "O contador começa quando o envio iniciar."
              : "Calculando tempo restante…";
    if (e === "uploading" && Number.isFinite(o) && o > 0) {
      const e = Math.max(1, Math.ceil(o)),
        a = e < 60 ? e + " s" : Math.ceil(e / 60) + " min";
      d = "Estimativa: cerca de " + a + " restantes.";
    }
    l("apPublishProgressEta").textContent = d;
  }
  // Pede ao GitHub para publicar a versão e espera o site confirmar (sem enviar o arquivo de 22 MB pelo celular).
  async function p(a) {
    const t = chave.ler();
    if (!chaveValida(t)) {
      mostrarChave(true);
      throw Error("Cole a chave de publicação do GitHub para publicar.");
    }
    const versao = a.bundle.version,
      seq = a.bundle.sequence,
      notas = l("apPublishNotes").value.trim().slice(0, 1200);
    const falha = (etapa, msg) => (c("error", etapa, 3), Error(msg));
    c("uploading", 1, 3);
    u("Pedindo ao GitHub para publicar a versão " + versao + "…");
    let r;
    try {
      r = await fetch(
        "https://api.github.com/repos/" + GH_REPO + "/actions/workflows/" + GH_WORKFLOW + "/dispatches",
        {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: "Bearer " + t,
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
          },
          body: JSON.stringify({ ref: "main", inputs: { versao, notas } }),
          signal: globalThis.AbortSignal?.timeout?.(3e4),
        },
      );
    } catch (e) {
      throw falha(1, "Sem conexão com o GitHub. Confira a internet e tente de novo.");
    }
    if (r.status === 401 || r.status === 403) {
      mostrarChave(true);
      throw falha(1, "O GitHub recusou a chave de publicação. Confira se ela é válida e tem a permissão Actions (leitura e escrita).");
    }
    if (r.status !== 204) throw falha(1, "O GitHub não aceitou o pedido (código " + r.status + "). Tente de novo.");
    c("confirming", 2, 3);
    u("Pedido aceito. O GitHub confere a assinatura e publica (leva de 1 a 3 minutos)…");
    const limite = Date.now() + 8 * 60 * 1e3;
    while (Date.now() < limite) {
      await new Promise((e) => setTimeout(e, 1e4));
      let m = null;
      try {
        const s = await fetch(e + "/api/manifest?verify=" + Date.now(), { cache: "no-store" });
        if (s.ok) m = await s.json();
      } catch (e) {}
      if (m?.available === true && m.version === versao && m.sequence === seq) return { published: true, manifest: m };
      if (m?.available === true && m.sequence > seq)
        throw falha(2, "Já existe uma versão mais recente publicada (" + m.version + ").");
    }
    throw falha(
      2,
      "O GitHub recebeu o pedido, mas o site ainda não mostra a versão " + versao + ". Só versões assinadas pelo GitHub são publicadas. Espere alguns minutos e confira de novo.",
    );
  }
  async function h(a, t) {
    const i = (m) => m?.available === true && m.version === a.bundle.version && m.sequence === a.bundle.sequence;
    if (!i(t.manifest)) throw Error("O site confirmou outra versão. Consulte a publicação antes de tentar de novo.");
    return t.manifest;
  }
  function b(e) {
    const a = "window.__agendaNativeReleaseToken" + "=";
    if (
      !e ||
      e.format !== 1 ||
      e.appId !== "com.tiagolima.agendapersonal" ||
      e.bridgeVersion !== 3 ||
      e.dataSchema !== 4 ||
      !Number.isSafeInteger(e.sequence) ||
      e.sequence < 99 ||
      e.sequence > 2147483647 ||
      !/^\d+\.\d+\.\d+$/.test(e.version || "") ||
      Object.keys(e.files || {}).length !== 4 ||
      o.some(
        (t) =>
          typeof e.files[t] !== "string" ||
          !e.files[t].toLowerCase().includes("</html>") ||
          (t !== "cadastro.html" &&
            !e.files[t].includes("data-agenda-ready")) ||
          e.files[t].includes(a),
      )
    )
      throw Error("Escolha uma atualização compatível da Agenda Personal.");
    return e;
  }
  function f() {
    return window.APUpdateSafety?.canInstall?.() === true;
  }
  function v() {
    if (!a()?.getUpdateStatus) return;
    try {
      const e = JSON.parse(a().getUpdateStatus()),
        t = e.manifest,
        o = t?.available && t.sequence > e.installedSequence;
      window.dispatchEvent(new CustomEvent("ap-update-status", { detail: e }));
      let n = l("apUpdateNotice"),
        i = l("homeScroll");
      const s = window.__AP_STUDENT_CONTEXT?.role === "student";
      if (!n && i && !s) {
        n = document.createElement("button");
        n.id = "apUpdateNotice";
        n.type = "button";
        n.className = "ap-update-notice";
        n.onclick = () => APaccounts.openUpdates();
        i.prepend(n);
      }
      if (n) {
        n.hidden = s || !o;
        n.textContent = o
          ? "Nova versão " + t.version + " disponível · Atualizar"
          : "";
      }
      const r = l("apProfileUpdates");
      if (r) {
        r.dataset.available = String(!!o);
        const e = r.querySelector("small");
        if (e)
          e.textContent = o
            ? "Nova versão " + t.version + " disponível"
            : "Verifique e instale novidades do aplicativo";
      }
    } catch (e) {}
  }
  function P() {
    if (n) {
      u("Aguarde o envio terminar.");
      return false;
    }
    const e = l("apUpdatePublisher");
    if (e) e.hidden = true;
    i = null;
    r++;
    s?.focus();
    return true;
  }
  function mostrarChave(abrir) {
    const k = l("apPublishKey");
    if (!k) return;
    k.hidden = !abrir;
    if (abrir) {
      l("apPublishKeyInput").placeholder = chave.ler() ? "Chave salva. Cole outra para trocar." : "github_pat_…";
      l("apPublishKeyInput").focus?.({ preventScroll: true });
    }
  }
  function m() {
    if (!APaccounts.isTeacher()) {
      toast("Entre como professor para publicar atualizações.");
      return false;
    }
    if (!a()?.getPublishableUpdate) {
      toast("Instale o APK 1.70 para publicar e distribuir pelo aplicativo.");
      return false;
    }
    let e = l("apUpdatePublisher");
    if (!e) {
      e = document.createElement("div");
      e.id = "apUpdatePublisher";
      e.className = "ap-update-publisher";
      e.innerHTML =
        '<section class="ap-publish-sheet" role="dialog" aria-modal="true" aria-labelledby="apPublishTitle"><header><div><small>CONTA DO PROFESSOR</small><h2 id="apPublishTitle">Central de atualizações</h2></div><button id="apPublishClose" type="button" aria-label="Fechar">×</button></header><p class="ap-publish-description">Este aparelho publica a mesma versão para professor e alunos, no Android, no iPhone e no navegador. No iPhone, a instalação acontece quando não há treino ou edição em andamento.</p><p class="ap-publish-description"><a href="https://agenda-personal-bdb58.web.app/" target="_blank" rel="noopener noreferrer">Abrir o aplicativo do aluno no iPhone ou navegador ↗</a></p><div class="ap-publish-source"><button id="apPublishCurrent" type="button">Usar a versão deste aparelho</button><span>ou escolha uma atualização recebida</span><label class="ap-publish-file">Escolher arquivo .agenda.json<input id="apPublishFile" type="file" accept=".json,application/json"></label></div><p id="apPublishSelected" hidden></p><label class="ap-publish-label" for="apPublishNotes">O que mudou nesta versão?</label><textarea id="apPublishNotes" maxlength="1200" rows="3" placeholder="Descreva as melhorias que os alunos vão receber."></textarea><div id="apPublishProgress" class="ap-publish-progress" hidden><div class="ap-publish-progress-top"><strong id="apPublishProgressTitle">Pedindo ao GitHub</strong><output id="apPublishProgressPercent">0%</output></div><progress id="apPublishProgressBar" max="100" value="0" aria-label="Andamento da publicação"></progress><p id="apPublishProgressDetails"></p><p id="apPublishProgressEta"></p></div><p id="apPublishStatus" role="status" aria-live="polite" hidden></p><button id="apPublishSend" type="button" disabled>Publicar para Android e iPhone</button><div id="apPublishKey" class="ap-publish-key" hidden><label class="ap-publish-label" for="apPublishKeyInput">Chave de publicação do GitHub</label><input id="apPublishKeyInput" class="ap-publish-key-input" style="display:block;width:100%;box-sizing:border-box;min-height:46px;margin:6px 0 8px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.22);background:rgba(0,0,0,.25);color:inherit;font:inherit;font-size:15px" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"><button id="apPublishKeySave" type="button" style="display:block;width:100%;min-height:46px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:inherit;font:inherit;font-weight:600">Salvar chave neste aparelho</button><p class="ap-publish-footnote">A chave fica só neste aparelho. Ela só permite pedir ao GitHub que publique versões já assinadas.</p></div><p class="ap-publish-footnote">A publicação só termina quando o site confirma a versão. Só versões assinadas pelo GitHub são publicadas. <button id="apPublishKeyToggle" type="button" class="ap-publish-key-link" style="padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;opacity:.85">Chave de publicação</button></p></section>';
      document.body.appendChild(e);
      l("apPublishClose").onclick = P;
      l("apPublishCurrent").onclick = w;
      l("apPublishFile").addEventListener("change", (e) =>
        E(e.target.files?.[0]),
      );
      l("apPublishSend").onclick = S;
      l("apPublishKeyToggle").onclick = () => mostrarChave(l("apPublishKey").hidden);
      l("apPublishKeySave").onclick = () => {
        const v = l("apPublishKeyInput").value.trim();
        if (!chaveValida(v)) {
          u("Essa chave não parece uma chave do GitHub (começa com github_pat_).", "error");
          return;
        }
        if (!chave.gravar(v)) {
          u("Não foi possível guardar a chave neste aparelho.", "error");
          return;
        }
        l("apPublishKeyInput").value = "";
        mostrarChave(false);
        u("Chave de publicação salva neste aparelho.", "success");
      };
      e.addEventListener("click", (a) => {
        if (a.target === e) P();
      });
    }
    if (n) return false;
    s = document.activeElement;
    i = null;
    r++;
    l("apPublishSend").disabled = true;
    l("apPublishSelected").hidden = true;
    l("apPublishFile").value = "";
    l("apPublishNotes").value = "";
    u("");
    d();
    e.hidden = false;
    mostrarChave(!chaveValida(chave.ler()));
    if (chaveValida(chave.ler())) l("apPublishCurrent").focus({ preventScroll: true });
    const t = e.querySelector(".ap-publish-sheet");
    if (t) t.scrollTop = 0;
    return true;
  }
  function g(e) {
    if (new TextEncoder().encode(e).byteLength > t)
      throw Error("O pacote ultrapassa 24 MB.");
    const a = b(JSON.parse(e));
    i = { text: e, bundle: a };
    d();
    l("apPublishSelected").textContent =
      "Versão " +
      a.version +
      " · " +
      (new TextEncoder().encode(e).byteLength / 1048576).toFixed(1) +
      " MB";
    l("apPublishSelected").hidden = false;
    l("apPublishSend").disabled = false;
    u("Revise a versão e as novidades antes de publicar.");
  }
  async function w() {
    if (n || !APaccounts.isTeacher()) return;
    const e = ++r;
    i = null;
    l("apPublishSend").disabled = true;
    l("apPublishSelected").hidden = true;
    d();
    u("Preparando a versão deste aparelho…");
    await new Promise((e) => setTimeout(e, 30));
    if (e !== r || !APaccounts.isTeacher()) return;
    try {
      const e = a().getPublishableUpdate();
      if (!e)
        throw Error(
          "Não foi possível ler a versão deste aparelho. Escolha o arquivo .agenda.json recebido.",
        );
      g(JSON.stringify(JSON.parse(e)));
    } catch (e) {
      i = null;
      l("apPublishSend").disabled = true;
      u(
        e instanceof SyntaxError
          ? "A versão deste aparelho está incompleta. Escolha o arquivo .agenda.json recebido."
          : e.message ||
              "Não foi possível preparar esta versão. Escolha o arquivo de atualização.",
        "error",
      );
    }
  }
  async function E(e) {
    if (n || !APaccounts.isTeacher() || !e) return;
    const a = ++r;
    i = null;
    l("apPublishSend").disabled = true;
    d();
    try {
      if (e.size > t) throw Error("O pacote ultrapassa 24 MB.");
      const o = await e.text();
      if (a === r) g(o);
    } catch (e) {
      if (a === r) u(e.message || "O arquivo está incompleto.", "error");
    }
  }
  async function checkPatchBase(candidate) {
    if (a()?.getPublishableUpdate?.() !== candidate.base)
      throw Error("O conteúdo em uso mudou. Prepare a correção novamente.");
    const response = await fetch(e + "/api/manifest", {
      cache: "no-store",
      signal: globalThis.AbortSignal?.timeout?.(15000),
    });
    if (!response.ok)
      throw Error("Não foi possível conferir o conteúdo publicado.");
    const manifest = await response.json();
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(candidate.base),
        ),
      ),
      (byte) => byte.toString(16).padStart(2, "0"),
    ).join("");
    if (
      !manifest.available ||
      manifest.sequence !== candidate.bundle.sequence - 1 ||
      manifest.sha256 !== hash
    )
      throw Error(
        "O conteúdo publicado mudou. Atualize este aparelho e prepare a correção novamente.",
      );
  }
  async function S() {
    if (n || !i) return false;
    if (!APaccounts.isTeacher()) {
      u("Entre como professor para publicar.", "error");
      return false;
    }
    n = true;
    for (const e of [
      "apPublishCurrent",
      "apPublishFile",
      "apPublishSend",
      "apPublishNotes",
    ])
      l(e).disabled = true;
    const e = i;
    u("Preparando publicação…");
    c("authorizing", 0, 0);
    try {
      if (!APaccounts.isTeacher())
        throw Error("Entre como professor para publicar.");
      if (e.base) await checkPatchBase(e);
      const o = await p(e);
      await h(e, o);
      c("done", 3, 3);
      u(
        "Versão " +
          o.manifest.version +
          " confirmada para professor e alunos no Android, iPhone e navegador. Aparelhos precisam estar conectados para receber.",
        "success",
      );
      window.dispatchEvent(new Event("ap-central-sync"));
      let atras = false;
      try {
        atras = JSON.parse(a()?.getUpdateStatus?.() || "{}").installedSequence < o.manifest.sequence;
      } catch (e) {}
      if (atras && a()?.applyPublishedUpdate && f())
        a().applyPublishedUpdate(JSON.stringify(o.manifest));
      return true;
    } catch (a) {
      if (l("apPublishProgress")?.dataset.state !== "error") c("error", 0, 3);
      u(a.message || "Confira a conexão e tente novamente.", "error");
      return false;
    } finally {
      n = false;
      for (const e of [
        "apPublishCurrent",
        "apPublishFile",
        "apPublishSend",
        "apPublishNotes",
      ])
        l(e).disabled = false;
    }
  }
  window.APupdates = Object.freeze({
    openPublisher: m,
    openPrepared(text, base) {
      if (!m()) return false;
      g(text);
      i.base = base;
      return true;
    },
    closePublisher: P,
    refreshNotice: v,
    canInstall: f,
  });
  window.addEventListener("ap-account-changed", () => {
    if (!APaccounts.isTeacher() && !n) {
      const e = l("apUpdatePublisher");
      if (e) e.hidden = true;
      i = null;
    }
    v();
  });
  window.addEventListener("online", v);
  v();
})();
