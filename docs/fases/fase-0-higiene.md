# Fase 0 — Higiene e fundações

> **Estado:** implementado em 2026-11-28.
> **Depende de:** nada.
> **Bloqueia:** fases 1, 2, 3, 4 e 5.

## 1. Objetivo

Preparar a base para que as fases seguintes não acumulem dívida: um único cálculo de stock, histórico imutável, catálogo com as dimensões oficiais e performance aceitável. Esta fase não muda o fluxo de trabalho do utilizador — muda a fundação.

## 2. Resultado esperado

- `StockCalculator` é a única implementação de cálculo de stock.
- Nada é apagado fisicamente; tudo o que é histórico pode ser cancelado com motivo.
- `Idioma` existe como entidade com os 3 idiomas coordenados.
- `Publicacao` tem os campos que o S-56 exige (tipo, formato, edição, local, alvo).
- `Movimentos` tem índices e o stock deixa de fazer N+1.
- Material oficial em `docs/` invisível para o Git.

---

## F0.1 — Proteção dos documentos oficiais

### O quê

Garantir que PDFs, imagens e páginas de ajuda oficiais nunca entram no repositório, mantendo `docs/` versionável para documentação técnica.

### Como

Padrões adicionados ao `.gitignore`:

```gitignore
## Documentos oficiais / analise local (nao versionar)
docs/ajudas site jw hub/
docs/analise/
docs/*.pdf
docs/documento literatura em md.md
docs/apendice tabela *.png
```

### Verificação

```powershell
git status --short          # só deve mostrar alterações de código/docs técnicos
git check-ignore -v "docs/S-56_T - Literatura.pdf"
```

### Critérios de aceitação

- [ ] `git status` não lista nenhum ficheiro oficial.
- [ ] `docs/fases/` continua versionável.
- [ ] Nenhum conteúdo oficial foi movido nem alterado.

> **Nota:** se no futuro entrarem mais ficheiros oficiais soltos em `docs/`, adicionar o padrão correspondente ou mover para `docs/analise/` (já ignorado).

---

## F0.2 — `StockCalculator` (fonte única de verdade)

### Problema

Hoje o mesmo cálculo está replicado em `StockService`, `RelatorioMensalService`, `ContagemFisicaService` e `MovimentoService`, com pequenas diferenças. Qualquer alteração numa regra exige mudar 4 sítios e arrisca divergência entre ecrãs.

### O quê

Criar `Services/StockCalculator.cs` (serviço puro, sem dependência de BD) e usá-lo em todos os serviços.

### Semântica a fixar

| Tipo | Efeito no stock total | Efeito no saldo de balcão |
|---|---|---|
| `Entrada` | `+ Quantidade` | — |
| `Devolucao` | `+ Quantidade` | `+ Quantidade` se `Origem = Balcao` |
| `Ajuste` | `+ Quantidade` (pode ser negativo) | — |
| `SaidaPublicador` | `− Quantidade` | `− Quantidade` se `Origem = Balcao` |
| `Cedencia` | `- Quantidade` | `- Quantidade` se `Origem = Balcao` |
| `SaidaUsoGeral` | `0` (legado: transferência depósito → balcão) | `+ Quantidade` |
| `Transferencia` | `0` (mudança de localização) | `+` se `Origem = Deposito`; `-` se `Origem = Balcao` |
| `Cancelado` | ignorado em todos os cálculos | ignorado |

Fórmulas:

```text
stockTotal    = entradas + devolucoes + ajustes − saidasPublicador − cedencias
saldoBalcao   = saidasUsoGeral(legado) + transferencias(Deposito->Balcao)
                - transferencias(Balcao->Deposito)
                - saidasPublicador(Balcao) - cedencias(Balcao) + devolucoes(Balcao)
saldoDeposito = stockTotal − saldoBalcao
```

### API do serviço

```csharp
public static class StockCalculator
{
    public static int CalcularStock(IEnumerable<Movimento> movimentos);
    public static int CalcularSaldoBalcao(IEnumerable<Movimento> movimentos);
    public static int CalcularSaldoDeposito(IEnumerable<Movimento> movimentos);
    public static SaldoPeriodo CalcularPeriodo(IEnumerable<Movimento> movimentos, DateTime inicio, DateTime fim);
    public static int? SugerirQuantidade(int stockAtual, double mediaMensal, int alvoMeses = 3);
    public static double MediaMensal(IReadOnlyList<int> saidasMensais);
}

public readonly record struct SaldoPeriodo(
    int StockInicial,
    int Entradas,
    int Ajustes,
    int Saidas,
    int StockFinal);
```

### Regras

- `CalcularStock` ignora movimentos com `CanceladoEm != null`.
- `MediaMensal` usa os últimos 3 valores; se houver menos, divide pelo número disponível.
- `SugerirQuantidade` = `max(0, ceil(mediaMensal * alvoMeses) − stockAtual)`; devolve `null` se `mediaMensal <= 0`.
- O serviço não acede à BD: recebe coleções. Quem consulta é o serviço de domínio.

### Ficheiros afetados

- `src/JwLiterature.Api/JwLiterature.Api/Services/StockCalculator.cs` (novo)
- `StockService.cs`, `RelatorioMensalService.cs`, `ContagemFisicaService.cs`, `MovimentoService.cs`
- `Tests/JwLiterature.Api.Tests/StockCalculatorTests.cs` (novo)

### Critérios de aceitação

- [ ] Nenhum serviço faz aritmética de stock fora do `StockCalculator`.
- [ ] Testes existentes de `StockService`/`RelatorioMensalService` continuam verdes sem alterar expectativas.
- [ ] Testes novos cobrem: stock negativo, ajuste negativo, movimento cancelado, transferência, período vazio.

---

## F0.3 — Integridade histórica (sem `DELETE` físico)

### Problema

`DELETE /api/Movimentos/{id}` e `DELETE /api/PedidosEspeciais/{id}` apagam registos que sustentam relatórios passados. Um fecho de agosto pode mudar depois de setembro ter sido enviado.

### O quê

Substituir eliminação por **cancelamento auditável**.

### Alterações de modelo

`Movimento`:

```csharp
public DateTime? CanceladoEm { get; set; }
public string? CanceladoMotivo { get; set; }
public string? CriadoPor { get; set; }        // username da sessão
```

`PedidoEspecial` (até ser substituído na fase 3):

```csharp
public DateTime? CanceladoEm { get; set; }
public string? CanceladoMotivo { get; set; }
```

`FechoMensal` e `Remessa` (fases 1 e 2) já nascem com estes campos.

### API

| Antes | Depois |
|---|---|
| `DELETE /api/Movimentos/{id}` | `POST /api/Movimentos/{id}/cancelar` com `{ "motivo": "..." }` |
| `DELETE /api/PedidosEspeciais/{id}` | `POST /api/PedidosEspeciais/{id}/cancelar` com `{ "motivo": "..." }` |

Regras:

- `motivo` obrigatório (mínimo 3 caracteres).
- Cancelar um movimento já cancelado devolve `409 Conflict`.
- `GET` continua a devolver cancelados, com `canceladoEm`/`canceladoMotivo`; filtro `?incluirCancelados=false` (default `true` para histórico, `false` nas listas operacionais).
- O `DELETE` antigo passa a devolver `405 Method Not Allowed` (ou é removido).

### Ficheiros afetados

- `Models/Movimento.cs`, `Models/PedidoEspecial.cs`
- `Services/MovimentoService.cs`, `Services/PedidoEspecialService.cs`
- `Controllers/MovimentosController.cs`, `Controllers/PedidosEspeciaisController.cs`
- `Dtos/MovimentoResponse.cs`, `Dtos/PedidoEspecialResponse.cs`
- `Data/JwLiteratureDbContext.cs` (índices)
- UI: `movimentos-list.component.ts`, `pedidos-especiais-list.component.ts` (ação “Cancelar” com modal de motivo)

### Critérios de aceitação

- [ ] Não existe nenhum `Remove`/`ExecuteDelete` de movimentos em código de produção.
- [ ] Movimento cancelado não altera stock nem relatórios.
- [ ] Cancelamento fica visível no histórico com data e motivo.
- [ ] Teste garante que cancelar duas vezes devolve conflito.

---

## F0.4 — Performance e índices

### Problema

`StockService.GetAllStockAsync` faz **uma consulta por publicação** (N+1). Com um catálogo de centenas de itens, o dashboard e o stock ficam lentos.

### O quê

1. Carregar todos os movimentos relevantes numa única consulta, agrupar em memória e calcular com `StockCalculator`.
2. Criar índices.

### Implementação

```csharp
// StockService.GetAllStockAsync
var publicacoes = await _db.Publicacoes.AsNoTracking().ToListAsync();
var movimentos = await _db.Movimentos.AsNoTracking()
    .Where(m => m.CanceladoEm == null)
    .ToListAsync();
var porPublicacao = movimentos.ToLookup(m => m.PublicacaoId);
// calcular por publicação sem novas queries
```

> Se o volume crescer, evoluir para agregação no SQL (`GroupBy` + `Sum` por tipo). Nesta fase, o volume esperado (centenas de itens, poucos milhares de movimentos) permite memória.

### Índices

```csharp
modelBuilder.Entity<Movimento>(e =>
{
    e.HasIndex(m => new { m.PublicacaoId, m.Data });
    e.HasIndex(m => new { m.CongregacaoId, m.Data });
    e.HasIndex(m => m.CanceladoEm);
});

modelBuilder.Entity<Publicacao>(e =>
{
    e.HasIndex(p => new { p.IdiomaId, p.Ativo });
});
```

### Critérios de aceitação

- [ ] `GET /api/Stock` faz um número **constante** de queries (independente do catálogo).
- [ ] Teste de integração com 100 publicações não degrada (tempo estável).
- [ ] Migration cria os índices.

---

## F0.5 — `Idioma` como entidade

### O quê

Adicionar a tabela `Idiomas` e `Publicacao.IdiomaId` (FK), garantindo consistência nas agregações por idioma.

> **Decisão de implementação:** `Publicacao.Idioma` (texto) **mantém-se** como valor de compatibilidade com dados e backups antigos. `IdiomaId` é nullable na BD (para restauros antigos), mas o serviço exige um idioma válido ao criar/editar. Esta é uma alteração consciente ao plano original, que previa remover a coluna.

### Modelo

```csharp
public class Idioma
{
    public Guid Id { get; set; }
    public string Codigo { get; set; } = string.Empty;   // "pt-AO", "pt-BR", "pt-PT"
    public string Nome { get; set; } = string.Empty;     // "Português (Angola)"
    public bool Coordenado { get; set; } = true;
    public int Ordem { get; set; }
}
```

Seed (idempotente, em `DbInitializer`):

| Código | Nome | Coordenado | Ordem |
|---|---|---|---|
| `pt-AO` | Português (Angola) | true | 1 |
| `pt-BR` | Português (Brasil) | true | 2 |
| `pt-PT` | Português (Portugal) | true | 3 |

### Migração de dados

1. Criar tabela `Idiomas` + índice único em `Codigo`.
2. Inserir os 3 registos coordenados (IDs fixos, alinhados com `DbInitializer`).
3. Adicionar `Publicacoes.IdiomaId` (nullable).
4. Para cada valor distinto de `Publicacoes.Idioma`, criar `Idioma` com `Coordenado = false` se não corresponder a um coordenado.
5. Preencher `IdiomaId` por `Nome`/`Codigo`.
6. Manter `Publicacao.Idioma` (texto) e a FK com `OnDelete(SetNull)`.

> A coluna antiga fica como *fallback* de apresentação. O serviço grava sempre `Idioma` = nome do idioma selecionado.

### API/UI

- `GET /api/Idiomas` (lista ordenada).
- `PublicacaoRequest/Response` passam a usar `IdiomaId` + `IdiomaNome`.
- Formulário de catálogo: `<select>` com os idiomas (sem texto livre).
- Filtros de stock/movimentos por `idiomaId`.

### Critérios de aceitação

- [ ] Não é possível gravar publicação sem idioma válido.
- [ ] Catálogo existente mantém o idioma correto após migração.
- [ ] Agregações por idioma usam `IdiomaId`, não `string`.

---

## F0.6 — Catálogo rico

### O quê

Adicionar a `Publicacao` as dimensões oficiais do S-56 e dos apêndices.

### Campos novos

| Campo | Tipo | Default | Uso |
|---|---|---|---|
| `Simbolo` | `string?` (50) | `null` | Símbolo/número do item (ex.: `w24.01`) |
| `TipoItem` | `TipoItem` | `Outro` | Distingue periódico, livro, brochura, convite, cartaz… |
| `Formato` | `Formato` | `Regular` | Regular, letras grandes, braille, língua de sinais… |
| `Edicao` | `string?` (50) | `null` | Edição/ano quando aplicável |
| `LocalArmazenamento` | `LocalArmazenamento` | `EstoqueCongregacao` | Onde fica guardado (tabelas 1–2) |
| `AlvoMeses` | `int` | `3` | Alvo de cobertura para sugestão de pedido |
| `EhPedidoEspecial` | `bool` | `false` | Não conta para stock/inventário |
| `Ativo` | `bool` | `true` | Itens descontinuados continuam com histórico |

### Regras

- `EhPeriodico` é derivado de `TipoItem == Periodico` (mantém-se a coluna por compatibilidade, mas o valor é sincronizado no serviço).
- `EhPedidoEspecial = true` ⇒ `LocalArmazenamento = Nenhum` e fica fora do fecho.
- `LocalArmazenamento = GrupoTestemunho` ⇒ fica fora do stock da congregação e do fecho.
- `LocalArmazenamento = Equipamento` ⇒ fora do fecho nesta versão.
- `AlvoMeses` entre 1 e 12 (validação).

### UI

Formulário de catálogo (`catalogo-form.component.ts`) ganha:

- `TipoItem` (select)
- `Formato` (select)
- `Simbolo`, `Edicao` (texto)
- `LocalArmazenamento` (select)
- `AlvoMeses` (número, 1–12)
- `EhPedidoEspecial`, `Ativo` (checkboxes)

Lista de catálogo (`catalogo-list.component.ts`) ganha filtros por tipo, formato, local e ativo; e badges visuais.

### Critérios de aceitação

- [ ] É possível cadastrar um item com todos os campos novos.
- [ ] Itens especiais não aparecem no stock/fecho.
- [ ] Item inativo com stock continua visível no stock.
- [ ] Validações devolvem `400` com mensagem clara.

---

## 3. Modelo de dados consolidado (fim da fase 0)

```csharp
public class Publicacao
{
    public Guid Id { get; set; }
    public string? Codigo { get; set; }
    public string? Simbolo { get; set; }
    public string Nome { get; set; } = string.Empty;
    // Texto mantido para compatibilidade; IdiomaId é a referência canónica.
    public string Idioma { get; set; } = string.Empty;
    public Guid? IdiomaId { get; set; }
    public Guid? CategoriaId { get; set; }
    public TipoItem TipoItem { get; set; }
    public Formato Formato { get; set; }
    public string? Edicao { get; set; }
    public LocalArmazenamento LocalArmazenamento { get; set; }
    public int AlvoMeses { get; set; } = 3;
    public bool EhPeriodico { get; set; }
    public bool EhPedidoEspecial { get; set; }
    public bool Ativo { get; set; } = true;

    public Idioma Idioma { get; set; } = null!;
    public Categoria? Categoria { get; set; }
    public ICollection<Movimento> Movimentos { get; set; } = new List<Movimento>();
}

public class Movimento
{
    public Guid Id { get; set; }
    public DateTime Data { get; set; }
    public TipoMovimento Tipo { get; set; }
    public Guid PublicacaoId { get; set; }
    public Guid CongregacaoId { get; set; }
    public string? Publicador { get; set; }
    public int Quantidade { get; set; }
    public string? Observacoes { get; set; }
    public OrigemMovimento? Origem { get; set; }
    public DateTime? CanceladoEm { get; set; }
    public string? CanceladoMotivo { get; set; }
    public string? CriadoPor { get; set; }
}
```

## 4. API (fim da fase 0)

| Método | Rota | Alteração |
|---|---|---|
| `GET` | `/api/Idiomas` | novo |
| `GET` | `/api/Stock` | sem N+1 |
| `POST` | `/api/Movimentos/{id}/cancelar` | novo |
| `DELETE` | `/api/Movimentos/{id}` | removido |
| `POST` | `/api/PedidosEspeciais/{id}/cancelar` | novo |
| `DELETE` | `/api/PedidosEspeciais/{id}` | removido |
| `GET/POST/PUT` | `/api/Publicacoes` | campos novos |

## 5. Testes

| Teste | Cenário |
|---|---|
| `StockCalculator_EntradasSaidasAjustes_CalculaTotal` | caso normal |
| `StockCalculator_MovimentoCancelado_Ignorado` | cancelamento |
| `StockCalculator_AjusteNegativo_ReduzStock` | ajuste |
| `StockCalculator_Transferencia_NaoAlteraTotal` | transferência |
| `StockCalculator_SugerirQuantidade_ComMediaZero_Null` | limite |
| `StockService_GetAll_UsaUmaConsulta` | performance (contagem de queries) |
| `MovimentoService_Cancelar_SemMotivo_Erro` | validação |
| `MovimentoService_CancelarDuasVezes_Conflito` | idempotência |
| `PublicacaoService_CriarSemIdioma_Erro` | validação |
| `PublicacaoService_ItemEspecial_NaoEntraNoStock` | regra |

## 6. Migration

Nome sugerido: `Fase0_Higiene`.

Passos:

1. `Idiomas` + seed.
2. `Publicacoes.IdiomaId` + backfill + FK + remoção de `Idioma`.
3. Campos novos de `Publicacao`.
4. Campos de cancelamento em `Movimento`/`PedidoEspecial`.
5. Índices.

Antes de aplicar em produção:

```powershell
# backup JSON pela própria app + dump da BD
pg_dump "$env:DATABASE_URL" -f backups/pre-fase0.sql
```

## 7. Riscos

| Risco | Mitigação |
|---|---|
| Migração de idioma falha em valores desconhecidos | Criar `Idioma` com `Coordenado=false` em vez de falhar |
| Remover `DELETE` quebra UI antiga | Atualizar UI na mesma entrega; devolver `405` no endpoint antigo |
| `GetAllStock` em memória consome RAM | Volume esperado é baixo; documentar limite e evoluir para SQL se necessário |
| Cancelar movimento muda relatórios já enviados | Fechos `Enviado` são imutáveis (fase 1) e ignoram alterações posteriores |

## 8. Checklist de implementação

- [ ] F0.1 `.gitignore` + verificação
- [ ] F0.2 `StockCalculator` + refactor dos 4 serviços + testes
- [ ] F0.3 cancelamento em `Movimento` e `PedidoEspecial` + UI + testes
- [ ] F0.4 `GetAllStock` sem N+1 + índices + migration
- [ ] F0.5 `Idioma` + migração + UI de catálogo/filtros
- [ ] F0.6 campos novos de `Publicacao` + formulário/lista + validações
- [ ] `BackupService` atualizado (novos campos/entidade `Idioma`)
- [ ] `dotnet test` verde
- [ ] `npm run build` verde
- [ ] Smoke test manual: catálogo, stock, movimento, cancelamento
