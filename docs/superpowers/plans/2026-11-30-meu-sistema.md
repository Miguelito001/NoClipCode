# Meu Sistema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adicionar uma ferramenta “Meu sistema” que exiba informações técnicas locais e consulte automaticamente IP público e região aproximada.

**Architecture:** Funções puras em `lib/system-info.ts` normalizam capacidades do navegador e a resposta externa. Um componente cliente em `app/meu-sistema/page.tsx` coleta os dados locais, consulta um único endpoint HTTPS do `ipwho.is` e renderiza cartões copiáveis sem persistência. O catálogo central integra automaticamente home, busca e sitemap.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Lucide, Vitest, Web APIs nativas.

**Spec:** `docs/superpowers/specs/2026-11-30-meu-sistema-design.md`

## Global Constraints

- O catálogo deve passar de exatamente 58 para exatamente 59 ferramentas.
- Não criar serial, IMEI, MAC, fingerprint persistente, GPS ou permissão de localização.
- Não persistir dados em cookies, Local Storage, IndexedDB, Cache Storage, query strings ou analytics.
- A única nova transmissão autorizada é `GET https://ipwho.is/?fields=ip,success,message,type,country,country_code,region,region_code,city,connection&lang=pt-BR`.
- Não enviar informações locais do dispositivo ao provedor externo.
- A localização deve ser rotulada como aproximação por IP.
- A interface deve permanecer utilizável sem overflow horizontal em 390 × 844.

## Review Focus

- `navigator.userAgentData` ausente: usar User-Agent/plataforma sem lançar erro; coberto na Task 1.
- GPU/WebGL bloqueado ou mascarado: retornar “Não informado pelo navegador”; coberto na Task 1.
- Resposta externa malformada ou `success: false`: rejeitar dados parciais e mostrar nova tentativa; coberto nas Tasks 1 e 2.
- Timeout/abort da rede: terminar o carregamento e apresentar erro acessível; coberto na Task 2.
- Valores locais incompletos em navegadores móveis: relatório deve omitir somente campos ausentes, sem quebrar a cópia; coberto na Task 1.

---

### Task 1: Modelo e normalização das informações

**Files:**
- Create: `lib/system-info.ts`
- Create: `lib/system-info.test.ts`

**Interfaces:**
- Consumes: valores serializáveis obtidos das Web APIs pelo componente cliente.
- Produces: `detectBrowser(userAgent: string): string`, `detectOS(userAgent: string, platform?: string): string`, `formatBytesApprox(gigabytes?: number): string`, `normalizePublicNetwork(value: unknown): PublicNetworkInfo`, `buildSystemReport(sections: SystemSection[]): string`, tipos `SystemField`, `SystemSection` e `PublicNetworkInfo`.

- [ ] **Step 1: Escrever testes falhando para navegador, sistema e ausências**

  Cobrir Chrome/Edge/Firefox/Safari, Windows/macOS/Android/iOS/Linux, valor vazio e memória indefinida com fallback literal `Não informado pelo navegador`.

- [ ] **Step 2: Executar os testes e confirmar falha**

  Run: `npx vitest run lib/system-info.test.ts`
  Expected: FAIL porque `lib/system-info.ts` ainda não existe.

- [ ] **Step 3: Implementar os detectores puros**

  Implementar as assinaturas declaradas sem dependências externas e sem fingerprinting.

- [ ] **Step 4: Escrever testes falhando para resposta do IP**

  Validar uma resposta completa, campos opcionais, `success: false`, objeto inválido e conexão sem ASN/ISP.

- [ ] **Step 5: Implementar `normalizePublicNetwork`**

  Aceitar somente strings/números esperados, converter ASN para texto e lançar erro legível em falha do provedor.

- [ ] **Step 6: Escrever e fazer passar testes do relatório**

  Asserir títulos de seção, pares `rótulo: valor`, omissão de ausências e nota `Localização aproximada pelo IP.`.

- [ ] **Step 7: Executar testes da unidade**

  Run: `npx vitest run lib/system-info.test.ts`
  Expected: todos PASS.

- [ ] **Step 8: Commit**

  `git add lib/system-info.ts lib/system-info.test.ts && git commit -m "test: define system information model"`

### Task 2: Página Meu sistema e consulta automática

**Files:**
- Create: `app/meu-sistema/page.tsx`
- Create: `app/meu-sistema/layout.tsx`
- Modify: `components/tool-page.tsx`

**Interfaces:**
- Consumes: todas as funções e tipos produzidos na Task 1.
- Produces: rota cliente `/meu-sistema`; `ToolPage` ganha prop opcional `processingNotice?: ReactNode`, preservando o comportamento atual quando omitida.

- [ ] **Step 1: Alterar `ToolPage` para aceitar aviso de processamento customizado**

  O padrão continua sendo `<LocalProcessingBadge />`; a página nova fornece aviso âmbar identificando `ipwho.is`.

- [ ] **Step 2: Criar metadata específica da rota**

  Título `Meu sistema`, descrição de diagnóstico técnico e canonical `/meu-sistema`.

- [ ] **Step 3: Implementar coleta local segura no cliente**

  Coletar OS, navegador, UA, plataforma/arquitetura disponível, idioma, fuso, `hardwareConcurrency`, `deviceMemory`, toque, resolução, viewport, DPR, profundidade de cor, estado online e GPU/WebGL; encapsular acessos opcionais e preencher fallback.

- [ ] **Step 4: Implementar consulta automática única**

  Usar o endpoint fixo da restrição global, `AbortController`, timeout de 8 segundos, cleanup no unmount e função `loadNetwork()` reutilizada pelo botão “Tentar novamente”.

- [ ] **Step 5: Implementar estados da seção de rede**

  Renderizar loading, sucesso e erro com `role="status"`/`role="alert"`; nunca ocultar que a localização é aproximada.

- [ ] **Step 6: Implementar cartões e cópia**

  Resumo com sistema, navegador, IP e região; quatro seções; cópia por campo e “Copiar relatório” via `navigator.clipboard` somente em clique, com feedback acessível.

- [ ] **Step 7: Verificar lint e tipos da página**

  Run: `npm run lint && npm run typecheck`
  Expected: exit 0, sem novos warnings.

- [ ] **Step 8: Commit**

  `git add app/meu-sistema components/tool-page.tsx && git commit -m "feat: add meu sistema diagnostics page"`

### Task 3: Catálogo, documentação e contrato de privacidade

**Files:**
- Modify: `lib/tools.ts`
- Modify: `lib/creative-tools.test.ts`
- Modify: `README.md`
- Modify: `PRIVACY_CONTRACT.md`
- Modify: `app/privacy/page.tsx`

**Interfaces:**
- Consumes: rota `/meu-sistema` da Task 2.
- Produces: catálogo de 59 ferramentas e divulgação permanente da consulta externa.

- [ ] **Step 1: Atualizar primeiro o teste do total para 59**

  Alterar a asserção existente de 58 para 59 e executar `npx vitest run lib/creative-tools.test.ts`; esperado: FAIL com 58 recebidas.

- [ ] **Step 2: Registrar a ferramenta no catálogo**

  Adicionar entrada em `Rede` com ícone de monitor/CPU, descrição sobre sistema/IP e keywords `sistema`, `hardware`, `navegador`, `ip`, `gpu`, `diagnóstico`.

- [ ] **Step 3: Executar o teste do catálogo**

  Run: `npx vitest run lib/creative-tools.test.ts`
  Expected: PASS com 59 ferramentas.

- [ ] **Step 4: Atualizar README**

  Alterar o total para 59 e documentar “Meu sistema” em Rede, incluindo a exceção da consulta automática ao `ipwho.is`.

- [ ] **Step 5: Atualizar o contrato permanente**

  Adicionar exceção estreita para ferramentas cujo objetivo exige IP público: provedor identificado, divulgação visível, minimização de campos, HTTPS, sem persistência e sem fallback silencioso.

- [ ] **Step 6: Atualizar a política pública**

  Identificar `ipwho.is`, finalidade, IP/estado/cidade/ISP/ASN recebidos, caráter aproximado, chamada automática ao abrir `/meu-sistema` e link para a política do provedor.

- [ ] **Step 7: Commit**

  `git add lib/tools.ts lib/creative-tools.test.ts README.md PRIVACY_CONTRACT.md app/privacy/page.tsx && git commit -m "docs: disclose system network lookup"`

### Task 4: Auditoria, teste visual e publicação

**Files:**
- Verify only; modify somente para corrigir defeitos encontrados.

**Interfaces:**
- Consumes: aplicação integrada das Tasks 1–3.
- Produces: versão validada e publicada no domínio oficial.

- [ ] **Step 1: Executar a suíte completa**

  Run: `npm run check`
  Expected: lint, TypeScript, Vitest e build com exit 0.

- [ ] **Step 2: Executar build isolado e auditoria de dependências**

  Run: `npm run build`
  Expected: rota `/meu-sistema` pré-renderizada sem erro.

  Run: `npm audit --audit-level=high`
  Expected: registrar vulnerabilidades transitivas existentes; não usar `--force` para migração quebradora.

- [ ] **Step 3: Auditar transmissão e persistência**

  Run: `rg -n "fetch\\(|axios|XMLHttpRequest|sendBeacon|localStorage|indexedDB|CacheStorage" app components lib`
  Expected: o único novo envio é o endpoint fixo documentado; nenhum armazenamento novo.

- [ ] **Step 4: Validar desktop e 390 × 844**

  Abrir `/meu-sistema`, confirmar ausência de overflow, quatro seções, estados de rede, valores indisponíveis, cópia por campo e relatório.

- [ ] **Step 5: Validar a requisição real**

  Confirmar exatamente uma consulta automática a `https://ipwho.is/`, nenhum dado local nos parâmetros e nenhuma segunda origem externa.

- [ ] **Step 6: Verificar diff e árvore limpa**

  Run: `git diff --check && git status --short`
  Expected: nenhum erro de whitespace e somente mudanças esperadas antes do commit final.

- [ ] **Step 7: Commit de correções finais, se houver**

  `git add <arquivos-corrigidos> && git commit -m "fix: harden meu sistema diagnostics"`

- [ ] **Step 8: Publicar e validar produção**

  Push do `main`, acompanhar o deploy `Vercel – noclipcode` e confirmar `https://www.noclipcode.com/meu-sistema` com 59 ferramentas no catálogo.
