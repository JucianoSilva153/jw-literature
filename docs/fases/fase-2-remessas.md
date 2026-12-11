# Fase 2 — Remessas e receção

> **Estado:** implementado em 2026-12-10.
>
> **Notas de implementação:** `Remessa` inclui `CongregacaoId` (obrigatório para gerar o movimento de entrada) e `DataCriacao` (usada para “dias em trânsito” quando não há data de envio). A importação de pedidos enviados (`/sugestoes`) fica para a fase 3, quando existirem pedidos. Resolver a última divergência muda o estado para `Recebida`.
> **Depende de:** fase 0 (stock) e fase 1 (fecho).
> **Alimenta:** campo “Recebido” do fecho mensal.

## 1. Objetivo

Registar a **nota de envio** copiada do JW Hub, conferir item a item quando a remessa chega, marcar como recebida e gerar as entradas de stock automaticamente — eliminando a dupla entrada manual e dando rasto às divergências.

## 2. Resultado esperado

- Consigo registar uma remessa com número, datas e linhas.
- Ao marcar como recebida, o stock sobe e o fecho do mês passa a mostrar o `Recebido` correto.
- Divergências (falta, danificado, a mais) ficam registadas e visíveis até serem resolvidas.
- Itens de grupos de testemunho e itens especiais são registados mas **não entram no stock nem no fecho**.
- Existe um ecrã de divergências abertas.

## 3. Fluxo do utilizador

```
Menu "Remessas"
   ├─ Lista (Em trânsito / Recebidas / Com divergência / Canceladas)
   ├─ Nova remessa (copiar a nota de envio do JW Hub)
   │     ├─ cabeçalho: nº, data de envio, idioma, mensagem da Betel
   │     └─ linhas: item, quantidade enviada
   ├─ Abrir remessa
   │     ├─ conferir quantidades recebidas
   │     ├─ registar divergências por linha
   │     └─ MARCAR COMO RECEBIDA (data)
   └─ Divergências
         ├─ lista de linhas com falta/danificado/a mais
         └─ marcar resolvida (com nota)
```

## 4. Modelo de dados

### 4.1 `Remessa`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `Numero` | `string` (50) | número da nota de envio (único) |
| `DataEnvio` | `DateTime?` | data indicada na nota |
| `DataRececao` | `DateTime?` | preenchida ao marcar recebida |
| `IdiomaId` | `Guid?` | idioma predominante (opcional) |
| `Estado` | `EstadoRemessa` | `EmTransito` / `Recebida` / `ComDivergencia` / `Cancelada` |
| `MensagemBetel` | `string?` (1000) | mensagem incomum indicada pela Betel |
| `Observacoes` | `string?` (1000) | |
| `CriadoPor` | `string?` (50) | |
| `CanceladoEm` | `DateTime?` | |
| `CanceladoMotivo` | `string?` (500) | |

Restrições:

- `UNIQUE (Numero)`.
- `DataRececao >= DataEnvio` quando ambas existem.

### 4.2 `RemessaItem`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `RemessaId` | `Guid` | FK, `Cascade` |
| `PublicacaoId` | `Guid` | FK obrigatória (item tem de existir no catálogo) |
| `QuantidadeEnviada` | `int` | ≥ 0 |
| `QuantidadeRecebida` | `int` | default = enviada; ≥ 0 |
| `Divergencia` | `TipoDivergencia` | `Nenhuma` por default |
| `Observacao` | `string?` (500) | ex.: “caixa danificada” |
| `Resolvida` | `bool` | para faltas/danificados |
| `ResolvidaEm` | `DateTime?` | |
| `ResolvidaNota` | `string?` (500) | ex.: “reenvio pedido à Betel” |

Restrições:

- `UNIQUE (RemessaId, PublicacaoId)` — um item por remessa; se a Betel enviar o mesmo item em caixas diferentes, somar na mesma linha.
- `QuantidadeRecebida <= QuantidadeEnviada` exceto quando `Divergencia = QuantidadeAMais` (nesse caso `>` permitido).

### 4.3 Enums

```csharp
public enum EstadoRemessa
{
    EmTransito = 0,
    Recebida = 1,
    ComDivergencia = 2,
    Cancelada = 3
}

public enum TipoDivergencia
{
    Nenhuma = 0,
    Falta = 1,
    Danificado = 2,
    QuantidadeAMais = 3
}
```

## 5. Regras de negócio

### 5.1 Ao marcar como recebida

1. Validar `DataRececao`.
2. Para **cada linha**:
   - calcular a quantidade que entra em stock:
     - `LocalArmazenamento` do item em `{ EstoqueCongregacao, EstoqueCompartilhado }` → entra;
     - `GrupoTestemunho` → **não entra** (regra 4 do S-56);
     - `EhPedidoEspecial == true` ou `LocalArmazenamento == Nenhum` → **não entra** (regra 5);
     - `Equipamento` → fora de âmbito, não entra.
   - criar `Movimento`:
     ```csharp
     new Movimento {
         Data = dataRececao,
         Tipo = TipoMovimento.Entrada,
         Origem = OrigemMovimento.Remessa,
         PublicacaoId = linha.PublicacaoId,
         CongregacaoId = congregacaoPadrao,
         Quantidade = linha.QuantidadeRecebida,
         Observacoes = $"Remessa {numero}" + (linha.Divergencia != Nenhuma ? $" — {linha.Divergencia}" : ""),
         RemessaId = remessa.Id,
         CriadoPor = utilizador
     }
     ```
3. Estado final:
   - se todas as linhas têm `Divergencia == Nenhuma` → `Recebida`;
   - caso contrário → `ComDivergencia`.
4. Não permitir marcar duas vezes. Correções exigem **“Corrigir receção”** com motivo (ver 5.4).

### 5.2 Divergências

| Tipo | Regra |
|---|---|
| `Falta` | `QuantidadeRecebida < QuantidadeEnviada` |
| `Danificado` | `QuantidadeRecebida <= QuantidadeEnviada`, com observação obrigatória |
| `QuantidadeAMais` | `QuantidadeRecebida > QuantidadeEnviada` |
| `Nenhuma` | `QuantidadeRecebida == QuantidadeEnviada` |

- Toda a linha com divergência fica na lista de **divergências abertas**.
- `Resolvida = true` exige `ResolvidaNota`.
- Resolver uma divergência **não altera** o stock; se a Betel reenviar, cria-se uma **nova remessa**.
- Deve existir uma nota de orientação no ecrã: *“Contactar o Departamento de Expedição antes de devolver itens.”*

### 5.3 Entrada no fecho

- O fecho do mês soma `Movimento` com `Origem = Remessa` no intervalo.
- Logo, marcar a remessa como recebida é suficiente; não há passo extra no fecho.
- Se a remessa for recebida no mês seguinte ao envio, conta no mês da **receção** (data usada no movimento).

### 5.4 Corrigir receção

- Permitido enquanto `Estado != Cancelada`.
- Ação: `POST /api/Remessas/{id}/corrigir-rececao` com `{ motivo }`.
- Efeito:
  1. cancelar (`CanceladoEm`/`CanceladoMotivo`) todos os `Movimento` gerados por esta remessa;
  2. voltar o estado para `EmTransito`;
  3. permitir nova conferência e nova receção.
- O fecho recalcula automaticamente (movimentos cancelados são ignorados).

### 5.5 Cancelar remessa

- Permitido apenas em `EmTransito` (ainda não recebida).
- Exige motivo; não gera movimentos.

### 5.6 Itens não catalogados

- Não é permitido criar linha com item inexistente.
- O utilizador tem de cadastrar o item primeiro (atalho “Cadastrar item” no formulário, abrindo o catálogo num modal).

## 6. API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/Remessas?estado=&de=&ate=` | lista |
| `GET` | `/api/Remessas/{id}` | detalhe com linhas |
| `POST` | `/api/Remessas` | cria `{ numero, dataEnvio, idiomaId, mensagemBetel, observacoes, itens[] }` |
| `PUT` | `/api/Remessas/{id}` | edita cabeçalho (só `EmTransito`) |
| `POST` | `/api/Remessas/{id}/itens` | adiciona linha |
| `PUT` | `/api/Remessas/{id}/itens/{itemId}` | edita linha |
| `DELETE` | `/api/Remessas/{id}/itens/{itemId}` | remove linha (só `EmTransito`) |
| `POST` | `/api/Remessas/{id}/receber` | `{ dataRececao }` |
| `POST` | `/api/Remessas/{id}/corrigir-rececao` | `{ motivo }` |
| `POST` | `/api/Remessas/{id}/cancelar` | `{ motivo }` |
| `GET` | `/api/Remessas/divergencias` | linhas abertas |
| `POST` | `/api/Remessas/divergencias/{itemId}/resolver` | `{ nota }` |
| `GET` | `/api/Remessas/sugestoes?idiomaId=` | pedidos `EnviadoJW` para pré-preencher |

### 6.1 DTO de detalhe

```json
{
  "id": "...",
  "numero": "2026-10-001",
  "dataEnvio": "2026-10-20",
  "dataRececao": null,
  "idiomaId": "...",
  "idiomaNome": "Português (Portugal)",
  "estado": "EmTransito",
  "mensagemBetel": "Quantidade de A Sentinela reduzida por falta de stock.",
  "observacoes": null,
  "totais": { "enviada": 320, "recebida": 318, "divergencias": 2 },
  "itens": [
    {
      "id": "...",
      "publicacaoId": "...",
      "publicacaoNome": "A Sentinela (estudo) — novembro",
      "codigo": "w26.11",
      "localArmazenamento": "EstoqueCompartilhado",
      "ehPedidoEspecial": false,
      "quantidadeEnviada": 120,
      "quantidadeRecebida": 118,
      "divergencia": "Falta",
      "observacao": "Caixa exterior danificada",
      "resolvida": false
    }
  ]
}
```

## 7. UI

### 7.1 Rotas

```ts
{ path: 'remessas', loadComponent: ... },
{ path: 'remessas/nova', loadComponent: ... },
{ path: 'remessas/:id', loadComponent: ... },
{ path: 'remessas/divergencias', loadComponent: ... },
```

Sidebar: **“Remessas”** (ícone `local_shipping`), depois de “Movimentos”.

### 7.2 Lista `/remessas`

- Filtros: estado, intervalo de datas, idioma.
- Cartões/linhas: número, data de envio, data de receção, nº de itens, totais, badge de estado.
- Destaque para `EmTransito` com muitos dias e `ComDivergencia`.
- Botão `Nova remessa`.

### 7.3 Formulário `/remessas/nova`

- Cabeçalho: número, data de envio, idioma, mensagem da Betel, observações.
- Linhas: pesquisa de item por nome/código/símbolo; quantidade enviada.
- Atalho **“Importar de pedidos enviados”**: escolhe um idioma e lista pedidos `EnviadoJW` para adicionar como linhas (quantidade = quantidade pedida).
- Total enviado em rodapé.
- Guardar como `EmTransito`.

### 7.4 Detalhe `/remessas/:id`

- Cabeçalho com estado, datas, mensagem da Betel.
- Tabela de linhas:
  - item, local, enviada, recebida (input), divergência (auto + select), observação, resolvida.
  - linhas com divergência destacadas.
- Botões:
  - `Guardar conferência`;
  - `Marcar como recebida` (abre data, default hoje);
  - `Corrigir receção` (só depois de recebida, com motivo);
  - `Cancelar remessa` (só em trânsito).
- Aviso quando há itens que não entram em stock: *“X itens não entram no inventário (grupo de testemunho / pedido especial).”*

### 7.5 Divergências `/remessas/divergencias`

- Lista de linhas abertas: remessa, item, tipo, enviada vs. recebida, dias em aberto.
- Ação `Resolver` com nota.
- Filtro por tipo.
- Texto de orientação oficial (contactar Expedição, não devolver sem autorização).

## 8. Casos-limite

| Caso | Comportamento |
|---|---|
| Número de remessa repetido | `409 Conflict` |
| Receber sem linhas | `400` |
| Linha com item de grupo de testemunho | registada; não gera movimento |
| Linha com item especial | registada; não gera movimento |
| Recebida parcialmente | permitido; divergência `Falta` |
| Recebida a mais | permitido; divergência `QuantidadeAMais` |
| Receber duas vezes | `409`; usar “Corrigir receção” |
| Corrigir receção depois do fecho enviado | permitido; fecho enviado é imutável e não muda |
| Remessa cancelada | não gera movimentos; linhas ficam para histórico |
| Item removido do catálogo | FK impede; manter item inativo |
| Mesmo item em duas linhas | validação impede; somar |
| Remessa sem data de envio | permitido; `DataEnvio` nullable |
| Idioma não indicado | permitido; usado só para filtro |
| Receção em mês diferente do envio | conta no mês da receção |

## 9. Testes

| Teste | Cenário |
|---|---|
| `Remessa_Criar_ComLinhas_EstadoEmTransito` | normal |
| `Remessa_NumeroDuplicado_Erro` | validação |
| `Remessa_Receber_GeraEntradas` | normal |
| `Remessa_Receber_ItemGrupoTestemunho_NaoGeraEntrada` | exclusão |
| `Remessa_Receber_ItemEspecial_NaoGeraEntrada` | exclusão |
| `Remessa_Receber_ComFalta_EstadoComDivergencia` | divergência |
| `Remessa_Receber_ComAMais_Permitido` | divergência |
| `Remessa_ReceberDuasVezes_Conflito` | idempotência |
| `Remessa_CorrigirRececao_CancelaMovimentos` | correção |
| `Remessa_CorrigirRececao_SemMotivo_Erro` | validação |
| `Remessa_Cancelar_EmTransito_SemMovimentos` | cancelamento |
| `Remessa_Cancelar_Recebida_Erro` | validação |
| `Remessa_Divergencia_ResolverSemNota_Erro` | validação |
| `Remessa_Rececao_EntraNoFechoDoMes` | integração com fase 1 |
| `Remessa_Sugestoes_DevolvePedidosEnviados` | conveniência |

## 10. Migration

Nome sugerido: `Fase2_Remessas`.

- Criar `Remessas` e `RemessasItens`.
- Adicionar `Movimento.RemessaId` (nullable, FK `SetNull`).
- Índices: `UNIQUE (Remessas.Numero)`, `(Movimentos.RemessaId)`, `UNIQUE (RemessaId, PublicacaoId)`.

`BackupService`: exportar/importar remessas e linhas; validar FKs de `PublicacaoId` e `RemessaId`; atualizar contagens.

## 11. Critérios de aceitação

- [ ] Consigo registar uma nota de envio completa em menos de 3 minutos.
- [ ] Marcar como recebida cria entradas e o fecho do mês reflete o `Recebido`.
- [ ] Itens de grupo de testemunho/especiais não aparecem no stock.
- [ ] Consigo ver e resolver divergências.
- [ ] Consigo corrigir uma receção sem perder o rasto.
- [ ] Não é possível receber a mesma remessa duas vezes.
- [ ] Testes e build verdes.

## 12. Checklist de implementação

- [ ] Modelos `Remessa`, `RemessaItem`, enums
- [ ] `RemessaService` (CRUD, receber, corrigir, cancelar, divergências)
- [ ] `RemessaController` + DTOs
- [ ] Geração de `Movimento` com `RemessaId` e `Origem = Remessa`
- [ ] Regras de exclusão (grupo/especial/equipamento)
- [ ] `MovimentoResponse` com `remessaId`
- [ ] Serviço Angular `remessa.service.ts`
- [ ] Componentes `remessas-list`, `remessa-form`, `remessa-detail`, `divergencias-list`
- [ ] Rotas + sidebar
- [ ] `BackupService`
- [ ] Migration + testes
