# Fase 1 — Fecho mensal e S-28

> **Estado:** implementado em 2026-11-28.
>
> **Notas de implementação:** o recálculo é explícito (botão “Recalcular”), não automático ao abrir; cancelar um fecho em preparação/pronto elimina o rascunho (só `Enviado` exige reabrir); a impressão S-28 é uma rota fora do layout principal (`/fechos/:id/imprimir`).
> **Depende de:** fase 0.
> **É pré-requisito de:** fases 2, 3, 4 e 5.

## 1. Objetivo

Transformar o fecho mensal (obrigação até ao **dia 10** do mês seguinte, por cada idioma coordenado) num processo assistido dentro da app: valores calculados automaticamente, stock atual confirmado, divergências visíveis, histórico de 15 meses e impressão do **S-28**.

## 2. Resultado esperado

- Um clique cria o fecho do mês para cada idioma (3 fechos independentes).
- O utilizador vê, por item: stock anterior, recebido, stock atual, saídas registadas, saídas oficiais e divergência.
- Consegue marcar itens como concluídos, marcar o fecho como pronto, registar o envio no JW Hub e reabrir se necessário.
- Consegue imprimir o S-28 do mês/idioma.
- O dashboard passa a mostrar o estado dos 3 fechos e os dias até ao dia 10.

## 3. Fluxo do utilizador

```
Menu "Fechos"
   └─ Grelha: mês × idioma (estado, totais, prazo)
        └─ Abrir/criar fecho do mês e idioma
             ├─ 1. Rever valores calculados
             ├─ 2. Confirmar Stock Atual (ou usar contagem física)
             ├─ 3. Resolver divergências (saídas não registadas)
             ├─ 4. Marcar itens concluídos
             ├─ 5. Marcar PRONTO
             ├─ 6. Enviar no JW Hub → registar data → ENVIADO
             └─ 7. Imprimir S-28
```

## 4. Modelo de dados

### 4.1 `FechoMensal`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `Ano` | `int` | 2000–2100 |
| `Mes` | `int` | 1–12 |
| `IdiomaId` | `Guid` | FK `Idioma` |
| `Estado` | `EstadoFecho` | `EmPreparacao` / `Pronto` / `Enviado` / `Cancelado` |
| `DataCriacao` | `DateTime` | UTC |
| `DataPronto` | `DateTime?` | UTC |
| `DataEnvio` | `DateTime?` | data indicada pelo utilizador |
| `Observacoes` | `string?` (1000) | |
| `CriadoPor` | `string?` (50) | username |
| `CanceladoEm` | `DateTime?` | |
| `CanceladoMotivo` | `string?` (500) | |

Restrições:

- `UNIQUE (Ano, Mes, IdiomaId)` — no máximo um fecho por mês/idioma.
- `Idioma` tem de ser `Coordenado = true`.

### 4.2 `FechoMensalItem`

| Campo | Tipo | Notas |
|---|---|---|
| `Id` | `Guid` | PK |
| `FechoMensalId` | `Guid` | FK, `Cascade` |
| `PublicacaoId` | `Guid` | FK |
| `StockAnterior` | `int` | calculado |
| `Recebido` | `int` | calculado |
| `Ajustes` | `int` | calculado (pode ser negativo) |
| `StockAtual` | `int` | **editável**; default calculado |
| `SaidasRegistadas` | `int` | calculado |
| `SaidasOficiais` | `int` | `StockAnterior + Recebido + Ajustes − StockAtual` |
| `Divergencia` | `int` | `SaidasOficiais − SaidasRegistadas` |
| `Concluido` | `bool` | marcado pelo utilizador |
| `Observacoes` | `string?` (500) | |

Restrições:

- `UNIQUE (FechoMensalId, PublicacaoId)`.
- `StockAtual >= 0` (stock negativo é permitido no cálculo, mas não como valor confirmado; se acontecer, mostrar aviso e exigir correção).
- `Concluido = true` só permitido se `Divergencia == 0` **ou** se existir observação.

### 4.3 Enums

```csharp
public enum EstadoFecho
{
    EmPreparacao = 0,
    Pronto = 1,
    Enviado = 2,
    Cancelado = 3
}
```

## 5. Cálculos

### 5.1 Que itens entram no fecho

Incluir publicações que cumpram **todas**:

1. `IdiomaId == fecho.IdiomaId`
2. `LocalArmazenamento` em `{ EstoqueCongregacao, EstoqueCompartilhado }`
3. `EhPedidoEspecial == false`
4. `Ativo == true` **ou** `StockAtual != 0` **ou** teve movimento no mês

Excluir explicitamente:

- `LocalArmazenamento == GrupoTestemunho` (regra 4 do S-56)
- `LocalArmazenamento == Equipamento` (fora de âmbito)
- `EhPedidoEspecial == true` (regra 5 do S-56)

### 5.2 Valores por item

```text
inicio = new DateTime(ano, mes, 1)
fim    = inicio.AddMonths(1)

stockAnterior     = stock calculado até `inicio` (movimentos com Data < inicio)
recebido          = soma de Entrada no intervalo [inicio, fim)
ajustes           = soma de Ajuste no intervalo
saidasRegistadas  = soma de SaidaPublicador + Cedencia + Devolucao? no intervalo
                    (Devolucao é entrada de stock e já entra em `recebido`)
stockAtualDefault = stockAnterior + recebido + ajustes − saidasRegistadas
saidasOficiais    = stockAnterior + recebido + ajustes − stockAtual
divergencia       = saidasOficiais − saidasRegistadas
```

> **Nota sobre a fórmula oficial:** o S-56 define `saídas = estoque anterior + recebido − estoque atual`. A app acrescenta `ajustes` para reconciliar contagens físicas, que o formulário em papel não prevê. A coluna de ajustes é mostrada à parte no ecrã e no S-28.

### 5.3 Stock anterior quando não há fecho anterior

1. Procurar o último `FechoMensal` do mesmo idioma com `Estado == Enviado` e mês anterior.
2. Se existir, usar o `StockAtual` confirmado desse fecho.
3. Se não existir, calcular pelos movimentos até ao início do mês.
4. Mostrar aviso: *“Sem fecho anterior confirmado — stock anterior calculado por movimentos.”*

### 5.4 Ajustes e contagem física

- Uma contagem física dentro do mês gera `Movimento` do tipo `Ajuste` com `Origem = Contagem`.
- Esse ajuste entra na coluna `Ajustes` do fecho.
- Se a contagem for feita no próprio dia do fecho e o utilizador confirmar `StockAtual = QuantidadeContada`, a divergência deve ser `0` (o ajuste já compensa).

### 5.5 Média mensal e sugestão

- `mediaMensal` = média das `SaidasOficiais` dos últimos 3 fechos `Enviado` do idioma.
- Se houver menos de 3, dividir pelo número disponível.
- `Sugestao = max(0, ceil(mediaMensal × AlvoMeses) − StockAtual)`.
- Mostrada no fecho e, mais tarde, no formulário de pedido (fase 3).

## 6. Estados e transições

| De | Para | Ação | Regras |
|---|---|---|---|
| — | `EmPreparacao` | criar | idempotente: se já existe, devolve o existente |
| `EmPreparacao` | `EmPreparacao` | recalcular | atualiza valores calculados, preserva `StockAtual` editado |
| `EmPreparacao` | `Pronto` | marcar pronto | exige todos os itens `Concluido`; grava snapshot |
| `Pronto` | `EmPreparacao` | reabrir | permitido; limpa `DataPronto` |
| `Pronto` | `Enviado` | registar envio | exige `DataEnvio` |
| `Enviado` | `EmPreparacao` | reabrir | exige motivo; mantém registo do envio anterior em observações |
| `EmPreparacao`/`Pronto` | `Cancelado` | cancelar | exige motivo |
| `Enviado` | — | — | não pode ser cancelado |

### Snapshot

- Enquanto `EmPreparacao`, `StockAnterior`, `Recebido`, `Ajustes` e `SaidasRegistadas` são recalculados a cada leitura/refresh.
- Ao marcar `Pronto`, os valores são persistidos e **congelados**.
- Depois de `Enviado`, o fecho é **imutável**; alterações posteriores de movimentos não o afetam.

## 7. API

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/Fechos?ano=&mes=&idiomaId=` | lista/grelha de fechos |
| `GET` | `/api/Fechos/{id}` | detalhe com itens |
| `POST` | `/api/Fechos` | cria (idempotente) `{ ano, mes, idiomaId }` |
| `POST` | `/api/Fechos/{id}/recalcular` | atualiza valores calculados |
| `PUT` | `/api/Fechos/{id}/itens/{itemId}` | `{ stockAtual, concluido, observacoes }` |
| `PUT` | `/api/Fechos/{id}/itens` | atualização em lote (contagem física) |
| `POST` | `/api/Fechos/{id}/pronto` | valida e congela |
| `POST` | `/api/Fechos/{id}/enviar` | `{ dataEnvio }` |
| `POST` | `/api/Fechos/{id}/reabrir` | `{ motivo }` |
| `POST` | `/api/Fechos/{id}/cancelar` | `{ motivo }` |
| `GET` | `/api/Fechos/{id}/s28` | DTO de impressão |

### 7.1 DTO de detalhe

```json
{
  "id": "...",
  "ano": 2026,
  "mes": 10,
  "idiomaId": "...",
  "idiomaNome": "Português (Portugal)",
  "estado": "EmPreparacao",
  "dataCriacao": "2026-11-01T10:00:00Z",
  "dataPronto": null,
  "dataEnvio": null,
  "prazo": "2026-11-10",
  "diasAtePrazo": 2,
  "totais": {
    "stockAnterior": 1200,
    "recebido": 300,
    "ajustes": -4,
    "stockAtual": 1180,
    "saidasRegistadas": 316,
    "saidasOficiais": 316,
    "divergencia": 0
  },
  "itens": [
    {
      "id": "...",
      "publicacaoId": "...",
      "publicacaoNome": "A Sentinela (estudo) — outubro",
      "codigo": "w26.10",
      "simbolo": "w26.10",
      "categoria": "Revistas",
      "formato": "Regular",
      "stockAnterior": 120,
      "recebido": 30,
      "ajustes": 0,
      "stockAtual": 118,
      "saidasRegistadas": 32,
      "saidasOficiais": 32,
      "divergencia": 0,
      "concluido": true,
      "observacoes": null,
      "mediaMensal": 28.3,
      "sugestao": 0
    }
  ]
}
```

## 8. UI

### 8.1 Rotas

```ts
{ path: 'fechos', loadComponent: ... },
{ path: 'fechos/:id', loadComponent: ... },
{ path: 'fechos/:id/imprimir', loadComponent: ... },
```

Entrada no sidebar: **“Fechos”** (ícone `event_available`), entre “Relatório Mensal” e “Categorias”.

### 8.2 Ecrã `/fechos` — grelha

- Seletor de ano (default: ano atual) e mês (default: mês anterior).
- Cartões por idioma:
  - nome do idioma;
  - estado com badge (`Em preparação` neutro, `Pronto` azul, `Enviado` verde, `Cancelado` vermelho);
  - totais: itens, stock total, divergência total;
  - alerta de prazo: `Faltam X dias`, `Vence hoje`, `Atrasado Y dias`;
  - botão **Abrir** / **Criar fecho**.
- Resumo no topo: `0/3 fechos prontos`, `0/3 enviados`.

### 8.3 Ecrã `/fechos/:id` — detalhe

Topo:

- idioma, mês/ano, estado, prazo.
- botões: `Recalcular`, `Marcar pronto`, `Registar envio`, `Reabrir`, `Imprimir S-28`.

Corpo:

- Barra de progresso: `X de Y itens concluídos`.
- Tabela por item, agrupada por categoria:
  - colunas: item, stock anterior, recebido, ajustes, stock atual (input), saídas registadas, saídas oficiais, divergência, concluído (checkbox);
  - linha destacada quando `Divergencia != 0`;
  - tooltip/linha expansível com média mensal e sugestão.
- Ações em lote:
  - `Concluir todos sem divergência`;
  - `Copiar stock atual de uma contagem física` (escolher contagem do mês).
- Rodapé fixo com totais e botão `Guardar`.
- Auto-save por linha (debounce 500 ms) ou botão explícito `Guardar` — decidir na implementação; recomendação: botão explícito para evitar gravações parciais.

### 8.4 Ecrã `/fechos/:id/imprimir` — S-28

Página dedicada com `@media print`:

```
┌─────────────────────────────────────────────────────────────┐
│ MOVIMENTO MENSAL DE PUBLICAÇÕES (S-28)                      │
│ Congregação: ______________   Idioma: Português (Portugal)  │
│ Mês/Ano: outubro/2026         Data de emissão: 08/11/2026   │
├─────────────────────────────────────────────────────────────┤
│ Categoria | Publicação | Est. anterior | Recebido | Est. atual | Movimento │
│ ...                                                         │
├─────────────────────────────────────────────────────────────┤
│ TOTAIS                                                      │
└─────────────────────────────────────────────────────────────┘
Assinaturas: Servo de publicações ______  Superintendente de serviço ______
```

Regras:

- Agrupar por `Categoria`; ordenar por nome.
- `Movimento` = `SaidasOficiais`.
- Rodapé com totais e espaço para assinaturas.
- Botão `Imprimir` chama `window.print()`; a rota normal não mostra botões no papel.
- Não gerar PDF no servidor nesta fase.

## 9. Casos-limite

| Caso | Comportamento |
|---|---|
| Fecho já existe | `POST` devolve `200` com o existente (idempotente) |
| Mês anterior não enviado | aviso; stock anterior calculado por movimentos |
| Item criado a meio do mês | entra se tiver movimento ou stock |
| Item desativado com stock | entra no fecho |
| Item especial | nunca entra |
| Item de grupo de testemunho | nunca entra |
| Stock negativo | `StockAtual` não aceita negativo; mostrar aviso e exigir correção |
| Divergência não zero | item só pode ser concluído com observação |
| Fecho `Enviado` | leitura apenas; alterações exigem `Reabrir` com motivo |
| Movimento cancelado no mês | ignorado nos cálculos |
| Dois idiomas com o mesmo item | cada fecho filtra pelo `IdiomaId` do item |
| Contagem física no mês | ajuste entra na coluna `Ajustes` |
| Fecho vazio | permitir, mas avisar “sem itens para este idioma” |

## 10. Testes

| Teste | Cenário |
|---|---|
| `FechoMensal_Criar_ComIdiomaCoordenado_CriaItens` | normal |
| `FechoMensal_CriarDuplicado_DevolveExistente` | idempotência |
| `FechoMensal_ItemEspecial_NaoEntra` | exclusão |
| `FechoMensal_GrupoTestemunho_NaoEntra` | exclusão |
| `FechoMensal_ItemInativoComStock_Entra` | inclusão |
| `FechoMensal_StockAnterior_UsaFechoAnteriorEnviado` | regra |
| `FechoMensal_StockAnterior_SemFecho_CalculaMovimentos` | fallback |
| `FechoMensal_FormulaOficial_ComAjustes` | cálculo |
| `FechoMensal_Divergencia_PositivaENegativa` | cálculo |
| `FechoMensal_MarcarPronto_ComItemPendente_Erro` | validação |
| `FechoMensal_MarcarPronto_CongelaValores` | snapshot |
| `FechoMensal_EnviarSemData_Erro` | validação |
| `FechoMensal_ReabrirEnviado_SemMotivo_Erro` | validação |
| `FechoMensal_Enviado_NaoMudaComMovimentoPosterior` | imutabilidade |
| `FechoMensal_MediaMensal_UsaUltimos3Fechos` | sugestão |
| `FechoMensal_S28_AgrupaPorCategoria` | impressão (DTO) |

## 11. Migration

Nome sugerido: `Fase1_FechoMensal`.

- Criar `FechosMensais` e `FechosMensaisItens`.
- `UNIQUE (Ano, Mes, IdiomaId)` e `UNIQUE (FechoMensalId, PublicacaoId)`.
- Índices: `(IdiomaId, Ano, Mes)`, `(FechoMensalId)`.

Nenhum dado histórico é migrado: fechos começam no primeiro mês usado. O relatório mensal antigo (`/relatorio-mensal`) permanece disponível como **legado** durante a fase 1 e é removido/redirecionado na fase 2.

## 12. Ecrã legado

- `/relatorio-mensal` continua a funcionar.
- Adicionar aviso: *“Este relatório foi substituído por Fechos. Será removido numa próxima versão.”*
- Não apagar código nem dados nesta fase.

## 13. Critérios de aceitação

- [ ] Consigo criar os 3 fechos de um mês em menos de 1 minuto.
- [ ] Os valores batem com o cálculo manual do S-56 (stock anterior + recebido − stock atual).
- [ ] Consigo marcar pronto apenas com todos os itens concluídos.
- [ ] Consigo reabrir um fecho `Pronto` sem perder valores.
- [ ] Consigo registar o envio e o fecho fica imutável.
- [ ] O S-28 imprime uma página legível por idioma, agrupada por categoria.
- [ ] O dashboard mostra os 3 fechos e os dias até ao dia 10.
- [ ] Nenhum item especial ou de grupo de testemunho aparece.
- [ ] Testes e build verdes.

## 14. Checklist de implementação

- [ ] Modelos `FechoMensal`, `FechoMensalItem`, enum `EstadoFecho`
- [ ] `FechoMensalService` (criar, recalcular, editar item, pronto, enviar, reabrir, cancelar)
- [ ] `FechoMensalController` + DTOs
- [ ] Regras de inclusão/exclusão de itens
- [ ] Snapshot ao marcar pronto
- [ ] Cálculo com `StockCalculator` (fase 0)
- [ ] Serviço Angular `fecho.service.ts`
- [ ] Componentes `fechos-list`, `fecho-detail`, `fecho-print`
- [ ] Rotas + sidebar + dashboard
- [ ] Estilos de impressão
- [ ] `BackupService` (export/import/validação/contagens dos fechos)
- [ ] Migration + testes
- [ ] Aviso no relatório legado
