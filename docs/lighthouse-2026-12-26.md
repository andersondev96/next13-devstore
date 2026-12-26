# Lighthouse — análise e plano de melhoria

**URL avaliada:** `http://localhost:3000/`
**Data da coleta:** 26/12/2026
**Versão do Lighthouse:** 13.6.0
**Ambiente:** Chrome/Opera 142, Next.js 16.2.10
**Arquivo-fonte:** `localhost_2026-12-26_16-54-28.html`

## 1. Resumo executivo

O Lighthouse Report identificou que a aplicação tem boa estrutura de acessibilidade e SEO, mas ainda precisa de melhorias relevantes em desempenho.

| Categoria | Nota | Resultado |
|---|---:|---|
| Performance | 49/100 | Pior categoria |
| Accessibility | 96/100 | Bom, com correções pontuais |
| Best Practices | 100/100 | Excelente |
| SEO | 92/100 | Bom, com melhorias de rastreamento |

Os principais gargalos são:

1. Resposta inicial lenta do documento: 630 ms.
2. Total Blocking Time elevado: 570 ms.
3. 1,9 s gastos com execução e inicialização de JavaScript.
4. Maior parte do trabalho da thread principal ocorre na avaliação de scripts.
5. LCP identificado em 2.5 s, acima da faixa desejada.
6. CLS de 0,172, acima do limite recomendado de 0,1.
7. Contraste insuficiente em componentes violetas.
8. Divergência entre o nome acessível e o texto visível de "Minha conta".
9. `robots.txt` inválido ou ausente e falhas de source map.

> **Nota sobre o ambiente:** a execução foi feita em `localhost`. Os chunks de Next.js exibem URLs de desenvolvimento, incluindo Next DevTools e ferramentas de desenvolvimento. Portanto, o tamanho e o tempo de JavaScript devem ser confirmados em uma segunda execução com `next build`/`next start` e sem extensões relevantes do navegador.

## 2. Métricas Core Web Vitals

| Métrica | Resultado | Limite desejado | Status |
|---|---:|---:|---|
| FCP | 1.0 s | <= 1.8 s | Atende |
| LCP | 2.5 s | <= 2.5 s | Limite, mas não confortável |
| TBT | 570 ms | <= 200 ms | Crítico |
| CLS | 0,172 | <= 0,1 | Crítico |
| TTI | 2.9 s | <= 3.8 s | Atenção |
| INP/interaction | Não exibido diretamente | <= 200 ms | Validar em campo |

### 2.1 Largest Contentful Paint

O LCP atual é a imagem do card "Camiseta Build the Future".

- Tempo até o primeiro byte: aproximadamente 678 ms.
- Delay antes de descobrir/carregar o recurso: aproximadamente 859 ms.
- Download do recurso: aproximadamente 1.346 ms.
- Renderização do elemento: aproximadamente 134 ms.
- O elemento já usa `loading="eager"` e tem prioridade de entrada na grade.
- Falta `fetchpriority="high"` na imagem detectada como LCP.
- O recurso foi descoberto no HTML e não usa lazy loading.

Arquivo relacionado: [`product-card.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-card.tsx).

### 2.2 Cumulative Layout Shift

- CLS medido: `0,1724507033130475`.
- O elemento principal responsável pelo deslocamento foi a área `<main>`.
- A grade ou os filtros parecem mudar de tamanho/apresentação após a hidratação ou carregamento dos dados.
- Isso deve ser confirmado em repetidas execuções de Mobile e Desktop.

## 3. Achados detalhados

### P0 — Corrigir carregamento inicial

**Tempo de resposta do documento**

- O documento levou 630 ms até o server response time.
- TTFB do Lighthouse: 633 ms no componente de latência.
- Meta: <= 300 ms em ambiente de produção representativo.

**Ações**

- Confirmar latência em modo produção, não em servidor de desenvolvimento.
- Executar o banco em região próxima da aplicação.
- Revisar consultas da Home e medir `count` e `findMany` separadamente.
- Preservar `unstable_cache`/revalidação já existente sem ampliar stale data de estoque.
- Habilitar cache HTTP/CDN somente onde o conteúdo puder ser reutilizado com segurança.
- Adicionar métricas de duração no servidor e manter apenas logs com contexto útil.

Arquivos relacionados:

- [`page.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/page.tsx)
- [`products.ts`](/home/anderson/Projects/next13-devstore/src/lib/products.ts)

**Critério de aceite**

- TTFB observado <= 300 ms no ambiente de CI/produção.
- Metade da amostra não deve ultrapassar 500 ms.
- Nenhuma consulta de banco é executada para conteúdo já disponível em cache seguro.

### P0 — Reduzir JavaScript e trabalho da thread principal

O relatório encontrou:

- `3.6 s` de trabalho principal:
  - `1.810 s` avaliando scripts.
  - `603 ms` parseando HTML/CSS.
  - `217 ms` em layout/estilo.
- `1.9 s` de bootup de JavaScript.
- 570 ms de TBT.
- Potencial First Input Delay de aproximadamente 600 ms.

O chunk de Next DevTools em desenvolvimento teve 218 KiB com 62% não utilizados. A coleção em modo produção é obrigatória, mas em produção não devem existir chunks de desenvolvimento.

**Ações**

- Reexecutar em produção e desativar extensões do Chrome.
- Rodar análise de bundle com o Webpack e registrar a saída.
- Remover imports globais que puxam bibliotecas inteiras.
- Dividir componentes da Home em Client Components apenas quando houver interação.
- Carregar carrinho, wishlist e feedback sob demanda quando a página exigir.
- Manter Sentry, Sonner e NextAuth sob os limites já definidos no projeto.
- Revisar providers globais do layout da loja.
- Marcar transições caras com `startTransition` ou evitar trabalho síncrono durante scroll.
- Virtualizar ou limitar a quantidade inicial de cards se o catálogo crescer.

Arquivos relacionados:

- [`product-list.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-list.tsx)
- [`store-layout.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/store-layout.tsx)
- [`store-layout-client.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/store-layout-client.tsx)

**Critério de aceite**

- TBT <= 200 ms em Desktop.
- TBT <= 300 ms em Mobile representativo.
- Script Evaluation <= 1 s em produção.
- Redução mensurável de pelo menos 200 KiB no JavaScript inicial.

### P0 — Corrigir o LCP

**Ações**

- Definir `priority`/`fetchPriority="high"` na imagem de destaque/LCP.
- Não usar `loading="eager"` em todas as primeiras cards: eager somente para a primeira linha/LCP.
- Precarregar o recurso correto a partir da renderização dos dados reais.
- Confirmar que a imagem não é ocultada por CSS ou overlay.
- Ajustar `sizes` para não solicitar uma imagem maior que o cartão.
- Definir `quality` adequado e testar AVIF/WebP; manter a otimização pelo `next/image`.
- Definir largura/altura explícitas ou reservar espaço no contêiner.

**Critério de aceite**

- LCP <= 2.5 s em Mobile e Desktop.
- A imagem LCP tem `fetchpriority=high`.
- Apenas o número necessário de imagens é eager.
- Nenhum aumento de CLS após o carregamento da imagem.

### P1 — Eliminar Layout Shift

**Ações**

- Reservar dimensões estáveis para a grade, cards e filtros.
- Não inserir headers, banners ou skeletons que alterem a altura após hidratação.
- Garantir que `<main>` mantenha altura mínima compatível com o estado de carregamento.
- Usar placeholders com dimensões iguais ao conteúdo final.
- Evitar reordenar os cards em momentos posteriores à primeira pintura, exceto quando isso estiver associado a estoque real conhecido antes da renderização.
- Preservar o estado da lista quando filtros ou navegação forem atualizados.

Arquivos relacionados:

- [`product-card.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-card.tsx)
- [`product-list.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-list.tsx)
- [`loading.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/loading.tsx)

**Critério de aceite**

- CLS <= 0,1 em três execuções consecutivas de cada perfil.
- Nenhum deslocamento visível acima de 5 px em componentes críticos.

### P1 — Otimizar imagens

O relatório estima economia potencial de 198 KiB em imagens.

- O card "Boné Trucker" exibia 415 px, mas recebeu uma versão de 640 px.
- O mesmo problema foi observado em outros cards da primeira página.
- Imagens lazy usam srcset, mas o destino inicial ainda pode ser maior que o necessário.

**Ações**

- Validar os breakpoints reais em `sizes`.
- Ajustar os tamanhos `w` gerados pelo Next.js às larguras 320/415/480/640.
- Reduzir qualidade onde não houver perda perceptível; manter o preço 75 como ponto inicial.
- Gerar variantes WebP/AVIF no pipeline do catálogo.
- Padronizar imagens quadradas de produto com dimensão mínima suficiente.
- Verificar se existe imagem 640 px necessária em algumas telas mais largas.

**Critério de aceite**

- Economia >= 100 KiB em Mobile.
- Nenhum produto acima de 100 KiB na grade inicial, exceto exceções documentadas.
- O LCP não piora após o ajuste de qualidade.

### P1 — Corrigir acessibilidade

Havia 10 ocorrências de contraste insuficiente:

- Texto branco sobre `bg-violet-500` teve contraste `4.23:1`.
- O limite exigido para texto de 16 px normal é `4.5:1`.

Ocorrências detectadas incluem botão "Filtrar", preços e vários cards.

Também foi detectada divergência entre o nome acessível e o texto visível em "Minha conta".

**Ações**

- Trocar violeta claro por uma tonalidade com contraste >= 4.5:1 ou usar texto escuro.
- Definir o contraste como regra reutilizável no design system.
- Revisar texto branco sobre fundos de marca no hover e em estados ativos.
- Alterar `aria-label="Minha conta"` para não contradizer o texto "Anderson", ou remover o rótulo desnecessário.
- Validar botões com `axe`, teclado e leitor de tela.

Arquivos relacionados:

- [`product-filters.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-filters.tsx)
- [`product-card.tsx`](/home/anderson/Projects/next13-devstore/src/app/(store)/(home)/product-card.tsx)
- [`header-auth-actions.tsx`](/home/anderson/Projects/next13-devstore/src/features/auth/header-auth-actions.tsx)
- [`design-system.md`](/home/anderson/Projects/next13-devstore/docs/design-system.md)

**Critério de aceite**

- Accessibility >= 98/100.
- Zero elementos com contraste abaixo de 4.5:1.
- Zero divergências de label/conteúdo.
- Navegação por teclado completa sem perda de foco.

### P1 — Corrigir SEO e rastreamento

O `robots.txt` foi considerado inválido pelo Lighthouse.

**Ações**

- Criar `public/robots.txt` válido ou uma rota `robots.ts`.
- Permitir rastreamento de páginas públicas.
- Bloquear apenas áreas privadas: conta, checkout, carrinho e APIs administrativas.
- Adicionar sitemap em uma futura revisão.
- Confirmar title e meta description em todas as rotas públicas.
- Revisar canonical URLs se houver parâmetros ou páginas duplicadas.

**Critério de aceite**

- SEO >= 95/100.
- `robots.txt` retorna HTTP 200 e sintaxe válida.
- Cada página pública tem title único e meta description.
- Rotas privadas não aparecem no sitemap.

### P2 — Melhorar rastreabilidade e build

O relatório encontrou source maps ausentes ou inacessíveis em scripts grandes.

**Ações**

- Confirmar `sourceMaps`/sourcemaps no build de produção.
- Não enviar source maps sensíveis ao público em produção.
- Configurar uploads privados e associação de release no Sentry.
- Corrigir cache externo da foto do Google, se ela continuar fazendo parte da experiência.

**Critério de aceite**

- Nenhum chunk público fica sem diagnóstico quando source maps são exigidos.
- Source maps não expõem código-fonte além do necessário.
- Erros de produção apontam para a versão e arquivo originais.

## 4. Plano por fases

### Fase 1 — Baseline de produção

1. Compilar e iniciar em produção.
2. Executar Lighthouse em Mobile e Desktop.
3. Desativar extensões.
4. Repetir pelo menos três vezes.
5. Usar a mediana das métricas.
6. Registrar script de coleta e perfil de CPU/rede.

Comandos existentes:

```bash
pnpm build
pnpm start
pnpm build:measure
pnpm build:measure:turbopack
pnpm build:measure:webpack
pnpm typecheck
pnpm lint
```

### Fase 2 — Corrigir bloqueadores

1. Corrigir robots e contrates.
2. Resolver nomes acessíveis.
3. Corrigir LCP e CLS.
4. Revisar TTFB e consultas da Home.
5. Limitar JavaScript inicial.

### Fase 3 — Otimizar assets

1. Ajustar imagens e breakpoints.
2. Definir eager/lazy corretamente.
3. Executar análise de bundle.
4. Remover código não usado ou adiar imports.
5. Validar source maps e cache.

### Fase 4 — Enferramentar o processo

1. Adicionar Lighthouse ao CI em página controlada.
2. Bloquear regressões de Core Web Vitals.
3. Exportar JSON de Lighthouse.
4. Comparar as notas atuais com uma execução de referência.
5. Publicar artefatos de relatório.

## 5. Metas

| Categoria/métrica | Atual | Meta inicial | Meta final |
|---|---:|---:|---:|
| Performance | 49 | 70 | >= 90 |
| Accessibility | 96 | 98 | 100 |
| Best Practices | 100 | 100 | 100 |
| SEO | 92 | 95 | >= 98 |
| LCP | 2.5 s | <= 2.3 s | <= 2.0 s |
| TBT | 570 ms | <= 300 ms | <= 200 ms |
| CLS | 0,172 | <= 0,1 | <= 0,05 |
| TTFB local | 630 ms | <= 400 ms | <= 300 ms |
| JavaScript inicial | 387 KiB não utilizados | -200 KiB | medição contínua |

## 6. Checklist operacional

### Antes da coleta

- [ ] Executar em `next build` e `next start`.
- [ ] Usar dados representativos.
- [ ] Aquecer o servidor e o banco antes da coleta.
- [ ] Desativar extensões do Chrome.
- [ ] Usar perfil Desktop e Mobile.
- [ ] Limpar cache entre séries controladas.
- [ ] Executar pelo menos três vezes.
- [ ] Registrar o commit e o ambiente.

### Performance

- [ ] TTFB <= 400 ms na amostra inicial.
- [ ] LCP <= 2.5 s.
- [ ] TBT <= 300 ms.
- [ ] CLS <= 0,1.
- [ ] LCP usa `fetchpriority=high`.
- [ ] Apenas a primeira linha usa eager loading.
- [ ] Imagens têm dimensões reservadas.
- [ ] Imagens lazy estão fora da área crítica.
- [ ] JavaScript inicial reduzido.
- [ ] Bundle não contém módulos de desenvolvimento em produção.
- [ ] Providers globais são avaliados por página.
- [ ] Consultas da Home usam cache seguro e medidas no servidor.
- [ ] Nenhum forced reflow está concentrado no primeiro frame.

### Acessibilidade

- [ ] Contraste >= 4.5:1 para texto normal.
- [ ] Contraste >= 3:1 para elementos visuais relevantes.
- [ ] Foco visível em todos os controles.
- [ ] Labels correspondem aos controles.
- [ ] `aria-label` não contradiz texto visível.
- [ ] Navegação por teclado sem trap.
- [ ] Dialogs e overlays são acessíveis.
- [ ] Mensagens de erro são associadas aos campos.
- [ ] Status assíncronos têm feedback acessível.

### SEO

- [ ] `robots.txt` válido e acessível.
- [ ] Página pública tem title único.
- [ ] Meta description está presente.
- [ ] Open Graph está definido.
- [ ] Canonicals estão corretos.
- [ ] Áreas privadas não são abertas ao rastreamento indevido.

### Build e CI

- [ ] `pnpm typecheck` aprovado.
- [ ] `pnpm lint` aprovado.
- [ ] Testes unitários aprovados.
- [ ] Testes E2E aprovados.
- [ ] Build de produção aprovado.
- [ ] Lighthouse JSON produzido.
- [ ] Artefato anexado ao CI.
- [ ] Limites de performance definidos.
- [ ] Regressão falha o job acima do limite combinado.
- [ ] Resultado inclui commit e URL.

### Após cada alteração

- [ ] Executar a menor validação relacionada.
- [ ] Executar Lighthouse na mesma rota.
- [ ] Comparar nota e métricas.
- [ ] Revisar tamanho de transferências e JS.
- [ ] Confirmar ausência de regressão visual.
- [ ] Confirmar ausência de CLS novo.
- [ ] Atualizar este documento com resultados concretos.
- [ ] Não fechar uma tarefa sem verificação persistente.

## 7. Sugestão de job Lighthouse no CI

O job deve usar uma URL controlada, com banco e dados estáveis. O ideal é separar coleta de build, onde um servidor HTTP real roda em `127.0.0.1`, e validação, onde o JSON gerado é comparado com limites.

Exemplo de contrato recomendado:

```text
Performance >= 70
Accessibility >= 98
Best Practices >= 100
SEO >= 95
LCP <= 2500 ms
TBT <= 300 ms
CLS <= 0.1
```

Se o ambiente de CI não puder aproximar redundância de CPU e rede, registre o relatório como informativo e bloqueie apenas regressões de categoria/métrica altas com baseline estável. Lighthouse não deve bloquear o CI por diferenças pequenas sem repetição.
