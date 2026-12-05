!template

# Verificar uma declaração

Confira se uma declaração de associação da APyB é autêntica e válida: leia o QR code impresso nela ou digite a chave de verificação.

```{raw} html
<noscript><p>Esta página precisa de JavaScript.</p></noscript>
<div id="declaracao-verificar" data-api="{{ declaracoes_api_url }}" data-sitekey="{{ turnstile_sitekey }}">
  <div id="declaracao-resultado" role="status" aria-live="polite"></div>
  <form id="verificar-chave" class="declaracao-form" method="post" action="#">
    <fieldset disabled>
      <label for="verificar-chave-campo">Chave de verificação</label>
      <input type="text" id="verificar-chave-campo" name="chave" autocomplete="off" spellcheck="false">
{% if turnstile_sitekey and declaracoes_api_url %}
      <div class="cf-turnstile" data-sitekey="{{ turnstile_sitekey }}" data-language="pt-br" data-callback="declaracoesCaptchaPronto" data-expired-callback="declaracoesCaptchaExpirou" data-error-callback="declaracoesCaptchaErro"></div>
{% endif %}
      <button type="submit">Verificar</button>
    </fieldset>
  </form>
</div>
{% if turnstile_sitekey and declaracoes_api_url %}
<script>
  /* Garante que os callbacks existam antes de o Turnstile chamá-los; declaracoes.js os substitui. */
  window.declaracoesCaptchaToken = "";
  window.declaracoesCaptchaPronto = (t) => { window.declaracoesCaptchaToken = t ?? ""; };
  window.declaracoesCaptchaExpirou = () => { window.declaracoesCaptchaToken = ""; };
  window.declaracoesCaptchaErro = window.declaracoesCaptchaExpirou;
</script>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer
        onerror="window.declaracoesCaptchaFalhou = true; window.declaracoesAoFalharCaptcha?.()"></script>
{% endif %}
```
