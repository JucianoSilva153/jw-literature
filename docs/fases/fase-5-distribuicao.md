# Fase 5 — Distribuição às congregações do grupo

> **Estado:** implementado em 2026-12-10.
>
> **Notas de implementação:** `Congregacao` ganhou `Tipo`, `Ativa`, `Contacto`, `EnderecoEntrega` e `Observacoes` (o default de `Ativa` na migration é `true`). Cada `Entrega` gera movimentos `Cedencia` ou `Devolucao` com `Origem = Entrega` e `EntregaId`; cancelar cancela esses movimentos. Itens de equipamento, grupos de testemunho e pedidos especiais são rejeitados. O resumo por congregação está em `/entregas/resumo`, com exportação CSV no cliente e impressão.
> **Depende de:** fase 0 (stock) e fase 1 (fecho).
> **Natureza:** opcional — depende de a entrega ser feita pela coordenadora ou levantada pelas congregações.

## 1. Objetivo

Registar as **cedências** de stock partilhado às congregações do grupo de recebimento e as respetivas **devoluções**, mantendo o stock da coordenadora correto e sabendo quanto está “em posse” de cada congregação.

## 2. Resultado esperado

- Consigo registar uma entrega com vários itens e a pessoa que levantou.
- A entrega reduz o stock partilhado e entra no fecho como saída.
- Consigo registar devoluções de publicações não usadas.
- Consigo ver, por congregação e por item, o saldo `cedido − devolvido`.
- Consigo imprimir/exportar um resumo para uma congregação.

## 3. Fluxo do utilizador

```
Menu "Entregas"
   ├─ Lista (Entregas / Devoluções)
   ├─ Nova entrega
   │     ├─ congregação
   │     ├─ data
   │     ├─ quem levantou
   │     └─ itens + quantidades
   ├─ Detalhe (cancelar com motivo)
   └─ Resumo por congregação
         ├─ filtro por congregração e período
         └─ saldo por item (cedido, devolvido, em posse)
```

## 4. Modelo de dados

### 4.1 `Congregacao` (alargamento)

| Campo | Tipo | Default | Notas |
|---|---|---|---|
| `Tipo` | `TipoCongregacao` | `Congregacao` | `Congregacao` / `GrupoTestemunho` / `Deposito` |
| `Ativa` | `bool` | `true` | |
| `Contacto` | `string?` (200) | `null` | nome/telefone do contacto |
| `EnderecoEntrega` | `string?` (500) | `null` | |
| `Observacoes` | `string?` (500) | `null` | |

```csharp
public enum TipoCongregacao
{
    Congregacao = 0,
    GrupoTestemunho = 1,
    Deposito = 2
}
```

> A congregação coordenadora é a própria app; não precisa de registo especial. As congregações do grupo são as que recebem stock.

### 4.2 `Entrega`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `Data` | `DateTime` | data da entrega/devolução |
| `CongregacaoId` | `Guid` | FK obrigatória |
| `Sentido` | `SentidoEntrega` | `Cedencia` / `Devolucao` |
| `EntreguePor` | `string?` (200) | quem levantou/devolveu |
| `Observacoes` | `string?` (500) | |
| `CriadoPor` | `string?` (50) | |
| `CanceladoEm` | `DateTime?` | |
| `CanceladoMotivo` | `string?` (500) | |

```csharp
public enum SentidoEntrega
{
    Cedencia = 0,
    Devolucao = 1
}
```

### 4.3 `EntregaItem`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `EntregaId` | `Guid` | FK, `Cascade` |
| `PublicacaoId` | `Guid` | FK |
| `Quantidade` | `int` | > 0 |

Restrições:

- `UNIQUE (EntregaId, PublicacaoId)` — somar duplicados.
- Não permitir itens com `LocalArmazenamento` de equipamento/grupo de testemunho (esses não fazem parte do stock partilhado).

### 4.4 Geração de movimentos

Ao guardar uma entrega:

```csharp
foreach (var item in entrega.Itens)
{
    _db.Movimentos.Add(new Movimento
    {
        Data = entrega.Data,
        Tipo = entrega.Sentido == SentidoEntrega.Cedencia
            ? TipoMovimento.Cedencia
            : TipoMovimento.Devolucao,
        Origem = OrigemMovimento.Entrega,
        PublicacaoId = item.PublicacaoId,
        CongregacaoId = entrega.CongregacaoId,
        Publicador = entrega.EntreguePor,
        Quantidade = item.Quantidade,
        Observacoes = entrega.Observacoes,
        EntregaId = entrega.Id,
        CriadoPor = utilizador
    });
}
```

Regras:

- `Cedencia` reduz o stock; `Devolucao` aumenta.
- Cancelar a entrega cancela os movimentos gerados (não apaga).
- Corrigir uma entrega = cancelar + criar nova (mantém rasto).
- Alertar se a cedência deixar o stock negativo.

## 5. Saldo por congregação

```text
cedido    = soma de Movimento.Tipo == Cedencia  (por congregação/item/período)
devolvido = soma de Movimento.Tipo == Devolucao (por congregação/item/período)
emPosse   = cedido − devolvido
```

Apresentar:

| Item | Cedido | Devolvido | Em posse |
|---|---:|---:|---:|
| A Sentinela (estudo) | 120 | 8 | 112 |
| Apostila | 80 | 0 | 80 |

> “Em posse” é uma estimativa de controlo, não um inventário oficial. Se uma congregação reportar contagem, ajustar com uma devolução/correção.

## 6. API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/Entregas?congregacaoId=&sentido=&de=&ate=` | lista |
| `GET` | `/api/Entregas/{id}` | detalhe |
| `POST` | `/api/Entregas` | cria `{ data, congregacaoId, sentido, entreguePor, observacoes, itens[] }` |
| `PUT` | `/api/Entregas/{id}` | edita (só se não cancelada; recomendação: cancelar + criar) |
| `POST` | `/api/Entregas/{id}/cancelar` | `{ motivo }` |
| `GET` | `/api/Entregas/resumo?congregacaoId=&de=&ate=` | saldo por item |
| `GET` | `/api/Entregas/resumo/export` | CSV do resumo |
| `GET` | `/api/Congregacoes?tipo=&ativa=` | lista alargada |
| `POST/PUT` | `/api/Congregacoes` | campos novos |

### 6.1 DTO de resumo

```json
{
  "congregacaoId": "...",
  "congregacaoNome": "Congregação Centro",
  "de": "2026-01-01",
  "ate": "2026-10-31",
  "itens": [
    {
      "publicacaoId": "...",
      "publicacaoNome": "A Sentinela (estudo)",
      "idioma": "Português (Portugal)",
      "cedido": 120,
      "devolvido": 8,
      "emPosse": 112
    }
  ]
}
```

## 7. UI

### 7.1 Rotas

```ts
{ path: 'entregas', loadComponent: ... },
{ path: 'entregas/nova', loadComponent: ... },
{ path: 'entregas/:id', loadComponent: ... },
{ path: 'entregas/resumo', loadComponent: ... },
```

Sidebar: **“Entregas”** (ícone `handshake`), depois de “Movimentos”.

### 7.2 Lista `/entregas`

- Filtros: congregação, sentido, período.
- Linhas: data, congregação, sentido (badge), itens, total de volumes, quem levantou.
- Cores: cedência (`primary`), devolução (`green`).
- Botão `Nova entrega`.

### 7.3 Formulário `/entregas/nova`

- Congregação (select, só ativas).
- Data (default hoje).
- Sentido (default `Cedencia`).
- Quem levantou (texto).
- Itens: pesquisa, quantidade, stock atual ao lado, aviso se exceder stock.
- Observações.
- Total de volumes.
- Guardar.

### 7.4 Detalhe `/entregas/:id`

- Cabeçalho + itens.
- Ações: `Cancelar entrega` (motivo), `Imprimir` (comprovativo simples).
- Mostrar movimentos gerados e respetivo estado.

### 7.5 Resumo `/entregas/resumo`

- Filtro por congregação e período.
- Tabela por item com `cedido`, `devolvido`, `em posse`.
- Totais no rodapé.
- Botão `Exportar CSV` (implementação no cliente com os dados já carregados).
- Botão `Imprimir`.

## 8. Casos-limite

| Caso | Comportamento |
|---|---|
| Congregação inativa | não aparece no formulário; histórico mantém-se |
| Item de equipamento | não permitido |
| Item de grupo de testemunho | não permitido |
| Quantidade > stock | aviso, mas permitido (cedência pode ser registada depois da contagem) |
| Devolução sem cedência prévia | permitido (devolução de material antigo) |
| Devolução > cedido | permitido; `emPosse` fica negativo e é destacado |
| Cancelar entrega | cancela movimentos; stock volta |
| Entrega em mês já fechado (`Enviado`) | permitido; o fecho não muda (imutável) |
| Mesma congregação com dois nomes | cadastro manual; evitar duplicados com aviso |

> **Nota:** entrega em mês com fecho `Enviado` deve gerar um aviso no momento da criação: *“O fecho de [mês] já foi enviado. Esta entrega não altera o relatório enviado.”*

## 9. Testes

| Teste | Cenário |
|---|---|
| `Entrega_Cedencia_GeraMovimentoSaida` | normal |
| `Entrega_Devolucao_GeraMovimentoEntrada` | normal |
| `Entrega_Cancelar_CancelaMovimentos` | cancelamento |
| `Entrega_CancelarDuasVezes_Conflito` | idempotência |
| `Entrega_ItemEquipamento_Erro` | validação |
| `Entrega_ItemGrupo_Erro` | validação |
| `Entrega_QuantidadeAcimaDoStock_Aviso` | regra |
| `Resumo_CedidoDevolvido_CalculaEmPosse` | cálculo |
| `Resumo_SemMovimentos_ListaVazia` | vazio |
| `Resumo_DevolucaoMaiorQueCedido_Negativo` | limite |
| `Congregacao_TipoGrupo_NaoEntraNoResumoDeStock` | exclusão |

## 10. Migration

Nome sugerido: `Fase5_Entregas`.

- Alargar `Congregacoes` (`Tipo`, `Ativa`, `Contacto`, `EnderecoEntrega`, `Observacoes`) com defaults.
- Criar `Entregas` e `EntregasItens`.
- Adicionar `Movimento.EntregaId` (nullable).
- `BackupService` atualizado.
- Índices: `(CongregacaoId, Data)`, `(EntregaId)`, `UNIQUE (EntregaId, PublicacaoId)`.

## 11. Critérios de aceitação

- [ ] Consigo registar uma entrega em menos de 1 minuto.
- [ ] O stock e o fecho refletem a entrega.
- [ ] Consigo registar uma devolução e o saldo ajusta.
- [ ] O resumo por congregação mostra cedido/devolvido/em posse.
- [ ] Cancelar uma entrega repõe o stock.
- [ ] Testes e build verdes.

## 12. Checklist de implementação

- [ ] Alargar `Congregacao` + enum `TipoCongregacao`
- [ ] Modelos `Entrega`, `EntregaItem`, enum `SentidoEntrega`
- [ ] `EntregaService` (criar, cancelar, resumo)
- [ ] `EntregaController` + DTOs
- [ ] Geração/cancelamento de movimentos
- [ ] `Movimento.EntregaId`
- [ ] Serviço Angular `entrega.service.ts`
- [ ] Componentes `entregas-list`, `entrega-form`, `entrega-detail`, `entregas-resumo`
- [ ] Rotas + sidebar
- [ ] Exportação CSV no cliente
- [ ] `BackupService`
- [ ] Migration + testes
