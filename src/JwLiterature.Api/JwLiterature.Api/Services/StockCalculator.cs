using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;

namespace JwLiterature.Api.Services;

public readonly record struct SaldoPeriodo(
    int StockInicial,
    int Entradas,
    int Ajustes,
    int Saidas,
    int StockFinal);

/// <summary>
/// Fonte única de verdade para cálculos de stock.
/// Não acede à base de dados: recebe movimentos já carregados.
/// </summary>
public static class StockCalculator
{
    public static int CalcularStock(IEnumerable<Movimento> movimentos)
    {
        var total = 0;
        foreach (var m in movimentos)
        {
            if (m.CanceladoEm.HasValue)
                continue;

            total += EfeitoStock(m);
        }

        return total;
    }

    public static int CalcularSaldoBalcao(IEnumerable<Movimento> movimentos)
    {
        var total = 0;
        foreach (var m in movimentos)
        {
            if (m.CanceladoEm.HasValue)
                continue;

            total += EfeitoBalcao(m);
        }

        return total;
    }

    public static int CalcularSaldoDeposito(IEnumerable<Movimento> movimentos)
        => CalcularStock(movimentos) - CalcularSaldoBalcao(movimentos);

    public static SaldoPeriodo CalcularPeriodo(IEnumerable<Movimento> movimentos, DateTime inicio, DateTime fim)
    {
        var stockInicial = 0;
        var entradas = 0;
        var ajustes = 0;
        var saidas = 0;

        foreach (var m in movimentos)
        {
            if (m.CanceladoEm.HasValue)
                continue;

            if (m.Data < inicio)
            {
                stockInicial += EfeitoStock(m);
                continue;
            }

            if (m.Data >= fim)
                continue;

            switch (m.Tipo)
            {
                case TipoMovimento.Entrada:
                case TipoMovimento.Devolucao:
                    entradas += m.Quantidade;
                    break;
                case TipoMovimento.Ajuste:
                    ajustes += m.Quantidade;
                    break;
                case TipoMovimento.SaidaPublicador:
                case TipoMovimento.Cedencia:
                    saidas += m.Quantidade;
                    break;
            }
        }

        return new SaldoPeriodo(
            stockInicial,
            entradas,
            ajustes,
            saidas,
            stockInicial + entradas + ajustes - saidas);
    }

    public static double MediaMensal(IReadOnlyList<int> saidasMensais)
    {
        if (saidasMensais.Count == 0)
            return 0;

        var ultimos = saidasMensais.TakeLast(3).ToList();
        return ultimos.Average();
    }

    public static int? SugerirQuantidade(int stockAtual, double mediaMensal, int alvoMeses = 3)
    {
        if (mediaMensal <= 0)
            return null;

        var alvo = mediaMensal * Math.Clamp(alvoMeses, 1, 12);
        return Math.Max(0, (int)Math.Ceiling(alvo - stockAtual));
    }

    private static int EfeitoStock(Movimento m) => m.Tipo switch
    {
        TipoMovimento.Entrada => m.Quantidade,
        TipoMovimento.Devolucao => m.Quantidade,
        TipoMovimento.Ajuste => m.Quantidade,
        TipoMovimento.SaidaPublicador => -m.Quantidade,
        TipoMovimento.Cedencia => -m.Quantidade,
        // Transferências entre depósito e balcão não alteram o total.
        TipoMovimento.SaidaUsoGeral => 0,
        TipoMovimento.Transferencia => 0,
        _ => 0
    };

    private static int EfeitoBalcao(Movimento m) => m.Tipo switch
    {
        // Legado: SaidaUsoGeral era a transferência depósito -> balcão.
        TipoMovimento.SaidaUsoGeral => m.Quantidade,
        // Transferência depósito -> balcão.
        TipoMovimento.Transferencia when m.Origem == OrigemMovimento.Deposito => m.Quantidade,
        // Transferência balcão -> depósito (usada nas correções de contagem).
        TipoMovimento.Transferencia when m.Origem == OrigemMovimento.Balcao => -m.Quantidade,
        // Saídas com origem no balcão reduzem o balcão.
        TipoMovimento.SaidaPublicador when m.Origem == OrigemMovimento.Balcao => -m.Quantidade,
        TipoMovimento.Cedencia when m.Origem == OrigemMovimento.Balcao => -m.Quantidade,
        // Devoluções entregues no balcão passam a estar disponíveis no balcão.
        TipoMovimento.Devolucao when m.Origem == OrigemMovimento.Balcao => m.Quantidade,
        _ => 0
    };
}
