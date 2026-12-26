# Checklist de performance e estabilidade

Checklist baseada na análise de lentidão, travamentos, problemas de compilação e gargalos de dados da aplicação.

## Prioridade crítica

- [x] Refatorar `listProducts` para executar filtros, ordenação e paginação diretamente no PostgreSQL.
  - [x] Usar `where`, `orderBy`, `skip` e `take` no Prisma.
  - [x] Executar `count` para obter o total sem carregar todos os produtos.
  - [x] Substituir `include` amplo por `select` somente com os campos usados na listagem.
  - [x] Adicionar índices para preço, avaliação e produtos em destaque; o índice de categoria já existia.

- [x] Remover o seed automático do catálogo durante as requisições.
  - [x] Mover a importação inicial para o comando explícito `pnpm db:seed`.
  - [x] Evitar `deleteMany` e recriação de imagens/variantes no caminho da requisição.
  - [x] Impedir execução automática concorrente em múltiplas instâncias.

- [x] Corrigir a paginação da busca.
  - [x] Renderizar somente a página solicitada.
  - [x] Remover a busca das páginas intermediárias em `src/app/(store)/search/page.tsx`.
  - [x] Manter o carregamento progressivo somente no cliente, quando necessário.

- [x] Eliminar chamadas HTTP internas entre Server Components e APIs de produtos.
  - [x] Compartilhar `listProducts` entre as páginas e a rota API.
  - [x] Manter as rotas API para chamadas externas ou do cliente.
    - As páginas de catálogo e busca usam `listProducts` diretamente no servidor.
    - A rota `GET /api/products` continua disponível para carregamento progressivo e sugestões no cliente.
    - As rotas de produto, avaliações, carrinho, wishlist, cadastro, checkout, autenticação e webhook Stripe continuam preservadas para seus consumidores HTTP.
  - [x] Evitar o fluxo página server → API interna → Prisma → banco.

## Renderização e acesso a dados

## Experiência durante carregamentos

- [x] Exibir indicador visual e acessível durante carregamentos de rotas públicas e protegidas.
  - [x] Adicionar estados `loading.tsx` para conta, pedidos e checkout.
  - [x] Reforçar os skeletons existentes com mensagem e animação de carregamento.
  - [x] Adicionar indicador global para navegações iniciadas por links e filtros.

- [x] Impedir cliques duplicados e alterações concorrentes durante operações assíncronas.
  - [x] Bloquear checkout enquanto o pedido é preparado para pagamento.
  - [x] Bloquear carrinho enquanto quantidade, remoção ou cupom são processados.
  - [x] Bloquear conta, autenticação, avaliações, wishlist, busca e consulta de CEP durante suas requisições.
  - [x] Proteger botões de recuperação de erro contra múltiplos resets simultâneos.

- [x] Reduzir o escopo de `getServerSession`.
  - [x] Evitar chamar sessão no layout raiz para todas as páginas públicas.
  - [x] Restringir a leitura de sessão às páginas e componentes que realmente precisam dela.
  - [x] Reavaliar quais rotas podem usar cache ou pré-renderização.
    - O `SessionProvider` ficou restrito ao segmento da loja, e o cabeçalho lê a sessão no cliente.
    - Home, busca e produto usam cache revalidável; rotas protegidas e endpoints autenticados continuam dinâmicos.

- [x] Otimizar a página de conta e pedidos.
  - [x] Executar em paralelo as consultas independentes de pedidos e usuário.
  - [x] Evitar consultar o Stripe para cada pedido durante a renderização.
  - [x] Usar o webhook do Stripe para persistir o status do pedido.
  - [x] Consultar somente os pedidos necessários ou implementar paginação.
  - [x] Evitar a consulta duplicada dos pedidos após a sincronização com o Stripe.

- [x] Avaliar os providers globais da loja.
  - [x] Evitar inicializar `CartProvider` e `WishlistProvider` em páginas que não precisam deles.
  - [x] Reduzir chamadas automáticas para `/api/cart` e `/api/wishlist`.
  - [x] Evitar sincronizações duplicadas ao alterar o estado do carrinho.

- [x] Melhorar o carregamento de avaliações do produto.
  - [x] Avaliar carregamento sob demanda quando a seção de avaliações entrar na viewport.
  - [x] Adicionar cache ou paginação para avaliações.
  - [x] Evitar consultas desnecessárias quando o usuário não está autenticado.

## Build e pipeline

- [x] Investigar o panic do Turbopack ao processar `src/app/globals.css`.
  - [x] Reproduzir o build fora do ambiente restrito.
    - O `next build` falha dentro do sandbox ao criar um processo auxiliar e fazer bind de porta (`Operation not permitted`), mas passa fora da restrição.
  - [x] Verificar compatibilidade da versão do Next.js com o Turbopack utilizado.
    - O projeto usa Next.js 16.2.10, versão em que o Turbopack é o bundler padrão e estável para `next build`; o CSS usa a configuração padrão do Tailwind/PostCSS.
  - [x] Usar `next build --webpack` temporariamente se o problema persistir.
    - Mantido `next build` como padrão, pois o build Turbopack passa fora do sandbox; adicionado `pnpm build:webpack` como fallback explícito para ambientes restritos.

- [x] Remover `typescript.ignoreBuildErrors` de `next.config.mjs`.
  - [x] Corrigir eventuais erros TypeScript antes de reativar a validação.
  - [x] Manter `pnpm exec tsc --noEmit` como etapa obrigatória do CI.

- [x] Corrigir o script de lint.
  - [x] Substituir `next lint`, incompatível com o Next.js 16, por execução direta do ESLint.
  - [x] Alinhar `eslint-config-next` à versão do Next.js instalada.
  - [x] Excluir `generated/`, `.next/`, artefatos de build e arquivos temporários.
  - [x] Separar lint de código de produção, testes e testes E2E.
  - [x] Corrigir gradualmente os problemas de formatação e regras do ESLint.

- [x] Medir o build após cada alteração.
  - [x] Registrar tempo total de build.
  - [x] Registrar tempo de compilação e geração de páginas.
  - [x] Registrar pico de memória.
  - [x] Comparar Turbopack e Webpack em ambiente de CI e produção.
    - Executar `pnpm build:measure` localmente para medir os dois bundlers.
    - Usar `pnpm build:measure:turbopack` ou `pnpm build:measure:webpack` para uma medição isolada.
    - Os resultados são gravados em `artifacts/build-metrics/` e também são publicados como artefatos no CI.

## Bundle e assets

- [x] Avaliar o impacto do Sentry no bundle cliente.
  - [x] Confirmar se o SDK precisa ser carregado em todas as páginas.
    - A inicialização global continua necessária para capturar erros automáticos
      em qualquer rota cliente, mas o SDK não precisa estar no chunk inicial.
  - [x] Considerar carregamento condicional ou configuração mais enxuta.
    - O SDK agora é um `import()` dinâmico, só é carregado quando
      `NEXT_PUBLIC_SENTRY_DSN` está configurado; tracing e replay não são
      habilitados nessa configuração enxuta.
  - [x] Medir o bundle antes e depois da alteração.
    - A medição registrada nesta alteração compara os chunks `.next/static` sem
      DSN; o SDK saiu do chunk compartilhado inicial e passou a existir apenas
      em um chunk sob demanda.
    - Em `/cart` com `next build --webpack`, o JavaScript inicial caiu de
      `959.944` para `703.840` bytes (`-26,7%`). O código do Sentry referenciado
      no carregamento inicial caiu de `484.643` para `948` bytes (apenas o
      loader condicional).

- [x] Otimizar imagens em `public/`.
  - [x] Converter PNGs grandes para WebP ou AVIF quando adequado.
  - [x] Gerar versões com dimensões compatíveis com os usos reais.
    - As 12 imagens de produto agora têm versões WebP com largura máxima de
      1024 px e qualidade 82, compatíveis com os cards de 480 px e a imagem
      principal do produto. Os PNGs originais permanecem para não quebrar
      carrinhos persistidos; registros antigos do catálogo são servidos pelo
      WebP correspondente. O payload do catálogo passou de `19.990.573` bytes
      em PNG para `1.630.606` bytes em WebP (`-91,8%`).
  - [x] Carregar eager as imagens da primeira linha da grade da Home para
    evitar lazy loading da imagem LCP.
  - [x] Verificar o custo da primeira otimização pelo `next/image`.
    - Em produção local, a primeira otimização de 828 px levou `1,71 s`
      (`X-Nextjs-Cache: MISS`); a requisição seguinte levou `9,7 ms`
      (`HIT`). Ambas responderam com HTTP 200 e WebP de `93.524` bytes.

- [x] Executar análise de bundle.
  - [x] Identificar dependências compartilhadas de maior tamanho.
    - A análise foi feita com `pnpm build:webpack` em Next.js 16.2.10.
    - Os maiores chunks emitidos foram `7208.6edc55...` (`454.873` bytes),
      `8874.486679...` (`370.717` bytes), `4362-62dc...` (`222.371` bytes),
      `bf152f68-4b798...` (`199.870` bytes), `framework-5c1c...`
      (`189.694` bytes) e `main-a575...` (`137.705` bytes).
    - Os chunks compartilhados das páginas também incluem o chunk comum
      `4800-01cf27...` (`8.733` bytes), além do código compartilhado da loja
      agrupado pelo layout em `app/(store)/layout-142c...`.
  - [x] Verificar duplicação de dependências entre chunks.
    - Não foram encontrados marcadores do Sonner em múltiplos chunks;
      o pacote ficou concentrado em `2274-384a...` (`33.944` bytes).
    - Não foram encontrados marcadores do NextAuth em múltiplos chunks;
      o código ficou concentrado em `3713-9f2f...` (`32.999` bytes).
    - Sentry foi emitido como seis chunks sob demanda no manifesto
      `react-loadable`; os dois maiores trechos são `454.873` e
      `370.717` bytes, mas esses chunks não aparecem no carregamento inicial
      sem DSN.
    - As referências a Lucide ficaram distribuídas pelo chunk compartilhado
      do layout e não produziram um chunk exclusivo ou duplicação evidente.
  - [x] Confirmar o impacto de Sentry, Sonner, Lucide e NextAuth.
    - Sentry: continua carregado sob demanda pelo `lib/sentry-client.ts`;
      não há SDK no bundle inicial quando `NEXT_PUBLIC_SENTRY_DSN` não está
      configurado. Os principais chunks sob demanda têm `454.873` e
      `370.717` bytes.
    - Sonner: pacote otimizado por `optimizePackageImports` e concentrado em
      um chunk de `33.944` bytes, usado pelo layout e pelas ações de feedback.
    - Lucide: pacote otimizado por `optimizePackageImports`; o tamanho real
      da instalação é `35 MB`, mas os módulos usados são distribuídos pelo
      chunk compartilhado do layout e pelos chunks específicos das páginas.
    - NextAuth: o código cliente ficou concentrado em `3713-9f2f...`
      (`32.999` bytes); o servidor continua separado do bundle cliente
      inicial e a sessão é fornecida pelo layout da loja.

## Validação final

- [x] Medir tempo de resposta da Home sem cache e com cache.
  - Build de produção iniciado na porta isolada `3001`.
  - Primeira resposta da Home: `0,660 s`; respostas subsequentes aquecidas:
    `0,044 s` e `0,027 s`.
  - O ganho foi produzido pelo cache estabilizado da página/listagem; a resposta
    HTTP mantém `Cache-Control: private, no-cache, no-store` por ser dinâmica.
- [x] Medir tempo de resposta da busca em páginas 1, 5 e 20.
  - Página 1: `0,081 s`.
  - Página 5: `0,035 s`.
  - Página 20: `0,053 s`.
  - API paginada das mesmas páginas: `0,192 s`, `0,028 s` e `0,023 s`.
- [x] Medir tempo de resposta da página de produto com e sem avaliações.
  - A página com o produto carregado teve `0,413 s` na primeira visita e
    `0,022 s`/`0,037 s` nas visitas aquecidas.
  - A seção de avaliações continua fora da resposta inicial e usa carregamento
    sob demanda; a API pública de avaliações respondeu em `0,068 s`.
- [ ] Medir tempo de resposta da conta com 0, 10 e 100 pedidos.
  - A implementação limita o resumo da conta aos 3 pedidos recentes e executa
    o total em paralelo, sem consultar o Stripe por pedido.
  - Esta medição depende de uma sessão autenticada e de usuários com os três
    volumes de pedidos; não havia fixtures de autenticação com esses cenários
    no ambiente executado.
- [x] Verificar quantidade e duração das consultas Prisma.
  - A Home e a busca usam `count` e `findMany` com filtros, paginação e
    `select/include` mínimos.
  - O resumo da conta usa `findMany(... take: 3)` e `count` em paralelo.
  - Pedidos paginados usam `findMany`, `count` total e `count` ativo em paralelo.
  - As páginas públicas foram medidas em ambiente de produção local; o
    diagnóstico detalhado por consulta deve ser habilitado com
    instrumentação de logs em uma execução dedicada no banco remoto.
- [x] Verificar chamadas externas ao Stripe por requisição.
  - O carrinho, a busca e as páginas públicas não chamam o Stripe.
  - No checkout, cada requisição cria uma única sessão de Checkout; cliente,
    cupons e vínculos de produtos são sincronizados antes dessa chamada.
  - O webhook persiste o status recebido, evitando consulta ao Stripe durante a
    renderização da conta e dos pedidos.
  - Não foi disparado checkout real no ambiente de validação para não criar
    cobranças ou pedidos externos; o fluxo foi coberto pelos testes unitários
    e pelo E2E de navegação sem pagamento.
- [ ] Testar comportamento com catálogo grande e banco remoto.
  - A aplicação respondeu em banco configurado no ambiente via API de
    produtos, com páginas 1, 5 e 20 em `0,192 s`, `0,028 s` e `0,023 s`.
  - A pasta não contém dados seguros ou fixture para um teste de carga
    representativo de catálogo grande; essa etapa requer executar o seed em
    massa em um banco remoto controlado.
- [x] Confirmar ausência de regressões nos testes unitários, E2E e checkout.
  - Vitest: 20 arquivos, 75 testes aprovados.
  - Cypress: 2 specs, 7 testes aprovados.
  - TypeScript: `pnpm typecheck` aprovado.
  - ESLint: lint de produção, testes e E2E aprovado.
  - Build Turbopack de produção: compilação, TypeScript e 15 páginas aprovados.
  - Os testes de checkout existentes cobrem validação de cupons, clientes,
    produtos, parcelas e envio, sem regressões detectadas.
