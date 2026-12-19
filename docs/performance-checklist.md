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

- [ ] Otimizar a página de conta e pedidos.
  - [ ] Executar em paralelo as consultas independentes de pedidos e usuário.
  - [ ] Evitar consultar o Stripe para cada pedido durante a renderização.
  - [ ] Usar o webhook do Stripe para persistir o status do pedido.
  - [ ] Consultar somente os pedidos necessários ou implementar paginação.
  - [ ] Evitar a consulta duplicada dos pedidos após a sincronização com o Stripe.

- [ ] Avaliar os providers globais da loja.
  - [ ] Evitar inicializar `CartProvider` e `WishlistProvider` em páginas que não precisam deles.
  - [ ] Reduzir chamadas automáticas para `/api/cart` e `/api/wishlist`.
  - [ ] Evitar sincronizações duplicadas ao alterar o estado do carrinho.

- [ ] Melhorar o carregamento de avaliações do produto.
  - [ ] Avaliar carregamento sob demanda quando a seção de avaliações entrar na viewport.
  - [ ] Adicionar cache ou paginação para avaliações.
  - [ ] Evitar consultas desnecessárias quando o usuário não está autenticado.

## Build e pipeline

- [ ] Investigar o panic do Turbopack ao processar `src/app/globals.css`.
  - [ ] Reproduzir o build fora do ambiente restrito.
  - [ ] Verificar compatibilidade da versão do Next.js com o Turbopack utilizado.
  - [ ] Usar `next build --webpack` temporariamente se o problema persistir.

- [ ] Remover `typescript.ignoreBuildErrors` de `next.config.mjs`.
  - [ ] Corrigir eventuais erros TypeScript antes de reativar a validação.
  - [ ] Manter `pnpm exec tsc --noEmit` como etapa obrigatória do CI.

- [ ] Corrigir o script de lint.
  - [ ] Substituir `next lint`, incompatível com o Next.js 16, por execução direta do ESLint.
  - [ ] Alinhar `eslint-config-next` à versão do Next.js instalada.
  - [ ] Excluir `generated/`, `.next/`, artefatos de build e arquivos temporários.
  - [ ] Separar lint de código de produção, testes e testes E2E.
  - [ ] Corrigir gradualmente os problemas de formatação e regras do ESLint.

- [ ] Medir o build após cada alteração.
  - [ ] Registrar tempo total de build.
  - [ ] Registrar tempo de compilação e geração de páginas.
  - [ ] Registrar pico de memória.
  - [ ] Comparar Turbopack e Webpack em ambiente de CI e produção.

## Bundle e assets

- [ ] Avaliar o impacto do Sentry no bundle cliente.
  - [ ] Confirmar se o SDK precisa ser carregado em todas as páginas.
  - [ ] Considerar carregamento condicional ou configuração mais enxuta.
  - [ ] Medir o bundle antes e depois da alteração.

- [ ] Otimizar imagens em `public/`.
  - [ ] Converter PNGs grandes para WebP ou AVIF quando adequado.
  - [ ] Gerar versões com dimensões compatíveis com os usos reais.
  - [ ] Verificar o custo da primeira otimização pelo `next/image`.

- [ ] Executar análise de bundle.
  - [ ] Identificar dependências compartilhadas de maior tamanho.
  - [ ] Verificar duplicação de dependências entre chunks.
  - [ ] Confirmar o impacto de Sentry, Sonner, Lucide e NextAuth.

## Validação final

- [ ] Medir tempo de resposta da Home sem cache e com cache.
- [ ] Medir tempo de resposta da busca em páginas 1, 5 e 20.
- [ ] Medir tempo de resposta da página de produto com e sem avaliações.
- [ ] Medir tempo de resposta da conta com 0, 10 e 100 pedidos.
- [ ] Verificar quantidade e duração das consultas Prisma.
- [ ] Verificar chamadas externas ao Stripe por requisição.
- [ ] Testar comportamento com catálogo grande e banco remoto.
- [ ] Confirmar ausência de regressões nos testes unitários, E2E e checkout.
