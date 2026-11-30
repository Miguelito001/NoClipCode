# Design — Meu sistema

## Intenção

Adicionar ao NoClipCode uma ferramenta `/meu-sistema` que apresente, de forma legível e copiável, as informações técnicas que o navegador consegue observar sobre o dispositivo. A página também deve consultar automaticamente o IP público e a região aproximada para ajudar em diagnóstico e suporte.

## Objetivos

- Mostrar sistema operacional, navegador, plataforma/arquitetura quando disponível, User-Agent, idioma e fuso horário.
- Mostrar CPU lógica, memória aproximada, capacidade de toque, resolução, viewport, escala de pixels, profundidade de cor e estado online.
- Tentar identificar a GPU/WebGL e informar quando o navegador mascara esse dado.
- Consultar automaticamente `https://ipwho.is/` por HTTPS, solicitando somente os campos necessários: IP, tipo, país, código do país, estado/região, código regional, cidade e conexão/ASN/ISP.
- Deixar explícito, antes e durante o carregamento, que a seção de rede envia o IP ao `ipwho.is`; não armazenar a resposta.
- Permitir copiar cada valor e copiar um relatório completo de diagnóstico, sempre por gesto explícito.
- Integrar a ferramenta ao catálogo, busca, sitemap, SEO e README, elevando o total de 58 para 59 ferramentas.

## Não objetivos e limites

- Não tentar obter serial, IMEI, MAC, nome do computador ou outros identificadores bloqueados pelo navegador.
- Não criar fingerprint persistente nem combinar características em um identificador único.
- Não usar GPS, solicitar permissão de localização ou alegar localização exata.
- Não enviar os dados locais do dispositivo ao NoClipCode ou ao provedor de IP.
- Não salvar informações em cookies, Local Storage, IndexedDB, URL ou analytics.

## Abordagens consideradas

1. **Consulta direta no navegador — escolhida.** Retorna o IP real do visitante, preserva a arquitetura estática e evita backend próprio. O terceiro `ipwho.is` recebe o IP automaticamente ao abrir a rota.
2. **Função intermediária na Vercel.** Ofereceria controle de resposta, mas introduziria backend, logs e manutenção, além de conflitar com o foco local do projeto.
3. **Dois provedores com fallback.** Melhoraria disponibilidade, mas compartilharia o IP com mais terceiros; descartada por privacidade.

## Interface e comportamento

- Manter a linguagem visual terminal/retro do NoClipCode.
- Cabeçalho “Meu sistema” com descrição clara e aviso âmbar: os dados do dispositivo são lidos localmente; IP e região vêm do `ipwho.is`.
- Resumo inicial com sistema, navegador, IP público e região.
- Seções em cartões: “Sistema e navegador”, “Hardware disponível”, “Tela e interface” e “Rede e região”.
- Campos indisponíveis aparecem como “Não informado pelo navegador”, sem inventar valores.
- A consulta de rede começa uma única vez ao montar a página, usa `AbortController` com timeout, valida o formato da resposta e oferece “Tentar novamente” em falhas ou limite do provedor.
- Estado/região e cidade aparecem como “localização aproximada pelo IP”.
- Botões de cópia oferecem retorno visual acessível; o relatório omite campos indisponíveis e inclui uma nota de que a localização é aproximada.
- Layout sem rolagem horizontal em 390 × 844 e compatível com teclado/leitores de tela.

## Privacidade e segurança

- `ToolPage` deverá aceitar uma variante que não mostre automaticamente o selo de processamento inteiramente local.
- O `PRIVACY_CONTRACT.md` receberá uma exceção estreita: ferramentas de rede podem consultar um serviço identificado quando o recurso exige o IP público, desde que haja divulgação visível, minimização, ausência de persistência e nenhum envio de outros dados.
- A política `/privacy` identificará o `ipwho.is`, a finalidade, os campos recebidos e a natureza aproximada da região.
- A requisição usará endpoint HTTPS fixo, sem conteúdo do usuário na URL e sem fallback silencioso para outro provedor.

## Validação

- Testes unitários para parsing do User-Agent, normalização da resposta externa, relatório e valores indisponíveis.
- Teste de falha, timeout e nova tentativa da consulta.
- Auditoria estática de `fetch`, armazenamento e URLs para confirmar que somente o endpoint documentado foi adicionado.
- Teste real em desktop e viewport 390 × 844, incluindo cópia, estados de carregamento/erro e ausência de overflow.
- `npm run check`, `npm run build`, `npm audit` e `git diff --check` antes da publicação.
