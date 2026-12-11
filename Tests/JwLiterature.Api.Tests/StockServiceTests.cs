using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class StockServiceTests
{
    private static DateTime Agora => DateTime.UtcNow;

    [Fact]
    public async Task GetStock_ComSaidasUltimos3Meses_CalculaCobertura()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, Agora.AddDays(-20), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 5, Agora.AddDays(-40), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Cedencia, 6, Agora.AddDays(-60));

        var stock = await service.GetStockAsync(pub)!;

        Assert.NotNull(stock);
        Assert.Equal(79, stock.StockAtual);
        Assert.Equal(7.0, stock.MediaMensalSaidas);
        Assert.Equal(11.3, stock.CoberturaEmMeses!.Value);
        Assert.Equal("Excesso de stock (cobertura > 3 meses)", stock.Alerta);
        Assert.False(stock.Periodico);
    }

    [Fact]
    public async Task GetStock_PoucoHistorico_DividePeloNumeroDeMesesDisponiveis()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 20, Agora.AddMonths(-1));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 6, Agora.AddDays(-10), "Ana");

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(14, stock.StockAtual);
        Assert.Equal(6.0, stock.MediaMensalSaidas);
    }

    [Fact]
    public async Task GetStock_SemSaidasEComStock_CoberturaIndefinidaSemAlerta()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, Agora.AddMonths(-5));

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(100, stock.StockAtual);
        Assert.Null(stock.CoberturaEmMeses);
        Assert.Null(stock.Alerta);
    }

    [Fact]
    public async Task GetStock_SemMovimentos_StockZeroEAlertaEsgotado()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new StockService(db.Db);

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(0, stock.StockAtual);
        Assert.Equal("Stock esgotado", stock.Alerta);
    }

    [Fact]
    public async Task GetStock_StockNegativo_AlertaEsgotado()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 10, Agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 15, Agora.AddDays(-10), "Ana");

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(-5, stock.StockAtual);
        Assert.Equal("Stock esgotado", stock.Alerta);
    }

    [Fact]
    public async Task GetStock_CoberturaSemAlerta_QuandoAte3Meses()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 18, Agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 3, Agora.AddDays(-10), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 3, Agora.AddDays(-40), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 3, Agora.AddDays(-70), "Ana");

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(9, stock.StockAtual);
        Assert.Equal(3.0, stock.MediaMensalSaidas);
        Assert.Equal(3.0, stock.CoberturaEmMeses!.Value);
        Assert.Null(stock.Alerta);
    }

    [Fact]
    public async Task GetStock_PublicacaoInexistente_RetornaNull()
    {
        using var db = new TestDb();
        var service = new StockService(db.Db);

        var stock = await service.GetStockAsync(Guid.NewGuid());

        Assert.Null(stock);
    }

    [Fact]
    public async Task GetStock_Periodico_StockBaixo_NaoDaAlertaNemCobertura()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase(ehPeriodico: true);
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 10, Agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 15, Agora.AddDays(-10), "Ana");

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(-5, stock.StockAtual);
        Assert.True(stock.Periodico);
        Assert.Null(stock.CoberturaEmMeses);
        Assert.Null(stock.Alerta);
        Assert.Null(stock.QuantidadeSugerida);
    }

    [Fact]
    public async Task GetStock_Periodico_Excesso_NaoDaAlertaNemCobertura()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase(ehPeriodico: true);
        var service = new StockService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 500, Agora.AddMonths(-5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 5, Agora.AddDays(-10), "Ana");

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.Equal(495, stock.StockAtual);
        Assert.True(stock.Periodico);
        Assert.Null(stock.CoberturaEmMeses);
        Assert.Null(stock.Alerta);
    }

    [Fact]
    public async Task GetStock_Periodico_QuantidadeSugerida_VemDoPedidoRecorrente()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase(ehPeriodico: true);
        var service = new StockService(db.Db);

        await db.AdicionarPedidoRecorrenteAsync(pub, 25);

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.True(stock.Periodico);
        Assert.Equal(25, stock.QuantidadeSugerida);
    }

    [Fact]
    public async Task GetStock_Periodico_SemPedidoRecorrente_QuantidadeSugeridaNull()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase(ehPeriodico: true);
        var service = new StockService(db.Db);

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.True(stock.Periodico);
        Assert.Null(stock.CoberturaEmMeses);
        Assert.Null(stock.QuantidadeSugerida);
    }

    [Fact]
    public async Task GetStock_NaoPeriodico_QuantidadeSugeridaNull()
    {
        using var db = new TestDb();
        var (pub, _) = db.SeedBase();
        var service = new StockService(db.Db);

        var stock = await service.GetStockAsync(pub);

        Assert.NotNull(stock);
        Assert.False(stock.Periodico);
        Assert.Null(stock.QuantidadeSugerida);
    }
}