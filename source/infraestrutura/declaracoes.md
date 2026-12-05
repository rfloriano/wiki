# Declarações de associação

Pedido em [Declaração de associação](../associados/declaracao.md), verificação em [Verificar uma declaração](../declaracoes/verificar.md). O serviço fica no [apyb/apyb-bot](https://github.com/apyb/apyb-bot); os detalhes técnicos estão no README de lá.

## Como funciona

1. A pessoa informa o e-mail da assinatura e resolve o captcha; só então o serviço confere na Stripe se há assinatura ativa.
2. A data de entrada é a mais antiga entre a primeira fatura paga na Stripe, a base legada e um ajuste da diretoria.
3. O PDF sai com chave de verificação e QR code, assinado com o e-CNPJ A1 ou, sem ele, pela diretoria no gov.br.
4. A verificação mostra se a declaração está válida, vencida ou revogada; nunca se a pessoa continua associada.

Infraestrutura: AWS (Lambda, DynamoDB, S3 e SSM), criada pelo `template.yaml` do apyb-bot; custo de centavos por mês.

## Implantação (uma vez)

1. Na Cloudflare, crie um widget Turnstile para `apyb.python.org.br` (gera a chave pública e a secreta).
2. Crie os segredos como no README do apyb-bot: chave restrita da Stripe, segredo do Turnstile, uma senha de app nova do `noreply@python.org.br` (a mesma conta que já envia os avisos do `apyb/comunidade`) e, no modo `ecnpj`, o e-CNPJ.
3. Copie `samconfig.example.toml` para `samconfig.toml`, preencha e rode `sam build && sam deploy`.
4. Confirme a inscrição nos alarmes (e-mail da AWS SNS).
5. Em `source/conf.py`, troque os valores padrão de `TURNSTILE_SITEKEY` e de `DECLARACOES_API_URL` (saída `ApiUrl` do deploy) e publique o site.
6. Importe a base legada (seção abaixo), grave o endereço da instituição com `apyb-bot instituicao:sincronizar --aplicar` e confira com `apyb-bot instituicao:mostrar`.

### Permissões de quem opera

Leitura e escrita na tabela e no bucket (com `s3:ListBucket`), leitura dos parâmetros SSM, `lambda:GetFunctionConfiguration` e, no modo `ecnpj`, `lambda:InvokeFunction` (a CLI emite pela Lambda; a chave privada não sai da AWS).

### Certificado e-CNPJ

- O A1 vale um ano. O serviço não assina com ele vencido e avisa 30 dias antes.
- O certificado costuma trazer o CPF do representante legal, que vai dentro de cada PDF assinado.

## Base legada mínima

Os dados do site antigo ficam no cofre ([Backup site associados](./backup-associados.md)). Restaure o dump como explicado lá e importe, uma única vez, só o necessário para as declarações (nome, categoria e datas; o e-mail não é guardado, só o hash):

```bash
poetry install --extras "declaracoes legado"
apyb-bot legado:exportar --dsn postgresql://localhost/associadosdb
```

Só quem roda a importação precisa de credenciais AWS na máquina, nesse momento; depois a Lambda lê os registros com o próprio papel dela. Rodar de novo sobrescreve os registros, sem duplicar.

## No dia a dia

Os comandos identificam a declaração pelo e-mail da pessoa; se houver mais de uma, use `--emitida-em AAAA-MM-DD` (o comando lista as opções).

- **Assinatura manual**: assine no gov.br, sem editar, o PDF recebido por e-mail e rode `apyb-bot declaracoes:publicar --email ... assinado.pdf`. Se a conferência recusar um arquivo legítimo, acrescente `--forcar --motivo "..."`.
- **Data de entrada errada**: `apyb-bot declaracoes:ajustar-data --email ... --desde AAAA-MM-DD --evidencia arquivo --motivo "..."` (só antecipa a data). Para remover: `declaracoes:remover-ajuste`.
- **Emitir, reenviar, revogar**: `declaracoes:emitir`, `declaracoes:reenviar` e `declaracoes:revogar --motivo "..."`, todos com `--email ...`.
- **Consultar**: `declaracoes:buscar --email ...`; pendentes de assinatura: `declaracoes:pendentes`.
- **Trocar a presidência**: edite `PresidenteNome` no `samconfig.toml` e faça o deploy.
- **Endereço**: conferido toda segunda no cadastro do CNPJ; mudanças esperam `instituicao:aprovar-endereco`. Correção à mão: `instituicao:atualizar-endereco`; complemento: `instituicao:complemento`.
- **CNPJ fora de ATIVA**: a emissão fica suspensa e a diretoria é avisada.

## Avisos por e-mail

A diretoria recebe um e-mail quando: falta dado para emitir (nome, categoria, data ou um nome que o PDF não consegue desenhar); o processamento falha; uma declaração aguarda assinatura manual; há mudança, divergência ou falha na conferência do endereço; o CNPJ não está ATIVO; uma publicação é forçada; um ajuste de data ou um registro da base legada é removido. Os alarmes da AWS chegam pelo SNS (confirme a inscrição depois do primeiro deploy).

## Rotação de segredos

Troque o valor no SSM ou no Secrets Manager e rode `aws lambda update-function-configuration --function-name <função> --description "rotação $(date +%F)"` para a Lambda recarregar.

## Retenção

Todo dia, o serviço apaga o PDF, o nome, o e-mail e o motivo de uma revogação das declarações vencidas há mais de 5 anos; hash e datas ficam. Exceção: correções da data de entrada (e a evidência) ficam enquanto a pessoa for associada e são apagadas a pedido (`declaracoes:remover-ajuste`). Os registros da base legada (nome, categoria e datas) ficam sem prazo, como histórico de associação, e são apagados a pedido (`apyb-bot legado:remover --email ...`). A recuperação do DynamoDB (35 dias) e as versões antigas do S3 (30 dias) guardam dados apagados por um tempo.
