using JwLiterature.Api.Dtos;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Services;

public class PainelService
{
    private static readonly string[] Meses =
    {
        "janeiro", "fevereiro", "março", "abril", "maio", "junho",
        "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"
    };

    private readonly FechoMensalService _fechos;
    private readonly RemessaService _remessas;
    private readonly PedidoService _pedidos;
    private readonly PedidoRecorrenteService _recorrentes;
    private readonly StockService _stock;
    private readonly IdiomaService _idiomas;

    public PainelService(
        FechoMensalService fechos,
        RemessaService remessas,
        PedidoService pedidos,
        PedidoRecorrenteService recorrentes,
        StockService stock,
        IdiomaService idiomas)
    {
        _fechos = fechos;
        _remessas = remessas;
        _pedidos = pedidos;
        _recorrentes = recorrentes;
        _stock = stock;
        _idiomas = idiomas;
    }

    public async Task<PainelResponse> GetAsync()
    {
        var hoje = DateTime.UtcNow.Date;
        var blocos = new List<PainelBloco>();

        await SafeAsync(blocos, "fechos", "Fechos mensais", () => AddFechosAsync(blocos, hoje));
        await SafeAsync(blocos, "remessas", "Remessas em trânsito", () => AddRemessasAsync(blocos));
        await SafeAsync(blocos, "divergencias", "Divergências abertas", () => AddDivergenciasAsync(blocos));
        await SafeAsync(blocos, "pedidos", "Pedidos pendentes", () => AddPedidosAsync(blocos, hoje));
        await SafeAsync(blocos, "recorrentes", "Recorrências a gerar", () => AddRecorrentesAsync(blocos, hoje));
        await SafeAsync(blocos, "stock-rutura", "Stock em rutura", () => AddStockAsync(blocos));
        await SafeAsync(blocos, "sugestoes", "Sugestões de pedido", () => AddSugestoesAsync(blocos));

        var ordenados = blocos
            .OrderByDescending(b => b.Severidade)
            .ThenBy(b => Ordem(b.Chave))
            .ToList();

        return new PainelResponse
        {
            GeradoEm = DateTime.UtcNow,
            Resumo = new PainelResumo
            {
                Criticos = ordenados.Count(b => b.Severidade == SeveridadePainel.Critico),
                Alertas = ordenados.Count(b => b.Severidade == SeveridadePainel.Alerta),
                Informacoes = ordenados.Count(b => b.Severidade == SeveridadePainel.Info),
                Ok = ordenados.Count(b => b.Severidade == SeveridadePainel.Ok)
            },
            Blocos = ordenados
        };
    }

    private async Task AddFechosAsync(List<PainelBloco> blocos, DateTime hoje)
    {
        var periodo = hoje.AddMonths(-1);
        var resumos = await _fechos.GetResumoAsync(periodo.Year, periodo.Month);
        var prazo = new DateTime(hoje.Year, hoje.Month, 10);
        var itens = new List<PainelItem>();

        foreach (var r in resumos)
        {
            var titulo = $"{r.IdiomaNome} — {Meses[periodo.Month - 1]}/{periodo.Year}";

            if (r.Estado == EstadoFecho.Enviado)
            {
                itens.Add(new PainelItem
                {
                    Titulo = titulo,
                    Detalhe = $"Enviado em {r.DataEnvio:dd/MM/yyyy}",
                    Severidade = SeveridadePainel.Ok,
                    Link = r.Id.HasValue ? $"/fechos/{r.Id}" : "/fechos"
                });
                continue;
            }

            var dias = (prazo - hoje).Days;
            var severidade = dias < 0
                ? SeveridadePainel.Critico
                : dias <= 3
                    ? SeveridadePainel.Alerta
                    : SeveridadePainel.Info;

            var estado = r.Estado switch
            {
                null => "Por criar",
                EstadoFecho.EmPreparacao => "Em preparação",
                EstadoFecho.Pronto => "Pronto por enviar",
                _ => "Pendente"
            };

            var prazoTexto = dias < 0
                ? $"atrasado {Math.Abs(dias)} dias"
                : $"faltam {dias} dias";

            itens.Add(new PainelItem
            {
                Titulo = titulo,
                Detalhe = $"{estado} · {prazoTexto}",
                Severidade = severidade,
                Link = r.Id.HasValue ? $"/fechos/{r.Id}" : "/fechos"
            });
        }

        var atual = await _fechos.GetResumoAsync(hoje.Year, hoje.Month);
        foreach (var r in atual.Where(x => x.Id == null))
        {
            itens.Add(new PainelItem
            {
                Titulo = $"{r.IdiomaNome} — {Meses[hoje.Month - 1]}/{hoje.Year}",
                Detalhe = "Fecho do mês atual pode ser iniciado",
                Severidade = SeveridadePainel.Info,
                Link = "/fechos"
            });
        }

        if (itens.Count == 0)
        {
            itens.Add(new PainelItem
            {
                Titulo = "Fechos em dia",
                Detalhe = "Sem ações pendentes",
                Severidade = SeveridadePainel.Ok,
                Link = "/fechos"
            });
        }

        var bloco = BuildBlock("fechos", "Fechos mensais", "/fechos", itens, sempreIncluir: true);
        if (bloco is not null) blocos.Add(bloco);
    }

    private async Task AddRemessasAsync(List<PainelBloco> blocos)
    {
        var remessas = await _remessas.GetAllAsync(EstadoRemessa.EmTransito, null, null, incluirCanceladas: false);

        var itens = remessas.Select(r =>
        {
            var severidade = r.DiasEmTransito > 30
                ? SeveridadePainel.Critico
                : r.DiasEmTransito > 15
                    ? SeveridadePainel.Alerta
                    : SeveridadePainel.Info;

            return new PainelItem
            {
                Titulo = $"Remessa {r.Numero}",
                Detalhe = $"{r.CongregacaoNome} · {r.DiasEmTransito} dias em trânsito",
                Severidade = severidade,
                Link = $"/remessas/{r.Id}"
            };
        }).ToList();

        var bloco = BuildBlock("remessas", "Remessas em trânsito", "/remessas", itens);
        if (bloco is not null) blocos.Add(bloco);
    }

    private async Task AddDivergenciasAsync(List<PainelBloco> blocos)
    {
        var divergencias = await _remessas.GetDivergenciasAsync();

        var itens = divergencias.Select(d =>
        {
            var severidade = d.Divergencia is TipoDivergencia.Falta or TipoDivergencia.Danificado
                && d.DiasEmAberto > 7
                    ? SeveridadePainel.Critico
                    : SeveridadePainel.Alerta;

            return new PainelItem
            {
                Titulo = d.PublicacaoNome,
                Detalhe = $"Remessa {d.RemessaNumero} · {TipoDivergenciaLabel(d.Divergencia)} · {d.DiasEmAberto} dias em aberto",
                Severidade = severidade,
                Link = "/remessas/divergencias"
            };
        }).ToList();

        var bloco = BuildBlock("divergencias", "Divergências abertas", "/remessas/divergencias", itens);
        if (bloco is not null) blocos.Add(bloco);
    }

    private async Task AddPedidosAsync(List<PainelBloco> blocos, DateTime hoje)
    {
        var pedidos = await _pedidos.GetAllAsync(null, null, null, null, incluirCancelados: false);

        var itens = pedidos
            .Where(p => p.Estado is EstadoPedido.Registado or EstadoPedido.EnviadoJW or EstadoPedido.RecebidoParcial)
            .Select(p =>
            {
                var severidade = SeveridadePainel.Info;
                var detalhe = EstadoPedidoLabel(p.Estado);

                if (p.Estado == EstadoPedido.EnviadoJW && p.DataEnvioJW.HasValue)
                {
                    var dias = Math.Max(0, (hoje - p.DataEnvioJW.Value.Date).Days);
                    detalhe += $" · {dias} dias desde envio";
                    if (dias > 30) severidade = SeveridadePainel.Alerta;
                }
                else if (p.Estado == EstadoPedido.Registado)
                {
                    var dias = Math.Max(0, (hoje - p.Data.Date).Days);
                    detalhe += $" · {dias} dias desde registo";
                }

                if (!string.IsNullOrWhiteSpace(p.IdiomaNome))
                    detalhe += $" · {p.IdiomaNome}";

                return new PainelItem
                {
                    Titulo = p.PublicacaoNome ?? p.DescricaoLivre ?? "Pedido",
                    Detalhe = detalhe,
                    Severidade = severidade,
                    Link = $"/pedidos/{p.Id}"
                };
            })
            .ToList();

        var bloco = BuildBlock("pedidos", "Pedidos pendentes", "/pedidos", itens);
        if (bloco is not null) blocos.Add(bloco);
    }

    private async Task AddRecorrentesAsync(List<PainelBloco> blocos, DateTime hoje)
    {
        var devidos = await _recorrentes.GetDevidosAsync();

        var itens = devidos.Select(r =>
        {
            var dias = r.ProximoPedido.HasValue
                ? Math.Max(0, (hoje - r.ProximoPedido.Value.Date).Days)
                : 0;

            var severidade = dias > 7 ? SeveridadePainel.Alerta : SeveridadePainel.Info;

            return new PainelItem
            {
                Titulo = r.PublicacaoNome,
                Detalhe = $"{r.IdiomaNome} · {FormatoLabel(r.Formato)} · {r.Quantidade} unid. · {dias} dias",
                Severidade = severidade,
                Link = "/pedidos/recorrentes"
            };
        }).ToList();

        var bloco = BuildBlock("recorrentes", "Recorrências a gerar", "/pedidos/recorrentes", itens);
        if (bloco is not null) blocos.Add(bloco);
    }

    private async Task AddStockAsync(List<PainelBloco> blocos)
    {
        var stocks = await _stock.GetAllStockAsync();

        var rutura = stocks
            .Where(s => s.Alerta == "Stock esgotado")
            .Select(s => new PainelItem
            {
                Titulo = s.PublicacaoNome,
                Detalhe = $"{s.StockAtual} unid. · média {s.MediaMensalSaidas}/mês",
                Severidade = SeveridadePainel.Critico,
                Link = "/stock"
            })
            .ToList();

        var blocoRutura = BuildBlock("stock-rutura", "Stock em rutura", "/stock", rutura);
        if (blocoRutura is not null) blocos.Add(blocoRutura);

        var excesso = stocks
            .Where(s => s.Alerta?.StartsWith("Excesso", StringComparison.Ordinal) == true)
            .Select(s => new PainelItem
            {
                Titulo = s.PublicacaoNome,
                Detalhe = $"cobertura {s.CoberturaEmMeses} meses · stock {s.StockAtual}",
                Severidade = SeveridadePainel.Alerta,
                Link = "/stock"
            })
            .ToList();

        var blocoExcesso = BuildBlock("stock-excesso", "Excesso de stock", "/stock", excesso);
        if (blocoExcesso is not null) blocos.Add(blocoExcesso);
    }

    private async Task AddSugestoesAsync(List<PainelBloco> blocos)
    {
        var idiomas = await _idiomas.GetAllAsync();
        var sugestoes = new List<SugestaoPedidoResponse>();

        foreach (var idioma in idiomas.Where(i => i.Coordenado))
            sugestoes.AddRange(await _pedidos.GetSugestoesAsync(idioma.Id));

        var itens = sugestoes
            .Where(s => (s.Sugestao ?? 0) > 0)
            .OrderByDescending(s => s.Sugestao ?? 0)
            .Select(s => new PainelItem
            {
                Titulo = s.PublicacaoNome,
                Detalhe = $"{s.IdiomaNome} · stock {s.StockAtual} · média {s.MediaMensal} · sugerido {s.Sugestao}",
                Severidade = SeveridadePainel.Info,
                Link = "/pedidos/novo"
            })
            .ToList();

        var bloco = BuildBlock("sugestoes", "Sugestões de pedido", "/pedidos/novo", itens);
        if (bloco is not null) blocos.Add(bloco);
    }

    private static async Task SafeAsync(
        List<PainelBloco> blocos,
        string chave,
        string titulo,
        Func<Task> action)
    {
        try
        {
            await action();
        }
        catch
        {
            // Um bloco com erro não deve derrubar o resto do painel.
            if (blocos.Any(b => b.Chave == chave))
                return;

            blocos.Add(new PainelBloco
            {
                Chave = chave,
                Titulo = titulo,
                Severidade = SeveridadePainel.Alerta,
                Contagem = 1,
                Itens = new List<PainelItem>
                {
                    new()
                    {
                        Titulo = "Não foi possível carregar",
                        Detalhe = "Tente novamente.",
                        Severidade = SeveridadePainel.Alerta
                    }
                }
            });
        }
    }

    private static PainelBloco? BuildBlock(
        string chave,
        string titulo,
        string? link,
        List<PainelItem> itens,
        bool sempreIncluir = false)
    {
        if (itens.Count == 0 && !sempreIncluir)
            return null;

        var ordenados = itens.OrderByDescending(i => i.Severidade).ToList();
        var severidade = ordenados.Count > 0
            ? ordenados.Max(i => i.Severidade)
            : SeveridadePainel.Ok;

        return new PainelBloco
        {
            Chave = chave,
            Titulo = titulo,
            Severidade = severidade,
            Contagem = itens.Count,
            Link = link,
            Itens = ordenados.Take(5).ToList()
        };
    }

    private static int Ordem(string chave) => chave switch
    {
        "fechos" => 0,
        "remessas" => 1,
        "divergencias" => 2,
        "pedidos" => 3,
        "recorrentes" => 4,
        "stock-rutura" => 5,
        "stock-excesso" => 6,
        "sugestoes" => 7,
        _ => 99
    };

    private static string TipoDivergenciaLabel(TipoDivergencia tipo) => tipo switch
    {
        TipoDivergencia.Falta => "Falta",
        TipoDivergencia.Danificado => "Danificado",
        TipoDivergencia.QuantidadeAMais => "A mais",
        _ => "Nenhuma"
    };

    private static string EstadoPedidoLabel(EstadoPedido estado) => estado switch
    {
        EstadoPedido.Registado => "Registado",
        EstadoPedido.EnviadoJW => "Enviado no JW Hub",
        EstadoPedido.RecebidoParcial => "Recebido parcial",
        EstadoPedido.Recebido => "Recebido",
        _ => "Cancelado"
    };

    private static string FormatoLabel(Formato formato) => formato switch
    {
        Formato.LetrasGrandes => "Letras grandes",
        Formato.LinguaSinais => "Língua de sinais",
        Formato.Audio => "Áudio",
        _ => formato.ToString()
    };
}
