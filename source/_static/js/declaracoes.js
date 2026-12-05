/*
 * Declarações de associação da APyB: pedido (associados/declaracao) e verificação
 * (declaracoes/verificar). O conf.py carrega este script só nessas duas páginas, e ele age
 * onde encontra #declaracao-pedido ou #declaracao-verificar. A URL da API vem do conf.py.
 * Nada aqui usa innerHTML com dados da API: tudo entra como texto.
 */
(function () {
  "use strict";

  const TOKEN_VALIDO = /^[A-Za-z0-9_-]{20,64}$/;
  const CHAVE_INVALIDA = "Chave de verificação inválida.";
  const CAPTCHA_INDISPONIVEL =
    "Não foi possível carregar o captcha. Desative bloqueadores para este site e recarregue a página.";
  const ESPERA_DO_CAPTCHA_MS = 15000;
  let ultimaConsulta = 0;
  let captchaFalhou = false;

  function dataBr(iso) {
    if (!iso) return "";
    const [ano, mes, dia] = iso.split("-");
    return `${dia}/${mes}/${ano}`;
  }

  function situacaoTexto(d) {
    if (d.situacao === "emitida") {
      return `Declaração autêntica, válida até ${dataBr(d.valida_ate)}.`;
    }
    if (d.situacao === "vencida") {
      return "Declaração autêntica, mas vencida.";
    }
    if (d.situacao === "revogada") {
      return `Declaração revogada em ${dataBr(d.revogada_em)}.`;
    }
    return "Situação desconhecida.";
  }

  function baseDaApi(elemento) {
    return (elemento.dataset.api ?? "").replace(/\/+$/, "");
  }

  // Segunda barreira: sem serviço configurado, nenhum envio nativo (a chave não pode ir para o GitHub Pages).
  function bloquearEnvios(raiz) {
    if (raiz.tagName === "FORM") raiz.addEventListener("submit", (e) => e.preventDefault());
    raiz.querySelectorAll("form").forEach((f) => f.addEventListener("submit", (e) => e.preventDefault()));
  }

  function mostrar(alvo, texto, tipo) {
    alvo.replaceChildren(document.createTextNode(texto));
    alvo.dataset.tipo = tipo ?? "";
  }

  /**
   * Avisa uma vez se o script do Turnstile não carregar: o `onerror` da tag (bloqueador, rede)
   * chama window.declaracoesAoFalharCaptcha, e sem Turnstile em ESPERA_DO_CAPTCHA_MS conta como falha.
   * @param {() => void} aviso Mostra CAPTCHA_INDISPONIVEL na página.
   */
  function vigiarCaptcha(aviso) {
    const falhar = () => {
      if (window.turnstile || captchaFalhou) return;
      captchaFalhou = true;
      aviso();
    };
    window.declaracoesAoFalharCaptcha = falhar;
    if (window.declaracoesCaptchaFalhou) falhar();
    else setTimeout(falhar, ESPERA_DO_CAPTCHA_MS);
  }

  function captchaIndisponivel() {
    return captchaFalhou && !window.turnstile;
  }

  /**
   * O link do PDF vem da API: só é usado se for http(s), nunca javascript: ou data:.
   * @param {unknown} texto
   * @returns {string | null}
   */
  function urlDoPdf(texto) {
    try {
      const url = new URL(texto);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
    } catch {
      return null;
    }
  }

  // Pedido -------------------------------------------------------------------

  /**
   * Liga o formulário de pedido; sem API ou site key configuradas, ele fica desativado.
   * @param {HTMLFormElement} form Formulário #declaracao-pedido, com data-api e data-sitekey.
   */
  function iniciarPedido(form) {
    const base = baseDaApi(form);
    const resposta = form.querySelector("#declaracao-pedido-resposta");
    const botao = form.querySelector("button[type=submit]");
    const grupo = form.querySelector("fieldset");
    if (!base || !form.dataset.sitekey) {
      mostrar(resposta, "Pedido indisponível no momento.", "aviso");
      botao.disabled = true;
      bloquearEnvios(form);
      return;
    }
    if (grupo) grupo.disabled = false;
    vigiarCaptcha(() => mostrar(resposta, CAPTCHA_INDISPONIVEL, "erro"));
    form.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const email = form.elements.email.value.trim();
      const captcha = form.querySelector("[name='cf-turnstile-response']")?.value ?? "";
      if (!captcha) {
        mostrar(resposta, captchaIndisponivel() ? CAPTCHA_INDISPONIVEL : "Confirme o captcha antes de enviar.", "erro");
        return;
      }
      botao.disabled = true;
      mostrar(resposta, "Enviando…", "");
      try {
        const r = await fetch(`${base}/declaracoes`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, captcha }),
        });
        if (r.status === 202) {
          mostrar(resposta, (await r.json()).mensagem, "ok");
        } else if (r.status === 429) {
          mostrar(resposta, "Muitos pedidos no momento. Tente de novo mais tarde.", "aviso");
        } else if (r.status === 400) {
          mostrar(resposta, "Não foi possível validar o pedido. Confira o e-mail e tente de novo.", "erro");
        } else {
          mostrar(resposta, "Algo deu errado do nosso lado. Tente de novo mais tarde.", "erro");
        }
      } catch {
        mostrar(resposta, "Não foi possível falar com o serviço. Verifique sua conexão e tente de novo.", "erro");
      } finally {
        botao.disabled = false;
        window.turnstile?.reset();
      }
    });
  }

  // Verificação --------------------------------------------------------------

  function campo(lista, rotulo, valor) {
    const dt = document.createElement("dt");
    dt.textContent = rotulo;
    const dd = document.createElement("dd");
    dd.textContent = valor;
    lista.append(dt, dd);
  }

  function renderizar(alvo, d) {
    alvo.replaceChildren();
    alvo.dataset.tipo = d.situacao === "emitida" ? "ok" : "aviso";
    const titulo = document.createElement("p");
    titulo.className = "declaracao-situacao";
    titulo.textContent = situacaoTexto(d);
    const lista = document.createElement("dl");
    lista.className = "declaracao-dados";
    campo(lista, "Nome", d.nome || "(removido após o prazo de retenção)");
    campo(lista, "Categoria", d.categoria);
    campo(lista, "Associado(a) desde", dataBr(d.desde));
    campo(lista, "Emitida em", dataBr(d.emitida_em));
    campo(lista, "Válida até", dataBr(d.valida_ate));
    alvo.append(titulo, lista);
    const pdf = d.pdf_disponivel ? urlDoPdf(d.pdf_url) : null;
    if (pdf) {
      const bloco = document.createElement("p");
      const link = document.createElement("a");
      link.href = pdf;
      link.textContent = "Baixar o PDF";
      const nota = document.createElement("small");
      nota.textContent = " (link válido por alguns minutos)";
      bloco.append(link, nota);
      alvo.append(bloco);
    }
  }

  /**
   * Liga a página de verificação. O estado abaixo resolve três situações:
   * - o captcha (token de uso único) pode chegar antes ou depois da chave: a chave espera em `pendente`;
   * - consultas podem se sobrepor: só a mais recente (`ultimaConsulta`) mostra resultado;
   * - durante uma consulta (`emVoo`, o número dela), o campo oculto do Turnstile ainda guarda o token já usado.
   * @param {HTMLElement} raiz Elemento #declaracao-verificar, com data-api e data-sitekey.
   */
  function iniciarVerificacao(raiz) {
    const base = baseDaApi(raiz);
    const alvo = raiz.querySelector("#declaracao-resultado");
    if (!base || !raiz.dataset.sitekey) {
      mostrar(alvo, "Verificação indisponível no momento.", "aviso");
      bloquearEnvios(raiz);
      return;
    }
    const formChave = raiz.querySelector("#verificar-chave");
    raiz.querySelectorAll("fieldset").forEach((g) => { g.disabled = false; });

    let captcha = window.declaracoesCaptchaToken ?? ""; // token entregue antes do script carregar
    let pendente = null; // chave aguardando o captcha
    let emVoo = 0; // número da consulta em andamento; 0 quando nenhuma

    function tokenCaptcha() {
      if (captcha) return captcha;
      if (emVoo) return ""; // o campo oculto ainda guarda o token já usado
      return raiz.querySelector("[name='cf-turnstile-response']")?.value ?? "";
    }

    function reiniciarCaptcha() {
      captcha = "";
      window.turnstile?.reset();
    }

    /**
     * Consulta a API e mostra o resultado, se esta ainda for a consulta mais recente.
     * Consome o token do captcha e pede um novo ao Turnstile no fim, com sucesso ou erro.
     * @param {string} token Chave de verificação já validada.
     * @param {string} tokenDoCaptcha Token do Turnstile para esta consulta.
     */
    async function consultar(token, tokenDoCaptcha) {
      const minha = ++ultimaConsulta;
      pendente = null;
      captcha = ""; // token de uso único
      emVoo = minha;
      mostrar(alvo, "Consultando…", "");
      const caminho = `/declaracoes/${encodeURIComponent(token)}?captcha=${encodeURIComponent(tokenDoCaptcha)}`;
      try {
        const r = await fetch(`${base}${caminho}`);
        if (minha !== ultimaConsulta) return;
        if (r.status === 404) {
          mostrar(alvo, "Nenhuma declaração encontrada com essa chave.", "erro");
          return;
        }
        if (r.status === 400) {
          let corpo = null;
          try { corpo = await r.json(); } catch { /* corpo vazio ou não JSON */ }
          if (minha !== ultimaConsulta) return;
          if (corpo?.erro === "captcha_invalido") {
            mostrar(alvo, "Não foi possível validar o captcha. Tente de novo.", "erro");
          } else {
            mostrar(alvo, "Não foi possível consultar agora. Tente mais tarde.", "erro");
          }
          return;
        }
        if (!r.ok) {
          mostrar(alvo, "Não foi possível consultar agora. Tente mais tarde.", "erro");
          return;
        }
        const dados = await r.json();
        if (minha !== ultimaConsulta) return;
        renderizar(alvo, dados);
      } catch {
        if (minha !== ultimaConsulta) return;
        mostrar(alvo, "Não foi possível falar com o serviço. Verifique sua conexão e tente de novo.", "erro");
      } finally {
        if (emVoo === minha) emVoo = 0;
        if (minha === ultimaConsulta) pendente = null;
        reiniciarCaptcha();
      }
    }

    /**
     * Guarda a chave em `pendente` até o captcha chegar, descartando respostas de consultas anteriores.
     * Se o Turnstile não carregou, mostra isso em vez do aviso.
     */
    function aguardarCaptcha(token, aviso, tipo) {
      ultimaConsulta++;
      pendente = { token, aviso };
      if (captchaIndisponivel()) mostrar(alvo, CAPTCHA_INDISPONIVEL, "erro");
      else mostrar(alvo, aviso, tipo);
    }

    /**
     * Consulta já, se houver captcha; senão a chave espera o captcha.
     * @param {string} token Chave de verificação já validada.
     */
    function enviar(token) {
      const t = tokenCaptcha();
      if (t) {
        consultar(token, t);
        return;
      }
      aguardarCaptcha(token, "Confirme o captcha para verificar.", "aviso");
    }

    /**
     * Verifica a chave digitada (ou vinda do QR): recusa formato inválido sem consultar a API.
     * @param {string} texto Chave como digitada, com espaços em volta se houver.
     */
    function porChave(texto) {
      const token = texto.trim();
      if (!token) return;
      if (!TOKEN_VALIDO.test(token)) {
        ultimaConsulta++;
        pendente = null;
        mostrar(alvo, CHAVE_INVALIDA, "erro");
        return;
      }
      enviar(token);
    }

    /**
     * Lê a chave do fragmento da URL (#chave, vindo do QR code). Âncoras de títulos da própria
     * página são ignoradas; a consulta espera o captcha, que normalmente se resolve sozinho.
     */
    function doFragmento() {
      let token;
      try {
        token = decodeURIComponent(window.location.hash.slice(1)).trim();
      } catch {
        ultimaConsulta++;
        pendente = null;
        mostrar(alvo, CHAVE_INVALIDA, "erro");
        return;
      }
      if (!token) return;
      // Âncora de título da própria página (ex.: clique no índice): não é uma chave.
      if (document.getElementById(token)) return;
      formChave.elements.chave.value = token;
      if (!TOKEN_VALIDO.test(token)) {
        porChave(token);
        return;
      }
      if (tokenCaptcha()) {
        consultar(token, tokenCaptcha());
        return;
      }
      aguardarCaptcha(token, "Verificando…", "");
    }

    window.declaracoesCaptchaPronto = function (t) {
      captcha = t ?? "";
      if (captcha && pendente) consultar(pendente.token, captcha);
    };
    window.declaracoesCaptchaExpirou = function () {
      captcha = "";
      if (pendente) mostrar(alvo, "Confirme o captcha para verificar.", "aviso");
    };
    window.declaracoesCaptchaErro = window.declaracoesCaptchaExpirou;

    formChave.addEventListener("submit", (e) => { e.preventDefault(); porChave(formChave.elements.chave.value); });
    window.addEventListener("hashchange", doFragmento);
    vigiarCaptcha(() => mostrar(alvo, CAPTCHA_INDISPONIVEL, "erro"));
    doFragmento();
  }

  if (typeof document !== "undefined") {
    const iniciar = () => {
      const pedido = document.getElementById("declaracao-pedido");
      if (pedido) iniciarPedido(pedido);
      const verificar = document.getElementById("declaracao-verificar");
      if (verificar) iniciarVerificacao(verificar);
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
    else iniciar();
  }
})();
