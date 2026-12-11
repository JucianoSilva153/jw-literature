# Plano de evolução — JwLiterature

> **Estado:** proposto (nada implementado).
> **Última atualização:** 2026-11-08.
> **Fonte de negócio:** `docs/documento literatura em md.md` (S-56), apêndices A (tabelas 1–3) e ajuda oficial do JW Hub (`docs/ajudas site jw hub/`).

Este diretório contém o plano detalhado por fases. Cada documento é autónomo e serve de especificação de implementação.

## 1. Contexto

A app nasceu como gestão de stock de publicações (entradas, saídas, cedências, contagem física, relatório mensal). Com a leitura do S-56 e da ajuda do JW Hub, o objetivo foi redefinido:

> **Ferramenta pessoal do servo de publicações da congregação coordenadora de idioma**, para acompanhar o processo do departamento de literatura — não para substituir o JW Hub.

O JW Hub continua a ser o sistema oficial de pedidos, envios e relatórios. A app cobre o que ele não faz bem para o uso local:

- stock real e localizações de armazenamento;
- reconciliação da nota de envio com o que chegou;
- fecho mensal assistido e relatório S-28;
- alertas de rotina (prazo do dia 10, ruturas, excessos, pedidos pendentes).

## 2. Âmbito fechado

| Decisão | Valor |
|---|---|
| Utilizadores | Um (servo de publicações). Sem perfis/roles. |
| Congregações | Uma: a **congregação coordenadora de idioma**. |
| Idiomas coordenados | **3**: Português (Angola), Português (Brasil), Português (Portugal). |
| Pedidos | Registados na app, mas de forma **simples** (um registo por item). |
| Catálogo | Cadastro **manual** (sem importação CSV). |
| Equipamento para testemunho público | **Fora de âmbito**. |
| Publicações em braille | **Fora de âmbito**. |
| Integração com JW Hub | **Não existe** (sem API). Tudo o que vem do JW Hub é copiado à mão. |
| Multi-tenant | **Não**. A app representa uma única congregação. |

## 3. O que a app é e não é

**É:**

- o livro de inventário local (stock por item, por idioma, por localização);
- o caderno de receção de remessas e de divergências;
- o assistente de fecho mensal (dia 10) e o gerador do S-28;
- o registo simples de pedidos e recorrências para previsão e estado;
- o painel de rotina com alertas.

**Não é:**

- submissão de pedidos à Betel;
- controlo de aprovações ou comissão de serviço;
- detalhe de caixas da nota de envio;
- gestão de equipamento, braille ou formulários S-36/S-57/S-59/S-145;
- sincronização automática com o JW Hub.

## 4. Rotina que a app suporta

1. **Durante o mês** — registar entradas, saídas para publicadores, cedências e devoluções; atualizar stock.
2. **Quando chega uma remessa** — confrontar com a nota de envio, marcar como recebida, registar divergências.
3. **Antes do dia 10** — abrir o fecho do mês por idioma, confirmar o stock atual, resolver divergências, marcar pronto e enviar no JW Hub.
4. **Antes da visita do superintendente de circuito** — imprimir o S-28 do mês mais recente por idioma.
5. **Sempre** — consultar o painel: o que está pendente, o que está a acumular, o que é preciso pedir.

## 5. Regras de negócio (fonte oficial)

1. O relatório de inventário é mensal e deve ser enviado **até ao dia 10** do mês seguinte, **por cada idioma coordenado**.
2. Fórmula oficial do movimento: `saídas = estoque anterior + recebido − estoque atual`.
3. Marcar uma remessa como recebida alimenta o campo **“Recebida”** do inventário desse item.
4. Publicações de **grupos de testemunho** não entram no inventário da congregação nem no relatório mensal.
5. Itens de **pedido especial** não ficam em stock (exceção: pequeno stock de *Organizados para novos publicadores*) e não contam para o inventário.
6. O alvo de stock é **no máximo 3 meses** de movimento.
7. A quantidade a pedir baseia-se na **média do movimento mensal** (dos fechos oficiais), não em movimentos brutos.
8. O **local de armazenamento** é uma dimensão real: estoque da congregação, estoque partilhado, equipamento, grupo de testemunho.
9. **Quem faz o pedido** varia: todas as congregações, ou apenas a coordenadora (tabela 1 do apêndice).
10. Divergências (falta, danificado, a mais) têm fluxo próprio e são comunicadas ao Departamento de Expedição.
11. O **S-28** (Movimento Mensal de Publicações) é impresso por idioma antes da visita do superintendente de circuito.
12. Ajustes por contagem física devem aparecer no fecho, mas o S-56 oficial não tem coluna de ajustes — a app mostra-os à parte e explica a diferença.

## 6. Modelo de domínio alvo

### 6.1 Visão geral

```
Idioma ─┬─< Publicacao ─┬─< Movimento >─── Congregacao
        │               ├─< Pedido
        │               ├─< PedidoRecorrente
        │               ├─< RemessaItem >── Remessa
        │               ├─< FechoMensalItem >── FechoMensal
        │               └─< ContagemFisica
        └─< FechoMensal
```

Fluxo de dados:

```
Pedido (o que pedi)
   ↓
Remessa (o que a Betel enviou)
   ↓  marcar recebida
Movimento de Entrada (stock)
   ↓
Fecho mensal (o que tenho e o que saiu)
   ↓
S-28 / relatório no JW Hub
```

### 6.2 Entidades

| Entidade | Responsabilidade | Fase |
|---|---|---|
| `Idioma` | Idioma coordenado (`Codigo`, `Nome`, `Coordenado`). | 0 |
| `Publicacao` | Catálogo rico: código, símbolo, nome, idioma, categoria, tipo, formato, edição, local, alvo de meses, ativo. | 0 |
| `Movimento` | Livro de stock imutável (entrada, saída, cedência, devolução, ajuste, transferência). | 0 |
| `ContagemFisica` | Auditoria de stock; gera ajuste. | 0 |
| `FechoMensal` | Fecho de um mês para um idioma. | 1 |
| `FechoMensalItem` | Linha do fecho (stock anterior, recebido, atual, saídas, divergência). | 1 |
| `Remessa` | Nota de envio: número, datas, estado, mensagem da Betel. | 2 |
| `RemessaItem` | Linha da remessa (enviado, recebido, divergência). | 2 |
| `Pedido` | Registo simples de pedido (um item por registo). | 3 |
| `PedidoRecorrente` | Modelo de pedido recorrente por idioma/formato/edição. | 3 |
| `Entrega` | Cedência/devolução a congregações do grupo de recebimento. | 5 |
| `User` | Autenticação (sem roles). | — |
| `Categoria` | Classificação do catálogo. | — |

### 6.3 Enums alvo

| Enum | Valores |
|---|---|
| `TipoItem` | `Periodico`, `Livro`, `Brochura`, `Folheto`, `Convite`, `Cartaz`, `Equipamento`, `Formulario`, `Outro` |
| `Formato` | `Regular`, `LetrasGrandes`, `Braille`, `LinguaSinais`, `Audio`, `Digital` |
| `LocalArmazenamento` | `EstoqueCongregacao`, `EstoqueCompartilhado`, `Equipamento`, `GrupoTestemunho`, `Nenhum` |
| `TipoMovimento` | `Entrada`, `SaidaPublicador`, `SaidaUsoGeral`, `Cedencia`, `Devolucao`, `Ajuste`, `Transferencia` |
| `OrigemMovimento` | `Deposito`, `Balcao`, `Remessa`, `Contagem`, `Entrega`, `Manual` |
| `EstadoFecho` | `EmPreparacao`, `Pronto`, `Enviado`, `Cancelado` |
| `EstadoRemessa` | `EmTransito`, `Recebida`, `ComDivergencia`, `Cancelada` |
| `TipoDivergencia` | `Nenhuma`, `Falta`, `Danificado`, `QuantidadeAMais` |
| `TipoPedido` | `Recorrente`, `Unico`, `Especial` |
| `EstadoPedido` | `Registado`, `EnviadoJW`, `RecebidoParcial`, `Recebido`, `Cancelado` |

> **Compatibilidade:** `EstadoPedido` atual (`Pendente/Chegou/Entregue`) é substituído na fase 3, com migração de dados. `OrigemMovimento` é alargado.

## 7. Convenções técnicas

### API (.NET 10 + EF Core + Npgsql)

- Controllers em `src/JwLiterature.Api/JwLiterature.Api/Controllers`.
- Serviços em `Services`, registados em `Program.cs` como `Scoped`.
- DTOs em `Dtos`; resposta sempre via `ToResponse` estático no serviço.
- Validação de negócio com `InvalidOperationException`; controller devolve `BadRequest(new { error = ex.Message })`.
- Leitura: `GET` com `[AllowAnonymous]` quando já é hábito no projeto. Escrita: `[Authorize]`.
- Datas: `DateTime` em UTC (converter global no `DbContext`); entradas do UI são *date-only* e normalizadas.
- Migrations EF por fase, aplicadas no arranque (`Database.MigrateAsync`).

### UI (Angular 21 standalone + signals + Tailwind v4)

- Componentes standalone, template inline, `inject()` em vez de construtor, `signal()`/`computed()`.
- Rotas lazy em `src/app/app.routes.ts`; entrada no `SidebarNavComponent`.
- Serviços em `src/app/core/services` com interfaces exportadas.
- Formulários reativos; feedback com `NotificationService`; modais com `ModalComponent`/`ConfirmDialogComponent`.
- Tokens visuais Material 3 já definidos (`font-headline-*`, `space-*`, `surface-*`). Não introduzir bibliotecas de UI.

### Testes (xUnit + SQLite in-memory)

- Um ficheiro por serviço em `Tests/JwLiterature.Api.Tests`.
- Nomes de teste em português, padrão `Metodo_Cenario_Resultado`.
- `TestDb` fornece `SeedBase()` e helpers; novos helpers entram no `TestDb`.
- Toda a regra de cálculo nova tem teste de: caso normal, limite, vazio e erro.

### Backups

- `BackupService` serializa entidades explicitamente. **Cada fase que cria entidades tem de atualizar** `BackupDocument`, `BackupService` (export, import, contagens, validação e `ExecuteDeleteAsync`) e os testes de backup.

### Versionamento de documentos

- Material oficial e análise local **não versionados** (`.gitignore`): `docs/ajudas site jw hub/`, `docs/analise/`, `docs/*.pdf`, `docs/documento literatura em md.md`, `docs/apendice tabela *.png`.
- Documentação técnica (este diretório) é versionada.

## 8. Roadmap

| Fase | Objetivo | Entrega principal | Depende de |
|---|---|---|---|
| [0 — Higiene](fase-0-higiene.md) ✅ | Base fiável | `StockCalculator`, soft delete, idiomas, índices | — |
| [1 — Fecho mensal](fase-1-fecho-mensal.md) ✅ | Cumprir o dia 10 | Ecrã de fecho + S-28 + histórico | 0 |
| [2 — Remessas](fase-2-remessas.md) ✅ | Receber e reconciliar | Nota de envio + entradas automáticas + divergências | 0, 1 |
| [3 — Pedidos](fase-3-pedidos.md) ✅ | Prever e acompanhar | Pedidos simples + recorrências + sugestão ×3 | 0, 1 |
| [4 — Painel de rotina](fase-4-painel-rotina.md) ✅ | Não falhar prazos | Dashboard-checklist com alertas | 1, 2, 3 |
| [5 — Distribuição](fase-5-distribuicao.md) ✅ | Servir o grupo | Entregas/devoluções + resumo por congregação | 0, 1 |
| [7 — Balcão/depósito](fase-7-balcao-deposito.md) ✅ | Refletir a operação real | Transferência para balcão, contagem por local e split no ecrã | 0, 1, 2 |

## 9. Documentos de fase

- [Fase 0 — Higiene](fase-0-higiene.md)
- [Fase 1 — Fecho mensal](fase-1-fecho-mensal.md)
- [Fase 2 — Remessas](fase-2-remessas.md)
- [Fase 3 — Pedidos](fase-3-pedidos.md)
- [Fase 4 — Painel de rotina](fase-4-painel-rotina.md)
- [Fase 5 — Distribuição](fase-5-distribuicao.md)
- [Fase 7 — Balcão/depósito](fase-7-balcao-deposito.md)

## 10. Fora de âmbito (explicitamente)

- Equipamento para testemunho público (S-80) e cartazes de revistas.
- Publicações em braille (S-59, S-145).
- Formulários S-36, S-57 e S-147.
- Envio de pedidos ou relatórios à Betel.
- Sincronização/importação do JW Hub.
- Perfis, permissões e fluxo de aprovação.
- Multi-congregação com isolamento de dados.
- Aplicação móvel nativa ou modo offline.

## 11. Glossário

| Termo | Significado |
|---|---|
| **Congregação coordenadora de idioma** | Congregação que mantém o stock partilhado de um idioma para o grupo de recebimento. |
| **Congregação destinatária** | Congregação que recebe e distribui as remessas da Betel pelo grupo. Neste âmbito, coincide com a coordenadora. |
| **Grupo de recebimento** | Conjunto de congregações que partilham Salão do Reino/estoque. |
| **Movimento** | Qualquer alteração de stock registada (entrada, saída, cedência, devolução, ajuste, transferência). |
| **Fecho** | Consolidação mensal do inventário de um idioma, base do relatório no JW Hub e do S-28. |
| **S-28** | Formulário Movimento Mensal de Publicações. |
| **S-56** | Orientações sobre inventário e pedidos de publicações (documento de origem deste plano). |
| **Remessa** | Envio da Betel, identificado por uma nota de envio. |
| **Pedido especial** | Item pedido para uma pessoa específica; não fica em stock. |

## 12. Critérios de aceitação globais

- Nenhum documento oficial é commitado (`git status` limpo depois de `docs/fases/`).
- Nenhum movimento histórico é apagado fisicamente.
- Os cálculos de stock, fecho e sugestão usam a **mesma** implementação (`StockCalculator`).
- Cada fase tem testes verdes (`dotnet test`) e build do frontend (`npm run build`).
- Backups exportam e importam as entidades novas, com validação de integridade.
- A app continua a arrancar com a base de dados vazia (seeds idempotentes).
