using JwLiterature.Api.Models.Enums;
using JwLiterature.Api.Services;

namespace JwLiterature.Api.Tests;

public class RelatorioMensalServiceTests
{
    [Fact]
    public async Task GetAsync_Agosto_StockInicialZero_EntradasFechamTrimestre()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RelatorioMensalService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 10));

        var relatorio = await service.GetAsync(2026, 8);

        var item = Assert.Single(relatorio.Itens);
        Assert.Equal(0, item.StockInicial);
        Assert.Equal(100, item.Entradas);
        Assert.Equal(0, item.SaidasTotal);
        Assert.Equal(100, item.StockFinal);
        Assert.Equal(100, relatorio.TotalStockFinal);
    }

    [Fact]
    public async Task GetAsync_Setembro_TotaisESaldoCorretos()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RelatorioMensalService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 100, new DateTime(2026, 8, 10));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 20, new DateTime(2026, 9, 5));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaPublicador, 10, new DateTime(2026, 9, 6), "Ana");
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.SaidaUsoGeral, 5, new DateTime(2026, 9, 7));
        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Cedencia, 6, new DateTime(2026, 9, 8));

        var relatorio = await service.GetAsync(2026, 9);

        var item = Assert.Single(relatorio.Itens);
        Assert.Equal(100, item.StockInicial);
        Assert.Equal(20, item.Entradas);
        Assert.Equal(10, item.SaidasPublicador);
        Assert.Equal(5, item.SaidasUsoGeral);
        Assert.Equal(6, item.Cedencia);
        Assert.Equal(16, item.SaidasTotal);
        Assert.Equal(104, item.StockFinal);

        Assert.Equal(100, relatorio.TotalStockInicial);
        Assert.Equal(20, relatorio.TotalEntradas);
        Assert.Equal(21, relatorio.TotalSaidasPublicador + relatorio.TotalSaidasUsoGeral + relatorio.TotalCedencia);
        Assert.Equal(104, relatorio.TotalStockFinal);
    }

    [Fact]
    public async Task GetAsync_PublicacaoSemMovimentos_ApareceAZero()
    {
        using var db = new TestDb();
        var (_, _) = db.SeedBase();
        var service = new RelatorioMensalService(db.Db);

        var relatorio = await service.GetAsync(2026, 9);

        var item = Assert.Single(relatorio.Itens);
        Assert.Equal(0, item.StockInicial);
        Assert.Equal(0, item.Entradas);
        Assert.Equal(0, item.StockFinal);
    }

    [Fact]
    public async Task GetAsync_MovimentosDepoisDoMes_NaoContam()
    {
        using var db = new TestDb();
        var (pub, cong) = db.SeedBase();
        var service = new RelatorioMensalService(db.Db);

        await db.AdicionarMovimentoAsync(pub, cong, TipoMovimento.Entrada, 30, new DateTime(2026, 10, 1));

        var relatorio = await service.GetAsync(2026, 9);

        var item = Assert.Single(relatorio.Itens);
        Assert.Equal(0, item.StockInicial);
        Assert.Equal(0, item.Entradas);
        Assert.Equal(0, item.StockFinal);
    }
}