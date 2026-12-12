# Fase 7 — Balcão e depósito

> **Estado:** implementado em 2026-12-11.
>
> **Decisões:** contar sempre **balcão** e **depósito**; no dia a dia só existe **depósito → balcão**; “Uso Geral” deixa de ser um tipo de movimento (o balcão é a área de uso geral); o split aparece **só no ecrã** (stock, relatório mensal e fecho), nunca no S-28.

## 1. Modelo de operação

O fluxo real do servo de publicações:

1. Recebe 100 unidades → `Entrada` (ou remessa). Total 100 · balcão 0 · depósito 100.
2. Passa 30 para o balcão → **Transferir para balcão** (`Transferencia`, origem Depósito). Total 100 · balcão 30 · depósito 70.
3. Dá 20 a publicadores a partir do balcão → `Saída a publicador`, origem **Balcão**. Total 80 · balcão 10 · depósito 70.
4. Uma congregação leva 5 do balcão → `Cedência`, origem **Balcão**. Total 75 · balcão 5 · depósito 70.
5. No fim do mês conta balcão e depósito. A app compara com o sistema e corrige.

## 2. Semântica dos movimentos

| Tipo | Efeito no total | Efeito no balcão |
|---|---|---|
| `Entrada` | `+ Quantidade` | — |
| `Devolucao` | `+ Quantidade` | `+ Quantidade` se `Origem = Balcao` |
| `Ajuste` | `+ Quantidade` (pode ser negativo) | — |
| `SaidaPublicador` | `− Quantidade` | `− Quantidade` se `Origem = Balcao` |
| `Cedencia` | `− Quantidade` | `− Quantidade` se `Origem = Balcao` |
| `Transferencia` | `0` | `+ Quantidade` se `Origem = Deposito`; `− Quantidade` se `Origem = Balcao` |
| `SaidaUsoGeral` (legado) | `0` | `+ Quantidade` (depósito → balcão) |

`saldoDeposito = stockTotal − saldoBalcao`.

## 3. Contagem física por local

`ContagemFisica` passa a guardar:

| Campo | Significado |
|---|---|
| `QuantidadeBalcao` | contado no balcão |
| `QuantidadeDeposito` | contado no depósito |
| `QuantidadeContada` | soma dos dois |
| `SaldoBalcaoCalculado` | saldo de balcão no momento |
| `SaldoDepositoCalculado` | saldo de depósito no momento |
| `Diferenca` | contado total − sistema total |
| `DiferencaBalcao` | contado balcão − sistema balcão |
| `DiferencaDeposito` | contado depósito − sistema depósito |

### Algoritmo de correção

1. Calcula o total, balcão e depósito do sistema na data.
2. Cria um **Ajuste** com a diferença total (se existir).
3. Cria uma **Transferência** de correção do split (se existir):
   - diferença de balcão positiva → depósito → balcão;
   - diferença de balcão negativa → balcão → depósito.

O ajuste cai no depósito; a transferência apenas move a repartição. O resultado final é sempre:

```text
total final   = contado total
balcão final  = contado balcão
depósito final = contado total − contado balcão = contado depósito
```

### Exemplo

Sistema: total 90 · balcão 20 · depósito 70.
Contagem: balcão 18 · depósito 70 · total 88.

- Ajuste: −2 (total 88).
- Transferência: balcão → depósito 2.
- Final: total 88 · balcão 18 · depósito 70.

## 4. API e UI

- **Movimentos**: nova ação **“Transferir para balcão”**; `Saída a publicador` e `Cedência` passam a pedir **origem** (Depósito/Balcão). `Uso Geral` sai do menu (movimentos antigos continuam a ser lidos como transferência para balcão).
- **Stock**: colunas **Balcão** e **Depósito**.
- **Relatório mensal**: colunas e CSV com **Balcão** e **Depósito**.
- **Fecho**: colunas e totais com **Balcão** e **Depósito** (snapshot `SaldoBalcao` no item). **S-28 inalterado.**
- **Contagem física**: dois inputs (balcão/depósito), totais e diferenças por local no histórico.
- **Validações**: não é possível transferir mais do que existe no depósito; não é possível dar/ceder mais do que existe no balcão quando a origem é Balcão.

## 5. Migration

`Fase7_BalcaoDeposito`:

- `ContagensFisicas`: novos campos de balcão/depósito e diferenças.
- `FechosMensaisItens`: `SaldoBalcao`.
- Backfill de contagens antigas: tudo no depósito (`QuantidadeDeposito = QuantidadeContada`), pois o modelo antigo só tinha total.

## 6. Testes

- `StockCalculator`: transferência nos dois sentidos, cedência do balcão, devolução no balcão.
- `MovimentoService`: validação de saldo de origem e transferência.
- `ContagemFisicaService`: correção de split com falta e excesso no balcão; compatibilidade com contagem só total.
- `FechoMensalService`: snapshot do split.
- Frontend: build das páginas de stock, relatório, fecho, contagem e novo movimento.

## 7. Critérios de aceitação

- [ ] Receber 100, transferir 30 e dar 10 pelo balcão deixa total 90, balcão 20, depósito 70.
- [ ] Contar 18 no balcão e 70 no depósito deixa total 88, balcão 18, depósito 70.
- [ ] Contar 40 no balcão e 70 no depósito (sistema 30/70) deixa total 110, balcão 40, depósito 70.
- [ ] O fecho mostra o split; o S-28 continua só com o total.
- [ ] Não é possível transferir mais do que o depósito tem.
- [ ] Movimentos antigos de “Uso Geral” continuam a contabilizar como transferência para balcão.
