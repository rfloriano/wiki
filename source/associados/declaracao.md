!template

# Declaração de associação

Peça aqui a declaração de associação à APyB. Ela é enviada em PDF, assinada digitalmente, para o e-mail da sua assinatura.

Para conferir uma declaração, acesse [Verificar uma declaração](../declaracoes/verificar.md).

```{raw} html
<noscript><p>Esta página precisa de JavaScript.</p></noscript>
<form id="declaracao-pedido" class="declaracao-form" method="post" action="#" data-api="{{ declaracoes_api_url }}" data-sitekey="{{ turnstile_sitekey }}">
  <fieldset disabled>
    <label for="declaracao-email">E-mail usado na assinatura da APyB</label>
    <input type="email" id="declaracao-email" name="email" required autocomplete="email">
{% if turnstile_sitekey and declaracoes_api_url %}
    <div class="cf-turnstile" data-sitekey="{{ turnstile_sitekey }}" data-language="pt-br"></div>
{% endif %}
    <button type="submit">Pedir a declaração</button>
  </fieldset>
  <p id="declaracao-pedido-resposta" role="status" aria-live="polite"></p>
</form>
{% if turnstile_sitekey and declaracoes_api_url %}
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer
        onerror="window.declaracoesCaptchaFalhou = true; window.declaracoesAoFalharCaptcha?.()"></script>
{% endif %}
```

## Como funciona

- Acabou de se associar? Aguarde alguns minutos antes de pedir.
- A declaração chega em alguns minutos.
- Não chegou? Confira o spam e se o e-mail é o da assinatura (dá para ver no portal da Stripe, em ["Já é associado?"](associe-se.rst)).

## Privacidade

- Guardamos a declaração emitida (nome, categoria, datas, e-mail e PDF) para que ela possa ser verificada. O PDF, o nome e o e-mail são apagados 5 anos depois do fim da validade.
- Só quem tem a chave impressa na declaração consegue consultá-la.
