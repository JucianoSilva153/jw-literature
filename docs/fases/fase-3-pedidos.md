# Fase 3 — Pedidos simples e recorrências

> **Estado:** implementado em 2026-12-10.
>
> **Notas de implementação:** `Assinatura` e `PedidoEspecial` foram removidos; a migration `Fase3_Pedidos` copia os dados antigos antes de eliminar as tabelas. `PedidoEspecial` antigo é convertido com `Quantidade = 1` e `QuantidadeRecebida = 1` quando o estado era `Chegou`/`Entregue`. A unicidade de recorrência é `(PublicacaoId, IdiomaId, Formato)`. O `BackupService` passou para `SchemaVersion = "2.0"`: backups JSON anteriores devem ser exportados/arquivados antes do upgrade, porque o restauro os rejeita. As sugestões usam os últimos 3 fechos enviados e, na falta deles, os movimentos dos 3 meses anteriores.
> **Depende de:** fase 0 (catálogo/idiomas) e fase 1 (média dos fechos).
> **Substitui:** `Assinatura` e `PedidoEspecial`.

## 1. Objetivo

Registar **de forma simples** o que foi pedido, para prever necessidades e saber o que está pendente — sem replicar o fluxo de pedidos do JW Hub.

**Princípio:** um pedido = **uma linha**. Não há cabeçalho com várias linhas, aprovações, nem submissão. Se precisares de 5 itens, são 5 registos (agrupados visualmente pela data).

## 2. Resultado esperado

- Consigo registar rapidamente “pedi 120 de X em outubro”.
- Consigo marcar enviado no JW Hub, recebido parcial e recebido.
- Consigo manter recorrências (Sentinela estudo, Apostila, revistas) e gerar o pedido do mês.
- A app sugere quantidade com base na média dos fechos × 3 − stock atual.
- Pedidos especiais (para uma pessoa) são registados sem entrar no stock.

## 3. Fluxo do utilizador

```
Menu "Pedidos"
   ├─ Lista (filtros: idioma, estado, tipo, texto)
   ├─ Novo pedido (item + quantidade + idioma + tipo)
   │     └─ mostra stock atual, média mensal e sugestão
   ├─ Marcar enviado no JW Hub
   ├─ Marcar recebido (total/parcial)
   └─ Cancelar (com motivo)

Menu "Recorrências"
   ├─ Lista (item, idioma, formato, quantidade, próximo pedido)
   ├─ GERAR PEDIDO (cria registo em Pedidos)
   └─ Ativar/desativar
```

## 4. Modelo de dados

### 4.1 `Pedido` (uma linha)

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `Data` | `DateTime` | data do registo |
| `PublicacaoId` | `Guid?` | nullable apenas para especial com descrição livre |
| `DescricaoLivre` | `string?` (500) | usado quando não há publicação no catálogo |
| `IdiomaId` | `Guid?` | herdado da publicação quando existe |
| `Quantidade` | `int` | > 0 |
| `QuantidadeRecebida` | `int` | default 0 |
| `Tipo` | `TipoPedido` | `Recorrente` / `Unico` / `Especial` |
| `Estado` | `EstadoPedido` | ver 4.3 |
| `Solicitante` | `string?` (200) | para especiais (quem pediu) |
| `DataEnvioJW` | `DateTime?` | quando marcado como enviado no JW Hub |
| `DataRececao` | `DateTime?` | quando recebido |
| `Observacoes` | `string?` (500) | |
| `RecorrenteId` | `Guid?` | origem, se gerado de uma recorrência |
| `CriadoPor` | `string?` (50) | |
| `CanceladoEm` | `DateTime?` | |
| `CanceladoMotivo` | `string?` (500) | |

Validações:

- `PublicacaoId` ou `DescricaoLivre` obrigatório (pelo menos um).
- `Tipo == Especial` ⇒ `Solicitante` recomendado (aviso, não bloqueio).
- `QuantidadeRecebida <= Quantidade`.
- `DataEnvioJW >= Data` quando ambas existem.

### 4.2 `PedidoRecorrente`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `PublicacaoId` | `Guid` | FK obrigatória |
| `IdiomaId` | `Guid` | |
| `Formato` | `Formato` | herdado, editável |
| `Edicao` | `string?` (50) | |
| `Quantidade` | `int` | > 0 |
| `Periodicidade` | `Periodicidade` | `Mensal` / `Bimestral` / `Trimestral` / `Anual` |
| `Ativo` | `bool` | |
| `ProximoPedido` | `DateTime?` | data sugerida para o próximo registo |
| `UltimoPedido` | `DateTime?` | atualizado ao gerar |
| `Observacoes` | `string?` (500) | |

```csharp
public enum Periodicidade
{
    Mensal = 0,
    Bimestral = 1,
    Trimestral = 2,
    Anual = 3
}
```

### 4.3 `EstadoPedido` e transições

```csharp
public enum EstadoPedido
{
    Registado = 0,
    EnviadoJW = 1,
    RecebidoParcial = 2,
    Recebido = 3,
    Cancelado = 4
}
```

| De | Para | Ação | Regras |
|---|---|---|---|
| `Registado` | `EnviadoJW` | marcar enviado | exige `DataEnvioJW` |
| `EnviadoJW` | `RecebidoParcial` | registar receção | `0 < QuantidadeRecebida < Quantidade` |
| `EnviadoJW` | `Recebido` | registar receção | `QuantidadeRecebida >= Quantidade` |
| `RecebidoParcial` | `Recebido` | completar receção | soma até `Quantidade` |
| `Registado`/`EnviadoJW`/`RecebidoParcial` | `Cancelado` | cancelar | exige motivo |
| `Recebido` | — | — | não pode ser cancelado |

> `Registado` pode ir direto a `Recebido` (caso raro: pedido antigo registado já recebido).

### 4.4 `TipoPedido`

- `Recorrente` — gerado a partir de `PedidoRecorrente`.
- `Unico` — pedido pontual de um item.
- `Especial` — item para uma pessoa; **não entra no stock** e não deve ser tratado como inventário.

## 5. Migração dos modelos atuais

### 5.1 `Assinatura` → `PedidoRecorrente`

Para cada `Assinatura`:

```text
PublicacaoId   = assinatura.PublicacaoId
IdiomaId       = publicacao.IdiomaId
Formato        = publicacao.Formato
Edicao         = publicacao.Edicao
Quantidade     = assinatura.Quantidade
Periodicidade  = Mensal
Ativo          = true
ProximoPedido  = null
UltimoPedido   = null
```

Depois de validar, remover a tabela `Assinaturas` (ou manter como legado read-only durante uma release).

### 5.2 `PedidoEspecial` → `Pedido`

```text
Data             = pedido.DataPedido
PublicacaoId     = pedido.PublicacaoId
DescricaoLivre   = pedido.DescricaoLivre
IdiomaId         = publicacao?.IdiomaId
Quantidade       = 1            // o modelo antigo não tinha quantidade
QuantidadeRecebida = 0
Tipo             = Especial
Estado           = Pendente → Registado
                   Chegou   → RecebidoParcial
                   Entregue → Recebido
Solicitante      = pedido.Publicador
Observacoes      = null
```

> A coluna `Quantidade = 1` é uma limitação da migração: ajustar manualmente depois, se necessário.

### 5.3 Compatibilidade

- Backups JSON antigos não trazem `Pedidos`/`PedidosRecorrentes`; documentar que é necessário exportar um backup antes da migração.
- `BackupDocument` passa a ter as listas novas e deixa de ter `Assinaturas`/`PedidosEspeciais`.

## 6. Sugestão de quantidade

```text
mediaMensal = média das SaidasOficiais dos últimos 3 fechos Enviado do idioma
alvo        = publicacao.AlvoMeses (default 3)
sugestao    = max(0, ceil(mediaMensal * alvo) - stockAtual)
```

- Mostrada no formulário de pedido e no stock.
- Se não houver fechos suficientes, usar movimentos dos últimos 3 meses (fallback), com aviso.
- Para itens `Especial` ou `GrupoTestemunho`, não sugerir (não há stock).

## 7. API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/Pedidos?estado=&idiomaId=&tipo=&texto=` | lista |
| `GET` | `/api/Pedidos/{id}` | detalhe |
| `POST` | `/api/Pedidos` | cria |
| `PUT` | `/api/Pedidos/{id}` | edita (só `Registado`) |
| `POST` | `/api/Pedidos/{id}/enviado` | `{ dataEnvioJW }` |
| `POST` | `/api/Pedidos/{id}/receber` | `{ quantidadeRecebida, dataRececao }` |
| `POST` | `/api/Pedidos/{id}/cancelar` | `{ motivo }` |
| `GET` | `/api/Pedidos/sugestoes?idiomaId=` | lista com stock, média e sugestão |
| `GET` | `/api/PedidosRecorrentes` | lista |
| `POST` | `/api/PedidosRecorrentes` | cria |
| `PUT` | `/api/PedidosRecorrentes/{id}` | edita |
| `DELETE` | `/api/PedidosRecorrentes/{id}` | remove (só se nunca gerou pedido) |
| `POST` | `/api/PedidosRecorrentes/{id}/gerar` | cria `Pedido` e atualiza datas |
| `GET` | `/api/PedidosRecorrentes/devidos` | recorrências com `ProximoPedido <= hoje` |

## 8. UI

### 8.1 Rotas

```ts
{ path: 'pedidos', loadComponent: ... },
{ path: 'pedidos/novo', loadComponent: ... },
{ path: 'pedidos/:id', loadComponent: ... },
{ path: 'pedidos/recorrentes', loadComponent: ... },
```

Sidebar:

- **“Pedidos”** (ícone `shopping_cart`), depois de “Remessas”.
- **“Recorrências”** (ícone `repeat`) como subitem ou rota própria.

### 8.2 Lista `/pedidos`

- Filtros: estado (chips), idioma, tipo, texto livre.
- Linhas compactas: data, item, idioma, quantidade, estado, solicitante.
- Ações rápidas: `Enviado`, `Recebido`, `Cancelar`.
- Agrupamento visual por mês (não por “pedido”).
- Badge de contagem por estado no topo.

### 8.3 Formulário `/pedidos/novo`

Campos mínimos (nesta ordem):

1. **Item** — pesquisa por nome/código/símbolo; permite “Cadastrar novo item”.
2. **Quantidade** — com sugestão ao lado: `Sugestão: 40 (média 12 × 3 − stock 0)`.
3. **Idioma** — herdado do item; editável.
4. **Tipo** — `Único` (default), `Recorrente`, `Especial`.
5. **Solicitante** — visível apenas se `Especial`.
6. **Observações** — opcional.
7. **Data** — default hoje.

Botão `Guardar` (estado `Registado`). Botão secundário `Guardar e marcar enviado no JW Hub`.

### 8.4 Detalhe `/pedidos/:id`

- Resumo, estado, histórico de datas.
- Ações conforme a máquina de estados.
- Se `Especial`: aviso *“Este item não entra no stock.”*

### 8.5 Recorrências `/pedidos/recorrentes`

- Lista por idioma, com formato/edição, quantidade, periodicidade e próximo pedido.
- Destaque para as que estão a vencer.
- Botão `Gerar pedido` (cria `Pedido` com `Tipo=Recorrente`, `RecorrenteId`, `Data=hoje`, atualiza `UltimoPedido` e `ProximoPedido`).
- Botão `Ativar/Desativar`.
- Modal de criação/edição mínima.

## 9. Casos-limite

| Caso | Comportamento |
|---|---|
| Pedido sem item e sem descrição | `400` |
| Quantidade 0 ou negativa | `400` |
| Receber mais do que pedido | permitido com aviso; `QuantidadeRecebida` limitada a `Quantidade` (ou registar excesso em remessa) |
| Cancelar pedido recebido | `409` |
| Editar pedido já enviado | apenas observações |
| Recorrência sem `ProximoPedido` | não aparece em “devidos” |
| Gerar duas vezes no mesmo mês | permitido, mas avisar “já existe pedido gerado este mês” |
| Remover recorrência com histórico | proibir; apenas desativar |
| Item especial sem stock | sugestão `null` |
| Item de grupo de testemunho | sugestão `null`; aviso |
| Idioma do item diferente do formulário | prevalece o do formulário, com aviso |

## 10. Testes

| Teste | Cenário |
|---|---|
| `Pedido_Criar_ComPublicacao_Registado` | normal |
| `Pedido_CriarSemItemNemDescricao_Erro` | validação |
| `Pedido_MarcarEnviado_SemData_Erro` | validação |
| `Pedido_ReceberParcial_EstadoCorreto` | transição |
| `Pedido_ReceberTotal_EstadoRecebido` | transição |
| `Pedido_CancelarRecebido_Conflito` | validação |
| `Pedido_Especial_NaoEntraNoStock` | regra |
| `Pedido_Sugestao_UsaMediaDosFechos` | cálculo |
| `Pedido_Sugestao_SemFechos_UsaMovimentos` | fallback |
| `Pedido_Sugestao_ItemEspecial_Null` | regra |
| `Recorrente_Gerar_CriaPedidoEAtualizaDatas` | normal |
| `Recorrente_GerarDuasVezesNoMes_Aviso` | regra |
| `Recorrente_RemoverComHistorico_Erro` | integridade |
| `Recorrente_Devidos_FiltraPorData` | consulta |
| `Migracao_Assinatura_ViraRecorrente` | migração |
| `Migracao_PedidoEspecial_ViraPedido` | migração |

## 11. Migration

Nome sugerido: `Fase3_Pedidos`.

1. Criar `Pedidos` e `PedidosRecorrentes`.
2. Migrar dados de `Assinaturas` e `PedidosEspeciais` (script SQL na migration ou serviço de migração idempotente).
3. Remover tabelas antigas (ou marcar como legado).
4. Índices: `(Estado)`, `(IdiomaId, Data)`, `(PublicacaoId, Data)`, `(ProximoPedido)`.
5. Atualizar `BackupDocument`/`BackupService`.

> **Antes de aplicar:** exportar backup JSON e `pg_dump`. A migração de `PedidoEspecial` perde a quantidade (não existia).

## 12. Critérios de aceitação

- [ ] Consigo registar um pedido em menos de 20 segundos.
- [ ] Consigo ver stock, média e sugestão no mesmo ecrã.
- [ ] Consigo marcar enviado/recebido/cancelar sem editar o registo.
- [ ] Consigo gerar o pedido mensal das recorrências com um clique.
- [ ] Itens especiais não aparecem no stock nem no fecho.
- [ ] Dados antigos de assinaturas e pedidos especiais preservados.
- [ ] Testes e build verdes.

## 13. Checklist de implementação

- [ ] Modelos `Pedido`, `PedidoRecorrente`, enums `TipoPedido`, `EstadoPedido`, `Periodicidade`
- [ ] `PedidoService` (CRUD + transições + sugestões)
- [ ] `PedidoRecorrenteService` (CRUD + gerar + devidos)
- [ ] Controllers + DTOs
- [ ] Migração de `Assinatura`/`PedidoEspecial`
- [ ] Serviços Angular `pedido.service.ts`, `recorrente.service.ts`
- [ ] Componentes `pedidos-list`, `pedido-form`, `pedido-detail`, `recorrentes-list`
- [ ] Rotas + sidebar
- [ ] `BackupService` (novas entidades, remover antigas)
- [ ] Migration + testes
- [ ] Remover/depreciar `Assinaturas` e `Pedidos Especiais` na UI
