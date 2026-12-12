using JwLiterature.Api.Models;
using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class StockCalculatorTests
{
    private static Movimento Mov(TipoMovimento tipo, int quantidade, DateTime? data = null,
        OrigemMovimento? origem = null, bool cancelado = false) => new()
    {
        Id = Guid.NewGuid(),
        Tipo = tipo,
        Quantidade = quantidade,
        Data = data ?? new DateTime(2026, 8, 1),
        Origem = origem,
        CanceladoEm = cancelado ? DateTime.UtcNow : null,
        CanceladoMotivo = cancelado ? "Teste" : null
    };

    [Fact]
    public void CalcularStock_EntradasSaidasAjustes_CalculaTotal()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.SaidaPublicador, 15),
            Mov(TipoMovimento.SaidaUsoGeral, 10),
            Mov(TipoMovimento.Cedencia, 5),
            Mov(TipoMovimento.Ajuste, -2)
        };

        Assert.Equal(78, StockCalculator.CalcularStock(movimentos));
    }

    [Fact]
    public void CalcularStock_MovimentoCancelado_Ignorado()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.SaidaPublicador, 30, cancelado: true)
        };

        Assert.Equal(100, StockCalculator.CalcularStock(movimentos));
    }

    [Fact]
    public void CalcularStock_Devolucao_Soma()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.SaidaPublicador, 30),
            Mov(TipoMovimento.Devolucao, 8)
        };

        Assert.Equal(78, StockCalculator.CalcularStock(movimentos));
    }

    [Fact]
    public void CalcularStock_Transferencia_NaoAlteraTotal()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.Transferencia, 40, origem: OrigemMovimento.Deposito)
        };

        Assert.Equal(100, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(40, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(60, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public void CalcularSaldoBalcao_UsoGeralMenosSaidasNoBalcao()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.SaidaUsoGeral, 30),
            Mov(TipoMovimento.SaidaPublicador, 12, origem: OrigemMovimento.Balcao),
            Mov(TipoMovimento.SaidaPublicador, 5, origem: OrigemMovimento.Deposito)
        };

        Assert.Equal(18, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(83, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(65, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public void CalcularSaldoBalcao_TransferenciaBalcaoParaDeposito_ReduzBalcao()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.Transferencia, 30, origem: OrigemMovimento.Deposito),
            Mov(TipoMovimento.Transferencia, 10, origem: OrigemMovimento.Balcao)
        };

        Assert.Equal(20, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(100, StockCalculator.CalcularStock(movimentos));
    }

    [Fact]
    public void CalcularSaldoBalcao_CedenciaDoBalcao_ReduzBalcao()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.Transferencia, 30, origem: OrigemMovimento.Deposito),
            Mov(TipoMovimento.Cedencia, 5, origem: OrigemMovimento.Balcao)
        };

        Assert.Equal(25, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(95, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(70, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public void CalcularSaldoBalcao_CedenciaDoDeposito_NaoAlteraBalcao()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100),
            Mov(TipoMovimento.Transferencia, 30, origem: OrigemMovimento.Deposito),
            Mov(TipoMovimento.Cedencia, 5, origem: OrigemMovimento.Deposito)
        };

        Assert.Equal(30, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(95, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(65, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public void CalcularSaldoBalcao_DevolucaoNoBalcao_SomaBalcao()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 10),
            Mov(TipoMovimento.Transferencia, 5, origem: OrigemMovimento.Deposito),
            Mov(TipoMovimento.Devolucao, 2, origem: OrigemMovimento.Balcao)
        };

        Assert.Equal(7, StockCalculator.CalcularSaldoBalcao(movimentos));
        Assert.Equal(12, StockCalculator.CalcularStock(movimentos));
        Assert.Equal(5, StockCalculator.CalcularSaldoDeposito(movimentos));
    }

    [Fact]
    public void CalcularPeriodo_SeparaInicialEntradasAjustesESaidas()
    {
        var movimentos = new[]
        {
            Mov(TipoMovimento.Entrada, 100, new DateTime(2026, 7, 20)),
            Mov(TipoMovimento.Entrada, 20, new DateTime(2026, 8, 5)),
            Mov(TipoMovimento.Ajuste, -2, new DateTime(2026, 8, 6)),
            Mov(TipoMovimento.SaidaPublicador, 10, new DateTime(2026, 8, 10)),
            Mov(TipoMovimento.Cedencia, 6, new DateTime(2026, 8, 12)),
            Mov(TipoMovimento.SaidaUsoGeral, 5, new DateTime(2026, 8, 13)),
            Mov(TipoMovimento.Entrada, 99, new DateTime(2026, 9, 1))
        };

        var periodo = StockCalculator.CalcularPeriodo(
            movimentos,
            new DateTime(2026, 8, 1),
            new DateTime(2026, 9, 1));

        Assert.Equal(100, periodo.StockInicial);
        Assert.Equal(20, periodo.Entradas);
        Assert.Equal(-2, periodo.Ajustes);
        Assert.Equal(16, periodo.Saidas);
        Assert.Equal(102, periodo.StockFinal);
    }

    [Fact]
    public void CalcularPeriodo_SemMovimentos_DevolveZeros()
    {
        var periodo = StockCalculator.CalcularPeriodo(
            Array.Empty<Movimento>(),
            new DateTime(2026, 8, 1),
            new DateTime(2026, 9, 1));

        Assert.Equal(new SaldoPeriodo(0, 0, 0, 0, 0), periodo);
    }

    [Fact]
    public void MediaMensal_UsaUltimosTresValores()
    {
        Assert.Equal(11.0 / 3.0, StockCalculator.MediaMensal(new[] { 1, 2, 3, 6 }), 6);
        Assert.Equal(2.0, StockCalculator.MediaMensal(new[] { 2 }));
        Assert.Equal(0, StockCalculator.MediaMensal(Array.Empty<int>()));
    }

    [Fact]
    public void SugerirQuantidade_ComMediaZero_DevolveNull()
    {
        Assert.Null(StockCalculator.SugerirQuantidade(10, 0));
    }

    [Fact]
    public void SugerirQuantidade_AlvoTresMeses_MenosStock()
    {
        Assert.Equal(20, StockCalculator.SugerirQuantidade(70, 30, 3));
        Assert.Equal(0, StockCalculator.SugerirQuantidade(100, 30, 3));
    }
}
