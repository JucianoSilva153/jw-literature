# Fase 4 — Painel de rotina

> **Estado:** implementado em 2026-12-10.
>
> **Notas de implementação:** o agregador `GET /api/Painel` usa `DateTime.UtcNow` para os prazos (sem configuração de fuso nesta versão). O bloco de fechos é sempre devolvido; os restantes são omitidos quando vazios. Cada bloco devolve até 5 itens, mas `contagem` reflete o total. O dashboard mostra a faixa “Rotina de hoje” acima dos KPIs, com chips de resumo e cards por bloco.
> **Depende de:** fases 1, 2 e 3.

## 1. Objetivo

Transformar o dashboard num **checklist operacional** que responde, de manhã, a quatro perguntas:

1. O que tenho de fechar até dia 10?
2. O que está a caminho e ainda não recebi?
3. O que está pendente ou divergente?
4. O que está a acumular ou em rutura?

O dashboard atual (KPIs de stock e últimas saídas) mantém-se, mas passa a ter uma faixa de **rotina** no topo, com prioridade e links diretos.

## 2. Resultado esperado

- Uma única chamada `GET /api/Painel` devolve todos os blocos.
- Cada bloco tem severidade, contagem, itens de topo e link para a ação.
- A ordem é determinística: crítico → alerta → informação.
- O ecrã funciona em telemóvel (o servo pode consultar fora de casa).

## 3. Blocos do painel

| # | Bloco | Severidade máxima | Ação |
|---|---|---|---|
| 1 | Fechos mensais | crítica | Abrir fecho |
| 2 | Remessas em trânsito | alerta | Abrir remessa |
| 3 | Divergências abertas | crítica | Resolver |
| 4 | Pedidos pendentes | alerta | Abrir pedido |
| 5 | Recorrências devidas | alerta | Gerar pedido |
| 6 | Stock em rutura | crítica | Ver stock |
| 7 | Excesso de stock (> alvo) | alerta | Ver stock / sugerir |
| 8 | Sugestões de pedido | info | Novo pedido |

## 4. Regras de cada bloco

### 4.1 Fechos mensais

Janela: os **dois períodos relevantes**.

```text
hoje = DateTime.UtcNow.Date
periodoDevido = mês anterior a hoje          // ex.: em novembro → outubro
prazoDevido   = dia 10 do mês de hoje        // ex.: 10/nov
periodoAtual  = mês de hoje
```

Para cada idioma coordenado (`Coordenado = true`):

- Se `periodoDevido` não tem fecho `Enviado`:
  - `diasAtePrazo = prazoDevido − hoje`;
  - severidade:
    - `< 0` → `Critico` (“Atrasado X dias”);
    - `<= 3` → `Alerta` (“Faltam X dias”);
    - caso contrário → `Info`.
- Se tem fecho `EmPreparacao`/`Pronto` → `Alerta` (“Fecho de outubro por enviar”).
- Se `Enviado` → `Ok`.
- Mostrar também o `periodoAtual` em `Info` (“Fecho de novembro pode ser iniciado”).

Item do bloco:

```json
{
  "idioma": "Português (Portugal)",
  "periodo": "2026-10",
  "estado": "EmPreparacao",
  "prazo": "2026-11-10",
  "diasAtePrazo": 2,
  "severidade": "Alerta",
  "fechoId": "..."
}
```

### 4.2 Remessas em trânsito

- `Estado == EmTransito`.
- `diasEmTransito = hoje − DataEnvio` (se `DataEnvio` nula, usar `DataCriacao`).
- Severidade: `> 15 dias` → `Alerta`; `> 30` → `Critico`; caso contrário `Info`.
- Item: número, data de envio, dias, nº de linhas, total enviado.

### 4.3 Divergências abertas

- `RemessaItem.Divergencia != Nenhuma && !Resolvida`.
- Severidade:
  - `Falta`/`Danificado` com `> 7 dias` → `Critico`;
  - restantes → `Alerta`.
- Item: remessa, item, tipo, enviada vs. recebida, dias em aberto.
- Incluir texto fixo: *“Contactar o Departamento de Expedição.”*

### 4.4 Pedidos pendentes

- `Pedido.Estado in { Registado, EnviadoJW, RecebidoParcial }` e `CanceladoEm == null`.
- Severidade:
  - `EnviadoJW` com `> 30 dias` desde `DataEnvioJW` → `Alerta`;
  - `Registado` com `> 7 dias` → `Info` (“ainda não enviado no JW Hub”);
  - restantes → `Info`.
- Item: data, item, quantidade, estado, idioma, dias.

### 4.5 Recorrências devidas

- `PedidoRecorrente.Ativo && ProximoPedido != null && ProximoPedido <= hoje`.
- Severidade: `> 7 dias de atraso` → `Alerta`; restantes → `Info`.
- Item: item, idioma, formato, quantidade, próximo pedido.
- Ação: `Gerar pedido`.

### 4.6 Stock em rutura

- `LocalArmazenamento` de stock, `EhPedidoEspecial == false`, `StockAtual <= 0`.
- Severidade `Critico`.
- Item: item, idioma, stock, média mensal, sugestão.

### 4.7 Excesso de stock

- `StockAtual > 0`, `mediaMensal > 0`, `cobertura = stockAtual / mediaMensal > AlvoMeses`.
- Severidade `Alerta`.
- Item: item, cobertura (meses), stock, alvo, sugestão de redução de pedido.
- Ordenar por cobertura decrescente.

### 4.8 Sugestões de pedido

- `Sugestao > 0` e stock não crítico (para não duplicar com 4.6).
- Severidade `Info`.
- Item: item, stock, média, sugestão.
- Ação: `Novo pedido` com quantidade pré-preenchida.

## 5. API

### `GET /api/Painel`

Resposta:

```json
{
  "geradoEm": "2026-11-08T09:00:00Z",
  "resumo": {
    "criticos": 4,
    "alertas": 6,
    "informacoes": 9,
    "ok": 1
  },
  "blocos": [
    {
      "chave": "fechos",
      "titulo": "Fechos mensais",
      "severidade": "Critico",
      "contagem": 1,
      "link": "/fechos",
      "itens": [ { "...": "..." } ]
    }
  ]
}
```

Regras:

- Máximo de **5 itens** por bloco (`top`), com `contagem` total.
- `severidade` do bloco = a mais grave dos itens.
- Blocos vazios não são devolvidos, exceto `fechos` (para mostrar “tudo em ordem”).
- `resumo` conta blocos, não itens.

### 5.1 Implementação

`PainelService` compõe os dados a partir dos serviços existentes (`FechoMensalService`, `RemessaService`, `PedidoService`, `PedidoRecorrenteService`, `StockService`). Não duplicar queries: cada serviço expõe um método de leitura específico.

```csharp
public interface IPainelFonte<out T>
{
    string Chave { get; }
    Task<BlocoPainel> ObterAsync();
}
```

> Alternativa simples: um único `PainelService` com `Task.WhenAll` das consultas. Preferir esta opção nesta fase; a interface fica para quando houver mais blocos.

## 6. UI

### 6.1 Estrutura do dashboard

```
┌──────────────────────────────────────────────────────────────┐
│ Rotina de hoje (faixa de alertas)                            │
│ [Fechos: 1 crítico] [Divergências: 2] [Remessas: 3] ...      │
├──────────────────────────────────────────────────────────────┤
│ KPIs atuais (publicações, stock baixo, excesso, pedidos)     │
├──────────────────────────────────────────────────────────────┤
│ Blocos detalhados (cards)                                    │
│  • Fechos mensais        → lista com prazo                   │
│  • Remessas em trânsito  → lista                              │
│  • Divergências abertas  → lista                              │
│  • Pedidos pendentes     → lista                              │
│  • Recorrências devidas  → lista + gerar                      │
│  • Stock em rutura       → top 5                              │
│  • Excesso de stock      → top 5                              │
│  • Sugestões             → top 5 + botão pedir                │
├──────────────────────────────────────────────────────────────┤
│ Tabela "Publicações que precisam de atenção" (atual)          │
│ Últimas saídas (atual)                                        │
│ Ações rápidas (atual)                                         │
└──────────────────────────────────────────────────────────────┘
```

### 6.2 Comportamento

- Faixa superior: chips clicáveis que fazem scroll até ao bloco.
- Cards colapsáveis; estado guardado em `localStorage`.
- Bloco `Ok` mostra ícone verde e texto “Sem ações pendentes”.
- Cada item tem link direto para a ação (fecho, remessa, pedido, stock).
- Estados de carregamento com `LoadingSpinnerComponent`; erro com `NotificationService` e bloco de retry.
- Atualização manual (`Recarregar`) e auto-refresh a cada 5 minutos (opcional).

### 6.3 Responsividade

- Chips com scroll horizontal em ecrãs pequenos.
- Cards em coluna única abaixo de `md`.
- Tabelas viram listas compactas (sem scroll horizontal).

## 7. Casos-limite

| Caso | Comportamento |
|---|---|
| Sem fechos nenhuns | bloco `fechos` mostra `Critico` para o período devido |
| Idioma sem fecho e sem itens | bloco mostra `Info` (“sem itens”) |
| Remessa sem `DataEnvio` | usa `DataCriacao` para dias |
| Pedido sem datas | não gera alerta de atraso |
| Muitos itens | top 5 + contagem; link para lista completa |
| Stock negativo | tratado como rutura |
| Item sem média | não entra em excesso nem sugestão |
| Bloco com erro de consulta | bloco isolado falha; restante painel continua |
| Fuso horário | prazos calculados em `Europe/Lisbon` para exibição; BD em UTC |

> **Fuso horário:** o prazo “dia 10” é uma data civil. Guardar `DataEnvio` como data; calcular `diasAtePrazo` com base na data local do utilizador (Angola/Brasil/Portugal). Usar `TimeZoneInfo` configurável (`App__TimeZone`, default `Europe/Lisbon`).

## 8. Testes

| Teste | Cenário |
|---|---|
| `Painel_FechoDevido_Atrasado_Critico` | prazo |
| `Painel_FechoDevido_AFaltar3Dias_Alerta` | prazo |
| `Painel_FechoEnviado_Ok` | estado |
| `Painel_RemessaEmTransitoHa20Dias_Alerta` | atraso |
| `Painel_DivergenciaAberta_Critico` | divergência |
| `Painel_PedidoRegistadoHa10Dias_Info` | pedido |
| `Painel_RecorrenteDevida_Aparece` | recorrência |
| `Painel_StockZero_Critico` | stock |
| `Painel_Excesso_OrdenaPorCobertura` | ordenação |
| `Painel_Sugestao_NaoDuplicaRutura` | deduplicação |
| `Painel_SemDados_NaoFalha` | vazio |
| `Painel_Resumo_ContaBlocos` | agregação |
| `Painel_LimitaTop5` | paginação |

## 9. API/UI checklist técnico

- [ ] `PainelService` + `PainelController`
- [ ] DTOs `BlocoPainel`, `ItemPainel`, `ResumoPainel`
- [ ] `TimeZoneInfo` configurável
- [ ] `PainelServiceTests`
- [ ] Dashboard refactor para consumir `/api/Painel`
- [ ] Componentes de bloco reutilizáveis (`painel-bloco.component.ts`)
- [ ] Chips de resumo + scroll
- [ ] Links de ação
- [ ] Estados de erro por bloco

## 10. Critérios de aceitação

- [ ] Abro a app e sei, em menos de 10 segundos, o que tenho de fazer hoje.
- [ ] O bloco de fechos mostra o período devido, o prazo e os dias restantes.
- [ ] Cada alerta leva-me diretamente à ação.
- [ ] Um bloco com erro não derruba o resto do painel.
- [ ] Funciona em telemóvel.
- [ ] Testes e build verdes.

## 11. Notas de design

- Não introduzir gráficos novos nesta fase; o donut e os KPIs atuais chegam.
- Preferir linguagem de ação (“Enviar fecho de outubro”) a linguagem de sistema (“Estado: EmPreparacao”).
- Cores: crítico = `error`, alerta = `amber`, info = `primary`, ok = `green`.
- Evitar mais de 6 chips no topo; agrupar por tema se necessário.
